import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Binary, RefreshCw, Radar, Target, Cpu, Wifi, WifiOff } from 'lucide-react';
import VectorBar from './VectorBar';
import { HdcToken, useHdcGame } from '../hooks/useHdcGame';

interface QueryApiResponse {
    similarityToExpected?: number;
}

function vectorToHex(vector: Uint8Array): string {
    let out = '0x';
    for (let i = 0; i < vector.length; i += 1) {
        out += vector[i].toString(16).padStart(2, '0').toUpperCase();
    }
    return out;
}

export default function HolographicDispatcher() {
    const boardRef = useRef<HTMLDivElement>(null);
    const [boardSize, setBoardSize] = useState({ width: 960, height: 560 });

    const [queryStatus, setQueryStatus] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
    const [querySimilarity, setQuerySimilarity] = useState<number | null>(null);

    useEffect(() => {
        const node = boardRef.current;
        if (!node) return;

        const updateSize = () => {
            const rect = node.getBoundingClientRect();
            setBoardSize({
                width: Math.max(320, rect.width),
                height: Math.max(420, rect.height)
            });
        };

        updateSize();
        const observer = new ResizeObserver(updateSize);
        observer.observe(node);
        window.addEventListener('resize', updateSize);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateSize);
        };
    }, []);

    const onQueryTokenCaught = useCallback(async ({ nextVector }: { token: HdcToken; nextVector: Uint8Array }) => {
        setQueryStatus('loading');
        setQuerySimilarity(null);

        try {
            const response = await fetch('http://localhost:5055/unbind-query', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    vectorHex: vectorToHex(nextVector),
                    key: 'Dispatch'
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = (await response.json()) as QueryApiResponse;
            if (typeof data.similarityToExpected === 'number') {
                setQuerySimilarity(data.similarityToExpected);
            }
            setQueryStatus('ok');
        } catch (err) {
            console.warn('Optional query endpoint unavailable:', err);
            setQueryStatus('error');
        }
    }, []);

    const game = useHdcGame({
        boardWidth: boardSize.width,
        boardHeight: boardSize.height,
        onQueryTokenCaught
    });

    const updatePlayerByClientX = useCallback(
        (clientX: number) => {
            const board = boardRef.current;
            if (!board) return;

            const rect = board.getBoundingClientRect();
            const localX = clientX - rect.left - game.playerWidth / 2;
            game.setPlayerX(localX);
        },
        [game]
    );

    const pointerMove = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            if (event.pointerType === 'mouse' || event.pressure > 0) {
                updatePlayerByClientX(event.clientX);
            }
        },
        [updatePlayerByClientX]
    );

    const pointerDown = useCallback(
        (event: React.PointerEvent<HTMLDivElement>) => {
            updatePlayerByClientX(event.clientX);
            event.currentTarget.setPointerCapture(event.pointerId);
        },
        [updatePlayerByClientX]
    );

    const similarityPercent = useMemo(() => Math.round(game.similarityScore * 100), [game.similarityScore]);

    return (
        <div className="space-y-6" data-demo="hdc-game-root">
            <header className="rounded-2xl border border-emerald-500/30 bg-zinc-950 text-emerald-100 p-5 shadow-[0_0_40px_rgba(16,185,129,0.1)]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-black tracking-tight flex items-center gap-3">
                            <Binary size={24} className="text-emerald-400" />
                            The Holographic Dispatcher
                        </h2>
                        <p className="text-sm text-emerald-100/80 mt-2 max-w-3xl">
                            Catch requirement tokens to XOR-bind your memory vector. Your goal is to converge on the target dispatch signature by minimizing Hamming distance.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={game.resetRound}
                        className="inline-flex items-center gap-2 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 px-4 py-2 text-xs font-bold uppercase tracking-widest transition-colors"
                    >
                        <RefreshCw size={14} /> Reset Round
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-5 text-xs">
                    <div className="rounded-xl border border-emerald-400/20 bg-zinc-900/80 p-3">
                        <div className="text-emerald-200/75 uppercase tracking-[0.2em] text-[10px]">Similarity</div>
                        <div className="text-xl font-black mt-1">{similarityPercent}%</div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-zinc-900/80 p-3">
                        <div className="text-emerald-200/75 uppercase tracking-[0.2em] text-[10px]">Hamming Distance</div>
                        <div className="text-xl font-black mt-1">{game.hammingDistance} / 64</div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-zinc-900/80 p-3">
                        <div className="text-emerald-200/75 uppercase tracking-[0.2em] text-[10px]">Tokens Caught</div>
                        <div className="text-xl font-black mt-1">{game.caughtCount}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-400/20 bg-zinc-900/80 p-3">
                        <div className="text-emerald-200/75 uppercase tracking-[0.2em] text-[10px]">Query Probe</div>
                        <div className="mt-1 flex items-center gap-2 font-bold">
                            {queryStatus === 'loading' ? <Cpu size={14} /> : null}
                            {queryStatus === 'ok' ? <Wifi size={14} className="text-emerald-400" /> : null}
                            {queryStatus === 'error' ? <WifiOff size={14} className="text-amber-400" /> : null}
                            <span>
                                {queryStatus === 'idle' && 'Idle'}
                                {queryStatus === 'loading' && 'Requesting'}
                                {queryStatus === 'ok' && `Similarity ${Math.round((querySimilarity ?? 0) * 100)}%`}
                                {queryStatus === 'error' && 'Endpoint unavailable'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="mt-4 h-3 rounded-sm bg-zinc-800 border border-emerald-400/20 overflow-hidden">
                    <motion.div
                        className="h-full bg-linear-to-r from-emerald-500 to-cyan-400"
                        animate={{ width: `${similarityPercent}%` }}
                        transition={{ type: 'spring', stiffness: 130, damping: 20 }}
                    />
                </div>
            </header>

            <div
                ref={boardRef}
                className="relative h-[66vh] min-h-115 max-h-195 rounded-2xl border border-emerald-500/30 bg-zinc-950 overflow-hidden touch-none"
                onPointerMove={pointerMove}
                onPointerDown={pointerDown}
            >
                <div className="absolute inset-0 pointer-events-none opacity-30" style={{
                    backgroundImage:
                        'linear-gradient(to right, rgba(16,185,129,0.15) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.12) 1px, transparent 1px)',
                    backgroundSize: '28px 28px'
                }} />

                <div className="absolute inset-x-4 top-4 z-20 rounded-xl border border-cyan-400/30 bg-zinc-900/85 p-3">
                    <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300/85 flex items-center gap-2">
                            <Target size={14} /> Target Dispatch Vector
                        </div>
                        <div className="text-[10px] text-cyan-100/70">64-bit reference signature</div>
                    </div>
                    <VectorBar vector={game.targetVector} />
                </div>

                {game.tokens.map((token) => (
                    <motion.div
                        key={token.id}
                        className={`absolute top-0 z-30 flex items-center justify-center rounded-md px-3 text-[11px] font-black uppercase tracking-wider border ${
                            token.kind === 'query'
                                ? 'bg-indigo-500/85 text-white border-indigo-300/70'
                                : 'bg-emerald-500/90 text-zinc-950 border-emerald-200/60'
                        }`}
                        style={{ left: token.x, width: token.width, height: token.height }}
                        initial={{ y: token.startY, opacity: 0 }}
                        animate={{ y: token.travelY, opacity: 1 }}
                        transition={{
                            y: {
                                duration: token.durationSec,
                                ease: 'linear'
                            },
                            opacity: {
                                duration: 0.15,
                                ease: 'easeOut'
                            }
                        }}
                    >
                        {token.kind === 'query' ? <Radar size={12} className="mr-1" /> : null}
                        {token.label}
                    </motion.div>
                ))}

                <motion.div
                    style={{ x: game.playerXMotion }}
                    className="absolute bottom-4 left-0 z-40"
                >
                    <div className="rounded-xl border border-emerald-400/35 bg-zinc-900/92 px-3 py-2 shadow-[0_0_24px_rgba(16,185,129,0.18)]">
                        <div className="text-[10px] uppercase tracking-[0.2em] text-emerald-200/80 font-bold mb-2">
                            Memory Vector {game.lastCaughtLabel ? `| Last Bind: ${game.lastCaughtLabel}` : ''}
                        </div>
                        <VectorBar vector={game.playerVector} />
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
