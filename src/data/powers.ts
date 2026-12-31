import type { AffixStat } from './types';

/** Special rules a character can carry. Classes, item sets, legendary gear, boons and bonds all hand these out. */
export const POWERS = {
    fireWave: 'Every third swing hurls a wave of dragonfire',
    chainHit: 'Every fifth hit calls lightning onto three foes',
    deathBloom: 'Slain monsters burst into razor petals',
    frostDash: 'Dodging leaves a ring of frost behind',
    phoenix: 'Once per floor, death turns you into a phoenix: you rise again in flames',
    shadowClone: 'Dodging leaves a shadow twin that fights for you',
    starfall: 'Critical hits pull a star out of the sky',
    bulwark: 'Every 10 seconds a ward forms and swallows one hit',
    reaper: 'Each kill heals 4% of your health',
    overload: 'Spells have a 20% chance to be ready again at once',
    echo: 'Bolt spells split into two extra echoes',
    venom: 'Weapon hits poison',
    midas: 'You deal more damage the more gold you carry, up to 30%',
    berserk: 'You deal up to 60% more damage as your health drops',
    titanblood: 'You are bigger, hit 15% harder and cannot be knocked back',
    magnet: 'Everything on the floor flies into your pack from far away',
    orbitals: 'Two spirit blades circle you',
    hazardWalker: 'Lava, poison and rifts cannot hurt you',
    executioner: 'Foes below 15% health die instantly',
    ambush: 'Double damage to foes at full health',
    volley: 'Every fourth shot fires a fan of five',
    raiseDead: 'Slain foes may rise and fight for you',
    fourthCard: 'You choose from four boons instead of three',
    secondWind: 'Once per run, you stand up again after falling',
    stormstep: 'You leave crackling lightning where you walk',
    gravity: 'Every sixth hit tears open a small black hole',
    warlord: 'Companions deal 40% more damage',
    scholar: 'You gain 25% more experience',
    fortune: 'Treasure is richer, and legendary gear turns up more often',
} as const;
export type Power = keyof typeof POWERS;
export type StatBag = Partial<Record<AffixStat, number>>;

export const STAT_TEXT: Record<AffixStat, (v: number) => string> = {
    crit: v => `+${v}% critical chance`, lifesteal: v => `${v}% of melee damage heals you`, hp: v => `+${v} maximum health`, speed: v => `+${v}% movement speed`,
    spell: v => `+${v}% spell damage`, thorns: v => `Attackers take ${v} damage`, regen: v => `Regenerate ${v} health per second`, gold: v => `+${v}% gold found`,
    damage: v => `+${v}% damage`, armor: v => `+${v} armor`, cdr: v => `Abilities recharge ${v}% faster`,
};
export const bagText = (b: StatBag) => (Object.keys(b) as AffixStat[]).map(k => STAT_TEXT[k](b[k]!)).join(', ');

// ── Legendary gear ─────────────────────────────────────────────────────────
export interface Legend { title: string; power: Power; slots: ('weapon' | 'armor')[]; }
export const LEGENDS: Record<string, Legend> = {
    wyrmheart: { title: 'Wyrmheart', power: 'fireWave', slots: ['weapon'] },
    tempest: { title: 'the Tempest', power: 'chainHit', slots: ['weapon'] },
    singularity: { title: 'the Singularity', power: 'gravity', slots: ['weapon'] },
    lastword: { title: 'Last Word', power: 'executioner', slots: ['weapon'] },
    nightshade: { title: 'Nightshade', power: 'venom', slots: ['weapon'] },
    starcaller: { title: 'the Starcaller', power: 'starfall', slots: ['weapon', 'armor'] },
    gravebloom: { title: 'Gravebloom', power: 'deathBloom', slots: ['weapon', 'armor'] },
    winterstep: { title: 'Winterstep', power: 'frostDash', slots: ['armor'] },
    twinsoul: { title: 'the Twin Soul', power: 'shadowClone', slots: ['armor'] },
    aegis: { title: 'the Unbroken Aegis', power: 'bulwark', slots: ['armor'] },
    dreamer: { title: 'the Dreamer', power: 'echo', slots: ['armor'] },
    clockmaker: { title: 'the Clockmaker', power: 'overload', slots: ['armor'] },
    spiritguard: { title: 'the Spirit Guard', power: 'orbitals', slots: ['armor'] },
    thunderstride: { title: 'Thunderstride', power: 'stormstep', slots: ['armor'] },
    soulfeast: { title: 'Soulfeast', power: 'reaper', slots: ['weapon', 'armor'] },
    emberwalk: { title: 'Emberwalk', power: 'hazardWalker', slots: ['armor'] },
};

// ── Item sets, recognised by name ──────────────────────────────────────────
export interface ItemSet { name: string; match: RegExp; two: StatBag; full: Power; /** Pieces needed for the full power. */ need?: number; }
export const SETS: Record<string, ItemSet> = {
    phoenix: { name: 'Ashes of the Phoenix', match: /^Phoenix/, two: { spell: 15, regen: 2 }, full: 'phoenix' },
    dragon: { name: 'Dragonlord', match: /^Dragon ?(Scale|scale|Tooth)/, two: { armor: 18 }, full: 'fireWave' },
    celestial: { name: 'Vestments of Heaven', match: /^Celestial|of Stars$/, two: { spell: 12, crit: 6 }, full: 'starfall' },
    shadow: { name: 'The Quiet Dark', match: /^Shadow/, two: { crit: 10 }, full: 'shadowClone' },
    void: { name: 'Hollow Between Worlds', match: /^Void|of the Void$/, two: { cdr: 12 }, full: 'gravity' },
    abyssal: { name: 'Abyssal Hunger', match: /^Abyssal|^Demon Bane/, two: { lifesteal: 5 }, full: 'reaper' },
    titan: { name: 'Titanfall', match: /Titan/, two: { hp: 70 }, full: 'titanblood' },
    serpent: { name: 'The Coiled Serpent', match: /^Serpent/, two: { crit: 6, speed: 5 }, full: 'venom' },
    radiant: { name: 'Dawnbringer', match: /^Radiant|of Light$|of Dawn$/, two: { regen: 4 }, full: 'chainHit' },
    bloodmoon: { name: 'Blood Moon Rite', match: /^Blood Moon/, two: { lifesteal: 6 }, full: 'executioner' },
    gale: { name: 'Heart of the Gale', match: /^Gale Force|^Wind-Step/, two: { speed: 12 }, full: 'stormstep' },
    ebon: { name: 'Ebon Regalia', match: /^Ebon/, two: { damage: 10, armor: 8 }, full: 'berserk' },
    nomad: { name: 'The Long Road', match: /^Nomad/, two: { speed: 8, gold: 25 }, full: 'magnet' },
    gladiator: { name: 'Champion of the Pit', match: /^Gladiator/, two: { damage: 12 }, full: 'berserk' },
    elder: { name: 'Council of Elders', match: /^Elder/, two: { spell: 18 }, full: 'echo' },
    runesteel: { name: 'Runesteel Bastion', match: /^Runesteel/, two: { armor: 14, hp: 30 }, full: 'bulwark' },
    darkwood: { name: 'The Waking Forest', match: /^Darkwood/, two: { thorns: 35 }, full: 'deathBloom' },
    emerald: { name: 'Emerald Fortune', match: /^Emerald/, two: { gold: 50 }, full: 'midas', need: 3 },
    obsidian: { name: 'Heart of the Volcano', match: /^Obsidian/, two: { hp: 45, armor: 6 }, full: 'hazardWalker', need: 3 },
    hunter: { name: 'The Wild Hunt', match: /^Hunter/, two: { crit: 8 }, full: 'volley', need: 3 },
    archmage: { name: 'The Archmage', match: /Archmage|^Robe of Arcane|^Staff of Power|of Intellect$/, two: { spell: 20 }, full: 'overload' },
    wraith: { name: 'Beyond the Veil', match: /^Wraith/, two: { speed: 8, cdr: 6 }, full: 'orbitals', need: 3 },
    ancient: { name: 'Oath of the Ancients', match: /of the Ancient$/, two: { armor: 12 }, full: 'bulwark', need: 3 },
};
const MATERIALS = /^(Ancient|Imperial|Mithril|Dragonglass|Abyssal|Celestial|Relic) /;
export const setNeed = (k: string) => SETS[k].need || 4;
const setCache = new Map<string, string | null>();
/** Which set an item belongs to, ignoring what it is made of. */
export function setOf(name: string): string | null {
    let s = setCache.get(name);
    if (s === undefined) { const base = name.split(',')[0].replace(MATERIALS, ''); s = Object.keys(SETS).find(k => SETS[k].match.test(base)) || null; setCache.set(name, s); }
    return s;
}

// ── Boons: pick one each time you reach a new floor ────────────────────────
export interface Boon { id: string; name: string; patron: string; icon: string; tier: 1 | 2 | 3; max: number; stats?: StatBag; power?: Power; }
export const PATRONS: Record<string, { name: string; color: string; line: string }> = {
    ember: { name: 'The First Ember', color: '#ff7a3a', line: 'Burn brighter.' },
    moon: { name: 'The Listening Moon', color: '#a9b8ff', line: 'I have watched you walk.' },
    thorn: { name: 'The Thorn Mother', color: '#6fd06a', line: 'Everything grows back.' },
    storm: { name: 'The Laughing Storm', color: '#ffe15a', line: 'Faster! Louder!' },
    star: { name: 'The Falling Star', color: '#ff9ae6', line: 'Make a wish, small one.' },
    grave: { name: 'The Patient Grave', color: '#9fe0d0', line: 'There is no hurry.' },
};
const B = (id: string, patron: string, name: string, icon: string, tier: 1 | 2 | 3, max: number, what: { stats?: StatBag; power?: Power }): Boon => ({ id, patron, name, icon, tier, max, ...what });
export const BOONS: Boon[] = [
    B('kindling', 'ember', 'Kindling', '🔥', 1, 5, { stats: { damage: 8 } }), B('hearth', 'ember', 'Hearthglow', '🏮', 1, 4, { stats: { hp: 30 } }), B('wildfire', 'ember', 'Wildfire', '🐉', 3, 1, { power: 'fireWave' }), B('rage', 'ember', 'Burning Rage', '😤', 2, 1, { power: 'berserk' }), B('ashborn', 'ember', 'Ashborn', '🪽', 3, 1, { power: 'phoenix' }),
    B('moonsight', 'moon', 'Moonsight', '🌙', 1, 5, { stats: { crit: 5 } }), B('tidepull', 'moon', 'Tidepull', '🌊', 1, 4, { stats: { cdr: 7 } }), B('twin', 'moon', 'Moon Twin', '👥', 2, 1, { power: 'shadowClone' }), B('mirrored', 'moon', 'Mirrored Words', '🪞', 3, 1, { power: 'echo' }), B('eclipse', 'moon', 'Eclipse', '🌑', 3, 1, { power: 'gravity' }),
    B('bark', 'thorn', 'Barkskin', '🌳', 1, 5, { stats: { armor: 9 } }), B('sap', 'thorn', 'Rising Sap', '🌱', 1, 4, { stats: { regen: 2 } }), B('brambles', 'thorn', 'Brambles', '🌹', 1, 3, { stats: { thorns: 25 } }), B('bloom', 'thorn', 'Death in Bloom', '🌸', 2, 1, { power: 'deathBloom' }), B('nectar', 'thorn', 'Black Nectar', '🐍', 2, 1, { power: 'venom' }),
    B('tailwind', 'storm', 'Tailwind', '🍃', 1, 4, { stats: { speed: 6 } }), B('static', 'storm', 'Static', '⚡', 2, 1, { power: 'chainHit' }), B('footfall', 'storm', 'Thunder Footfall', '👣', 2, 1, { power: 'stormstep' }), B('eye', 'storm', 'Eye of the Storm', '🌀', 2, 1, { power: 'bulwark' }), B('surge', 'storm', 'Surge', '🔋', 3, 1, { power: 'overload' }),
    B('wish', 'star', 'Small Wish', '🌠', 1, 5, { stats: { spell: 10 } }), B('glitter', 'star', 'Glitter', '💰', 1, 3, { stats: { gold: 30 } }), B('starborn', 'star', 'Starborn', '🌟', 3, 1, { power: 'starfall' }), B('orbit', 'star', 'In Orbit', '🪐', 2, 1, { power: 'orbitals' }), B('fortune', 'star', 'Lucky Constellation', '🍀', 2, 1, { power: 'fortune' }),
    B('leech', 'grave', 'Grave Thirst', '🩸', 1, 4, { stats: { lifesteal: 3 } }), B('harvest', 'grave', 'Harvest', '🌾', 2, 1, { power: 'reaper' }), B('verdict', 'grave', 'Final Verdict', '⚖️', 3, 1, { power: 'executioner' }), B('chorus', 'grave', 'Chorus of the Dead', '💀', 3, 1, { power: 'raiseDead' }), B('coldstep', 'grave', 'Cold Footsteps', '❄️', 2, 1, { power: 'frostDash' }),
];
export const boonById = Object.fromEntries(BOONS.map(b => [b.id, b])) as Record<string, Boon>;
export const boonText = (b: Boon) => b.power ? POWERS[b.power] : bagText(b.stats!);
