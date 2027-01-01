import { CLASSES, FAMILIARS, PERKS, TWISTS } from '../data/classes';
import { generator, hashText, seeded, shuffle } from './rng';

/** Everything that outlives a single run: embers, unlocks, achievements and the bestiary. */
export interface Folk { name: string; trade: string; color: string; role?: string; /** How many of their requests are done, progress on the current one, whether you said yes, and the guardian count that opens the next. */ story?: number; n?: number; on?: boolean; rest?: number; }
/** Where you stand with another adventurer. */
export interface Bond { regard: number; met: number; friend: boolean; duels: number; }
export interface DailyBest { floor: number; kills: number; bosses?: number; time?: number; classId?: string; }
export interface Profile {
    embers: number; perks: Record<string, number>; classes: string[]; familiars: string[]; familiar: string | null;
    achievements: string[]; bestiary: Record<string, number>; legends: string[]; daily: Record<string, DailyBest>;
    /** Everyone who lives in Lanternrest, monster parts in the pouch, and the name on the leaderboard. */
    folk: Folk[]; parts: Record<string, number>; heroes: string[]; boardName: string;
    /** Creatures that carry you, other adventurers, endings you have seen, and songs you have heard. */
    mounts: string[]; mount: string | null; rivals: Record<string, Bond>; endings: string[]; songs: string[];
    /** What you have done between the islands, and how your own house looks. */
    sky: SkyLog; home: House; /** Small pieces of advice already given, and whether the first lesson is behind you. */ tips: string[]; taught: boolean;
    stats: { fish: number; rings: number; furnished: number; glides: number; tales: number; races: number; duels: number; puzzles: number; secrets: number; crafts: number; evolutions: number; finales: number; kills: number; deepest: number; bosses: number; wins: number; parries: number; dodges: number; reactions: number; ultimates: number; rifts: number; wishes: number; runs: number };
}
/** map: pieces ever found. dry: catches since the last one. job: how far down the skipper's list you are, n: progress, told: whether you have been asked yet. */
export interface SkyLog { fish: Record<string, { n: number; best: number }>; map: number; dry: number; ruins: string[]; medals: Record<string, number>; times: Record<string, number>; ghosts: Record<string, number[]>; job: number; n: number; told: boolean; }
/** One piece of furniture standing somewhere: which, in which room, on which tile, and turned or not. */
export interface Placed { id: string; r: string; x: number; y: number; f?: boolean; }
export interface House { rooms: string[]; /** How many of each piece you have, standing or not. */ own: Record<string, number>; put: Placed[]; /** Floor and wallpaper by room. */ skin: Record<string, [string, string]>; }
const KEY = 'dungeon_game_profile';
const blank = (): Profile => ({ embers: 0, perks: {}, classes: Object.keys(CLASSES).filter(k => !CLASSES[k].cost), familiars: [], familiar: null, achievements: [], bestiary: {}, legends: [], daily: {}, folk: [], parts: {}, heroes: [], boardName: '', mounts: [], mount: null, rivals: {}, endings: [], songs: [], sky: { fish: {}, map: 0, dry: 0, ruins: [], medals: {}, times: {}, ghosts: {}, job: 0, n: 0, told: false }, home: { rooms: ['hall'], own: {}, put: [], skin: {} }, tips: [], taught: false, stats: { fish: 0, rings: 0, furnished: 0, glides: 0, tales: 0, races: 0, duels: 0, puzzles: 0, secrets: 0, crafts: 0, evolutions: 0, finales: 0, kills: 0, deepest: 0, bosses: 0, wins: 0, parries: 0, dodges: 0, reactions: 0, ultimates: 0, rifts: 0, wishes: 0, runs: 0 } });

function load(): Profile {
    const b = blank();
    try {
        const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!s) return b;
        return { ...b, ...s, classes: [...new Set([...b.classes, ...(s.classes || [])])], sky: { ...b.sky, ...s.sky }, home: { ...b.home, ...s.home }, stats: { ...b.stats, ...s.stats } };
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
