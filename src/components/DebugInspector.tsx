import { useEffect, useState } from 'react';
import { Database, RefreshCw, Server, Cpu, VectorSquare } from 'lucide-react';
import LatencyBadge from './LatencyBadge';
import VectorBitGrid from './VectorBitGrid';

interface SeedStats {
    generatedAt: string;
    counts: Record<string, number | string>;
    sql: string;
    tables: string[];
}

const COUNT_LABELS: Record<string, string> = {
    employees: 'Employees',
    events: 'Events',
    eventsWithVector: 'Events w/ HDC vector',
    dispatches: 'Active dispatches',
    clients: 'Clients',
    contactMethods: 'Contact methods',
    eavNodes: 'EAV nodes total',
    eavLeafAttributes: 'EAV leaf attributes',
    eavRootFolders: 'EAV root folders',
    eavValues: 'EAV populated values',
    departments: 'Departments',
};

export default function DebugInspector() {
    const [stats, setStats] = useState<SeedStats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [employeeId, setEmployeeId] = useState('');
    const [vector, setVector] = useState<{ name: string; hex: string; sourceText: string } | null>(null);
    const [vectorErr, setVectorErr] = useState<string | null>(null);
    const [vectorLoading, setVectorLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const r = await fetch('/api/debug/seed-stats');
            if (!r.ok) throw new Error('HTTP ' + r.status);
            setStats(await r.json());
            setError(null);
        } catch (e: any) {
            setError(e.message || 'failed');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const fetchVector = async () => {
        if (!employeeId.trim()) return;
        setVectorLoading(true);
        setVectorErr(null);
        try {
            const r = await fetch(`/api/employees/${encodeURIComponent(employeeId.trim())}/vector`);
            if (!r.ok) throw new Error('HTTP ' + r.status);
            setVector(await r.json());
        } catch (e: any) {
            setVectorErr(e.message || 'failed');
            setVector(null);
        } finally {
            setVectorLoading(false);
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold font-display flex items-center gap-3">
                        <Database size={24} className="text-primary" /> Live Seed Inspector
                    </h1>
                    <p className="text-sm text-outline mt-1">Real row counts pulled from the database every time you click refresh. No mocks, no caching.</p>
                </div>
                <div className="flex items-center gap-3">
                    <LatencyBadge urlPrefix="/api/debug/seed-stats" label="Seed" />
                    <button
                        onClick={load}
                        disabled={loading}
                        className="bg-primary text-on-primary px-4 py-2 rounded-md text-sm font-bold flex items-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
            </div>

            {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-700 rounded-xl text-sm">
                    Failed to load: {error}
                </div>
            )}

            {stats && (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {Object.entries(COUNT_LABELS).map(([key, label]) => (
                            <div key={key} className="p-5 bg-surface-container-low rounded-2xl border border-outline-variant/20">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-outline">{label}</div>
                                <div className="text-3xl font-bold text-primary mt-1 tabular-nums">{stats.counts[key] ?? '-'}</div>
                            </div>
                        ))}
                    </div>

                    <div className="p-5 bg-surface-container-low rounded-2xl border border-outline-variant/20 text-xs">
                        <div className="flex items-center gap-2 text-outline mb-2">
                            <Server size={14} /> Last activity timestamps
                        </div>
                        <div className="font-mono">
                            <div>ResourceAttributeValue.MAX(Updated): <span className="text-primary">{stats.counts.lastFieldUpdate as string || '-'}</span></div>
                            <div>Dispatches.MAX(DateArrived): <span className="text-primary">{stats.counts.lastDispatchArrived as string || '-'}</span></div>
                            <div className="mt-2 text-outline">Snapshot taken at <span className="text-on-surface">{new Date(stats.generatedAt).toLocaleString()}</span></div>
                        </div>
                    </div>
                </>
            )}

            {/* Live HDC vector inspector */}
            <div className="p-5 bg-surface-container-low rounded-2xl border border-outline-variant/20">
                <div className="flex items-center gap-2 mb-3">
                    <Cpu size={16} className="text-primary" />
                    <h2 className="font-bold">Encode an employee live (HDC engine)</h2>
                    <LatencyBadge urlPrefix="/api/employees/" label="HDC" className="ml-auto" />
                </div>
                <div className="flex items-center gap-2 mb-4">
                    <input
                        className="flex-1 bg-surface-container-high border border-outline-variant/30 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                        placeholder="Employee Id (e.g. emp-0001)"
                        value={employeeId}
                        onChange={e => setEmployeeId(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') fetchVector(); }}
                    />
                    <button
                        onClick={fetchVector}
                        disabled={vectorLoading || !employeeId.trim()}
                        className="bg-primary text-on-primary px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50 flex items-center gap-2"
                    >
                        <VectorSquare size={14} /> Encode
                    </button>
                </div>
                {vectorErr && <div className="text-xs text-red-600 mb-3">{vectorErr}</div>}
                {vector && (
                    <div className="grid md:grid-cols-2 gap-4">
                        <div>
                            <div className="text-xs text-outline mb-1">Subject</div>
                            <div className="font-bold">{vector.name}</div>
                            <div className="text-xs text-outline mt-2 mb-1">Source text fed to HDC.encode()</div>
                            <div className="text-[11px] font-mono p-3 bg-surface-container-high rounded-lg border border-outline-variant/20 max-h-40 overflow-y-auto">
                                {vector.sourceText || '(empty)'}
                            </div>
                            <div className="text-xs text-outline mt-2 mb-1">Hex (first 80 chars)</div>
                            <div className="text-[10px] font-mono break-all text-primary">{vector.hex.slice(0, 80)}...</div>
                        </div>
                        <div>
                            <div className="text-xs text-outline mb-1">Bit grid (8192 bits)</div>
                            <VectorBitGrid hex={vector.hex} cols={64} cell={4} />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
