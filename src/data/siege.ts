/** One night, when something that does not like lights comes up over the edge of town. */
export interface Helper { trade: string; icon: string; /** Seconds between helpings. 0 works all night. */ every: number; does: string; cry: string[]; }
const H = (trade: string, icon: string, every: number, does: string, ...cry: string[]): Helper => ({ trade, icon, every, does, cry });
export const HELPERS: Helper[] = [
    H('baker', '🥖', 7, 'throws bread to whoever is hurt', '“Catch! It is still hot!”', '“Eat! Fight! Chew!”'),
    H('glassblower', '🫙', 0, 'has put thick glass round every lamp'),
    H('cartographer', '🗺️', 0, 'shouts which way they are coming from, early'),
    H('beekeeper', '🐝', 2.6, 'has told the bees', '“Not ME, dears. THEM.”'),
    H('bell-ringer', '🔔', 13, 'rings, and everything stops to listen', '“BONG, if you please!”', '“This one is for my knees!”'),
    H('lamplighter', '🕯️', 0, 'walks from dark lamp to dark lamp'),
    H('kite-maker', '🪁', 8, 'ties kites to them', '“Up you go!”', '“Mind the chimney!”'),
    H('piano tuner', '🎹', 0, 'plays something quick'),
    H('gardener', '🌹', 6, 'asked the roses to be rude', '“Prickle them, my darlings!”'),
    H('clock-mender', '🕰️', 0, 'has made the night run slow'),
    H('puppeteer', '🎭', 0, 'lit a lamp that is not there'),
    H('cheesemonger', '🧀', 9, 'rolls a whole cheese at them', '“FORTY MONTHS OLD! MIND OUT!”', '“There goes my retirement!”'),
    H('stargazer', '🌠', 11, 'knows one that is about to fall', '“Three… two… now!”'),
    H('letter-writer', '✉️', 0, 'put a letter in everyone’s pocket'),
    H('hat-maker', '🎩', 0, 'made the hats out of saucepans'),
];
export const helperOf = (trade: string) => HELPERS.find(h => h.trade === trade) || null;
/** Who comes over the edge, wave by wave, and from how many sides. */
export const WAVES: { small: number; moth: number; tall: number; sides: number; all?: boolean; say: string }[] = [
    { small: 8, moth: 0, tall: 0, sides: 1, say: 'A few, to see if anybody is awake' },
    { small: 10, moth: 4, tall: 0, sides: 2, say: 'Somebody is awake. They have told the others' },
    { small: 9, moth: 4, tall: 2, sides: 2, say: 'Some of them are tall' },
    { small: 13, moth: 6, tall: 2, sides: 3, say: 'From every side there is' },
    { small: 11, moth: 5, tall: 2, sides: 3, all: true, say: 'The Hush itself, come to see what all the light is about' },
];
export const SIEGE_TEXT = 'It is a big bell for such a small town. There is a note tied to the rope, in the bell-ringer’s best handwriting.\n“THE HUSH. It lives under the edge. It does not hate us. It only cannot stand a light left on. If it gets the Hearth, we will all be very quiet for a very long time. RING WHEN READY. WEAR A HAT.”';
export const DAWN_LINES = ['“We did it? We did it! What did we do?”', '“I hit one with a SPOON!”', '“Look. It is morning. It came anyway.”', '“I was not scared. The cat was scared. I was holding the cat.”', '“Nobody go to bed. I am making pancakes.”', '“I have never stayed up for anything before.”', '“They were only cold, I think.”'];
export const siegeMedal = (won: boolean, lamps: number) => !won ? 0 : lamps >= 7 ? 3 : lamps >= 4 ? 2 : 1;
