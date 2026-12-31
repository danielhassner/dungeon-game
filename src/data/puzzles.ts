/** Runes, and the ways an old mural might hint at each. */
export interface Rune { id: string; icon: string; color: string; clues: string[]; }
export const RUNES: Rune[] = [
    { id: 'flame', icon: '🔥', color: '#ff8a3a', clues: ['what eats everything and starves in the rain', 'the guest who leaves only ash'] },
    { id: 'rain', icon: '💧', color: '#6fc4ff', clues: ['what falls all day and is never hurt', 'the traveler who runs but has no legs'] },
    { id: 'moon', icon: '🌙', color: '#dfe4ff', clues: ['the lantern nobody lit', 'who shrinks to nothing and always comes back'] },
    { id: 'root', icon: '🌿', color: '#7fe08a', clues: ['who drinks with its feet', 'what grows down so it can grow up'] },
    { id: 'star', icon: '⭐', color: '#ffe48a', clues: ['the eyes that only open in the dark', 'what you wish on after it is gone'] },
    { id: 'wind', icon: '🌬️', color: '#b8f4e4', clues: ['who opens doors and never comes in', 'the singer without a mouth'] },
    { id: 'bone', icon: '🦴', color: '#efe6d0', clues: ['what you carry all your life and never see', 'the last of you to leave'] },
    { id: 'heart', icon: '❤️', color: '#ff7a9a', clues: ['the drummer who never rests', 'what can break without making a sound'] },
];
/** The first answer is the right one. They are shuffled before anyone sees them. */
export const RIDDLES: { q: string; a: string[] }[] = [
    { q: 'I have a bed but never sleep, a mouth but never eat. What am I?', a: ['A river', 'A giant', 'A tomb', 'A mimic'] },
    { q: 'The more you take, the more you leave behind. What are they?', a: ['Footsteps', 'Coins', 'Promises', 'Breaths'] },
    { q: 'I am lighter than a feather, yet no hero holds me for an hour. What am I?', a: ['Your breath', 'A grudge', 'A ghost', 'A shield'] },
    { q: 'Feed me and I live. Give me a drink and I die. What am I?', a: ['Fire', 'A slime', 'Moss', 'The moon'] },
    { q: 'I speak every language, but only after you do. What am I?', a: ['An echo', 'A parrot', 'A lich', 'A book'] },
    { q: 'What belongs to you, yet others use it far more?', a: ['Your name', 'Your sword', 'Your gold', 'Your face'] },
    { q: 'I have cities without houses, forests without trees, and seas without water. What am I?', a: ['A map', 'A dream', 'The dead', 'A crystal'] },
    { q: 'You see me once in a minute, twice in a moment, never in a thousand years. What am I?', a: ['The letter M', 'A falling star', 'Mercy', 'A mistake'] },
    { q: 'The one who makes it sells it. The one who buys it never uses it. The one who uses it never knows. What is it?', a: ['A coffin', 'A potion', 'A trap', 'A crown'] },
    { q: 'I follow you all day and leave you every night. What am I?', a: ['Your shadow', 'Your luck', 'Hunger', 'A companion'] },
    { q: 'What gets wetter the more it dries?', a: ['A towel', 'A sponge', 'A fish', 'A slime'] },
    { q: 'Break me and I am better. Keep me whole and I am useless. What am I?', a: ['An egg', 'An oath', 'A lock', 'A heart'] },
    { q: 'What has a neck but no head, and wears a cap?', a: ['A bottle', 'A ghoul', 'A knight', 'A mushroom'] },
    { q: 'I can fill a hall and still weigh nothing. What am I?', a: ['Light', 'Gold', 'Fear', 'Dust'] },
    { q: 'What goes up when the rain comes down?', a: ['An umbrella', 'A wall', 'Steam', 'A prayer'] },
    { q: 'I have keys but open no door. What am I?', a: ['A piano', 'A jailer', 'A map', 'A chest'] },
    { q: 'Two in a corner, one in a room, none in a house, but one in a shelter. What am I?', a: ['The letter R', 'A spider', 'A ghost', 'A candle'] },
    { q: 'The more of me there is, the less you see. What am I?', a: ['Darkness', 'Gold', 'Time', 'Glass'] },
    { q: 'What must be given before it can be kept?', a: ['Your word', 'A gift', 'A secret', 'Blood'] },
    { q: 'I was tomorrow. I will be yesterday. What am I?', a: ['Today', 'Fate', 'A memory', 'The dungeon'] },
];
/** Scratched into the walls of hidden rooms. */
export const SECRET_NOTES = [
    '“If you are reading this, you also hit walls for no reason. Good.”', '“Day 40. The mimic and I have reached an understanding.”', '“I hid the good stuff here. I forgot where here was.”', '“There is a town under the stars. They keep a lantern lit for you.”',
    '“The Eye is not evil. It is just very, very tired.”', '“Do not trust the third stair.” There is no third stair.', '“I carved this so somebody would know I was here. Hello.”', '“The dragon ate the last sky. She said it tasted of oranges.”',
];
