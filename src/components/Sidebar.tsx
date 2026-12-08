import { useEffect } from 'react';
import { LayoutDashboard, Users, BarChart3, Map, CalendarDays, BookOpen, Database, Cpu, TerminalSquare, Play, Square, X } from 'lucide-react';
import ResourceMonitor from './ResourceMonitor';

interface SidebarProps {
    activeTab: 'dashboard' | 'directory' | 'dispatch' | 'events' | 'analytics' | 'about' | 'docs-node' | 'docs-hdc' | 'debug' | 'game';
    onTabChange: (tab: 'dashboard' | 'directory' | 'dispatch' | 'events' | 'analytics' | 'about' | 'docs-node' | 'docs-hdc' | 'debug' | 'game') => void;
    isDemoMode?: boolean;
    onStartDemo?: () => void;
    onStopDemo?: () => void;
    isMobileOpen?: boolean;
    onCloseMobile?: () => void;
}

export default function Sidebar({
    activeTab,
    onTabChange,
    isDemoMode,
    onStartDemo,
    onStopDemo,
    isMobileOpen = false,
    onCloseMobile
}: SidebarProps) {
    useEffect(() => {
        if (!isMobileOpen || !onCloseMobile) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCloseMobile();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isMobileOpen, onCloseMobile]);

    const navItemClass = (isActive: boolean, variant: 'main' | 'registry' = 'main') =>
        `w-full text-left flex items-center gap-3 rounded-md min-h-11 py-2.5 px-4 transition-colors duration-200 cursor-pointer ${
            isActive
                ? variant === 'main'
                    ? 'bg-secondary-container text-primary border-l-4 border-primary-container font-bold shadow-sm'
                    : 'bg-primary/10 text-primary border-l-4 border-primary font-bold shadow-sm'
                : 'text-on-surface hover:bg-outline-variant/20'
        }`;

    return (
        <>
            {isMobileOpen && (
                <div
                    className="fixed inset-0 bg-black/50 z-40 lg:hidden"
                    onClick={onCloseMobile}
                    aria-hidden="true"
                />
            )}
            <aside
                aria-label="Primary Navigation"
                className={`h-screen w-64 fixed left-0 top-0 bg-surface-container-high flex flex-col py-6 px-4 z-50 shadow-xl transition-transform duration-200 lg:translate-x-0 ${
                    isMobileOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                <div className="mb-6 px-4 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-black text-primary uppercase tracking-wider font-headline">Human Resources</h2>
                        <p className="text-xs font-medium text-on-surface-variant">Global Division</p>
                    </div>
                    {onCloseMobile && (
                        <button
                            type="button"
                            onClick={onCloseMobile}
                            className="lg:hidden min-h-11 min-w-11 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-outline-variant/20"
                            aria-label="Close navigation menu"
                        >
                            <X size={18} />
                        </button>
                    )}
                </div>
                <nav className="flex-1 space-y-1 overflow-y-auto">
                    <div className="px-4 py-2 text-[0.65rem] font-black text-on-surface-variant uppercase tracking-widest mb-1">Main Operations</div>
                    <button type="button" aria-current={activeTab === 'dashboard' ? 'page' : undefined} className={navItemClass(activeTab === 'dashboard')} onClick={() => onTabChange('dashboard')}>
                        <LayoutDashboard size={18} />
                        <span className="text-sm font-medium tracking-wide">Dashboard</span>
                    </button>
                    <button type="button" data-demo="nav-employees" aria-current={activeTab === 'directory' ? 'page' : undefined} className={navItemClass(activeTab === 'directory')} onClick={() => onTabChange('directory')}>
                        <Users size={18} />
                        <span className="text-sm font-medium tracking-wide">Employees</span>
                    </button>
                    <button type="button" data-demo="nav-dispatch" aria-current={activeTab === 'dispatch' ? 'page' : undefined} className={navItemClass(activeTab === 'dispatch')} onClick={() => onTabChange('dispatch')}>
                        <Map size={18} />
                        <span className="text-sm font-medium tracking-wide">Dispatch</span>
                    </button>
                    <button type="button" data-demo="nav-events" aria-current={activeTab === 'events' ? 'page' : undefined} className={navItemClass(activeTab === 'events')} onClick={() => onTabChange('events')}>
                        <CalendarDays size={18} />
                        <span className="text-sm font-medium tracking-wide">Events</span>
                    </button>
                    <button type="button" data-demo="nav-analytics" aria-current={activeTab === 'analytics' ? 'page' : undefined} className={navItemClass(activeTab === 'analytics')} onClick={() => onTabChange('analytics')}>
                        <BarChart3 size={18} />
                        <span className="text-sm font-medium tracking-wide">Analytics</span>
                    </button>

                    <div className="px-4 py-2 mt-6 text-[0.65rem] font-black text-on-surface-variant uppercase tracking-widest mb-1">System Registry</div>
                    <button type="button" aria-current={activeTab === 'docs-node' ? 'page' : undefined} className={navItemClass(activeTab === 'docs-node', 'registry')} onClick={() => onTabChange('docs-node')}>
                        <Database size={18} />
                        <span className="text-sm font-medium tracking-wide">Node API Gateway</span>
                    </button>
                    <button type="button" aria-current={activeTab === 'docs-hdc' ? 'page' : undefined} className={navItemClass(activeTab === 'docs-hdc', 'registry')} onClick={() => onTabChange('docs-hdc')}>
                        <Cpu size={18} />
                        <span className="text-sm font-medium tracking-wide">HDC Semantic Spec</span>
                    </button>
                    <button type="button" data-demo="nav-debug" aria-current={activeTab === 'debug' ? 'page' : undefined} className={navItemClass(activeTab === 'debug', 'registry')} onClick={() => onTabChange('debug')}>
                        <TerminalSquare size={18} />
                        <span className="text-sm font-medium tracking-wide">Live Seed Inspector</span>
                    </button>
                </nav>
                <div className="mt-auto pt-4 border-t border-outline-variant/20 space-y-2">
                    {isDemoMode ? (
                        <button
                            type="button"
                            data-demo="stop-demo-btn"
                            onClick={onStopDemo}
                            className="w-full min-h-11 flex items-center gap-2 justify-center bg-error hover:opacity-90 text-on-error px-4 py-2.5 rounded-xl font-bold shadow-sm transition-opacity cursor-pointer"
                            title="Stop the guided demo"
                        >
                            <Square size={14} fill="currentColor" /> Stop Walkthrough
                        </button>
                    ) : (
                        <button
                            type="button"
                            data-demo="start-demo-btn"
                            onClick={onStartDemo}
                            className="w-full min-h-11 flex items-center gap-2 justify-center bg-primary hover:bg-primary-container text-on-primary px-4 py-2.5 rounded-xl font-bold shadow-sm transition-colors cursor-pointer"
                            title="Start the guided walkthrough"
                        >
                            <Play size={14} fill="currentColor" /> Watch Guided Walkthrough
                        </button>
                    )}
                    <button type="button" aria-current={activeTab === 'about' ? 'page' : undefined} className={navItemClass(activeTab === 'about')} onClick={() => onTabChange('about')}>
                        <BookOpen size={18} />
                        <span className="text-sm font-medium tracking-wide">About this Demo</span>
                    </button>
                    <ResourceMonitor />
                </div>
            </aside>
        </>
    );
}
