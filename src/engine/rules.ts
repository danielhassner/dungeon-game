import { DIFFICULTIES, TWISTS, type Difficulty } from '../data/classes';

/** Multipliers in force on the current floor. Set by the game, read when monsters are made and when they hit. */
export const rules = { hp: 1, dmg: 1, elites: 1, loot: 1, count: 1, size: 1, speed: 1, foeSpeed: 1, gold: 1, xp: 1, parts: 1, heal: 1, ult: 1 };
export type RuleMods = Partial<typeof rules>;

/** Works the difficulty, any twists, and the floor's season, weather and path into one set of multipliers. */
export function applyRules(d: Difficulty, twists: string[], mods: (RuleMods | undefined)[] = []) {
    Object.assign(rules, { hp: d.hp, dmg: d.dmg, elites: d.elites, loot: d.loot, count: 1, size: 1, speed: 1, foeSpeed: 1, gold: 1, xp: 1, parts: 1, heal: 1, ult: 1 });
    const on = (t: keyof typeof TWISTS) => twists.includes(t as string);
    if (on('giants')) { rules.hp *= 1.7; rules.dmg *= 1.2; rules.size = 1.3; rules.count = 0.6; }
    if (on('swarm')) { rules.count = 1.9; rules.hp *= 0.5; }
    if (on('glass')) rules.dmg *= 1.6;
    if (on('quick')) rules.speed = 1.2;
    if (on('court')) { rules.elites *= 5; rules.loot *= 1.3; }
    for (const m of mods) for (const k in m) rules[k as keyof RuleMods] *= m[k as keyof RuleMods]!;
    return rules;
}
export const difficultyOf = (id?: string) => DIFFICULTIES[id || 'normal'] || DIFFICULTIES.normal;
