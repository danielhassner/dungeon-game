/** What there is to do between the islands around Lanternrest: fish in the sky, fly races, carry soup, and look for ruins. */
export type Shape = 'slim' | 'round' | 'long' | 'ray' | 'star' | 'ghost' | 'boot' | 'grand';
export interface Fish {
    id: string; name: string; shape: Shape; color: string; fin: string; /** How hard it pulls, 1 to 5. */ pull: number; /** How often it bites, compared with the others. */ often: number; /** Span in centimetres. */ size: [number, number]; gold: number;
    where: string; line: string; town?: boolean; lands?: string[]; seasons?: string[]; weather?: string[]; /** Kinds you need in your log before it takes you seriously. */ after?: number; eat: 'heal' | 'haste' | 'ult' | 'power' | 'ward';
}
const F = (id: string, name: string, shape: Shape, color: string, fin: string, pull: number, often: number, size: [number, number], gold: number, eat: Fish['eat'], where: string, line: string, o: Partial<Fish> = {}): Fish => ({ id, name, shape, color, fin, pull, often, size, gold, eat, where, line, ...o });
export const FISH: Fish[] = [
    F('minnow', 'Tin Minnow', 'slim', '#b8c4d2', '#8a98ac', 1, 9, [6, 14], 8, 'heal', 'Anywhere with enough sky.', 'It rattles slightly when you shake it. You should not shake it.'),
    F('bream', 'Button Bream', 'round', '#d8a06a', '#a86a3a', 1, 8, [12, 30], 11, 'heal', 'Anywhere with enough sky.', 'Four holes, and a loose thread. Somebody is missing a coat.'),
    F('trout', 'Cloud Trout', 'slim', '#e8f0fa', '#b4cfe8', 2, 8, [25, 55], 15, 'haste', 'Anywhere with enough sky.', 'Mostly weather. It rained a little on your boots.'),
    F('carp', 'Lantern Carp', 'round', '#ffb04a', '#ff7a3a', 2, 7, [30, 70], 20, 'power', 'Around Lanternrest.', 'It swims up every evening to see who is home.', { town: true }),
    F('petal', 'Petalfin', 'slim', '#ffb3d9', '#ff7ab0', 2, 6, [18, 40], 20, 'heal', 'In spring.', 'It smells of the first warm day, and it knows it.', { seasons: ['spring'] }),
    F('sunny', 'Sunny Jim', 'round', '#ffe27a', '#ffb43a', 2, 6, [20, 44], 20, 'haste', 'In summer.', 'Nothing has ever gone wrong for this fish.', { seasons: ['summer'] }),
    F('leaf', 'Leafback Perch', 'round', '#d8702f', '#a5461f', 3, 6, [20, 50], 22, 'power', 'In autumn.', 'It turns red in autumn and then, very gently, falls off.', { seasons: ['autumn'] }),
    F('pike', 'Frost Pike', 'long', '#a8e0ff', '#6aaee0', 3, 6, [50, 110], 26, 'ward', 'In winter.', 'Long, cold and disappointed in you. Several people said it reminded them of an aunt.', { seasons: ['winter'] }),
    F('mothray', 'Moonlit Ray', 'ray', '#cda8ff', '#8f6ad8', 3, 7, [60, 130], 30, 'ward', 'Islands in the sky of a Moonlit Garden.', 'It came to your lantern. Everybody does, in the end.', { lands: ['garden'] }),
    F('gazer', 'Stargazer', 'star', '#ffe9a0', '#9fc4ff', 3, 7, [20, 36], 32, 'ult', 'Islands in the Astral Sea.', 'Technically a star. It is too polite to correct you.', { lands: ['astral'] }),
    F('glass', 'Glass Eel', 'long', '#c8f4ff', '#e8fdff', 4, 7, [70, 160], 34, 'ward', 'Islands of the Frozen Vault.', 'You can read a book through it. Somebody has.', { lands: ['frozen'] }),
    F('ghost', 'Ghost Herring', 'ghost', '#9ff0ff', '#dffcff', 3, 7, [22, 40], 30, 'ult', 'Islands of the Spectral Plane.', 'It was caught once already, in 1204, and is being very good about it.', { lands: ['spectral'] }),
    F('boot', 'Boot With a Fish in It', 'boot', '#8a6a4a', '#7be08a', 2, 7, [27, 31], 25, 'heal', 'Islands of Overgrown Ruins.', 'The fish pays rent. You have evicted it.', { lands: ['ruins'] }),
    F('thunder', 'Thunder Eel', 'long', '#6a7ae8', '#ffe27a', 4, 8, [80, 170], 38, 'power', 'In rain and storms, anywhere down below.', 'Your hair will lie flat again by Thursday.', { weather: ['rain', 'storm'] }),
    F('fog', 'You Cannot Quite See It', 'ghost', '#c8ccd8', '#a8acbc', 4, 8, [1, 900], 38, 'haste', 'In low cloud.', 'You are almost certain it is a fish.', { weather: ['fog'] }),
    F('koi', 'The Moon’s Koi', 'grand', '#f4f0ff', '#ffd75a', 4, 1.6, [60, 90], 70, 'ult', 'Around Lanternrest, now and then.', 'There are two moons tonight. One of them is upset.', { town: true }),
    F('mayor', 'The Mayor', 'grand', '#5a8a7a', '#ffd75a', 5, 2, [198, 204], 160, 'ult', 'Around Lanternrest, for people who have met ten kinds of fish.', 'It won the last election by a wide margin. It has a small gold chain, and some questions about the bins.', { town: true, after: 10 }),
];
export const fishById = (id: string) => FISH.find(f => f.id === id)!;
/** What can bite here and now. */
export const biting = (o: { town: boolean; land: string; season: string; weather: string; kinds: number }) => FISH.filter(f => (!f.town || o.town) && (!f.lands || !o.town && f.lands.includes(o.land)) && (!f.seasons || f.seasons.includes(o.season)) && (!f.weather || !o.town && f.weather.includes(o.weather)) && o.kinds >= (f.after || 0));
export const JUNK = ['A left glove. It waves.', 'Somebody’s washing. It is still warm.', 'A very small umbrella, already open.', 'A note: “STOP FISHING FOR MY NOTES.”', 'Half a bagpipe. You let it go, for everyone’s sake.'];

// ── Extra islands ──────────────────────────────────────────────────────────
export const LANDING = { id: 'landing', name: 'Merrow’s Landing', a: 1.05, r: 3.2, look: 'astral' }, GATE = { id: 'gate', name: 'The Place on the Map', a: 3.67, r: 2.8, look: 'ruins' };

// ── Ring races ─────────────────────────────────────────────────────────────
export interface Course { id: string; name: string; icon: string; desc: string; rings: number; /** How far round the town it goes, in radians, and how much it swings in and out. */ sweep: number; swing: number; waves: number; clouds: number; reward: string; }
export const COURSES: Course[] = [
    { id: 'ribbon', name: 'The Ribbon', icon: '🎀', desc: 'Half way round, nice and wide. For people who say they do not race.', rings: 9, sweep: 3.1, swing: 0.5, waves: 1, clouds: 0, reward: 'A map piece' },
    { id: 'lantern', name: 'The Long Lantern', icon: '🏮', desc: 'All the way round Lanternrest. People will wave. Do not wave back.', rings: 18, sweep: 6.1, swing: 1.3, waves: 4, clouds: 3, reward: 'A map piece' },
    { id: 'comet', name: 'The Comet', icon: '☄️', desc: 'Out past the islands and back in again, through weather that has been told you are coming.', rings: 25, sweep: 6.1, swing: 4.3, waves: 6, clouds: 9, reward: 'A map piece' },
];
export const MEDALS = ['', '🥉', '🥈', '🥇'], MEDAL_NAME = ['', 'Bronze', 'Silver', 'Gold'];
/** Seconds for gold and silver, worked out from how long the course really is. */
export const par = (length: number): [number, number] => [length / 430 * 1.04 + 0.5, length / 430 * 1.2 + 1];

// ── Hidden ruins ───────────────────────────────────────────────────────────
/**
 * Drawn as letters. . ground, # wall, S where you arrive, L a cold lamp, a b c d bridges that grow once every lamp on their list
 * is lit, A tiles that are there and B tiles that are not until somebody pulls a lever (T), M a guard, E a tougher guard,
 * C a chest, t a stone with writing on it, 1 to 9 pairs of updrafts (the first of each pair can be asleep), X what you came for.
 */
export interface Ruin { id: string; name: string; icon: string; land: string; song: string; weather: string; foes: string[]; map: string[]; /** Which lamps, in reading order, each bridge or wind is waiting for. */ needs: Record<string, number[]>; tablets: string[]; intro: string; prize: string; gives: string; done: string; }
export const PIECES = 3;
export const RUINS: Ruin[] = [
    {
        id: 'belfry', name: 'The Drowned Belfry', icon: '🔔', land: 'spectral', song: 'spectral', weather: 'clear', foes: ['Phantasm', 'Banshee', 'Wraith'],
        intro: 'It rang for everyone who was lost. Then it got lost. Light the lamps: the bridges remember where they were.',
        map: [
            '                          ',
            '         ######           ',
            '        #......#          ',
            '        #..X...#          ',
            '        #...t..#          ',
            '        #......#          ',
            '         #.cc.#           ',
            '           cc             ',
            '           cc             ',
            '  .....  ......   .....   ',
            ' ..L.M.bb......bb..M.C..  ',
            ' ......bb..E...bb....L..  ',
            '  .....  ..t...   .....   ',
            '          ....            ',
            '           aa             ',
            '           aa             ',
            '         ......           ',
            '        ...L....          ',
            '        ..M...M.          ',
            '         ......           ',
            '           ..             ',
            '          ....            ',
            '         ..S...           ',
            '         ...t..           ',
            '          ....            ',
            '                          ',
        ], needs: { a: [2], b: [2], c: [0, 1] },
        tablets: ['HERE THE BELL KEEPER LOOKED UP, AND SAW THE TOWER LEAVE.', 'THREE LAMPS FOR THREE BRIDGES. WE ALWAYS MEANT TO WRITE DOWN WHICH.', 'IT RINGS FOR YOU TOO. IT ALWAYS DID. YOU WERE UNDERNEATH.'],
        prize: 'The Quiet Bell', gives: 'Once in every run, when you would fall, it rings and you stand back up.', done: 'You lift it. It is the size of a pear, and it makes no sound at all, in a way that everybody can hear.',
    },
    {
        id: 'weather', name: 'The Weather House', icon: '🌬️', land: 'garden', song: 'garden', weather: 'petals', foes: ['Dream Moth', 'Thornling', 'Star Jelly'],
        intro: 'Winds were kept here, and let out on Sundays. Most of them are asleep. A lamp will wake the one it was lit for.',
        map: [
            '                            ',
            '   ..2..          ..2..     ',
            '  ...L...        ..M....    ',
            '  .M...1.        .4..L..    ',
            '  ...t...        .....3.    ',
            '   .....          .....     ',
            '                            ',
            '                            ',
            '           #####            ',
            '          #.....#           ',
            '          #..X..#           ',
            '          #.....#           ',
            '          #..t..#           ',
            '           .....            ',
            '           ..5..            ',
            '                            ',
            '                            ',
            '                            ',
            '   .....         ......     ',
            '  ..C....       ...M..3.    ',
            '  .M..5..       ..E.....    ',
            '  ....4..       ...L....    ',
            '   .....         ......     ',
            '           .....            ',
            '          ...1...           ',
            '          ..S.t..           ',
            '           .....            ',
            '                            ',
        ], needs: { 2: [0], 3: [1], 4: [2], 5: [0, 1, 2] },
        tablets: ['THE NORTH WIND LIKES TO BE ASKED. THE OTHERS JUST LIKE TO BE ASKED NICELY.', 'IF YOU FALL, IT IS BECAUSE YOU ARE EARLY. WAIT FOR THE WIND.', 'PLEASE CLOSE THE WINDOWS WHEN YOU LEAVE. — THE LAST KEEPER'],
        prize: 'The Wind’s Address', gives: 'You stay in the air half as long again, everywhere, for good.', done: 'A small card, warm, in handwriting that will not hold still. On the back it says: any time.',
    },
    {
        id: 'mill', name: 'The Star Mill', icon: '⚙️', land: 'astral', song: 'astral', weather: 'clear', foes: ['Astral Sentinel', 'Star Jelly', 'Clockwork Soldier'],
        intro: 'It ground old stars into new ones. The floor still turns. Every lever moves every floor, so think before you pull.',
        map: [
            '                          ',
            '       ######             ',
            '      #......#            ',
            '      #..X...BBBB.....    ',
            '      #....t.BBBB..T..    ',
            '      #......#   ..M..    ',
            '       ######    .....    ',
            '                  BB      ',
            '                  BB      ',
            '   .....         ......   ',
            '  ..T.L.AAAAAAAAA..E.T.   ',
            '  ..M...AAAAAAAAA....L.   ',
            '   .....         ......   ',
            '    BB            AA      ',
            '    BB            AA      ',
            '    BB            AA      ',
            '   .....         .....    ',
            '  ......aaaaaaaaa..M...   ',
            '  ..T.C.aaaaaaaaa..T...   ',
            '  ......   ......t....    ',
            '   AAA     ......         ',
            '    AA      BB            ',
            '    AAAAAA..BB..          ',
            '    AAAAAA..S..L          ',
            '          .t..T.          ',
            '                          ',
        ], needs: { a: [2] },
        tablets: ['A STAR IS ONLY A LAMP THAT SOMEBODY LEFT ON FOR A VERY LONG TIME.', 'PULL ONCE TO GO. PULL TWICE TO STAY. PULL THREE TIMES AND HE WILL COME DOWN AND SHOUT.', 'THE CALF WILL NOT LEAVE. IT IS WAITING FOR SOMEONE TO SAY THAT WORK IS OVER.'],
        prize: 'Lull, the sky whale', gives: 'A whale calf to ride. It flies further than anything else alive.', done: 'You say that work is over. Something enormous lets out a breath. Then something smaller, behind it, swims out through the wall.',
    },
];
/** Lands further out are drawn the same way, and add themselves here. */
export const FAR: Ruin[] = []; export const ruinById = (id: string) => RUINS.find(r => r.id === id) || FAR.find(r => r.id === id)!;

// ── The skipper’s list ─────────────────────────────────────────────────────
export type JobGoal = 'catch' | 'below' | 'kinds' | 'carry' | 'race' | 'silver' | 'ruins';
export interface Job { title: string; goal: JobGoal; n: number; id?: string; /** Islands a delivery has to reach, and how long it keeps. */ stops?: string[]; secs?: number; ask: string; line: string; done: string; embers: number; gift?: string; map?: number; }
export const SKIPPER = { name: 'Captain Merrow', color: '#4a7ab8', hello: '“Merrow. Captain. I had a ship once, and it went up. So I came up after it. Do you fish? You have the look of somebody who has never been disappointed by a fish.”' };
export const JOBS: Job[] = [
    { title: 'Three for the pot', goal: 'catch', n: 3, ask: '“There is a jetty just there, and there is nothing under it. That is where the fish are. Catch me three of anything.”', line: 'Catch 3 fish', done: '“Three! Look at them. That one is mostly buttons. You are a natural, or they are idiots.”', embers: 5, map: 1 },
    { title: 'A jar of moonlight', goal: 'carry', n: 1, stops: ['pond'], secs: 22, ask: '“This has to get to the Falling Pond before it goes off. Moonlight keeps for about half a minute once it is in a jar. Do not ask who measured.”', line: 'Fly the jar to the Falling Pond in time', done: '“Did it still glow? Good. The pond gets low, this time of year. We top it up.”', embers: 6, gift: 'moonjar' },
    { title: 'Nobody said race', goal: 'race', n: 1, id: 'ribbon', ask: '“See the post with the ribbons on, by the edge of town? Fly the short course for me. It is not a race. I will be timing it, but it is not a race.”', line: 'Finish The Ribbon at the Wind Post', done: '“I told everybody it was a race.”', embers: 6, map: 1 },
    { title: 'The place on the map', goal: 'ruins', n: 1, ask: '“Bottles come up on the line, and there are maps in them. Torn ones. Three pieces make a place, and the place is near here. I am too old to go, and too curious to leave it alone.”', line: 'Put a map together and finish the ruin it leads to', done: '“So it was all still there. And the lamps lit? All of them? ...Good. That is good. Give me a minute.”', embers: 10, gift: 'seamap' },
    { title: 'Stranger waters', goal: 'below', n: 2, ask: '“The best ones never come up here. Some of those islands down in the dungeon have a jetty. I built them. Do not ask me when I was there.”', line: 'Catch 2 fish on islands inside the dungeon', done: '“I have not seen one of those since my ship was the right way up.”', embers: 8, gift: 'nets' },
    { title: 'All right, it is a race', goal: 'silver', n: 1, id: 'lantern', ask: '“The Long Lantern. All the way round. The baker holds the record and he is unbearable about it. Silver or better. Please.”', line: 'Win silver or gold on The Long Lantern', done: '“He has gone home. He says he has a headache. This is the best day of my life.”', embers: 10, map: 1 },
    { title: 'Soup for everyone', goal: 'carry', n: 1, stops: ['orchard', 'chimes', 'wreck'], secs: 54, ask: '“Three bowls, three islands, one pair of hands. There are people out there fixing things who have not eaten. It has to be hot. That is what makes it soup.”', line: 'Bring soup to the Orchard, Chime Rock and the Ship before it goes cold', done: '“They sent the bowls back with flowers in. I am not crying, I am a sailor.”', embers: 10, gift: 'soupstove' },
    { title: 'A full net', goal: 'kinds', n: 9, ask: '“There are seventeen kinds of fish in the sky. I have met sixteen. Show me that you know nine, and I will tell you about the last one.”', line: 'Have 9 kinds of fish in your log', done: '“The last one is called the Mayor. It will not bite until it has heard of you. One more kind should do it.”', embers: 12, gift: 'bigfish' },
    { title: 'Every light', goal: 'ruins', n: 3, ask: '“There are three places on the map. You know that by now. I do not think they should be dark. Do you?”', line: 'Finish all three hidden ruins', done: '“I can see them from the landing now, at night. Three little lights. My ship used to look like that from the shore.”', embers: 20, gift: 'telescope' },
    { title: 'One lap, with weather', goal: 'silver', n: 1, id: 'comet', ask: '“Last thing on the list. The Comet. I flew it once, when I was young, in a boat. I came second. There was nobody else. Go and be quicker than me.”', line: 'Win silver or gold on The Comet', done: '“That is the list. That is all of it. I do not have another one. ...Would you come and fish anyway? There is a second stool. There has always been a second stool.”', embers: 30, gift: 'wheel' },
];
