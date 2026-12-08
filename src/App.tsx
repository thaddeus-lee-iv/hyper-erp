import { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import EmployeeHeader from './components/EmployeeHeader';
import ContactMethods from './components/ContactMethods';
import CustomFieldsExplorer from './components/CustomFieldsExplorer';
import { CustomFolder, Employee } from './types';
import DispatchManager from './components/DispatchManager';
import EventsManager from './components/EventsManager';
import WorkforceAnalytics from './components/WorkforceAnalytics';
import SemanticRecommendationsTab from './components/SemanticRecommendationsTab';
import DemoOverlay from './components/DemoOverlay';
import CareerReportModal from './components/CareerReportModal';
import { DEMO_SCRIPT as demoScript } from './data/demoScript';
import Dashboard from './components/Dashboard';
import AboutDemo from './components/AboutDemo';
import DocumentationFrame from './components/DocumentationFrame';
import DebugInspector from './components/DebugInspector';
import HolographicDispatcher from './components/HolographicDispatcher';
import PageBadge from './components/PageBadge';
import ActivityTicker from './components/ActivityTicker';
import ActionBreadcrumb from './components/ActionBreadcrumb';
import FirstVisitSpotlight from './components/FirstVisitSpotlight';
import { ActionLogProvider, useActionLog } from './components/ActionLogContext';
import { installLatencyTracking } from './services/fetchWithLatency';

installLatencyTracking();

export default function AppRoot() {
    return (
        <ActionLogProvider>
            <App />
        </ActionLogProvider>
    );
}

function App() {
    const [activeTab, setActiveTab] = useState<'dashboard' | 'directory' | 'dispatch' | 'events' | 'analytics' | 'about' | 'docs-node' | 'docs-hdc' | 'debug' | 'game'>('dashboard');
    const [activeSubTab, setActiveSubTab] = useState<'fields' | 'dispatches' | 'recommendations'>('fields');
    const { pushAction } = useActionLog();

    // Lightweight list (name, dept, status only) for the TopBar search/switcher
    const [employeeList, setEmployeeList] = useState<Employee[]>([]);
    // Full profile with nested EAV resource attributes loaded on demand for the selected employee
    const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
    const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);
    const [currentViewerId, setCurrentViewerId] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [profileLoading, setProfileLoading] = useState(false);
    const [isDemoMode, setIsDemoMode] = useState(false);
    const [isReportOpen, setIsReportOpen] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const fetchEmployeeList = useCallback(async (attempt: number = 1) => {
        setLoading(true);
        setLoadError(null);
        try {
            const response = await fetch('/api/employees?limit=50&page=1');
            if (!response.ok) {
                throw new Error(`Server returned HTTP ${response.status}`);
            }
            const data = await response.json();
            if (!Array.isArray(data)) {
                throw new Error('Unexpected response format from /api/employees');
            }
            setEmployeeList(data);
            if (data.length > 0) {
                setCurrentEmployeeId(prev => prev || data[0].id);
                setCurrentViewerId(prev => prev || data[0].id);
            }
            setLoading(false);
        } catch (err: any) {
            if (attempt < 3) {
                setTimeout(() => {
                    fetchEmployeeList(attempt + 1);
                }, attempt * 1500);
                return;
            }
            console.error('Failed to fetch employee list:', err);
            setLoadError(err?.message || 'Unable to reach workforce API on port 3001.');
            setLoading(false);
        }
    }, []);

    // On mount: load the first page of employees (lightweight list)
    useEffect(() => {
        fetchEmployeeList(1);
    }, [fetchEmployeeList]);

    // When selected employee changes, fetch their full profile lazily
    useEffect(() => {
        if (!currentEmployeeId) return;
        const fetchProfile = async () => {
            setProfileLoading(true);
            try {
                const response = await fetch(`/api/employees/${currentEmployeeId}`);
                if (!response.ok) throw new Error('Profile not found');
                const data = await response.json();
                setCurrentEmployee(data);
                // Merge into list so TopBar label stays accurate
                setEmployeeList(prev => {
                    const exists = prev.find(e => e.id === data.id);
                    if (exists) return prev;
                    return [data, ...prev];
                });
            } catch (err) {
                console.error('Failed to fetch employee profile:', err);
            } finally {
                setProfileLoading(false);
            }
        };
        fetchProfile();
    }, [currentEmployeeId]);

    // When a search result is selected, add it to the list if not present
    const handleEmployeeChange = useCallback((id: string) => {
        setCurrentEmployeeId(id);
        const emp = employeeList.find(e => e.id === id);
        pushAction('Selected employee', emp ? `${emp.firstName} ${emp.lastName}` : id);
    }, [employeeList, pushAction]);

    const handleTabChange = useCallback((tab: typeof activeTab) => {
        setActiveTab(tab);
        pushAction('Navigated', tab);
    }, [pushAction]);

    const handleSubTabChange = useCallback((sub: typeof activeSubTab) => {
        setActiveSubTab(sub);
        pushAction('Switched view', sub);
    }, [pushAction]);

    const handleUpdateField = async (fieldId: string, newValue: string | null) => {
        if (!currentEmployee) return;

        const updateFolders = (folders: CustomFolder[]): CustomFolder[] => {
            return folders.map(folder => ({
                ...folder,
                folders: folder.folders ? updateFolders(folder.folders) : undefined,
                cards: folder.cards ? folder.cards.map(card => ({
                    ...card,
                    fields: card.fields.map(field => 
                        field.id === fieldId ? { ...field, value: newValue } : field
                    )
                })) : undefined
            }));
        };

        // Optimistic update on the profile
        setCurrentEmployee(prev => prev ? {
            ...prev,
            customFields: updateFolders(prev.customFields)
        } : prev);

        try {
            const response = await fetch(`/api/employees/${currentEmployeeId}/fields`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fieldId, value: newValue, updatedBy: currentViewerId })
            });
            if (!response.ok) throw new Error('Failed to update');
        } catch (err) {
            console.error('Failed to update field in backend:', err);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-body text-outline">Connecting to workforce database...</p>
                </div>
            </div>
        );
    }

    if (!employeeList.length) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface p-6">
                <div className="text-center space-y-4 max-w-md mx-auto bg-surface-container-lowest p-8 rounded-2xl border border-outline-variant/20 shadow-sm">
                    <h2 className="text-2xl font-display font-bold text-on-surface">
                        {loadError ? 'Database Connection Unavailable' : 'No Personnel Records Found'}
                    </h2>
                    <p className="text-on-surface-variant text-sm leading-relaxed">
                        {loadError
                            ? `Could not load employee records (${loadError}). Verify the backend server on port 3001 and SQL Server are running, then retry.`
                            : 'The Employees table returned zero records. Run npm run seed:dispatch to populate the workforce dataset.'}
                    </p>
                    <button
                        type="button"
                        onClick={() => fetchEmployeeList(1)}
                        className="inline-flex items-center justify-center min-h-11 px-6 py-2.5 bg-primary text-on-primary font-bold text-sm rounded-xl hover:bg-primary-container transition-colors cursor-pointer"
                    >
                        Retry Connection
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex bg-surface text-on-surface font-body">
            <Sidebar
                activeTab={activeTab}
                onTabChange={(tab) => {
                    handleTabChange(tab);
                    setIsMobileMenuOpen(false);
                }}
                isDemoMode={isDemoMode}
                onStartDemo={() => {
                    setIsMobileMenuOpen(false);
                    setIsDemoMode(true);
                }}
                onStopDemo={() => setIsDemoMode(false)}
                isMobileOpen={isMobileMenuOpen}
                onCloseMobile={() => setIsMobileMenuOpen(false)}
            />
            <main className="flex-1 flex flex-col overflow-y-auto lg:ml-64 min-w-0">
                <TopBar 
                    employees={employeeList}
                    currentEmployeeId={currentEmployeeId || ''}
                    onEmployeeChange={handleEmployeeChange}
                    currentViewerId={currentViewerId}
                    onViewerChange={setCurrentViewerId}
                    onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
                    onSearchResults={(results) => {
                        // Merge fresh search results into the list for display
                        setEmployeeList(prev => {
                            const merged = [...prev];
                            results.forEach(r => {
                                if (!merged.find(e => e.id === r.id)) merged.push(r);
                            });
                            return merged;
                        });
                    }}
                />
                <ActionBreadcrumb />
                <div className="p-4 sm:p-6 lg:p-10 pb-24 space-y-8 max-w-400 mx-auto w-full">
                    {activeTab === 'dashboard' ? (
                        <Dashboard onNavigate={handleTabChange} />
                    ) : activeTab === 'directory' ? (
                        <>
                            {profileLoading || !currentEmployee ? (
                                <div className="flex items-center justify-center h-64">
                                    <div className="flex flex-col items-center gap-3">
                                        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                                        <p className="text-sm text-outline">Loading profile & semantic fields...</p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <EmployeeHeader 
                                        employee={currentEmployee} 
                                        activeSubTab={activeSubTab} 
                                        onSubTabChange={handleSubTabChange}
                                        onGenerateReport={() => setIsReportOpen(true)}
                                    />
                                    <div className="flex flex-col gap-8">
                                        {activeSubTab === 'fields' && (
                                            <>
                                                <ContactMethods employee={currentEmployee} />
                                                <CustomFieldsExplorer 
                                                    key={`${currentEmployeeId}-${isDemoMode}`}
                                                    employee={currentEmployee} 
                                                    viewerId={currentViewerId}
                                                    onUpdateField={handleUpdateField} 
                                                />
                                            </>
                                        )}
                                        {activeSubTab === 'dispatches' && (
                                            <DispatchManager employeeId={currentEmployeeId || undefined} />
                                        )}
                                        {activeSubTab === 'recommendations' && (
                                            <SemanticRecommendationsTab employeeId={currentEmployeeId || ''} />
                                        )}
                                    </div>
                                </>
                            )}
                        </>
                    ) : activeTab === 'events' ? (
                        <EventsManager />
                    ) : activeTab === 'analytics' ? (
                        <WorkforceAnalytics />
                    ) : activeTab === 'about' ? (
                        <AboutDemo onNavigate={(tab) => setActiveTab(tab)} />
                    ) : activeTab === 'game' ? (
                        <HolographicDispatcher />
                    ) : activeTab === 'docs-node' ? (
                        <DocumentationFrame title="Node.js Gateway API Specification" src="/api-docs/" />
                    ) : activeTab === 'docs-hdc' ? (
                        <DocumentationFrame title="HDC Semantic Engine Specification" src="/api-docs/hdc/" />
                    ) : activeTab === 'debug' ? (
                        <DebugInspector />
                    ) : (
                        <DispatchManager borderless />
                    )}
                </div>
            </main>

            {currentEmployee && (
                <CareerReportModal
                    employee={currentEmployee}
                    isOpen={isReportOpen}
                    onClose={() => setIsReportOpen(false)}
                />
            )}

            {/* Start Demo button now lives in the sidebar; legacy floating button removed. */}

            <DemoOverlay 
                isOpen={isDemoMode}
                script={demoScript}
                onClose={() => setIsDemoMode(false)}
                onTabChange={(tab: any) => setActiveTab(tab)}
                onSubTabChange={(subtab: any) => setActiveSubTab(subtab)}
            />

            {!isDemoMode && (
                <>
                    <PageBadge activeTab={activeTab} onLearnMore={() => handleTabChange('about')} />
                    <ActivityTicker />
                    <FirstVisitSpotlight
                        key={`spot-${activeTab}`}
                        tabKey={activeTab}
                        title={tabSpotlightTitle(activeTab)}
                        body={tabSpotlightBody(activeTab)}
                    />
                </>
            )}
        </div>
    );
}

function tabSpotlightTitle(tab: string): string {
    return ({
        dashboard: 'Welcome to the dashboard',
        directory: 'You are inside an employee profile',
        dispatch: 'This is the live dispatch board',
        events: 'Each event is an HDC vector',
        analytics: 'Workforce capacity in one view',
        about: 'How this whole demo works',
        game: 'Mini-game HDC simulator',
        debug: 'Live database inspector',
    } as Record<string, string>)[tab] || 'Welcome';
}

function tabSpotlightBody(tab: string): string {
    return ({
        dashboard: 'Tiles are aggregated from live SQL each visit. Click any KPI to drill in.',
        directory: 'Pick any field to edit, then watch the bottom-right ticker pick up the change in real time.',
        dispatch: 'Drag dispatches between Active and Completed; the gateway hits SQL every save.',
        events: 'Click any event then "Recommendations" to see HDC similarity matches with full evidence.',
        analytics: 'Run a stress simulation to see allocation bottlenecks against the live employee pool.',
        about: 'Plain-language walkthrough of the deterministic HDC engine and why it scales without backprop.',
        game: 'Catch requirement tokens, XOR-bind your vector, and converge to the target dispatch signature.',
        debug: 'Click Refresh to re-query the database. Encode any employee live and visualize the 8192-bit vector.',
    } as Record<string, string>)[tab] || 'Use the sidebar to navigate.';
}
