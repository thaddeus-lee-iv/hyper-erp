import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';

export interface ActionEntry {
    id: number;
    text: string;
    detail?: string;
    at: number;
}

interface ActionLogContextValue {
    actions: ActionEntry[];
    pushAction: (text: string, detail?: string) => void;
}

const Ctx = createContext<ActionLogContextValue | null>(null);

let nextId = 1;

export function ActionLogProvider({ children }: { children: ReactNode }) {
    const [actions, setActions] = useState<ActionEntry[]>([]);

    const pushAction = useCallback((text: string, detail?: string) => {
        setActions(prev => {
            // de-dupe consecutive identical actions
            if (prev.length && prev[prev.length - 1].text === text && prev[prev.length - 1].detail === detail) return prev;
            const next = [...prev, { id: nextId++, text, detail, at: Date.now() }];
            return next.slice(-5); // keep last 5
        });
    }, []);

    useEffect(() => {
        // Make available for non-React call sites (server.ts wrapper, etc.).
        (window as any).__pushAction = pushAction;
    }, [pushAction]);

    return <Ctx.Provider value={{ actions, pushAction }}>{children}</Ctx.Provider>;
}

export function useActionLog(): ActionLogContextValue {
    const v = useContext(Ctx);
    if (!v) throw new Error('useActionLog must be inside ActionLogProvider');
    return v;
}
