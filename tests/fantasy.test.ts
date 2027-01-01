import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { CLASSES, DIFFICULTIES, FAMILIARS, PERKS, TWISTS } from '../src/data/classes';
import { COMPANION_TEMPLATES } from '../src/data/companions';
import { EQUIP_TYPES, ITEM_POOL, legendaryDrop, makeLegendary } from '../src/data/items';
import { BOONS, LEGENDS, PATRONS, POWERS, setNeed, setOf, SETS } from '../src/data/powers';
import { MELEE_ABILITY_DB } from '../src/data/skills';
import { SPELL_DB } from '../src/data/spells';
import { STORIES } from '../src/data/stories';
import { BIOME_DB, bossIndex, BOSSES, HAZARD, SECRET_BOSS } from '../src/data/world';
import { TILE } from '../src/engine/iso';
import { Level } from '../src/engine/Level';
import { Player } from '../src/engine/Player';
import { buyClass, buyPerk, dailyFor, perkCost, profile } from '../src/engine/profile';
import { seeded } from '../src/engine/rng';
import { applyRules, rules } from '../src/engine/rules';

describe('classes, powers and stories', () => {
    it('gives every class real spells, skills and powers', () => {
        for (const c of Object.values(CLASSES)) { c.spells.forEach(s => expect(SPELL_DB[s], s).toBeDefined()); if (c.skill) expect(MELEE_ABILITY_DB[c.skill], c.skill).toBeDefined(); expect(POWERS[c.power], c.power).toBeDefined(); const p = Player.hero(0, 0, '#fff', 'T', c.id); expect(p.maxHp).toBe(c.hp); expect(p.has(c.power)).toBe(true); }
    });
    it('can complete every set from items that exist', () => {
        for (const k of Object.keys(SETS)) { const slots = new Set(Object.values(ITEM_POOL).filter(i => (EQUIP_TYPES as readonly string[]).includes(i.type) && setOf(i.name) === k).map(i => i.type)); expect(slots.size, k).toBeGreaterThanOrEqual(setNeed(k)); expect(POWERS[SETS[k].full], k).toBeDefined(); }
    });
    it('turns a full set into its power, and takes it back', () => {
        const p = Player.hero(0, 0, '#fff', 'T'); for (const t of EQUIP_TYPES) { const it = Object.values(ITEM_POOL).find(i => i.type === t && setOf(i.name) === 'phoenix'); if (it) p.equipment[t] = { ...it }; }
        p.recalc(); expect(p.has(SETS.phoenix.full)).toBe(true); for (const t of EQUIP_TYPES) p.equipment[t] = null; p.recalc(); expect(p.has(SETS.phoenix.full)).toBe(false);
    });
    it('names a power for every boon and legend', () => {
        for (const b of BOONS) { expect(PATRONS[b.patron], b.id).toBeDefined(); expect(!!b.power || !!b.stats, b.id).toBe(true); if (b.power) expect(POWERS[b.power], b.power).toBeDefined(); }
        for (const l of Object.values(LEGENDS)) expect(POWERS[l.power], l.title).toBeDefined(); expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length);
        for (let d = 1; d < 15; d++) expect(LEGENDS[legendaryDrop(d).legend!]).toBeDefined();
        const it = Object.values(ITEM_POOL).find(i => i.type === 'weapon')!, copy = JSON.stringify(it); makeLegendary(it, 5); expect(JSON.stringify(it)).toBe(copy);
    });
    it('has a three-chapter story for every companion', () => { for (const t of COMPANION_TEMPLATES) { const s = STORIES[t.role]; expect(s, t.role).toBeDefined(); expect(s.chapters).toHaveLength(3); for (const c of s.chapters) if (c.goal === 'relic') expect(c.relic).toBeTruthy(); expect(POWERS[s.power]).toBeDefined(); } });
});

describe('seeds and floors', () => {
    const plan = (l: Level) => JSON.stringify([l.tiles, l.biomeMap, [...l.hazard], l.entities.map(e => [e.type, e.enemyType, e.x, e.y, e.hp, e.inventory?.map(i => i.name)])]);
    it('builds the same floor from the same seed', () => { for (const d of [1, 3, 7]) { const a = seeded(`moon:${d}`, () => new Level(d)), b = seeded(`moon:${d}`, () => new Level(d)), c = seeded(`sun:${d}`, () => new Level(d)); expect(plan(a)).toBe(plan(b)); expect(plan(a)).not.toBe(plan(c)); } });
    it('never makes you walk through a hazard', () => {
        const seen = new Set<number>();
        for (let n = 0; n < 150; n++) {
            const l = new Level(1 + n % 14), f = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE), undefined, false, true); l.hazard.forEach(h => seen.add(h));
            for (const e of l.entities) if (!e.hidden && !e.sky && ['stairs-down', 'npc', 'shrine', 'fountain', 'well', 'rift', 'rune', 'mural', 'mirror', 'lens', 'crystal', 'face', 'folk'].includes(e.type)) expect(f[Math.floor(e.y / TILE) * l.width + Math.floor(e.x / TILE)], e.type).toBeGreaterThanOrEqual(0);
            l.hazard.forEach((h, i) => { if (h) expect(l.tiles[Math.floor(i / l.width)][i % l.width]).toBe(0); });
        }
        for (const h of Object.values(HAZARD)) expect(seen.has(h), `hazard ${h}`).toBe(true);
    });
    it('keeps hazards through a save, and loads saves from before they existed', () => {
        let l = new Level(5); while (!l.hazard.some(Boolean)) l = new Level(5); const s = JSON.parse(JSON.stringify(l.serialize())); expect([...Level.deserialize(s).hazard]).toEqual([...l.hazard]);
        delete s.hazard; delete s.omen; const old = Level.deserialize(s); expect(old.hazard.some(Boolean)).toBe(false); expect(old.entities.length).toBe(l.entities.length);
    });
    it('makes a closed arena in every biome, with room for the secret guardian', () => {
        for (const b of Object.keys(BIOME_DB)) { const a = Level.arena(6, b); expect(a.isWall(a.spawnX, a.spawnY)).toBe(false); for (let i = 0; i < a.width; i++) { expect(a.solid(i, 0) && a.solid(0, i) && a.solid(i, a.height - 1) && a.solid(a.width - 1, i)).toBe(true); } a.spawnSecretBoss(); const e = a.entities.find(o => o.boss !== undefined)!; expect(e.boss).toBe(SECRET_BOSS); expect(a.isWall(e.x, e.y)).toBe(false); }
        for (let d = 3; d < 60; d += 3) { expect(BOSSES[bossIndex(d)]).toBeDefined(); expect(bossIndex(d)).not.toBe(SECRET_BOSS); }
    });
});

describe('the daily dungeon and what you keep', () => {
    it('is the same all day and different tomorrow', () => {
        const a = dailyFor(new Date(2026, 4, 9, 1)), b = dailyFor(new Date(2026, 4, 9, 23)); expect(a).toEqual(b); expect(a.twists).toHaveLength(2); a.twists.forEach(t => expect(TWISTS[t]).toBeDefined()); expect(CLASSES[a.classId]).toBeDefined();
        expect(new Set(Array.from({ length: 40 }, (_, i) => { const d = dailyFor(new Date(2026, 4, 1 + i)); return d.classId + d.twists.join(); })).size).toBeGreaterThan(15);
    });
    it('takes embers exactly once, and never more than you have', () => {
        profile.embers = 0; const p = Object.keys(PERKS)[0]; expect(buyPerk(p)).toBe(false); profile.embers = 1000; const c = perkCost(p); expect(buyPerk(p)).toBe(true); expect(profile.embers).toBe(1000 - c); expect(perkCost(p)).toBeGreaterThan(c);
        const locked = Object.values(CLASSES).find(k => k.cost)!; const before = profile.embers; expect(buyClass(locked.id)).toBe(true); expect(buyClass(locked.id)).toBe(false); expect(profile.embers).toBe(before - locked.cost); expect(Object.keys(FAMILIARS).length).toBeGreaterThan(3);
    });
    it('scales monsters with the difficulty', () => { applyRules(DIFFICULTIES.story, []); const easy = rules.hp * rules.dmg; applyRules(DIFFICULTIES.nightmare, ['giants']); expect(rules.hp * rules.dmg).toBeGreaterThan(easy * 2); applyRules(DIFFICULTIES.normal, []); expect(rules.hp).toBe(DIFFICULTIES.normal.hp); });
});
