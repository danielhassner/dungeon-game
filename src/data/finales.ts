import type { StatBag } from './powers';

/** The last page of every companion's story: one fight, just for them. */
export interface Finale {
    /** Index into BOSSES. */
    boss: number; place: string; biome: string; ask: string; arrive: string; half: string; won: string;
    /** What they are called from then on, and what it gives them. */
    title: string; gift: StatBag; color: string;
}
export const FINALES: Record<string, Finale> = {
    'Wounded Vanguard': { boss: 6, place: 'The Broken Bridge', biome: 'ruins', color: '#ffd76a', ask: '“I know where the bridge went. It is still falling, somewhere under us, and what broke it is still standing on it. Come and hold the line with me. Once more, and properly.”', arrive: '“This is the spot. Seven of us stood here.”', half: '“NOT. ONE. STEP.”', won: '“Look at that. The bridge held.” They laugh until it turns into something else, and you let it.', title: 'Keeper of the Bridge', gift: { armor: 30, hp: 120, thorns: 40 } },
    'Runic Initiate': { boss: 7, place: 'The Unfinished Circle', biome: 'spectral', color: '#9ff0ff', ask: '“The lullaby has a last verse. Nobody has sung it, because you have to sing it to its face. Will you stand next to me while I do something very stupid?”', arrive: '“It is so loud in here. Can you hear it? It is only frightened.”', half: '“Hush now. Hush. I remember the words.”', won: '“It is asleep. Really asleep.” The circle on the floor closes by itself, like an eye.', title: 'Voice of the Circle', gift: { spell: 60, cdr: 15 } },
    'Shadow Strider': { boss: 8, place: 'Behind the Mirror', biome: 'prison', color: '#c79bff', ask: '“My shadow left a note. It says it can do me better than I can. It is probably right. I would like to argue the point, in person, with a witness.”', arrive: '“Nice coat. Mine, I believe.”', half: '“You know every trick I have. You do not know them.” They nod at you.', won: '“It said I could keep the name.” Their shadow is back where it belongs, half a step behind, not minding.', title: 'One and the Same', gift: { crit: 20, speed: 12, damage: 15 } },
    'Forest Warden': { boss: 9, place: 'The Heartwood', biome: 'garden', color: '#8dff9a', ask: '“The grove did not wither. Something sat down in the middle of it and started to rot. I planted the wardstone. Now I have to weed.”', arrive: '“Oh, you poor old thing. What did they do to you?”', half: '“The roots are letting go! Keep at it!”', won: 'Where it fell there is already a sapling. “Give it a hundred years,” they say. “I will wait.”', title: 'Heart of the Grove', gift: { damage: 25, crit: 10, regen: 8 } },
    'Boneguard Squire': { boss: 10, place: 'The Last Post', biome: 'crypt', color: '#cfe0ff', ask: '“I told you my captain would have hated you. You can ask in person. Somebody woke the old post. I have to relieve my captain of duty. Sir. Please.”', arrive: '“Captain. Squire reporting. Late. Sorry.”', half: '“You taught me that one!”', won: 'The captain lowers the sword and salutes. The squire salutes back. When the dust settles only one of them is still holding a tin cup.', title: 'Captain of the Watch', gift: { damage: 20, hp: 80, armor: 20 } },
};
