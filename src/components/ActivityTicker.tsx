import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';

interface ActivityRow {
    EmployeeId: string;
    employeeName: string;
    department: string;
    fieldName: string;
    fieldValue: string | null;
    updatedBy: string | null;
    updatedByName: string | null;
    updatedAt: string;
}

function timeAgo(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return `${sec}s ago`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    return `${day}d ago`;
}

export default function ActivityTicker() {
    const [rows, setRows] = useState<ActivityRow[]>([]);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            try {
                const r = await fetch('/api/activity/recent?limit=15');
                if (!r.ok) throw new Error('HTTP ' + r.status);
                const data = await r.json();
                if (!cancelled) {
                    setRows(data.activity || []);
                    setError(null);
                }
            } catch (e: any) {
                if (!cancelled) setError(e.message || 'failed');
            }
        };
        load();
        const t = setInterval(load, 5000);
        return () => { cancelled = true; clearInterval(t); };
    }, []);

    const latest = rows[0];

    return (
        <div data-demo="activity-ticker" className="fixed bottom-4 right-4 lg:bottom-8 lg:right-8 z-30 max-w-[calc(100vw-2rem)] sm:max-w-md">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="bg-surface-container-high border border-outline-variant/40 rounded-2xl shadow-md hover:shadow-lg transition-shadow w-full text-left min-h-11 cursor-pointer"
            >
                <div className="flex items-center gap-3 px-4 py-2.5">
                    <div className="shrink-0">
                        <Radio size={16} className="text-emerald-700" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-outline leading-none">Live Activity</div>
                        {latest ? (
                            <div className="text-xs text-on-surface truncate mt-0.5">
                                <span className="font-medium">{latest.employeeName}</span>
                                <span className="text-outline"> · {latest.fieldName}</span>
                            </div>
                        ) : error ? (
                            <div className="text-xs text-error mt-0.5">stream offline</div>
                        ) : (
                            <div className="text-xs text-outline mt-0.5">listening...</div>
                        )}
                    </div>
                </div>
            </button>
            {open && rows.length > 0 && (
                <div className="mt-2 bg-surface-container-high border border-outline-variant/40 rounded-2xl shadow-2xl max-h-96 overflow-y-auto">
                    <div className="px-4 py-2 border-b border-outline-variant/20 flex items-center justify-between sticky top-0 bg-surface-container-high">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Last {rows.length} edits</span>
                        <span className="text-[10px] text-outline">refreshes every 5s</span>
                    </div>
                    {rows.map((r, i) => (
                        <div key={i} className="px-4 py-2 border-b border-outline-variant/10 last:border-0 text-xs">
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="font-medium text-on-surface truncate">{r.employeeName}</span>
                                <span className="text-[10px] text-outline shrink-0">{timeAgo(r.updatedAt)}</span>
                            </div>
                            <div className="text-outline truncate">
                                <span className="text-primary">{r.fieldName}</span>
                                {r.fieldValue && <span className="ml-1">{'\u2192'} {r.fieldValue.slice(0, 40)}{r.fieldValue.length > 40 ? '...' : ''}</span>}
                            </div>
                            {r.updatedByName && (
                                <div className="text-[10px] text-outline/70 italic">by {r.updatedByName} · {r.department}</div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
