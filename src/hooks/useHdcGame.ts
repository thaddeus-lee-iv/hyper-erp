import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMotionValue } from 'framer-motion';
import { bindVectors, calculateHammingDistance } from '../utils/hdcMath';

const VECTOR_BYTES = 8; // 64 bits
const PLAYER_WIDTH = 248;
const PLAYER_HEIGHT = 32;
const TOKEN_HEIGHT = 30;

export type TokenKind = 'requirement' | 'query';

interface TokenDescriptor {
    label: string;
    kind: TokenKind;
}

const TOKEN_CATALOG: TokenDescriptor[] = [
    { label: 'Medical', kind: 'requirement' },
    { label: 'Active', kind: 'requirement' },
    { label: 'Electrical', kind: 'requirement' },
    { label: 'Logistics', kind: 'requirement' },
    { label: 'Critical', kind: 'requirement' },
    { label: 'Regional', kind: 'requirement' },
    { label: 'HazMat', kind: 'requirement' },
    { label: 'Response', kind: 'requirement' },
    { label: 'Supervisor', kind: 'requirement' },
    { label: 'Query', kind: 'query' }
];

export interface HdcToken {
    id: number;
    label: string;
    kind: TokenKind;
    x: number;
    width: number;
    height: number;
    speed: number;
    startY: number;
    travelY: number;
    durationSec: number;
    spawnedAt: number;
    vector: Uint8Array;
}

interface UseHdcGameOptions {
    boardWidth: number;
    boardHeight: number;
    spawnIntervalMs?: number;
    onQueryTokenCaught?: (payload: { token: HdcToken; nextVector: Uint8Array }) => void | Promise<void>;
}

interface Aabb {
    x: number;
    y: number;
    w: number;
    h: number;
}

function intersects(a: Aabb, b: Aabb): boolean {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

function createRandomVector(length: number): Uint8Array {
    const out = new Uint8Array(length);

    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(out);
        return out;
    }

    for (let i = 0; i < out.length; i += 1) {
        out[i] = Math.floor(Math.random() * 256);
    }
    return out;
}

function vectorFromLabel(label: string): Uint8Array {
    let seed = 2166136261;
    for (let i = 0; i < label.length; i += 1) {
        seed ^= label.charCodeAt(i);
        seed = Math.imul(seed, 16777619);
    }

    const out = new Uint8Array(VECTOR_BYTES);
    for (let i = 0; i < VECTOR_BYTES; i += 1) {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        out[i] = seed & 0xff;
    }
    return out;
}

function pickTokenDescriptor(): TokenDescriptor {
    return TOKEN_CATALOG[Math.floor(Math.random() * TOKEN_CATALOG.length)];
}

export function useHdcGame({
    boardWidth,
    boardHeight,
    spawnIntervalMs = 900,
    onQueryTokenCaught
}: UseHdcGameOptions) {
    const initialPlayerRef = useRef<Uint8Array>(createRandomVector(VECTOR_BYTES));
    const initialTargetRef = useRef<Uint8Array>(createRandomVector(VECTOR_BYTES));

    const [playerVector, setPlayerVector] = useState<Uint8Array>(() => initialPlayerRef.current);
    const [targetVector, setTargetVector] = useState<Uint8Array>(() => initialTargetRef.current);
    const [hammingDistance, setHammingDistance] = useState<number>(() =>
        calculateHammingDistance(initialPlayerRef.current, initialTargetRef.current)
    );
    const [tokens, setTokens] = useState<HdcToken[]>([]);
    const [caughtCount, setCaughtCount] = useState(0);
    const [lastCaughtLabel, setLastCaughtLabel] = useState<string | null>(null);

    const playerVectorRef = useRef(playerVector);
    const targetVectorRef = useRef(targetVector);
    const hammingDistanceRef = useRef(hammingDistance);

    const tokensRef = useRef<HdcToken[]>([]);
    const nextTokenIdRef = useRef(1);
    const spawnAccumulatorMsRef = useRef(0);
    const rafIdRef = useRef<number | null>(null);

    const playerXRef = useRef(0);
    const playerXMotion = useMotionValue(0);

    const setPlayerX = useCallback(
        (nextX: number) => {
            const maxX = Math.max(0, boardWidth - PLAYER_WIDTH);
            const clamped = clamp(nextX, 0, maxX);
            playerXRef.current = clamped;
            playerXMotion.set(clamped);
        },
        [boardWidth, playerXMotion]
    );

    // Keep refs in sync for RAF closure reads.
    useEffect(() => {
        playerVectorRef.current = playerVector;
    }, [playerVector]);

    useEffect(() => {
        targetVectorRef.current = targetVector;
    }, [targetVector]);

    useEffect(() => {
        hammingDistanceRef.current = hammingDistance;
    }, [hammingDistance]);

    useEffect(() => {
        setPlayerX(boardWidth / 2 - PLAYER_WIDTH / 2);
    }, [boardWidth, setPlayerX]);

    const resetRound = useCallback(() => {
        const nextPlayer = createRandomVector(VECTOR_BYTES);
        const nextTarget = createRandomVector(VECTOR_BYTES);
        const nextDistance = calculateHammingDistance(nextPlayer, nextTarget);

        playerVectorRef.current = nextPlayer;
        targetVectorRef.current = nextTarget;
        hammingDistanceRef.current = nextDistance;

        setPlayerVector(nextPlayer);
        setTargetVector(nextTarget);
        setHammingDistance(nextDistance);
        setCaughtCount(0);
        setLastCaughtLabel(null);

        tokensRef.current = [];
        setTokens([]);
        spawnAccumulatorMsRef.current = 0;
    }, []);

    const spawnToken = useCallback(
        (nowMs: number) => {
            if (boardWidth <= 0 || boardHeight <= 0) return;

            const descriptor = pickTokenDescriptor();
            const width = descriptor.kind === 'query' ? 118 : 102;
            const maxX = Math.max(0, boardWidth - width - 8);
            const speed = 88 + Math.random() * 74;
            const startY = -40;
            const travelY = boardHeight + 60;
            const durationSec = (travelY - startY) / speed;

            const token: HdcToken = {
                id: nextTokenIdRef.current,
                label: descriptor.label,
                kind: descriptor.kind,
                x: 4 + Math.random() * maxX,
                width,
                height: TOKEN_HEIGHT,
                speed,
                startY,
                travelY,
                durationSec,
                spawnedAt: nowMs,
                vector: vectorFromLabel(descriptor.label)
            };

            nextTokenIdRef.current += 1;
            tokensRef.current = [...tokensRef.current, token];
            setTokens(tokensRef.current);
        },
        [boardHeight, boardWidth]
    );

    useEffect(() => {
        if (boardWidth <= 0 || boardHeight <= 0) return;

        let previousMs = performance.now();

        const tick = (nowMs: number) => {
            const dtMs = nowMs - previousMs;
            previousMs = nowMs;

            spawnAccumulatorMsRef.current += dtMs;
            while (spawnAccumulatorMsRef.current >= spawnIntervalMs) {
                spawnAccumulatorMsRef.current -= spawnIntervalMs;
                spawnToken(nowMs);
            }

            const playerY = Math.max(0, boardHeight - PLAYER_HEIGHT - 14);
            const playerRect: Aabb = {
                x: playerXRef.current,
                y: playerY,
                w: PLAYER_WIDTH,
                h: PLAYER_HEIGHT
            };

            let listChanged = false;
            const survivors: HdcToken[] = [];

            for (let i = 0; i < tokensRef.current.length; i += 1) {
                const token = tokensRef.current[i];
                const elapsedSec = Math.max(0, (nowMs - token.spawnedAt) / 1000);
                const y = token.startY + elapsedSec * token.speed;

                const tokenRect: Aabb = {
                    x: token.x,
                    y,
                    w: token.width,
                    h: token.height
                };

                if (intersects(tokenRect, playerRect)) {
                    listChanged = true;
                    setCaughtCount((prev) => prev + 1);
                    setLastCaughtLabel(token.label);

                    const nextVector = bindVectors(playerVectorRef.current, token.vector);
                    playerVectorRef.current = nextVector;
                    setPlayerVector(nextVector);

                    const nextDistance = calculateHammingDistance(nextVector, targetVectorRef.current);
                    if (nextDistance !== hammingDistanceRef.current) {
                        hammingDistanceRef.current = nextDistance;
                        setHammingDistance(nextDistance);
                    }

                    if (token.kind === 'query' && onQueryTokenCaught) {
                        void Promise.resolve(
                            onQueryTokenCaught({
                                token,
                                nextVector: nextVector.slice()
                            })
                        ).catch((err) => {
                            console.error('Query token handler failed:', err);
                        });
                    }
                    continue;
                }

                if (y > token.travelY) {
                    listChanged = true;
                    continue;
                }

                survivors.push(token);
            }

            if (listChanged) {
                tokensRef.current = survivors;
                setTokens(survivors);
            }

            rafIdRef.current = requestAnimationFrame(tick);
        };

        rafIdRef.current = requestAnimationFrame(tick);

        return () => {
            if (rafIdRef.current !== null) {
                cancelAnimationFrame(rafIdRef.current);
                rafIdRef.current = null;
            }
        };
    }, [boardHeight, boardWidth, onQueryTokenCaught, spawnIntervalMs, spawnToken]);

    const similarityScore = useMemo(() => {
        return (64 - hammingDistance) / 64;
    }, [hammingDistance]);

    return {
        tokens,
        playerVector,
        targetVector,
        hammingDistance,
        similarityScore,
        caughtCount,
        lastCaughtLabel,
        playerXMotion,
        playerWidth: PLAYER_WIDTH,
        playerHeight: PLAYER_HEIGHT,
        setPlayerX,
        resetRound
    };
}
