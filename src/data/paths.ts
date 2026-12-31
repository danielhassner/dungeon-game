import type { RuleMods } from '../engine/rules';
import { pick } from '../engine/iso';
import { rnd, seeded, shuffle } from '../engine/rng';
import { seasonOf, WEATHERS } from './weather';
import { bossFor, isBossDepth, WILDS } from './world';

/** Every way down has a character. `risk` and `gift` are what the signpost shows, 0 to 3. */
export interface PathKind { id: string; icon: string; names: string[]; risk: number; gift: number; good: string; bad: string; mods: RuleMods; }
const K = (id: string, icon: string, risk: number, gift: number, names: string[], good: string, bad: string, mods: RuleMods = {}): PathKind => ({ id, icon, names, risk, gift, good, bad, mods });
export const PATH_KINDS: Record<string, PathKind> = {
    road: K('road', '🪜', 1, 1, ['The Old Stair', 'The Worn Steps', 'The Pilgrim Road'], 'A little of everything', 'Nothing you have not seen'),
    quiet: K('quiet', '🕯️', 0, 0, ['The Quiet Stair', 'The Sleeping Way', 'The Hushed Steps'], 'A fountain, and few monsters', 'Little to win', { count: 0.6, loot: 0.8 }),
    treasure: K('treasure', '💰', 2, 3, ['The Gilded Descent', 'The Dragon’s Pocket', 'The Counting Stair'], 'A vault, extra chests, 40% more gold', 'Twice as many elites', { elites: 2, gold: 1.4, loot: 1.2 }),
    haunted: K('haunted', '👻', 2, 2, ['The Whispering Halls', 'The Long Funeral', 'The Hungry Dark'], 'Twice the monster parts, 15% more experience', 'A third more monsters', { count: 1.35, parts: 2, xp: 1.15 }),
    riddle: K('riddle', '🧩', 1, 2, ['The Riddle Halls', 'The Clockmaker’s Joke', 'The Mirror House'], 'Two puzzles and two hidden rooms', 'You may have to think', { count: 0.9 }),
    hunt: K('hunt', '🏹', 3, 3, ['The Hunting Grounds', 'The Red Trail', 'The Trophy Stair'], 'Elites everywhere, all carrying gear', 'Elites everywhere', { elites: 4.5, parts: 1.5, loot: 1.5 }),
    rift: K('rift', '🌀', 2, 3, ['The Torn Sky', 'The Unstitched Stair', 'The Falling Bridge'], 'Two rifts, each with a gift inside', 'Monsters are 12% tougher', { hp: 1.12 }),
    market: K('market', '🏮', 1, 2, ['The Lantern Market', 'The Midnight Bazaar', 'The Peddlers’ Rest'], 'Three merchants, a well and a shrine', 'Your purse will not survive', { count: 0.85, gold: 0.8 }),
};
export interface Path { kind: string; name: string; biome: string; weather: string; }

const BY_BIOME: Record<string, string> = { crypt: 'of Bones', ruins: 'of Moss', magma: 'of Cinders', frozen: 'of Frost', void: 'of Nothing', golden: 'of Gold', library: 'of Pages', sewers: 'of Drains', workshop: 'of Gears', prison: 'of Chains', spectral: 'of Echoes', garden: 'of Moonlight', astral: 'of Stars' };
/** How risky a path is once its weather is counted, 0 to 3. */
export const pathRisk = (p: Path) => Math.min(3, PATH_KINDS[p.kind].risk + (WEATHERS[p.weather]?.risk === 2 ? 1 : 0));

export const rollWeather = (depth: number) => { const s = seasonOf(depth).sky; let r = rnd() * s.reduce((n, w) => n + w[1], 0); for (const [id, w] of s) if ((r -= w) <= 0) return id; return 'clear'; };
/** The ways down to a floor. The same seed always offers the same choice, and one of them is never more than a mild risk. */
export function pathsTo(seed: string, depth: number): Path[] {
    return seeded(`${seed}:paths:${depth}`, () => {
        const boss = isBossDepth(depth), biomes = shuffle(WILDS), n = boss ? 2 : 3;
        if (depth <= 1) return [{ kind: 'road', name: 'The Forbidden Door', biome: pick(['crypt', 'ruins', 'garden']), weather: pick(['petals', 'clear', 'rain']) }];
        const calm = pick(['road', 'quiet', 'market', 'riddle', 'road']), kinds = [calm, ...shuffle(Object.keys(PATH_KINDS).filter(k => k !== calm && !(boss && (k === 'rift' || k === 'quiet')))).slice(0, n - 1)];
        // The kind one keeps kind weather too.
        const list = kinds.map((kind, i) => { let weather = rollWeather(depth); while (i === 0 && WEATHERS[weather].risk > 1) weather = rollWeather(depth); const biome = boss ? bossFor(depth).biome : biomes[i]; return { kind, biome, weather, name: `${pick(PATH_KINDS[kind].names)} ${BY_BIOME[biome]}` }; });
        return shuffle(list);
    });
}
