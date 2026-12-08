import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { LatencyRecord, getLastFor, subscribeLatency } from '../services/fetchWithLatency';

interface Props {
    urlPrefix: string;          // e.g. '/api/analytics/readiness'
    label?: string;             // optional override label
    className?: string;
}

export default function LatencyBadge({ urlPrefix, label, className = '' }: Props) {
    const [rec, setRec] = useState<LatencyRecord | undefined>(() => getLastFor(urlPrefix));

    useEffect(() => {
        const unsub = subscribeLatency((r) => {
            if (r.url.startsWith(urlPrefix)) setRec(r);
        });
        return unsub;
    }, [urlPrefix]);

    if (!rec) return null;
    const ms = rec.serverLatencyMs ?? rec.latencyMs;
    const tone = ms < 250 ? 'text-green-600 bg-green-500/10' : ms < 1000 ? 'text-amber-600 bg-amber-500/10' : 'text-red-600 bg-red-500/10';

    return (
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider ${tone} ${className}`} title={`${rec.method} ${rec.url} (${rec.status})`}>
            <Activity size={10} />
            {label || rec.source || 'API'} · {ms}ms
        </span>
    );
}
