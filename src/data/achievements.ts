import { BRIEF_TIMES } from '../engine/brief';
import { CASES } from './cases';
import { LANDMARKS } from './depths';
import { DISHES } from './cooking';
import { FESTIVALS } from './festivals';
import { GIANTS } from './giants';
import { PAINTINGS } from './paintings';
import { stageOf } from './pets';
import { LANDS } from './ship';
import { JOBS } from './isles';
import type { Game } from '../engine/Game';
import type { Profile } from '../engine/profile';
import { taleDone } from './requests';
import { ENEMY_DB } from './world';

export interface Achievement { id: string; name: string; icon: string; desc: string; embers: number; done: (p: Profile, g: Game) => boolean; }
const A = (id: string, icon: string, name: string, desc: string, embers: number, done: Achievement['done']): Achievement => ({ id, icon, name, desc, embers, done });
const sets = (g: Game) => Object.values(g.player.setCount);

const campSize = (p: Profile) => Object.values(p.camps).reduce((n, c) => n + Object.values(c).filter(Boolean).length, 0);
export const ACHIEVEMENTS: Achievement[] = [
    A('first_blood', '🩸', 'First Blood', 'Slay a monster.', 2, p => p.stats.kills >= 1),
    A('hundred', '⚔️', 'A Hundred Graves', 'Slay 100 monsters.', 6, p => p.stats.kills >= 100),
    A('thousand', '💀', 'The Dungeon Fears You', 'Slay 1,000 monsters.', 20, p => p.stats.kills >= 1000),
    A('floor5', '🪜', 'Deeper', 'Reach floor 5.', 5, p => p.stats.deepest >= 5),
    A('floor10', '🕳️', 'Far From the Sun', 'Reach floor 10.', 10, p => p.stats.deepest >= 10),
    A('floor20', '🌌', 'Below the Bottom', 'Reach floor 20.', 25, p => p.stats.deepest >= 20),
    A('guardian', '👑', 'Kingslayer', 'Defeat a guardian.', 5, p => p.stats.bosses >= 1),
    A('guardians', '🏰', 'Regicide by Habit', 'Defeat 10 guardians.', 15, p => p.stats.bosses >= 10),
    A('victory', '🏆', 'The Dungeon Is Broken', 'Defeat the Sovereign of the Void on floor 12.', 25, p => p.stats.wins >= 1),
    A('nightmare', '🌑', 'Wide Awake', 'Win on Nightmare.', 50, (p, g) => g.won && g.difficulty.id === 'nightmare' && p.stats.wins > 0),
    A('eye', '👁️', 'It Blinked First', 'Defeat the Dreaming Eye.', 40, p => (p.bestiary['Oneiros'] || 0) > 0),
    A('daily', '📅', 'Creature of Habit', 'Reach floor 4 in a daily dungeon.', 8, (_, g) => !!g.daily && g.currentDepth >= 4),
    A('dailies', '🗓️', 'Regular', 'Play seven different daily dungeons.', 20, p => Object.keys(p.daily).length >= 7),
    A('parry', '🤺', 'Not Today', 'Parry 10 attacks.', 6, p => p.stats.parries >= 10),
    A('dodge', '💨', 'Untouchable', 'Dodge through 50 attacks.', 8, p => p.stats.dodges >= 50),
    A('react', '⚗️', 'Alchemist', 'Trigger 40 elemental reactions.', 8, p => p.stats.reactions >= 40),
    A('ult', '🌟', 'Main Character', 'Use an ultimate 10 times.', 6, p => p.stats.ultimates >= 10),
    A('party', '🤝', 'Good Company', 'Travel with three companions.', 6, (_, g) => g.party.length >= 3),
    A('bond', '💞', 'Sworn Friends', 'Finish a companion’s story.', 15, (_, g) => g.roster.some(c => c.bond >= 3)),
    A('set2', '🧩', 'Matching Outfit', 'Wear two pieces of one set.', 4, (_, g) => sets(g).some(n => n >= 2)),
    A('setfull', '👘', 'Dressed for the Occasion', 'Complete a set.', 15, (_, g) => g.player.fullSets.length > 0),
    A('legend', '✨', 'Stuff of Legend', 'Equip a legendary item.', 6, (_, g) => Object.values(g.player.equipment).some(i => i?.legend)),
    A('rich', '💰', 'Dragon’s Share', 'Hold 5,000 gold.', 8, (_, g) => !g.isSandbox && g.gold >= 5000),
    A('imp', '👺', 'Give That Back', 'Catch a treasure imp.', 6, p => (p.bestiary['Treasure Imp'] || 0) > 0),
    A('rift', '🌀', 'Through the Rift', 'Win a rift trial.', 10, p => p.stats.rifts >= 1),
    A('wish', '⛲', 'Be Careful What You Wish For', 'Throw 10 coins into wishing wells.', 5, p => p.stats.wishes >= 10),
    A('duo', '🎮', 'Player Two Has Entered', 'Play with a friend.', 10, (_, g) => !!g.second),
    A('bestiary', '📖', 'Naturalist', 'Meet 25 kinds of monster.', 15, p => Object.keys(p.bestiary).filter(k => ENEMY_DB[k]).length >= 25),
    A('secret', '🧱', 'Walls Are Opinions', 'Find a hidden room.', 6, p => p.stats.secrets >= 1),
    A('secrets', '🗝️', 'Nothing Stays Hidden', 'Find 12 hidden rooms.', 18, p => p.stats.secrets >= 12),
    A('puzzle', '🧠', 'Wiser Than a Wall', 'Solve 8 puzzles.', 12, p => p.stats.puzzles >= 8),
    A('evolve', '🦋', 'Metamorphosis', 'Evolve an ability.', 8, p => p.stats.evolutions >= 1),
    A('evolved', '🌈', 'Nothing Like the Book', 'Have five evolved abilities at once.', 20, (_, g) => g.roster.some(c => Object.keys(c.evolved).length >= 5)),
    A('craft', '⚒️', 'Waste Not', 'Craft 10 things.', 8, p => p.stats.crafts >= 10),
    A('town', '🏮', 'Leave a Light On', 'Send someone home to Lanternrest.', 5, p => p.folk.length >= 1),
    A('town2', '🏘️', 'It Takes a Village', 'Fourteen people live in Lanternrest.', 30, p => p.folk.length >= 14),
    A('finale', '🎭', 'The Last Page', 'Win a companion’s final battle.', 20, p => p.stats.finales >= 1),
    A('finales', '📚', 'Every Story Told', 'Win the final battle of all five companions.', 50, p => p.heroes.length >= 5),
    A('glide', '🪁', 'Mind the Gap', 'Glide to an island in the sky.', 5, p => p.stats.glides >= 1),
    A('glides', '🌬️', 'The Wind Knows Your Name', 'Glide 25 times.', 12, p => p.stats.glides >= 25),
    A('mount', '🦊', 'Four Legs Better', 'Make friends with something you can ride.', 10, p => p.mounts.length >= 1),
    A('mounts', '🐝', 'The Whole Stable', 'Ride all five wild creatures.', 40, p => p.mounts.filter(m => m !== 'whale').length >= 5),
    A('tale', '📜', 'Small Favours', 'Do something for somebody in Lanternrest.', 5, p => p.stats.tales >= 1),
    A('tales', '🎁', 'Good Neighbour', 'Finish five people’s stories.', 30, p => p.folk.filter(taleDone).length >= 5),
    A('race', '🏁', 'Second Is Just First Loser', 'Win a race against a rival.', 8, p => p.stats.races >= 1),
    A('duel', '⚔️', 'Gentle Disagreement', 'Win a duel against a rival.', 8, p => p.stats.duels >= 1),
    A('friend', '🫱', 'Better Than Rivals', 'Turn a rival into a friend.', 20, p => Object.values(p.rivals).some(r => r.friend)),
    A('ending', '🚪', 'One More Door', 'See what is under the last floor.', 20, p => p.endings.length >= 1),
    A('dawn', '🌅', 'Everybody, All at Once', 'See the morning.', 60, p => p.endings.includes('dawn')),
    A('taught', '✨', 'Glim Is Very Proud', 'Finish or skip the first lesson.', 3, p => p.taught),
    A('fish', '🎣', 'Nothing Under It', 'Catch a fish out of the sky.', 5, p => p.stats.fish >= 1),
    A('fishes', '🐟', 'The Whole Log', 'Catch ten kinds of fish.', 25, p => Object.keys(p.sky.fish).length >= 10),
    A('medal', '🎀', 'Times', 'Win a medal at the Wind Post.', 6, p => Object.values(p.sky.medals).some(m => m > 0)),
    A('golds', '🥇', 'Do Not Wave Back', 'Gold on all three courses.', 40, p => ['ribbon', 'lantern', 'comet'].every(c => p.sky.medals[c] >= 3)),
    A('ruin', '🗺️', 'Off the Edge of It', 'Light every lamp in a hidden ruin.', 15, p => p.sky.ruins.length >= 1),
    A('ruins', '🐋', 'Work Is Over', 'Light all three hidden ruins.', 50, p => p.sky.ruins.length >= 3),
    A('merrow', '⚓', 'Ship’s Company', 'Finish Captain Merrow’s list.', 30, p => p.sky.job >= JOBS.length),
    A('home', '🛋️', 'Somewhere to Put the Hat', 'Put ten things in your house.', 15, p => p.home.put.length >= 10),
    A('meal', '🍲', 'There Is Always Enough', 'Cook a meal.', 5, p => p.stats.meals >= 1),
    A('meals', '📖', 'The Whole Menu', 'Cook every dish there is.', 40, p => p.kitchen.recipes.length >= DISHES.length),
    A('served', '☕', 'Table Three', 'Serve 25 people at the café.', 15, p => p.stats.served >= 25),
    A('hatch', '🥚', 'It Is Looking at You', 'Hatch an egg.', 10, p => p.stats.hatched >= 1),
    A('grown', '🐾', 'Too Big for the Nest', 'Raise a pet until it is grown.', 20, p => p.nest.pets.some(k => stageOf(k.love) >= 2)),
    A('fest', '🎏', 'Nobody Goes to Bed', 'Win a medal at a festival.', 6, p => Object.values(p.fests).some(m => m > 0)),
    A('fests', '🎆', 'A Year in Lanternrest', 'Gold at all four festivals.', 40, p => Object.keys(FESTIVALS).every(f => p.fests[f] >= 3)),
    A('paint', '🖼️', 'Mind the Wet Bits', 'Finish a painting from the inside.', 10, p => p.canvases.length >= 1),
    A('paints', '🎨', 'Well Hung', 'Finish all four paintings.', 40, p => p.canvases.length >= PAINTINGS.length),
    A('giant', '🤍', 'It Was Only Sore', 'Free a giant.', 20, p => p.giants.length >= 1),
    A('giants', '🐢', 'Three Very Large Friends', 'Free all three giants.', 60, p => p.giants.length >= GIANTS.length),
    A('ship', '⛵', 'Nothing Under the Keel', 'Finish building your ship.', 25, p => p.ship.stage >= 3),
    A('lands', '🧭', 'Past the Edge of It', 'Light every lamp in all four far lands.', 60, p => p.ship.lands.length >= LANDS.length),
    A('letter', '✉️', 'To Whom It May Concern', 'Read or leave a letter.', 4, p => p.stats.letters >= 1),
    A('songs', '🎼', 'A Good Ear', 'Hear 15 different songs.', 10, p => p.songs.length >= 15),
    A('allsongs', '🎻', 'Every Note of It', 'Hear 35 different songs.', 30, p => p.songs.length >= 35),
    A('deed', '🔥', 'While I Was Down There', 'Finish a floor’s errand.', 4, p => p.stats.deeds >= 1),
    A('deeds', '🧹', 'Good Housekeeping', 'Finish 25 errands.', 30, p => p.stats.deeds >= 25),
    A('hunter', '🎯', 'It Had a Name', 'Beat a hunter.', 8, p => p.stats.hunters >= 1),
    A('hunters', '🗡️', 'They Talk About You', 'Beat 10 hunters.', 30, p => p.stats.hunters >= 10),
    A('mark', '❂', 'Worth the Walk', 'Visit a great place.', 4, p => p.marks.length >= 1),
    A('marks', '🧭', 'Thirteen Postcards', 'Visit the great place in every land.', 60, p => p.marks.length >= LANDMARKS.length),
    A('brief', '🕯️', 'Home Before Bedtime', 'Finish a short night.', 10, p => p.brief.wins >= 1),
    A('briefgold', '⏱️', 'The Soup Is Still Warm', 'Win gold in a short night.', 25, p => p.brief.wins >= 1 && p.brief.best > 0 && p.brief.best <= BRIEF_TIMES[0]),
    A('siege', '🔔', 'Not One Step Further', 'See the sun come up after the Long Night.', 20, p => p.siege.wins >= 1),
    A('siegegold', '🥘', 'Every Lamp Lit', 'Win gold in the Long Night.', 35, p => p.siege.best >= 3),
    A('relit', '🏮', 'Somebody Leave a Light On', 'Light 25 lamps again.', 10, p => p.stats.relit >= 25),
    A('gull', '🏴‍☠️', 'The Most Wanted Pirate', 'Bring Hester Gull home.', 25, p => p.ship.gull.friend),
    A('camp', '🏕️', 'Room With a View', 'Put something up on a giant’s back.', 6, p => campSize(p) >= 1),
    A('camps', '⛺', 'A Town of Three Hills', 'Put up 12 things on your giants.', 30, p => campSize(p) >= 12),
    A('ride', '🌠', 'Once Around the Stars', 'Ride a giant.', 8, p => p.stats.rides >= 1),
    A('sketch', '🎨', 'All My Own Work', 'Find every star in a picture you painted.', 10, p => p.sketches.some(s => s.best > 0)),
    A('case', '🔍', 'It Was You', 'Close a case for the Night Watch.', 8, p => p.cases.solved >= 1),
    A('cases', '📌', 'Every Kind of Trouble', 'See all eight cases.', 40, p => p.cases.seen.length >= CASES.length),
];
