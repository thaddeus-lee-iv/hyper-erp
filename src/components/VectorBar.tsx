import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { twMerge } from 'tailwind-merge';
import clsx from 'clsx';

interface VectorBarProps {
    vector: Uint8Array;
    label?: string;
    className?: string;
}

export default function VectorBar({ vector, label, className }: VectorBarProps) {
    const bits = useMemo(() => {
        const out: number[] = [];
        for (let i = 0; i < vector.length; i += 1) {
            for (let b = 7; b >= 0; b -= 1) {
                out.push((vector[i] >> b) & 1);
            }
        }
        return out;
    }, [vector]);

    return (
        <div className={twMerge('w-full space-y-2', className)}>
            {label && (
                <div className="text-[10px] uppercase tracking-[0.22em] text-emerald-300/80 font-bold">
                    {label}
                </div>
            )}
            <div className="overflow-x-auto pb-1">
                <div className="flex items-center gap-0.5 min-w-max">
                    {bits.map((bit, idx) => (
                        <motion.span
                            layout
                            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                            key={`bit-${idx}`}
                            className={twMerge(
                                clsx(
                                    'h-2.5 w-2 rounded-xs border border-zinc-800/70',
                                    bit
                                        ? 'bg-green-500 shadow-[0_0_10px_#22c55e]'
                                        : 'bg-zinc-700/70 shadow-none'
                                )
                            )}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
