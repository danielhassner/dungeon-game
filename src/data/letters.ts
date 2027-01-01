/** What you can write on a letter. Only ever these words, in this order of numbers, so nobody has to worry about what a stranger might say. Add to the ends; never move one. */
export const SAYINGS = ['{} ahead', 'Beware of {}', 'Try {}', 'No {} here. I looked', 'I was saved by {}', 'Do not trust {}', '{}? In this dungeon?', 'Thank you, {}', 'Be kind to {}', 'I miss {}', 'Look behind {}', 'Sit down for a moment, by {}', 'Only {} can help you now', 'It gets better after {}', 'I lost to {}. Twice', 'Somebody left {} here for you', 'Remember {}', 'Everybody is a little afraid of {}', 'You are stronger than {}', 'If you see {}, say hello from me', 'I came all this way for {}', 'Praise {}'];
export const WORDS: [string, string[]][] = [
    ['Who', ['a friend', 'the guardian', 'somebody lost', 'the merchant', 'you', 'me', 'an elite', 'a very small ghost', 'Glim', 'Captain Merrow', 'the baker', 'your companions', 'a rival']],
    ['What', ['a chest', 'a mimic', 'treasure', 'a cracked wall', 'a shrine', 'soup', 'an egg', 'a key', 'the stairs', 'a good fish', 'lava', 'ice', 'poison', 'something enormous', 'a rope', 'a lamp', 'a well', 'a riddle', 'the whole sky', 'a nap']],
    ['How', ['rolling', 'running away', 'fire', 'lightning', 'patience', 'courage', 'one more try', 'healing potions', 'reading the floor', 'cooking first', 'looking up', 'going home', 'asking nicely', 'a hard hit', 'keeping your distance', 'getting close']],
    ['Feelings', ['hope', 'home', 'the dark', 'this', 'everything', 'nothing', 'spiders', 'the music', 'Tuesdays', 'falling', 'beginnings', 'the next floor', 'the last door']],
];
export const ALL_WORDS = WORDS.flatMap(w => w[1]);
export const LINKS = ['and then', 'but', 'so', 'in short,', 'also', 'however', 'and yet'];
/** saying, word, and maybe a link, another saying and another word. */
export type Lines = [number, number] | [number, number, number, number, number];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), low = (s: string) => /^(I |If I)/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
const one = (s: number, w: number) => cap(SAYINGS[s].replace('{}', ALL_WORDS[w]));
export const spell = (m: Lines) => m.length === 2 ? `${one(m[0], m[1])}.`.replace('?.', '?') : `${one(m[0], m[1])}${SAYINGS[m[0]].endsWith('?') ? '' : ','} ${LINKS[m[2]]} ${/^(I |Glim|Captain|Tuesdays)/.test(one(m[3], m[4])) ? one(m[3], m[4]) : low(one(m[3], m[4]))}.`.replace('?.', '?');
const int = (v: unknown, n: number) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n;
export const readLines = (v: unknown): Lines | null => Array.isArray(v) && (v.length === 2 || v.length === 5) && int(v[0], SAYINGS.length) && int(v[1], ALL_WORDS.length) && (v.length === 2 || int(v[2], LINKS.length) && int(v[3], SAYINGS.length) && int(v[4], ALL_WORDS.length)) ? v.slice() as Lines : null;
/** What sort of spot a letter was left at, so that it still makes sense on somebody else's floor. */
export const SPOTS = ['anywhere', 'stairs', 'chest', 'guardian', 'shrine', 'edge', 'water', 'well'] as const;
const at = (s: string, w: string): [number, number] => { const a = SAYINGS.indexOf(s), b = ALL_WORDS.indexOf(w); if (a < 0 || b < 0) throw new Error(`${s} ${w}`); return [a, b]; };
/** Left by the people who were here first. Found when nobody else has written anything nearby. */
export const OLD_LETTERS: { name: string; cls: string; spot: number; m: Lines }[] = [
    { name: 'Somebody', cls: 'warrior', spot: 1, m: at('You are stronger than {}', 'the next floor') }, { name: 'Ines', cls: 'ranger', spot: 5, m: [...at('Try {}', 'looking up'), 1, ...at('Beware of {}', 'falling')] }, { name: 'A tired knight', cls: 'paladin', spot: 7, m: at('Sit down for a moment, by {}', 'a well') }, { name: 'Pip', cls: 'rogue', spot: 2, m: [...at('{} ahead', 'a chest'), 1, ...at('Do not trust {}', 'a chest')] },
    { name: 'Nobody', cls: 'warlock', spot: 0, m: at('Everybody is a little afraid of {}', 'the dark') }, { name: 'M.', cls: 'mage', spot: 3, m: [...at('Try {}', 'reading the floor'), 0, ...at('Try {}', 'rolling')] }, { name: 'The one before you', cls: 'wanderer', spot: 3, m: [...at('I lost to {}. Twice', 'the guardian'), 1, ...at('You are stronger than {}', 'me')] }, { name: 'Oswin', cls: 'warrior', spot: 0, m: at('{}? In this dungeon?', 'soup') },
    { name: 'A very small hand', cls: 'rogue', spot: 1, m: at('If you see {}, say hello from me', 'Glim') }, { name: 'Tamsin', cls: 'mage', spot: 4, m: [...at('Remember {}', 'asking nicely'), 2, ...at('Thank you, {}', 'you')] }, { name: 'A cook', cls: 'wanderer', spot: 0, m: at('It gets better after {}', 'cooking first') }, { name: 'Left-handed stranger', cls: 'ranger', spot: 6, m: at('I came all this way for {}', 'a good fish') },
    { name: 'Ruth', cls: 'paladin', spot: 0, m: [...at('I miss {}', 'home'), 6, ...at('{} ahead', 'hope')] }, { name: 'Almost there', cls: 'warlock', spot: 1, m: at('Only {} can help you now', 'one more try') }, { name: 'A bad speller', cls: 'rogue', spot: 2, m: at('No {} here. I looked', 'a mimic') }, { name: 'Somebody’s mother', cls: 'mage', spot: 0, m: at('Be kind to {}', 'somebody lost') },
];
