import type { Quest } from './types';

export const QUEST_POOL: Omit<Quest, 'progress' | 'completed'>[] = [
    { id: 'slay_skeletons', name: 'Bones to Dust', desc: 'Slay # skeletons in the dark.', type: 'kill', target: 5, targetId: 'skeleton', reward: 1 },
    { id: 'slay_ogres', name: 'Ogre Hunter', desc: 'Slay # ogres to thin the herd.', type: 'kill', target: 3, targetId: 'ogre', reward: 2 },
    { id: 'slay_slimes', name: 'Slime Control', desc: 'Slay # slimes oozing in the halls.', type: 'kill', target: 8, targetId: 'slime', reward: 1 },
    { id: 'slay_lich', name: 'Bane of the Undead', desc: 'Defeat a powerful Lich.', type: 'kill', target: 1, targetId: 'lich', reward: 3 },
    { id: 'reach_depth', name: 'Deep Diver', desc: 'Reach depth # of the dungeon.', type: 'depth', target: 5, reward: 2 },
    { id: 'amass_gold', name: 'Greed is Good', desc: 'Collect # gold coins.', type: 'gold', target: 500, reward: 1 },
    { id: 'loot_chests', name: 'Treasure Hunter', desc: 'Open # dungeon caches.', type: 'loot', target: 3, reward: 1 },
    { id: 'cast_spells', name: 'Arcane Mastery', desc: 'Cast spells # times.', type: 'spell', target: 20, reward: 1 },
    { id: 'melee_kills', name: 'Warrior Path', desc: 'Defeat # foes with melee only.', type: 'melee', target: 5, reward: 2 },
    { id: 'slay_boss', name: 'Kingslayer', desc: 'Slay # of the great guardians of the deep.', type: 'boss', target: 1, reward: 3 }
];
