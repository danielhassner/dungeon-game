import type { Affix, AffixStat, Item } from './types';
import { STAT_TEXT } from './powers';
import { asset, ITEM_POOL, MATERIAL_TIERS } from './items';

/** What monsters are made of. */
export interface Part { id: string; name: string; icon: string; color: string; from: string[]; }
const P = (id: string, icon: string, name: string, color: string, ...from: string[]): Part => ({ id, icon, name, color, from });
export const PARTS: Record<string, Part> = {
    bone: P('bone', '🦴', 'Whispering Bone', '#e8e2d0', 'Skeleton', 'Zombie', 'Ghoul', 'Bulwark'),
    ember: P('ember', '🔥', 'Living Ember', '#ff8a3a', 'Fire Elemental', 'Magma Ogre', 'Candlewick'),
    frost: P('frost', '🧊', 'Unmelting Ice', '#a5e4ff', 'Frost Golem', 'Ice Wraith'),
    ichor: P('ichor', '🧫', 'Cave Ichor', '#7be08a', 'Slime', 'Plague Rat', 'Hydromancer', 'Bog Mortar', 'Brood Nest'),
    silk: P('silk', '🕸️', 'Dreaming Silk', '#f0d8ff', 'Giant Spider', 'Dream Moth'),
    cloth: P('cloth', '👻', 'Wraithcloth', '#9fdcff', 'Wraith', 'Banshee', 'Phantasm', 'Hushling', 'Snuffer'),
    voidglass: P('voidglass', '🔮', 'Voidglass', '#a56aff', 'Void Reaver', 'Cultist', 'Shadow Guard', 'Lantern Eater', 'Tall Quiet', 'The Hush'),
    gear: P('gear', '⚙️', 'Stubborn Gear', '#e0a05a', 'Clockwork Soldier', 'Scrap Drone', 'Chain Fiend'),
    gilt: P('gilt', '🟡', 'Breathing Gold', '#ffd75a', 'Gold Golem', 'Mimic', 'Treasure Imp'),
    ink: P('ink', '🖋️', 'Unspoken Ink', '#8f98ff', 'Animated Tome', 'Lich'),
    thorn: P('thorn', '🌹', 'Warm Thorn', '#ff8ab0', 'Thornling'),
    stardust: P('stardust', '⭐', 'Stardust', '#fff0b0', 'Star Jelly', 'Astral Sentinel'),
    tusk: P('tusk', '🦷', 'Hill Tusk', '#d8c8a8', 'Ogre', 'Earth Golem', 'War Drummer', 'Gravemole'),
    heart: P('heart', '❤️‍🔥', 'Guardian Heart', '#ff5a7a'),
};
const BY_MONSTER: Record<string, string> = Object.fromEntries(Object.values(PARTS).flatMap(p => p.from.map(m => [m, p.id])));
export const partOf = (enemyType: string, boss = false): string => boss ? 'heart' : BY_MONSTER[enemyType] || 'bone';

/** Things you can only make, never find. */
const C = (id: string, name: string, icon: string, desc: string, value = 1): Item => ({ id, name, icon, desc, value, type: 'potion', price: 90, image: '', rarity: 'mithril', crafted: true });
export const CRAFTED: Item[] = [
    C('firebomb', 'Bottled Sunset', '🧨', 'Throw it at the cursor. It explodes, burns, and opens cracked walls.'),
    C('frostflask', 'Bottled Winter', '🧊', 'Throw it at the cursor. Everything it touches freezes in place.'),
    C('stoneskin', 'Stoneskin Draught', '🪨', '60 extra armor for 45 seconds.', 60),
    C('dragontea', 'Dragon Tea', '🍵', 'Your spells deal double damage for 15 seconds, and your ultimate fills by half.', 15),
    C('lanternmoth', 'Lantern Moth', '🦋', 'It flies ahead and draws you the whole floor, hidden rooms included.'),
    C('phoenix_feather', 'Phoenix Feather', '🪶', 'Keep it in your pack. When you would fall, it burns instead of you.'),
];
CRAFTED.forEach(it => ITEM_POOL[it.id] = it);

/** Named gear built at the workbench. It scales with the floor you make it on. */
interface Pattern { id: string; name: string; art: string; type: Item['type']; icon: string; stats: [AffixStat, number][]; desc: string; }
const PATTERNS: Pattern[] = [
    { id: 'tuskbreaker', name: 'Tuskbreaker Maul', art: 'Titan Maul', type: 'weapon', icon: '🔨', stats: [['damage', 12], ['hp', 40]], desc: 'A hill, on a stick.' },
    { id: 'starblade', name: 'Starforged Blade', art: 'Lunar Crescent', type: 'weapon', icon: '⚔️', stats: [['spell', 22], ['crit', 8]], desc: 'It hums when stars are out. Down here, that is always.' },
    { id: 'voidfang', name: 'Voidglass Dagger', art: 'Ebon Dagger', type: 'weapon', icon: '🗡️', stats: [['lifesteal', 6], ['crit', 12]], desc: 'You cannot see the edge. Neither can they.' },
    { id: 'clothcloak', name: 'Wraithcloth Mantle', art: 'Wraith-Form Garb', type: 'chestplate', icon: '🛡️', stats: [['speed', 9], ['cdr', 10]], desc: 'Weighs less than nothing. Do not let go of it.' },
    { id: 'thornmail', name: 'Rose Thorn Mail', art: 'Darkwood Bark', type: 'chestplate', icon: '🛡️', stats: [['thorns', 45], ['regen', 3]], desc: 'It blooms when you are hit.' },
    { id: 'gearboots', name: 'Clockwork Striders', art: 'Boots of Speed', type: 'boots', icon: '🥾', stats: [['speed', 12], ['cdr', 6]], desc: 'Tick. Tick. Gone.' },
    { id: 'giltcrown', name: 'Crown of Breathing Gold', art: 'Phoenix Crown', type: 'helmet', icon: '🪖', stats: [['gold', 45], ['hp', 35]], desc: 'It is warm, and very pleased with itself.' },
    { id: 'silkwraps', name: 'Dreamsilk Wraps', art: 'Elder\'s Skirt', type: 'leggings', icon: '👖', stats: [['spell', 18], ['regen', 2]], desc: 'You will sleep beautifully.' },
];
export const patternArt = PATTERNS.map(p => p.art);
export function forgePattern(id: string, depth: number): Item {
    const p = PATTERNS.find(o => o.id === id)!, tier = Object.values(MATERIAL_TIERS).filter(t => t.depth <= depth + 1).pop()!, w = p.type === 'weapon', k = Math.min(1.6, 0.8 + depth * 0.05);
    const affixes: Affix[] = p.stats.map(([stat, v]) => { const value = Math.max(1, Math.round(v * k)); return { stat, value, label: STAT_TEXT[stat](value) }; }), value = w ? 18 + tier.weapon : 6 + tier.armor;
    return { id: `made_${id}`, name: p.name, type: p.type, value, price: value * (w ? 14 : 38), icon: p.icon, image: asset(`items/${p.art}.webp`), desc: p.desc, rarity: tier.rarity === 'iron' ? 'steel' : tier.rarity, affixes };
}

/** `beast` and `kills`: how well you must know a monster before it tells you its secret. */
export interface Recipe { id: string; name: string; icon: string; desc: string; needs: Record<string, number>; beast?: string; kills?: number; gives?: string; count?: number; pattern?: string; special?: 'legend'; }
const R = (id: string, icon: string, name: string, desc: string, needs: Record<string, number>, o: Partial<Recipe> = {}): Recipe => ({ id, icon, name, desc, needs, ...o });
export const RECIPES: Recipe[] = [
    R('tonic', '🧪', 'Red Tonic', 'Two healing potions.', { ichor: 2, bone: 1 }, { gives: 'health_potion', count: 2 }),
    R('elixir', '⚗️', 'Ink Elixir', 'Two elixirs that refresh your spells.', { ink: 1, cloth: 1 }, { gives: 'mana_potion', count: 2, beast: 'Animated Tome', kills: 3 }),
    R('bomb', '🧨', 'Bottled Sunset', ITEM_POOL.firebomb.desc, { ember: 1, gear: 1 }, { gives: 'firebomb', count: 3, beast: 'Fire Elemental', kills: 3 }),
    R('flask', '🧊', 'Bottled Winter', ITEM_POOL.frostflask.desc, { frost: 2 }, { gives: 'frostflask', count: 3, beast: 'Ice Wraith', kills: 3 }),
    R('stone', '🪨', 'Stoneskin Draught', ITEM_POOL.stoneskin.desc, { tusk: 1, ichor: 1 }, { gives: 'stoneskin', count: 2, beast: 'Ogre', kills: 3 }),
    R('tea', '🍵', 'Dragon Tea', ITEM_POOL.dragontea.desc, { thorn: 1, ember: 1 }, { gives: 'dragontea', count: 2, beast: 'Thornling', kills: 4 }),
    R('moth', '🦋', 'Lantern Moth', ITEM_POOL.lanternmoth.desc, { silk: 1, stardust: 1 }, { gives: 'lanternmoth', count: 1, beast: 'Dream Moth', kills: 4 }),
    R('key', '🔑', 'Skeleton Key', 'Opens any vault.', { bone: 3, gear: 2 }, { gives: 'vault_key', count: 1, beast: 'Skeleton', kills: 12 }),
    R('feather', '🪶', 'Phoenix Feather', ITEM_POOL.phoenix_feather.desc, { ember: 3, heart: 1 }, { gives: 'phoenix_feather', count: 1, beast: 'Fire Elemental', kills: 12 }),
    R('maul', '🔨', 'Tuskbreaker Maul', 'A hammer with more damage and health.', { tusk: 4, bone: 2 }, { pattern: 'tuskbreaker', beast: 'Ogre', kills: 8 }),
    R('fang', '🗡️', 'Voidglass Dagger', 'A dagger that drinks and finds the gaps.', { voidglass: 4, bone: 1 }, { pattern: 'voidfang', beast: 'Void Reaver', kills: 6 }),
    R('blade', '⚔️', 'Starforged Blade', 'A sword for people who would rather cast.', { stardust: 4, frost: 1 }, { pattern: 'starblade', beast: 'Astral Sentinel', kills: 6 }),
    R('mantle', '👻', 'Wraithcloth Mantle', 'Light armor. You move and recharge faster.', { cloth: 4, silk: 1 }, { pattern: 'clothcloak', beast: 'Wraith', kills: 6 }),
    R('mail', '🌹', 'Rose Thorn Mail', 'Armor that hits back.', { thorn: 4, tusk: 1 }, { pattern: 'thornmail', beast: 'Thornling', kills: 8 }),
    R('boots', '⚙️', 'Clockwork Striders', 'Very fast boots.', { gear: 4, ember: 1 }, { pattern: 'gearboots', beast: 'Clockwork Soldier', kills: 6 }),
    R('crown', '👑', 'Crown of Breathing Gold', 'More gold, more health.', { gilt: 3, bone: 2 }, { pattern: 'giltcrown', beast: 'Mimic', kills: 4 }),
    R('wraps', '🕸️', 'Dreamsilk Wraps', 'Leggings that lift your spells.', { silk: 4, ink: 1 }, { pattern: 'silkwraps', beast: 'Giant Spider', kills: 8 }),
    R('legend', '❤️‍🔥', 'Awaken a Legend', 'Turns the weapon in your hand into a legendary one.', { heart: 2, stardust: 2, voidglass: 2 }, { special: 'legend', beast: 'Morvath', kills: 1 }),
];
export const known = (r: Recipe, bestiary: Record<string, number>, all = false) => all || !r.beast || (bestiary[r.beast] || 0) >= r.kills!;
export const affordable = (r: Recipe, parts: Record<string, number>) => Object.entries(r.needs).every(([k, n]) => (parts[k] || 0) >= n);
