/** Lanternrest: a small town on a floating rock, where everybody you save goes to live. */
export interface Building { id: string; name: string; icon: string; /** People needed before it is built. */ at: number; x: number; y: number; w: number; h: number; desc: string; }
const B = (id: string, icon: string, name: string, at: number, x: number, y: number, w: number, h: number, desc: string): Building => ({ id, icon, name, at, x, y, w, h, desc });
/** x and y are the tile of the top corner. The front faces the camera. */
export const BUILDINGS: Building[] = [
    B('hearth', '🔥', 'The Hearth', 0, 25, 25, 2, 2, 'Rest here. Everyone is made whole.'),
    B('home', '🏠', 'Your House', 0, 30, 15, 3, 2, 'Yours. Nobody is going to tell you where to put the sofa.'),
    B('stall', '🏮', 'Lantern Market', 1, 19, 22, 2, 3, 'A merchant, with better stock than you will find in the dark.'),
    B('workshop', '⚒️', 'The Workshop', 2, 22, 18, 3, 2, 'Craft from monster parts, temper and reforge.'),
    B('garden', '🌿', 'Moon Garden', 4, 28, 18, 3, 2, 'Two healing potions and something for the pot after every guardian.'),
    B('cafe', '☕', 'The Second Helping', 5, 18, 18, 3, 2, 'Cook, eat, or put on the apron and serve half the town.'),
    B('observatory', '🔭', 'The Observatory', 6, 18, 27, 3, 3, 'Read the coming weather, and the daily leaderboard.'),
    B('library', '📚', 'Library of Second Thoughts', 8, 23, 31, 3, 2, 'Change what your abilities evolved into.'),
    B('riftgate', '🌀', 'The Rift Gate', 10, 32, 23, 2, 3, 'A rift trial of your choosing after every guardian.'),
    B('tree', '🌳', 'The Wishing Tree', 13, 30, 30, 3, 3, 'One free boon after every guardian.'),
];
/** Houses go up in this order, one for every two people. */
export const HOUSES = [[15, 22], [32, 19], [19, 33], [34, 28], [16, 25], [27, 34], [35, 23], [26, 15]] as const;
export const nextBuilding = (n: number) => BUILDINGS.find(b => b.at > n) || null;

export const TOWN_LINES = [
    '“I sleep with the shutters open now. Can you believe it?”', '“The stars are below us as well. You stop falling over after a week.”', '“Somebody left a pie on my step. Was it you? It was you.”', '“I still count the exits. There is only sky.”', '“We lit an extra lantern for you.”',
    '“It rained upwards on Tuesday.”', '“I planted beans. They grow sideways here.”', '“If you see my brother down there, tell him the soup is on.”', '“The merchant tried to sell me my own hat.”', '“I had a nightmare about stairs. Then I woke up and there were none. Lovely.”',
    '“You look tired. The Hearth is that way. Sit.”', '“They named a goat after you. Do not read into it.”', '“I used to be afraid of the dark. Now I am only afraid of the goat.”', '“Every time you bring someone home, the island gets a little bigger. I measured.”',
];
export const SWORN_LINES: Record<string, string> = {
    'Wounded Vanguard': '“I built a bridge to the south side. It goes nowhere. It is a very good bridge.”', 'Runic Initiate': '“I sing to the little ones at night. Only the safe verses.”', 'Shadow Strider': '“My shadow does the shopping. Efficient.”', 'Forest Warden': '“Come and see the tree. Go on. It asked about you.”', 'Boneguard Squire': '“Five cups on the shelf. One is yours.”',
};
/** People you find lost in the dungeon. They do not fight. They just want to go home, and yours will do. */
export const FOLK_NAMES = ['Anwen', 'Bexley', 'Corvin', 'Dorrit', 'Elspeth', 'Fennick', 'Gilda', 'Hobb', 'Ilse', 'Jory', 'Kestrel', 'Lark', 'Marrow', 'Nim', 'Odette', 'Pip', 'Quill', 'Rowan', 'Sable', 'Tamsin', 'Umber', 'Vesper', 'Wick', 'Yarrow', 'Zephyrine'];
export const FOLK_TRADES = ['baker', 'glassblower', 'cartographer', 'beekeeper', 'bell-ringer', 'lamplighter', 'kite-maker', 'piano tuner', 'gardener', 'clock-mender', 'puppeteer', 'cheesemonger', 'stargazer', 'letter-writer', 'hat-maker'];
export const LOST_LINES = [
    '“Oh, thank goodness. A person. You are a person?”', '“I came down here after my cat. The cat is fine. The cat left.”', '“I have been sitting very still for four days.”', '“I took a wrong turn at the bakery.”', '“Do you hear the music too? No? Then please hurry.”', '“They said the treasure was guarded. They did not say by what.”',
];
