/** One line on the daily board. The same rules run in the game and on the server. */
export interface Entry { name: string; classId: string; date: string; floor: number; kills: number; bosses: number; time: number; score: number; }

/** Floors matter most, then guardians, then kills. Speed only settles close races. */
export const scoreOf = (e: { floor: number; kills: number; bosses: number; time: number }) => e.floor * 1000 + e.bosses * 400 + Math.min(e.kills, 999) * 5 + Math.max(0, Math.round(500 - e.time / 12));
export const cleanName = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'A traveler';
const whole = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : null;
/** Checks something that came from outside. Anything odd is thrown away, and the score is always worked out again. */
export function readEntry(o: any): Entry | null {
    if (!o || typeof o !== 'object') return null; const floor = whole(o.floor, 500), kills = whole(o.kills, 20000), bosses = whole(o.bosses, 400), time = whole(o.time, 604800);
    if (floor === null || floor < 1 || kills === null || bosses === null || time === null || !/^\d{4}-\d{2}-\d{2}$/.test(String(o.date))) return null;
    // Guardians stand on every third floor and secret ones are rare, so the count cannot run far ahead of the floor.
    if (bosses > floor + 6 || time < (floor - 1) * 4) return null;
    const e = { name: cleanName(o.name), classId: String(o.classId || 'wanderer').replace(/[^a-z]/g, '').slice(0, 16) || 'wanderer', date: String(o.date), floor, kills, bosses, time };
    return { ...e, score: scoreOf(e) };
}
/** What one player keeps on the shared page: their best run for each of the last few days, in one document. */
export interface Sheet { date: string; days: Record<string, Entry>; }
export const KEPT_DAYS = 3;
export function readSheet(o: any): Sheet {
    const days: Record<string, Entry> = {}; if (o && typeof o === 'object' && o.days && typeof o.days === 'object') for (const e of Object.values(o.days).slice(0, 12).map(readEntry)) if (e && !(days[e.date]?.score >= e.score)) days[e.date] = e;
    return { date: Object.keys(days).sort().pop() || '', days };
}
/** Adds a run, keeps the better of two on the same day, and lets the oldest days go. */
export function addToSheet(s: Sheet, e: Entry): Sheet {
    const old = s.days[e.date], days = { ...s.days, [e.date]: old && old.score >= e.score ? { ...old, name: e.name } : e }, keep = Object.keys(days).sort().slice(-KEPT_DAYS);
    return { date: keep[keep.length - 1], days: Object.fromEntries(keep.map(d => [d, days[d]])) };
}
export const ranked = (list: Entry[]) => [...list].sort((a, b) => b.score - a.score || a.time - b.time);
