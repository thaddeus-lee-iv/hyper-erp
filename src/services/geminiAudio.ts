/**
 * Gemini & Local Neural Audio Service
 * Handles Text-to-Speech (TTS) for demo narration
 * and Multimodal Live API for interactive voice Q&A.
 */

let activeSources: AudioBufferSourceNode[] = [];
let currentGenerationId = 0;
let currentAbortController: AbortController | null = null;
let globalAudioContext: AudioContext | null = null;

async function getAudioContext(): Promise<AudioContext> {
  if (!globalAudioContext) {
    globalAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      latencyHint: 'interactive',
      sampleRate: 44100,
    });
  }
  if (globalAudioContext.state === 'suspended') {
    await globalAudioContext.resume();
  }
  return globalAudioContext;
}

interface DemoConfig {
  apiKey: string;
  defaultModel: string;
}

let demoConfig: DemoConfig | null = null;

const DEMO_API_BASE = 'http://localhost:3001/demo-api';

async function getDemoConfig(): Promise<DemoConfig> {
  if (demoConfig) return demoConfig;
  const response = await fetch(`${DEMO_API_BASE}/config`);
  if (!response.ok) throw new Error('Demo API unavailable');
  demoConfig = await response.json();
  return demoConfig!;
}

export function stopNarration() {
  currentGenerationId++;

  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }

  activeSources.forEach(source => {
    try {
      source.onended = null;
      source.stop();
      source.disconnect();
    } catch {
      // Source may have already stopped
    }
  });
  activeSources = [];

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  }
}

export type NarrationEngine = 'cloud' | 'local' | 'robotic' | 'loading' | 'idle' | 'static';

export interface NarrationResult {
  engine: NarrationEngine;
  durationMs: number;
  cancelled?: boolean;
}

/** Generate SHA-256 content hash for cache lookup */
async function getHash(text: string, salt = 'aoede'): Promise<string> {
  try {
    const msgUint8 = new TextEncoder().encode(text + salt);
    const subtle = window.crypto?.subtle;
    if (!subtle) {
      let hash = 0;
      for (let i = 0; i < text.length; i++) {
        const char = text.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      return 'hash-' + Math.abs(hash).toString(16);
    }
    const hashBuffer = await subtle.digest('SHA-256', msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return 'fallback-id';
  }
}

export async function narrateStep(
  text: string,
  _stepId?: string,
  engine: 'gemini' | 'piper' = 'gemini',
  onStatusChange?: (status: NarrationEngine) => void,
  playbackRate: number = 1
): Promise<NarrationResult> {
  stopNarration();

  const myId = currentGenerationId;
  const clampedRate = Math.max(0.5, Math.min(2.0, Number.isFinite(playbackRate) ? playbackRate : 1));
  currentAbortController = new AbortController();
  const signal = currentAbortController.signal;

  if (onStatusChange) onStatusChange('loading');

  // Tier 1: Content-addressed static asset lookup (/audio/<sha256>.wav or .mp3).
  // Never match by bare stepId so edited script lines never play stale audio.
  // Verify Content-Type starts with audio/ so Vite's SPA HTML fallback is ignored.
  const aoedeHash = await getHash(text, 'aoede');
  const kokoroHash = await getHash(text, 'af_heartkokoro');
  for (const hash of [aoedeHash, kokoroHash]) {
    for (const ext of ['.wav', '.mp3']) {
      if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };
      const staticUrl = `/audio/${hash}${ext}`;
      try {
        const checkResponse = await fetch(staticUrl, { method: 'HEAD', signal });
        const contentType = (checkResponse.headers.get('content-type') || '').toLowerCase();
        if (checkResponse.ok && contentType.startsWith('audio/')) {
          if (onStatusChange) onStatusChange('static');
          const audioResponse = await fetch(staticUrl, { signal });
          if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };
          const arrayBuffer = await audioResponse.arrayBuffer();
          const durationMs = await playArrayBuffer(arrayBuffer, clampedRate, myId);
          return { engine: 'static', durationMs, cancelled: myId !== currentGenerationId };
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return { engine: 'idle', durationMs: 0, cancelled: true };
      }
    }
  }

  // Tier 2: Gemini Aoede disk cache (if user selected Gemini first)
  if (engine === 'gemini' && myId === currentGenerationId) {
    try {
      const response = await fetch(`${DEMO_API_BASE}/narrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ text, cacheOnly: true })
      });

      if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };

      if (response.ok) {
        const data = await response.json();
        if (data?.audioContent) {
          if (onStatusChange) onStatusChange('cloud');
          const durationMs = await playBase64Audio(data.audioContent, clampedRate, myId);
          return { engine: 'cloud', durationMs, cancelled: myId !== currentGenerationId };
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return { engine: 'idle', durationMs: 0, cancelled: true };
    }
  }

  // Tier 3: Kokoro neural disk cache (instant, high-fidelity WAV)
  if (myId === currentGenerationId) {
    try {
      const response = await fetch(`${DEMO_API_BASE}/kokoro-generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ text, cacheOnly: true })
      });

      if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };

      if (response.ok) {
        if (onStatusChange) onStatusChange('local');
        const arrayBuffer = await response.arrayBuffer();
        const durationMs = await playArrayBuffer(arrayBuffer, clampedRate, myId);
        return { engine: 'local', durationMs, cancelled: myId !== currentGenerationId };
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return { engine: 'idle', durationMs: 0, cancelled: true };
    }
  }

  // Tier 4: If user selected Local Piper/Kokoro first and missed Kokoro cache, check Gemini cache too
  if (engine !== 'gemini' && myId === currentGenerationId) {
    try {
      const response = await fetch(`${DEMO_API_BASE}/narrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ text, cacheOnly: true })
      });

      if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };

      if (response.ok) {
        const data = await response.json();
        if (data?.audioContent) {
          if (onStatusChange) onStatusChange('cloud');
          const durationMs = await playBase64Audio(data.audioContent, clampedRate, myId);
          return { engine: 'cloud', durationMs, cancelled: myId !== currentGenerationId };
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return { engine: 'idle', durationMs: 0, cancelled: true };
    }
  }

  // Tier 5: Kokoro live generation (with abort support)
  if (myId === currentGenerationId) {
    try {
      const response = await fetch(`${DEMO_API_BASE}/kokoro-generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({ text })
      });

      if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };

      if (response.ok) {
        if (onStatusChange) onStatusChange('local');
        const arrayBuffer = await response.arrayBuffer();
        const durationMs = await playArrayBuffer(arrayBuffer, clampedRate, myId);
        return { engine: 'local', durationMs, cancelled: myId !== currentGenerationId };
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return { engine: 'idle', durationMs: 0, cancelled: true };
    }
  }

  // Tier 6: Browser SpeechSynthesis fallback
  if (myId !== currentGenerationId) return { engine: 'idle', durationMs: 0, cancelled: true };
  if (onStatusChange) onStatusChange('robotic');
  return runRoboticSpeech(text, clampedRate, myId);
}

async function playBase64Audio(base64: string, playbackRate: number, myId: number): Promise<number> {
  if (myId !== currentGenerationId) return 0;
  const ctx = await getAudioContext();
  if (myId !== currentGenerationId) return 0;

  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
  if (myId !== currentGenerationId) return 0;

  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;
  source.playbackRate.value = playbackRate;
  source.connect(ctx.destination);

  activeSources.push(source);
  const expectedDurationMs = Math.round((audioBuffer.duration * 1000) / playbackRate);
  source.start(0);

  return new Promise<number>((resolve) => {
    source.onended = () => {
      activeSources = activeSources.filter(s => s !== source);
      resolve(expectedDurationMs);
    };
  });
}

async function playArrayBuffer(buffer: ArrayBuffer, playbackRate: number, myId: number): Promise<number> {
  if (myId !== currentGenerationId) return 0;
  const ctx = await getAudioContext();
  if (myId !== currentGenerationId) return 0;

  const audioBuffer = await ctx.decodeAudioData(buffer.slice(0));
  if (myId !== currentGenerationId) return 0;

  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;
  source.playbackRate.value = playbackRate;
  source.connect(ctx.destination);
  activeSources.push(source);

  const expectedDurationMs = Math.round((audioBuffer.duration * 1000) / playbackRate);
  source.start(0);

  return new Promise<number>((resolve) => {
    source.onended = () => {
      activeSources = activeSources.filter(s => s !== source);
      resolve(expectedDurationMs);
    };
  });
}

function runRoboticSpeech(text: string, playbackRate: number, myId: number): Promise<NarrationResult> {
  return new Promise((resolve) => {
    if (myId !== currentGenerationId || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve({ engine: 'idle', durationMs: 0, cancelled: true });
      return;
    }

    const words = text.trim().split(/\s+/).length;
    const estimatedMs = Math.max(2400, Math.round(((words / 2.6) * 1000) / playbackRate));
    const startedAt = performance.now();
    let settled = false;

    const finish = (cancelled: boolean) => {
      if (settled) return;
      settled = true;
      const elapsed = Math.round(performance.now() - startedAt);
      resolve({
        engine: 'robotic',
        durationMs: Math.max(elapsed, cancelled ? 0 : 1200),
        cancelled
      });
    };

    // Safety timeout in case browser speechSynthesis never fires onend
    const safetyTimer = window.setTimeout(() => {
      finish(myId !== currentGenerationId);
    }, estimatedMs + 4000);

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.max(0.6, Math.min(2.0, 1.05 * playbackRate));
      utterance.pitch = 1.0;
      utterance.onend = () => {
        window.clearTimeout(safetyTimer);
        finish(myId !== currentGenerationId);
      };
      utterance.onerror = () => {
        window.clearTimeout(safetyTimer);
        finish(myId !== currentGenerationId);
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      window.clearTimeout(safetyTimer);
      finish(true);
    }
  });
}

/**
 * Live Chat (Co-Presenter Mode)
 */
let liveWebSocket: WebSocket | null = null;

export async function startLiveChat(onAudioData: (base64: string) => void, systemInstruction?: string) {
  const config = await getDemoConfig();
  const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.MultimodalLive?key=${config.apiKey}`;

  liveWebSocket = new WebSocket(url);

  liveWebSocket.onopen = () => {
    const setupMessage: any = {
      setup: {
        model: `models/${config.defaultModel}`
      }
    };

    if (systemInstruction) {
      setupMessage.setup.system_instruction = {
        parts: [{ text: systemInstruction }]
      };
    }

    liveWebSocket?.send(JSON.stringify(setupMessage));
  };

  liveWebSocket.onmessage = async (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data) {
        onAudioData(data.serverContent.modelTurn.parts[0].inlineData.data);
      }
    } catch (err) {
      console.error('Gemini Live Message Parse Error:', err);
    }
  };

  return liveWebSocket;
}

export function stopLiveChat() {
  if (liveWebSocket) {
    liveWebSocket.close();
    liveWebSocket = null;
  }
}

export async function playStreamingAudio(base64: string) {
  await playBase64Audio(base64, 1, currentGenerationId);
}

/**
 * Lightweight lookahead cache check.
 * Only checks cacheOnly or warms a single lookahead step at a time so we never
 * block the single-threaded Node event loop with 39 simultaneous ONNX jobs.
 */
const prefetchedKeys = new Set<string>();
let prefetchInFlight = false;

export async function prefetchNarration(text: string, _stepId?: string): Promise<void> {
  if (!text || prefetchedKeys.has(text) || prefetchInFlight) return;
  prefetchedKeys.add(text);
  prefetchInFlight = true;

  try {
    // Check if already in Kokoro disk cache first
    const cacheCheck = await fetch(`${DEMO_API_BASE}/kokoro-generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, cacheOnly: true })
    });
    if (cacheCheck.ok) return;

    // Warm single step in background only if not cached
    await fetch(`${DEMO_API_BASE}/kokoro-generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
  } catch {
    // Ignore background prefetch errors
  } finally {
    prefetchInFlight = false;
  }
}
