const BYTE_TO_POPCOUNT = new Uint8Array(256);

for (let i = 0; i < 256; i += 1) {
    let n = i;
    let count = 0;
    while (n) {
        n &= (n - 1);
        count += 1;
    }
    BYTE_TO_POPCOUNT[i] = count;
}

export function bindVectors(v1: Uint8Array, v2: Uint8Array): Uint8Array {
    if (v1.length !== v2.length) {
        throw new Error(`Vector length mismatch: ${v1.length} !== ${v2.length}`);
    }

    const out = new Uint8Array(v1.length);
    for (let i = 0; i < v1.length; i += 1) {
        out[i] = v1[i] ^ v2[i];
    }
    return out;
}

export function calculateHammingDistance(v1: Uint8Array, v2: Uint8Array): number {
    if (v1.length !== v2.length) {
        throw new Error(`Vector length mismatch: ${v1.length} !== ${v2.length}`);
    }

    let distance = 0;
    for (let i = 0; i < v1.length; i += 1) {
        distance += BYTE_TO_POPCOUNT[v1[i] ^ v2[i]];
    }
    return distance;
}
