/** Every random choice that shapes a floor goes through rnd(), so a seed always builds the same dungeon. */
let source: () => number = Math.random;
export const rnd = () => source();

export function hashText(s: string) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
}
export function generator(seed: number) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Runs a function with predictable randomness. */
export function seeded<T>(seed: string, fn: () => T): T {
    const old = source; source = generator(hashText(seed));
    try { return fn(); } finally { source = old; }
}
export function shuffle<T>(list: readonly T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}
const WORDS = [['ember', 'moon', 'hollow', 'silver', 'thorn', 'star', 'ashen', 'gilded', 'frost', 'velvet', 'wyrm', 'sable'], ['crown', 'lantern', 'raven', 'tide', 'garden', 'throne', 'mirror', 'spire', 'moth', 'oath', 'grave', 'song']];
/** A seed people can read out to a friend, such as "moon-raven-417". */
export const newSeed = () => `${WORDS[0][Math.floor(Math.random() * 12)]}-${WORDS[1][Math.floor(Math.random() * 12)]}-${100 + Math.floor(Math.random() * 900)}`;
