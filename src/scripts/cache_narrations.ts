/**
 * Narration cache builder + background watcher.
 *
 * Modes:
 *   npx tsx src/scripts/cache_narrations.ts                         # cache both engines (skip existing)
 *   npx tsx src/scripts/cache_narrations.ts --engine=kokoro         # only Kokoro WAVs
 *   npx tsx src/scripts/cache_narrations.ts --engine=gemini         # only Gemini Aoede JSON
 *   npx tsx src/scripts/cache_narrations.ts --force                 # delete existing entries first
 *   npx tsx src/scripts/cache_narrations.ts --watch                 # stay running; regen anything that changes
 *   npx tsx src/scripts/cache_narrations.ts --watch --interval=10   # poll demoScript.ts every 10s
 *
 * Requires: gateway running on :3001 with ENABLE_DEMO_API=true.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { pathToFileURL } from 'url';

type Engine = 'kokoro' | 'gemini';
type WarmResult = 'cached' | 'live' | 'fail';

const GATEWAY = process.env.NARRATION_GATEWAY || 'http://localhost:3001';
const VOICE = process.env.KOKORO_VOICE || 'af_heart';
const AUDIO_CACHE_DIR = path.join(process.cwd(), 'models', 'audio_cache');
const SCRIPT_PATH = path.join(process.cwd(), 'src', 'data', 'demoScript.ts');
const GEMINI_MAX_RETRIES = 6;
const GEMINI_MIN_BACKOFF_MS = 60_000;
const GEMINI_MAX_BACKOFF_MS = 10 * 60_000;

const args = process.argv.slice(2);
const ENGINES: Engine[] = (() => {
    const arg = args.find(a => a.startsWith('--engine='));
    if (!arg) return ['kokoro', 'gemini'];
    const v = arg.split('=')[1];
    if (v === 'both') return ['kokoro', 'gemini'];
    if (v === 'kokoro' || v === 'gemini') return [v];
    console.error(`Unknown --engine value: ${v}`);
    process.exit(1);
})();
const FORCE = args.includes('--force');
const WATCH = args.includes('--watch');
const INTERVAL_SEC = (() => {
    const arg = args.find(a => a.startsWith('--interval='));
    return arg ? Math.max(2, parseInt(arg.split('=')[1], 10) || 10) : 10;
})();

if (!fs.existsSync(AUDIO_CACHE_DIR)) {
    fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });
}

function kokoroCachePath(text: string): string {
    const key = crypto.createHash('sha256').update(text + VOICE + 'kokoro').digest('hex');
    return path.join(AUDIO_CACHE_DIR, `${key}.wav`);
}

function geminiCachePath(text: string): string {
    const key = crypto.createHash('sha256').update(text + 'aoede').digest('hex');
    return path.join(AUDIO_CACHE_DIR, `${key}.json`);
}

function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function parseRetryAfterMsFromBody(body: string): number | null {
    const m = body.match(/Please retry in\s+([\d.]+)s/i);
    if (!m) return null;
    const sec = Number(m[1]);
    if (!Number.isFinite(sec) || sec <= 0) return null;
    return Math.ceil(sec * 1000);
}

function parseRetryAfterMsFromHeader(value: string | null): number | null {
    if (!value) return null;
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
        return Math.ceil(numeric * 1000);
    }
    const dt = Date.parse(value);
    if (!Number.isFinite(dt)) return null;
    return Math.max(0, dt - Date.now());
}

function computeBackoffMs(attempt: number, response: Response | null, bodyText: string): number {
    const headerMs = parseRetryAfterMsFromHeader(response?.headers.get('retry-after') ?? null);
    const bodyMs = parseRetryAfterMsFromBody(bodyText);
    const hinted = Math.max(headerMs ?? 0, bodyMs ?? 0, GEMINI_MIN_BACKOFF_MS);
    const exp = GEMINI_MIN_BACKOFF_MS * Math.pow(2, Math.max(0, attempt - 1));
    const base = Math.min(GEMINI_MAX_BACKOFF_MS, Math.max(hinted, exp));
    const jitter = 1 + Math.random() * 0.15;
    return Math.min(GEMINI_MAX_BACKOFF_MS, Math.ceil(base * jitter));
}

async function loadNarrations(): Promise<string[]> {
    // Re-import with cache busting so --watch picks up edits to demoScript.ts.
    const url = pathToFileURL(SCRIPT_PATH).href + `?t=${Date.now()}`;
    const mod: any = await import(url);
    return (mod.DEMO_SCRIPT || []).map((s: any) => s.narration).filter(Boolean);
}

async function warmKokoro(text: string, idx: number, total: number): Promise<WarmResult> {
    const cachePath = kokoroCachePath(text);
    if (!FORCE && fs.existsSync(cachePath) && fs.statSync(cachePath).size > 1024) {
        console.log(`[K ${idx + 1}/${total}] CACHE  ${(fs.statSync(cachePath).size / 1024).toFixed(0).padStart(4)}KB  ${text.slice(0, 70)}`);
        return 'cached';
    }
    if (FORCE && fs.existsSync(cachePath)) {
        try { fs.unlinkSync(cachePath); } catch {/* ignore */}
    }
    const t0 = Date.now();
    try {
        const r = await fetch(`${GATEWAY}/demo-api/kokoro-generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, voice: VOICE })
        });
        if (!r.ok) {
            console.error(`[K ${idx + 1}/${total}] FAIL ${r.status}  ${text.slice(0, 60)}`);
            return 'fail';
        }
        const buf = await r.arrayBuffer();
        const ms = Date.now() - t0;
        console.log(`[K ${idx + 1}/${total}] LIVE   ${ms.toString().padStart(5)}ms  ${(buf.byteLength / 1024).toFixed(0).padStart(4)}KB  ${text.slice(0, 70)}`);
        return 'live';
    } catch (e: any) {
        console.error(`[K ${idx + 1}/${total}] ERR  ${e.message}`);
        return 'fail';
    }
}

async function warmGemini(text: string, idx: number, total: number): Promise<WarmResult> {
    const cachePath = geminiCachePath(text);
    if (!FORCE && fs.existsSync(cachePath) && fs.statSync(cachePath).size > 256) {
        console.log(`[G ${idx + 1}/${total}] CACHE  ${(fs.statSync(cachePath).size / 1024).toFixed(0).padStart(4)}KB  ${text.slice(0, 70)}`);
        return 'cached';
    }
    if (FORCE && fs.existsSync(cachePath)) {
        try { fs.unlinkSync(cachePath); } catch {/* ignore */}
    }
    let lastError = '';
    for (let attempt = 1; attempt <= GEMINI_MAX_RETRIES; attempt++) {
        const t0 = Date.now();
        try {
            const r = await fetch(`${GATEWAY}/demo-api/narrate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text })
            });
            if (!r.ok) {
                const body = await r.text().catch(() => '');
                lastError = `HTTP ${r.status} ${body.slice(0, 220)}`;
                if (r.status === 429 || /quota|rate limit|resource_exhausted|please retry in/i.test(body)) {
                    if (attempt < GEMINI_MAX_RETRIES) {
                        const backoffMs = computeBackoffMs(attempt, r, body);
                        console.warn(`[G ${idx + 1}/${total}] BACKOFF attempt ${attempt}/${GEMINI_MAX_RETRIES} wait ${(backoffMs / 1000).toFixed(1)}s (quota/rate limit)`);
                        await sleep(backoffMs);
                        continue;
                    }
                }
                console.error(`[G ${idx + 1}/${total}] FAIL ${r.status}  ${body.slice(0, 140)}`);
                return 'fail';
            }
            const data: any = await r.json();
            const ms = Date.now() - t0;
            const sz = data?.audioContent ? Math.round(data.audioContent.length * 0.75 / 1024) : 0;
            const tag = data?.modelUsed === 'cached-aoede' ? 'CACHE ' : 'LIVE  ';
            console.log(`[G ${idx + 1}/${total}] ${tag} ${ms.toString().padStart(5)}ms  ${sz.toString().padStart(4)}KB  ${text.slice(0, 70)}`);
            return data?.modelUsed === 'cached-aoede' ? 'cached' : 'live';
        } catch (e: any) {
            lastError = e?.message || String(e);
            if (attempt < GEMINI_MAX_RETRIES) {
                const backoffMs = computeBackoffMs(attempt, null, lastError);
                console.warn(`[G ${idx + 1}/${total}] RETRY attempt ${attempt}/${GEMINI_MAX_RETRIES} wait ${(backoffMs / 1000).toFixed(1)}s (${lastError.slice(0, 80)})`);
                await sleep(backoffMs);
                continue;
            }
        }
    }
    console.error(`[G ${idx + 1}/${total}] FAIL retries exhausted  ${lastError.slice(0, 140)}`);
    return 'fail';
}

async function runOnce(narrations: string[]): Promise<{ live: number; cached: number; failed: number }> {
    const total = narrations.length;
    let live = 0, cached = 0, failed = 0;

    for (const engine of ENGINES) {
        console.log(`\n--- ${engine.toUpperCase()} pass (${total} lines, voice=${engine === 'kokoro' ? VOICE : 'Aoede'}) ---`);
        for (let i = 0; i < total; i++) {
            const result = engine === 'kokoro'
                ? await warmKokoro(narrations[i], i, total)
                : await warmGemini(narrations[i], i, total);
            if (result === 'live') live++;
            else if (result === 'cached') cached++;
            else failed++;
        }
    }
    return { live, cached, failed };
}

function fingerprintScript(narrations: string[]): string {
    return crypto.createHash('sha256').update(narrations.join('\u0000')).digest('hex');
}

function pruneOrphans(narrations: string[]): number {
    const valid = new Set<string>();
    for (const n of narrations) {
        valid.add(path.basename(kokoroCachePath(n)));
        valid.add(path.basename(geminiCachePath(n)));
    }
    let removed = 0;
    for (const f of fs.readdirSync(AUDIO_CACHE_DIR)) {
        if ((f.endsWith('.wav') || f.endsWith('.json')) && !valid.has(f)) {
            try { fs.unlinkSync(path.join(AUDIO_CACHE_DIR, f)); removed++; } catch {/* ignore */}
        }
    }
    return removed;
}

async function main() {
    console.log(`Narration cache builder`);
    console.log(`  gateway:  ${GATEWAY}`);
    console.log(`  engines:  ${ENGINES.join(', ')}`);
    console.log(`  force:    ${FORCE}`);
    console.log(`  watch:    ${WATCH}${WATCH ? ` (poll every ${INTERVAL_SEC}s)` : ''}`);

    let narrations = await loadNarrations();
    let lastFingerprint = fingerprintScript(narrations);
    if (FORCE) {
        const pruned = pruneOrphans(narrations);
        if (pruned) console.log(`Pruned ${pruned} orphaned cache files.`);
    }

    const startAll = Date.now();
    const summary = await runOnce(narrations);
    console.log(`\nDone in ${((Date.now() - startAll) / 1000).toFixed(1)}s. live=${summary.live} cached=${summary.cached} failed=${summary.failed}`);

    if (!WATCH) return;

    console.log(`\nWatching ${SCRIPT_PATH} for changes (Ctrl+C to stop)...`);
    let lastMtime = fs.statSync(SCRIPT_PATH).mtimeMs;
    let busy = false;

    setInterval(async () => {
        if (busy) return;
        let mtime: number;
        try { mtime = fs.statSync(SCRIPT_PATH).mtimeMs; } catch { return; }
        if (mtime === lastMtime) return;
        lastMtime = mtime;

        busy = true;
        try {
            const next = await loadNarrations();
            const nextFp = fingerprintScript(next);
            if (nextFp === lastFingerprint) {
                console.log(`[watch] demoScript.ts touched, narrations unchanged.`);
            } else {
                const oldSet = new Set(narrations);
                const changed = next.filter(n => !oldSet.has(n));
                console.log(`\n[watch] detected ${changed.length} new/changed narration(s).`);
                narrations = next;
                lastFingerprint = nextFp;
                const pruned = pruneOrphans(narrations);
                if (pruned) console.log(`[watch] pruned ${pruned} stale cache files.`);
                // Regenerate just the changed lines; existing cache covers the rest.
                const targets = changed.length ? changed : next;
                for (const engine of ENGINES) {
                    console.log(`[watch] ${engine} pass for ${targets.length} line(s)...`);
                    for (let i = 0; i < targets.length; i++) {
                        if (engine === 'kokoro') await warmKokoro(targets[i], i, targets.length);
                        else await warmGemini(targets[i], i, targets.length);
                    }
                }
                console.log(`[watch] regen complete.`);
            }
        } catch (e: any) {
            console.error(`[watch] error:`, e.message);
        } finally {
            busy = false;
        }
    }, INTERVAL_SEC * 1000);
}

main().catch(err => { console.error(err); process.exit(1); });
