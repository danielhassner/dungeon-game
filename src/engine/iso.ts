import { rnd } from './rng';
/** World units per tile. */
export const TILE = 64;
export const COS = Math.SQRT1_2;
/** Vertical squash of the isometric view. */
export const SQUASH = 0.7;
/** How tall wall blocks stand, in screen pixels at zoom 1. */
export const WALL_H = 62;

export const isoX = (x: number, y: number) => (x - y) * COS;
export const isoY = (x: number, y: number) => (x + y) * COS * SQUASH;
export const unIso = (sx: number, sy: number) => {
    const a = sx / COS, b = sy / (COS * SQUASH);
    return { x: (a + b) / 2, y: (b - a) / 2 };
};
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (lo: number, hi: number) => lo + rnd() * (hi - lo);
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rnd() * arr.length)];
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** Smallest absolute difference between two angles. */
export const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Stable per-tile noise in 0..1, used so decoration never flickers. */
export const tileHash = (x: number, y: number, s = 0) => {
    let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ Math.imul(s + 1, 3266489917);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
