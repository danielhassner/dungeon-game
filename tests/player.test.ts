import { describe, expect, it } from 'vitest';
import { ITEM_POOL } from '../src/data/items';
import { COMPANION_TEMPLATES } from '../src/data/companions';
import { Player, xpAt } from '../src/engine/Player';
import { starterGear } from '../src/engine/Level';

describe('player', () => {
    it('blocks more with more armor, up to a cap', () => {
        const p = Player.hero(0, 0, '#fff', 'Test'); expect(p.mitigation).toBe(0);
        p.equipment.chestplate = { ...ITEM_POOL['celestial_chestplate_abyssal_plate'] }; const one = p.mitigation; expect(one).toBeGreaterThan(0);
        p.armorBuffs.push({ amount: 9999, time: 1 }); expect(p.mitigation).toBe(0.75);
    });
    it('adds bonus stats from gear only while it is worn', () => {
        const p = Player.hero(0, 0, '#fff', 'Test'); p.equipment.helmet = { ...ITEM_POOL['ancient_helmet_shadow_hood'], affixes: [{ stat: 'hp', value: 40, label: '' }] };
        p.recalc(); p.hp = p.maxHp; expect(p.maxHp).toBe(140); p.unequip('helmet'); expect(p.maxHp).toBe(100); expect(p.hp).toBe(100);
    });
    it('needs more experience for every level', () => { for (let l = 1; l < 60; l++) expect(xpAt(l + 2) - xpAt(l + 1)).toBeGreaterThan(xpAt(l + 1) - xpAt(l)); });
    it('gives every companion real damage when you take control', () => { for (const t of COMPANION_TEMPLATES) { const c = Player.companion({ x: 0, y: 0, name: 'A', ...t, maxHp: t.hp, ...starterGear(t.role) }, 4); expect(c.weaponDamage).toBeGreaterThan(5); expect(c.hp).toBe(c.maxHp); expect(c.inventory).toHaveLength(20); } });
    it('comes back from a save exactly as it was', () => {
        const p = Player.hero(3, 4, 'rainbow', 'Test'); p.learnSpell('frostbolt'); p.xp = 5000; p.hp = 33; const q = Player.deserialize(JSON.parse(JSON.stringify(p.serialize())));
        expect(q.serialize()).toEqual(p.serialize());
    });
});
