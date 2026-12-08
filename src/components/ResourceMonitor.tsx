import { useEffect, useState } from 'react';
import { Activity, Server, Database, Cpu, X, ChevronUp } from 'lucide-react';

/**
 * Live resource monitor: replaces the static "Fortress Secured" badge.
 * Polls /api/debug/resource-stats every 4s and shows what the demo is
 * actually consuming from each tier (Node gateway, SQL Server, .NET HDC engine).
 *
 * The point: prove this is a small, resource-light implementation.
 */
type ResourceStats = {
    generatedAt: string;
    gateway: {
        process: string;
        pid: number;
        uptimeSec: number;
        nodeVersion: string;
        memory: { rssMB: number; heapUsedMB: number; heapTotalMB: number; externalMB: number };
        cpuMs: { user: number; system: number };
        requests: {
            total: number;
            bySource: Record<string, number>;
            last60s: number;
            avgLatencyMsLast60s: number;
        };
    };
    sql: {
        host: string;
        database: string;
        ok: boolean;
        pingMs: number;
        serverEdition?: string;
        physicalMemoryUsedMB?: number;
        memoryUtilizationPct?: number;
        databaseSizeMB?: number;
        connectionCount?: number;
        error?: string;
    };
    hdc: {
        url: string;
        engineName: string;
        ok: boolean;
        pingMs: number;
        metrics?: {
            framework: string;
            uptimeSec: number;
            cpu: { totalProcessorMs: number; userProcessorMs: number; cores: number };
            memory: { workingSetMB: number; privateMB: number; managedHeapMB: number; heapCommittedMB: number };
            threads: number;
            gc: { gen0: number; gen1: number; gen2: number };
            encode: { totalRequests: number; vectorBits: number };
        };
        error?: string;
    };
    snapshotMs: number;
};

function StatusDot({ ok }: { ok: boolean }) {
    return (
        <span
            className={`inline-block w-2 h-2 rounded-full mr-1.5 ${ok ? 'bg-emerald-600' : 'bg-error'}`}
        />
    );
}

export default function ResourceMonitor() {
    const [stats, setStats] = useState<ResourceStats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [expanded, setExpanded] = useState(false);

    useEffect(() => {
        if (!expanded) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setExpanded(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [expanded]);

    const safeNumber = (value: unknown): number => {
        const n = Number(value);
        return Number.isFinite(n) ? n : 0;
    };

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const r = await fetch('/api/debug/resource-stats');
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                const data: ResourceStats = await r.json();
                if (!cancelled) {
                    setStats(data);
                    setError(null);
                }
            } catch (e: any) {
                if (!cancelled) setError(e?.message || 'unreachable');
            }
        };
        load();
        const t = setInterval(load, 4000);
        return () => { cancelled = true; clearInterval(t); };
    }, []);

    // Collapsed: small footprint chip
    if (!expanded) {
        const totalMB = stats
            ? Math.round(
                safeNumber(stats.gateway?.memory?.rssMB) +
                safeNumber(stats.sql?.physicalMemoryUsedMB) +
                safeNumber(stats.hdc?.metrics?.memory?.workingSetMB)
            )
            : 0;
        const allOk = stats ? stats.sql.ok && stats.hdc.ok : false;
        return (
            <button
                onClick={() => setExpanded(true)}
                className="flex items-center gap-3 w-full text-left py-2 px-4 hover:bg-outline-variant/20 rounded-md transition-all duration-300 group"
                title="Click to inspect live resource consumption"
                data-demo="nav-resource-monitor"
            >
                <Activity size={18} className={allOk ? 'text-green-500' : 'text-amber-500'} />
                <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold uppercase tracking-wide text-on-surface opacity-90">
                        Live Resources
                    </div>
                    <div className="text-[10px] text-on-surface opacity-60 flex items-center gap-2">
                        {stats ? (
                            <>
                                <span><StatusDot ok={stats.gateway != null} />API</span>
                                <span><StatusDot ok={stats.sql.ok} />SQL</span>
                                <span><StatusDot ok={stats.hdc.ok} />HDC</span>
                                <span className="ml-auto font-mono">{totalMB}MB</span>
                            </>
                        ) : error ? (
                            <span className="text-red-500">{error}</span>
                        ) : (
                            <span>loading...</span>
                        )}
                    </div>
                </div>
                <ChevronUp size={14} className="opacity-50 group-hover:opacity-100" />
            </button>
        );
    }

    // Expanded: floating panel with full breakdown
    return (
        <div className="fixed inset-0 z-50 flex items-end justify-end p-4 sm:p-6 pointer-events-none">
            <div className="bg-surface border-2 border-primary/30 rounded-2xl shadow-2xl pointer-events-auto w-[calc(100vw-2rem)] max-w-[480px] max-h-[80vh] overflow-y-auto">
                <div className="flex items-center justify-between p-4 border-b border-outline-variant/20 sticky top-0 bg-surface">
                    <div className="flex items-center gap-2">
                        <Activity size={18} className="text-primary" />
                        <div>
                            <div className="font-bold">Live Resource Monitor</div>
                            <div className="text-[10px] text-on-surface opacity-60">
                                {stats ? `Updated ${new Date(stats.generatedAt).toLocaleTimeString()} (snapshot ${stats.snapshotMs}ms)` : '-'}
                            </div>
                        </div>
                    </div>
                    <button
                        onClick={() => setExpanded(false)}
                        className="p-1 rounded hover:bg-outline-variant/20"
                        aria-label="Close"
                    >
                        <X size={16} />
                    </button>
                </div>

                {error && !stats && (
                    <div className="p-4 text-sm text-red-500">Resource probe failed: {error}</div>
                )}

                {stats && (
                    <div className="p-4 space-y-4 text-xs">
                        {/* Gateway tier */}
                        <section className="border border-outline-variant/30 rounded-lg p-3">
                            <header className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2 font-bold text-sm">
                                    <Server size={14} className="text-primary" />
                                    Node Gateway
                                </div>
                                <span className="text-[10px] opacity-60 font-mono">{stats.gateway.nodeVersion}</span>
                            </header>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono">
                                <div>RSS: <span className="text-primary">{stats.gateway.memory.rssMB} MB</span></div>
                                <div>Heap used: <span className="text-primary">{stats.gateway.memory.heapUsedMB} MB</span></div>
                                <div>Heap total: <span className="text-primary">{stats.gateway.memory.heapTotalMB} MB</span></div>
                                <div>External: <span className="text-primary">{stats.gateway.memory.externalMB} MB</span></div>
                                <div>CPU user: <span className="text-primary">{stats.gateway.cpuMs.user} ms</span></div>
                                <div>CPU sys: <span className="text-primary">{stats.gateway.cpuMs.system} ms</span></div>
                                <div>Uptime: <span className="text-primary">{stats.gateway.uptimeSec}s</span></div>
                                <div>PID: <span className="text-primary">{stats.gateway.pid}</span></div>
                            </div>
                            <div className="mt-2 pt-2 border-t border-outline-variant/20">
                                <div className="font-mono">
                                    Requests: <span className="text-primary">{stats.gateway.requests.total}</span>
                                    {' '}({stats.gateway.requests.last60s} in last 60s, avg {stats.gateway.requests.avgLatencyMsLast60s}ms)
                                </div>
                                <div className="mt-1 flex flex-wrap gap-2 font-mono">
                                    {Object.entries(stats.gateway.requests.bySource).map(([src, n]) => (
                                        <span key={src} className="px-2 py-0.5 rounded bg-primary/10 text-primary">
                                            {src}: {n}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </section>

                        {/* SQL tier */}
                        <section className="border border-outline-variant/30 rounded-lg p-3">
                            <header className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2 font-bold text-sm">
                                    <Database size={14} className="text-primary" />
                                    SQL Server
                                    <StatusDot ok={stats.sql.ok} />
                                </div>
                                <span className="text-[10px] opacity-60 font-mono">{stats.sql.host} / {stats.sql.database}</span>
                            </header>
                            {stats.sql.ok ? (
                                <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono">
                                    <div>Ping: <span className="text-primary">{stats.sql.pingMs} ms</span></div>
                                    <div>Connections: <span className="text-primary">{stats.sql.connectionCount}</span></div>
                                    <div>Process mem: <span className="text-primary">{stats.sql.physicalMemoryUsedMB} MB</span></div>
                                    <div>Mem util: <span className="text-primary">{stats.sql.memoryUtilizationPct}%</span></div>
                                    <div className="col-span-2">DB size: <span className="text-primary">{stats.sql.databaseSizeMB} MB</span></div>
                                    {stats.sql.serverEdition && (
                                        <div className="col-span-2 text-[10px] opacity-70">{stats.sql.serverEdition}</div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-red-500 font-mono">{stats.sql.error}</div>
                            )}
                        </section>

                        {/* HDC tier */}
                        <section className="border border-outline-variant/30 rounded-lg p-3">
                            <header className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2 font-bold text-sm">
                                    <Cpu size={14} className="text-primary" />
                                    HDC Engine (.NET)
                                    <StatusDot ok={stats.hdc.ok} />
                                </div>
                                <span className="text-[10px] opacity-60 font-mono">{stats.hdc.url}</span>
                            </header>
                            {stats.hdc.ok && stats.hdc.metrics ? (
                                <>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono">
                                        <div>Ping: <span className="text-primary">{stats.hdc.pingMs} ms</span></div>
                                        <div>Threads: <span className="text-primary">{stats.hdc.metrics.threads}</span></div>
                                        <div>Working set: <span className="text-primary">{stats.hdc.metrics.memory.workingSetMB} MB</span></div>
                                        <div>Private: <span className="text-primary">{stats.hdc.metrics.memory.privateMB} MB</span></div>
                                        <div>Managed heap: <span className="text-primary">{stats.hdc.metrics.memory.managedHeapMB} MB</span></div>
                                        <div>GC committed: <span className="text-primary">{stats.hdc.metrics.memory.heapCommittedMB} MB</span></div>
                                        <div>CPU total: <span className="text-primary">{stats.hdc.metrics.cpu.totalProcessorMs} ms</span></div>
                                        <div>Cores: <span className="text-primary">{stats.hdc.metrics.cpu.cores}</span></div>
                                        <div>Encodes served: <span className="text-primary">{stats.hdc.metrics.encode.totalRequests}</span></div>
                                        <div>Vector bits: <span className="text-primary">{stats.hdc.metrics.encode.vectorBits}</span></div>
                                        <div className="col-span-2">GC gens: <span className="text-primary">{stats.hdc.metrics.gc.gen0}/{stats.hdc.metrics.gc.gen1}/{stats.hdc.metrics.gc.gen2}</span></div>
                                        <div className="col-span-2 text-[10px] opacity-70">{stats.hdc.metrics.framework}</div>
                                    </div>
                                </>
                            ) : (
                                <div className="text-red-500 font-mono">{stats.hdc.error}</div>
                            )}
                        </section>

                        <div className="text-[10px] opacity-60 text-center italic">
                            Three live processes. No mocks. Polling every 4s.
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
