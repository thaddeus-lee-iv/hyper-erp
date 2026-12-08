import { Phone, Mail, MapPin, Database, ClipboardList, Activity } from 'lucide-react';
import { Employee } from '../types';

interface EmployeeHeaderProps {
    employee: Employee;
    activeSubTab: 'fields' | 'dispatches' | 'recommendations';
    onSubTabChange: (tab: 'fields' | 'dispatches' | 'recommendations') => void;
    onGenerateReport?: () => void;
}

export default function EmployeeHeader({ employee, activeSubTab, onSubTabChange, onGenerateReport }: EmployeeHeaderProps) {
    const initials = `${employee.firstName[0]}${employee.lastName[0]}`;

    return (
        <div className="space-y-6">
            <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-8 bg-surface-container-lowest rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-start gap-6 sm:gap-8 relative overflow-hidden shadow-sm border border-outline-variant/15">
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-secondary-container flex items-center justify-center text-primary text-2xl sm:text-3xl font-bold shrink-0">
                        {initials}
                    </div>
                    <div className="space-y-4 z-10 min-w-0">
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className="text-[10px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded uppercase tracking-wider">Personnel Record</span>
                                <span className="text-[10px] font-bold bg-surface-container-high text-on-surface-variant px-2 py-0.5 rounded uppercase tracking-wider">ID: {employee.id}</span>
                            </div>
                            <h1 className="text-2xl sm:text-4xl font-extrabold text-on-surface tracking-tight font-headline">{employee.firstName} {employee.lastName}</h1>
                            <p className="text-sm font-semibold text-primary uppercase tracking-wider mt-1">{employee.title}</p>
                        </div>
                        <div className="flex flex-wrap gap-4 sm:gap-6 text-sm text-on-surface-variant font-medium">
                            <div className="flex items-center gap-2">
                                <Phone size={16} className="text-primary shrink-0" />
                                <span>{employee.phone}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Mail size={16} className="text-primary shrink-0" />
                                <span className="break-all">{employee.email}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <MapPin size={16} className="text-primary shrink-0" />
                                <span>{employee.location}</span>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="md:col-span-4 bg-surface-container-low rounded-xl p-6 flex flex-col justify-between shadow-sm border border-outline-variant/15">
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-on-surface-variant uppercase">Employment Status</span>
                            <span className={`px-3 py-1 text-xs font-bold rounded-md ${employee.status === 'ACTIVE' ? 'bg-primary/10 text-primary' : 'bg-outline-variant/20 text-on-surface-variant'}`}>
                                {employee.status}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-on-surface-variant uppercase">System Setup</span>
                            <span className="text-sm font-semibold text-on-surface">{employee.systemSetup}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-on-surface-variant uppercase">Last Update</span>
                            <span className="text-sm font-semibold text-on-surface">{employee.lastUpdate}</span>
                        </div>
                    </div>
                    <button 
                        type="button"
                        data-demo="generate-career-report-btn"
                        onClick={onGenerateReport}
                        className="w-full min-h-11 bg-primary hover:bg-primary-container text-on-primary py-2.5 rounded-xl font-semibold text-sm mt-4 shadow-sm transition-colors duration-200 cursor-pointer"
                    >
                        Generate Career Report
                    </button>
                </div>
            </section>

            {/* Sub-Navigation Tabs */}
            <div className="flex overflow-x-auto border-b border-outline-variant/30 px-2 gap-4 sm:gap-8">
                <button 
                    type="button"
                    data-demo="subtab-fields"
                    onClick={() => onSubTabChange('fields')}
                    className={`flex items-center gap-2 min-h-11 py-3 px-2 text-sm font-bold transition-colors relative cursor-pointer shrink-0
                        ${activeSubTab === 'fields' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
                >
                    <Database size={18} />
                    Custom Fields
                    {activeSubTab === 'fields' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
                </button>
                <button 
                    type="button"
                    data-demo="subtab-dispatches"
                    onClick={() => onSubTabChange('dispatches')}
                    className={`flex items-center gap-2 min-h-11 py-3 px-2 text-sm font-bold transition-colors relative cursor-pointer shrink-0
                        ${activeSubTab === 'dispatches' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
                >
                    <ClipboardList size={18} />
                    Dispatches
                    {activeSubTab === 'dispatches' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
                </button>
                <button 
                    type="button"
                    data-demo="subtab-recommendations"
                    onClick={() => onSubTabChange('recommendations')}
                    className={`flex items-center gap-2 min-h-11 py-3 px-2 text-sm font-bold transition-colors relative cursor-pointer shrink-0
                        ${activeSubTab === 'recommendations' ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
                >
                    <Activity size={18} />
                    Semantic Recommendations
                    {activeSubTab === 'recommendations' && <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-t-full" />}
                </button>
            </div>
        </div>
    );
}
