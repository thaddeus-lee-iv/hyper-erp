import { useMemo } from 'react';

interface Props {
    hex: string;        // e.g. "0xABCD..." or "ABCD..."
    cols?: number;      // grid cols (default 64)
    cell?: number;      // cell size in px
    onColor?: string;   // active bit color
    offColor?: string;  // inactive bit color
    title?: string;
}

// Renders an HDC binary vector as a small grid (one cell per bit).
// Default 64 cols × N rows for an 8192-bit vector → 128 rows.
export default function VectorBitGrid({ hex, cols = 64, cell = 4, onColor = '#7C5CFF', offColor = '#1F1B30', title }: Props) {
    const bits = useMemo(() => {
        const clean = (hex || '').replace(/^0x/i, '').trim();
        const out: number[] = [];
        for (let i = 0; i < clean.length; i++) {
            const nibble = parseInt(clean[i], 16);
            if (Number.isNaN(nibble)) continue;
            for (let b = 3; b >= 0; b--) out.push((nibble >> b) & 1);
        }
        return out;
    }, [hex]);

    if (!bits.length) {
        return <div className="text-[10px] text-outline italic">empty vector</div>;
    }

    const rows = Math.ceil(bits.length / cols);
    const onCount = bits.reduce((a, b) => a + b, 0);

    return (
        <div className="flex flex-col items-start gap-1" title={title}>
            <svg
                width={cols * cell}
                height={rows * cell}
                shapeRendering="crispEdges"
                style={{ display: 'block', borderRadius: 4 }}
            >
                {bits.map((bit, i) => {
                    const x = (i % cols) * cell;
                    const y = Math.floor(i / cols) * cell;
                    return <rect key={i} x={x} y={y} width={cell - 0.5} height={cell - 0.5} fill={bit ? onColor : offColor} />;
                })}
            </svg>
            <div className="text-[9px] font-mono text-outline">
                {bits.length} bits · {onCount} active · {((onCount / bits.length) * 100).toFixed(1)}% density
            </div>
        </div>
    );
}
