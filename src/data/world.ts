export interface Biome {
    name: string; enemyPool: string[]; decor: string;
    /** Base colours for the lit tiles. */
    floor: string; wall: string; accent: string;
    /** Colour of torches and ambient glow. */
    light: string;
}

export const BIOME_DB: Record<string, Biome> = {
    'crypt': { name: 'Stone Crypt', floor: '#5b5a63', wall: '#4a4854', enemyPool: ['Skeleton', 'Zombie'], decor: 'none', accent: '#8d8a9c', light: '#ffb060' },
    'ruins': { name: 'Overgrown Ruins', floor: '#55634a', wall: '#45543f', enemyPool: ['Slime', 'Giant Spider'], decor: 'moss', accent: '#6fae4a', light: '#d9ff8a' },
    'magma': { name: 'Magma Chamber', floor: '#5a3a34', wall: '#4d2f2b', enemyPool: ['Magma Ogre', 'Fire Elemental'], decor: 'lava', accent: '#ff6a2a', light: '#ff7a38' },
    'frozen': { name: 'Frozen Vault', floor: '#6d8499', wall: '#5b7590', enemyPool: ['Frost Golem', 'Ice Wraith'], decor: 'frost', accent: '#d4f1ff', light: '#8fd4ff' },
    'void': { name: 'Void Cathedral', floor: '#4d3a63', wall: '#3f2e55', enemyPool: ['Void Reaver', 'Cultist'], decor: 'void', accent: '#b768ff', light: '#b57aff' },
    'golden': { name: 'Golden Treasury', floor: '#77643a', wall: '#66542e', enemyPool: ['Mimic', 'Gold Golem'], decor: 'gold', accent: '#ffd75a', light: '#ffd070' },
    'library': { name: 'Forgotten Library', floor: '#66503a', wall: '#54402e', enemyPool: ['Lich', 'Animated Tome'], decor: 'books', accent: '#c08a52', light: '#ffc27a' },
    'sewers': { name: 'Dank Sewers', floor: '#4a5c50', wall: '#3e4f47', enemyPool: ['Plague Rat', 'Hydromancer'], decor: 'toxic', accent: '#62e07a', light: '#9dffa8' },
    'workshop': { name: 'Mechanical Workshop', floor: '#625651', wall: '#54483f', enemyPool: ['Clockwork Soldier', 'Scrap Drone'], decor: 'gears', accent: '#d98a4a', light: '#ffb273' },
    'prison': { name: 'Obsidian Prison', floor: '#434350', wall: '#34343f', enemyPool: ['Chain Fiend', 'Shadow Guard'], decor: 'chains', accent: '#8a8a9a', light: '#ff8f6b' },
    'spectral': { name: 'Spectral Plane', floor: '#3f5d73', wall: '#33506a', enemyPool: ['Banshee', 'Phantasm'], decor: 'stars', accent: '#c8f4ff', light: '#8df0ff' },
    'garden': { name: 'Moonlit Garden', floor: '#44604f', wall: '#3d5560', enemyPool: ['Thornling', 'Dream Moth'], decor: 'garden', accent: '#ff9ae0', light: '#b8ffd9' },
    'astral': { name: 'Astral Sea', floor: '#3a3f7a', wall: '#34366b', enemyPool: ['Star Jelly', 'Astral Sentinel'], decor: 'astral', accent: '#9fc4ff', light: '#a6b4ff' },
    // The town in the sky. Last in the list, and never rolled for a dungeon floor.
    'haven': { name: 'Lanternrest', floor: '#5f8a5a', wall: '#6a5a4a', enemyPool: ['Dream Moth'], decor: 'haven', accent: '#ffd98a', light: '#ffd9a0' },
    // Behind the last door.
    'first': { name: 'The First Dark', floor: '#3a3c52', wall: '#2c2e42', enemyPool: ['Wraith'], decor: 'first', accent: '#c9cfff', light: '#ffcf8a' },
    // The backs of three very large animals.
    'shellback': { name: 'Old Mossback', floor: '#6a7a4c', wall: '#55633f', enemyPool: ['Thornling'], decor: 'back-shell', accent: '#9fd07a', light: '#eaffb0' },
    'furback': { name: 'Grandmother Winter', floor: '#c2d0e8', wall: '#a8b8d4', enemyPool: ['Ice Wraith'], decor: 'back-fur', accent: '#ffffff', light: '#dfefff' },
    'skinback': { name: 'Mother of Small Stars', floor: '#4356ac', wall: '#33448c', enemyPool: ['Star Jelly'], decor: 'back-skin', accent: '#ffe9a8', light: '#a8c4ff' }
};
/** The places a dungeon floor can be made of. */
export const WILDS = Object.keys(BIOME_DB).filter(k => !['haven', 'first', 'shellback', 'furback', 'skinback'].includes(k));

/** Ground you should not stand on. `none` is 0, so the numbers can be saved as one digit per tile. */
export const HAZARD = { none: 0, lava: 1, ice: 2, poison: 3, rift: 4 } as const;
export const HAZARD_OF: Record<string, number> = { lava: HAZARD.lava, frost: HAZARD.ice, toxic: HAZARD.poison, void: HAZARD.rift, astral: HAZARD.rift };
export const HAZARD_NAME = ['', 'Lava', 'Slippery ice', 'Poison water', 'A rift'];

export interface EnemyDef {
    color: string; hp: number; spd: number; dmg: number; size: number; look: string;
    /** Preferred fighting distance. Omit for enemies that close in. */
    keep?: number; xp?: number; gold?: number; quest?: string;
    /** Turns up with somebody else's pack, from this floor down, and only in these lands if any are named. */ support?: number; lands?: string[];
}

/** hp and dmg are multipliers on the floor's base values. `look` picks the sprite. */
export const ENEMY_DB: Record<string, EnemyDef> = {
    'Skeleton': { color: '#f1f2f6', hp: 1, spd: 185, dmg: 1, size: 1, look: 'skeleton' },
    'Zombie': { color: '#7bed9f', hp: 1.6, spd: 120, dmg: 1.3, size: 1.05, look: 'zombie' },
    'Ogre': { color: '#a38148', hp: 2.2, spd: 130, dmg: 1.8, size: 1.45, look: 'ogre', xp: 1.8, gold: 3 },
    'Magma Ogre': { color: '#b5533a', hp: 2.1, spd: 130, dmg: 1.7, size: 1.45, look: 'ogre', xp: 1.8, gold: 3, quest: 'ogre' },
    'Slime': { color: '#2ecc71', hp: 1, spd: 150, dmg: 0.8, size: 1.1, look: 'slime' },
    'Giant Spider': { color: '#5b6e80', hp: 1.1, spd: 190, dmg: 0.9, size: 1.1, look: 'spider' },
    'Fire Elemental': { color: '#f39c12', hp: 1.2, spd: 175, dmg: 1, size: 1.1, look: 'elemental' },
    'Frost Golem': { color: '#70a1ff', hp: 2, spd: 95, dmg: 1.7, size: 1.4, look: 'golem', xp: 1.6 },
    'Ice Wraith': { color: '#a29bfe', hp: 0.9, spd: 200, dmg: 0.8, size: 1, look: 'ghost', keep: 260 },
    'Wraith': { color: '#747d8c', hp: 1, spd: 235, dmg: 1, size: 1, look: 'ghost' },
    'Void Reaver': { color: '#7d3cff', hp: 1.3, spd: 200, dmg: 1.2, size: 1.1, look: 'reaver', xp: 1.3 },
    'Cultist': { color: '#4b4fa3', hp: 0.9, spd: 190, dmg: 0.8, size: 1, look: 'robe', keep: 280 },
    'Mimic': { color: '#e67e22', hp: 1.5, spd: 230, dmg: 1.6, size: 1.1, look: 'mimic', xp: 1.5, gold: 4 },
    'Gold Golem': { color: '#f1c40f', hp: 2.6, spd: 90, dmg: 1.7, size: 1.4, look: 'golem', xp: 1.8, gold: 6 },
    'Lich': { color: '#a29bfe', hp: 1.5, spd: 140, dmg: 1, size: 1.2, look: 'lich', keep: 300, xp: 2, gold: 5 },
    'Animated Tome': { color: '#3498db', hp: 0.7, spd: 170, dmg: 0.6, size: 0.9, look: 'tome', keep: 240 },
    'Plague Rat': { color: '#a9b665', hp: 0.5, spd: 250, dmg: 0.6, size: 0.85, look: 'rat', xp: 0.6 },
    'Hydromancer': { color: '#00a8ff', hp: 1, spd: 165, dmg: 0.8, size: 1, look: 'robe', keep: 280 },
    'Clockwork Soldier': { color: '#d38a4a', hp: 1.5, spd: 160, dmg: 1.3, size: 1.15, look: 'clockwork' },
    'Scrap Drone': { color: '#95afc0', hp: 0.45, spd: 290, dmg: 0.5, size: 0.8, look: 'drone', xp: 0.6 },
    'Chain Fiend': { color: '#7a5a5a', hp: 1.6, spd: 150, dmg: 1.4, size: 1.25, look: 'fiend', xp: 1.4 },
    'Shadow Guard': { color: '#3b3b52', hp: 1.9, spd: 170, dmg: 1.4, size: 1.2, look: 'knight', xp: 1.5 },
    'Banshee': { color: '#ecf0f1', hp: 0.95, spd: 210, dmg: 0.9, size: 1, look: 'ghost' },
    'Phantasm': { color: '#8fb8c9', hp: 0.85, spd: 220, dmg: 1, size: 1, look: 'ghost' },
    'Ghoul': { color: '#9aa06a', hp: 1.2, spd: 210, dmg: 1.2, size: 1.05, look: 'zombie' },
    'Earth Golem': { color: '#7d8790', hp: 2.3, spd: 90, dmg: 1.7, size: 1.4, look: 'golem' },
    'Thornling': { color: '#6fae5a', hp: 1.3, spd: 165, dmg: 1.1, size: 1.1, look: 'treant' },
    'Dream Moth': { color: '#e6b8ff', hp: 0.75, spd: 215, dmg: 0.7, size: 1, look: 'moth', keep: 230 },
    'Star Jelly': { color: '#8fd8ff', hp: 0.9, spd: 130, dmg: 0.8, size: 1.1, look: 'jelly', keep: 250 },
    'Astral Sentinel': { color: '#7f8cff', hp: 2, spd: 120, dmg: 1.6, size: 1.35, look: 'golem', xp: 1.6 },
    // They join other people's packs, and make them worse.
    'Bulwark': { color: '#9fb0c8', hp: 2, spd: 120, dmg: 1.2, size: 1.25, look: 'bulwark', xp: 1.6, support: 3 },
    'War Drummer': { color: '#d9704a', hp: 1.1, spd: 165, dmg: 0.7, size: 1.05, look: 'drummer', keep: 300, xp: 1.4, support: 2 },
    'Candlewick': { color: '#fff0c8', hp: 0.8, spd: 175, dmg: 0.6, size: 0.95, look: 'candle', keep: 290, xp: 1.4, support: 2 },
    'Gravemole': { color: '#8a6a52', hp: 1.3, spd: 170, dmg: 1.2, size: 1.15, look: 'mole', xp: 1.3, support: 4 },
    'Bog Mortar': { color: '#8ab04a', hp: 1.5, spd: 110, dmg: 0.9, size: 1.2, look: 'toad', keep: 330, xp: 1.4, support: 4 },
    'Lantern Eater': { color: '#5a4a9a', hp: 1.5, spd: 185, dmg: 1.1, size: 1.15, look: 'angler', xp: 1.6, support: 6 },
    'Brood Nest': { color: '#c8b06a', hp: 3, spd: 0, dmg: 0, size: 1.3, look: 'nest', xp: 1.4, gold: 2 },
    'Treasure Imp': { color: '#ff9a4a', hp: 2.4, spd: 330, dmg: 0, size: 0.95, look: 'imp', xp: 2, gold: 12 },
    // They only come up for the Long Night, or if somebody draws them into a floor.
    'Hushling': { color: '#4a3f78', hp: 0.8, spd: 165, dmg: 0.6, size: 0.9, look: 'hushling', xp: 0.5, gold: 0 },
    'Snuffer': { color: '#5f5488', hp: 0.55, spd: 220, dmg: 0.5, size: 0.9, look: 'snuffer', xp: 0.5, gold: 0 },
    'Tall Quiet': { color: '#3a3160', hp: 3, spd: 120, dmg: 1.3, size: 1.35, look: 'tallquiet', xp: 1.2, gold: 0 },
    'The Hush': { color: '#2e2650', hp: 20, spd: 75, dmg: 1.6, size: 2.1, look: 'hush', xp: 6, gold: 6 },
};
/** Where each monster lives, for the bestiary. */
export const MONSTER_NOTES: Record<string, string> = {
    'Hushling': 'It only wants you to lower your voice. And the lamp. And then the other lamp.', 'Snuffer': 'Its nose was made for putting out candles. It has never once been thanked.', 'Tall Quiet': 'You do not hear it arrive. You notice that you have stopped hearing everything else.', 'The Hush': 'All of them, standing very close together, because it is cold down there.',
    'Skeleton': 'Remembers how to swing a sword. Not why.', 'Zombie': 'Sometimes gets back up. Give it a moment.', 'Ogre': 'Slams the ground. Step out of the circle.', 'Magma Ogre': 'Leaves burning ground behind.', 'Slime': 'Splits in two when it dies.', 'Giant Spider': 'Its web pins you in place.',
    'Fire Elemental': 'Freeze it first, then laugh.', 'Frost Golem': 'Slow, heavy, and surprisingly polite about it.', 'Ice Wraith': 'Its shards slow you down.', 'Wraith': 'Drinks your life up close.', 'Void Reaver': 'Appears behind you. Always behind you.', 'Cultist': 'Its bolts weaken your arm.', 'Mimic': 'Not a chest.', 'Gold Golem': 'Worth its weight.', 'Lich': 'Calls the dead. Reach it first.', 'Animated Tome': 'Overdue since the last age.',
    'Plague Rat': 'Never just one.', 'Hydromancer': 'Pushes you around, often into something worse.', 'Clockwork Soldier': 'Charges in straight lines.', 'Scrap Drone': 'Explodes. Run.', 'Chain Fiend': 'Pulls you in. Dodge the chain.', 'Shadow Guard': 'Was loyal once.', 'Banshee': 'Her scream scatters your thoughts.', 'Phantasm': 'Half here.', 'Ghoul': 'Fast when hungry. Always hungry.', 'Earth Golem': 'A hill with opinions.',
    'Thornling': 'A rose bush that went to war.', 'Dream Moth': 'Its dust makes your head swim.', 'Star Jelly': 'Drifted in from the sky below.', 'Astral Sentinel': 'Built to guard a star that has gone out.', 'Bulwark': 'Nothing gets through the front of it. Go around, or wait for the swing.', 'War Drummer': 'Harmless. Everybody who can hear it is not.', 'Candlewick': 'Mends the others. Put it out first, and feel bad.', 'Gravemole': 'If the floor is moving, so should you.', 'Bog Mortar': 'Aims where you are. Be somewhere else.', 'Lantern Eater': 'The dark around it is not a lack of light. It is a full stomach.', 'Brood Nest': 'Something new every few seconds until it is gone.',
    'Treasure Imp': 'Runs away with your gold. Catch it before its portal opens.',
};

export interface BossDef {
    name: string; title: string; look: string; color: string; hp: number; dmg: number; spd: number; size: number;
    minion: string; biome: string; attacks: ('slam' | 'nova' | 'charge' | 'summon' | 'rain' | 'spiral' | 'blink' | 'breath' | 'gaze')[]; intro: string;
}
export let BOSS_EVERY = 3;
export let FINAL_DEPTH = 12;
/** How a run is measured out. The short adventure has fewer, smaller floors, more guardians, and teaches faster. */
export const pace = { brief: false, rooms: 1, size: 0, xp: 1, loot: 1 };
export function setPace(brief: boolean) { Object.assign(pace, brief ? { brief, rooms: 0.55, size: -14, xp: 2.3, loot: 1.5 } : { brief, rooms: 1, size: 0, xp: 1, loot: 1 }); BOSS_EVERY = brief ? 2 : 3; FINAL_DEPTH = brief ? 6 : 12; }
/** One guardian every third floor. After the last, they return stronger. */
export const BOSSES: BossDef[] = [
    { name: 'Morvath', title: 'The Bone Tyrant', look: 'skeleton', color: '#f5ead0', hp: 9, dmg: 1.7, spd: 150, size: 2.3, minion: 'Skeleton', biome: 'crypt', attacks: ['slam', 'charge', 'summon'], intro: '“Another set of bones for my throne.”' },
    { name: 'Ignarok', title: 'The Molten Colossus', look: 'golem', color: '#ff6a2a', hp: 11, dmg: 1.75, spd: 115, size: 2.4, minion: 'Fire Elemental', biome: 'magma', attacks: ['slam', 'rain', 'nova'], intro: '“BURN. BURN. BURN.”' },
    { name: 'Vael\'Zhur', title: 'The Hollow Archlich', look: 'lich', color: '#b98bff', hp: 11, dmg: 1.45, spd: 150, size: 2.1, minion: 'Animated Tome', biome: 'library', attacks: ['spiral', 'blink', 'summon', 'nova'], intro: '“I have read your ending, little one.”' },
    { name: 'Xul\'thaen', title: 'Sovereign of the Void', look: 'reaver', color: '#8a3cff', hp: 15, dmg: 1.85, spd: 190, size: 2.4, minion: 'Void Reaver', biome: 'void', attacks: ['blink', 'spiral', 'charge', 'rain', 'nova'], intro: '“The dungeon was never forbidden. It was a warning.”' },
    { name: 'Aurelith', title: 'The Star Dragon', look: 'dragon', color: '#7fb4ff', hp: 16, dmg: 2, spd: 165, size: 2.2, minion: 'Star Jelly', biome: 'astral', attacks: ['breath', 'charge', 'rain', 'nova', 'breath'], intro: '“I ate the last sky. Yours looks delicious.”' },
    { name: 'Oneiros', title: 'The Dreaming Eye', look: 'eye', color: '#ff8ae0', hp: 12, dmg: 1.8, spd: 105, size: 2.2, minion: 'Dream Moth', biome: 'garden', attacks: ['gaze', 'spiral', 'blink', 'nova', 'gaze'], intro: '“You are the dream it was having.”' },
    // The five that only one companion can lead you to.
    { name: 'Karnoth', title: 'What Broke the Bridge', look: 'ogre', color: '#8a9a6a', hp: 11, dmg: 1.8, spd: 135, size: 2.2, minion: 'Ogre', biome: 'ruins', attacks: ['slam', 'charge', 'rain'], intro: '“LITTLE WALL. FALL DOWN.”' },
    { name: 'The Lullaby', title: 'Woken Too Soon', look: 'ghost', color: '#9ff0ff', hp: 10, dmg: 1.7, spd: 170, size: 2.2, minion: 'Phantasm', biome: 'spectral', attacks: ['spiral', 'nova', 'blink', 'spiral'], intro: '“...where is the rest of the song?”' },
    { name: 'The Other One', title: 'A Better Copy', look: 'knight', color: '#6a4d9a', hp: 9.5, dmg: 1.9, spd: 215, size: 1.7, minion: 'Shadow Guard', biome: 'prison', attacks: ['blink', 'charge', 'blink', 'spiral'], intro: '“I kept all the parts of you that worked.”' },
    { name: 'Old Rot', title: 'The Sitting Tree', look: 'treant', color: '#7a6a3a', hp: 12, dmg: 1.7, spd: 105, size: 2.5, minion: 'Thornling', biome: 'garden', attacks: ['slam', 'summon', 'rain', 'nova'], intro: 'It creaks. It might be a word. It might be “sorry”.' },
    { name: 'Captain Hale', title: 'Still at the Post', look: 'skeleton', color: '#cfe0ff', hp: 11, dmg: 1.9, spd: 170, size: 1.9, minion: 'Skeleton', biome: 'crypt', attacks: ['charge', 'slam', 'charge', 'summon'], intro: '“You are late, squire. We held anyway.”' },
    // What is at the very bottom. See data/endings.ts.
    { name: 'The First Lost', title: 'It Called and It Called', look: 'lost', color: '#aab4ff', hp: 15, dmg: 1.8, spd: 125, size: 2.5, minion: 'Wraith', biome: 'first', attacks: ['spiral', 'nova', 'gaze', 'rain', 'blink'], intro: '“You are not them. You are never them.”' },
    // Duels. Nobody gets hurt. Much.
    { name: 'Isolde Quickly', title: 'A Friendly Disagreement', look: 'rival:isolde', color: '#ff8ab0', hp: 6, dmg: 1.1, spd: 250, size: 1.15, minion: 'Skeleton', biome: 'golden', attacks: ['blink', 'charge', 'blink', 'spiral'], intro: '“Eyes up here. Pockets closed.”' },
    { name: 'Sir Barnaby Thrum', title: 'A Friendly Disagreement', look: 'rival:barnaby', color: '#ffb35a', hp: 8, dmg: 1.3, spd: 170, size: 1.35, minion: 'Skeleton', biome: 'ruins', attacks: ['slam', 'charge', 'slam', 'rain'], intro: '“HAVE AT YOU! Gently! But HAVE AT YOU!”' },
    { name: 'Madame Ferrow', title: 'A Friendly Disagreement', look: 'rival:ferrow', color: '#9fa0ff', hp: 6, dmg: 1.2, spd: 150, size: 1.15, minion: 'Animated Tome', biome: 'library', attacks: ['spiral', 'nova', 'blink', 'rain'], intro: '“Kindly hold still for the data.”' },
    { name: 'Tick', title: 'A Friendly Disagreement', look: 'rival:tick', color: '#7de0a8', hp: 6, dmg: 1.2, spd: 210, size: 1.1, minion: 'Thornling', biome: 'garden', attacks: ['rain', 'blink', 'nova', 'charge'], intro: '“Sorry in advance! Sorry during! Sorry after!”' },
];
/** Only met inside a rift, never on the stairs. Everything after it belongs to a companion's finale. */
export const SECRET_BOSS = 5;
export const isBossDepth = (d: number) => d % BOSS_EVERY === 0;
/** The first four guard floors 3 to 12. After that the Star Dragon joins the rotation. */
export const bossIndex = (d: number) => { if (pace.brief) return [0, 2, 3][(d / BOSS_EVERY - 1) % 3]; const i = d / BOSS_EVERY - 1; return i < 4 ? i : [4, 0, 1, 2, 3][(i - 4) % 5]; };
export const bossFor = (d: number) => BOSSES[bossIndex(d)];

export interface EliteDef { name: string; color: string; hp: number; dmg: number; spd: number; }
export const ELITES: Record<string, EliteDef> = {
    frenzied: { name: 'Frenzied', color: '#ff4d4d', hp: 1.5, dmg: 1.4, spd: 1.35 },
    armored: { name: 'Ironclad', color: '#b8c4d6', hp: 2.8, dmg: 1.1, spd: 0.9 },
    vampiric: { name: 'Vampiric', color: '#e0457b', hp: 1.8, dmg: 1.2, spd: 1.1 },
    volatile: { name: 'Volatile', color: '#ffa132', hp: 1.6, dmg: 1.1, spd: 1.1 },
};

export const floorHp = (d: number) => 50 + d * 58 + d * d * 10;
export const floorDmg = (d: number) => 7.5 + d * 5 + d * d * 0.5;
/** The first two guardians used to fall over before they had finished introducing themselves. */
/** By the fourth floor you have armor and company, so everything that is not a guardian bites harder. */
export const bite = (d: number) => 1 + Math.min(0.6, Math.max(0, d - 3) * 0.14);
export const tough = (d: number) => 1 + Math.min(0.4, Math.max(0, d - 3) * 0.1);
export const guardianHp = (d: number) => d === BOSS_EVERY ? 1.5 : d === BOSS_EVERY * 2 ? 1.2 : 1;
