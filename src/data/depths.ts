/** What the dungeon is made of besides rooms: its plans, its great places, its traps, its errands and the things that hunt in it. */
export type PlanId = 'halls' | 'chasm' | 'well' | 'nave' | 'cloister' | 'warren';
export interface PlanDef { name: string; weight: number; /** The first floor it can turn up on. */ from: number; /** Needs the middle of the map, so never with a guardian. */ big?: boolean; line: string; }
export const PLANS: Record<PlanId, PlanDef> = {
    halls: { name: 'Old halls', weight: 3, from: 1, line: '' },
    chasm: { name: 'The split', weight: 3, from: 2, line: 'The floor is torn in two. Somebody has put planks across.' },
    warren: { name: 'A warren', weight: 2, from: 2, line: 'Nobody built this. Something dug it.' },
    cloister: { name: 'The cloister', weight: 2, from: 2, line: 'Every room is the same size. That is not as comforting as it sounds.' },
    well: { name: 'The round hall', weight: 2, from: 2, big: true, line: 'There is a great round hole in the middle of this floor, and a wind coming up it.' },
    nave: { name: 'The long nave', weight: 2, from: 3, big: true, line: 'It was a church, once. Nobody remembers what for.' },
};

/** One great place on most floors. Each can be used once. */
export interface Landmark { id: string; biome: string; name: string; icon: string; title: string; text: string; /** What you can do about it. */ acts: { id: string; label: string }[]; glow: string; }
const L = (id: string, biome: string, icon: string, name: string, glow: string, title: string, text: string, ...acts: [string, string][]): Landmark => ({ id, biome, icon, name, glow, title, text, acts: acts.map(([i, label]) => ({ id: i, label })) });
export const LANDMARKS: Landmark[] = [
    L('king', 'crypt', '⚰️', 'The Sleeping King', '#ffc98a', 'THE SLEEPING KING', 'He has a stone blanket, a stone dog, and a real sword. Around the walls stand a great many of his friends, and none of them are made of stone.', ['rob', 'Take the sword (they will wake up)'], ['tuck', 'Straighten his blanket']),
    L('hearttree', 'ruins', '🌳', 'The Heart Tree', '#baff8a', 'THE HEART TREE', 'It has grown around a door, a cart and most of a knight. Two sorts of fruit hang from it: red and warm, or blue and humming.', ['red', 'Eat the red fruit (health for the rest of the floor)'], ['blue', 'Eat the blue fruit (spells come back faster, this floor)']),
    L('forge', 'magma', '🔨', 'The Forge That Dreams', '#ff8a3a', 'THE FORGE THAT DREAMS', 'The hammer goes up and down on its own, very gently, the way a dog’s legs move when it is asleep. There is a space on the anvil the shape of what you are holding.', ['blade', 'Put your weapon on the anvil'], ['leave', 'Let it sleep']),
    L('thaw', 'frozen', '🧊', 'Somebody in the Ice', '#a5e4ff', 'SOMEBODY IN THE ICE', 'A knight, mid-shout, with one arm up. They have been about to say something for three hundred years.', ['free', 'Break the ice']),
    L('choir', 'void', '🕳️', 'The Hole That Sings', '#c08aff', 'THE HOLE THAT SINGS', 'A perfectly round nothing, and out of it, very quietly, your own voice, singing something you have not learned yet.', ['sing', 'Sing back (a boon, for a third of everybody’s health)'], ['hush', 'Put a finger to your lips']),
    L('scales', 'golden', '⚖️', 'The Scales of Maybe', '#ffd75a', 'THE SCALES OF MAYBE', 'Two gold pans, each big enough to sit in. “PUT IN WHAT YOU CAN SPARE,” says the plaque. “WE WILL PUT IN WHAT WE THINK OF IT.”', ['small', 'Put in a handful of gold'], ['large', 'Put in half of everything'], ['leave', 'Keep your money']),
    L('book', 'library', '📖', 'The Unfinished Book', '#ffd9a0', 'THE UNFINISHED BOOK', 'It is as tall as you are. The last line on the page says: “…and when the door opened, there, at last, was”. The ink is wet. There is a pen.', ['gold', '“…a room full of gold.”'], ['friend', '“…somebody they had missed.”'], ['dragon', '“…a monster, and a good one.”']),
    L('drain', 'sewers', '🚰', 'The Great Plug', '#9dffa8', 'THE GREAT PLUG', 'A plug the size of a cartwheel, on a chain as thick as your arm. Everything green on this floor is here because nobody has ever pulled it.', ['pull', 'Pull the plug'], ['leave', 'Think of the rats']),
    L('engine', 'workshop', '⚙️', 'The Patient Engine', '#ffb273', 'THE PATIENT ENGINE', 'Every trap on this floor runs off one machine, and it has been waiting a very long time for somebody to ask it nicely.', ['ask', 'Ask it nicely (the traps here stop minding you)'], ['rev', 'Ask it to hurry up (everybody moves faster, and so do they)']),
    L('cells', 'prison', '⛓️', 'The Long Cell', '#ff8f6b', 'THE LONG CELL', 'Three doors and one key that will break when you use it. Behind the first, somebody is humming. Behind the second, something is breathing. Behind the third there is no sound at all.', ['hum', 'The one who hums'], ['breathe', 'The one who breathes'], ['silent', 'The silent one']),
    L('ball', 'spectral', '💃', 'The Last Waltz', '#8df0ff', 'THE LAST WALTZ', 'Four pairs of ghosts, turning. None of them will look at you. One of them has held out a hand, just in case.', ['dance', 'Take the hand'], ['clap', 'Applaud, and mean it']),
    L('pool', 'garden', '🌕', 'The Moon’s Other Half', '#dfffe9', 'THE MOON’S OTHER HALF', 'There is a moon in this pool. You look up. There is no moon up there.', ['look', 'Look into it (see the whole floor)'], ['drink', 'Drink some of it']),
    L('star', 'astral', '🌠', 'A Star That Fell', '#fff0b0', 'A STAR THAT FELL', 'It is about the size of a cow, and still warm. It would like to go home. It does not say so. You just know.', ['throw', 'Help it back up'], ['keep', 'Warm your hands on it']),
];
export const landmarkFor = (biome: string) => LANDMARKS.find(l => l.biome === biome) || null;

export type TrapKind = 'jet' | 'saw' | 'darts' | 'boulder' | 'bell' | 'ambush';
export const TRAPS: Record<TrapKind, { from: number; weight: number }> = { jet: { from: 2, weight: 3 }, saw: { from: 1, weight: 3 }, darts: { from: 1, weight: 3 }, boulder: { from: 4, weight: 1.6 }, bell: { from: 3, weight: 1.4 }, ambush: { from: 3, weight: 2 } };

/** Something worth doing on a floor that nobody asked you to do. */
export type DeedKind = 'braziers' | 'idols' | 'nests' | 'hunter' | 'wisps' | 'vigil';
export interface Deed { kind: DeedKind; need: number; got: number; known?: boolean; done?: boolean; who?: string; /** Seconds since it was found. */ age?: number; t?: number; }
export interface DeedDef { icon: string; name: string; weight: number; from: number; find: string; line: string; end: string; }
export const DEEDS: Record<DeedKind, DeedDef> = {
    braziers: { icon: '🔥', name: 'The Cold Braziers', weight: 3, from: 2, find: 'Somebody used to keep these lit', line: 'Light the cold braziers', end: 'The whole floor remembers what warm was' },
    idols: { icon: '🗿', name: 'The Grudge Stones', weight: 2.4, from: 2, find: 'While they stand, everything here hits harder', line: 'Push over the grudge stones', end: 'The grudge is forgotten. So is whose it was' },
    nests: { icon: '🥚', name: 'The Brood', weight: 2, from: 3, find: 'They will keep coming until the nests are gone', line: 'Burn out the nests', end: 'Nothing else is going to hatch down here' },
    hunter: { icon: '🎯', name: 'The Hunter', weight: 2.4, from: 4, find: 'Something on this floor knows your name', line: 'Hunt it before it hunts you', end: 'It put up a better fight than most' },
    wisps: { icon: '🫧', name: 'The Lost Wisps', weight: 2.4, from: 2, find: 'A small light, a long way from home', line: 'Gather the lost wisps', end: 'They dance around you twice, and go up like sparks' },
    vigil: { icon: '🕯️', name: 'The Vigil', weight: 2, from: 3, find: 'A ring of candles, and a job somebody did not finish', line: 'Keep the candle burning', end: 'The candle is still lit. That was the whole job' },
};

/** The ones with names. They roam, they remember, and they carry something good. */
export interface Hunter { id: string; name: string; title: string; base: string; color: string; size: number; hp: number; dmg: number; spd: number; intro: string; }
const H = (id: string, name: string, title: string, base: string, color: string, size: number, hp: number, dmg: number, spd: number, intro: string): Hunter => ({ id, name, title, base, color, size, hp, dmg, spd, intro });
export const HUNTERS: Hunter[] = [
    H('grist', 'Old Grist', 'Who Eats the Lost', 'Ogre', '#c9a06a', 1.9, 5, 1.1, 1.15, '“Smelled you on the stairs.”'),
    H('sister', 'Sister Needle', 'Forty Years a Seamstress', 'Giant Spider', '#d94f7a', 1.75, 4.4, 1.15, 1.2, '“Hold still, dear. This will only take a stitch.”'),
    H('kettle', 'Kettle', 'Overdue for Service', 'Clockwork Soldier', '#ffb13a', 1.7, 5, 1.15, 1.2, 'It whistles. It has been boiling for ninety years.'),
    H('verity', 'Verity Pale', 'The Bride on the Landing', 'Banshee', '#dff5ff', 1.6, 4, 1.2, 1.15, '“You are late. Everybody is always late.”'),
    H('mister', 'Mister Hush', 'Who Comes When You Stop Talking', 'Shadow Guard', '#4a3d72', 1.65, 4.6, 1.2, 1.25, 'He puts one finger to where his lips would be.'),
    H('candle', 'The Candle Thief', 'Likes It Better Dark', 'Void Reaver', '#ff7ad0', 1.6, 4.2, 1.2, 1.2, '“You will not be needing that light.”'),
    H('granny', 'Granny Root', 'Has Not Forgiven the Axe', 'Thornling', '#a8d05a', 1.9, 5, 1.1, 1.1, 'She has your footprints in a jar.'),
    H('toll', 'The Toll Keeper', 'Exact Change Only', 'Gold Golem', '#ffe27a', 1.75, 5.4, 1.15, 1.2, '“ONE HEAD. PER HEAD.”'),
];
export const hunterById = (id?: string) => HUNTERS.find(h => h.id === id) || null;

/** How a guardian turns its own floor against you: which tiles go, and what they turn into. */
export type Pattern = 'rim' | 'heart' | 'stripes' | 'checks' | 'cross';
export const STAGES: Record<number, { hazard: 1 | 2 | 3 | 4; patterns: Pattern[]; line: string }> = {
    0: { hazard: 3, patterns: ['rim', 'cross'], line: 'The graves are opening!' }, 1: { hazard: 1, patterns: ['rim', 'stripes', 'heart'], line: 'The floor is melting!' },
    2: { hazard: 4, patterns: ['checks', 'stripes'], line: 'He is tearing out the pages!' }, 3: { hazard: 4, patterns: ['checks', 'cross', 'rim', 'heart'], line: 'The floor is forgetting to be there!' }, 4: { hazard: 4, patterns: ['stripes', 'heart', 'checks'], line: 'The sky is coming through!' },
};
export const inPattern = (p: Pattern, x: number, y: number) => { const d = Math.hypot(x, y), m = (a: number, n: number) => ((a % n) + n) % n; return p === 'rim' ? d > 4.1 : p === 'heart' ? d < 3.1 : p === 'cross' ? Math.abs(x) > 1 && Math.abs(y) > 1 && d > 2 : p === 'stripes' ? m(x + y, 5) < 2 : m(Math.floor((x + 20) / 2) + Math.floor((y + 20) / 2), 2) === 0; };
