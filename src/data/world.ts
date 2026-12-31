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
    'spectral': { name: 'Spectral Plane', floor: '#3f5d73', wall: '#33506a', enemyPool: ['Banshee', 'Phantasm'], decor: 'stars', accent: '#c8f4ff', light: '#8df0ff' }
};

export interface EnemyDef {
    color: string; hp: number; spd: number; dmg: number; size: number; look: string;
    /** Preferred fighting distance. Omit for enemies that close in. */
    keep?: number; xp?: number; gold?: number; quest?: string;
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
};

export interface BossDef {
    name: string; title: string; look: string; color: string; hp: number; dmg: number; spd: number; size: number;
    minion: string; biome: string; attacks: ('slam' | 'nova' | 'charge' | 'summon' | 'rain' | 'spiral' | 'blink')[]; intro: string;
}
export const BOSS_EVERY = 3;
export const FINAL_DEPTH = 12;
/** One guardian every third floor. After the last, they return stronger. */
export const BOSSES: BossDef[] = [
    { name: 'Morvath', title: 'The Bone Tyrant', look: 'skeleton', color: '#f5ead0', hp: 9, dmg: 1.7, spd: 150, size: 2.3, minion: 'Skeleton', biome: 'crypt', attacks: ['slam', 'charge', 'summon'], intro: '“Another set of bones for my throne.”' },
    { name: 'Ignarok', title: 'The Molten Colossus', look: 'golem', color: '#ff6a2a', hp: 11, dmg: 1.9, spd: 115, size: 2.4, minion: 'Fire Elemental', biome: 'magma', attacks: ['slam', 'rain', 'nova'], intro: '“BURN. BURN. BURN.”' },
    { name: 'Vael\'Zhur', title: 'The Hollow Archlich', look: 'lich', color: '#b98bff', hp: 11, dmg: 1.7, spd: 150, size: 2.1, minion: 'Animated Tome', biome: 'library', attacks: ['spiral', 'blink', 'summon', 'nova'], intro: '“I have read your ending, little one.”' },
    { name: 'Xul\'thaen', title: 'Sovereign of the Void', look: 'reaver', color: '#8a3cff', hp: 15, dmg: 2, spd: 190, size: 2.4, minion: 'Void Reaver', biome: 'void', attacks: ['blink', 'spiral', 'charge', 'rain', 'nova'], intro: '“The dungeon was never forbidden. It was a warning.”' },
];
export const isBossDepth = (d: number) => d % BOSS_EVERY === 0;
export const bossFor = (d: number) => BOSSES[(d / BOSS_EVERY - 1) % BOSSES.length];

export interface EliteDef { name: string; color: string; hp: number; dmg: number; spd: number; }
export const ELITES: Record<string, EliteDef> = {
    frenzied: { name: 'Frenzied', color: '#ff4d4d', hp: 1.5, dmg: 1.4, spd: 1.35 },
    armored: { name: 'Ironclad', color: '#b8c4d6', hp: 2.8, dmg: 1.1, spd: 0.9 },
    vampiric: { name: 'Vampiric', color: '#e0457b', hp: 1.8, dmg: 1.2, spd: 1.1 },
    volatile: { name: 'Volatile', color: '#ffa132', hp: 1.6, dmg: 1.1, spd: 1.1 },
};

export const floorHp = (d: number) => 60 + d * 40 + d * d * 6;
export const floorDmg = (d: number) => 7 + d * 3.5 + d * d * 0.2;
