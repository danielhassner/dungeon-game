/** Creatures that will carry you, and how they feel about the sky. */
export interface Steed { id: string; name: string; kind: string; color: string; icon: string; speed: number; /** Seconds in the air, on top of your own. */ air: number; desc: string; /** What a wild one wants before it trusts you. */ wants?: { part: string; n: number }; meet: string; yes: string; perk?: 'sure' | 'magnet' | 'light' | 'soft'; }
export const STEEDS: Record<string, Steed> = {
    fox: { id: 'fox', name: 'Cinder', kind: 'lantern fox', color: '#ff9a4a', icon: '🦊', speed: 1.55, air: 0, perk: 'light', desc: 'The fastest on the ground. Its tail is a lamp, so you see further.', meet: 'A fox as tall as your shoulder sits in the grass. Its tail burns like a lantern. It looks at you as if you were late.', yes: 'It stands up, shakes off a few sparks, and waits for you to climb on.' },
    stag: { id: 'stag', name: 'Bramble', kind: 'rose stag', color: '#8ac07a', icon: '🦌', speed: 1.45, air: 0.1, perk: 'sure', wants: { part: 'thorn', n: 2 }, desc: 'Sure-footed. Ice, poison and lava do not trouble it.', meet: 'A stag with roses growing through its antlers. It sniffs at your pouch. It would like something that grows.', yes: 'It eats the thorns, closes its eyes, and a new rose opens behind its ear.' },
    moth: { id: 'moth', name: 'Hush', kind: 'moon moth', color: '#d9b8ff', icon: '🦋', speed: 1.35, air: 1, perk: 'soft', wants: { part: 'silk', n: 2 }, desc: 'Glides for a long time, and falling never hurts.', meet: 'A moth the size of a boat is folded up asleep on the rock. One wing has a tear in it.', yes: 'You mend the wing. It opens both of them, slowly, and the whole island goes silver.' },
    ray: { id: 'ray', name: 'Undertow', kind: 'sky ray', color: '#7fb8ff', icon: '🌊', speed: 1.4, air: 1.6, wants: { part: 'stardust', n: 2 }, desc: 'Born in the sky. Nobody stays up longer.', meet: 'Something wide and quiet circles the rock, and circles again. There are stars on its back, and some of them are missing.', yes: 'You press the stardust into the gaps. It sings one low note that you feel in your teeth.' },
    bee: { id: 'bee', name: 'Honeybell', kind: 'very large bee', color: '#ffd04a', icon: '🐝', speed: 1.4, air: 0.5, perk: 'magnet', desc: 'Gold within sight comes flying to her. She thinks it is pollen.', meet: '', yes: '' },
    whale: { id: 'whale', name: 'Lull', kind: 'sky whale calf', color: '#8fb0e8', icon: '🐋', speed: 1.3, air: 2.4, perk: 'soft', desc: 'The longest flight there is, and falling never hurts. Sings when it is happy.', meet: '', yes: 'It was waiting for somebody to say that work was over.' },
};
/** The ones you can meet on islands, in the order they are likely. */
export const WILD = ['fox', 'fox', 'stag', 'moth', 'ray'];

/** The little islands around Lanternrest. Each has something for you after every guardian. */
export interface Islet { id: string; name: string; /** Which way it lies, in radians. */ a: number; r: number; prize: string; line: string; }
export const ISLETS: Islet[] = [
    { id: 'orchard', name: 'The Upside-Down Orchard', a: 0.35, r: 2.9, prize: 'pear', line: 'A pear that grew towards the stars. You feel much better, and slightly taller.' },
    { id: 'chimes', name: 'Chime Rock', a: 1.75, r: 2.3, prize: 'chime', line: 'The wind has been saving up a song. Your ultimate is ready.' },
    { id: 'wreck', name: 'The Ship That Sailed Up', a: 2.85, r: 3, prize: 'wreck', line: 'Somebody packed for a very long journey, and labelled everything.' },
    { id: 'pond', name: 'The Falling Pond', a: 4.5, r: 2.6, prize: 'pond', line: 'There are coins at the bottom, and stars, and you cannot always tell which.' },
    { id: 'meadow', name: 'The High Meadow', a: 5.55, r: 3.3, prize: 'meadow', line: 'Your animals have been finding things. They have put them in a pile for you.' },
];
