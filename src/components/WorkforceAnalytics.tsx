import { useState, useEffect } from 'react';
import { 
    Users, 
    Zap, 
    ShieldCheck, 
    BarChart3, 
    BrainCircuit, 
    Play, 
    Plus, 
    Trash2, 
    AlertTriangle,
    CheckCircle2,
    Info,
    Code,
    X,
    ChevronDown,
    ChevronUp,
    Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import './WorkforceAnalytics.css';
import LatencyBadge from './LatencyBadge';

interface ReadinessSummary {
    eventId: string;
    eventTitle: string;
    eliteCount: number;
    readyCount: number;
    developingCount: number;
    avgScore: number;
    department: string;
}

interface AllocationResult {
    eventId: string;
    eventTitle: string;
    requested: number;
    fulfilled: number;
    avgScore: number;
    saturation: number;
}

interface SimulationResult {
    globalReadiness: number;
    eventBreakdown: AllocationResult[];
    unassignedPoolSize: number;
    bottlenecks: AllocationResult[];
}

interface RecommendedEmployee {
    Id: string;
    FirstName: string;
    LastName: string;
    Title: string;
    Department: string;
    matchScore: number;
    explanation: {
        summary?: string;
        keywords: string[];
        weights: { history: number; skills: number };
        breakdown?: {
            historyScore: number;
            historyReason: string;
            skillsScore: number;
            skillsReason: string;
        };
    };
}

export default function WorkforceAnalytics() {
    const [summaries, setSummaries] = useState<ReadinessSummary[]>([]);
    const [eventTemplates, setEventTemplates] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [simulating, setSimulating] = useState(false);
    
    // Scenario Simulation State
    const [selectedScenario, setSelectedScenario] = useState<{eventId: string, requestedCount: number}[]>([]);
    const [simResult, setSimResult] = useState<SimulationResult | null>(null);
    const [readinessSql, setReadinessSql] = useState<any>(null);
    const [simSql, setSimSql] = useState<any>(null);
    const [sqlPanelOpen, setSqlPanelOpen] = useState<'readiness' | 'simulation' | null>(null);
    const [expandedCoverageEventId, setExpandedCoverageEventId] = useState<string | null>(null);
    const [coverageDetails, setCoverageDetails] = useState<Record<string, RecommendedEmployee[]>>({});
    const [coverageLoadingId, setCoverageLoadingId] = useState<string | null>(null);
    const [coverageErrors, setCoverageErrors] = useState<Record<string, string>>({});
    const [openTooltip, setOpenTooltip] = useState<'coverage' | 'simulator' | null>(null);

    const avgFleetAffinity = summaries.length
        ? ((summaries.reduce((acc, s) => acc + s.avgScore, 0) / summaries.length) * 100).toFixed(1)
        : '0.0';

    useEffect(() => {
        if (!sqlPanelOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setSqlPanelOpen(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [sqlPanelOpen]);

    const fetchCoverageDetails = async (eventId: string) => {
        if (coverageDetails[eventId] || coverageLoadingId === eventId) return;
        setCoverageLoadingId(eventId);
        setCoverageErrors(prev => {
            const next = { ...prev };
            delete next[eventId];
            return next;
        });

        try {
            const res = await fetch(`/api/recommendations/employees-for-event/${encodeURIComponent(eventId)}?t=${Date.now()}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const rows: RecommendedEmployee[] = data.value || data || [];
            setCoverageDetails(prev => ({ ...prev, [eventId]: rows }));
        } catch (err: any) {
            setCoverageErrors(prev => ({ ...prev, [eventId]: err?.message || 'Failed to load coverage details' }));
        } finally {
            setCoverageLoadingId(null);
        }
    };

    const toggleCoverageDetails = async (eventId: string) => {
        if (expandedCoverageEventId === eventId) {
            setExpandedCoverageEventId(null);
            return;
        }
        setExpandedCoverageEventId(eventId);
        await fetchCoverageDetails(eventId);
    };

    const splitByTier = (rows: RecommendedEmployee[]) => ({
        elite: rows.filter(r => r.matchScore >= 0.8),
        ready: rows.filter(r => r.matchScore >= 0.6 && r.matchScore < 0.8),
        developing: rows.filter(r => r.matchScore < 0.6)
    });

    const fetchData = async () => {
        try {
            const res = await fetch('/api/analytics/readiness');
            const data = await res.json();
            setSummaries(data.summaries);
            if (data._sql) setReadinessSql(data._sql);

            const eventsRes = await fetch('/api/events');
            const eventsData = await eventsRes.json();
            setEventTemplates(eventsData);
            if (Array.isArray(eventsData) && eventsData.length > 0) {
                setSelectedScenario(prev =>
                    prev.length > 0
                        ? prev
                        : eventsData.slice(0, 2).map((evt: any) => ({ eventId: evt.Id, requestedCount: 5 }))
                );
            }
        } catch (err) {
            console.error('Failed to load analytics results', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleRunSimulation = async () => {
        if (selectedScenario.length === 0) return;
        setSimulating(true);
        try {
            const res = await fetch('/api/analytics/simulate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ scenarioEvents: selectedScenario })
            });
            const data = await res.json();
            setSimResult(data);
            if (data._sql) setSimSql(data._sql);
        } catch (err) {
            console.error('Simulation failed', err);
        } finally {
            setSimulating(false);
        }
    };

    const addToScenario = (eventId: string) => {
        if (selectedScenario.find(s => s.eventId === eventId)) return;
        setSelectedScenario([...selectedScenario, { eventId, requestedCount: 5 }]);
    };

    const removeFromScenario = (eventId: string) => {
        setSelectedScenario(selectedScenario.filter(s => s.eventId !== eventId));
        setSimResult(null);
    };

    const updateRequestedCount = (eventId: string, count: number) => {
        setSelectedScenario(selectedScenario.map(s => 
            s.eventId === eventId ? { ...s, requestedCount: Math.max(1, count) } : s
        ));
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center p-20 opacity-75">
                <Loader2 className="animate-spin mr-3 text-secondary" size={32} />
                <span className="font-headline text-xl">Loading workforce readiness scores...</span>
            </div>
        );
    }

    return (
        <div data-demo="analytics-root" className="analytics-container space-y-10 animate-in fade-in duration-700">
            <header className="flex flex-col md:flex-row justify-between md:items-end gap-4">
                <div>
                    <h1 className="text-2xl sm:text-4xl font-black text-on-surface tracking-tighter font-headline flex items-center gap-3 sm:gap-4">
                        <BarChart3 className="text-primary shrink-0" size={36} />
                        Workforce Readiness Analytics
                    </h1>
                    <p className="text-on-surface-variant font-medium mt-2 text-sm sm:text-lg">
                        Multi-dimensional scenario modeling backed by the <span className="text-secondary font-bold">HDC Semantic Engine</span>
                    </p>
                </div>
                <div className="flex flex-wrap gap-3 sm:gap-4 items-center">
                    <LatencyBadge urlPrefix="/api/analytics/readiness" label="Readiness" />
                    {readinessSql && (
                        <button
                            type="button"
                            data-demo="show-sql-readiness"
                            onClick={() => setSqlPanelOpen('readiness')}
                            className="bg-surface-container-high border border-outline-variant/30 hover:border-primary/40 px-3 py-2 min-h-11 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                            title="Show the SQL and HDC pipeline behind these metrics"
                        >
                            <Code size={12} className="text-primary" /> Show SQL
                        </button>
                    )}
                    <div className="bg-surface-container-high px-5 py-3 rounded-2xl border border-outline-variant/20">
                        <span className="text-[0.7rem] uppercase font-black text-outline block mb-1">Mean Pool Affinity</span>
                        <div className="flex items-center gap-2">
                             <Zap className="text-tertiary" size={16} />
                             <span className="text-2xl font-black tracking-tighter tabular-nums">{avgFleetAffinity}%</span>
                        </div>
                    </div>
                </div>
            </header>

            {/* Show SQL modal */}
            {sqlPanelOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setSqlPanelOpen(null)}>
                    <div onClick={e => e.stopPropagation()} className="bg-surface-container-high rounded-2xl shadow-2xl border border-outline-variant/30 max-w-3xl w-full mx-6 max-h-[80vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant/20 sticky top-0 bg-surface-container-high">
                            <div>
                                <h3 className="font-bold text-lg flex items-center gap-2"><Code size={18} className="text-primary" /> Pipeline behind {sqlPanelOpen === 'readiness' ? 'Readiness' : 'Simulation'}</h3>
                                <p className="text-xs text-outline mt-0.5">Live queries and HDC calls; exactly what the gateway runs.</p>
                            </div>
                            <button onClick={() => setSqlPanelOpen(null)} className="text-outline hover:text-on-surface"><X size={18} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            {Object.entries((sqlPanelOpen === 'readiness' ? readinessSql : simSql) || {}).map(([k, v]) => (
                                <div key={k}>
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-primary mb-1">{k}</div>
                                    <pre className="bg-surface text-xs p-3 rounded-lg border border-outline-variant/20 overflow-x-auto whitespace-pre-wrap font-mono">{String(v)}</pre>
                                </div>
                            ))}
                            {!((sqlPanelOpen === 'readiness' ? readinessSql : simSql)) && (
                                <div className="text-sm text-outline italic">Run the {sqlPanelOpen === 'readiness' ? 'readiness fetch' : 'simulation'} first to populate the pipeline view.</div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* 1. CAPACITY OVERVIEW */}
                <section data-demo="analytics-coverage" className="space-y-6">
                    <h2 className="text-xl font-bold flex items-center gap-3">
                        <ShieldCheck className="text-secondary" />
                        Capability Coverage
                        <div className="relative group ml-auto flex items-center">
                            <button
                                type="button"
                                aria-label="Explain Match Affinity Score"
                                onClick={() => setOpenTooltip(openTooltip === 'coverage' ? null : 'coverage')}
                                className="p-2 text-outline hover:text-primary transition-colors cursor-pointer"
                            >
                                <Info size={16} />
                            </button>
                            <div className={`absolute right-0 bottom-full mb-2 ${openTooltip === 'coverage' ? 'block' : 'hidden group-hover:block group-focus-within:block'} w-72 max-w-[calc(100vw-2rem)] bg-surface-container-lowest text-on-surface text-xs p-4 rounded-xl border border-outline-variant/30 shadow-2xl z-20 font-normal leading-relaxed text-left normal-case`}>
                                <strong className="text-primary block mb-1">Match Affinity Score</strong>
                                Represents the semantic alignment between an employee's historic dispatch vectors (Experience) and the event's functional requirements. Elite (&gt;80%) indicates a strong contextual match.
                            </div>
                        </div>
                    </h2>
                    <div className="grid grid-cols-1 gap-4">
                        {summaries.slice(0, 4).map((sum, idx) => (
                            <motion.div 
                                key={sum.eventId}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: idx * 0.1 }}
                                className="metric-card group"
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className="font-bold text-lg">{sum.eventTitle}</h3>
                                        <span className="text-xs font-black text-secondary bg-secondary/10 px-2 py-0.5 rounded uppercase">
                                            {sum.department}
                                        </span>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-2xl font-black tracking-tighter text-primary">
                                            {(sum.avgScore * 100).toFixed(1)}%
                                        </div>
                                        <span className="text-[0.6rem] font-bold text-outline uppercase">Match Affinity</span>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <div className="flex justify-between text-xs font-bold">
                                        <span className="text-primary">Elite ({sum.eliteCount})</span>
                                        <span className="text-on-surface-variant">Ready ({sum.readyCount})</span>
                                        <span className="text-outline">Developing ({sum.developingCount})</span>
                                    </div>
                                    <div className="h-3 w-full bg-surface-container-highest rounded-sm flex overflow-hidden">
                                        <div className="h-full bg-primary" style={{ width: `${(sum.eliteCount/20)*100}%` }}></div>
                                        <div className="h-full bg-secondary" style={{ width: `${(sum.readyCount/20)*100}%` }}></div>
                                    </div>

                                    <button
                                        data-demo={idx === 0 ? 'analytics-expand-coverage' : undefined}
                                        onClick={() => toggleCoverageDetails(sum.eventId)}
                                                                                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-surface-container-high border border-outline-variant/30 hover:border-primary/40 text-on-surface-variant transition-colors"
                                    >
                                        {expandedCoverageEventId === sum.eventId ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                        {expandedCoverageEventId === sum.eventId ? 'Collapse Detail' : 'Expand Detail'}
                                    </button>

                                    {expandedCoverageEventId === sum.eventId && (
                                        <div className="mt-4 bg-surface-container-high rounded-xl border border-outline-variant/20 p-4 space-y-4">
                                            {coverageLoadingId === sum.eventId && (
                                                <div className="flex items-center gap-2 text-xs text-outline">
                                                    <Loader2 size={14} className="animate-spin" />
                                                    Loading live recommendation detail...
                                                </div>
                                            )}

                                            {coverageErrors[sum.eventId] && (
                                                <div className="text-xs text-red-500">{coverageErrors[sum.eventId]}</div>
                                            )}

                                            {coverageDetails[sum.eventId] && (() => {
                                                const grouped = splitByTier(coverageDetails[sum.eventId]);
                                                const groups = [
                                                    { key: 'elite', label: 'Elite', rows: grouped.elite, color: 'text-primary' },
                                                    { key: 'ready', label: 'Ready', rows: grouped.ready, color: 'text-secondary' },
                                                    { key: 'developing', label: 'Developing', rows: grouped.developing, color: 'text-outline' }
                                                ];

                                                return (
                                                    <div className="space-y-5">
                                                        {groups.map(group => (
                                                            <div key={group.key} className="space-y-2">
                                                                <div className={`text-[11px] font-black uppercase tracking-wider ${group.color}`}>
                                                                    {group.label} · {group.rows.length}
                                                                </div>
                                                                {group.rows.length === 0 ? (
                                                                    <div className="text-xs text-outline italic">No candidates in this tier for the current event.</div>
                                                                ) : (
                                                                    <div className="space-y-2">
                                                                        <div className="coverage-tier-scroll rounded-lg border border-outline-variant/15 divide-y divide-outline-variant/10 bg-surface/40">
                                                                            {group.rows.slice(0, 8).map((rec) => (
                                                                                <div key={`${sum.eventId}-${group.key}-${rec.Id}`} className="grid grid-cols-[3.25rem,1fr] gap-3 px-3 py-2.5 items-start">
                                                                                    <div className={`rounded-lg text-center px-1.5 py-1.5 font-black text-sm leading-tight ${group.key === 'elite' ? 'bg-primary text-white' : group.key === 'ready' ? 'bg-secondary text-white' : 'bg-surface-container-high text-on-surface border border-outline-variant/30'}`}>
                                                                                        <div>{Math.round(rec.matchScore * 100)}%</div>
                                                                                        <div className="text-[9px] uppercase tracking-wider mt-0.5">Match</div>
                                                                                    </div>
                                                                                    <div className="min-w-0 space-y-1">
                                                                                        <div className="flex items-start justify-between gap-2">
                                                                                            <div className="min-w-0">
                                                                                                <div className="text-sm font-bold truncate">{rec.FirstName} {rec.LastName}</div>
                                                                                                <div className="text-[11px] text-outline truncate">{rec.Title} • {rec.Department}</div>
                                                                                            </div>
                                                                                            {rec.explanation?.keywords?.length > 0 && (
                                                                                                <div className="hidden sm:flex flex-wrap gap-1 justify-end max-w-48">
                                                                                                    {rec.explanation.keywords.slice(0, 3).map((kw, kwIdx) => (
                                                                                                        <span key={`${rec.Id}-kw-${kwIdx}`} className="text-[9px] px-1.5 py-0.5 rounded-sm bg-surface-container-high text-on-surface-variant border border-outline-variant/20">
                                                                                                            {kw}
                                                                                                        </span>
                                                                                                    ))}
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                        <p className="coverage-summary-clamp text-[11px] text-on-surface-variant leading-relaxed">
                                                                                            {rec.explanation?.summary || 'Live HDC match based on dispatch history and skills alignment for this event profile.'}
                                                                                        </p>
                                                                                    </div>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                        {group.rows.length > 8 && (
                                                                            <div className="text-[10px] text-outline italic">Showing top 8 of {group.rows.length} in this tier.</div>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </section>

                {/* 2. SCENARIO SIMULATOR */}
                <section data-demo="analytics-simulator" className="space-y-6">
                    <h2 className="text-xl font-bold flex items-center gap-3">
                        <Zap className="text-tertiary" />
                        Scenario Simulator
                        <div className="relative group ml-auto flex items-center">
                            <button
                                type="button"
                                aria-label="Explain Greedy Contention Model"
                                onClick={() => setOpenTooltip(openTooltip === 'simulator' ? null : 'simulator')}
                                className="p-2 text-outline hover:text-tertiary transition-colors cursor-pointer"
                            >
                                <Info size={16} />
                            </button>
                            <div className={`absolute right-0 bottom-full mb-2 ${openTooltip === 'simulator' ? 'block' : 'hidden group-hover:block group-focus-within:block'} w-72 max-w-[calc(100vw-2rem)] bg-surface-container-lowest text-on-surface text-xs p-4 rounded-xl border border-outline-variant/30 shadow-2xl z-20 font-normal leading-relaxed text-left normal-case`}>
                                <strong className="text-tertiary block mb-1">Greedy Contention Model</strong>
                                Simulates concurrent event fulfillment. Employees assigned to one event are dynamically removed from the active semantic pool, exposing capacity bottlenecks and tracking fleet utilization.
                            </div>
                        </div>
                    </h2>
                    <div className="scenario-builder space-y-8">
                        <div className="space-y-4">
                            <label className="text-xs font-black text-outline uppercase tracking-widest block">Simulation Inputs (Concurrent Events)</label>
                            <div className="flex flex-wrap gap-2 min-h-15 p-2 bg-surface/30 rounded-2xl border border-dashed border-outline-variant/40 items-center justify-center">
                                {selectedScenario.length === 0 && (
                                    <span className="text-sm text-outline italic">Select event templates to model contention...</span>
                                )}
                                <AnimatePresence>
                                    {selectedScenario.map(s => {
                                        const t = eventTemplates.find(et => et.Id === s.eventId);
                                        return (
                                            <motion.div 
                                                key={s.eventId}
                                                layout
                                                initial={{ scale: 0.8, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                exit={{ scale: 0.8, opacity: 0 }}
                                                className="event-token"
                                            >
                                                <div className="flex-1">
                                                    <div className="text-xs font-bold truncate max-w-30">{t?.Title}</div>
                                                    <div className="flex items-center gap-2 mt-1">
                                                        <input 
                                                            type="number" 
                                                            value={s.requestedCount} 
                                                            onChange={(e) => updateRequestedCount(s.eventId, parseInt(e.target.value))}
                                                            className="w-12 bg-surface-container-low border border-outline-variant/30 rounded text-center text-[10px] font-black outline-none"
                                                        />
                                                        <span className="text-[10px] font-bold text-outline">POS</span>
                                                    </div>
                                                </div>
                                                <button onClick={() => removeFromScenario(s.eventId)} className="text-outline hover:text-error transition-colors">
                                                    <Trash2 size={14} />
                                                </button>
                                            </motion.div>
                                        );
                                    })}
                                </AnimatePresence>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <label className="text-xs font-black text-outline uppercase tracking-widest block">Available Templates</label>
                            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                                {eventTemplates.map(t => (
                                    <button 
                                        key={t.Id}
                                        onClick={() => addToScenario(t.Id)}
                                        disabled={!!selectedScenario.find(s => s.eventId === t.Id)}
                                        className="flex items-center gap-2 p-3 rounded-xl bg-surface-container-low border border-outline-variant/10 text-left hover:border-primary transition-all group disabled:opacity-40 disabled:grayscale"
                                    >
                                        <Plus size={14} className="group-hover:text-primary transition-colors" />
                                        <div className="overflow-hidden">
                                            <div className="text-xs font-bold truncate">{t.Title}</div>
                                            <div className="text-[10px] text-outline truncate">{t.Department} | {t.Priority}</div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button 
                            data-demo="analytics-run-sim"
                            onClick={handleRunSimulation}
                            disabled={simulating || selectedScenario.length === 0}
                            className="w-full bg-primary text-on-primary py-4 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:shadow-xl hover:shadow-primary/20 transition-all disabled:opacity-50"
                        >
                            {simulating ? (
                                <Loader2 className="animate-spin" />
                            ) : (
                                <>
                                    <Play size={18} fill="currentColor" />
                                    Run Stress Test
                                </>
                            )}
                        </button>
                    </div>

                    {/* Simulation Results */}
                    {simResult && (
                        <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-surface-container-highest rounded-2xl p-6 border border-primary/20 space-y-6"
                        >
                            <div className="flex justify-end gap-2 -mt-2 -mr-2">
                                <LatencyBadge urlPrefix="/api/analytics/simulate" label="Simulate" />
                                {simSql && (
                                    <button
                                        data-demo="show-sql-simulate"
                                        onClick={() => setSqlPanelOpen('simulation')}
                                        className="bg-surface-container-high border border-outline-variant/30 hover:border-primary/40 px-3 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors"
                                    >
                                        <Code size={10} className="text-primary" /> Show SQL
                                    </button>
                                )}
                            </div>
                            <div className="flex justify-between items-center pb-4 border-b border-outline-variant/20">
                                <div>
                                    <h3 className="font-black text-lg">Simulation Results</h3>
                                    <p className="text-xs text-outline">Projected concurrent mobilization capacity</p>
                                </div>
                                <div className="text-right">
                                    <div className={`text-3xl font-black tracking-tighter ${simResult.globalReadiness > 80 ? 'text-green-500' : simResult.globalReadiness > 50 ? 'text-amber-500' : 'text-error'}`}>
                                        {simResult.globalReadiness.toFixed(1)}%
                                    </div>
                                    <div className="text-[10px] font-black uppercase text-outline">Readiness Index</div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {simResult.eventBreakdown.map(res => (
                                    <div key={res.eventId} className="space-y-2">
                                        <div className="flex justify-between items-center text-xs font-bold">
                                            <span className="truncate max-w-50">{res.eventTitle}</span>
                                            <span className={res.fulfilled < res.requested ? 'text-error' : 'text-green-500'}>
                                                {res.fulfilled} / {res.requested} Fulfilled
                                            </span>
                                        </div>
                                        <div className="h-2 w-full bg-surface/30 rounded-full overflow-hidden">
                                            <div 
                                                className={`h-full transition-all duration-1000 ${res.fulfilled < res.requested ? 'bg-error' : 'bg-green-500'}`} 
                                                style={{ width: `${(res.fulfilled / res.requested) * 100}%` }}
                                            ></div>
                                        </div>
                                        <div className="flex justify-between text-[10px] font-medium text-outline">
                                            <span>Match Depth: {(res.avgScore * 100).toFixed(1)}%</span>
                                            {res.fulfilled < res.requested && <span className="flex items-center gap-1 text-red-400"><AlertTriangle size={10} /> Skill Contention</span>}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="p-4 bg-primary/5 rounded-xl border border-primary/20 flex gap-4 items-start">
                                <CheckCircle2 className="text-primary shrink-0" size={20} />
                                <div>
                                    <div className="text-xs font-black uppercase text-primary mb-1">Executive Summary</div>
                                    <p className="text-xs font-medium text-on-surface-variant leading-relaxed">
                                        Fleet can handle this scenario with <span className="font-bold">{simResult.globalReadiness.toFixed(1)}%</span> efficiency. 
                                        {simResult.bottlenecks.length > 0 ? (
                                            <> High-priority bottlenecks identified in <span className="text-error font-bold">{simResult.bottlenecks.length} events</span> due to semantic saturation.</>
                                        ) : (
                                            <> All concurrent requirements met within elite thresholds.</>
                                        )}
                                        Reserve capacity remains at <span className="font-bold">{simResult.unassignedPoolSize} assets</span>.
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}
                </section>
            </div>
        </div>
    );
}
