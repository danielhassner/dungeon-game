import type { Game } from '../engine/Game';
import type { Profile } from '../engine/profile';
import { ENEMY_DB } from './world';

export interface Achievement { id: string; name: string; icon: string; desc: string; embers: number; done: (p: Profile, g: Game) => boolean; }
const A = (id: string, icon: string, name: string, desc: string, embers: number, done: Achievement['done']): Achievement => ({ id, icon, name, desc, embers, done });
const sets = (g: Game) => Object.values(g.player.setCount);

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
];
