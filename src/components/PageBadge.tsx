import { Compass, ExternalLink } from 'lucide-react';

interface PageBadgeProps {
    activeTab: string;
    onLearnMore?: () => void;
}

const PAGE_INFO: Record<string, { name: string; blurb: string }> = {
    dashboard:  { name: 'Executive Dashboard',  blurb: 'KPI tiles powered by live SQL aggregates.' },
    directory:  { name: 'Workforce Directory',  blurb: 'Per-employee profile + EAV attribute explorer + HDC recommendations.' },
    dispatch:   { name: 'Dispatch Board',       blurb: 'Live tactical deployment list with semantic re-ranking.' },
    events:     { name: 'Events & Recommendations', blurb: 'Each event encoded as an HDC vector; matched live to the workforce.' },
    analytics:  { name: 'Workforce Analytics',  blurb: 'Readiness matrix and capacity stress simulator over the full pool.' },
    about:      { name: 'About This Demo',      blurb: 'How the deterministic HDC engine replaces black-box transformer math.' },
    'docs-node':{ name: 'Node Gateway API',     blurb: 'OpenAPI spec for the Express orchestration layer.' },
    'docs-hdc': { name: 'HDC Engine API',       blurb: 'OpenAPI spec for the .NET binary HDC service.' },
    debug:      { name: 'Live Seed Inspector',  blurb: 'Real row counts and last-modified timestamps from the database.' },
};

export default function PageBadge({ activeTab, onLearnMore }: PageBadgeProps) {
    const info = PAGE_INFO[activeTab] || { name: activeTab, blurb: '' };
    return (
        <div
            data-demo="page-badge"
            className="hidden sm:block fixed bottom-4 left-4 lg:bottom-8 lg:left-72 z-30 group"
            style={{ pointerEvents: 'auto' }}
        >
            <div className="flex items-center gap-2 bg-surface-container-high border border-outline-variant/40 rounded-xl pl-3 pr-1.5 py-1.5 shadow-md">
                <Compass size={14} className="text-primary" />
                <div className="flex flex-col leading-tight">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-outline">Current View</span>
                    <span className="text-xs font-bold text-on-surface">{info.name}</span>
                </div>
                {onLearnMore && (
                    <button
                        type="button"
                        className="ml-2 px-2.5 py-1.5 min-h-8 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                        onClick={onLearnMore}
                        title="Read architecture notes for this view"
                    >
                        <ExternalLink size={10} /> Architecture
                    </button>
                )}
            </div>
            <div className="absolute bottom-full mb-2 left-0 hidden group-hover:block group-focus-within:block bg-on-surface text-surface text-[11px] px-3 py-2 rounded-lg shadow-xl max-w-xs leading-relaxed">
                {info.blurb}
            </div>
        </div>
    );
}
