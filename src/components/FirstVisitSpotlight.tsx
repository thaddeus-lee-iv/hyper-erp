import { useEffect, useState } from 'react';
import { X, Lightbulb } from 'lucide-react';

interface SpotlightProps {
    tabKey: string;             // unique storage key per tab
    title: string;
    body: string;
    targetSelector?: string;    // optional: anchor near a DOM target
}

const memoryVisitedKeys = new Set<string>();

function hasVisitedKey(key: string): boolean {
    if (memoryVisitedKeys.has(key)) return true;
    try {
        return typeof window !== 'undefined' && window.localStorage.getItem(key) === '1';
    } catch {
        return false;
    }
}

function markVisitedKey(key: string): void {
    memoryVisitedKeys.add(key);
    try {
        if (typeof window !== 'undefined') {
            window.localStorage.setItem(key, '1');
        }
    } catch {
        // Ignore SecurityError when localStorage is blocked by browser/iframe policy
    }
}

export default function FirstVisitSpotlight({ tabKey, title, body, targetSelector }: SpotlightProps) {
    const storageKey = `visited_${tabKey}`;
    const [visible, setVisible] = useState(false);
    const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (hasVisitedKey(storageKey)) return;
        // Defer one tick so target DOM is mounted.
        const t = setTimeout(() => {
            if (targetSelector) {
                const el = document.querySelector(targetSelector);
                if (el) {
                    const r = el.getBoundingClientRect();
                    setAnchor({ top: r.bottom + 12, left: Math.min(r.left, window.innerWidth - 380) });
                }
            }
            setVisible(true);
        }, 250);
        return () => clearTimeout(t);
    }, [storageKey, targetSelector]);

    const dismiss = () => {
        markVisitedKey(storageKey);
        setVisible(false);
    };

    if (!visible) return null;

    return (
        <div
            className="fixed z-50 max-w-sm bg-primary text-on-primary rounded-2xl p-5 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300"
            style={anchor ? { top: anchor.top, left: anchor.left } : { top: '20%', right: '40px' }}
            role="dialog"
        >
            <div className="flex items-start gap-3">
                <Lightbulb size={20} className="shrink-0 mt-0.5" />
                <div className="flex-1">
                    <div className="font-bold mb-1">{title}</div>
                    <div className="text-sm leading-relaxed opacity-90">{body}</div>
                    <button
                        className="mt-3 bg-on-primary/20 hover:bg-on-primary/30 px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider"
                        onClick={dismiss}
                    >Got it</button>
                </div>
                <button onClick={dismiss} className="shrink-0 opacity-70 hover:opacity-100" title="Dismiss">
                    <X size={16} />
                </button>
            </div>
        </div>
    );
}
