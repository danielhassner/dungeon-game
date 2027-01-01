import type { StatBag } from './powers';
import { FISH } from './isles';

/** Everything that grows, everything you can make out of it, and what people order. */
export interface Plant { id: string; name: string; icon: string; color: string; /** Lands it grows in, and where to say you can find it. */ lands: string[]; where: string; line: string; }
export const PLANTS: Plant[] = [
    { id: 'mooncap', name: 'Mooncap', icon: '🍄', color: '#b9a4ff', lands: ['garden', 'ruins', 'sewers'], where: 'Moonlit Garden, Overgrown Ruins, Dank Sewers', line: 'Glows brighter when you compliment it.' },
    { id: 'pepper', name: 'Ember Pepper', icon: '🌶️', color: '#ff6a3a', lands: ['magma', 'workshop'], where: 'Magma Chamber, Mechanical Workshop', line: 'Comes with its own small smoke.' },
    { id: 'mint', name: 'Frostmint', icon: '🌿', color: '#8fe8e0', lands: ['frozen', 'spectral'], where: 'Frozen Vault, Spectral Plane', line: 'You can see your breath for an hour. You can see other people’s too.' },
    { id: 'plum', name: 'Starplum', icon: '🫐', color: '#8a8cff', lands: ['astral', 'void'], where: 'Astral Sea, Void Cathedral', line: 'Has a night sky in it instead of a stone.' },
    { id: 'root', name: 'Duskroot', icon: '🥕', color: '#d88a4a', lands: ['crypt', 'prison', 'library'], where: 'Stone Crypt, Obsidian Prison, Forgotten Library', line: 'Grows downwards, and has been further than you have.' },
    { id: 'wheat', name: 'Sunwheat', icon: '🌾', color: '#ffd76a', lands: ['golden', 'haven'], where: 'Golden Treasury, and the Moon Garden in Lanternrest', line: 'Warm to hold, even at midnight.' },
    { id: 'berry', name: 'Cloudberry', icon: '🍓', color: '#ff8ab0', lands: [], where: 'Islands in the sky', line: 'Weighs slightly less than nothing. Keep the lid on.' },
    { id: 'honey', name: 'Sky Honey', icon: '🍯', color: '#ffb83a', lands: [], where: 'Islands in the sky, and the Moon Garden in Lanternrest', line: 'The bees would like it known that they were not asked.' },
];
export const plantById = (id: string) => PLANTS.find(p => p.id === id);
/** What a thing in the larder is called, whether it grew or swam. */
export function larderItem(id: string): { id: string; name: string; icon: string; color: string; fish: boolean } {
    const p = plantById(id); if (p) return { ...p, fish: false }; const f = FISH.find(q => `fish:${q.id}` === id); return { id, name: f?.name || 'Something', icon: '🐟', color: f?.color || '#b8c4d2', fish: true };
}

/** `any` is any fish at all. Three things in the pot, in any order. */
export interface Recipe { id: string; name: string; icon: string; color: string; needs: string[]; stats: StatBag; /** What it does, in words. */ gives: string; /** How the café chalks it up before you have worked it out. */ riddle: string; line: string; price: number; }
const R = (id: string, icon: string, name: string, color: string, needs: string[], stats: StatBag, gives: string, riddle: string, line: string, price = 3): Recipe => ({ id, icon, name, color, needs, stats, gives, riddle, line, price });
export const DISHES: Recipe[] = [
    R('bread', '🍞', 'Warm Bread', '#e0a45a', ['wheat', 'wheat', 'wheat'], { hp: 30 }, '+30 health', 'Three of the same, and all of them are yellow.', 'The whole street turns round.', 2),
    R('soup', '🍲', 'Everybody Soup', '#e88a4a', ['root', 'root', 'any'], { hp: 20, regen: 2 }, '+20 health, +2 health a second', 'Two things from under the floor, and one from above it.', 'There is always enough. Nobody has worked out how.', 2),
    R('tea', '🍵', 'Second-Thought Tea', '#9fe8c0', ['mint', 'mint', 'honey'], { cdr: 12 }, '12% shorter cooldowns', 'Cold twice, then sweet.', 'You were going to say something. Now you will say it better.'),
    R('pie', '🥧', 'Starplum Pie', '#8f7aff', ['plum', 'plum', 'wheat'], { spell: 18 }, '+18% spell damage', 'Two small night skies under a warm roof.', 'Somebody has cut a window in the crust, so the stars can breathe.'),
    R('curry', '🍛', 'The Dragon’s Apology', '#ff6a3a', ['pepper', 'pepper', 'root'], { damage: 16 }, '+16% damage', 'Twice as hot as it needs to be, and then a carrot.', 'You can taste colors. Mostly one.'),
    R('fishcake', '🐟', 'Fish on a Cushion', '#8fc4e8', ['any', 'any', 'wheat'], { armor: 14 }, '+14 armor', 'Two swimmers on a soft bed.', 'They look very comfortable.'),
    R('jam', '🍓', 'Cloud Jam', '#ff8ab0', ['berry', 'berry', 'honey'], { speed: 12 }, '12% faster', 'Two that float and one that sticks.', 'Spread it on anything. Then catch it.'),
    R('stew', '🍄', 'Mooncap Stew', '#b9a4ff', ['mooncap', 'mooncap', 'root'], { crit: 10 }, '+10% critical chance', 'Two that glow, one that digs.', 'You notice things. That painting is crooked. So is that troll.'),
    R('skewer', '🍢', 'Market Skewers', '#e8703a', ['any', 'pepper', 'mint'], { lifesteal: 5 }, '5% life steal', 'Something that swam, something that burns, something that freezes.', 'Hot, then cold, then you want another.'),
    R('pudding', '🍮', 'Gold Pudding', '#ffd75a', ['honey', 'honey', 'wheat'], { gold: 30 }, '+30% gold', 'The bees will be furious, twice.', 'It wobbles like a purse.'),
    R('crumble', '🫐', 'Midnight Crumble', '#6a6ae0', ['plum', 'mooncap', 'wheat'], { spell: 10, crit: 5 }, '+10% spell damage, +5% critical chance', 'A night sky, something to read by, and a roof.', 'Best eaten standing up, in the dark, out of the dish.'),
    R('sorbet', '🍧', 'Brave Sorbet', '#a8f0f0', ['mint', 'berry', 'berry'], { speed: 8, cdr: 6 }, '8% faster, 6% shorter cooldowns', 'One cold thing and two that would rather be elsewhere.', 'Your teeth have asked for the afternoon off.'),
    R('roast', '🍗', 'Sunday Duskroot', '#c8783a', ['root', 'pepper', 'honey'], { damage: 8, hp: 25 }, '+8% damage, +25 health', 'Dig, burn, glaze.', 'It is Sunday as soon as you cut into it.'),
    R('chowder', '🥣', 'The Mayor’s Chowder', '#5ac0a0', ['any', 'mooncap', 'mint'], { thorns: 12, armor: 8 }, '12 thorns, +8 armor', 'A swimmer, a lamp, and a cold shoulder.', 'The Mayor has asked for the recipe, and for an inquiry.'),
    R('cake', '🎂', 'The Cake With Everybody’s Name On', '#ffb3e2', ['berry', 'plum', 'honey'], { hp: 25, damage: 7, spell: 7, speed: 4 }, 'A little of everything good', 'One that floats, one that shines, one that sticks. Somebody is going to cry.', 'You run out of room for names, and bake another.', 5),
];
export const dishById = (id: string) => DISHES.find(d => d.id === id);
/** For when it did not work. It is still food. */
export const GRUEL: Recipe = { id: 'gruel', icon: '🥘', name: 'Grey Stew', color: '#9a968c', needs: [], stats: { hp: 12 }, gives: '+12 health', riddle: '', line: 'It is hot, and that is the nicest thing anybody has said about it.', price: 1 };
/** What three things make, or null for something nobody has a name for. `any` stands for a fish that nothing else wanted. */
export function cook(pot: string[]): Recipe | null {
    if (pot.length !== 3) return null; const k = pot.map(p => p.startsWith('fish:') ? 'any' : p).sort().join(); return DISHES.find(d => [...d.needs].sort().join() === k) || null;
}
/** The café can always manage these, whatever you have learned. */
export const ALWAYS = ['bread', 'soup', 'tea', 'pie'];
export const ORDER_LINES = ['Before I faint, please.', 'I can smell it from here.', 'Same as always.', 'I have been thinking about it since Tuesday.', 'Is it ready? It is fine. Is it ready?', 'My friend said. So I came.', 'Extra of whatever that is.'];
export const THANKS = ['“Oh. Oh, that is good.”', '“I am telling everybody.”', '“Marry me. I mean thank you.”', '“I am going to sit here for an hour.”', '“That is how my mother made it. Better. Do not tell her.”', '“I forgive Tuesday.”'];
export const CAFE_STARS = [0, 7, 12, 17];
