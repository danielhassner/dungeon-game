/** A small camp on the back of something very large. */
export interface Piece { id: string; icon: string; name: string; cost: number; part?: [string, number]; desc: string; /** What it does while you ride. */ perk: string; }
const P = (id: string, icon: string, name: string, cost: number, desc: string, perk: string, part?: [string, number]): Piece => ({ id, icon, name, cost, desc, perk, part });
export const PIECES: Piece[] = [
    P('fire', '🔥', 'A campfire', 3, 'It does not mind. It says it tickles.', 'Everyone heals slowly on a ride'),
    P('tent', '🏕️', 'A striped tent', 5, 'Sleeps six. Snores one.', 'Sleep here: healed, and shielded from the next blow', ['cloth', 1]),
    P('patch', '🌻', 'A garden patch', 4, 'Very good soil. Nobody asks.', 'Something for the larder after every guardian', ['ichor', 1]),
    P('lookout', '🔭', 'A crow’s nest', 6, 'For crows. They have been very good about sharing.', 'You see the next trouble sooner', ['gear', 1]),
    P('lanterns', '🏮', 'Strings of lanterns', 4, 'So that the stars know where to land.', 'Fallen stars drift towards you', ['silk', 1]),
    P('cushions', '🛋️', 'The cushion catapult', 8, 'Nobody has ever been hurt by it. Several people have been very surprised.', 'Throws cushions at anyone who climbs aboard', ['tusk', 2]),
    P('band', '🎻', 'A tiny bandstand', 7, 'It hums along. The whole of it hums along.', 'Unwelcome guests stop to listen', ['ink', 1]),
    P('kites', '🪁', 'A row of kites', 6, 'They pull. It pretends to need the help.', 'The whole ride is quicker, and more stars fall', ['cloth', 2]),
];
export const pieceById = (id: string) => PIECES.find(p => p.id === id);
/** Where there is room to put something: along it, and across it. */
export const PLOTS: [number, number][] = [[-16.5, 0.6], [-10, -3.4], [-9, 3.8], [-2.5, 0], [4, -4], [5, 4.2], [11.5, 0.6]];
/** What they say to somebody who lives on them. */
export const CAMP_SAYS: Record<string, string[]> = {
    turtle: ['“Good. Morning. It was. Morning. When I started. Saying it.”', '“A small. Warm. Place. On my back. I keep. Checking. It is there.”', '“I am. Going slowly. So you. Can sleep.”', '“Somebody. Planted. Something. I am. So. Proud.”'],
    bear: ['“Wipe your feet, little one. ...No, do not. I like to know where you have been.”', '“I have not scratched there for a hundred years, in case it was you.”', '“There is soup on my back. I can SMELL it. Nobody has ever brought an old bear soup.”', '“Hold tight. I am going to do a small jump. It is not for any reason.”'],
    whale: ['“Mmmmmm,” she says, which means that she has told the others about you.', '“Oooooooo,” which means left.', 'She hums the tune you were humming yesterday. She has added a part for whales.', '“Mmm. Mm. Mmmmm?” which is an invitation. It is hard to say to what. You say yes.'],
};
export const RIDE_SAYS = ['You lie on your back. There is a great deal of sky, and you are going through the middle of it.', 'Something that size should not be able to dance. You decide not to say so.', 'You can feel its heart through your boots. It beats about once a minute. It is in no hurry at all.'];
