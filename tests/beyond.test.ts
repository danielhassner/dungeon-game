import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error a plain script, with no types of its own
import { createBoard } from '../server/leaderboard.mjs';
import { cook, DISHES, PLANTS, plantById, ALWAYS } from '../src/data/cooking';
import { FESTIVALS } from '../src/data/festivals';
import { GIANTS, giantAt } from '../src/data/giants';
import { FURNITURE, furnitureById } from '../src/data/home';
import { FISH } from '../src/data/isles';
import { ALL_WORDS, LINKS, OLD_LETTERS, readLines, SAYINGS, spell, SPOTS } from '../src/data/letters';
import { SONGS } from '../src/data/music';
import { PAINTINGS } from '../src/data/paintings';
import { GROWN, petPerk, PETS, stageOf } from '../src/data/pets';
import { BUILDS, CREW, LANDS } from '../src/data/ship';
import { BIOME_DB, bite, ENEMY_DB, floorDmg, floorHp, guardianHp, tough, WILDS } from '../src/data/world';
import { layChart, sea } from '../src/engine/airship';
import { along, buildBack, CROWN, GRIPS, SPEARS } from '../src/engine/giant';
import { TILE } from '../src/engine/iso';
import { buildCafe } from '../src/engine/kitchen';
import { FLOOR, type Level } from '../src/engine/Level';
import { buildPainting, COINS } from '../src/engine/painting';
import { seeded } from '../src/engine/rng';
import { collect, MOST_LETTERS, readHearts, readLetters, readVerdicts } from '../src/net/letters';

const reach = (l: Level) => { const f = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE)); return (x: number, y: number, near = 0) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); for (let b = -near; b <= near; b++) for (let a = -near; a <= near; a++) if (f[(ty + b) * l.width + tx + a] >= 0) return true; return false; }; };
describe('cooking', () => {
    it('makes every dish from things you can get, and no two from the same things', () => {
        const all = DISHES.map(d => [...d.needs].sort().join()); expect(new Set(all).size).toBe(all.length);
        for (const d of DISHES) { expect(d.needs).toHaveLength(3); for (const n of d.needs) expect(n === 'any' || plantById(n), `${d.id} ${n}`).toBeTruthy(); expect(cook(d.needs.map(n => n === 'any' ? 'fish:koi' : n))?.id).toBe(d.id); } for (const p of PLANTS) { expect(DISHES.some(d => d.needs.includes(p.id)), p.id).toBe(true); expect(p.lands.some(l => WILDS.includes(l)) || ['berry', 'honey'].includes(p.id), p.id).toBe(true); }
        expect(cook(['fish:koi', 'fish:koi', 'fish:koi'])).toBeNull(); expect(cook(['wheat'])).toBeNull(); for (const a of ALWAYS) expect(DISHES.some(d => d.id === a)).toBe(true);
    });
    it('can reach every table and every counter in the café', () => { const l = buildCafe(DISHES.slice(0, 5), 3), ok = reach(l); for (const e of l.entities.filter(e => ['counter', 'cafe-table'].includes(e.look!))) expect(ok(e.x, e.y, 1), e.look).toBe(true); });
});
describe('pets, festivals and furniture', () => {
    it('gives every pet something to eat and a reason to grow', () => { for (const k of PETS) { expect(plantById(k.loves) || FISH.some(f => `fish:${f.id}` === k.loves), k.id).toBeTruthy(); const sum = (n: number) => Object.values(petPerk(k, n)).reduce((a, b) => a! + b!, 0)!; expect(sum(GROWN[2])).toBeGreaterThan(sum(0)); expect(stageOf(GROWN[2])).toBe(2); } });
    it('has one festival a season, each with three medals in order', () => { expect(Object.keys(FESTIVALS).sort()).toEqual(['autumn', 'spring', 'summer', 'winter']); for (const f of Object.values(FESTIVALS)) expect(f.par[0] < f.par[1] && f.par[1] < f.par[2]).toBe(true); });
    it('has a place in the house for every prize', () => { for (const l of LANDS) expect(furnitureById(l.prizeId), l.prizeId).toBeDefined(); expect(new Set(FURNITURE.map(f => f.id)).size).toBe(FURNITURE.length); });
});
describe('paintings', () => {
    it('can be walked from one end to the other', () => { for (const p of PAINTINGS) { const l = buildPainting(p.id, 4), ok = reach(l); expect(l.tiles[Math.floor(l.spawnY / TILE)][Math.floor(l.spawnX / TILE)]).toBe(FLOOR); for (const e of l.entities) expect(ok(e.x, e.y, 2), `${p.id} ${e.look}`).toBe(true); expect(SONGS[p.song], p.song).toBeDefined(); } expect(buildPainting('pixel', 4).entities.filter(e => e.look === 'pixel-coin').length).toBeGreaterThanOrEqual(COINS); });
});
describe('giants', () => {
    it('can be climbed from tail to crown, past every spear', () => { for (const k of GIANTS) { const l = buildBack(k, 5), ok = reach(l); for (const [u, v] of [...SPEARS, ...GRIPS, CROWN]) { const p = along(u, v); expect(ok(p.x, p.y), `${k.id} ${u},${v}`).toBe(true); } expect([...k.crew, ...k.iron].every(f => ENEMY_DB[f])).toBe(true); expect(BIOME_DB[k.biome] && SONGS[k.song]).toBeTruthy(); } });
    it('keeps out of the way of guardians', () => { expect([5, 8, 11].map(d => giantAt(d)?.id)).toEqual(['turtle', 'bear', 'whale']); for (let d = 1; d < 40; d++) if (d < 5 || d % 3 !== 2) expect(giantAt(d)).toBeNull(); });
});
describe('the ship', () => {
    it('leaves a lane through every sea', () => { for (const l of LANDS) for (let n = 0; n < 12; n++) { const c = seeded(`${l.id}${n}`, () => layChart(l, Math.random)), lane = c.lamps.filter(o => !o.crate); expect(lane).toHaveLength(30); for (const o of lane) for (const r of c.rocks) expect(Math.hypot(o.x - r.x, o.y - r.y)).toBeGreaterThan(r.r + 40); expect(c.rocks.length).toBeGreaterThan(l.sea[1] * 0.6); } expect(sea(0, 0).x).toBe(sea(0, 0).y); });
    it('asks for more each time, and everything on the far side exists', () => { expect(BUILDS.map(b => b.needs)).toEqual([1, 2, 3]); expect(Object.keys(CREW).length).toBeGreaterThan(4); for (const l of LANDS) { expect(BIOME_DB[l.land] && SONGS[l.song], l.id).toBeTruthy(); expect(l.plants.every(p => plantById(p))).toBe(true); } });
});
describe('letters', () => {
    const L = (o = {}) => ({ id: 'abcd1234', f: 3, s: 'hollow-tide-1', x: 10, y: 12, k: 1, c: 'mage', m: [0, 1], at: 5, ...o });
    it('can only ever say what is in the list', () => {
        for (let s = 0; s < SAYINGS.length; s++) for (let w = 0; w < ALL_WORDS.length; w++) { const t = spell([s, w]), u = spell([w % SAYINGS.length, s, w % LINKS.length, s, w]); for (const x of [t, u]) { expect(x).not.toMatch(/\{|undefined|\?\.|\.\./); expect(x[0]).toBe(x[0].toUpperCase()); expect(x.length).toBeLessThan(140); } }
        for (const bad of [[0], [0, 999], [-1, 0], ['0', 1], [0, 1, 2], [0, 1, 99, 0, 0], [0.5, 1], 'hello', null, { 0: 0 }]) expect(readLines(bad)).toBeNull(); for (const o of OLD_LETTERS) { expect(readLines(o.m)).toEqual(o.m); expect(SPOTS[o.spot]).toBeDefined(); }
    });
    it('throws away anything odd that arrives', () => {
        expect(readLetters([L(), L(), L({ id: '<b>' }), L({ id: 'bbbb', f: 0 }), L({ id: 'cccc', x: Infinity }), L({ id: 'dddd', m: 'rude' }), L({ id: 'eeee', c: 'constructor', s: '<img>x' })])).toEqual([L(), L({ id: 'eeee', c: 'wanderer', s: 'imgx' })]); expect(readLetters(Array.from({ length: 40 }, (_, i) => L({ id: `aaa${i}0` })))).toHaveLength(MOST_LETTERS); expect(readHearts(['ann~abcd1234', 'ann~abcd1234', 'x', 4, null])).toEqual(['ann~abcd1234']);
        const all = collect('bob', [{ who: 'ann', name: '<i>Ann', list: [L()] }, { who: 'bob', name: 3, list: [L({ id: 'bbbb' })] }], [{ who: 'bob', keys: ['ann~abcd1234', 'bob~bbbb'] }, { who: 'cat', keys: ['ann~abcd1234'] }]); expect(all.map(a => [a.name, a.hearts, a.mine])).toEqual([['iAnn', 2, false], ['3', 0, true]]);
        expect(readVerdicts([{ floor: 3, mins: 4, feel: 'hard', cls: 'mage', diff: 'normal', part: 'guardians', won: false, name: 'x' }, { floor: 3, mins: 4, feel: 'rude words' }, 7])).toEqual([{ floor: 3, mins: 4, feel: 'hard', cls: 'mage', diff: 'normal', part: 'guardians', won: false }]);
    });
    let srv: any, url = ''; beforeAll(async () => { srv = createBoard({ admin: 'a very long secret', perMinute: 60 }); await new Promise<void>(r => srv.listen(0, r)); url = `http://127.0.0.1:${srv.address().port}`; }); afterAll(() => srv.close());
    const post = async (path: string, body: object) => { const r = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, b: await r.json() as any }; };
    it('works on a server of your own, and only the owner reads what people thought', async () => {
        const ann = 'ann-0123456789abcdef', bob = 'bob-0123456789abcdef'; expect((await post('/letters', { key: ann, name: '<b>Ann', list: [L(), L({ id: 'zzzz', m: ['rude', 1] })] })).s).toBe(200); const r = (await post('/letters', { key: bob })).b; expect(r.letters).toEqual([{ who: expect.any(String), name: 'bAnn', list: [L()] }]); expect(JSON.stringify(r)).not.toContain('0123456789abcdef');
        await post('/letters', { key: bob, hearts: [`${r.letters[0].who}~abcd1234`, 'nonsense'] }); const q = (await post('/letters', { key: ann })).b; expect(collect(q.me, q.letters, q.hearts)[0]).toMatchObject({ hearts: 1, mine: true });
        expect((await post('/letters', {})).s).toBe(400); await post('/feedback', { key: ann, runs: [{ floor: 3, mins: 4, feel: 'easy', cls: 'mage', diff: 'normal', part: 'start', won: false }] }); expect((await post('/feedback', { admin: 'guess' })).s).toBe(403); const f = await post('/feedback', { admin: 'a very long secret' }); expect(f.b.runs).toHaveLength(1); expect(JSON.stringify(f.b)).not.toContain('Ann');
    });
});
describe('how hard it gets', () => {
    it('never gets easier on the way down', () => { for (let d = 1; d < 30; d++) { expect(floorHp(d + 1) * tough(d + 1)).toBeGreaterThan(floorHp(d) * tough(d)); expect(floorDmg(d + 1) * bite(d + 1)).toBeGreaterThan(floorDmg(d) * bite(d)); } for (let d = 3; d < 30; d += 3) expect(floorHp(d + 3) * guardianHp(d + 3)).toBeGreaterThan(floorHp(d) * guardianHp(d)); });
});
