/** What is behind the last door, and how it can end. */
export const LAST_BOSS = 11;
export interface Ending { id: string; name: string; icon: string; color: string; hint: string; song: string; embers: number; }
export const ENDINGS: Record<string, Ending> = {
    nobody: { id: 'nobody', name: 'Nobody Came', icon: '🕯️', color: '#8f98b8', hint: 'Face what is behind the last door when hardly anybody has been brought home.', song: 'alone', embers: 15 },
    blade: { id: 'blade', name: 'The Last Door Closes', icon: '🗡️', color: '#d86a5a', hint: 'You could have held out your hand. You did not.', song: 'alone', embers: 20 },
    keeper: { id: 'keeper', name: 'The New Keeper', icon: '🪑', color: '#a57aff', hint: 'There is an empty chair. Somebody has to sit in it.', song: 'alone', embers: 20 },
    light: { id: 'light', name: 'A Light Left On', icon: '🏮', color: '#ffb35a', hint: 'Bring enough people home, and hold out your hand.', song: 'haven', embers: 40 },
    dawn: { id: 'dawn', name: 'Everyone Home', icon: '🌅', color: '#ffe08a', hint: 'The true ending. A full town, a sworn companion, a rival who became a friend, and an open hand.', song: 'dawn', embers: 80 },
};
/** What each ending asks for. */
export const HAND_NEEDS = 5;
export const DAWN_NEEDS = { folk: 12, heroes: 1, friends: 1 };
/** What the First Lost says as the lights come on, and when there are none. */
export const LAST_LINES = {
    arrive: '“You are not them. You are never them.”',
    dark: ['“I called and I called.”', '“So I made walls, to have something to call at.”', '“Every floor is a day I waited.”'],
    lights: ['“...who is that?”', '“There are lamps. Why are there lamps?”', '“They are not running. Why are they not running?”', '“I know that song.”'],
    down: 'It stops. Under all that dark there is a child with a lantern that was never lit. It must have been the first person ever to get lost down here. It looks at your hands.',
    alone: 'It stops. Under all that dark there is a child with a lantern that was never lit. It looks past you, to see who else has come. Nobody else has come.',
};
export const FIRST_LOST = { name: 'Wren', trade: 'first one lost', color: '#ffe08a' };
/** The painted pages at the end. # is replaced by names of people you saved. */
export interface Page { scene: 'door' | 'dark' | 'chair' | 'hand' | 'climb' | 'town' | 'sunrise' | 'faces' | 'stairs'; text: string; }
export const PAGES: Record<string, Page[]> = {
    nobody: [{ scene: 'dark', text: 'It did not fight you at the end. It only looked at the door behind you until it could not look any more.' }, { scene: 'stairs', text: 'You climbed for a long time. The walls were only walls now.' }, { scene: 'chair', text: 'On the lowest floor there is a small lantern that nobody lit. Somebody should go back for it. Somebody should have gone back.' }],
    blade: [{ scene: 'dark', text: 'They had come all that way with their lamps. They watched you do it. Nobody said anything.' }, { scene: 'door', text: 'The last door closed by itself. It does not have a handle on this side.' }, { scene: 'town', text: '# still set a place for you at supper. They talk about other things.' }],
    keeper: [{ scene: 'chair', text: 'The chair is the right size for you. It was the right size for the last one, too.' }, { scene: 'dark', text: 'It is not so bad. You can hear everyone who comes in. You learn their footsteps. You move the walls a little, so they find the fountains.' }, { scene: 'door', text: 'Sometimes a door opens far above and someone says hello into the dark. One day you will answer.' }],
    light: [{ scene: 'hand', text: 'You held out your hand. It took a while. It had forgotten what hands were for.' }, { scene: 'climb', text: 'You went up together, all of you, slowly, because its legs were short. # went in front with the lamps.' }, { scene: 'town', text: 'It is called Wren. It sleeps in the house with the blue door, and it likes the crusts. The dungeon is still there. It is only a dungeon now, and somebody always leaves a light on.' }],
    dawn: [{ scene: 'hand', text: 'You held out your hand, and behind you so did #, until there were too many hands to choose from.' }, { scene: 'climb', text: 'So it took all of them. That is how you climbed: every floor, every stair, in one long line of lamps, singing the song with no end because nobody could remember how it ended.' }, { scene: 'sunrise', text: 'And when you came out on the island, the sky did something it had never done there before. It got light.' }, { scene: 'faces', text: '' }, { scene: 'town', text: 'Wren asked what it was. You said it was morning. Wren asked if there would be another one. You said yes. There is always another one.' }],
};
