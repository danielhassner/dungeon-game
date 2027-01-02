/** Your own house in Lanternrest: rooms, and everything you can put in them. */
export interface RoomDef { id: string; name: string; cost: number; /** Top corner and size, in tiles of the house. */ x: number; y: number; w: number; h: number; desc: string; skin: [string, string]; }
export const ROOMS: RoomDef[] = [
    { id: 'hall', name: 'The Big Room', cost: 0, x: 10, y: 10, w: 8, h: 7, desc: 'Where everybody ends up.', skin: ['library', 'haven'] },
    { id: 'bed', name: 'The Quiet Room', cost: 30, x: 10, y: 3, w: 6, h: 6, desc: 'Upstairs, except that it is not up.', skin: ['void', 'void'] },
    { id: 'glass', name: 'The Glasshouse', cost: 45, x: 3, y: 10, w: 6, h: 6, desc: 'It rains in here if you ask politely.', skin: ['garden', 'garden'] },
    { id: 'show', name: 'The Long Gallery', cost: 60, x: 19, y: 10, w: 7, h: 5, desc: 'For things you want people to ask about.', skin: ['golden', 'golden'] },
];
/** Floor tiles that join two rooms, and have to stay clear. */
export const JOINS: { room: string; x: number; y: number }[] = [{ room: 'bed', x: 12, y: 9 }, { room: 'glass', x: 9, y: 13 }, { room: 'show', x: 18, y: 12 }];
export const DOORMAT = { x: 13, y: 16 };
export const SKINS: Record<string, [string, string]> = {
    library: ['Old oak', 'Panelled'], haven: ['Lawn', 'Cottage'], crypt: ['Flagstones', 'Dungeon'], golden: ['Gilded', 'Gilded'], garden: ['Moss', 'Ivy'], ruins: ['Mossy stone', 'Ruined, on purpose'], frozen: ['Ice', 'Frosted'], void: ['Midnight', 'Midnight'], astral: ['Starlit', 'Starlit'], spectral: ['Mist', 'Mist'], workshop: ['Copper', 'Copper'], magma: ['Embers', 'Embers'], sewers: ['Questionable', 'Questionable'], prison: ['Obsidian', 'Obsidian'],
};

export type Use = 'sleep' | 'music' | 'mirror' | 'read' | 'tank' | 'clock' | 'globe' | 'sit' | 'pet' | 'piano' | 'stove' | 'scope' | 'look' | 'nest' | 'paint';
export interface Furniture { id: string; name: string; icon: string; /** Price in embers, or null if it has to be earned. */ cost: number | null; w: number; h: number; /** Lies flat, so you can walk on it and stand things on it. */ flat?: boolean; light?: [string, number]; use?: Use; desc: string; }
const P = (id: string, icon: string, name: string, cost: number | null, desc: string, o: Partial<Furniture> = {}): Furniture => ({ id, icon, name, cost, w: 1, h: 1, desc, ...o });
export const FURNITURE: Furniture[] = [
    P('bed', '🛏️', 'A bed with an opinion', 10, 'Sleep once after every guardian: everyone is healed and warded, and you dream. The cosier the house, the better the dream.', { w: 2, use: 'sleep' }),
    P('fireplace', '🔥', 'Small fireplace', 10, 'It crackles when you tell a good story.', { light: ['#ff9a3a', 340] }),
    P('rug', '🟥', 'Red rug', 4, 'It really ties the dungeon together.', { w: 2, h: 2, flat: true }),
    P('moonrug', '🌙', 'Moon rug', 6, 'Soft as the far side.', { w: 2, h: 2, flat: true }),
    P('runner', '🟦', 'Hall runner', 3, 'It does not run. It is a good listener.', { w: 2, flat: true }),
    P('table', '🪵', 'Round table', 5, 'Nobody sits at the head of it. There have been arguments about that.'),
    P('tea', '🫖', 'Tea for two', 6, 'Still warm. Nobody admits to making it.'),
    P('chair', '🪑', 'Kitchen chair', 2, 'Three good legs and one with character.', { use: 'sit' }),
    P('sofa', '🛋️', 'The good sofa', 9, 'Guests only. You are a guest.', { w: 2, use: 'sit' }),
    P('lamp', '💡', 'Standing lamp', 4, 'A firefly volunteered.', { light: ['#ffd98a', 260] }),
    P('candles', '🕯️', 'Too many candles', 3, 'That is the correct amount.', { light: ['#ffb35a', 180] }),
    P('shelf', '📚', 'Bookshelf', 8, 'Take one down and open it anywhere.', { use: 'read' }),
    P('music', '📻', 'Gramophone', 12, 'Plays any song you have heard, for as long as you are home.', { use: 'music' }),
    P('piano', '🎹', 'Upright piano', 15, 'It has never once been played by a ghost. It wanted you to know.', { w: 2, use: 'piano' }),
    P('mirror', '🪞', 'Tall mirror', 10, 'Change the colour you wear.', { use: 'mirror' }),
    P('tank', '🐠', 'Sky tank', 14, 'Every kind of fish you have caught swims in it. None of them are wet.', { w: 2, light: ['#7fc8ff', 220], use: 'tank' }),
    P('clock', '🕰️', 'Grandmother clock', 8, 'The grandfather left. She is happier.', { use: 'clock' }),
    P('globe', '🌍', 'A globe with holes', 7, 'Shows how far down you have been.', { use: 'globe' }),
    P('stove', '🍳', 'Iron stove', 8, 'Something is always nearly ready.', { light: ['#ff8a3a', 170], use: 'stove' }),
    P('basket', '🧺', 'Basket for somebody small', 5, 'Your familiar has been looking at it.', { use: 'pet' }),
    P('fern', '🪴', 'Brave fern', 3, 'It survived the sewers. It can survive you.'),
    P('bonsai', '🌳', 'Very small tree', 6, 'Three hundred years old. Calls you “kid”.'),
    P('sunflower', '🌻', 'Sunflower', 3, 'Turns to face whoever is kindest. No pressure.'),
    P('mushrooms', '🍄', 'Glowing mushrooms', 5, 'Do not. You know what you were thinking.', { light: ['#8affd0', 190] }),
    P('easel', '🖼️', 'Painting of a place', 6, 'The deepest land you have seen, as somebody who was not there imagines it. The clouds are moving.', { use: 'paint' }),
    P('armour', '🛡️', 'Empty suit of armour', 9, 'Says good morning sometimes.'),
    P('trunk', '🧳', 'Packed trunk', 4, 'In case. But not today.'),
    P('swing', '🌸', 'Blossom arch', 9, 'The petals never land.', { light: ['#ffb3e2', 200] }),
    // Earned, never sold.
    P('moonjar', '🫙', 'Jar of moonlight', null, 'From Captain Merrow. It does go off, but slowly.', { light: ['#dfe9ff', 300] }),
    P('seamap', '🗺️', 'Sea map without a sea', null, 'From Captain Merrow. Every edge says HERE BE MORE.'),
    P('nets', '🎣', 'Nets and floats', null, 'From Captain Merrow. Smells of adventure, and also of fish.'),
    P('soupstove', '🍲', 'The pot that never empties', null, 'From Captain Merrow. You have checked.', { light: ['#ff9a4a', 200], use: 'stove' }),
    P('bigfish', '🐟', 'A fish on a plank', null, 'From Captain Merrow. It was this big. No, this big.'),
    P('telescope', '🔭', 'Brass telescope', null, 'From Captain Merrow. Three small lights, if you point it right.', { use: 'scope' }),
    P('wheel', '☸️', 'The wheel of the ship that sailed up', null, 'From Captain Merrow. “I know which way I am going now.”'),
    P('nest', '🪺', 'A nest', null, 'For whoever is in the egg.', { use: 'nest' }),
    P('hushlamp', '🕯️', 'A lamp with a friend in it', null, 'From the Long Night. It sits inside, out of the draught, and holds the flame.', { light: ['#cbbcff', 240] }),
    P('corkboard', '📌', 'A board with string on it', null, 'For your first closed case. The string does not connect to anything. It helps.'),
    P('magnifier', '🔍', 'The Night Watch’s glass', null, 'You have met every kind of trouble there is. Everything looks bigger through it, especially small kindnesses.'),
    P('saucepan', '🥘', 'The hat of honor', null, 'Gold in the Long Night. It is a saucepan. It is the bravest saucepan there has ever been.'),
    P('ribbonpole', '🎏', 'Small ribbon pole', null, 'First prize at the First Petals. It never stops turning.'),
    P('fireflyjar', '🫙', 'The firefly who stayed', null, 'First prize at Firefly Night. The lid is off. Nobody has left.', { light: ['#e8ff8a', 260] }),
    P('bigpumpkin', '🎃', 'Your face, as a pumpkin', null, 'First prize at the Great Pumpkin Roll. A good likeness.', { light: ['#ffb03a', 230] }),
    P('snowglobe', '🔮', 'The Treaty of Snow', null, 'First prize in the Snowball War. It is always that night in there.', { light: ['#cfe8ff', 190] }),
    P('art-mine', '🎨', 'Painting: one of yours', null, 'You have been in there. You know exactly where everything is.', { use: 'paint' }),
    P('art-ink', '🖌️', 'Painting: Five Red Seals', null, 'You have been in there. There is still ink on your boots.', { use: 'paint' }),
    P('art-pixel', '👾', 'Painting: Level One', null, 'You have been in there. Everything had corners.', { use: 'paint' }),
    P('art-crayon', '🖍️', 'Painting: My House by Me', null, 'You have been in there. You left it more colorful.', { use: 'paint' }),
    P('art-oil', '🌌', 'Painting: The Night, Turning', null, 'You have been in there. It smelled of linseed and weather.', { use: 'paint', light: ['#6a9ad8', 160] }),
    P('fossil', '🐚', 'A splinter of the iron crown, and a shell', null, 'Somebody the size of a hill wanted you to have it.'),
    P('coral', '🪸', 'Coral from the Sunken Orchard', null, 'It thinks the house is a very dry sea.', { light: ['#ff9aa8', 170] }),
    P('brasswhale', '🐋', 'Clockwork whale', null, 'From the Shoals. It goes round the room at night. You have heard it.'),
    P('glasscactus', '🌵', 'Glass cactus', null, 'From the Glass Desert. Hums when it is about to rain, so it has never hummed.', { light: ['#8affd8', 210] }),
    P('farlamp', '🗼', 'The Far Light, small', null, 'So that they can always find you.', { light: ['#fff0b0', 320] }),
    P('ribbons', '🎀', 'Board of ribbons', null, 'Put up by itself when you won your first medal at the Wind Post.'),
    P('morning', '🌅', 'The morning, framed', null, 'You were there.', { light: ['#ffc98a', 240] }),
];
export const furnitureById = (id: string): Furniture => id.startsWith('trophy:') ? { id, icon: '🏆', name: `Trophy: ${id.slice(7)}`, cost: null, w: 1, h: 1, desc: 'You won. It has been very sporting about it.' } : FURNITURE.find(f => f.id === id)!;
/** What visitors say when they look around. */
export const VISIT_LINES: [string, string][] = [
    ['bed', '“You have a bed! A real one! With corners!”'], ['tank', '“The fish are looking at me. I think they like me.”'], ['piano', '“I know one song. It is mostly the same note.”'], ['fireplace', '“I could sit here until somebody needs me.”'], ['shelf', '“You alphabetised them by mood. Good.”'], ['sofa', '“I am not sitting on it. I know which sofa it is.”'], ['easel', '“Were the trees really that colour?”'], ['tea', '“This is the best tea I have ever been handed by nobody.”'],
    ['armour', '“It winked. It did. It winked.”'], ['clock', '“She says it is time for cake.”'], ['rug', '“I took my shoes off. Should I not have?”'], ['bonsai', '“It called me kid.”'], ['trophy', '“Is that... is he going to be in here while we eat?”'], ['', '“So this is where you go when you are not saving people.”'], ['', '“It needs curtains. Everything needs curtains.”'], ['', '“I brought a pie. I put it somewhere. You will find it.”'], ['', '“You should have people over more often.”'],
];
export const PAGES = [
    '“…and when the last lamp went out, she struck a match, because she had brought matches. Everybody forgets to bring matches.”', '“A mimic can be told from a chest by asking it politely whether it is a chest. Chests do not answer.”', '“Recipe for courage. Take one afternoon. Leave out the part where you think about it.”', '“Lightning on water. Fire on oil. Ice on anything that is running at you. The rest of magic is hand-waving.”', '“There are twelve floors. I have counted them twice. The second time there were thirteen.”',
    '“The sky under the town is the same sky. We have let down a bucket.”', '“Day 41. Made friends with a wall. Day 42. The wall was a door. Feel foolish. Feel wonderful.”', '“If you are reading this in a house of your own, then it worked, and I would like my book back.”', '“A perfect dodge is only leaving early, on purpose, with style.”', '“Parry with the last moment you have. Not the one before.”', '“The Mayor of the sky has never lost an election. It has never told anybody there was one, either.”', '“Fish bite better for people who have met them before. This is also true of people.”',
];
