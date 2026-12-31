import { CLASSES, FAMILIARS, PERKS, TWISTS } from '../data/classes';
import { generator, hashText, seeded, shuffle } from './rng';

/** Everything that outlives a single run: embers, unlocks, achievements and the bestiary. */
export interface Folk { name: string; trade: string; color: string; role?: string; }
export interface DailyBest { floor: number; kills: number; bosses?: number; time?: number; classId?: string; }
export interface Profile {
    embers: number; perks: Record<string, number>; classes: string[]; familiars: string[]; familiar: string | null;
    achievements: string[]; bestiary: Record<string, number>; legends: string[]; daily: Record<string, DailyBest>;
    /** Everyone who lives in Lanternrest, monster parts in the pouch, and the name on the leaderboard. */
    folk: Folk[]; parts: Record<string, number>; heroes: string[]; boardName: string;
    stats: { puzzles: number; secrets: number; crafts: number; evolutions: number; finales: number; kills: number; deepest: number; bosses: number; wins: number; parries: number; dodges: number; reactions: number; ultimates: number; rifts: number; wishes: number; runs: number };
}
const KEY = 'dungeon_game_profile';
const blank = (): Profile => ({ embers: 0, perks: {}, classes: Object.keys(CLASSES).filter(k => !CLASSES[k].cost), familiars: [], familiar: null, achievements: [], bestiary: {}, legends: [], daily: {}, folk: [], parts: {}, heroes: [], boardName: '', stats: { puzzles: 0, secrets: 0, crafts: 0, evolutions: 0, finales: 0, kills: 0, deepest: 0, bosses: 0, wins: 0, parries: 0, dodges: 0, reactions: 0, ultimates: 0, rifts: 0, wishes: 0, runs: 0 } });

function load(): Profile {
    const b = blank();
    try {
        const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!s) return b;
        return { ...b, ...s, classes: [...new Set([...b.classes, ...(s.classes || [])])], stats: { ...b.stats, ...s.stats } };
    } catch { return b; }
}
export const profile: Profile = load();
export const saveProfile = () => { try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* storage unavailable */ } };

export const perkCost = (id: string) => Math.round(PERKS[id].cost * (1 + (profile.perks[id] || 0) * 0.6));
export function buyPerk(id: string) {
    const c = perkCost(id); if (profile.embers < c || (profile.perks[id] || 0) >= PERKS[id].max) return false;
    profile.embers -= c; profile.perks[id] = (profile.perks[id] || 0) + 1; saveProfile(); return true;
}
export function buyClass(id: string) { if (profile.classes.includes(id) || profile.embers < CLASSES[id].cost) return false; profile.embers -= CLASSES[id].cost; profile.classes.push(id); saveProfile(); return true; }
export function buyFamiliar(id: string) { if (profile.familiars.includes(id) || profile.embers < FAMILIARS[id].cost) return false; profile.embers -= FAMILIARS[id].cost; profile.familiars.push(id); profile.familiar = id; saveProfile(); return true; }

// ── Daily dungeon ──────────────────────────────────────────────────────────
export interface DailyInfo { date: string; seed: string; classId: string; twists: string[]; }
/** The same for everybody on the same calendar day. */
export function dailyFor(date = new Date()): DailyInfo {
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, seed = `daily-${key}`, r = generator(hashText(seed));
    const ids = Object.keys(CLASSES).filter(c => c !== 'wanderer');
    return { date: key, seed, classId: ids[Math.floor(r() * ids.length)], twists: seeded(`${seed}:twists`, () => shuffle(Object.keys(TWISTS)).slice(0, 2)) };
}
