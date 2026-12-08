// fetchWithLatency
// Wraps window.fetch so every /api/* call records its X-Latency-Ms / X-Source headers
// in a global Map plus emits a CustomEvent for live UI subscribers (LatencyBadge, ActivityTicker).

export interface LatencyRecord {
    url: string;
    method: string;
    latencyMs: number;       // wall-clock measured client-side
    serverLatencyMs?: number; // value parsed from X-Latency-Ms header
    source?: string;          // value parsed from X-Source header
    status: number;
    at: number;               // epoch ms
}

const HISTORY_LIMIT = 50;
const history: LatencyRecord[] = [];
const lastByUrlBase: Map<string, LatencyRecord> = new Map();

const subscribers: Set<(rec: LatencyRecord) => void> = new Set();

export function subscribeLatency(cb: (rec: LatencyRecord) => void): () => void {
    subscribers.add(cb);
    return () => subscribers.delete(cb);
}

export function getLastFor(urlPrefix: string): LatencyRecord | undefined {
    // Look up by exact prefix first, fall back to scanning history.
    const exact = lastByUrlBase.get(urlPrefix);
    if (exact) return exact;
    for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].url.startsWith(urlPrefix)) return history[i];
    }
    return undefined;
}

export function getHistory(): LatencyRecord[] {
    return history.slice();
}

function urlKey(input: RequestInfo | URL): string {
    if (typeof input === 'string') return input.split('?')[0];
    if (input instanceof URL) return input.pathname;
    return (input as Request).url.split('?')[0];
}

let installed = false;
export function installLatencyTracking(): void {
    if (installed) return;
    installed = true;
    const orig = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const key = urlKey(input);
        const isApi = key.includes('/api/');
        const started = performance.now();
        try {
            const res = await orig(input, init);
            if (isApi) {
                const latency = Math.round(performance.now() - started);
                const serverLatency = parseInt(res.headers.get('X-Latency-Ms') || '', 10);
                const source = res.headers.get('X-Source') || undefined;
                const rec: LatencyRecord = {
                    url: key,
                    method: (init?.method || 'GET').toUpperCase(),
                    latencyMs: latency,
                    serverLatencyMs: Number.isFinite(serverLatency) ? serverLatency : undefined,
                    source,
                    status: res.status,
                    at: Date.now()
                };
                history.push(rec);
                if (history.length > HISTORY_LIMIT) history.shift();
                lastByUrlBase.set(key, rec);
                subscribers.forEach(cb => { try { cb(rec); } catch { /* noop */ } });
            }
            return res;
        } catch (err) {
            if (isApi) {
                const rec: LatencyRecord = {
                    url: key,
                    method: (init?.method || 'GET').toUpperCase(),
                    latencyMs: Math.round(performance.now() - started),
                    status: 0,
                    at: Date.now()
                };
                history.push(rec);
                if (history.length > HISTORY_LIMIT) history.shift();
                subscribers.forEach(cb => { try { cb(rec); } catch { /* noop */ } });
            }
            throw err;
        }
    };
}
