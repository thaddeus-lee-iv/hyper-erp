import express from 'express';
import { pipeline, env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const router = express.Router();
const AUDIO_CACHE_DIR = path.join(process.cwd(), 'models', 'audio_cache');

if (!fs.existsSync(AUDIO_CACHE_DIR)) {
    fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
}

let synthesizer: any = null;
let kokoroSynthesizer: KokoroTTS | null = null;
let vitsInitPromise: Promise<any> | null = null;
let kokoroInitPromise: Promise<KokoroTTS | null> | null = null;
let kokoroGenQueue: Promise<any> = Promise.resolve();

// Configure transformers.js for Node
env.allowLocalModels = true; 
env.backends.onnx.wasm.numThreads = 1;

// Ensure we have a User-Agent to avoid "Unauthorized" errors from Hugging Face
if (typeof (global as any).navigator === 'undefined') {
    (global as any).navigator = { userAgent: 'TransformersJS/Node.js' };
}

// Text normalization helper to improve pronunciation
function normalizeText(text: string): string {
    return text
        .replace(/\bERP\b/gi, 'E R P')
        .replace(/\bEAV\b/gi, 'E A V')
        .replace(/\bHDC\b/gi, 'H D C')
        .replace(/\bAI\b/gi, 'A I')
        .replace(/\bTTS\b/gi, 'T T S')
        .replace(/\b([A-Z]){2,}\b/g, (match) => match.split('').join(' ')); 
}

async function getSynthesizer() {
    if (synthesizer) return synthesizer;
    if (!vitsInitPromise) {
        vitsInitPromise = (async () => {
            try {
                console.log("[Demo Module] Loading VITS TTS Engine (fallback)...");
                synthesizer = await pipeline('text-to-speech', 'onnx-community/vits-ljs', {
                    dtype: 'fp32'
                });
                console.log("[Demo Module] VITS Engine Ready.");
                return synthesizer;
            } catch (e) {
                console.error("[Demo Module] Failed to load VITS Engine:", e);
                vitsInitPromise = null;
                return null;
            }
        })();
    }
    return vitsInitPromise;
}

async function getKokoroSynthesizer() {
    if (kokoroSynthesizer) return kokoroSynthesizer;
    if (!kokoroInitPromise) {
        kokoroInitPromise = (async () => {
            try {
                console.log("[Demo Module] Loading Kokoro-82M Backend Engine (High-Fidelity)...");
                kokoroSynthesizer = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
                    dtype: "q8",
                    device: "cpu"
                });
                console.log("[Demo Module] Kokoro Engine Ready.");
                return kokoroSynthesizer;
            } catch (e) {
                console.error("[Demo Module] Failed to load Kokoro Engine:", e);
                kokoroInitPromise = null;
                return null;
            }
        })();
    }
    return kokoroInitPromise;
}

// Preload quietly in background (Disabled for stability during semantic finalization)
// getSynthesizer().catch(() => {});

router.post('/tts', async (req, res) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: 'Text required' });
        
        const tts = await getSynthesizer();
        if (!tts) throw new Error("Fallback TTS engine not available");
        const normalized = normalizeText(text);
        const output = await tts(normalized); 
        
        const rawPcmData = Buffer.from(output.audio.buffer);
        res.setHeader('X-Sample-Rate', output.sampling_rate.toString());
        res.setHeader('Content-Type', 'application/octet-stream');
        res.send(rawPcmData);
    } catch (err: any) {
        console.error("[Demo Module] Fallback TTS Error:", err);
        res.status(500).json({ error: err.message });
    }
});

router.post('/kokoro-generate', async (req, res) => {
    try {
        const { text, voice = 'af_heart', cacheOnly = false } = req.body;
        if (!text) return res.status(400).json({ error: 'Text required' });

        // Disk cache by SHA-256 of text+voice: Kokoro is slow on CPU, so we save WAVs.
        const cacheKey = crypto.createHash('sha256').update(text + voice + 'kokoro').digest('hex');
        const cachePath = path.join(AUDIO_CACHE_DIR, `${cacheKey}.wav`);
        if (fs.existsSync(cachePath)) {
            res.setHeader('X-Cache-Hit', '1');
            res.setHeader('Content-Type', 'audio/wav');
            return res.send(fs.readFileSync(cachePath));
        }

        if (cacheOnly) {
            return res.status(404).json({ error: 'Kokoro cache miss', cacheOnly: true });
        }

        const tts = await getKokoroSynthesizer();
        if (!tts) throw new Error("Kokoro engine not available");

        console.log(`[Demo Module] Live Kokoro generation for: "${text.substring(0, 30)}..."`);
        const runGen = kokoroGenQueue.then(() => tts.generate(text, { voice }));
        kokoroGenQueue = runGen.catch(() => {});
        const audio = await runGen;
        
        // RawAudio.toWav() returns an ArrayBuffer of a complete WAV file (44-byte
        // header + PCM). The previous toBuffer() call doesn't exist on this version.
        const wavArrayBuffer = audio.toWav();
        const buffer = Buffer.from(wavArrayBuffer);
        try { fs.writeFileSync(cachePath, buffer); } catch { /* best effort */ }
        res.setHeader('X-Cache-Hit', '0');
        res.setHeader('Content-Type', 'audio/wav');
        res.send(buffer);
    } catch (err: any) {
        console.error("[Demo Module] Kokoro Live Error:", err);
        res.status(500).json({ error: err.message });
    }
});

// Quick health check
router.get('/health', (req, res) => {
    res.json({ active: true, engine: 'onnx-community/vits-ljs + Gemini Flash' });
});

// Gemini Narration Endpoint with Aoede & Robust Caching
router.post('/narrate', async (req, res) => {
    try {
        const { text, model: requestedModel, cacheOnly = false } = req.body;
        if (!text) return res.status(400).json({ error: 'Text required' });

        // 1. Check Cache first (SHA-256 of text + voice)
        const cacheKey = crypto.createHash('sha256').update(text + 'aoede').digest('hex');
        const cachePath = path.join(AUDIO_CACHE_DIR, `${cacheKey}.json`);

        if (fs.existsSync(cachePath)) {
            console.log(`[Demo Module] Cache Hit for text: "${text.substring(0, 30)}..."`);
            const cachedData = JSON.parse(fs.readFileSync(cachePath, 'utf-8'));
            return res.json({ audioContent: cachedData.audioContent, modelUsed: 'cached-aoede', cacheHit: true });
        }

        if (cacheOnly) {
            return res.status(404).json({ error: 'Gemini cache miss', cacheOnly: true, modelUsed: 'cache-miss' });
        }

        const apiKeys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_FALLBACK]
            .map(k => (k || '').trim())
            .filter(Boolean);
        const uniqueApiKeys = Array.from(new Set(apiKeys));
        if (uniqueApiKeys.length === 0) throw new Error('GEMINI_API_KEY not configured on server');

        // 2. Cascade Logic (3.1 TTS -> 1.5 Flash)
        // Note: 1.5 Flash (gemini-flash-latest) is the most reliable fallback if quota is hit
        const models = requestedModel ? [requestedModel] : ["gemini-3.1-flash-tts-preview", "gemini-flash-latest"];
        let lastError = null;

        for (const modelId of models) {
            for (let keyIdx = 0; keyIdx < uniqueApiKeys.length; keyIdx++) {
                const apiKey = uniqueApiKeys[keyIdx];
                const keyLabel = keyIdx === 0 ? 'primary' : `fallback-${keyIdx}`;
                try {
                    console.log(`[Demo Module] Attempting narration with ${modelId} (${keyLabel})...`);

                    // Construct the prompt body based on model type
                    const payload: any = {
                        contents: [{ parts: [{ text }] }],
                        generationConfig: {
                            responseModalities: ["AUDIO"]
                        }
                    };

                    // Add specialized TTS config for the flagship model
                    if (modelId.includes('tts')) {
                        payload.generationConfig.speechConfig = {
                            voiceConfig: {
                                prebuiltVoiceConfig: {
                                    voiceName: "Aoede" // The user's choice: Professional Female
                                }
                            }
                        }
                    }

                    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    if (response.ok) {
                        const data: any = await response.json();
                        const audioData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
                        if (audioData) {
                            console.log(`[Demo Module] Narration successful with ${modelId} (${keyLabel})`);

                            // Only cache if it's the high-fidelity flagship
                            if (modelId.includes('tts')) {
                                fs.writeFileSync(cachePath, JSON.stringify({ audioContent: audioData, text }));
                            }

                            return res.json({ audioContent: audioData, modelUsed: modelId });
                        }
                    } else {
                        const errBody = await response.json().catch(() => ({}));
                        console.warn(`[Demo Module] Model ${modelId} failed on ${keyLabel}: ${response.status}`, errBody);
                        lastError = errBody.error?.message || `Status ${response.status}`;
                    }
                } catch (innerErr: any) {
                    console.warn(`[Demo Module] Model ${modelId} failed on ${keyLabel}:`, innerErr.message);
                    lastError = innerErr.message;
                }
            }
        }

        throw new Error(`All cloud narration models failed. Last error: ${lastError}`);
    } catch (err: any) {
        console.error("[Demo Module] Gemini Narration Pipeline Error:", err);
        res.status(500).json({ error: err.message });
    }
});

// Ask AI Config Endpoint (Provides key for client-side WS connection)
router.get('/config', (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY_FALLBACK;
    if (!apiKey) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
    
    res.json({ 
        apiKey: apiKey,
        defaultModel: 'gemini-2.0-flash'
    });
});

export default router;
