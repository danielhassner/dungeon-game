import { profile, saveProfile } from '../engine/profile';
import { addToSheet, ranked, readEntry, readSheet, type Entry } from './score';

/**
 * The daily leaderboard. It looks for somewhere shared to write to, in this order:
 * the database of the page the game is published on, a server of your own (VITE_LEADERBOARD_URL), or nothing,
 * in which case the board shows your own runs.
 */
export type Status = 'loading' | 'shared' | 'readonly' | 'local';
export interface Board { entries: Entry[]; me: number; status: Status; note: string; }
interface Provider { top(date: string): Promise<{ list: Entry[]; mine?: string }>; send(e: Entry): Promise<void>; }

const URL_ = ((import.meta as any).env?.VITE_LEADERBOARD_URL as string | undefined)?.replace(/\/$/, '');
const patience = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), ms))]);

/** One document per player, named after them, so nobody can write over anybody else. It holds their last few days. */
export function pageDb(db: any, user: any): Provider {
    let id: Promise<string> | null = null, last = '', queue: Promise<unknown> = Promise.resolve(); const me = () => id ||= Promise.resolve(user.id());
    const write = async (e: Entry) => { const ref = db.doc(`scores/${await me()}`), snap = await ref.get(), had = readSheet(snap.exists ? snap.data() : null), next = addToSheet(had, e), body = JSON.stringify(next); if (body === last || body === JSON.stringify(had)) return; await ref.set(next); last = body; };
    return {
        async top(date) {
            const s = await db.collection('scores').where('date', '>=', date).orderBy('date', 'desc').limit(200).get(), mine = await me().catch(() => '');
            return { list: s.docs.map((d: any) => { const e = readSheet(d.data()).days[date]; return e && Object.assign(e, { key: d.id }); }).filter(Boolean), mine };
        },
        // One write at a time, so two quick deaths cannot trip over each other.
        send(e) { const p = queue.then(() => write(e)); queue = p.catch(() => 0); return p; },
    };
}
function server(url: string): Provider {
    let key = ''; try { key = localStorage.getItem('dungeon_game_board_key') || ''; if (!key) { key = crypto.randomUUID(); localStorage.setItem('dungeon_game_board_key', key); } } catch { key ||= crypto.randomUUID(); }
    return {
        async top(date) { const r = await fetch(`${url}/scores?date=${encodeURIComponent(date)}`); if (!r.ok) throw new Error(String(r.status)); return { list: ((await r.json()).entries || []).map(readEntry).filter(Boolean) as Entry[] }; },
        async send(e) { const r = await fetch(`${url}/scores`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...e, key }) }); if (!r.ok) throw new Error(String(r.status)); },
    };
}
let provider: Promise<Provider | null> | null = null, readonly = false;
function connect(): Promise<Provider | null> {
    return provider ||= (async () => {
        const c = (window as any).claude; if (c?.use) try { const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (db && user) return pageDb(db, user); } catch { /* not that kind of page */ }
        return URL_ ? server(URL_) : null;
    })();
}
if (typeof window !== 'undefined') void connect();

const own = (date: string): Entry[] => { const b = profile.daily[date]; const e = b && readEntry({ name: profile.boardName || 'You', classId: b.classId, date, floor: b.floor, kills: b.kills, bosses: b.bosses || 0, time: b.time ?? 3600 }); return e ? [e] : []; };

/** Sends a finished or running daily score. Quietly keeps it at home when there is nowhere to send it. */
export async function submit(date: string) {
    const [e] = own(date); if (!e || !profile.boardName) return;
    try { const p = await patience(connect(), 70000); if (p) { await patience(p.send(e), 12000); readonly = false; } } catch (err: any) { if (err?.code === 'invalid_argument' || err?.code === 'permission_denied' || /denied|permission|401|403/i.test(String(err?.message))) readonly = true; }
}
export async function fetchBoard(date: string): Promise<Board> {
    const mine = own(date), done = (list: Entry[], status: Status, note: string, key?: string): Board => { const entries = ranked(list), i = entries.findIndex(e => key ? (e as any).key === key : mine[0] && e.name === mine[0].name && e.score === mine[0].score); return { entries, me: i, status, note }; };
    try {
        const p = await patience(connect(), 10000); if (!p) return done(mine, 'local', 'There is no shared board here, so this one only knows about you.');
        const { list, mine: key } = await patience(p.top(date), 10000), there = list.some(e => key ? (e as any).key === key : mine[0] && e.name === mine[0].name);
        return readonly && mine[0] && !there ? done([...list, ...mine], 'readonly', 'You can see everyone here, but your own score stays on this device: you were not given permission to write to this board.') : done(list, 'shared', '', key);
    } catch { return done(mine, 'local', 'The board did not answer. This is only your own best.'); }
}
export function signAs(name: string) { profile.boardName = name; saveProfile(); }
