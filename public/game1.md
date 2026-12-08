# Holographic Dispatcher: Mini-Game Implementation Plan

## Overview
Holographic Dispatcher (`activeTab === 'game'`) is an interactive mini-game inside HyperERP that visualizes how the .NET 8 Hyperdimensional Computing (HDC) service binds and compares binary hypervectors.

### Mechanics
1. The player controls a 64-bit binary bar at the bottom of the screen representing an active employee profile vector.
2. Requirement tokens (`Medical`, `Active`, `Electrical`, `Logistics`, `HazMat`, `Critical`) fall from the top of the viewport.
3. Catching a token runs a bitwise `XOR` operation (`bindVectors(v1, v2)`) against the player's current vector.
4. Population count (`PopCount`) measures how closely the player's vector matches the target event's dispatch signature:
   `Similarity = (64 - HammingDistance) / 64`.
5. Catching a `Query` token posts the hex-encoded vector through the gateway to the .NET `/unbind-query` endpoint, connecting the game loop to the 8,192-bit PLINQ engine.

## Source Files
- `src/components/HolographicDispatcher.tsx` - Game board, HUD, and token spawner
- `src/components/VectorBar.tsx` - 64-bit binary block bar
- `src/hooks/useHdcGame.ts` - `requestAnimationFrame` loop and AABB collision detection
- `src/utils/hdcMath.ts` - Bitwise XOR binding and PopCount Hamming distance
