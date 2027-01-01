/** Somewhere shared to keep things: the database of the page the game is published on, a server of your own, or nowhere. */
export interface PageDb { db: any; user: any; } export interface Server { url: string; key: string; }
export type Wire = { page: PageDb } | { server: Server } | null;
export const patience = <T>(p: Promise<T>, ms = 12000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
export const refused = (e: any) => e?.code === 'invalid_argument' || e?.code === 'permission_denied' || /denied|permission|401|403/i.test(String(e?.message));
const URL_ = ((import.meta as any).env?.VITE_LEADERBOARD_URL as string | undefined)?.replace(/\/$/, '');
let wire: Promise<Wire> | null = null;
export const connect = (): Promise<Wire> => wire ||= (async () => {
    const c = typeof window === 'undefined' ? null : (window as any).claude; if (c?.use) try { const [db, user] = await Promise.all([c.use('db'), c.use('user')]); if (db && user) return { page: { db, user } }; } catch { /* not that kind of page */ }
    if (!URL_) return null; let key = ''; try { key = localStorage.getItem('dungeon_game_board_key') || ''; if (!key) { key = crypto.randomUUID(); localStorage.setItem('dungeon_game_board_key', key); } } catch { key ||= crypto.randomUUID(); } return { server: { url: URL_, key } };
})();
export async function post(s: Server, path: string, body: object) { const r = await fetch(`${s.url}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, key: s.key }) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); }
let queue: Promise<unknown> = Promise.resolve();
/** One write at a time, and only to the document that is named after you. */
export const put = (p: PageDb, coll: string, doc: object) => { const w = queue.then(async () => { await p.db.doc(`${coll}/${await p.user.id()}`).set(doc); }); queue = w.catch(() => 0); return w; };
