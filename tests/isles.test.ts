import { describe, expect, it } from 'vitest';
import { FURNITURE, furnitureById, JOINS, ROOMS, SKINS, VISIT_LINES } from '../src/data/home';
import { biting, COURSES, FISH, JOBS, par, PIECES, RUINS } from '../src/data/isles';
import { ISLETS, STEEDS } from '../src/data/steeds';
import { TIPS } from '../src/data/tips';
import { BUILDINGS, HOUSES } from '../src/data/town';
import { BIOME_DB, ENEMY_DB, WILDS } from '../src/data/world';
import { GUIDE } from '../src/data/guide';
import { DEFAULT_BINDS } from '../src/engine/binds';
import { buildHome, cosy, fits, starter } from '../src/engine/home';
import { TILE } from '../src/engine/iso';
import { buildLesson, STEPS } from '../src/engine/lesson';
import { AIR, FLOOR, Level } from '../src/engine/Level';
import type { House } from '../src/engine/profile';
import { layCourse, medalFor } from '../src/engine/races';
import { seeded } from '../src/engine/rng';
import { buildRuin } from '../src/engine/ruins';
import { buildTown } from '../src/engine/town';
import { LANDS } from '../src/data/ship';

const tile = (e: { x: number; y: number }): [number, number] => [Math.floor(e.x / TILE), Math.floor(e.y / TILE)];
/** Plays a ruin the slow way: every place you can stand, with the floor either way up, until no more lamps come on. */
function solve(l: Level, needs: Record<string, number[]>) {
    const W = l.width, t = l.tiles.map(r => [...r]), lit = new Set<number>(), swaps = new Set(l.swaps!.map(([x, y]) => y * W + x)), ups = l.entities.filter(e => e.type === 'updraft'), lamps = l.entities.filter(e => e.type === 'beacon'), levers = l.entities.filter(e => e.type === 'lever').map(tile), goal = tile(l.entities.find(e => e.type === 'hoard')!);
    const ground = (x: number, y: number, f: number) => { const v = t[y]?.[x]; return swaps.has(y * W + x) && f ? v === AIR : v === FLOOR; };
    for (;;) {
        const seen = new Set<string>(), q: [number, number, number][] = [[...tile({ x: l.spawnX, y: l.spawnY }), 0]], go = (x: number, y: number, f: number) => { const k = `${x},${y},${f}`; if (!seen.has(k) && ground(x, y, f)) { seen.add(k); q.push([x, y, f]); } };
        while (q.length) { const [x, y, f] = q.shift()!; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) go(x + a, y + b, f); for (const u of ups) { const [ux, uy] = tile(u); if (ux === x && uy === y && (!u.asleep || (needs[u.key] || []).every(n => lit.has(n)))) go(...tile({ x: u.toX, y: u.toY }), f); } for (const [a, b] of levers) if (Math.hypot(a - x, b - y) <= 1) go(x, y, 1 - f); }
        const more = lamps.filter(e => !lit.has(e.n) && [0, 1].some(f => seen.has(`${tile(e).join()},${f}`))); if (!more.length) return { lit: lit.size, of: lamps.length, done: [0, 1].some(f => seen.has(`${goal.join()},${f}`)), stuck: [...seen].length };
        more.forEach(e => lit.add(e.n)); for (const [k, v] of Object.entries(needs)) if (v.every(n => lit.has(n))) for (const [x, y] of l.grows![k] || []) t[y][x] = FLOOR;
    }
}
describe('the places on the map', () => {
    it('can all be solved, and not before every lamp is lit', () => {
        for (const r of [...RUINS, ...LANDS]) for (let n = 0; n < 5; n++) {
            const l = seeded(`${r.id}${n}`, () => buildRuin(r, 1 + n * 4)), s = solve(l, r.needs); expect(s, r.id).toMatchObject({ lit: s.of, done: true }); expect(s.of).toBeGreaterThan(2); expect(l.isWall(l.spawnX, l.spawnY)).toBe(false); expect(r.foes.every(f => ENEMY_DB[f])).toBe(true); expect(BIOME_DB[r.land]).toBeDefined();
            for (const k of Object.keys(r.needs)) expect(!!l.grows![k] || l.entities.some(e => e.type === 'updraft' && e.key === k), `${r.id} ${k}`).toBe(true); for (const k of Object.keys(l.grows!)) expect(r.needs[k], `${r.id} ${k} never grows`).toBeDefined();
        }
    });
});
describe('fishing', () => {
    it('has something to catch everywhere, and every fish somewhere', () => {
        const got = new Set<string>(); for (const land of WILDS) for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const weather of ['clear', 'rain', 'storm', 'fog']) for (const town of [true, false]) { const b = biting({ town, land, season, weather, kinds: 10 }); expect(b.length).toBeGreaterThan(3); b.forEach(f => got.add(f.id)); } expect(got.size).toBe(FISH.length); expect(new Set(FISH.map(f => f.id)).size).toBe(17);
    });
    it('puts a jetty over the sky on a good many floors, always in the same place', () => {
        let n = 0; for (let i = 0; i < 90; i++) { const make = () => seeded(`j${i}`, () => new Level(2 + i % 11)), l = make(), j = l.entities.find(e => e.type === 'jetty'); if (!j) continue; n++; expect(l.isAir(j.x + Math.cos(j.a) * 80, j.y + Math.sin(j.a) * 80)).toBe(true); expect(l.isWall(j.x, j.y)).toBe(false); const again = make().entities.find(e => e.type === 'jetty')!; expect([again.x, again.y, again.a]).toEqual([j.x, j.y, j.a]); } expect(n).toBeGreaterThan(12);
    });
    it('always leaves enough map to finish the list', () => { expect(PIECES * RUINS.length).toBe(9); for (const j of JOBS) { if (j.gift) expect(furnitureById(j.gift), j.gift).toBeDefined(); if (j.goal === 'race' || j.goal === 'silver') expect(COURSES.some(c => c.id === j.id)).toBe(true); (j.stops || []).forEach(s => expect(ISLETS.some(i => i.id === s)).toBe(true)); if (j.goal === 'kinds') expect(j.n).toBeLessThanOrEqual(FISH.length); } });
});
describe('the Wind Post', () => {
    it('lays courses you can actually fly, for any size of town', () => {
        for (const n of [0, 5, 16, 30]) { const l = seeded(`t${n}`, () => buildTown(1, Array.from({ length: n }, (_, i) => ({ name: `N${i}`, trade: 'baker', color: '#fff' })), [], { gate: true })), post = l.entities.find(e => e.type === 'windpost')!; expect(post, `post ${n}`).toBeDefined(); expect(l.isWall(post.x, post.y)).toBe(false); expect(l.flood(26, 32)[tile(post)[1] * l.width + tile(post)[0]]).toBeGreaterThanOrEqual(0);
            const a0 = Math.atan2(post.y / TILE - 26.5, post.x / TILE - 26.5); for (const c of COURSES) { const q = layCourse(c, post.R, a0); expect(q.rings).toHaveLength(c.rings); let px = 0, py = 0; q.rings.forEach((r, i) => { expect(r.x).toBeGreaterThan(40); expect(r.y).toBeGreaterThan(40); expect(r.x).toBeLessThan(l.width * TILE - 40); expect(r.y).toBeLessThan(l.width * TILE - 40); expect(l.stops(r.x, r.y), `${c.id} ring ${i} in a roof`).toBe(false); if (i) expect(Math.hypot(r.x - px, r.y - py), `${c.id} ${i}`).toBeLessThan(2.5 * 430 * 0.8); px = r.x; py = r.y; }); const [g, s] = par(q.length); expect(g).toBeLessThan(s); expect(medalFor(g - 1, [g, s])).toBe(3); } }
    });
});
describe('your house', () => {
    const all = (): House => ({ rooms: ROOMS.map(r => r.id), own: {}, put: [], skin: {} });
    it('joins up, whatever you have built', () => {
        for (const rooms of [['hall'], ['hall', 'bed'], ['hall', 'glass'], ['hall', 'show'], ROOMS.map(r => r.id)]) { const l = buildHome({ ...all(), rooms, put: starter() }, 1), f = l.flood(...tile({ x: l.spawnX, y: l.spawnY })); for (const r of ROOMS) { const i = (r.y + 2) * l.width + r.x + 3; if (rooms.includes(r.id)) expect(f[i], r.id).toBeGreaterThanOrEqual(0); else expect(l.tiles[r.y + 2][r.x + 3]).toBe(AIR); } }
    });
    it('never lets furniture shut you in, however full it gets', () => {
        const h = all(), big = FURNITURE.filter(f => !f.flat); let n = 0; seeded('stuff', () => { for (let i = 0; i < 2500; i++) { const r = ROOMS[i % ROOMS.length], f = big[(i * 7) % big.length], x = (i * 13) % r.w, y = (i * 29) % r.h; if (fits(h, f.id, r, x, y, i % 2 > 0)) { h.put.push({ id: f.id, r: r.id, x, y, f: i % 2 > 0 }); n++; } } }); expect(n).toBeGreaterThan(25);
        const l = buildHome(h, 1), f = l.flood(...tile({ x: l.spawnX, y: l.spawnY })); for (const j of JOINS) expect(f[j.y * l.width + j.x], j.room).toBeGreaterThanOrEqual(0); expect(cosy(h)).toBeGreaterThan(10); expect(l.entities.filter(e => e.type === 'furniture')).toHaveLength(h.put.length);
    });
    it('only uses furniture and floors that exist', () => { expect(new Set(FURNITURE.map(f => f.id)).size).toBe(FURNITURE.length); starter().forEach(p => expect(furnitureById(p.id)).toBeDefined()); for (const k of Object.keys(SKINS)) expect(BIOME_DB[k], k).toBeDefined(); for (const r of ROOMS) r.skin.forEach(s => expect(SKINS[s], s).toBeDefined()); for (const [id] of VISIT_LINES) if (id && id !== 'trophy') expect(furnitureById(id), id).toBeDefined(); });
    it('stands in town from the first day, and can be walked to', () => {
        for (const n of [0, 3, 9, 16, 30]) { const l = seeded(`h${n}`, () => buildTown(1, Array.from({ length: n }, (_, i) => ({ name: `N${i}`, trade: 'baker', color: '#fff' })), [])), e = l.entities.find(o => o.type === 'building' && o.id === 'home')!, f = l.flood(26, 32), [x, y] = tile(e); expect(f[y * l.width + x], `${n} people`).toBeGreaterThanOrEqual(0); }
        const home = BUILDINGS.find(b => b.id === 'home')!; for (const b of [...BUILDINGS.filter(o => o !== home), ...HOUSES.map(([x, y]) => ({ x, y, w: 2, h: 2, id: 'house' }))]) expect(home.x < b.x + b.w && b.x < home.x + home.w && home.y < b.y + b.h && b.y < home.y + home.h, b.id).toBe(false);
    });
});
describe('the first lesson', () => {
    it('only lets you on when a bridge has come out, except for the gap', () => {
        const l = buildLesson(), start = tile({ x: l.spawnX, y: l.spawnY }), on = ([x, y]: readonly [number, number]) => l.flood(...start)[y * l.width + x] >= 0, isles = [[7, 7], [17, 7], [17, 17], [29, 17], [29, 28], [40, 28]] as const; expect(on(isles[1])).toBe(false);
        'abcd'.split('').forEach((k, i) => { expect(on(isles[i + 1]), `before ${k}`).toBe(false); for (const [x, y] of l.grows![k]) l.tiles[y][x] = FLOOR; expect(on(isles[i + 1]), `after ${k}`).toBe(true); }); expect(on(isles[5])).toBe(false);
        for (const s of STEPS) { const [x, y] = tile(s.goal()); expect(l.tiles[y][x], s.name).toBe(FLOOR); } expect(STEPS.map(s => s.grow).filter(Boolean)).toEqual(['a', 'b', 'c', 'd']);
        let gap = 0; for (let x = 29; x < 40; x++) if (l.tiles[28][x] === AIR) gap++; expect(gap).toBeGreaterThan(2); expect(gap * TILE).toBeLessThan(1.7 * 430 * 0.85); for (const e of l.entities) expect(l.isAir(e.x, e.y), e.type).toBe(false);
    });
    it('has tips and a guide with no loose ends', () => { expect(new Set(TIPS.map(t => t.id)).size).toBe(TIPS.length); for (const s of GUIDE) for (const [, t] of s.rows) for (const m of t.matchAll(/\{(\w+)\}/g)) expect(DEFAULT_BINDS, m[1]).toHaveProperty(m[1]); expect(STEEDS.whale).toBeDefined(); });
});
