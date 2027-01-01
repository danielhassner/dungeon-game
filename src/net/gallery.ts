import { decode, encode, problems, tidy, type Floor } from '../engine/floorcode';
import { profile } from '../engine/profile';
import { showcase } from '../data/showcase';
import { cleanName } from './score';

/**
 * Floors people have put up for everyone. Like the leaderboard it uses the database of the page the game is published on,
 * or a server of your own, or nothing, in which case you still have the floors that come with the game and your own.
 * Each player writes two documents, both named after them: the floors they share, and what they thought of other people's.
 * Everything read here came from somebody else, so all of it is checked again and only ever shown as text.
 */
export interface Slate { id: string; code: string; at: number; }
/** s: stars, p: times played, d: finished, b: best time in seconds. */
export interface Mark { s: number; p: number; d: boolean; b: number; at: number; }
export type Marks = Record<string, Mark>;
export interface Voter { who: string; name: string; marks: Marks; }
export interface Tally { sum: number; votes: number; plays: number; done: number; best: { name: string; time: number } | null; }
export const MOST = 3, KEPT = 200;
export const keyOf = (who: string, id: string) => `${who}~${id}`;
const ID = /^[a-z0-9]{4,14}$/, KEY = /^[\w.:@|-]{1,140}~[a-z0-9]{2,14}$/;
const whole = (v: unknown, max: number) => typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0;

export function readSlates(o: any): Slate[] {
    const out: Slate[] = []; if (!o || typeof o !== 'object' || !Array.isArray(o.floors)) return out;
    for (const f of o.floors.slice(0, MOST)) if (f && typeof f.code === 'string' && ID.test(String(f.id)) && !out.some(x => x.id === f.id)) out.push({ id: String(f.id), code: f.code, at: whole(f.at, 1e14) }); return out;
}
export function readMarks(o: any): Marks {
    const out: Marks = {}; if (!o || typeof o !== 'object' || !o.marks || typeof o.marks !== 'object') return out;
    for (const [k, m] of Object.entries(o.marks as Record<string, any>).slice(0, KEPT * 2)) { if (!KEY.test(k) || !m || typeof m !== 'object') continue; const b = whole(m.b, 86400), d = !!m.d && b >= 2; out[k] = { s: d ? whole(m.s, 5) : 0, p: whole(m.p, 999), d, b: d ? b : 0, at: whole(m.at, 1e14) }; } return out;
}
/** Two copies of the same person's notes, folded into one without losing anything. The oldest go when there are too many. */
export function mergeMarks(a: Marks, b: Marks): Marks {
    const out: Marks = { ...a }; for (const [k, m] of Object.entries(b)) { const o = out[k]; out[k] = o ? { s: m.at >= o.at ? m.s || o.s : o.s || m.s, p: Math.max(o.p, m.p), d: o.d || m.d, b: o.b && m.b ? Math.min(o.b, m.b) : o.b || m.b, at: Math.max(o.at, m.at) } : m; }
    return Object.fromEntries(Object.entries(out).sort((x, y) => y[1].at - x[1].at).slice(0, KEPT));
}
/** Adds everybody up. Nobody gets a say about their own floor, and only people who finished one may rate it. */
export function tally(voters: Voter[]): Map<string, Tally> {
    const all = new Map<string, Tally>();
    for (const v of voters) for (const [k, m] of Object.entries(v.marks)) {
        if (k.startsWith(`${v.who}~`)) continue; let t = all.get(k); if (!t) all.set(k, t = { sum: 0, votes: 0, plays: 0, done: 0, best: null });
        t.plays += Math.max(m.p, m.d ? 1 : 0); if (m.d) { t.done++; if (!t.best || m.b < t.best.time) t.best = { name: v.name, time: m.b }; if (m.s) { t.sum += m.s; t.votes++; } }
    } return all;
}
/** One five-star vote should not beat forty good ones, so every floor starts out with three imaginary votes of 3.5. */
export const standing = (t?: Tally) => t ? (t.sum + 10.5) / (t.votes + 3) : 3.5;

// ── Where it is kept ───────────────────────────────────────────────────────
interface Everything { slates: { who: string; list: Slate[] }[]; voters: Voter[]; me: string; keeper: boolean; }
interface Provider { all(): Promise<Everything>; shelve(change: (s: Slate[]) => Slate[]): Promise<void>; marks(name: string, m: Marks): Promise<void>; remove(who: string, id: string): Promise<void>; }
const patience = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

export function pageGallery(db: any, user: any): Provider {
    let id: Promise<string> | null = null, queue: Promise<unknown> = Promise.resolve(); const me = () => id ||= Promise.resolve(user.id()), last = new Map<string, string>();
    const change = (coll: string, who: () => Promise<string>, fn: (old: any) => any) => { const p = queue.then(async () => { const ref = db.doc(`${coll}/${await who()}`), snap = await ref.get(), old = snap.exists ? snap.data() : null, next = fn(old), body = JSON.stringify({ ...next, at: 0 }); if (last.get(ref.path || coll) === body || old && body === JSON.stringify({ ...old, at: 0 })) return; await ref.set(next); last.set(ref.path || coll, body); }); queue = p.catch(() => 0); return p; };
    return {
        async all() {
            const [f, v, mine, keeper] = await Promise.all([db.collection('floors').orderBy('at', 'desc').limit(200).get(), db.collection('ratings').orderBy('at', 'desc').limit(400).get(), me().catch(() => ''), Promise.resolve(user.isOwner?.() ?? false).catch(() => false)]);
            return { slates: f.docs.map((d: any) => ({ who: String(d.id), list: readSlates(d.data()) })), voters: v.docs.map((d: any) => ({ who: String(d.id), name: cleanName(d.data()?.name), marks: readMarks(d.data()) })), me: mine, keeper: !!keeper };
        },
        shelve: fn => change('floors', me, old => { const list = fn(readSlates(old)); return { at: Math.max(0, ...list.map(s => s.at)), floors: list }; }),
        marks: (name, m) => change('ratings', me, old => ({ at: Date.now(), name, marks: mergeMarks(readMarks(old), m) })),
        remove: (who, fid) => change('floors', async () => who, old => { const list = readSlates(old).filter(s => s.id !== fid); return { at: Math.max(0, ...list.map(s => s.at)), floors: list }; }),
    };
}
export function serverGallery(url: string, key: string): Provider {
    const post = async (path: string, body: object) => { const r = await fetch(`${url}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, key }) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    return {
        async all() { const r = await post('/gallery', {}); return { slates: (r.floors || []).map((o: any) => ({ who: String(o.who), list: readSlates(o) })), voters: (r.voters || []).map((o: any) => ({ who: String(o.who), name: cleanName(o.name), marks: readMarks(o) })), me: String(r.me || ''), keeper: false }; },
        async shelve(fn) { const mine = readSlates(await post('/floors', {})); await post('/floors', { floors: fn(mine) }); },
        async marks(name, m) { await post('/ratings', { name, marks: m }); },
        remove: async () => { throw new Error('denied'); },
    };
}
const URL_ = ((import.meta as any).env?.VITE_LEADERBOARD_URL as string | undefined)?.replace(/\/$/, '');
let provider: Promise<Provider | null> | null = null;
function connect() {
    return provider ||= (async () => {
        const c = (window as any).claude; if (c?.use) try { const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (db && user) return pageGallery(db, user); } catch { /* not that kind of page */ }
        if (!URL_) return null; let key = ''; try { key = localStorage.getItem('dungeon_game_board_key') || ''; if (!key) { key = crypto.randomUUID(); localStorage.setItem('dungeon_game_board_key', key); } } catch { key ||= crypto.randomUUID(); } return serverGallery(URL_, key);
    })();
}

// ── What this browser remembers ────────────────────────────────────────────
const STORE = 'dungeon_game_gallery'; interface Shelf { mine: Slate[]; marks: Marks; hidden: string[]; }
let shelf: Shelf | null = null;
function home(): Shelf { if (shelf) return shelf; try { const s = JSON.parse(localStorage.getItem(STORE) || '{}'); shelf = { mine: readSlates({ floors: s.mine }), marks: readMarks(s), hidden: (Array.isArray(s.hidden) ? s.hidden : []).filter((k: unknown) => typeof k === 'string').slice(0, 500) }; } catch { shelf = { mine: [], marks: {}, hidden: [] }; } return shelf; }
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(home())); } catch { /* storage unavailable */ } };

// ── For the rest of the game ───────────────────────────────────────────────
export interface Card { key: string; floor: Floor; code: string; at: number; mine: boolean; maker: boolean; votes: number; stars: number; plays: number; done: number; best: { name: string; time: number } | null; my: Mark | null; rank: number; }
export type Status = 'shared' | 'readonly' | 'local';
export interface Gallery { cards: Card[]; status: Status; note: string; keeper: boolean; }
const decoded = new Map<string, Floor | null>(), look = (code: string) => { if (!decoded.has(code)) { const f = decode(code); decoded.set(code, f && !problems(f).length ? f : null); } return decoded.get(code)!; };
let denied = false; const refused = (e: any) => e?.code === 'invalid_argument' || e?.code === 'permission_denied' || /denied|permission|401|403/i.test(String(e?.message));

export async function fetchGallery(): Promise<Gallery> {
    const h = home(); let all: Everything | null = null, status: Status = 'local', note = 'There is no shared gallery here, so this one holds the floors that came with the game, and yours.';
    try { const p = await patience(connect(), 10000); if (p) { all = await patience(p.all(), 15000); status = denied ? 'readonly' : 'shared'; note = denied ? 'You can play everything here, but what you share and rate stays on this device: you were not given permission to add to this gallery.' : ''; } } catch { note = 'The gallery did not answer. These are the floors that came with the game, and yours.'; }
    const me = all?.me || 'me', voters = all ? all.voters.filter(v => v.who !== me) : [], marks = mergeMarks(all?.voters.find(v => v.who === me)?.marks || {}, h.marks), sums = tally([...voters, { who: me, name: profile.boardName || 'You', marks }]), cards: Card[] = [], had = new Set<string>();
    h.marks = marks; if (all && !denied) { h.mine = all.slates.find(s => s.who === me)?.list || []; keep(); }
    const add = (who: string, s: Slate, floor: Floor | null, maker = false) => { const key = keyOf(who, s.id); if (!floor || had.has(key) || h.hidden.includes(key)) return; had.add(key); const t = sums.get(key); cards.push({ key, floor, code: s.code, at: s.at, mine: who === me, maker, votes: t?.votes || 0, stars: t?.votes ? t.sum / t.votes : 0, plays: t?.plays || 0, done: t?.done || 0, best: t?.best || null, my: marks[key] || null, rank: standing(t) }); };
    for (const s of h.mine) add(me, s, look(s.code)); for (const o of all?.slates || []) if (o.who !== me) for (const s of o.list) add(o.who, s, look(s.code)); for (const s of showcase()) add('maker', { id: s.id, code: s.code, at: 0 }, s.floor, true);
    return { cards, status, note, keeper: !!all?.keeper };
}
export type Shared = 'shared' | 'local' | 'full' | 'again' | 'bad' | 'denied' | 'failed';
/** Puts a floor up for everyone. The code is made here, from a floor that has already been checked. */
export async function shareFloor(f: Floor): Promise<Shared> {
    const code = encode(tidy(f)), h = home(); if (!look(code)) return 'bad'; if (h.mine.some(s => s.code === code)) return 'again'; if (h.mine.length >= MOST) return 'full';
    const s: Slate = { id: Date.now().toString(36).slice(-7) + Math.random().toString(36).slice(2, 5).padEnd(3, '0'), code, at: Date.now() }; let full = false;
    try { const p = await patience(connect(), 10000); if (p) { await patience(p.shelve(old => { full = old.length >= MOST; return full ? old : [...old, s]; }), 15000); if (full) return 'full'; h.mine.push(s); keep(); return 'shared'; } } catch (e) { if (!refused(e)) return 'failed'; denied = true; h.mine.push(s); keep(); return 'denied'; }
    h.mine.push(s); keep(); return 'local';
}
export async function takeDown(c: Card): Promise<boolean> {
    const [who, id] = [c.key.slice(0, c.key.lastIndexOf('~')), c.key.slice(c.key.lastIndexOf('~') + 1)], h = home();
    try { const p = await patience(connect(), 10000); if (p) { if (c.mine) { if (!denied) await patience(p.shelve(old => old.filter(s => s.id !== id)), 15000); } else await patience(p.remove(who, id), 15000); } } catch { return false; }
    h.mine = h.mine.filter(s => s.id !== id); keep(); return true;
}
/** Only for you, and only on this device. */
export function hideFloor(key: string) { const h = home(); if (!h.hidden.includes(key)) h.hidden.push(key); keep(); }
export const hiddenCount = () => home().hidden.length;
export function unhideAll() { home().hidden = []; keep(); }
const note = (key: string, fn: (m: Mark) => void) => { const h = home(), m = h.marks[key] ||= { s: 0, p: 0, d: false, b: 0, at: 0 }; fn(m); m.at = Date.now(); keep(); void send(); };
async function send() { if (denied) return; try { const p = await patience(connect(), 10000); if (p) await patience(p.marks(cleanName(profile.boardName || ''), home().marks), 15000); } catch (e) { if (refused(e)) denied = true; } }
export const notePlay = (key: string) => note(key, m => { m.p = Math.min(999, m.p + 1); });
export const noteFinish = (key: string, time: number) => note(key, m => { const t = Math.max(2, Math.round(time)); m.d = true; m.b = m.b ? Math.min(m.b, t) : t; });
export const rate = (key: string, stars: number) => note(key, m => { if (m.d) m.s = Math.max(1, Math.min(5, Math.round(stars))); });
export const myMark = (key: string): Mark | null => home().marks[key] || null;
export const isMine = (key: string) => home().mine.some(s => key.endsWith(`~${s.id}`));
