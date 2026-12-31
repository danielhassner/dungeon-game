import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMPANION_TEMPLATES, ROLE_COMBAT, STARTER_GEAR } from '../src/data/companions';
import { EQUIP_TYPES, getRandomLoot, ITEM_POOL, MATERIAL_TIERS, reforge, temper, temperCost } from '../src/data/items';
import { QUEST_POOL } from '../src/data/quests';
import { MELEE_ABILITY_DB, MELEE_SKILL_TREE, SPELL_SKILL_TREE } from '../src/data/skills';
import { SPELL_DB } from '../src/data/spells';
import { BIOME_DB, BOSSES, ENEMY_DB, floorDmg, floorHp } from '../src/data/world';
import { DEFAULT_BINDS } from '../src/engine/binds';

describe('game data', () => {
    it('has a real ability behind every skill node', () => {
        for (const n of Object.values(SPELL_SKILL_TREE)) { expect(SPELL_DB[n.id], n.id).toBeDefined(); n.requires.forEach(r => expect(SPELL_SKILL_TREE[r], r).toBeDefined()); }
        for (const n of Object.values(MELEE_SKILL_TREE)) { expect(MELEE_ABILITY_DB[n.id], n.id).toBeDefined(); n.requires.forEach(r => expect(MELEE_SKILL_TREE[r], r).toBeDefined()); }
    });
    it('only points at item artwork that exists', () => {
        const missing = Object.values(ITEM_POOL).filter(i => i.image && !existsSync(`public${i.image.replace(/^\.?\//, '/')}`)).map(i => i.image);
        expect([...new Set(missing)]).toEqual([]);
    });
    it('fills every biome with known monsters', () => { for (const b of Object.values(BIOME_DB)) for (const e of b.enemyPool) expect(ENEMY_DB[e], e).toBeDefined(); for (const b of BOSSES) expect(b.name).toBeTruthy(); });
    it('has gear and fighting style for every companion', () => { for (const t of COMPANION_TEMPLATES) { expect(STARTER_GEAR[t.role], t.role).toBeDefined(); expect(ROLE_COMBAT[t.role], t.role).toBeDefined(); } });
    it('only asks for monsters that exist', () => { const ids = new Set(Object.entries(ENEMY_DB).map(([k, v]) => (v.quest || k).toLowerCase())); for (const q of QUEST_POOL) if (q.type === 'kill') expect(ids.has(q.targetId!), q.targetId).toBe(true); });
    it('binds every key once', () => { const v = Object.values(DEFAULT_BINDS); expect(new Set(v).size).toBe(v.length); });
    it('gets harder with depth', () => { for (let d = 1; d < 40; d++) { expect(floorHp(d + 1)).toBeGreaterThan(floorHp(d)); expect(floorDmg(d + 1)).toBeGreaterThan(floorDmg(d)); } });
});

describe('loot', () => {
    it('respects the price limit and the depth of each material', () => {
        for (let i = 0; i < 400; i++) for (const it of getRandomLoot(1, 700, 3)) {
            expect(it.price).toBeLessThanOrEqual(700 * 1.7); const m = MATERIAL_TIERS[it.name.split(' ')[0]]; if (m) expect(m.depth).toBe(1);
        }
    });
    it('never changes the shared item when it enchants or tempers a copy', () => {
        const before = JSON.stringify(ITEM_POOL);
        for (let i = 0; i < 200; i++) for (const it of getRandomLoot(9, 9000, 2, false, 1)) if ((EQUIP_TYPES as readonly string[]).includes(it.type)) { const v = it.value, c = temperCost(it); temper(it); expect(it.value).toBeGreaterThan(v); expect(temperCost(it)).toBeGreaterThan(c); reforge(it, 9); expect(it.affixes!.length).toBeGreaterThan(0); }
        expect(JSON.stringify(ITEM_POOL)).toBe(before);
    });
});
