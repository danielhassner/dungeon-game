import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../src/data/classes';
import { COMPANION_TEMPLATES } from '../src/data/companions';
import { affordable, forgePattern, known, PARTS, partOf, RECIPES } from '../src/data/crafting';
import { EVOLVING, evolutionOf, evolutionsOf, masteryNeed } from '../src/data/evolutions';
import { FINALES } from '../src/data/finales';
import { ITEM_POOL } from '../src/data/items';
import { PATH_KINDS, pathRisk, pathsTo } from '../src/data/paths';
import { RIDDLES, RUNES } from '../src/data/puzzles';
import { MELEE_ABILITY_DB } from '../src/data/skills';
import { SPELL_DB } from '../src/data/spells';
import { BUILDINGS, HOUSES } from '../src/data/town';
import { seasonOf, SEASONS, WEATHERS } from '../src/data/weather';
import { BIOME_DB, BOSSES, bossFor, ENEMY_DB, isBossDepth, WILDS } from '../src/data/world';
import type { Entity } from '../src/engine/entity';
import { TILE } from '../src/engine/iso';
import { AIR, BLOCKED, Level } from '../src/engine/Level';
import { bounce, trace } from '../src/engine/puzzles';
import { seeded } from '../src/engine/rng';
import { applyRules, rules } from '../src/engine/rules';
import { buildTown } from '../src/engine/town';
import { pageDb } from '../src/net/board';
import { cleanName, readEntry, scoreOf } from '../src/net/score';
// @ts-expect-error plain JavaScript, no types
import * as server from '../server/leaderboard.mjs';

const tileOf = (l: Level, e: { x: number; y: number }) => Math.floor(e.y / TILE) * l.width + Math.floor(e.x / TILE);

describe('branching paths, weather and seasons', () => {
    it('offers the same ways down for the same seed, with a calm one among them', () => {
        for (let d = 1; d < 40; d++) for (const seed of ['moon', 'sun', '2026-01-01']) {
            const a = pathsTo(seed, d); expect(pathsTo(seed, d)).toEqual(a); expect(a).toHaveLength(d === 1 ? 1 : isBossDepth(d) ? 2 : 3);
            for (const p of a) { expect(PATH_KINDS[p.kind]).toBeDefined(); expect(WEATHERS[p.weather]).toBeDefined(); expect(WILDS).toContain(p.biome); if (isBossDepth(d)) expect(p.biome).toBe(bossFor(d).biome); }
            expect(Math.min(...a.map(pathRisk))).toBeLessThanOrEqual(1); expect(new Set(a.map(p => p.kind)).size).toBe(a.length);
        }
    });
    it('turns the seasons every three floors, and only rolls weather that exists', () => {
        expect([1, 3, 4, 7, 10, 13].map(d => seasonOf(d).id)).toEqual(['spring', 'spring', 'summer', 'autumn', 'winter', 'spring']); for (const s of SEASONS) for (const [w] of s.sky) expect(WEATHERS[w], w).toBeDefined();
    });
    it('multiplies rules together and puts them back', () => {
        applyRules(DIFFICULTIES.normal, [], []); const before = { ...rules }; applyRules(DIFFICULTIES.normal, [], [{ gold: 1.2 }, { gold: 1.5, foeSpeed: 0.9 }, undefined]); expect(rules.gold).toBeCloseTo(before.gold * 1.8); expect(rules.foeSpeed).toBeCloseTo(before.foeSpeed * 0.9); applyRules(DIFFICULTIES.normal, [], []); expect(rules).toEqual(before);
    });
    it('keeps the promise on the signpost', () => {
        const count = (kind: string, f: (l: Level) => number) => { let n = 0; for (let i = 0; i < 12; i++) n += f(new Level(5, { path: { kind, name: '', biome: 'crypt', weather: 'clear' } })); return n / 12; }, of = (t: string) => (l: Level) => l.entities.filter(e => e.type === t).length;
        expect(count('market', of('npc'))).toBeGreaterThanOrEqual(2.5); expect(count('rift', of('rift'))).toBeGreaterThanOrEqual(1.8); expect(count('riddle', l => l.cracks.length)).toBeGreaterThan(1.4); expect(count('riddle', l => new Set(l.entities.filter(e => e.puzzle !== undefined).map(e => e.puzzle)).size)).toBeGreaterThan(1.4); expect(count('treasure', l => +l.hasVault)).toBeGreaterThan(0.85); expect(count('quiet', of('fountain'))).toBeGreaterThanOrEqual(1);
    });
});

describe('puzzles', () => {
    it('bends light the way a mirror does', () => { for (const lean of [0, 1]) for (const d of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) { const b = bounce(lean, d); expect(Math.abs(b[0]) + Math.abs(b[1])).toBe(1); const back = bounce(lean, b); expect(back[0]).toBeCloseTo(d[0]); expect(back[1]).toBeCloseTo(d[1]); } });
    it('only hangs mirrors that can be solved, and never solves them for you', () => {
        let seen = 0, runes = 0;
        for (let i = 0; i < 60; i++) {
            const l = new Level(2 + i % 9, { path: { kind: 'riddle', name: '', biome: 'library', weather: 'clear' } }), groups = new Map<number, Entity[]>(); l.entities.forEach(e => { if (e.puzzle !== undefined) groups.set(e.puzzle, [...(groups.get(e.puzzle) || []), e]); });
            for (const g of groups.values()) {
                const lens = g.find(e => e.type === 'lens'); if (lens) { seen++; expect(trace(l, lens).hit).toBe(false); g.filter(e => e.type === 'mirror').forEach(m => m.lean = m.answer); expect(trace(l, lens).hit).toBe(true); }
                const r = g.filter(e => e.type === 'rune'); if (r.length) { runes++; expect(r.map(e => e.order).sort()).toEqual([0, 1, 2, 3]); const text = g.find(e => e.type === 'mural')!.text; for (const e of r) expect(RUNES[e.rune].clues.some(c => text.includes(c))).toBe(true); }
            }
        }
        expect(seen).toBeGreaterThan(8); expect(runes).toBeGreaterThan(8);
    });
    it('asks riddles with one right answer', () => { for (const r of RIDDLES) { expect(r.q).toBeTruthy(); expect(r.a.length).toBeGreaterThanOrEqual(3); expect(new Set(r.a).size).toBe(r.a.length); } });
});

describe('evolutions', () => {
    it('gives every spell and ability exactly two ways to grow', () => {
        const ids = new Set(EVOLVING.map(([k, id]) => `${k}:${id}`)); for (const id in SPELL_DB) expect(ids.has(`spell:${id}`), id).toBe(true); for (const id in MELEE_ABILITY_DB) if (id !== 'basic_attack') expect(ids.has(`melee:${id}`), id).toBe(true);
        for (const [k, id] of EVOLVING) { const l = evolutionsOf(k, id); expect(l, id).toHaveLength(2); expect(l[0].id).not.toBe(l[1].id); expect(masteryNeed(k, id)).toBeGreaterThan(3); for (const e of l) { expect(e.name && e.icon && e.desc, id).toBeTruthy(); expect(evolutionOf(k, id, e.id)).toBe(e); if (e.also) expect(SPELL_DB[e.also], e.also).toBeDefined(); if (e.as) expect(SPELL_DB[e.as], e.as).toBeDefined(); } }
        expect(evolutionOf('spell', 'fireball', undefined)).toBeNull();
    });
});

describe('crafting', () => {
    it('only asks for parts that monsters really drop', () => {
        for (const m in ENEMY_DB) expect(PARTS[partOf(m)], m).toBeDefined(); expect(partOf('anything', true)).toBe('heart'); for (const p of Object.values(PARTS)) for (const m of p.from) expect(ENEMY_DB[m] || ['Mimic', 'Treasure Imp'].includes(m), m).toBeTruthy();
        for (const r of RECIPES) { for (const k in r.needs) expect(PARTS[k], `${r.id}: ${k}`).toBeDefined(); expect(!!r.gives || !!r.pattern || !!r.special, r.id).toBe(true); if (r.gives) expect(ITEM_POOL[r.gives], r.gives).toBeDefined(); if (r.beast) expect(ENEMY_DB[r.beast] || BOSSES.some(b => b.name === r.beast) || r.beast === 'Mimic', r.beast).toBeTruthy(); }
    });
    it('makes gear that has a picture and grows with the floor', () => { for (const r of RECIPES) if (r.pattern) { const a = forgePattern(r.pattern, 1), b = forgePattern(r.pattern, 12); expect(b.value).toBeGreaterThan(a.value); expect(a.affixes!.length).toBeGreaterThan(0); expect(existsSync(`public/${decodeURIComponent(a.image.replace(/^\.?\//, ''))}`), a.image).toBe(true); } });
    it('hides recipes until you know the monster', () => { const r = RECIPES.find(o => o.id === 'key')!; expect(known(r, {})).toBe(false); expect(known(r, { Skeleton: 12 })).toBe(true); expect(affordable(r, { bone: 3 })).toBe(false); expect(affordable(r, { bone: 3, gear: 2 })).toBe(true); });
    it('never sells or drops what can only be made', () => { for (let i = 0; i < 40; i++) for (const e of new Level(6).entities) for (const it of e.inventory || []) expect(it.crafted, it.name).toBeFalsy(); });
});

describe('companion finales', () => {
    it('has a last battle for everyone, in a real place, against their own guardian', () => { expect(new Set(COMPANION_TEMPLATES.map(t => FINALES[t.role]?.boss)).size).toBe(COMPANION_TEMPLATES.length); for (const f of Object.values(FINALES)) { expect(BOSSES[f.boss]).toBeDefined(); expect(BIOME_DB[f.biome]).toBeDefined(); const a = Level.arena(8, f.biome); a.spawnSecretBoss(f.boss, 1.25); expect(a.entities.find(e => e.boss === f.boss)!.hp).toBeGreaterThan(0); } });
});

describe('Lanternrest', () => {
    const folk = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `F${i}`, trade: 'baker', color: '#c98a5a' }));
    it.each([0, 1, 4, 9, 16, 40])('with %i people, every door can be reached', n => {
        const l = seeded(`t${n}`, () => buildTown(4, folk(n), Object.keys(FINALES))), walk = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE));
        expect(l.entities.filter(e => e.type === 'building').map(e => e.id)).toEqual(BUILDINGS.filter(b => b.at <= n).map(b => b.id)); expect(l.entities.filter(e => e.type === 'house').length).toBe(Math.min(HOUSES.length, Math.ceil(n / 2)));
        for (const e of l.entities) if (e.type !== 'house' && !e.sky) expect(walk[tileOf(l, e)], `${e.type} ${e.id || ''}`).toBeGreaterThanOrEqual(0);
        expect(l.entities.some(e => e.type === 'enemy')).toBe(false); for (let i = 0; i < l.width; i++) for (const [x, y] of [[i, 0], [0, i], [i, l.height - 1], [l.width - 1, i]]) expect(l.tiles[y][x]).toBe(AIR);
        // Nothing is built on top of anything else.
        const used = new Set<string>(); for (const e of l.entities) if (e.type === 'building' || e.type === 'house') for (let y = 0; y < e.h; y++) for (let x = 0; x < e.w; x++) { const k = `${e.tx + x},${e.ty + y}`; expect(used.has(k), `${e.id || 'house'} overlaps at ${k}`).toBe(false); used.add(k); expect(l.tiles[e.ty + y][e.tx + x]).toBe(BLOCKED); }
    });
});

describe('the leaderboard', () => {
    const good = { name: 'Pip', classId: 'mage', date: '2026-05-04', floor: 6, kills: 80, bosses: 2, time: 900 };
    it('scores floors first and does the sums itself', () => { expect(scoreOf(good)).toBeGreaterThan(scoreOf({ ...good, floor: 5, kills: 150 })); expect(readEntry({ ...good, score: 9e9 })!.score).toBe(scoreOf(good)); });
    it('throws away nonsense and cleans names', () => {
        for (const bad of [null, 5, {}, { ...good, floor: 0 }, { ...good, floor: 1e9 }, { ...good, kills: -1 }, { ...good, kills: '80' }, { ...good, time: NaN }, { ...good, date: 'today' }, { ...good, bosses: 99 }, { ...good, floor: 60, time: 5 }]) expect(readEntry(bad)).toBeNull();
        expect(cleanName('  <b>Bo\u202e\n b</b> ')).not.toMatch(/[<>\u202e\n]/); expect(cleanName('')).toBe('A traveler'); expect(cleanName('x'.repeat(90))).toHaveLength(20);
    });
    it('keeps yesterday on the shared page when you play today', async () => {
        const docs: Record<string, any> = {}, snap = (id: string) => ({ id, exists: id in docs, data: () => docs[id] });
        const db = { doc: (p: string) => { const id = p.split('/')[1]; return { get: async () => snap(id), set: async (v: any) => { docs[id] = JSON.parse(JSON.stringify(v)); } }; }, collection: () => ({ where: (_: string, __: string, d: string) => ({ orderBy: () => ({ limit: () => ({ get: async () => ({ docs: Object.keys(docs).filter(k => docs[k].date >= d).map(snap) }) }) }) }) }) };
        const pip = pageDb(db, { id: async () => 'pip' }), bo = pageDb(db, { id: async () => 'bo' }), run = (o: object) => readEntry({ ...good, ...o })!;
        await Promise.all([pip.send(run({})), pip.send(run({ floor: 3 })), bo.send(run({ name: 'Bo', floor: 4 }))]); await pip.send(run({ date: '2026-05-05', floor: 2 }));
        expect((await pip.top('2026-05-04')).list.map((e: any) => [e.name, e.floor]).sort()).toEqual([['Bo', 4], ['Pip', 6]]); expect((await bo.top('2026-05-05')).list.map(e => e.floor)).toEqual([2]);
        for (const d of ['06', '07', '08']) await pip.send(run({ date: `2026-05-${d}` })); expect(Object.keys(docs.pip.days)).toEqual(['2026-05-06', '2026-05-07', '2026-05-08']);
        docs.eve = { date: '2026-05-08', days: { x: { ...good, date: '2026-05-08', floor: 1e9 } } }; expect((await pip.top('2026-05-08')).list).toHaveLength(1);
    });
    it('uses the same rules on the server', () => { for (const e of [good, { ...good, floor: 0 }, { ...good, kills: 5000 }, { ...good, name: '<i>' }, { ...good, bosses: 99 }]) expect(server.readEntry(e)).toEqual(readEntry(e)); });
    describe('over the network', () => {
        const now = Date.parse('2026-05-04T10:00:00Z'), app = server.createBoard({ now: () => now, perMinute: 8 }); let url = ''; const post = (b: unknown) => fetch(url, { method: 'POST', body: typeof b === 'string' ? b : JSON.stringify(b) }), key = 'a-long-enough-player-key';
        beforeAll(() => new Promise<void>(ok => app.listen(0, '127.0.0.1', () => { url = `http://127.0.0.1:${(app.address() as AddressInfo).port}/scores`; ok(); }))); afterAll(() => { app.close(); });
        it('keeps the best run of each player, and only today', async () => {
            expect((await post({ ...good, key })).status).toBe(200); expect((await post({ ...good, floor: 3, key })).status).toBe(200); expect((await post({ ...good, name: 'Quill', floor: 7, key: 'another-player-key-here' })).status).toBe(200);
            const { entries } = await (await fetch(`${url}?date=2026-05-04`)).json(); expect(entries.map((e: any) => [e.name, e.floor])).toEqual([['Quill', 7], ['Pip', 6]]); expect(JSON.stringify(entries)).not.toContain(key);
            expect((await post({ ...good, date: '2026-01-01', key })).status).toBe(400); expect((await post({ ...good, key: 'short' })).status).toBe(400); expect((await post('{nope')).status).toBe(400);
            for (let i = 0; i < 4; i++) await post('{'); expect((await post({ ...good, key })).status).toBe(429); expect((await (await fetch(`${url}?date=__proto__`)).json()).entries).toEqual([]);
        });
    });
});
