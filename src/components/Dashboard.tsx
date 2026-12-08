import React, { useState, useEffect } from 'react';
import { Users, Navigation, Zap, Lightbulb, AlertTriangle, CheckCircle, ArrowRight, BrainCircuit, ShieldCheck } from 'lucide-react';
import { DispatchRecord } from '../types';

interface WorkforceStats {
    totalEmployees: number;
    activeEmployees: number;
    readinessPercent: number;
    deptReadiness: Record<string, number>;
}

interface ReadinessSummary {
    eventId: string;
    eventTitle: string;
    eliteCount: number;
    readyCount: number;
    developingCount: number;
    avgScore: number;
    department: string;
}

interface HdcCapabilityResponse {
    generatedAt: string;
    cached: boolean;
    endpointCount: number;
    okCount: number;
    coveragePct: number;
    avgLatencyMs: number;
    capabilities: Record<string, { ok: boolean; latencyMs: number; status: number; error?: string }>;
}

interface DashboardProps {
    onNavigate?: (tab: 'dashboard' | 'directory' | 'dispatch' | 'events' | 'analytics' | 'about' | 'docs-node' | 'docs-hdc' | 'debug' | 'game') => void;
}

// Dashboard fetches its own aggregate stats from the server; never depends on
// the paginated employeeList prop so counts always reflect the full dataset.
export default function Dashboard({ onNavigate }: DashboardProps) {
    const [stats, setStats] = useState<WorkforceStats | null>(null);
    const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
    const [readinessSummaries, setReadinessSummaries] = useState<ReadinessSummary[]>([]);
    const [hdcCapabilities, setHdcCapabilities] = useState<HdcCapabilityResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const loadDashboard = () => {
        setLoading(true);
        setError(null);
        Promise.all([
            fetch('/api/stats').then(r => r.ok ? r.json() : Promise.reject(new Error(`Stats HTTP ${r.status}`))),
            fetch('/api/dispatches').then(r => r.ok ? r.json() : []),
            fetch('/api/analytics/readiness').then(r => r.ok ? r.json() : null).catch(() => null),
            fetch('/api/debug/hdc-capabilities').then(r => r.ok ? r.json() : null).catch(() => null)
        ]).then(([statsData, dispatchData, readinessData, capabilityData]) => {
            setStats(statsData);
            setDispatches(Array.isArray(dispatchData) ? dispatchData : []);
            setReadinessSummaries(readinessData?.summaries || []);
            setHdcCapabilities(capabilityData || null);
        }).catch(err => {
            console.error('Dashboard fetch error', err);
            setError(err?.message || 'Failed to load dashboard metrics');
        }).finally(() => {
            setLoading(false);
        });
    };

    useEffect(() => {
        loadDashboard();
    }, []);

    const totalEmployees = stats?.totalEmployees ?? 0;
    const activeEmployees = stats?.activeEmployees ?? 0;
    const readinessPercent = stats?.readinessPercent ?? 0;
    const depts = stats?.deptReadiness ?? {};
    // Pick the top 4 departments from the server response for the readiness bars
    const deptEntries = Object.entries(depts).slice(0, 4);
    const engineeringReadiness = depts['Engineering'] ?? deptEntries[0]?.[1] ?? 0;
    const logisticsReadiness = depts['Logistics'] ?? deptEntries[1]?.[1] ?? 0;
    const hrReadiness = depts['HR'] ?? deptEntries[2]?.[1] ?? 0;
    const salesReadiness = depts['Sales'] ?? deptEntries[3]?.[1] ?? 0;
    const deptNames = {
        Engineering: depts['Engineering'] !== undefined ? 'Engineering & Ops' : (deptEntries[0]?.[0] ?? 'Department 1'),
        Logistics: depts['Logistics'] !== undefined ? 'Logistics & Fleet' : (deptEntries[1]?.[0] ?? 'Department 2'),
        HR: depts['HR'] !== undefined ? 'HR & Administration' : (deptEntries[2]?.[0] ?? 'Department 3'),
        Sales: depts['Sales'] !== undefined ? 'Sales & Relations' : (deptEntries[3]?.[0] ?? 'Department 4'),
    };

    const activeDispatches = dispatches.filter(d => d.Status === 'Active');
    const activeDispatchCount = activeDispatches.length;
    const completedDispatchCount = dispatches.filter(d => d.Status === 'Completed').length;
    const avgSemanticAffinity = readinessSummaries.length
        ? (readinessSummaries.reduce((sum, r) => sum + r.avgScore, 0) / readinessSummaries.length) * 100
        : 0;
    const totalElite = readinessSummaries.reduce((sum, r) => sum + r.eliteCount, 0);
    const totalReady = readinessSummaries.reduce((sum, r) => sum + r.readyCount, 0);
    const totalDeveloping = readinessSummaries.reduce((sum, r) => sum + r.developingCount, 0);
    const topSemanticEvent = readinessSummaries.length
        ? [...readinessSummaries].sort((a, b) => b.avgScore - a.avgScore)[0]
        : null;
    const capabilityEntries = Object.entries(hdcCapabilities?.capabilities || {});
    const totalDepts = Object.keys(depts).length;

    if (error && !stats) {
        return (
            <div className="bg-surface-container-lowest p-8 rounded-2xl border border-error/30 text-center space-y-3">
                <p className="text-sm font-bold text-error">Dashboard metrics failed to load: {error}</p>
                <button
                    type="button"
                    onClick={loadDashboard}
                    className="min-h-11 px-4 py-2 bg-primary text-on-primary text-xs font-bold rounded-xl cursor-pointer"
                >
                    Retry Dashboard Load
                </button>
            </div>
        );
    }

    return (
        <div data-demo="dashboard-root" className="space-y-10 w-full animate-in fade-in">
            {/* Header Metrics */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Active Employees */}
                <div className="bg-surface-container-lowest p-6 sm:p-8 rounded-2xl border border-outline-variant/15 shadow-sm flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                        <div className="bg-secondary-container p-3 rounded-xl">
                            <Users className="text-primary" size={24} fill="currentColor" />
                        </div>
                        <span className="text-on-surface-variant font-label text-xs uppercase tracking-widest font-semibold">
                            {loading ? 'Loading...' : `${activeEmployees.toLocaleString()} Active Roster`}
                        </span>
                    </div>
                    <div className="mt-8">
                        <p className="text-on-surface-variant font-label text-sm mb-1">Total Active Employees</p>
                        <h3 className="text-4xl font-headline font-extrabold text-on-surface tabular-nums">{totalEmployees.toLocaleString()}</h3>
                    </div>
                </div>

                {/* Active Dispatch Events */}
                <div className="bg-surface-container-lowest p-6 sm:p-8 rounded-2xl border border-outline-variant/15 shadow-sm flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                        <div className="bg-tertiary-fixed p-3 rounded-xl">
                            <Navigation className="text-tertiary" size={24} fill="currentColor" />
                        </div>
                        <span className="text-tertiary font-label text-xs font-bold px-2.5 py-1 bg-tertiary-fixed rounded-lg">
                            {completedDispatchCount.toLocaleString()} Completed
                        </span>
                    </div>
                    <div className="mt-8">
                        <p className="text-on-surface-variant font-label text-sm mb-1">Active Dispatch Events</p>
                        <h3 className="text-4xl font-headline font-extrabold text-on-surface tabular-nums">{activeDispatchCount.toLocaleString()}</h3>
                    </div>
                </div>

                {/* Workforce Readiness Score */}
                <div className="bg-primary-container p-6 sm:p-8 rounded-2xl shadow-sm flex flex-col justify-between text-white relative">
                    <div className="relative z-10">
                        <div className="flex justify-between items-start">
                            <div className="bg-white/20 p-3 rounded-xl">
                                <Zap size={24} fill="currentColor" />
                            </div>
                            <span className="text-white/90 font-label text-xs font-semibold uppercase tracking-wider">
                                {totalDepts} Departments
                            </span>
                        </div>
                        <div className="mt-8">
                            <p className="text-white/90 font-label text-sm mb-1">Workforce Readiness</p>
                            <h3 className="text-5xl font-headline font-extrabold tabular-nums">{readinessPercent}<span className="text-2xl font-medium">%</span></h3>
                        </div>
                    </div>
                </div>
            </section>

            {/* Semantic Command Layer */}
            <section data-demo="dashboard-semantic-overview" className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 shadow-sm">
                    <div className="flex items-start justify-between mb-4">
                        <div>
                            <div className="text-[10px] uppercase tracking-widest text-outline font-bold">Semantic Affinity</div>
                            <h4 className="text-2xl font-black text-primary mt-1">{avgSemanticAffinity.toFixed(1)}%</h4>
                        </div>
                        <BrainCircuit className="text-primary" size={22} />
                    </div>
                    <p className="text-xs text-on-surface-variant leading-relaxed mb-4">
                        Cross-event average semantic alignment of the active workforce against current event templates.
                    </p>
                    <div className="grid grid-cols-3 gap-2 text-[10px] font-bold">
                        <div className="bg-primary/10 text-primary rounded-lg px-2 py-2 text-center">Elite<br />{totalElite}</div>
                        <div className="bg-secondary/10 text-secondary rounded-lg px-2 py-2 text-center">Ready<br />{totalReady}</div>
                        <div className="bg-surface-container-high text-on-surface-variant rounded-lg px-2 py-2 text-center">Developing<br />{totalDeveloping}</div>
                    </div>
                </div>

                <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 shadow-sm">
                    <div className="flex items-start justify-between mb-4">
                        <div>
                            <div className="text-[10px] uppercase tracking-widest text-outline font-bold">Top Semantic Event</div>
                            <h4 className="text-lg font-black text-on-surface mt-1 leading-tight">{topSemanticEvent?.eventTitle || 'No active templates'}</h4>
                        </div>
                        <ShieldCheck className="text-secondary" size={22} />
                    </div>
                    {topSemanticEvent ? (
                        <>
                            <div className="text-xs text-outline mb-2">{topSemanticEvent.department}</div>
                            <div className="text-sm font-bold text-primary mb-3">{(topSemanticEvent.avgScore * 100).toFixed(1)}% affinity</div>
                            <div className="h-2 bg-surface-container-highest rounded-full overflow-hidden">
                                <div className="h-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, topSemanticEvent.avgScore * 100))}%` }} />
                            </div>
                        </>
                    ) : (
                        <p className="text-xs text-outline italic">Run analytics to populate semantic leaderboard data.</p>
                    )}
                </div>

                <div className="bg-surface-container-lowest p-6 rounded-2xl border border-outline-variant/10 shadow-sm">
                    <div className="flex items-start justify-between mb-4">
                        <div>
                            <div className="text-[10px] uppercase tracking-widest text-outline font-bold">HDC API Coverage</div>
                            <h4 className="text-2xl font-black text-on-surface mt-1">{hdcCapabilities ? `${hdcCapabilities.coveragePct.toFixed(1)}%` : '-'}</h4>
                        </div>
                        <Zap className="text-amber-500" size={22} />
                    </div>
                    {hdcCapabilities ? (
                        <>
                            <p className="text-xs text-on-surface-variant mb-3">
                                {hdcCapabilities.okCount}/{hdcCapabilities.endpointCount} semantic spec endpoints validated. Avg latency: {hdcCapabilities.avgLatencyMs}ms {hdcCapabilities.cached ? '(cached)' : '(live)'}.
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {capabilityEntries.map(([name, cap]) => (
                                    <span
                                        key={name}
                                        className={`text-[9px] uppercase tracking-wider font-bold px-2 py-1 rounded-sm border ${cap.ok ? 'bg-primary/10 text-primary border-primary/20' : 'bg-error/10 text-error border-error/30'}`}
                                        title={cap.ok ? `OK · ${cap.latencyMs}ms` : cap.error || `HTTP ${cap.status}`}
                                    >
                                        {name}
                                    </span>
                                ))}
                            </div>
                        </>
                    ) : (
                        <p className="text-xs text-outline italic">Capability sweep unavailable.</p>
                    )}
                </div>
            </section>

            {/* Workforce Readiness Visualization Section */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                <div className="bg-surface-container-low p-6 sm:p-8 rounded-2xl border border-outline-variant/15">
                    <div className="flex justify-between items-center mb-8">
                        <h4 className="font-headline font-bold text-xl text-primary">Readiness Distribution</h4>
                        {onNavigate && (
                            <button
                                type="button"
                                onClick={() => onNavigate('analytics')}
                                className="min-h-11 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/10 rounded-lg transition-colors cursor-pointer"
                            >
                                Open Analytics
                            </button>
                        )}
                    </div>

                    {/* Stacked Horizontal Readiness Bars */}
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <div className="flex justify-between font-label text-sm">
                                <span className="text-on-surface">{deptNames.Engineering}</span>
                                <span className="font-bold tabular-nums">{engineeringReadiness}%</span>
                            </div>
                            <div className="w-full h-3 bg-surface-container-highest rounded-sm overflow-hidden">
                                <div className="h-full bg-primary rounded-sm transition-all duration-1000" style={{ width: `${engineeringReadiness}%` }}></div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between font-label text-sm">
                                <span className="text-on-surface">{deptNames.Logistics}</span>
                                <span className="font-bold tabular-nums">{logisticsReadiness}%</span>
                            </div>
                            <div className="w-full h-3 bg-surface-container-highest rounded-sm overflow-hidden">
                                <div className="h-full bg-primary-container rounded-sm transition-all duration-1000" style={{ width: `${logisticsReadiness}%` }}></div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between font-label text-sm">
                                <span className="text-on-surface">{deptNames.HR}</span>
                                <span className="font-bold tabular-nums">{hrReadiness}%</span>
                            </div>
                            <div className="w-full h-3 bg-surface-container-highest rounded-sm overflow-hidden">
                                <div className="h-full bg-primary rounded-sm transition-all duration-1000" style={{ width: `${hrReadiness}%` }}></div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between font-label text-sm">
                                <span className="text-on-surface">{deptNames.Sales}</span>
                                <span className="font-bold tabular-nums">{salesReadiness}%</span>
                            </div>
                            <div className="w-full h-3 bg-surface-container-highest rounded-sm overflow-hidden">
                                <div className="h-full bg-tertiary-container rounded-sm transition-all duration-1000" style={{ width: `${salesReadiness}%` }}></div>
                            </div>
                        </div>
                    </div>

                    {/* Live Database Readiness Summary */}
                    <div className="mt-10 p-5 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
                        <div className="flex gap-4 items-start">
                            <Lightbulb className="text-tertiary mt-0.5 shrink-0" size={20} fill="currentColor" />
                            <p className="text-sm font-body text-on-surface-variant leading-relaxed">
                                <strong className="text-on-surface">Live Roster Summary:</strong>{' '}
                                {activeEmployees} of {totalEmployees} personnel are currently active across {totalDepts} departments ({readinessPercent}% readiness), with {activeDispatchCount} active dispatches in progress.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Recent Alerts Feed */}
                <div className="space-y-6">
                    <h4 className="font-headline font-bold text-xl text-primary px-2">Active Dispatch Queue</h4>
                    <div className="space-y-4">
                        {activeDispatches.length > 0 ? activeDispatches.slice(0, 3).map((d) => (
                            <button
                                key={d.Id}
                                type="button"
                                onClick={() => onNavigate?.('dispatch')}
                                className="w-full text-left flex items-center gap-4 sm:gap-6 p-5 sm:p-6 bg-surface-container-lowest rounded-2xl shadow-sm hover:bg-surface-container-high transition-colors cursor-pointer group border border-outline-variant/15"
                            >
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${d.Priority === 'Critical' ? 'bg-error-container text-error' : d.Priority === 'High' ? 'bg-secondary-container text-primary' : 'bg-tertiary-fixed text-tertiary'}`}>
                                    {d.Priority === 'Critical' ? <AlertTriangle size={24} /> : d.Priority === 'High' ? <CheckCircle size={24} /> : <Zap size={24} />}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-on-surface font-semibold text-sm truncate">Active Dispatch: {d.Title}</p>
                                    <p className="text-on-surface-variant text-xs mt-1 truncate">{d.Position} at {d.Location} ({d.Department})</p>
                                </div>
                                <span className="text-[10px] text-outline font-label uppercase shrink-0">
                                    {d.DateArrived ? new Date(d.DateArrived).toLocaleDateString() : 'N/A'}
                                </span>
                            </button>
                        )) : (
                            <div className="p-6 text-center text-on-surface-variant text-sm border border-outline-variant/15 rounded-2xl">
                                No active dispatches in queue. Open the Dispatch view to assign personnel to an event.
                            </div>
                        )}
                    </div>
                    
                    <button
                        type="button"
                        onClick={() => onNavigate?.('events')}
                        className="w-full min-h-11 py-3 px-4 text-primary font-headline font-bold text-sm hover:bg-primary/5 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                        View All Semantic Events
                        <ArrowRight size={16} />
                    </button>
                </div>
            </section>
        </div>
    );
}
