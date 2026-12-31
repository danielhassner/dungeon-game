import { DIFFICULTIES, TWISTS, type Difficulty } from '../data/classes';

/** Multipliers in force on the current floor. Set by the game, read when monsters are made and when they hit. */
export const rules = { hp: 1, dmg: 1, elites: 1, loot: 1, count: 1, size: 1, speed: 1 };

/** Works the difficulty and any twists into one set of multipliers. */
export function applyRules(d: Difficulty, twists: string[]) {
    Object.assign(rules, { hp: d.hp, dmg: d.dmg, elites: d.elites, loot: d.loot, count: 1, size: 1, speed: 1 });
    const on = (t: keyof typeof TWISTS) => twists.includes(t as string);
    if (on('giants')) { rules.hp *= 1.7; rules.dmg *= 1.2; rules.size = 1.3; rules.count = 0.6; }
    if (on('swarm')) { rules.count = 1.9; rules.hp *= 0.5; }
    if (on('glass')) rules.dmg *= 1.6;
    if (on('quick')) rules.speed = 1.2;
    if (on('court')) { rules.elites *= 5; rules.loot *= 1.3; }
    return rules;
}
export const difficultyOf = (id?: string) => DIFFICULTIES[id || 'normal'] || DIFFICULTIES.normal;
