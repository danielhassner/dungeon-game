import { describe, expect, it } from 'vitest';
import { PIECES, PLOTS } from '../src/data/camps';
import { AXES, CASES, fits, makeMystery, TRAITS, VISITORS, WHERE } from '../src/data/cases';
import { ENEMY_DB } from '../src/data/world';
import { HELPERS, siegeMedal, WAVES } from '../src/data/siege';
import { FOLK_TRADES } from '../src/data/town';
import { PARTS } from '../src/data/crafting';
import { GIANTS } from '../src/data/giants';
import { AIR, FLOOR } from '../src/engine/Level';
import { buildCamp } from '../src/engine/camp';
import { buildSketch, clean, MAX_STAMPS, N, PAINTS, starter, trouble } from '../src/engine/sketch';
import type { Sketch } from '../src/engine/profile';

describe('the night watch', () => {
    const many = Array.from({ length: 1500 }, (_, i) => makeMystery(i, i % 2 ? CASES.slice(0, i % 7).map(c => c.id) : []));
    it('always has exactly one answer', () => { for (const m of many) { const all = fits(m, { hat: true, coat: true, carry: true, step: true }); expect(all).toContain(m.guilty); if (m.blur.length === 1) expect(all).toEqual([m.guilty]); else expect(all.length).toBe(2); } });
    it('lets the stories settle it when a witness is not sure', () => { for (const m of many.filter(q => q.blur.length > 1)) { const other = fits(m, { hat: true, coat: true, carry: true, step: true }).find(i => i !== m.guilty)!, o = m.who[other]; expect(o.withWho).toBeGreaterThanOrEqual(0); expect(m.who[o.withWho].withWho).toBe(other); expect(m.who[o.withWho].place).toBe(o.place); } });
    it('has one fib, and it belongs to the right person', () => { for (const m of many) { const fib = m.who.map((v, i) => [v, i] as const).filter(([v, i]) => v.withWho >= 0 && m.who[v.withWho].withWho !== i).map(q => q[1]); expect(fib).toEqual([m.guilty]); } });
    it('needs every kind of clue that it gives you', () => { for (const m of many) expect(AXES.filter(a => fits(m, Object.fromEntries(AXES.filter(b => b !== a).map(b => [b, true]))).length > 1).length).toBeGreaterThanOrEqual(3); });
    it('shares the blame around, and has not run out of trouble', () => { expect(new Set(many.map(m => m.guilty)).size).toBe(6); expect(new Set(many.map(m => m.case.id)).size).toBe(CASES.length); expect(new Set(many.map(m => m.who[m.guilty].id)).size).toBe(VISITORS.length); for (const m of many) expect(new Set(m.who.map(v => v.id)).size).toBe(6); for (const a of AXES) expect(TRAITS[a].length).toBe(3); expect(WHERE.length).toBeGreaterThanOrEqual(4); expect(makeMystery(7)).toEqual(makeMystery(7)); });
    it('does not repeat itself while there is something new', () => { expect(makeMystery(5, CASES.slice(1).map(c => c.id)).case.id).toBe(CASES[0].id); });
});
describe('your own pictures', () => {
    const wild = (n: number): Sketch => { const r = (i: number) => Math.abs(Math.sin(n * 91.7 + i * 12.9898) * 43758.5453) % 1; return { id: 'x', name: 'x', style: 'ink', best: 0, px: Array.from({ length: N * N }, (_, i) => PAINTS[Math.floor(r(i) * PAINTS.length)].k).join(''), stamps: [['star', Math.floor(r(1) * N), Math.floor(r(2) * N)], ['star', Math.floor(r(3) * N), Math.floor(r(4) * N)], ['grump', 3, 3], ['house', 9, 9], ['you', Math.floor(r(5) * N), Math.floor(r(6) * N)]] }; };
    it('starts with something worth walking into', () => { const s = starter(); expect(s.px.length).toBe(N * N); expect(trouble(s)).toBe(''); expect(trouble({ ...s, stamps: [] })).not.toBe(''); expect(trouble({ ...s, px: '.'.repeat(N * N) })).not.toBe(''); });
    it('never hides a star where nobody could reach it', () => { for (const s of [starter(), ...Array.from({ length: 60 }, (_, i) => wild(i))]) { const l = buildSketch(s, 1), can = l.flood(Math.floor(l.spawnX / 64), Math.floor(l.spawnY / 64)), stars = l.entities.filter(e => e.look === 'sk-star'); expect(stars.length).toBe(s.stamps.filter(q => q[0] === 'star').length); for (const e of stars) { const x = Math.floor(e.x / 64), y = Math.floor(e.y / 64); expect(l.tiles[y][x]).toBe(FLOOR); expect(can[y * l.width + x]).toBeGreaterThanOrEqual(0); } } });
    it('survives one square of ground', () => { const s = { ...starter(), px: '.'.repeat(500) + 'g' + '.'.repeat(N * N - 501) }, l = buildSketch(s, 1); expect(l.tiles.flat().filter(t => t !== AIR).length).toBe(1); });
    it('tidies up whatever it is given', () => { const c = clean({ ...starter(), name: ' <b>Hi</b>'.repeat(9), style: 'nope', px: 'zzz', stamps: [...Array(90)].map(() => ['tree', 1, 1] as [string, number, number]).concat([['bad', 1, 1], ['star', 99, 1]]) }); expect(c.name).not.toMatch(/[<>]/); expect(c.name.length).toBeLessThanOrEqual(28); expect(c.style).toBe('crayon'); expect(c.px).toBe('.'.repeat(N * N)); expect(c.stamps.length).toBe(MAX_STAMPS); });
});
describe('the long night, and after', () => {
    it('has work for people who really live there', () => { for (const h of HELPERS) expect(FOLK_TRADES).toContain(h.trade); expect(new Set(HELPERS.map(h => h.trade)).size).toBe(HELPERS.length); });
    it('has monsters for it', () => { for (const k of ['Hushling', 'Snuffer', 'Tall Quiet', 'The Hush']) expect(ENEMY_DB[k]).toBeTruthy(); expect(WAVES[WAVES.length - 1].all).toBe(true); });
    it('gives medals for lamps', () => expect([siegeMedal(false, 8), siegeMedal(true, 1), siegeMedal(true, 4), siegeMedal(true, 8)]).toEqual([0, 1, 2, 3]));
    it('has room on every giant for a camp', () => { for (const k of GIANTS) { const l = buildCamp(k, 3, { 0: 'fire' }), can = l.flood(Math.floor(l.spawnX / 64), Math.floor(l.spawnY / 64)); expect(l.entities.filter(e => e.look === 'plot').length).toBe(PLOTS.length); for (const e of l.entities.filter(q => ['plot', 'reins', 'ladder'].includes(q.look))) { const x = Math.floor(e.x / 64), y = Math.floor(e.y / 64); let near = false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (can[(y + b) * l.width + x + a] >= 0) near = true; expect(near, `${k.id} ${e.look}`).toBe(true); } } });
    it('asks for parts that exist', () => { for (const p of PIECES) if (p.part) expect(Object.keys(PARTS).concat((PARTS as any).map?.((q: any) => q.id) || [])).toContain(p.part[0]); });
});
