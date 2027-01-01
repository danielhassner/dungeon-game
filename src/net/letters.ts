import { CLASSES } from '../data/classes';
import { readLines, SPOTS, type Lines } from '../data/letters';
import { profile, saveProfile, type Verdict } from '../engine/profile';
import { cleanName } from './score';
import { connect, patience, post, put, refused, type PageDb, type Wire } from './wire';

/**
 * Letters people leave on the floor for whoever comes next. A letter is a few numbers that stand for phrases, never text,
 * so the worst anybody can send you is bad advice. Everything that comes in is checked again here.
 */
export interface Letter { id: string; f: number; s: string; x: number; y: number; k: number; c: string; m: Lines; at: number; }
export interface Found extends Letter { who: string; name: string; hearts: number; mine: boolean; }
export const MOST_LETTERS = 12, MOST_HEARTS = 200; const whole = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? Math.floor(v) : null;
export function readLetter(o: any): Letter | null {
    if (!o || typeof o !== 'object') return null; const f = whole(o.f, 99), x = whole(o.x, 200), y = whole(o.y, 200), k = whole(o.k, SPOTS.length - 1), at = whole(o.at, 1e14), m = readLines(o.m); if (!f || x === null || y === null || k === null || at === null || !m || !/^[a-z0-9]{4,14}$/.test(String(o.id))) return null;
    return { id: String(o.id), f, s: String(o.s || '').replace(/[^\w:-]/g, '').slice(0, 24), x, y, k, c: Object.hasOwn(CLASSES, String(o.c)) ? String(o.c) : 'wanderer', m, at };
}
export const readLetters = (v: unknown): Letter[] => { const out: Letter[] = []; for (const o of Array.isArray(v) ? v.slice(0, MOST_LETTERS) : []) { const l = readLetter(o); if (l && !out.some(q => q.id === l.id)) out.push(l); } return out; };
export const readHearts = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).filter((k): k is string => typeof k === 'string' && /^[\w.:@|-]{1,140}~[a-z0-9]{4,14}$/.test(k)))].slice(-MOST_HEARTS);
/** Puts everybody's letters and everybody's hearts together. Liking your own does not count. */
export function collect(me: string, letters: { who: string; name: unknown; list: unknown }[], hearts: { who: string; keys: unknown }[]): Found[] {
    const n = new Map<string, number>(); for (const h of hearts) for (const k of readHearts(h.keys)) if (!k.startsWith(`${h.who}~`)) n.set(k, (n.get(k) || 0) + 1);
    return letters.flatMap(l => readLetters(l.list).map(o => ({ ...o, who: l.who, name: cleanName(l.name), hearts: n.get(`${l.who}~${o.id}`) || 0, mine: l.who === me })));
}

const STORE = 'dungeon_game_letters'; let mine: Letter[] | null = null, seenHearts = 0;
function home() { if (mine) return mine; try { const o = JSON.parse(localStorage.getItem(STORE) || '{}'); mine = readLetters(o.mine); seenHearts = whole(o.seen, 1e6) || 0; } catch { mine = []; } return mine; }
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify({ mine: home(), seen: seenHearts })); } catch { /* storage unavailable */ } };
let all: Found[] = [], when = 0, state: 'shared' | 'readonly' | 'local' = 'local', busy: Promise<Found[]> | null = null;
export const letterState = () => state; export const everyLetter = () => all; export const myLetters = (): Found[] => { const h = home(); return h.map(l => all.find(a => a.mine && a.id === l.id) || { ...l, who: 'me', name: profile.boardName || 'You', hearts: 0, mine: true }); };
/** How many hearts came in since you last looked. */
export function newHearts() { home(); const n = all.filter(l => l.mine).reduce((a, l) => a + l.hearts, 0), d = Math.max(0, n - seenHearts); if (d) { seenHearts = n; keep(); } return d; }
async function load(w: Wire): Promise<Found[]> {
    if (!w) return []; if ('server' in w) { const r = await post(w.server, '/letters', {}); return collect(String(r.me), r.letters || [], r.hearts || []); }
    const { db, user } = w.page, [l, h, me] = await Promise.all([db.collection('letters').orderBy('at', 'desc').limit(300).get(), db.collection('hearts').orderBy('at', 'desc').limit(400).get(), Promise.resolve(user.id()).catch(() => '')]);
    return collect(String(me), l.docs.map((d: any) => ({ who: String(d.id), name: d.data()?.name, list: d.data()?.list })), h.docs.map((d: any) => ({ who: String(d.id), keys: d.data()?.keys })));
}
export function fetchLetters(force = false): Promise<Found[]> {
    if (!force && Date.now() - when < 240000) return Promise.resolve(all); return busy ||= (async () => { try { const w = await patience(connect()); all = await patience(load(w)); if (w && state !== 'readonly') state = 'shared'; if (w && state === 'shared') { const there = all.filter(l => l.mine); if (there.length || !home().length) { mine = there.map(({ who: _w, name: _n, hearts: _h, mine: _m, ...l }) => l); keep(); } } when = Date.now(); } catch { when = Date.now() - 180000; } finally { busy = null; } return all; })();
}
async function send(f: (w: { page: PageDb } | { server: any }) => Promise<unknown>): Promise<'shared' | 'readonly' | 'local' | 'failed'> { try { const w = await patience(connect()); if (!w) return 'local'; await patience(f(w)); return state = 'shared'; } catch (e) { if (refused(e)) return state = 'readonly'; return 'failed'; } }
const sendMine = () => { const list = home(), name = cleanName(profile.boardName || ''), at = Math.max(0, ...list.map(l => l.at)); return send(w => 'page' in w ? put(w.page, 'letters', { at, name, list }) : post(w.server, '/letters', { name, list })); };
/** The thirteenth letter takes the place of the first. */
export function leave(l: Omit<Letter, 'id' | 'at'>) { const h = home(), full: Letter = { ...l, id: Date.now().toString(36).slice(-7) + Math.random().toString(36).slice(2, 5).padEnd(3, '0'), at: Date.now() }; h.push(full); while (h.length > MOST_LETTERS) h.shift(); keep(); all.push({ ...full, who: 'me', name: profile.boardName || 'You', hearts: 0, mine: true }); return { letter: full, sent: sendMine() }; }
export function tear(id: string) { mine = home().filter(l => l.id !== id); all = all.filter(l => !(l.mine && l.id === id)); keep(); return sendMine(); }
export const liked = (key: string) => profile.hearts.includes(key);
export function like(key: string) { if (liked(key)) return; profile.hearts.push(key); profile.hearts = profile.hearts.slice(-MOST_HEARTS); saveProfile(); const keys = readHearts(profile.hearts); if (keys.includes(key)) void send(w => 'page' in w ? put(w.page, 'hearts', { at: Date.now(), keys }) : post(w.server, '/letters', { hearts: keys })); }

// ── How was it? ────────────────────────────────────────────────────────────
export const FEELS = ['easy', 'right', 'hard', 'dull'] as const;
const word = (v: unknown) => String(v ?? '').replace(/[^a-z]/gi, '').slice(0, 20).toLowerCase();
export function readVerdict(o: any): Verdict | null { if (!o || typeof o !== 'object') return null; const floor = whole(o.floor, 500), mins = whole(o.mins, 10000), feel = word(o.feel); return !floor || mins === null || !(FEELS as readonly string[]).includes(feel) ? null : { floor, mins, feel, cls: word(o.cls), diff: word(o.diff), part: word(o.part), won: !!o.won }; }
export const readVerdicts = (v: unknown) => (Array.isArray(v) ? v.slice(-30) : []).map(readVerdict).filter((x): x is Verdict => !!x);
/** Only whoever owns the page, or the server, can read these. They carry no name, but the document is named after your account, so they are not anonymous. */
export const sendVerdicts = () => { const runs = readVerdicts(profile.verdicts); return send(w => 'page' in w ? put(w.page, 'feedback', { at: Date.now(), runs }) : post(w.server, '/feedback', { runs })); };
export async function allVerdicts(): Promise<Verdict[] | null> { try { const w = await patience(connect()); if (!w || !('page' in w) || !await w.page.user.isOwner?.()) return null; const s = await patience<any>(w.page.db.collection('feedback').orderBy('at', 'desc').limit(300).get()); return s.docs.flatMap((d: any) => readVerdicts(d.data()?.runs)); } catch { return null; } }
