import type { Item } from './types';
import type { Power, StatBag } from './powers';

const gear = (name: string, type: Item['type'], value: number, icon: string, desc: string): Item => ({ id: `class_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`, name, type, value, price: 20, icon, image: '', desc, rarity: 'iron' });

export interface HeroClass {
    id: string; name: string; icon: string; tag: string; story: string; color: string; hp: number; speed: number; stats: StatBag; power: Power; trait: string;
    gear: Partial<Record<'weapon' | 'helmet' | 'chestplate' | 'boots', Item>>; spells: string[]; skill?: string;
    ultimate: { id: string; name: string; icon: string; desc: string };
    /** Embers needed to unlock it. 0 means it is there from the start. */
    cost: number;
}
export const CLASSES: Record<string, HeroClass> = {
    wanderer: {
        id: 'wanderer', name: 'Wanderer', icon: '🧭', tag: 'A bit of everything', color: '#f39c12', hp: 100, speed: 1, stats: {}, power: 'fourthCard', trait: 'Fate’s Favourite',
        story: 'No oath, no school, no plan. The dungeon has never known what to make of you.',
        gear: {}, spells: ['magic_missile', 'ignite'], ultimate: { id: 'wildcard', name: 'Wild Card', icon: '🃏', desc: 'Fate deals you the ultimate of another class at random.' }, cost: 0,
    },
    warrior: {
        id: 'warrior', name: 'Warrior', icon: '⚔️', tag: 'Tough, angry, close', color: '#c0392b', hp: 140, speed: 0.97, stats: { armor: 6 }, power: 'berserk', trait: 'Blood Up',
        story: 'The last shield of a kingdom that no longer has a name.',
        gear: { weapon: gear('Notched Warblade', 'weapon', 13, '⚔️', 'It has outlived four owners.'), chestplate: gear('Dented Cuirass', 'chestplate', 5, '🛡️', 'The dents spell nothing. Probably.') }, spells: ['ignite'], skill: 'heavy_slam',
        ultimate: { id: 'avatar', name: 'Avatar of War', icon: '🗿', desc: 'Become a giant of light for 9 seconds. Every swing splits the ground.' }, cost: 0,
    },
    mage: {
        id: 'mage', name: 'Mage', icon: '🔮', tag: 'Fragile, dazzling, far away', color: '#4f7cff', hp: 78, speed: 1, stats: { spell: 20, cdr: 10 }, power: 'overload', trait: 'Overflowing Mind',
        story: 'Expelled from the academy for asking what was under it.',
        gear: { weapon: gear('Apprentice Staff', 'weapon', 9, '🪄', 'Still warm from the last accident.'), helmet: gear('Pointed Hat', 'helmet', 2, '🎩', 'Structurally necessary.') }, spells: ['magic_missile', 'fireball', 'frostbolt', 'blink'],
        ultimate: { id: 'starfall', name: 'Starfall', icon: '🌠', desc: 'Pull down the night sky. Thirty stars hunt your enemies.' }, cost: 0,
    },
    rogue: {
        id: 'rogue', name: 'Rogue', icon: '🗡️', tag: 'Quick and cruel', color: '#8e5cd9', hp: 88, speed: 1.1, stats: { crit: 12 }, power: 'ambush', trait: 'First Cut',
        story: 'Came to steal the dungeon’s heart. Was not told it still beats.',
        gear: { weapon: gear('Whispering Dagger', 'weapon', 12, '🗡️', 'It gives terrible advice.'), boots: gear('Soft Soles', 'boots', 3, '🥾', 'Nobody ever hears these.') }, spells: ['venom_dart'], skill: 'dash_strike',
        ultimate: { id: 'thousandcuts', name: 'Thousand Cuts', icon: '🌪️', desc: 'Vanish and strike foe after foe, up to fourteen times.' }, cost: 0,
    },
    ranger: {
        id: 'ranger', name: 'Ranger', icon: '🏹', tag: 'Death from the treeline', color: '#3fae5a', hp: 95, speed: 1.05, stats: { crit: 6 }, power: 'volley', trait: 'Fan of Arrows',
        story: 'Tracked a wounded star for nine nights. It fell in here.',
        gear: { weapon: gear('Yew Shortbow', 'weapon', 13, '🏹', 'Strung with something’s whisker.'), boots: gear('Trail Boots', 'boots', 3, '🥾', 'Every mile is still in them.') }, spells: ['burning_vines', 'frost_lance'],
        ultimate: { id: 'phoenixflight', name: 'Phoenix Flight', icon: '🐦‍🔥', desc: 'Loose an arrow that becomes a phoenix and burns everything in its path, three times.' }, cost: 60,
    },
    paladin: {
        id: 'paladin', name: 'Paladin', icon: '🔆', tag: 'Holy, heavy, hard to kill', color: '#ffd35a', hp: 130, speed: 0.95, stats: { armor: 8, regen: 1 }, power: 'bulwark', trait: 'Warded',
        story: 'Swore to bring the light down here. Did not ask whether it wanted to come.',
        gear: { weapon: gear('Oathkeeper Maul', 'weapon', 12, '🔨', 'Heavier when you lie.'), chestplate: gear('Pilgrim Plate', 'chestplate', 6, '🛡️', 'Polished every dawn.') }, spells: ['heal', 'holy_wrath'], skill: 'shield_bash',
        ultimate: { id: 'judgement', name: 'Heaven’s Judgement', icon: '☀️', desc: 'Pillars of light fall on every foe in sight, and your party is healed.' }, cost: 90,
    },
    warlock: {
        id: 'warlock', name: 'Necromancer', icon: '💀', tag: 'Never fights alone', color: '#4fd6a5', hp: 84, speed: 1, stats: { spell: 10 }, power: 'raiseDead', trait: 'Restless Company',
        story: 'You are not afraid of the dead. They are, a little, afraid of you.',
        gear: { weapon: gear('Bonewood Staff', 'weapon', 10, '🪄', 'Knocks back.'), helmet: gear('Grave Cowl', 'helmet', 3, '🪖', 'Smells of rain and marble.') }, spells: ['shadow_bolt', 'soul_reap', 'curse'],
        ultimate: { id: 'army', name: 'Army of the Dead', icon: '⚰️', desc: 'Six skeletons claw out of the floor and fight for you.' }, cost: 120,
    },
};

// ── Difficulty ─────────────────────────────────────────────────────────────
export interface Difficulty { id: string; name: string; icon: string; desc: string; hp: number; dmg: number; elites: number; loot: number; embers: number; }
export const DIFFICULTIES: Record<string, Difficulty> = {
    story: { id: 'story', name: 'Story', icon: '🕯️', desc: 'Gentle. See the sights.', hp: 0.75, dmg: 0.55, elites: 0.5, loot: 1, embers: 0.6 },
    normal: { id: 'normal', name: 'Adventurer', icon: '🗡️', desc: 'The dungeon as it was meant to be.', hp: 1, dmg: 1, elites: 1, loot: 1, embers: 1 },
    veteran: { id: 'veteran', name: 'Veteran', icon: '🔥', desc: 'Tougher packs, more elites, more embers.', hp: 1.3, dmg: 1.35, elites: 1.8, loot: 1.2, embers: 1.5 },
    nightmare: { id: 'nightmare', name: 'Nightmare', icon: '💀', desc: 'It knows you are here.', hp: 1.65, dmg: 1.8, elites: 3, loot: 1.45, embers: 2.2 },
};

// ── Twists used by the daily dungeon ───────────────────────────────────────
export interface Twist { id: string; name: string; icon: string; desc: string; }
export const TWISTS: Record<string, Twist> = {
    giants: { id: 'giants', name: 'Land of Giants', icon: '🗿', desc: 'Monsters are bigger and tougher, but fewer.' },
    swarm: { id: 'swarm', name: 'The Swarm', icon: '🐀', desc: 'Twice the monsters, half the health.' },
    glass: { id: 'glass', name: 'Hearts of Glass', icon: '💔', desc: 'Everyone deals 60% more damage. Everyone.' },
    gilded: { id: 'gilded', name: 'Gilded Halls', icon: '👑', desc: 'Double gold, and merchants charge double.' },
    quick: { id: 'quick', name: 'Quickened', icon: '💨', desc: 'You and the monsters move 20% faster.' },
    volatile: { id: 'volatile', name: 'Unstable Remains', icon: '💥', desc: 'Every monster explodes when it dies.' },
    court: { id: 'court', name: 'Court of Elites', icon: '🎭', desc: 'Elites are everywhere, and so is their loot.' },
    lightsout: { id: 'lightsout', name: 'Lights Out', icon: '🕯️', desc: 'The torches are dead. Carry your own light.' },
    starry: { id: 'starry', name: 'Falling Skies', icon: '☄️', desc: 'Stars fall at random. They do not care whose side you are on.' },
    blessed: { id: 'blessed', name: 'Generous Gods', icon: '🎁', desc: 'Every boon counts twice.' },
};

// ── Familiars ──────────────────────────────────────────────────────────────
export interface Familiar { id: string; name: string; icon: string; desc: string; color: string; cost: number; stats?: StatBag; }
export const FAMILIARS: Record<string, Familiar> = {
    wisp: { id: 'wisp', name: 'Lantern Wisp', icon: '🏮', desc: 'Lights the way and fetches gold.', color: '#ffe29a', cost: 25 },
    drake: { id: 'drake', name: 'Ember Drakeling', icon: '🐲', desc: 'Spits sparks at your enemies.', color: '#ff7a3a', cost: 50 },
    owl: { id: 'owl', name: 'Moon Owl', icon: '🦉', desc: 'Sees weak spots: +8% critical chance.', color: '#b9c4ff', cost: 50, stats: { crit: 8 } },
    fairy: { id: 'fairy', name: 'Dew Fairy', icon: '🧚', desc: 'Heals you a little when you are badly hurt.', color: '#8dffc8', cost: 70 },
    cat: { id: 'cat', name: 'Void Kitten', icon: '🐈‍⬛', desc: 'Pounces. Knocks things over. +5% damage.', color: '#a774ff', cost: 70, stats: { damage: 5 } },
    jelly: { id: 'jelly', name: 'Sky Jelly', icon: '🪼', desc: 'Stings nearby foes with small lightning.', color: '#7fe6ff', cost: 90 },
};

// ── The Sanctum: permanent help bought with embers ─────────────────────────
export interface Perk { id: string; name: string; icon: string; desc: string; max: number; cost: number; stats?: StatBag; power?: Power; }
export const PERKS: Record<string, Perk> = {
    vigor: { id: 'vigor', name: 'Vigor', icon: '❤️', desc: '+10 maximum health', max: 5, cost: 12, stats: { hp: 10 } },
    edge: { id: 'edge', name: 'Keen Edge', icon: '🗡️', desc: '+3% damage', max: 5, cost: 14, stats: { damage: 3 } },
    purse: { id: 'purse', name: 'Deep Pockets', icon: '👛', desc: 'Start with 75 more gold', max: 3, cost: 10 },
    herbs: { id: 'herbs', name: 'Herb Satchel', icon: '🧪', desc: 'Start with one more healing potion', max: 3, cost: 12 },
    insight: { id: 'insight', name: 'Old Lessons', icon: '🌟', desc: 'Start with one more skill point', max: 2, cost: 30 },
    foresight: { id: 'foresight', name: 'Foresight', icon: '🔄', desc: 'One more boon reroll per run', max: 3, cost: 18 },
    luck: { id: 'luck', name: 'Magpie’s Luck', icon: '🍀', desc: 'Better treasure and more legendary gear', max: 1, cost: 60, power: 'fortune' },
    second: { id: 'second', name: 'Second Wind', icon: '🕊️', desc: 'Once per run, stand up again after falling', max: 1, cost: 80, power: 'secondWind' },
};
