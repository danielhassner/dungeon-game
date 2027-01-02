import type { Affix, AffixStat, Item } from './types';
import { rnd } from '../engine/rng';
import { LEGENDS, setOf, STAT_TEXT } from './powers';
import { SPELL_DB } from './spells';
import { SPELL_SKILL_TREE } from './skills';

export const materials = ['Ancient', 'Imperial', 'Mithril', 'Dragonglass', 'Abyssal', 'Celestial', 'Relic'];
export const armors = {
    helmet: [
        'Greathelm of Intellect', 'Visage of the Damned', 'Diadem of Light', 'Mithril Guard', 'Crown of Thorns',
        'Iron Mask of Fury', 'Shadow Hood', 'Dragon Scale Helm', 'Cowl of the Deep', 'Greathelm of the Titan',
        'Veil of the Void', 'Circlet of Stars', 'Gaze of the Medusa', 'Skull-Crusher Cap', 'Warden\'s Visor',
        'Mystic Turban', 'Frost-Steel Helm', 'Phoenix Crown', 'Serpent\'s Gaze',
        'Celestial Halo', 'Abyssal Horns', 'Nomad\'s Bandana', 'Gladiator\'s Mask', 'Elder\'s Headdress',
        'Runesteel Guard', 'Darkwood Mask', 'Emerald Circlet', 'Obsidian Casque', 'Hunter\'s Cap'
    ],
    chestplate: [
        'Breastplate of Valor', 'Hauberk of the North', 'Celestial Raiment', 'Abyssal Plate', 'Dragonscale Mantle',
        'Aegis of the Sun', 'Shadow Mail', 'Dragon Scale Breastplate', 'Robe of Arcane Power', 'Titan\'s Shell',
        'Void Armor', 'Guard of the Ancient', 'Heart of the Mountain', 'Wraith-Form Garb', 'Phoenix Vest',
        'Serpent\'s Skin', 'Radiant Plate', 'Blood Moon Armor', 'Gale Force Tunic', 'Ebon Carapace',
        'Celestial Garb', 'Abyssal Hide', 'Nomad\'s Leathers', 'Gladiator\'s Chest', 'Elder\'s Robe',
        'Runesteel Plate', 'Darkwood Bark', 'Emerald Vestments', 'Obsidian Plate', 'Hunter\'s Jerkin'
    ],
    leggings: [
        'Greaves of Elvenkind', 'Legplates of the Giant', 'Warden Chausses', 'Void Treads', 'Slayer Skirt',
        'Greaves of Might', 'Shadow Trousers', 'Dragon Scale Leggings', 'Pants of the Archmage', 'Titan\'s Pillars',
        'Void Leggings', 'Lower Guard of the Ancient', 'Wraith-Step Leggings', 'Phoenix Breeches',
        'Serpent\'s Tail', 'Radiant Greaves', 'Blood Moon Kilt', 'Gale Force Leggings', 'Ebon Chausses',
        'Celestial Skirt', 'Abyssal Legplates', 'Nomad\'s Wraps', 'Gladiator\'s Greaves', 'Elder\'s Skirt',
        'Runesteel Leggings', 'Darkwood Leggings'
    ],
    boots: [
        'Boots of Speed', 'Sabatons of the Iron Guard', 'Wind-Step Strider', 'Treading of the Deep', 'Sandals of Grace',
        'Striders of Speed', 'Shadow Treads', 'Dragon Scale Boots', 'Steps of the Archmage', 'Titan\'s Stomp',
        'Void Boots', 'March of the Ancient', 'Mountain Peak Boots', 'Wraith-Walk Boots', 'Phoenix Talons',
        'Serpent\'s Glide', 'Radiant Sabatons', 'Blood Moon Boots', 'Gale Force Sandals', 'Ebon Boots',
        'Celestial Steps', 'Abyssal Treads', 'Nomad\'s Boots', 'Gladiator\'s Sandals', 'Elder\'s Slippers',
        'Runesteel Boots', 'Darkwood Boots', 'Emerald Shoes', 'Obsidian Sabatons', 'Hunter\'s Boots'
    ]
};
export const weapons = [
    'Holy Avenger', 'Sun Blade', 'Staff of Power', 'Vorpal Sword', 'Frostbrand', 'Hammer of Thunderbolts', 'Oathbow', 'Dagger of Venom', 'Soul-Stealer', 'Morningstar of Dawn',
    'Shadowblade', 'Dragon Tooth', 'Stormbringer', 'Void Reaver', 'Aegis Breaker', 'Death Whisper', 'Soul Rend', 'Titan Maul', 'Phoenix Talon', 'Frostbite Axe',
    'Serpent Sting', 'Radiant Dawn', 'Midnight Sorrow', 'Gale Force', 'Earthshaker', 'Blood Moon Spear', 'Arcane Gavel', 'Ebon Dagger', 'Thunder Echo', 'Hellfire Bastard',
    'Lunar Crescent', 'Skyward Spike', 'Demon Bane', 'Reaper Scythe', 'Valkyrie Grace'
];

/** Items whose display name differs from the file name of their artwork. */
const IMAGE_ALIASES: Record<string, string> = { "Nomad's Wraps": "Nomad's Breeches" };
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;
const itemImage = (name: string) => asset(`items/${IMAGE_ALIASES[name] || name}.webp`);

// Every material is a real step up from the last one.
export const MATERIAL_TIERS: Record<string, { rarity: Item['rarity']; weapon: number; armor: number; depth: number }> = {
    Ancient: { rarity: 'iron', weapon: 0, armor: 0, depth: 1 },
    Imperial: { rarity: 'steel', weapon: 10, armor: 3, depth: 1 },
    Mithril: { rarity: 'mithril', weapon: 30, armor: 8, depth: 3 },
    Dragonglass: { rarity: 'dragon', weapon: 45, armor: 11, depth: 5 },
    Abyssal: { rarity: 'dragon', weapon: 58, armor: 14, depth: 7 },
    Relic: { rarity: 'dragon', weapon: 68, armor: 16, depth: 9 },
    Celestial: { rarity: 'dragon', weapon: 80, armor: 18, depth: 11 },
};

export interface WeaponClass {
    kind: 'sword' | 'dagger' | 'spear' | 'hammer' | 'axe' | 'scythe' | 'bow' | 'staff' | 'fist';
    range: number; arc: number; speed: number; mult: number; knock: number;
}
const CLASSES: Record<WeaponClass['kind'], WeaponClass> = {
    fist: { kind: 'fist', range: 75, arc: 0.8, speed: 0.3, mult: 1, knock: 10 },
    dagger: { kind: 'dagger', range: 90, arc: 0.8, speed: 0.22, mult: 0.85, knock: 6 },
    sword: { kind: 'sword', range: 130, arc: 0.9, speed: 0.32, mult: 1, knock: 16 },
    axe: { kind: 'axe', range: 125, arc: 1.1, speed: 0.42, mult: 1.3, knock: 24 },
    scythe: { kind: 'scythe', range: 155, arc: 1.35, speed: 0.48, mult: 1.25, knock: 18 },
    hammer: { kind: 'hammer', range: 115, arc: 0.95, speed: 0.55, mult: 1.7, knock: 60 },
    spear: { kind: 'spear', range: 220, arc: 0.32, speed: 0.4, mult: 1.1, knock: 22 },
    bow: { kind: 'bow', range: 600, arc: 0, speed: 0.45, mult: 1.1, knock: 14 },
    staff: { kind: 'staff', range: 480, arc: 0, speed: 0.4, mult: 0.95, knock: 8 },
};
/** Works out how a weapon handles from its name. */
export function weaponClass(it: Pick<Item, 'name'> | null | undefined): WeaponClass {
    if (!it) return CLASSES.fist;
    const n = it.name.toLowerCase();
    const has = (...w: string[]) => w.some(x => n.includes(x));
    if (has('bow')) return CLASSES.bow;
    if (has('staff')) return CLASSES.staff;
    if (has('spear', 'spike', 'pike', 'halberd')) return CLASSES.spear;
    if (has('dagger', 'knife', 'talon', 'sting', 'whisper')) return CLASSES.dagger;
    if (has('hammer', 'maul', 'gavel', 'morningstar', 'breaker', 'earthshaker', 'echo')) return CLASSES.hammer;
    if (has('scythe', 'soul rend')) return CLASSES.scythe;
    if (has('axe')) return CLASSES.axe;
    return CLASSES.sword;
}

export const ITEM_POOL: Record<string, Item> = {};
export const EQUIP_TYPES = ['helmet', 'chestplate', 'leggings', 'boots', 'weapon'] as const;
export type EquipSlot = typeof EQUIP_TYPES[number];
export const TYPE_ORDER = ['weapon', 'helmet', 'chestplate', 'leggings', 'boots', 'potion', 'spellbook', 'key'];
export const byType = (a: Item, b: Item) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);

const slug = (s: string) => s.toLowerCase().replace(/ /g, '_');
/** Stable pseudo-random roll so an item keeps the same stats every time the game loads. */
function roll(seed: string, n: number) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    h ^= h >>> 15;
    return (h >>> 0) % n;
}

function initDB() {
    materials.forEach(mat => {
        const tier = MATERIAL_TIERS[mat];
        weapons.forEach(w => {
            const id = `${mat.toLowerCase()}_${slug(w)}`;
            const val = 8 + roll(id, 12) + tier.weapon;
            const c = weaponClass({ name: w });
            const icon = ({ bow: '🏹', staff: '🪄', dagger: '🗡️', hammer: '🔨', axe: '🪓', spear: '🔱' } as Record<string, string>)[c.kind] || '⚔️';
            ITEM_POOL[id] = {
                id, name: `${mat} ${w}`, type: 'weapon', value: val, price: val * 12, icon, image: itemImage(w),
                desc: `A legendary ${w} (Range: ${c.range}). Known for its terrible power.`, rarity: tier.rarity
            };
        });
        Object.entries(armors).forEach(([type, names]) => names.forEach(n => {
            const id = `${mat.toLowerCase()}_${type}_${slug(n)}`;
            const val = 3 + roll(id, 4) + tier.armor;
            ITEM_POOL[id] = {
                id, name: `${mat} ${n}`, type: type as Item['type'], value: val, price: val * 35,
                icon: type === 'helmet' ? '🪖' : (type === 'chestplate' ? '🛡️' : (type === 'leggings' ? '👖' : '🥾')),
                image: itemImage(n), desc: `This ${n} is imbued with ${mat} energy, offering superior protection.`, rarity: tier.rarity
            };
        }));
    });
    ITEM_POOL['health_potion'] = { id: 'health_potion', name: 'Potion of Superior Healing', type: 'potion', value: 80, price: 150, icon: '🧪', image: '', desc: 'Restores a significant amount of vitality.', rarity: 'steel' };
    ITEM_POOL['mana_potion'] = { id: 'mana_potion', name: 'Elixir of Mana', type: 'potion', value: 60, price: 120, icon: '⚗️', image: '', desc: 'Restores arcane energy, refreshing your spell cooldowns.', rarity: 'steel' };
    ITEM_POOL['vault_key'] = { id: 'vault_key', name: 'Ornate Vault Key', type: 'key', value: 1, price: 500, icon: '🔑', image: '', desc: 'A heavy brass key that likely opens a nearby vault.', rarity: 'mithril' };
    ITEM_POOL['start_dagger'] = { id: 'start_dagger', name: 'Dull Iron Dagger', type: 'weapon', value: 8, price: 10, icon: '🗡️', image: '', desc: 'A rusty, chipped blade (Range: 90).', rarity: 'iron' };
    Object.values(SPELL_DB).forEach(s => {
        ITEM_POOL[`spellbook_${s.id}`] = { id: `spellbook_${s.id}`, name: `Grimoire: ${s.name}`, type: 'spellbook', value: 0, price: 1200, icon: '📜', image: '', desc: s.desc, rarity: 'mithril' };
    });
}
initDB();

const AFFIXES: { stat: AffixStat; min: number; max: number }[] = [
    { stat: 'crit', min: 4, max: 12 }, { stat: 'lifesteal', min: 2, max: 6 }, { stat: 'hp', min: 15, max: 50 }, { stat: 'speed', min: 4, max: 10 }, { stat: 'spell', min: 8, max: 25 },
    { stat: 'thorns', min: 10, max: 35 }, { stat: 'regen', min: 1, max: 4 }, { stat: 'gold', min: 10, max: 40 }, { stat: 'damage', min: 4, max: 12 }, { stat: 'cdr', min: 4, max: 10 },
];
/** Tempering: raises an item's main stat for gold, up to +10. */
export const MAX_TEMPER = 10;
export const temperGain = (it: Item) => Math.max(1, Math.round((it.value - (it.temper || 0) * 0.5) * 0.07));
export const temperCost = (it: Item) => Math.round((90 + it.price * 0.35) * (1 + (it.temper || 0) * 0.45));
export const reforgeCost = (it: Item, depth: number) => Math.round(120 + it.price * 0.3 + depth * 40);
export function temper(it: Item) { it.value += temperGain(it); it.temper = (it.temper || 0) + 1; }
export function reforge(it: Item, depth: number) { it.affixes = enchantItem({ ...it, affixes: undefined }, depth, 1).affixes; }

const AFFIX_COUNT: Record<Item['rarity'], [number, number]> = { iron: [0, 1], steel: [0, 1], mithril: [1, 2], dragon: [1, 3] };

/** Rolls bonus stats onto a piece of gear. Deeper floors roll higher. */
export function enchantItem(it: Item, depth: number, bonus = 0): Item {
    if (!(EQUIP_TYPES as readonly string[]).includes(it.type)) return it;
    const [lo, hi] = AFFIX_COUNT[it.rarity];
    const count = Math.min(3, lo + Math.floor(rnd() * (hi - lo + 1)) + bonus);
    const pool = [...AFFIXES];
    const affixes: Affix[] = [];
    for (let i = 0; i < count; i++) {
        const a = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
        const v = Math.round(a.min + (a.max - a.min) * rnd() * Math.min(1, 0.4 + depth * 0.08));
        affixes.push({ stat: a.stat, value: v, label: STAT_TEXT[a.stat](v) });
    }
    return affixes.length ? { ...it, affixes, price: Math.floor(it.price * (1 + affixes.length * 0.2)) } : { ...it };
}

/** The first floor a material turns up on, so there is always something better further down. */
const foundAt = (it: Item) => MATERIAL_TIERS[it.name.split(' ')[0]]?.depth || 1;
const isSkillTreeBook = (it: Item) => it.type === 'spellbook' && !!SPELL_SKILL_TREE[it.id.replace('spellbook_', '')];

/** What the loot tables should lean towards right now. Set by the game before it rolls anything. */
export const lootMood = { sets: [] as string[], legend: 0, /** Above 1 on a short night, when there is no time to find good things slowly. */ haste: 1 };

/** Turns a piece of gear into a legendary: one more bonus, and a named power. */
export function makeLegendary(it: Item, depth: number, key?: string): Item {
    const slot = it.type === 'weapon' ? 'weapon' : 'armor', keys = Object.keys(LEGENDS).filter(k => LEGENDS[k].slots.includes(slot)), legend = key || keys[Math.floor(rnd() * keys.length)];
    const e = enchantItem({ ...it, affixes: undefined }, depth, 2);
    return { ...e, legend, name: `${it.name}, ${LEGENDS[legend].title}`, value: Math.round(it.value * 1.12), price: Math.round(e.price * 1.8) };
}
const isGear = (it: Item) => (EQUIP_TYPES as readonly string[]).includes(it.type);
export const gearAt = (depth: number, limit = 1e9) => Object.values(ITEM_POOL).filter(it => isGear(it) && it.id !== 'start_dagger' && it.price <= limit && foundAt(it) <= depth);
/** A guaranteed legendary for guardians, trials and wishes. */
export function legendaryDrop(depth: number): Item {
    const all = gearAt(depth).sort((a, b) => a.price - b.price), top = all.slice(Math.floor(all.length * 0.55));
    return makeLegendary(top[Math.floor(rnd() * top.length)], depth);
}

/** Random loot worth up to `limit` gold. Better items are favoured the deeper you are. */
export function getRandomLoot(depth: number, limit: number, count = 1 + Math.floor(rnd() * 2), sandbox = false, bonusAffix = 0): Item[] {
    if (lootMood.haste > 1) { depth = Math.ceil(depth * lootMood.haste); limit *= lootMood.haste; }
    const items = Object.values(ITEM_POOL).filter(it =>
        it.type !== 'key' && !it.crafted && it.id !== 'start_dagger' && it.price <= limit && (sandbox || (!isSkillTreeBook(it) && foundAt(it) <= depth)));
    // Pieces of a set you have started turn up more often than chance would have it.
    const wanted = lootMood.sets.length ? items.filter(it => isGear(it) && lootMood.sets.includes(setOf(it.name)!)) : [];
    const out: Item[] = [];
    for (let i = 0; i < count && items.length; i++) {
        // Best of two rolls: keeps variety while leaning towards what the floor can afford.
        const from = wanted.length && rnd() < 0.3 ? wanted : items, a = from[Math.floor(rnd() * from.length)], b = from[Math.floor(rnd() * from.length)], it = a.price > b.price ? a : b;
        out.push(isGear(it) && depth > 1 && rnd() < 0.015 + lootMood.legend ? makeLegendary(it, depth) : enchantItem(it, depth, bonusAffix));
    }
    return out;
}

export function getRandomSpellbook(sandbox = false): Item {
    const books = Object.values(ITEM_POOL).filter(it => it.type === 'spellbook' && (sandbox || !isSkillTreeBook(it)));
    return { ...books[Math.floor(rnd() * books.length)] };
}

export const goldPile = (value: number): Item => ({
    id: 'gold_pile', name: `${value} Gold Coins`, type: 'potion', value, price: 0, icon: '🪙', image: asset('items/money_bag.webp'),
    desc: 'A small pile of gold coins.', rarity: 'mithril'
});
