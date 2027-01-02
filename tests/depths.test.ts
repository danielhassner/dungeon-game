import { describe, expect, it } from 'vitest';
import { DEEDS, HUNTERS, inPattern, LANDMARKS, landmarkFor, PLANS, STAGES, TRAPS } from '../src/data/depths';
import { BIOME_DB, ENEMY_DB, MONSTER_NOTES, WILDS } from '../src/data/world';
import { TILE } from '../src/engine/iso';
import { AIR, DOOR, FLOOR, Level } from '../src/engine/Level';
import { bridge } from '../src/engine/plans';
import { seeded } from '../src/engine/rng';

const floors = Array.from({ length: 240 }, (_, n) => seeded(`deep${n}`, () => new Level(2 + n % 13))), at = (l: Level, e: { x: number; y: number }) => Math.floor(e.y / TILE) * l.width + Math.floor(e.x / TILE), walk = (l: Level) => l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE));
describe('the shape of the dungeon', () => {
    it('uses every plan, and leaves no room cut off', () => {
        const seen = new Set<string>(); for (const l of floors) { seen.add(l.plan); const f = walk(l); for (const r of l.rooms) { let ok = false; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (f[y * l.width + x] >= 0) ok = true; expect(ok, `${l.plan}: a room nobody can reach`).toBe(true); } } expect([...seen].sort()).toEqual(Object.keys(PLANS).sort());
    });
    it('keeps the edge of the map shut', () => { for (const l of floors) for (let i = 0; i < l.width; i++) for (const [x, y] of [[i, 0], [0, i], [i, l.width - 1], [l.width - 1, i]]) expect(l.tiles[y][x]).toBe(1); });
    it('builds planks over the split', () => { const split = floors.filter(l => l.plan === 'chasm'); expect(split.length).toBeGreaterThan(10); let n = 0; for (const l of split) for (let y = 2; y < l.width - 2; y++) for (let x = 2; x < l.width - 2; x++) if (bridge(l, x, y)) { n++; expect(l.tiles[y][x]).toBe(FLOOR); } expect(n).toBeGreaterThan(split.length); expect(split.every(l => l.tiles.some(r => r.includes(AIR)))).toBe(true); });
});
describe('what is in it', () => {
    it('leaves no monster where nobody can get at it', () => { for (const l of floors) { const f = walk(l), shut = l.tiles.some(r => r.includes(DOOR)); for (const e of l.entities) if (e.type === 'enemy' && !e.hidden && !e.sky && !shut) expect(f[at(l, e)], `${e.enemyType} on a ${l.plan}, floor ${l.depth}`).toBeGreaterThanOrEqual(0); } });
    it('has a great place for every land, with a picture and something to do', () => { for (const b of WILDS) expect(landmarkFor(b), b).toBeTruthy(); for (const m of LANDMARKS) { expect(BIOME_DB[m.biome]).toBeDefined(); expect(m.acts.length).toBeGreaterThan(0); } });
    it('lets you walk up to it', () => { let n = 0; for (const l of floors) { const f = walk(l), e = l.entities.find(o => o.use === 'landmark'); if (!e) continue; n++; for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) expect(f[at(l, e) + x + y * l.width]).toBeGreaterThanOrEqual(0); } expect(n).toBeGreaterThan(160); });
    it('only asks for errands that can be done', () => {
        const seen = new Set<string>(); for (const l of floors) { const q = l.deed; if (!q) continue; seen.add(q.kind); const f = walk(l), parts = l.entities.filter(e => e.deed); expect(parts.length, q.kind).toBe(q.need); expect(q.need, q.kind).toBeGreaterThan(0); for (const e of parts) expect(f[at(l, e)], `${q.kind} out of reach`).toBeGreaterThanOrEqual(0); } expect([...seen].sort()).toEqual(Object.keys(DEEDS).sort());
    });
    it('never puts a trap where you arrive, or a saw inside a wall', () => {
        const seen = new Set<string>(); for (const l of floors) for (const e of l.entities) if (e.type === 'trap') { seen.add(e.kind); expect(Math.hypot(e.x - l.spawnX, e.y - l.spawnY), e.kind).toBeGreaterThan(TILE * 2.5); if (['saw', 'jet'].includes(e.kind)) for (let i = 0; i < e.len; i++) expect(l.isWall(e.x + e.dx * i * TILE, e.y + e.dy * i * TILE), e.kind).toBe(false); if (['darts', 'boulder'].includes(e.kind)) { const u = (e.x - e.fx) * e.dx + (e.y - e.fy) * e.dy; expect(u > 0 && u < e.len * TILE, `${e.kind} misses its own plate`).toBe(true); } } expect([...seen].sort()).toEqual(Object.keys(TRAPS).sort());
    });
    it('describes every monster, and gives helpers a floor to start on', () => { for (const k of Object.keys(ENEMY_DB)) expect(MONSTER_NOTES[k], k).toBeTruthy(); for (const h of HUNTERS) expect(ENEMY_DB[h.base], h.id).toBeDefined(); });
    it('always leaves a guardian’s floor somewhere to stand', () => { for (const s of Object.values(STAGES)) for (const p of s.patterns) { let safe = 0, all = 0; for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (Math.hypot(x, y) < 6.5) { all++; if (!inPattern(p, x, y)) safe++; } expect(safe / all, p).toBeGreaterThan(0.25); expect(safe / all, p).toBeLessThan(0.8); } });
    it('survives a save', () => { for (const l of floors.slice(0, 30)) { const b = Level.deserialize(JSON.parse(JSON.stringify(l.serialize()))); expect([b.plan, b.deed, b.tame]).toEqual([l.plan, l.deed, l.tame]); const count = (q: Level) => q.entities.filter(e => e.type === 'trap').map(e => [e.kind, e.x, e.y, e.len, e.dx]); expect(count(b)).toEqual(count(l)); } });
});
