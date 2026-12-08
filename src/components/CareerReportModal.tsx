import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { X, Download, FileText, Loader2, Printer, ShieldAlert, RefreshCw } from 'lucide-react';
import { Employee, CustomFolder, DispatchRecord } from '../types';
import './CareerReport.css';

// Sensitive HR, banking, and medical fields excluded from exported career dossiers.
const PII_PATTERNS = [
    'ssn', 'social security', 'tax id', 'ein', 'passport', 'driver license',
    'bank account', 'routing number', 'credit card', 'date of birth', 'dob',
    'home address', 'home phone', 'personal email', 'personal phone',
    'emergency contact', 'beneficiary', 'medical', 'health insurance', 'health plan',
    'salary', 'compensation', 'pay rate', 'wage', 'direct deposit', 'garnishment',
    'federal allowances', 'state withholding', 'fmla', 'loa type', 'sick balance'
];

const isPII = (fieldName: string): boolean => {
    const lower = fieldName.toLowerCase();
    return PII_PATTERNS.some(p => lower.includes(p));
};

interface CareerReportModalProps {
    employee: Employee;
    isOpen: boolean;
    onClose: () => void;
}

interface ReportField {
    id: string;
    name: string;
    value: string;
    type: string;
    cardName: string;
    folderPath: string;
    isLongText: boolean;
}

interface EventAffinityItem {
    Id: string;
    Title: string;
    Department: string;
    Location: string;
    CallType: string;
    Priority: string;
    matchScore: number;
    explanation?: {
        summary?: string;
    };
}

function formatDateShort(raw?: string | null): string {
    if (!raw) return 'Active';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatRate(rate?: number | string, rateType?: string): string {
    const num = typeof rate === 'number' ? rate : parseFloat(String(rate ?? '0'));
    if (Number.isNaN(num) || num <= 0) return 'Standard';
    const unit = rateType === 'Hourly' ? '/ hr' : rateType ? `/ ${rateType}` : '';
    return `$${num.toFixed(2)} ${unit}`.trim();
}

function getTierLabel(score: number): { label: string; className: string } {
    if (score >= 0.8) {
        return { label: 'Elite Fit', className: 'report-badge-primary' };
    }
    if (score >= 0.6) {
        return { label: 'Ready Fit', className: 'report-badge-secondary' };
    }
    return { label: 'Developing', className: 'report-badge-neutral' };
}

export default function CareerReportModal({ employee, isOpen, onClose }: CareerReportModalProps) {
    const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
    const [affinities, setAffinities] = useState<EventAffinityItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [downloading, setDownloading] = useState(false);
    const [exportMode, setExportMode] = useState(false);
    const reportRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    const loadReportData = useCallback(async () => {
        if (!isOpen || !employee?.id) return;
        setLoading(true);
        setFetchError(null);
        try {
            const [dispRes, recRes] = await Promise.all([
                fetch(`/api/employees/${employee.id}/dispatches`),
                fetch(`/api/recommendations/events-for-employee/${employee.id}`)
            ]);
            if (!dispRes.ok) {
                throw new Error(`Dispatch query returned HTTP ${dispRes.status}`);
            }
            const dispData = await dispRes.json();
            setDispatches(Array.isArray(dispData) ? dispData : []);

            if (recRes.ok) {
                const recData = await recRes.json();
                setAffinities(Array.isArray(recData) ? recData.slice(0, 3) : []);
            } else {
                setAffinities([]);
            }
        } catch (err: any) {
            setFetchError(err?.message || 'Unable to load dispatch history from server.');
            setDispatches([]);
            setAffinities([]);
        } finally {
            setLoading(false);
        }
    }, [isOpen, employee?.id]);

    useEffect(() => {
        loadReportData();
    }, [loadReportData]);

    // Partition custom fields into non-PII report fields and count redacted PII fields
    const { reportFields, redactedCount } = useMemo(() => {
        const results: ReportField[] = [];
        let redacted = 0;

        const traverse = (folders: CustomFolder[], path: string[] = []) => {
            for (const folder of folders) {
                if (folder.name === 'Personal Info') {
                    // Personal Info contains DOB, citizenship, and emergency contacts
                    if (folder.cards) {
                        for (const c of folder.cards) {
                            for (const f of c.fields) {
                                if (f.value && f.value.trim() !== '') redacted++;
                            }
                        }
                    }
                    continue;
                }
                const currentPath = [...path, folder.name];
                if (folder.cards) {
                    for (const card of folder.cards) {
                        if (card.name === 'Payroll & Tax' || card.name === 'Time Off & Leave') {
                            for (const f of card.fields) {
                                if (f.value && f.value.trim() !== '') redacted++;
                            }
                            continue;
                        }
                        for (const field of card.fields) {
                            if (!field.value || field.value.trim() === '') continue;
                            if (isPII(field.name)) {
                                redacted++;
                                continue;
                            }
                            if (field.type === 'Checkbox' && field.value === 'false') continue;
                            const cleanVal = field.type === 'Checkbox' ? 'Verified (Yes)' : field.value.trim();
                            results.push({
                                id: field.id,
                                name: field.name,
                                value: cleanVal,
                                type: field.type,
                                cardName: card.name,
                                folderPath: currentPath.join(' / '),
                                isLongText: cleanVal.length > 52
                            });
                        }
                    }
                }
                if (folder.folders) traverse(folder.folders, currentPath);
            }
        };

        traverse(employee.customFields || []);
        return { reportFields: results, redactedCount: redacted };
    }, [employee.customFields]);

    // Prioritize operational & qualification folders ahead of general HR/client records
    const groupedFolders = useMemo(() => {
        const groups: Record<string, Record<string, ReportField[]>> = {};
        for (const f of reportFields) {
            if (!groups[f.folderPath]) groups[f.folderPath] = {};
            if (!groups[f.folderPath][f.cardName]) groups[f.folderPath][f.cardName] = [];
            groups[f.folderPath][f.cardName].push(f);
        }

        const folderOrderPriority = (folderName: string): number => {
            if (folderName.includes('Certifications')) return 1;
            if (folderName.includes('Specialization')) return 2;
            if (folderName.includes('Deployment Readiness')) return 3;
            if (folderName.includes('Resume & Experience')) return 4;
            if (folderName.includes('Compliance')) return 5;
            if (folderName.includes('Client Program')) return 6;
            return 7;
        };

        return Object.entries(groups).sort(([a], [b]) => folderOrderPriority(a) - folderOrderPriority(b));
    }, [reportFields]);

    // Operational statistics derived from real dispatch records
    const stats = useMemo(() => {
        const total = dispatches.length;
        const completed = dispatches.filter(d => d.Status === 'Completed').length;
        const active = dispatches.filter(d => d.Status === 'Active').length;
        const scheduled = dispatches.filter(d => d.Status === 'Scheduled').length;
        const locations = new Set(dispatches.map(d => d.Location).filter(Boolean)).size;
        const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
        const topAffinity = affinities[0] || null;
        return { total, completed, active, scheduled, locations, completionPct, topAffinity };
    }, [dispatches, affinities]);

    const workContacts = useMemo(() => {
        return (employee.contactMethods || []).filter(cm => !isPII(cm.type));
    }, [employee.contactMethods]);

    const generatedDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });

    const handleDownloadPDF = async () => {
        if (!reportRef.current) return;
        setDownloading(true);
        setExportMode(true);
        try {
            // Allow one frame for exportMode layout adjustments to apply before canvas capture
            await new Promise(resolve => setTimeout(resolve, 80));
            const html2pdf = (await import('html2pdf.js')).default;
            const opt = {
                margin: [0.4, 0.4, 0.45, 0.4] as [number, number, number, number],
                filename: `Career_Dossier_${employee.firstName}_${employee.lastName}_${new Date().toISOString().split('T')[0]}.pdf`,
                image: { type: 'jpeg' as const, quality: 0.98 },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    letterRendering: true,
                    scrollY: 0,
                    windowWidth: 880
                },
                jsPDF: { unit: 'in' as const, format: 'letter' as const, orientation: 'portrait' as const },
                pagebreak: {
                    mode: ['css', 'legacy'],
                    avoid: ['.report-card', '.report-kpi-grid', '.report-dispatch-row', '.report-affinity-row', '.report-masthead', '.report-footer']
                }
            };
            await html2pdf().set(opt).from(reportRef.current).save();
        } catch (err) {
            console.error('PDF generation failed:', err);
            window.print();
        } finally {
            setExportMode(false);
            setDownloading(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    if (!isOpen || !employee) return null;

    return (
        <div
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-labelledby="career-report-modal-title"
            className="fixed inset-0 z-100 flex items-center justify-center bg-on-surface/60 p-3 sm:p-6 overflow-y-auto"
        >
            <div
                data-demo="career-report-modal"
                onClick={e => e.stopPropagation()}
                className="bg-surface-container-low w-full max-w-235 max-h-[92dvh] rounded-2xl shadow-2xl border border-outline-variant/30 flex flex-col overflow-hidden"
            >
                {/* Modal Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-surface-container-lowest border-b border-outline-variant/25 shrink-0 print:hidden">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
                            <FileText size={20} />
                        </div>
                        <div className="min-w-0">
                            <h2 id="career-report-modal-title" className="text-base sm:text-lg font-display font-bold text-on-surface truncate">
                                Personnel Career &amp; Readiness Dossier
                            </h2>
                            <p className="text-xs text-on-surface-variant truncate">
                                {employee.firstName} {employee.lastName} ({employee.id}) · Generated {generatedDate}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrint}
                            disabled={loading || downloading}
                            className="inline-flex items-center gap-2 min-h-11 px-3.5 py-2 rounded-xl border border-outline-variant/40 bg-surface-container-lowest text-on-surface text-xs sm:text-sm font-semibold hover:bg-surface-container-low transition-colors disabled:opacity-50 cursor-pointer"
                            title="Print dossier"
                        >
                            <Printer size={16} />
                            <span className="hidden sm:inline">Print</span>
                        </button>
                        <button
                            type="button"
                            data-demo="career-report-download"
                            onClick={handleDownloadPDF}
                            disabled={loading || downloading}
                            className="inline-flex items-center gap-2 min-h-11 bg-primary text-on-primary px-4 py-2 rounded-xl text-xs sm:text-sm font-bold hover:bg-primary-container transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                            <span>{downloading ? 'Exporting PDF...' : 'Download PDF'}</span>
                        </button>
                        <button
                            type="button"
                            data-demo="career-report-close"
                            onClick={onClose}
                            aria-label="Close career report modal"
                            className="inline-flex items-center justify-center min-h-11 min-w-11 rounded-xl border border-outline-variant/30 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </div>

                {/* Scrollable Dossier Viewport */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 min-h-0">
                    {loading ? (
                        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/20 p-12 flex flex-col items-center justify-center text-center gap-3">
                            <Loader2 size={32} className="animate-spin text-primary" />
                            <p className="text-sm font-semibold text-on-surface">
                                Compiling personnel dossier for {employee.firstName} {employee.lastName}...
                            </p>
                            <p className="text-xs text-on-surface-variant">
                                Aggregating deployment history, HDC event affinities, and non-PII qualification records.
                            </p>
                        </div>
                    ) : (
                        <div
                            ref={reportRef}
                            className={`career-report-sheet mx-auto ${exportMode ? 'career-report-export-mode' : ''}`}
                        >
                            {/* 1. Executive Dossier Masthead */}
                            <header className="report-masthead">
                                <div className="report-masthead-top">
                                    <div className="report-doc-kicker">
                                        HYPERERP · PERSONNEL QUALIFICATION &amp; DISPATCH DOSSIER
                                    </div>
                                    <div className="report-doc-meta">
                                        <span>ID: {employee.id}</span>
                                        <span>·</span>
                                        <span>Issued: {generatedDate}</span>
                                    </div>
                                </div>

                                <div className="report-masthead-main">
                                    <div>
                                        <h1 className="report-employee-name">
                                            {employee.firstName} {employee.lastName}
                                        </h1>
                                        <p className="report-employee-role">
                                            {employee.title} · <span className="report-dept-name">{employee.department}</span>
                                        </p>
                                    </div>
                                    <div className="report-status-cluster">
                                        <span className={employee.status === 'ACTIVE' ? 'report-status-active' : 'report-status-leave'}>
                                            {employee.status}
                                        </span>
                                        <span className="report-privacy-pill">
                                            PII Redacted ({redactedCount} withheld)
                                        </span>
                                    </div>
                                </div>

                                <div className="report-metadata-strip">
                                    <div className="report-meta-cell">
                                        <span className="report-meta-label">Primary Jurisdiction</span>
                                        <span className="report-meta-value">{employee.location || 'Unassigned'}</span>
                                    </div>
                                    <div className="report-meta-cell">
                                        <span className="report-meta-label">Platform Tier</span>
                                        <span className="report-meta-value">{employee.systemSetup || 'Standard'}</span>
                                    </div>
                                    <div className="report-meta-cell">
                                        <span className="report-meta-label">Work Email</span>
                                        <span className="report-meta-value">{employee.email || 'Not listed'}</span>
                                    </div>
                                    <div className="report-meta-cell">
                                        <span className="report-meta-label">Verified Channels</span>
                                        <span className="report-meta-value">
                                            {workContacts.length > 0
                                                ? workContacts.map(c => c.type).join(', ')
                                                : 'Standard Directory'}
                                        </span>
                                    </div>
                                </div>
                            </header>

                            {/* Error Banner if Dispatch Endpoint Failed */}
                            {fetchError && (
                                <div className="report-error-banner print:hidden" role="alert">
                                    <div className="flex items-center gap-2.5">
                                        <ShieldAlert size={18} className=" shrink-0" />
                                        <div>
                                            <p className="font-bold text-xs">Live dispatch history could not be loaded ({fetchError}).</p>
                                            <p className="text-xs">Qualification records below are still complete. Retry to include deployment history.</p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={loadReportData}
                                        className="inline-flex items-center gap-1.5 min-h-11 px-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface text-xs font-bold border border-outline-variant/40 cursor-pointer"
                                    >
                                        <RefreshCw size={13} />
                                        Retry
                                    </button>
                                </div>
                            )}

                            {/* 2. Key Operational Metrics Strip */}
                            <section className="report-section" aria-label="Operational Readiness Summary">
                                <div className="report-kpi-grid">
                                    <div className="report-kpi-card">
                                        <span className="report-kpi-label">Total Deployments</span>
                                        <div className="report-kpi-value">{stats.total}</div>
                                        <span className="report-kpi-sub">
                                            {stats.completed} completed · {stats.active} active
                                            {stats.scheduled > 0 ? ` · ${stats.scheduled} scheduled` : ''}
                                        </span>
                                    </div>

                                    <div className="report-kpi-card">
                                        <span className="report-kpi-label">Completion &amp; Reach</span>
                                        <div className="report-kpi-value">{stats.completionPct}%</div>
                                        <span className="report-kpi-sub">
                                            Across {stats.locations} {stats.locations === 1 ? 'location' : 'locations'}
                                        </span>
                                    </div>

                                    <div className="report-kpi-card">
                                        <span className="report-kpi-label">Verified Attributes</span>
                                        <div className="report-kpi-value">{reportFields.length}</div>
                                        <span className="report-kpi-sub">
                                            Across {groupedFolders.length} operational folders
                                        </span>
                                    </div>

                                    <div className="report-kpi-card">
                                        <span className="report-kpi-label">Top HDC Event Fit</span>
                                        <div className="report-kpi-value">
                                            {stats.topAffinity ? `${(stats.topAffinity.matchScore * 100).toFixed(1)}%` : 'N/A'}
                                        </div>
                                        <span className="report-kpi-sub truncate">
                                            {stats.topAffinity ? stats.topAffinity.CallType : 'No active event templates'}
                                        </span>
                                    </div>
                                </div>
                            </section>

                            {/* 3. Top HDC Event Affinities */}
                            {affinities.length > 0 && (
                                <section className="report-section">
                                    <div className="report-section-header">
                                        <div>
                                            <h2 className="report-section-title">Semantic Event Readiness (HDC Profile Match)</h2>
                                            <p className="report-section-desc">
                                                Highest-affinity active events computed from 8,192-bit weighted row similarity across Department, Call Type, Location, and Priority.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="report-affinity-list">
                                        {affinities.map((item) => {
                                            const tier = getTierLabel(item.matchScore);
                                            return (
                                                <div key={item.Id} className="report-affinity-row">
                                                    <div className="report-affinity-main">
                                                        <div className="report-affinity-title-line">
                                                            <span className="report-affinity-title">{item.Title}</span>
                                                            <span className={`report-badge ${tier.className}`}>{tier.label}</span>
                                                        </div>
                                                        <div className="report-affinity-meta">
                                                            <span>{item.Department}</span>
                                                            <span>·</span>
                                                            <span>{item.CallType}</span>
                                                            <span>·</span>
                                                            <span>{item.Location}</span>
                                                            <span>·</span>
                                                            <span>Priority: {item.Priority}</span>
                                                        </div>
                                                        {item.explanation?.summary && (
                                                            <p className="report-affinity-rationale">{item.explanation.summary}</p>
                                                        )}
                                                    </div>
                                                    <div className="report-affinity-score">
                                                        <span className="report-score-num">{(item.matchScore * 100).toFixed(1)}%</span>
                                                        <span className="report-score-caption">Similarity</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </section>
                            )}

                            {/* 4. Deployment & Dispatch History Table */}
                            <section className="report-section">
                                <div className="report-section-header">
                                    <div>
                                        <h2 className="report-section-title">Deployment &amp; Dispatch Ledger</h2>
                                        <p className="report-section-desc">
                                            Chronological field assignments, operational priorities, and contracted billing rates.
                                        </p>
                                    </div>
                                    <span className="report-section-count">{dispatches.length} records</span>
                                </div>

                                {dispatches.length === 0 ? (
                                    <div className="report-empty-box">
                                        No field dispatches recorded for {employee.firstName} {employee.lastName}. Assign an event on the Dispatch Board to populate deployment history.
                                    </div>
                                ) : (
                                    <div className="report-table-wrap">
                                        <table className="report-table">
                                            <thead>
                                                <tr>
                                                    <th>Event &amp; Call Type</th>
                                                    <th>Location</th>
                                                    <th>Role</th>
                                                    <th>Timeline</th>
                                                    <th>Priority</th>
                                                    <th>Status</th>
                                                    <th className="text-right">Rate</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {dispatches.map((d) => (
                                                    <tr key={d.Id} className="report-dispatch-row">
                                                        <td>
                                                            <div className="report-cell-primary">{d.Title}</div>
                                                            {d.CallType && <div className="report-cell-sub">{d.CallType}</div>}
                                                        </td>
                                                        <td>{d.Location || 'Unassigned'}</td>
                                                        <td>{d.Position || employee.title}</td>
                                                        <td className="report-tabular">
                                                            {formatDateShort(d.DateArrived)}
                                                            {d.DateReleased ? ` to ${formatDateShort(d.DateReleased)}` : ''}
                                                        </td>
                                                        <td>
                                                            <span className={
                                                                d.Priority === 'Critical'
                                                                    ? 'report-priority-critical'
                                                                    : d.Priority === 'High'
                                                                        ? 'report-priority-high'
                                                                        : 'report-priority-normal'
                                                            }>
                                                                {d.Priority || 'Normal'}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className={
                                                                d.Status === 'Completed'
                                                                    ? 'report-status-tag-completed'
                                                                    : d.Status === 'Active'
                                                                        ? 'report-status-tag-active'
                                                                        : 'report-status-tag-scheduled'
                                                            }>
                                                                {d.Status}
                                                            </span>
                                                        </td>
                                                        <td className="text-right report-tabular font-semibold">
                                                            {formatRate(d.Rate, d.RateType)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>

                            {/* 5. Structured Qualifications & Custom Fields */}
                            <section className="report-section">
                                <div className="report-section-header">
                                    <div>
                                        <h2 className="report-section-title">Qualifications, Licensure &amp; Program Assignments</h2>
                                        <p className="report-section-desc">
                                            Active EAV profile attributes organized by operational folder and card. Sensitive PII, payroll, banking, and medical leave records ({redactedCount} fields) are automatically withheld.
                                        </p>
                                    </div>
                                    <span className="report-section-count">{reportFields.length} attributes</span>
                                </div>

                                {groupedFolders.length === 0 ? (
                                    <div className="report-empty-box">
                                        No non-PII custom fields populated for this employee. Populate fields in the Employee Directory to include them in this dossier.
                                    </div>
                                ) : (
                                    <div className="report-folders-stack">
                                        {groupedFolders.map(([folderPath, cards]) => {
                                            const cardEntries = Object.entries(cards);
                                            const totalInFolder = cardEntries.reduce((acc, [, arr]) => acc + arr.length, 0);
                                            return (
                                                <div key={folderPath} className="report-folder-block">
                                                    <div className="report-folder-bar">
                                                        <h3 className="report-folder-title">{folderPath}</h3>
                                                        <span className="report-folder-meta">{totalInFolder} fields</span>
                                                    </div>

                                                    <div className="report-cards-grid">
                                                        {cardEntries.map(([cardName, fields]) => (
                                                            <div key={cardName} className="report-card">
                                                                <div className="report-card-header">
                                                                    <h4 className="report-card-title">{cardName}</h4>
                                                                </div>
                                                                <dl className="report-kv-list">
                                                                    {fields.map((f) => (
                                                                        <div
                                                                            key={f.id}
                                                                            className={f.isLongText ? 'report-kv-row report-kv-row-stacked' : 'report-kv-row'}
                                                                        >
                                                                            <dt className="report-kv-key">{f.name}</dt>
                                                                            <dd className="report-kv-val">{f.value}</dd>
                                                                        </div>
                                                                    ))}
                                                                </dl>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>

                            {/* 6. Document Footer */}
                            <footer className="report-footer">
                                <div>
                                    <strong>CONFIDENTIAL WORKFORCE RECORD</strong> · Generated by HyperERP for internal readiness auditing and client program verification.
                                </div>
                                <div>
                                    Subject: {employee.firstName} {employee.lastName} ({employee.id}) · {generatedDate}
                                </div>
                            </footer>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
