import { useActionLog } from './ActionLogContext';
import { ChevronRight, History } from 'lucide-react';

export default function ActionBreadcrumb() {
    const { actions } = useActionLog();
    if (!actions.length) return null;
    const last3 = actions.slice(-3);
    return (
        <div className="px-8 py-1.5 bg-surface-container-low border-b border-outline-variant/20 flex items-center gap-2 text-[11px] text-on-surface-variant">
            <History size={12} className="text-primary/70" />
            <span className="font-bold uppercase tracking-wider text-primary/70 mr-1">Recent</span>
            {last3.map((a, i) => (
                <span key={a.id} className="flex items-center gap-2">
                    {i > 0 && <ChevronRight size={10} className="text-outline" />}
                    <span className={i === last3.length - 1 ? 'text-on-surface font-medium' : ''}>{a.text}</span>
                    {a.detail && i === last3.length - 1 && (
                        <span className="text-outline/70 italic">, {a.detail}</span>
                    )}
                </span>
            ))}
        </div>
    );
}
