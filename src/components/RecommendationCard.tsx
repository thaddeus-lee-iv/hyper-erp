import React, { useState } from 'react';
import { Info, Database, ChevronDown, ChevronUp } from 'lucide-react';
import './RecommendationCard.css';

interface Suggestion {
    text: string;
    reasoning: string;
    supportingFields: { name: string; value: string; path?: string }[];
}

interface Explanation {
    keywords: string[];
    summary: string;
    suggestions?: (string | Suggestion)[];
    weights: {
        history: number;
        skills: number;
    };
    breakdown?: {
        historyScore: number;
        historyReason: string;
        historyEvidence?: { name: string; value: string; path?: string }[];
        skillsScore: number;
        skillsReason: string;
        skillsEvidence?: { name: string; value: string; path?: string }[];
    };
}

interface RecommendationCardProps {
    title: string;
    subtitle: string;
    score: number;
    explanation: Explanation;
    onAction?: () => void;
    actionLabel?: string;
    dataDemo?: string;
}

const RecommendationCard: React.FC<RecommendationCardProps> = ({ 
    title, 
    subtitle, 
    score, 
    explanation, 
    onAction, 
    actionLabel = "Dispatch",
    dataDemo
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showBreakdown, setShowBreakdown] = useState(false);
    const [showHistorySource, setShowHistorySource] = useState(false);
    const [showSkillsSource, setShowSkillsSource] = useState(false);
    const [expandedSuggestionIdx, setExpandedSuggestionIdx] = useState<number | null>(null);
    const [showSourceIdx, setShowSourceIdx] = useState<number | null>(null);
    const explainDataDemo = dataDemo ? dataDemo.replace('recommendation-card', 'explain-btn') : undefined;
    const actionDataDemo = dataDemo ? dataDemo.replace('recommendation-card', 'action-btn') : undefined;

    const toggleSuggestion = (idx: number) => {
        if (expandedSuggestionIdx === idx) {
            setExpandedSuggestionIdx(null);
            setShowSourceIdx(null);
        } else {
            setExpandedSuggestionIdx(idx);
            setShowSourceIdx(null);
        }
    };

    const renderEvidenceGrid = (evidence: { name: string; value: string; path?: string }[]) => (
        <div className="source-fields-grid animated fadeIn mt-2">
            {evidence.map((f, fi) => (
                <div key={fi} className="source-field-tag">
                    {f.path && <span className="field-path">[{f.path}] </span>}
                    <span className="field-name">{f.name}:</span>
                    <span className="field-value">{f.value}</span>
                </div>
            ))}
        </div>
    );

    return (
        <div className="recommendation-card" data-demo={dataDemo}>
            <div className="card-main">
                <div className="score-badge group relative" tabIndex={0}>
                    <span className="percent">{Math.round(score * 100)}%</span>
                    <span className="label">Match</span>
                    {/* Hover/focus popover with quick breakdown; same data, no click needed */}
                    {explanation.breakdown && (
                        <div className="absolute left-1/2 top-full mt-2 -translate-x-1/2 z-30 hidden group-hover:block group-focus-within:block w-64 bg-surface-container-high text-on-surface text-[11px] p-3 rounded-lg border border-outline-variant/30 shadow-2xl pointer-events-none normal-case font-normal text-left leading-relaxed">
                            <div className="font-bold text-primary mb-2 uppercase tracking-wider text-[10px]">Score breakdown</div>
                            <div className="flex justify-between mb-1">
                                <span className="text-secondary font-medium">Experience</span>
                                <span className="font-mono">+{explanation.breakdown.historyScore} pts</span>
                            </div>
                            <div className="text-on-surface-variant text-[10px] mb-2">{explanation.breakdown.historyReason}</div>
                            <div className="flex justify-between mb-1 border-t border-outline-variant/20 pt-2">
                                <span className="text-primary font-medium">Skills</span>
                                <span className="font-mono">+{explanation.breakdown.skillsScore} pts</span>
                            </div>
                            <div className="text-on-surface-variant text-[10px]">{explanation.breakdown.skillsReason}</div>
                            <div className="mt-2 pt-2 border-t border-outline-variant/20 text-[9px] text-outline italic">Click "Explain Why" for full evidence.</div>
                        </div>
                    )}
                </div>
                <div className="card-info">
                    <h3>{title}</h3>
                    <p>{subtitle}</p>
                </div>
                <div className="card-actions">
                    <button data-demo={explainDataDemo} className="explain-btn" onClick={() => setIsExpanded(!isExpanded)}>
                        {isExpanded ? 'Hide Details' : 'Explain Why'}
                    </button>
                    {onAction && <button data-demo={actionDataDemo} className="primary-btn" onClick={onAction}>{actionLabel}</button>}
                </div>
            </div>

            {isExpanded && (
                <div className="card-explanation animated fadeIn">
                    <div className="insight-summary mb-4">
                        <p className="text-sm font-medium text-primary bg-primary/5 p-3 rounded-lg border border-primary/10">
                            Semantic Match Summary: {explanation.summary}
                        </p>
                    </div>

                    <div className="explanation-grid">
                        <div className="weight-section">
                            <h4 className="flex items-center gap-2 group relative">
                                Similarity Breakdown
                                <button
                                    type="button"
                                    onClick={() => setShowBreakdown(!showBreakdown)}
                                    aria-label="How is similarity calculated?"
                                    className="text-secondary hover:text-primary cursor-pointer"
                                >
                                    <Info size={14} />
                                </button>
                                {/* Hover/focus Explanation */}
                                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block group-focus-within:block w-56 max-w-[calc(100vw-2rem)] bg-surface-container-lowest text-on-surface text-[10px] sm:text-xs p-3 rounded-lg border border-outline-variant/30 shadow-xl z-30 pointer-events-none normal-case leading-relaxed font-normal">
                                    <strong className="text-primary block mb-1">How is this calculated?</strong>
                                    The semantic engine analyzes the dispatch history (Experience) and the employee's certifications/custom fields (Skills) independently against the event requirements, producing a weighted composite score representing overall capability.
                                </div>
                            </h4>
                            <div 
                                className="weight-bar cursor-pointer hover:ring-2 ring-primary/30 transition-all"
                                onClick={() => setShowBreakdown(!showBreakdown)}
                            >
                                <div 
                                    className="weight-segment history" 
                                    style={{ width: `${explanation.weights.history}%` }}
                                    title={`Experience: ${explanation.weights.history}%`}
                                >
                                    <span>{explanation.weights.history}% Exp</span>
                                </div>
                                <div 
                                    className="weight-segment skills" 
                                    style={{ width: `${explanation.weights.skills}%` }}
                                    title={`Skills: ${explanation.weights.skills}%`}
                                >
                                    <span>{explanation.weights.skills}% Skills</span>
                                </div>
                            </div>
                            
                            {/* Slide down breakdown data */}
                            {showBreakdown && explanation.breakdown && (
                                <div className="mt-3 p-3 bg-surface-container-low rounded-lg border border-outline-variant/20 space-y-4 text-xs animate-in fade-in slide-in-from-top-2 duration-300">
                                    <div>
                                        <div className="flex justify-between font-bold mb-1">
                                            <span className="text-secondary">Experience Contribution</span>
                                            <span className="text-secondary">+{explanation.breakdown.historyScore} pts</span>
                                        </div>
                                        <p className="text-on-surface-variant text-[10px]">{explanation.breakdown.historyReason}</p>
                                        
                                        {explanation.breakdown.historyEvidence && explanation.breakdown.historyEvidence.length > 0 && (
                                            <div className="mt-2 text-[9px]">
                                                <button 
                                                    className="text-secondary/70 hover:text-secondary flex items-center gap-1 transition-colors"
                                                    onClick={() => setShowHistorySource(!showHistorySource)}
                                                >
                                                    <Database size={8} /> {showHistorySource ? 'Hide Evidence' : 'View Experience Evidence'}
                                                </button>
                                                {showHistorySource && renderEvidenceGrid(explanation.breakdown.historyEvidence)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="border-t border-outline-variant/10 pt-2">
                                        <div className="flex justify-between font-bold mb-1">
                                            <span className="text-primary">Skills Contribution</span>
                                            <span className="text-primary">+{explanation.breakdown.skillsScore} pts</span>
                                        </div>
                                        <p className="text-on-surface-variant text-[10px]">{explanation.breakdown.skillsReason}</p>

                                        {explanation.breakdown.skillsEvidence && explanation.breakdown.skillsEvidence.length > 0 && (
                                            <div className="mt-2 text-[9px]">
                                                <button 
                                                    className="text-primary/70 hover:text-primary flex items-center gap-1 transition-colors"
                                                    onClick={() => setShowSkillsSource(!showSkillsSource)}
                                                >
                                                    <Database size={8} /> {showSkillsSource ? 'Hide Evidence' : 'View Skills Evidence'}
                                                </button>
                                                {showSkillsSource && renderEvidenceGrid(explanation.breakdown.skillsEvidence)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="keyword-section">
                            <h4>Matching Traits</h4>
                            <div className="keyword-tags">
                                {explanation.keywords.map((kw, i) => (
                                    <span key={i} className="trait-tag">{kw}</span>
                                ))}
                            </div>
                        </div>
                    </div>

                    {explanation.suggestions && explanation.suggestions.length > 0 && (
                        <div className="suggestions-section mt-6">
                            <h4>Actionable Suggestions</h4>
                            <div className="suggestion-list">
                                {explanation.suggestions.map((s, i) => {
                                    const isRich = typeof s !== 'string';
                                    const active = expandedSuggestionIdx === i;
                                    const showSource = showSourceIdx === i;
                                    
                                    return (
                                        <div key={i} className={`suggestion-container ${active ? 'active' : ''}`}>
                                            <div 
                                                className="suggestion-item clickable" 
                                                onClick={() => toggleSuggestion(i)}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span className="flex-1 text-xs sm:text-sm">{isRich ? (s as Suggestion).text : s}</span>
                                                    {isRich && (active ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                                                </div>
                                            </div>
                                            
                                            {isRich && active && (
                                                <div className="suggestion-details animated slideInDown">
                                                    <div className="semantic-reasoning">
                                                        <Database size={14} className="text-on-primary mt-0.5 shrink-0" />
                                                        <p>{(s as Suggestion).reasoning}</p>
                                                    </div>
                                                    
                                                    {(s as Suggestion).supportingFields && (s as Suggestion).supportingFields.length > 0 && (
                                                        <div className="source-data-toggle">
                                                            <button 
                                                                className="flex items-center gap-2 text-[10px] text-secondary hover:text-primary transition-colors"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setShowSourceIdx(showSource ? null : i);
                                                                }}
                                                            >
                                                                <Database size={10} />
                                                                {showSource ? 'Hide Evidence' : 'View Supporting Evidence (Database Fields)'}
                                                            </button>
                                                        </div>
                                                    )}

                                                    {showSource && (s as Suggestion).supportingFields.length > 0 && renderEvidenceGrid((s as Suggestion).supportingFields)}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="disclaimer mt-6 pt-4 border-t border-white/5">
                        <p className="text-[10px] text-on-surface-variant italic opacity-60">
                            * Semantic matches are probabilistic predictions based on current HDC vector alignment. 
                            Human verification of critical credentials recommended.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RecommendationCard;
