/**
 * The score. Every land and every guardian has a tune of its own, written as plain text.
 * A line is four bars of eighth notes: a number is a step of the scale, ' is an octave up, a comma is an octave down,
 * - holds the note before it and . is silence. `chords` and `turn` are the harmony under line a and line b, one per bar.
 */
export type Voice = 'flute' | 'bell' | 'musicbox' | 'harp' | 'strings' | 'cello' | 'choir' | 'brass' | 'organ' | 'harpsichord' | 'reed' | 'mallet' | 'piano' | 'fiddle' | 'glass';
export type Kit = 'none' | 'soft' | 'taiko' | 'march' | 'clock' | 'chase' | 'waltz' | 'storm' | 'jig';
export interface Song {
    id: string; name: string; /** Where you hear it. */ where: string; kind: 'land' | 'guardian' | 'story';
    bpm: number; beats: 3 | 4; /** MIDI note of step 1. */ root: number; scale: keyof typeof SCALES;
    a: string; b: string; chords: number[]; turn: number[];
    lead: Voice; second: Voice; pad: Voice; arp: Voice | null; kit: Kit; /** How often quiet sparkles drift over the top, 0 to 1. */ shimmer?: number;
}
export const SCALES = {
    minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], dominant: [0, 1, 4, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
    hungarian: [0, 2, 3, 6, 7, 8, 11], major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
const S = (id: string, kind: Song['kind'], name: string, where: string, bpm: number, beats: 3 | 4, root: number, scale: Song['scale'], voices: [Voice, Voice, Voice, Voice | null], kit: Kit, chords: number[], a: string, turn: number[], b: string, shimmer = 0): Song =>
    ({ id, kind, name, where, bpm, beats, root, scale, lead: voices[0], second: voices[1], pad: voices[2], arp: voices[3], kit, chords, a, turn, b, shimmer });

/** The song Lanternrest hums. It comes back twice more, and never in the same mood. */
const HOME_A = '5 - 1\' 3\' - 1\' | 6 - 4 1\' - 6 | 5 - 3 1 - 3 | 2 - 5 7 - -', HOME_B = '1\' - 6 3\' - 1\' | 6 - 1\' 4 - 6 | 5 - 7 2\' - 7 | 1\' - - - . .';

export const SONGS: Record<string, Song> = Object.fromEntries([
    S('title', 'story', 'The Forbidden Door', 'The first screen', 72, 4, 50, 'minor', ['cello', 'flute', 'choir', 'harp'], 'none', [1, 6, 3, 7], '1 - - 5 - - 3 - | 6 - - 1\' - - 3 - | 5 - - 7 - - 5 - | 4 - 2 - 7, - - -', [4, 1, 6, 5], '4 - - 6 - - 1\' - | 3\' - - 1\' - - 5 - | 6 - 1\' - 3\' - - - | 2\' - - - 7 - - -', 0.3),
    S('haven', 'story', 'Leave a Light On', 'Lanternrest', 100, 3, 53, 'major', ['musicbox', 'flute', 'strings', 'harp'], 'waltz', [1, 4, 1, 5], HOME_A, [6, 4, 5, 1], HOME_B, 0.5),

    S('crypt', 'land', 'Names Worn Smooth', 'Stone Crypt', 76, 4, 50, 'minor', ['bell', 'cello', 'choir', null], 'soft', [1, 6, 4, 5], '1 - - 3 5 - - - | 6 - 5 - 3 - 1 - | 4 - - 6 5 - 4 - | 5 - - - 2 - - -', [3, 7, 6, 5], '3 - 5 - 7 - - 5 | 7 - - 6 4 - 2 - | 1\' - - - 6 - 3 - | 5 - - - . . . .', 0.1),
    S('ruins', 'land', 'What the Ivy Kept', 'Overgrown Ruins', 92, 4, 55, 'dorian', ['flute', 'reed', 'strings', 'harp'], 'soft', [1, 4, 1, 7], '1 - 2 3 5 - 3 - | 4 - 6 - 4 - - 2 | 3 - 2 1 5, - 1 - | 2 - 4 - 7, - - -', [3, 4, 7, 1], '5 - 7 - 5 3 - - | 6 - 4 - 1\' - - 6 | 7 - - 6 4 - 2 - | 1 - - - . . . .', 0.25),
    S('magma', 'land', 'The Forge Has No Master', 'Magma Chamber', 100, 4, 52, 'phrygian', ['brass', 'cello', 'strings', null], 'taiko', [1, 2, 1, 7], '1 - . 1 2 - 1 - | 4 - - 2 6 - - - | 5 - . 5 3 - 1 - | 7 - - 2 4 - - -', [6, 7, 2, 1], '6 - 1\' - 3\' - - 1\' | 2\' - - 7 4 - - - | 6 - 4 - 2 - - - | 1 - - - . . 1 .'),
    S('frozen', 'land', 'Snow Inside', 'Frozen Vault', 84, 3, 59, 'minor', ['musicbox', 'glass', 'strings', 'bell'], 'waltz', [1, 6, 3, 7], '5 - 3 - 1 - | 3 - - 1\' - 6 | 7 - 5 - 3 - | 4 - - 2 - -', [4, 1, 6, 5], '6 - 4 - 1\' - | 5 - - 3 - - | 1\' - 6 - 3 - | 5 - - - . .', 0.7),
    S('void', 'land', 'Mass for Nobody', 'Void Cathedral', 66, 4, 48, 'dominant', ['organ', 'choir', 'choir', null], 'soft', [1, 2, 1, 7], '1 - - - 3 - 4 - | 4 - 2 - 6 - - - | 5 - - 4 3 - 1 - | 7, - - - 2 - 4 -', [4, 1, 2, 1], '4 - 6 - 1\' - - - | 5 - 3 - 1 - - - | 2 - 4 - 6 - 4 - | 1 - - - . . . .', 0.2),
    S('golden', 'land', 'Counting Song', 'Golden Treasury', 104, 4, 53, 'major', ['harpsichord', 'bell', 'strings', 'harp'], 'clock', [1, 5, 6, 4], '1 2 3 5 3 - 1 - | 2 - 5 - 7 - 5 - | 6 5 3 1\' 6 - - - | 4 - 6 - 1\' - 6 -', [4, 1, 2, 5], '1\' - 6 4 6 - - - | 5 - 3 1 3 - - - | 4 3 2 4 6 - 4 - | 5 - 7 - 2\' - . .', 0.5),
    S('library', 'land', 'Overdue', 'Forgotten Library', 96, 3, 57, 'harmonic', ['piano', 'flute', 'strings', null], 'waltz', [1, 4, 5, 1], '1 - 3 5 - 3 | 4 - 6 1\' - 6 | 7 - 5 2\' - 7 | 1\' - - 5 - -', [6, 1, 4, 5], '6 - 1\' 3\' - 1\' | 5 - 3 5 - 3 | 4 - 6 4 - 1 | 5 - 7 5 - .', 0.2),
    S('sewers', 'land', 'Something in the Pipes', 'Dank Sewers', 88, 4, 51, 'phrygian', ['reed', 'mallet', 'cello', null], 'clock', [1, 1, 2, 1], '1 . 1 3 . 3 2 . | 1 . 5, . 1 . . . | 2 . 2 4 . 6 4 . | 3 . 1 . 5, . . .', [4, 6, 2, 1], '4 . 6 . 4 . 1 . | 6 . 1\' . 6 . 3 . | 2 . 4 . 6 . 4 . | 1 . . . 1 . . .', 0.3),
    S('workshop', 'land', 'Still Wound', 'Mechanical Workshop', 112, 4, 50, 'mixolydian', ['mallet', 'reed', 'strings', null], 'clock', [1, 7, 4, 1], '1 3 5 3 1 3 5 - | 7, 2 4 2 7, 2 4 - | 4 6 1\' 6 4 6 1\' - | 5 - 3 - 1 - . .', [5, 4, 7, 1], '5 - 5 4 2 - 7, - | 4 - 4 6 1\' - 6 - | 7 - 4 - 2 - 4 - | 1 - 3 - 1 - . .', 0.1),
    S('prison', 'land', 'Counting the Days', 'Obsidian Prison', 70, 4, 47, 'minor', ['cello', 'choir', 'strings', null], 'march', [1, 1, 6, 5], '1 - - - . . 5, - | 3 - - 1 5 - - - | 6 - - 3 1 - - - | 2 - - - 5, - - -', [4, 6, 7, 1], '4 - - - 6 - - - | 3 - - - 6 - - - | 2 - - 4 7 - - - | 5 - 3 - 1 - - -'),
    S('spectral', 'land', 'They Were Here Too', 'Spectral Plane', 72, 3, 52, 'minor', ['choir', 'glass', 'strings', 'bell'], 'none', [1, 3, 4, 1], '5 - - 1\' - - | 7 - 5 3 - - | 6 - 4 1\' - - | 5 - - - - -', [6, 7, 1, 5], '3\' - - 1\' - 6 | 2\' - - 7 - 4 | 1\' - 5 3 - - | 5 - - 2 - -', 0.8),
    S('garden', 'land', 'Moon, Mind the Roses', 'Moonlit Garden', 80, 4, 50, 'lydian', ['flute', 'strings', 'strings', 'harp'], 'soft', [1, 2, 1, 5], '5 - 3 - 1\' - - 7 | 6 - 4 - 2 - - - | 3 - 5 - 1\' - - 5 | 7 - - 5 2 - - -', [6, 3, 2, 1], '1\' - 3\' - 6 - - - | 7 - 5 - 3 - - - | 4 - 6 - 2\' - - 6 | 1\' - - - . . . .', 0.8),
    S('astral', 'land', 'Tides of Nothing', 'Astral Sea', 74, 4, 56, 'lydian', ['glass', 'strings', 'choir', 'harp'], 'none', [1, 3, 6, 2], '3 - - 5 - - 7 - | 5 - - 3 - - 7, - | 1\' - - 6 - - 3 - | 4 - - 6 - - 2\' -', [5, 1, 2, 1], '7 - - 5 - - 2\' - | 5 - - 3 - - 1 - | 6 - - 4 - - 2 - | 1 - - - . . . .', 1),

    S('boss0', 'guardian', 'The Bone Tyrant', 'Morvath', 132, 4, 50, 'minor', ['brass', 'strings', 'strings', null], 'chase', [1, 1, 6, 5], '1 . 1 1 3 - 1 - | 5 . 5 4 3 - 1 - | 6 . 6 5 3 - 1 - | 2 - 5 - 7 - 5 -', [4, 1, 7, 5], '4 - 6 - 1\' - 6 - | 5 - 3 - 1 - 3 - | 7 - 2\' - 4\' - 2\' - | 5 - - - 5 5 5 5'),
    S('boss1', 'guardian', 'The Molten Colossus', 'Ignarok', 120, 4, 52, 'phrygian', ['brass', 'organ', 'choir', null], 'taiko', [1, 2, 1, 7], '1 - 1 - 2 - 1 - | 4 - 2 - 6, - 2 - | 1 - 1 - 3 - 5 - | 7, - 2 - 4 - - -', [4, 1, 2, 1], '6 - 4 - 1 - 4 - | 5 - 3 - 1 - 3 - | 2 4 6 4 2 4 6 - | 1 - 1 - 1 - - -'),
    S('boss2', 'guardian', 'The Hollow Archlich', 'Vael’Zhur', 150, 3, 57, 'harmonic', ['organ', 'harpsichord', 'choir', null], 'waltz', [1, 5, 1, 4], '1\' 7 1\' 5 3 5 | 7 5 2 5 7 2\' | 1\' 5 3 5 1\' 3\' | 4\' - 1\' - 6 -', [6, 4, 5, 5], '3\' 1\' 6 1\' 3\' - | 1\' 6 4 6 1\' - | 2\' 7 5 7 2\' - | 7 - 5 - 2 -'),
    S('boss3', 'guardian', 'Sovereign of the Void', 'Xul’thaen', 140, 4, 48, 'dominant', ['choir', 'brass', 'organ', 'strings'], 'storm', [1, 2, 7, 1], '1 - - 3 5 - 3 - | 6 - - 4 2 - 4 - | 7 - - 4 2 - 7, - | 1 - 3 - 5 - 1\' -', [4, 1, 2, 1], '4\' - - 1\' 6 - 4 - | 3\' - - 1\' 5 - 3 - | 2\' - 6 - 4 - 2 - | 1 - - - 1 1 1 1'),
    S('boss4', 'guardian', 'The Star Dragon', 'Aurelith', 136, 4, 52, 'dorian', ['strings', 'brass', 'choir', 'harp'], 'storm', [1, 4, 3, 7], '1 - - 5 1\' - - 7 | 6 - - 4 1\' - - - | 7 - - 5 3 - - 5 | 4 - - 2 7 - - -', [1, 3, 4, 7], '1\' - 3\' - 5\' - 3\' - | 7 - 3\' - 5\' - - - | 4\' - 1\' - 6 - 1\' - | 2\' - 4\' - 7 - - -', 0.3),
    S('boss5', 'guardian', 'The Dreaming Eye', 'Oneiros', 132, 3, 55, 'hungarian', ['musicbox', 'organ', 'choir', 'glass'], 'waltz', [1, 6, 1, 5], '5 - 1\' - 3\' - | 1\' - 6 - 3 - | 5 - 3 - 1 - | 7 - 5 - 2 -', [6, 1, 6, 5], '3 - 6 - 1\' - | 5 - 3 - 5 - | 6 - 1\' - 3\' - | 2\' - 7 - 5 -', 0.6),
    S('boss6', 'guardian', 'Seven of Us Stood Here', 'Karnoth', 108, 4, 48, 'minor', ['brass', 'cello', 'strings', null], 'taiko', [1, 4, 1, 5], '1 - . 1 . 1 3 - | 4 - . 4 . 6 4 - | 1 - . 1 . 3 5 - | 5 - . 2 . 5, - -', [6, 6, 5, 1], '6 - - - 3 - 6 - | 1\' - - - 6 - 3 - | 5 - - - 7 - 5 - | 1 - - - . . . .'),
    S('boss7', 'guardian', 'The Rest of the Song', 'The Lullaby', 120, 3, 52, 'minor', ['musicbox', 'choir', 'strings', 'bell'], 'waltz', [1, 6, 3, 5], '5 - 5 3\' - - | 1\' - 6 1\' - - | 5 - 3 7 - 5 | 2 - - 5 - -', [4, 1, 5, 1], '4 - 6 1\' - 6 | 5 - 3 1 - - | 2 - 5 7 - 5 | 1 - - - - -', 0.6),
    S('boss8', 'guardian', 'Canon at the Mirror', 'The Other One', 150, 4, 54, 'minor', ['harpsichord', 'fiddle', 'strings', null], 'chase', [1, 7, 6, 5], '1 3 5 1\' 5 3 1 - | 7, 2 4 7 4 2 7, - | 6 1\' 3\' 1\' 6 3 1 - | 5 7 2\' 7 5 2 5, -', [4, 1, 6, 5], '1\' 6 4 1 4 6 1\' - | 5 3 1 3 5 1\' 5 - | 3\' 1\' 6 3 6 1\' 3\' - | 2\' 7 5 2 5 - - -'),
    S('boss9', 'guardian', 'The Sitting Tree', 'Old Rot', 96, 4, 50, 'dorian', ['reed', 'cello', 'choir', 'mallet'], 'taiko', [1, 7, 4, 1], '1 - 5, - 1 - 3 - | 2 - 7, - 4 - - - | 6 - 4 - 1 - 4 - | 5 - 3 - 1 - - -', [3, 4, 7, 1], '5 - 7 - 3 - 5 - | 6 - 1\' - 4 - 6 - | 7 - 4 - 2 - 4 - | 1 - - - . . . .'),
    S('boss10', 'guardian', 'We Held Anyway', 'Captain Hale', 116, 4, 55, 'minor', ['brass', 'flute', 'strings', null], 'march', [1, 1, 4, 5], '1 - 1 1 5 - 5 - | 3 - 1 3 5 - - - | 6 - 4 6 1\' - 6 - | 5 - 2 - 5 - . .', [6, 3, 7, 5], '1\' - 1\' 6 3 - 6 - | 5 - 7 5 3 - 5 - | 4 - 4 2 7 - 4 - | 5 - - - 2 - - -'),
    S('rival', 'guardian', 'After You. No, After Me.', 'A duel with a rival', 138, 4, 55, 'major', ['fiddle', 'harpsichord', 'strings', null], 'jig', [1, 4, 1, 5], '1 3 5 3 1\' - 5 - | 6 4 6 1\' 6 - 4 - | 5 3 1 3 5 - 3 - | 2 5 7 5 2\' - . .', [6, 4, 2, 5], '1\' - 6 3 6 - 1\' - | 6 - 4 1 4 - 6 - | 4 2 4 6 4 - 2 - | 5 7 2\' 7 5 - . .'),
    S('last', 'guardian', 'Nobody Left It On', 'Behind the last door', 126, 3, 50, 'minor', ['choir', 'strings', 'organ', 'glass'], 'storm', [1, 4, 1, 5], HOME_A, [6, 4, 5, 1], HOME_B, 0.3),

    S('orchard', 'land', 'Upside Down Is a Point of View', 'The Hanging Orchard', 98, 3, 57, 'major', ['flute', 'mallet', 'strings', 'harp'], 'waltz', [1, 4, 2, 5], '3 - 5 1\' - 5 | 6 - 4 1 - 4 | 2 - 4 6 - 4 | 5 - 7 2\' - -', [6, 3, 4, 1], '1\' - 6 3 - 6 | 7 - 5 3 - 5 | 6 - 4 6 1\' - | 1\' - 5 1 - .', 0.5),
    S('shoals', 'land', 'Ring Once for Fog', 'The Bell Shoals', 78, 4, 52, 'dorian', ['bell', 'choir', 'cello', 'glass'], 'soft', [1, 4, 7, 1], '5 - - 1 - - 5 - | 6 - - 4 - - 1\' - | 7 - - 4 - - 2 - | 3 - - 5 - - - -', [3, 7, 4, 1], '7 - - 5 - - 3 - | 4 - - 7 - - 2\' - | 1\' - - 6 - - 4 - | 5 - - 1 - - . .', 0.6),
    S('glass', 'land', 'Lightning, Written Down', 'The Glass Dunes', 90, 4, 54, 'hungarian', ['harpsichord', 'glass', 'strings', 'glass'], 'clock', [1, 6, 1, 5], '1 - 3 4 5 - 3 - | 6 - 5 - 3 - 1 - | 5 - 4 3 1 - 3 - | 2 - 5 - 7 - - -', [6, 1, 5, 1], '1\' - 6 - 3 - 6 - | 5 - 3 - 1 3 5 - | 7 - 5 4 2 - 5 - | 1 - - - . . . .', 0.7),
    S('farlight', 'land', 'The Last Lamp on the Coast', 'The Far Light', 68, 4, 53, 'lydian', ['cello', 'flute', 'choir', 'harp'], 'none', [1, 5, 6, 2], '5 - - - 3 - 1 - | 2 - - - 5 - 7 - | 6 - - - 3 - 1\' - | 2\' - - - 6 - - -', [4, 1, 2, 1], '1\' - - - 6 - 4 - | 5 - - - 3 - 1 - | 4 - - - 6 - 2\' - | 1\' - - - - - . .', 0.9),

    S('giantshell', 'guardian', 'A Thousand Years per Verse', 'On Old Mossback', 104, 4, 48, 'dorian', ['brass', 'reed', 'choir', null], 'taiko', [1, 7, 4, 1], '1 - - 5, 1 - 3 - | 2 - - 7, 2 - 4 - | 4 - - 6 1\' - 6 - | 5 - 3 - 1 - - -', [3, 4, 7, 5], '3 - 5 - 7 - 5 - | 6 - 4 - 1\' - - - | 7 - 4 - 2 - 4 - | 5 - - - 2 - 5 -'),
    S('giantfur', 'guardian', 'Hold On to Grandmother', 'On Grandmother Winter', 118, 3, 50, 'minor', ['brass', 'musicbox', 'choir', 'strings'], 'taiko', [1, 3, 6, 5], '1 - 1 5 - 3 | 3 - 3 7 - 5 | 6 - 6 1\' - 6 | 5 - 2 5 - -', [4, 1, 7, 1], '4 - 6 1\' - 6 | 5 - 3 1 - 3 | 7 - 4 2 - 4 | 1 - - 5, - -', 0.4),
    S('giantskin', 'guardian', 'Small Hands, Very Large Heart', 'On the Mother of Small Stars', 110, 4, 52, 'lydian', ['strings', 'glass', 'choir', 'harp'], 'taiko', [1, 2, 6, 5], '1 - 5 - 1\' - 5 - | 2 - 6 - 2\' - 6 - | 3 - 6 - 3\' - 1\' - | 2\' - 7 - 5 - - -', [3, 6, 2, 1], '5 - 7 - 3\' - 7 - | 6 - 1\' - 3 - 6 - | 4 - 6 - 2\' - 6 - | 5 - 3 - 1 - - -', 0.8),

    S('festival', 'story', 'Nobody Goes to Bed', 'A festival in Lanternrest', 132, 4, 55, 'mixolydian', ['fiddle', 'flute', 'strings', 'mallet'], 'jig', [1, 7, 4, 1], '5 3 1 3 5 - 1\' - | 7 4 2 4 7 - 4 - | 6 4 1 4 6 1\' 6 4 | 5 3 2 3 1 - . .', [4, 1, 7, 1], '1\' - 1\' 6 4 - 6 - | 1\' - 5 3 5 - - - | 2\' 7 4 7 2\' - 7 - | 1\' 5 3 5 1\' - . .', 0.3),
    S('kitchen', 'story', 'Table Three Would Like to Know', 'The café, when it is busy', 126, 4, 53, 'major', ['piano', 'mallet', 'strings', null], 'clock', [1, 6, 2, 5], '1 3 . 5 . 3 1\' - | 6 3 . 1 . 3 6 - | 4 . 2 4 6 . 4 . | 5 . 7 5 2 - . .', [4, 1, 2, 1], '6 . 1\' 6 4 - 1 - | 5 . 3 5 1\' - 5 - | 4 6 . 2\' . 6 4 - | 1\' . 5 . 1 - . .', 0.1),
    S('inkwash', 'story', 'One Brush, One Afternoon', 'Inside Five Red Seals', 60, 4, 57, 'minor', ['reed', 'harp', 'cello', null], 'none', [1, 3, 7, 1], '1 - - - . . 3 - | 5 - - 7 - - - - | 4 - - - 2 - . . | 1 - - - - - . .', [6, 3, 5, 1], '3\' - - - 1\' - . . | 7 - - 5 - - - - | 2 - - 5 - - . . | 1 - - - . . . .', 0.3),
    S('pixels', 'story', 'Insert Coin', 'Inside Level One', 150, 4, 57, 'major', ['mallet', 'harpsichord', 'organ', 'mallet'], 'chase', [1, 5, 6, 4], '1 5 1\' 5 3 5 1\' . | 7 5 2 5 7 5 2\' . | 6 3 6 1\' 3\' 1\' 6 . | 4 6 1\' 6 4 6 4 .', [4, 5, 1, 1], '1\' . 6 . 4 6 1\' . | 2\' . 7 . 5 7 2\' . | 3\' 1\' 5 1\' 3\' 1\' 5 . | 1\' . 1\' . 1\' - . .'),
    S('crayon', 'story', 'The Sun Has a Face', 'Inside My House, by Me', 112, 4, 60, 'major', ['musicbox', 'reed', 'strings', null], 'soft', [1, 1, 4, 5], '5 5 3 . 5 5 3 . | 1 2 3 4 5 - . . | 6 6 4 . 6 6 4 . | 5 4 3 - 2 - . .', [6, 4, 5, 1], '3 3 6 - 3 3 6 - | 4 - 6 - 1\' - - . | 7 5 7 5 2 - 2 . | 1 - 3 - 1 - . .', 0.4),
    S('oilnight', 'story', 'He Painted It Turning', 'Inside Night, Turning', 84, 3, 55, 'lydian', ['strings', 'piano', 'strings', 'harp'], 'waltz', [1, 2, 6, 3], '5 - 1\' 7 - 5 | 6 - 2\' 1\' - 6 | 3\' - 1\' 6 - 3 | 5 - 7 3 - -', [6, 2, 5, 1], '6 - 1\' 3\' - 1\' | 2\' - 6 4 - 6 | 7 - 5 2 - 5 | 1 - - 3 - .', 0.8),
    S('voyage', 'story', 'Nothing Under the Keel', 'Aboard your ship', 108, 4, 55, 'mixolydian', ['brass', 'fiddle', 'strings', 'harp'], 'march', [1, 7, 4, 1], '1 - - 5 - - 1\' - | 7 - - 4 - - 2 - | 4 - - 6 - - 1\' - | 5 - - - 3 - 5 -', [4, 1, 7, 1], '1\' - - 6 4 - 6 - | 3\' - - 1\' 5 - - - | 2\' - - 7 4 - 7 - | 1\' - - - . . . .', 0.5),
    S('gull', 'guardian', 'Your Lanterns or Your Lunch', 'Chased by the Borrowed Spoon', 144, 4, 52, 'harmonic', ['fiddle', 'reed', 'brass', 'harpsichord'], 'jig', [1, 5, 1, 5], '1 3 5 3 1\' 7 5 - | 7 5 2 5 7 2\' 7 - | 1\' 5 3 5 6 5 3 1 | 2 4 5 4 2 - . .', [4, 1, 5, 1], '4 6 1\' 6 4 - 6 - | 5 3 1 3 5 - 1\' - | 2\' 7 5 7 2\' 4\' 2\' - | 1\' 5 3 2 1 - . .'),
    S('hush', 'guardian', 'The Long Night', 'When the Hush comes to Lanternrest', 112, 4, 48, 'minor', ['strings', 'bell', 'choir', 'brass'], 'taiko', [1, 6, 4, 5], '1 - - 3 5 - - 3 | 6 - - 5 3 - 1 - | 4 - - 6 1\' - 6 - | 5 - - - 7 - 5 -', [6, 3, 7, 1], '1\' - 6 - 3 - 6 - | 7 - 5 - 3 - 5 - | 2\' - 7 - 4 - 7 - | 1\' - - - 5 - - -', 0.3),
    S('lamplit', 'story', 'Who Ate the Last One', 'A mystery in Lanternrest', 84, 4, 50, 'dorian', ['piano', 'reed', 'cello', null], 'soft', [1, 4, 1, 5], '1 . 3 . 4 5 . . | 4 . 6 . 5 4 . . | 3 . 1 . 7, 1 . . | 2 . 4 . 5 - - -', [6, 2, 5, 1], '6 . 5 . 3 1 . . | 4 . 2 . 1\' 6 . . | 5 . 7 . 2\' 7 . . | 1\' - . 5 1 - . .', 0.3),
    S('saddle', 'story', 'Mind the Ears', 'Riding a giant between the stars', 96, 4, 50, 'lydian', ['brass', 'flute', 'choir', 'harp'], 'march', [1, 2, 1, 5], '1 - - 3 5 - - - | 6 - - 4 2 - - - | 5 - - 7 1\' - 7 5 | 5 - - - 2 - 5 -', [6, 4, 2, 1], '3\' - - 1\' 6 - - - | 1\' - - 6 4 - - - | 2\' - 6 - 4 - 6 - | 5 - 3 - 1 - - -', 0.7),
    S('doodle', 'story', 'I Did This One Myself', 'Inside a picture of your own', 120, 4, 55, 'major', ['mallet', 'musicbox', 'glass', 'mallet'], 'soft', [1, 6, 4, 5], '3 . 5 . 1\' - . . | 1 . 3 . 6 - . . | 4 . 6 . 1\' 6 4 . | 5 . 2 . 7 - . .', [4, 5, 3, 1], '6 . 1\' . 4\' - . . | 7 . 2\' . 5 - . . | 3\' . 7 . 5 7 . . | 1\' . 5 . 1 - . .', 0.6),

    S('dawn', 'story', 'Everyone Home', 'The true ending', 92, 3, 53, 'major', ['strings', 'flute', 'choir', 'harp'], 'waltz', [1, 4, 1, 5], HOME_A, [6, 4, 5, 1], HOME_B, 0.9),
    S('alone', 'story', 'The Empty Chair', 'The other endings', 60, 4, 50, 'minor', ['piano', 'cello', 'strings', null], 'none', [1, 6, 3, 7], '1 - - 5 - - 3 - | 6 - - 1\' - - 3 - | 5 - - 7 - - 5 - | 4 - 2 - 7, - - -', [4, 1, 6, 5], '4 - - 6 - - 1\' - | 3\' - - 1\' - - 5 - | 6 - 1\' - 3\' - - - | 2\' - - - 7 - - -', 0.2),
].map(s => [s.id, s]));

export interface Note { /** In eighths from the start of the line. */ at: number; len: number; /** Steps above the root, 0 is the root itself. */ step: number; }
/** Turns a written line into notes. */
export function read(line: string): Note[] {
    const out: Note[] = []; let at = 0;
    for (const t of line.replace(/\|/g, ' ').trim().split(/\s+/)) {
        if (t === '-') { if (out.length && out[out.length - 1].at + out[out.length - 1].len === at) out[out.length - 1].len++; }
        else if (t !== '.') out.push({ at, len: 1, step: Number(t[0]) - 1 + (t.includes('\'') ? 7 : 0) - (t.includes(',') ? 7 : 0) });
        at++;
    }
    return out;
}
export const lineLength = (line: string) => line.replace(/\|/g, ' ').trim().split(/\s+/).length;
/** Which song belongs to a guardian. Rivals share one, and the last door has its own. */
export const songOfBoss = (i: number) => SONGS[`boss${i}`] ? `boss${i}` : i === 11 ? 'last' : 'rival';
