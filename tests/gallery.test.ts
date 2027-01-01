import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { showcase } from '../src/data/showcase';
import { decode, problems, toLevel } from '../src/engine/floorcode';
import { TILE } from '../src/engine/iso';
import { keyOf, mergeMarks, MOST, pageGallery, readMarks, readSlates, serverGallery, standing, tally, type Mark } from '../src/net/gallery';
// @ts-ignore: plain JavaScript, so it runs without a build
import { createBoard, looksLikeFloor } from '../server/leaderboard.mjs';

const M = (o: Partial<Mark> = {}): Mark => ({ s: 0, p: 1, d: false, b: 0, at: 1, ...o });
describe('the floors that come with the game', () => {
    it('can all be finished, and survive being sent', () => {
        for (const s of showcase()) {
            expect(problems(s.floor), s.id).toEqual([]); const back = decode(s.code)!; expect(back, s.id).toEqual(s.floor); expect(looksLikeFloor(s.code), s.id).toBe(true);
            // Nothing was quietly dropped because it stood in a wall or on top of something else.
            const l = toLevel(back); expect(l.entities.length, s.id).toBeGreaterThan(12); expect(s.floor.things.some(t => t.kind === 'start')).toBe(true);
            const open = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE)); if (s.id === 'breakfast' || s.id === 'museum') { const e = l.entities.find(o => o.type === 'stairs-down')!; expect(open[Math.floor(e.y / TILE) * l.width + Math.floor(e.x / TILE)], `${s.id}: on foot`).toBeGreaterThan(20); }
        }
        expect(new Set(showcase().map(s => s.id)).size).toBe(6);
    });
    it('keep everything that was drawn on them', () => { const signs = showcase().reduce((n, s) => n + s.floor.things.filter(t => t.kind === 'sign').length, 0); expect(signs).toBe(4 + 1 + 2 + 1 + 9 + 1); });
});
describe('ratings', () => {
    it('ignore your own floors and people who did not finish', () => {
        const k = keyOf('ann', 'aaaa'), t = tally([{ who: 'ann', name: 'Ann', marks: { [k]: M({ s: 5, d: true, b: 10, p: 50 }) } }, { who: 'bob', name: 'Bob', marks: { [k]: M({ s: 4, d: true, b: 90, p: 3 }) } }, { who: 'cat', name: 'Cat', marks: readMarks({ marks: { [k]: { s: 1, p: 2, d: false, b: 0, at: 3 } } }) }]).get(k)!;
        expect(t).toMatchObject({ sum: 4, votes: 1, plays: 5, done: 1, best: { name: 'Bob', time: 90 } });
    });
    it('do not let one vote win', () => { const one = { sum: 5, votes: 1, plays: 1, done: 1, best: null }, many = { sum: 46 * 1, votes: 10, plays: 20, done: 10, best: null }; expect(standing(many)).toBeGreaterThan(standing(one)); });
    it('throw away anything odd', () => {
        expect(readMarks({ marks: { '<b>~x': M(), 'a~bbbb': { s: 99, p: -4, d: true, b: 1e9, at: 'x' }, 'a~cccc': 'no', '__proto__~aaaa': null } })).toEqual({ 'a~bbbb': { s: 5, p: 0, d: true, b: 86400, at: 0 } });
        expect(readSlates({ floors: [{ id: 'abcd', code: 'x', at: 4 }, { id: 'abcd', code: 'y' }, { id: '<i>', code: 'z' }, null, { id: 'efgh', code: 7 }] })).toHaveLength(1); expect(readSlates(null)).toEqual([]); expect(readMarks('hi')).toEqual({});
    });
    it('merge without losing a best time', () => { expect(mergeMarks({ 'a~b1': M({ s: 3, d: true, b: 40, at: 5, p: 2 }) }, { 'a~b1': M({ s: 5, d: true, b: 70, at: 9, p: 1 }) })['a~b1']).toEqual({ s: 5, d: true, b: 40, at: 9, p: 2 }); });
});
/** Enough of the page database to try things out on. */
function fakeDb() {
    const docs = new Map<string, any>(), copy = (v: any) => JSON.parse(JSON.stringify(v));
    return { docs, doc: (path: string) => ({ path, get: async () => ({ exists: docs.has(path), data: () => copy(docs.get(path)) }), set: async (v: any) => { docs.set(path, copy(v)); } }), collection: (c: string) => { const q: any = { orderBy: () => q, limit: () => q, get: async () => ({ docs: [...docs].filter(([k]) => k.startsWith(`${c}/`)).map(([k, v]) => ({ id: k.slice(c.length + 1), data: () => copy(v) })) }) }; return q; } };
}
describe('the shared gallery', () => {
    const [a, b] = showcase(), slate = (id: string, code: string) => ({ id, code, at: 5 });
    it('gives every player their own two documents', async () => {
        const db = fakeDb(), ann = pageGallery(db, { id: () => 'ann', isOwner: () => true }), bob = pageGallery(db, { id: () => 'bob' }); await ann.shelve(s => [...s, slate('aaaa', a.code)]); await Promise.all([bob.shelve(s => [...s, slate('bbbb', b.code)]), bob.marks('Bob', { 'ann~aaaa': M({ s: 5, d: true, b: 30 }) })]); await bob.marks('Bob', { 'ann~cccc': M({ p: 2 }) });
        const all = await ann.all(); expect(all.me).toBe('ann'); expect(all.keeper).toBe(true); expect(all.slates.map(s => s.who).sort()).toEqual(['ann', 'bob']); expect(Object.keys(all.voters[0].marks).sort()).toEqual(['ann~aaaa', 'ann~cccc']); expect(tally(all.voters).get('ann~aaaa')!.votes).toBe(1);
        await ann.remove('bob', 'bbbb'); expect((await bob.all()).slates.find(s => s.who === 'bob')!.list).toEqual([]);
    });
    const now = 1.8e12; let srv: any, url = ''; beforeAll(async () => { srv = createBoard({ admin: 'a very long secret', now: () => now, perMinute: 60 }); await new Promise<void>(r => srv.listen(0, r)); url = `http://127.0.0.1:${srv.address().port}`; }); afterAll(() => srv.close());
    it('works the same on a server of your own', async () => {
        const ann = serverGallery(url, 'ann-0123456789abcdef'), bob = serverGallery(url, 'bob-0123456789abcdef'); await ann.shelve(s => [...s, slate('aaaa', a.code)]); const who = (await ann.all()).me; await bob.marks('<b>Bob', { [keyOf(who, 'aaaa')]: M({ s: 4, d: true, b: 20 }) });
        const all = await bob.all(); expect(all.slates).toEqual([{ who, list: [slate('aaaa', a.code)] }]); expect(all.voters[0].name).toBe('bBob'); expect(tally(all.voters).get(keyOf(who, 'aaaa'))!.best).toEqual({ name: 'bBob', time: 20 }); expect(JSON.stringify(all)).not.toContain('0123456789abcdef');
        await expect(ann.shelve(() => [slate('bbbb', `${b.code.slice(0, -9)}AAAAAAAAA`)])).rejects.toThrow('400'); await expect(ann.shelve(() => Array.from({ length: MOST + 1 }, (_, i) => slate(`aaa${i}`, a.code)))).rejects.toThrow('400');
        const take = (admin: string) => fetch(`${url}/remove`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ admin, who, id: 'aaaa' }) }).then(r => r.status); expect(await take('guess')).toBe(403); expect(await take('a very long secret')).toBe(200); expect((await bob.all()).slates).toEqual([]);
    });
});
