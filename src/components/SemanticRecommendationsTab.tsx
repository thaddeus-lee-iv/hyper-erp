import React, { useState, useEffect } from 'react';
import { Activity, GitCompare, X } from 'lucide-react';
import RecommendationCard from './RecommendationCard';
import VectorBitGrid from './VectorBitGrid';
import LatencyBadge from './LatencyBadge';

interface RecommendedEvent {
    Id: string;
    Title: string;
    Location: string;
    Priority: string;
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

interface SemanticRecommendationsTabProps {
    employeeId: string;
}

const SemanticRecommendationsTab: React.FC<SemanticRecommendationsTabProps> = ({ employeeId }) => {
    const [recommendations, setRecommendations] = useState<RecommendedEvent[]>([]);
    const [loading, setLoading] = useState(true);

    const [refreshKey, setRefreshKey] = useState(0);
    const [compareIds, setCompareIds] = useState<string[]>([]);
    const [compareData, setCompareData] = useState<Array<{ eventId: string; title: string; priority: string; location: string; sourceText: string; hex: string }> | null>(null);
    const [compareLoading, setCompareLoading] = useState(false);
    const [compareError, setCompareError] = useState<string | null>(null);
    const [dispatchedEventIds, setDispatchedEventIds] = useState<string[]>([]);

    useEffect(() => {
        if (!compareData) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setCompareData(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [compareData]);

    const handleDispatchToEvent = async (eventId: string, eventTitle: string) => {
        if (dispatchedEventIds.includes(eventId)) return;
        try {
            const res = await fetch('/api/dispatches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: `dsp-${Date.now()}`,
                    employeeId,
                    eventId,
                    position: eventTitle.split('-')[1]?.trim() || 'Field Specialist',
                    rateType: 'Hourly',
                    rate: 85,
                    status: 'Scheduled'
                })
            });
            if (res.ok) {
                setDispatchedEventIds(prev => [...prev, eventId]);
            }
        } catch (err) {
            console.error('Failed to create dispatch from recommendation', err);
        }
    };

    const toggleCompare = (id: string) => {
        setCompareIds(prev => {
            if (prev.includes(id)) return prev.filter(x => x !== id);
            if (prev.length >= 2) return [prev[1], id];
            return [...prev, id];
        });
    };

    const openCompare = async () => {
        if (compareIds.length !== 2) return;
        setCompareLoading(true);
        setCompareError(null);
        try {
            const data = await Promise.all(compareIds.map(async id => {
                const r = await fetch(`/api/events/${encodeURIComponent(id)}/vector`);
                if (!r.ok) throw new Error(`HTTP ${r.status} for ${id}`);
                return r.json();
            }));
            setCompareData(data);
        } catch (e: any) {
            setCompareError(e.message || 'failed');
        } finally {
            setCompareLoading(false);
        }
    };

    useEffect(() => {
        const fetchRecommendations = async () => {
            setLoading(true);
            try {
                const res = await fetch(`/api/recommendations/events-for-employee/${employeeId}?t=${Date.now()}`);
                if (!res.ok) throw new Error('Failed to fetch');
                const data = await res.json();
                setRecommendations(data.value || data); // Handle both wrapped and unwrapped responses
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        fetchRecommendations();
    }, [employeeId, refreshKey]);

    const handleRefresh = () => setRefreshKey(prev => prev + 1);

    if (loading) {
        return (
            <div className="recommendations-loading">
                <div className="loading-shimmer"></div>
                <p>Ranking active events by 8,192-bit vector similarity...</p>
            </div>
        );
    }

    return (
        <div className="recommendations-tab">
            <header className="tab-header flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-xl font-bold">Suggested Event Dispatches</h2>
                    <p className="text-sm text-on-surface-variant">Top matches based on semantic audit of skills and chronological history.</p>
                </div>
                <button 
                    onClick={handleRefresh}
                    className="flex items-center gap-2 px-4 py-2 bg-secondary/10 text-secondary rounded-xl font-bold text-xs hover:bg-secondary/20 transition-all border border-secondary/20"
                >
                    <Activity size={14} className={loading ? 'animate-spin' : ''} />
                    Refresh Search
                </button>
            </header>

            {compareIds.length > 0 && (
                <div data-demo="employee-compare-bar" className="mb-4 p-3 bg-primary/5 border border-primary/20 rounded-xl flex items-center gap-3 text-xs">
                    <GitCompare size={14} className="text-primary" />
                    <span className="font-bold text-primary uppercase tracking-wider">Compare</span>
                    <span className="text-on-surface-variant">{compareIds.length}/2 selected · pick another event card to add</span>
                    <button onClick={() => { setCompareIds([]); setCompareData(null); }} className="ml-auto text-outline hover:text-on-surface text-[10px] font-bold uppercase">Clear</button>
                    <button
                        data-demo="employee-compare-open"
                        onClick={openCompare}
                        disabled={compareIds.length !== 2 || compareLoading}
                        className="px-3 py-1.5 bg-primary text-on-primary rounded-md font-bold disabled:opacity-40 flex items-center gap-1"
                    >
                        <GitCompare size={12} /> {compareLoading ? 'Encoding...' : 'Compare side-by-side'}
                    </button>
                </div>
            )}

            {compareError && !compareData && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-600 flex items-center justify-between">
                    <span><strong className="font-bold">Compare failed:</strong> {compareError}</span>
                    <button onClick={() => setCompareError(null)} className="text-red-600/70 hover:text-red-600 text-[10px] font-bold uppercase">Dismiss</button>
                </div>
            )}

            {compareData && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setCompareData(null)}>
                    <div data-demo="employee-compare-modal" onClick={e => e.stopPropagation()} className="bg-surface-container-high rounded-2xl shadow-2xl border border-outline-variant/30 max-w-5xl w-full mx-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant/20 sticky top-0 bg-surface-container-high">
                            <div>
                                <h3 className="font-bold text-lg flex items-center gap-2"><GitCompare size={18} className="text-primary" /> Side-by-side: live HDC vectors</h3>
                                <p className="text-xs text-outline mt-0.5">Both event vectors encoded just now from the live Events table payload.</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <LatencyBadge urlPrefix="/api/events/" label="HDC encode" />
                                <button data-demo="employee-compare-close" onClick={() => setCompareData(null)} className="text-outline hover:text-on-surface"><X size={18} /></button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
                            {compareData.map((d) => (
                                <div key={d.eventId} className="space-y-3">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-outline">Event</div>
                                        <div className="font-bold text-lg">{d.title}</div>
                                        <div className="text-xs text-outline">{d.priority} · {d.location}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-outline mb-1">HDC bit grid (8192 bits)</div>
                                        <VectorBitGrid hex={d.hex} cols={64} cell={4} />
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold uppercase tracking-wider text-outline mb-1">Source text</div>
                                        <div className="text-[11px] font-mono p-2 bg-surface rounded border border-outline-variant/20 max-h-32 overflow-y-auto">{d.sourceText || '(empty)'}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        {compareError && (
                            <div className="px-6 pb-4 text-xs text-red-600">{compareError}</div>
                        )}
                    </div>
                </div>
            )}

            <div className="recommendations-list">
                {recommendations.length > 0 ? (
                    recommendations.map((rec, idx) => (
                        <div key={rec.Id} className="relative">
                            <button
                                type="button"
                                data-demo={idx < 2 ? `employee-compare-toggle-${idx}` : undefined}
                                onClick={() => toggleCompare(rec.Id)}
                                className={`absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${compareIds.includes(rec.Id) ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-outline hover:text-primary border border-outline-variant/30'}`}
                                title="Add to compare (max 2)"
                                aria-pressed={compareIds.includes(rec.Id)}
                            >
                                <GitCompare size={10} /> {compareIds.includes(rec.Id) ? 'Selected' : 'Compare'}
                            </button>
                            <RecommendationCard
                                dataDemo={idx === 0 ? "recommendation-card-0" : undefined}
                                title={rec.Title}
                                subtitle={`${rec.Location} • ${rec.Priority} Priority`}
                                score={rec.matchScore}
                                explanation={{
                                    summary: rec.explanation?.summary || 'Live HDC event match based on this employee profile and dispatch history.',
                                    keywords: rec.explanation?.keywords || [],
                                    suggestions: [],
                                    weights: rec.explanation?.weights || { history: 50, skills: 50 },
                                    breakdown: rec.explanation?.breakdown
                                }}
                                onAction={() => handleDispatchToEvent(rec.Id, rec.Title)}
                                actionLabel={dispatchedEventIds.includes(rec.Id) ? 'Dispatched ✓' : 'Dispatch to Event'}
                            />
                        </div>
                    ))
                ) : (
                    <div className="empty-state">
                        <p>No suitable events found for this profile yet.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SemanticRecommendationsTab;
