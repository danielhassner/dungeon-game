import type { Power, StatBag } from './powers';

export interface Chapter { title: string; ask: string; goal: 'kills' | 'floors' | 'relic' | 'boss'; target: number; done: string; relic?: string; }
export interface Story { chapters: Chapter[]; power: Power; ultimate: string; reward: StatBag; banter: string[]; }

/** Three chapters for every kind of companion. Each finished chapter makes them stronger, and the last one unlocks a power. */
export const STORIES: Record<string, Story> = {
    'Wounded Vanguard': {
        power: 'bulwark', ultimate: 'avatar', reward: { armor: 6, hp: 25 },
        chapters: [
            { title: 'The Bridge', goal: 'kills', target: 25, ask: '“Help me earn back what I lost. Twenty-five of them for the ones who fell at the bridge.”', done: '“Twenty-five. I said their names, one for each. You were kind enough not to notice.”' },
            { title: 'The Banner', goal: 'relic', target: 1, relic: 'Torn Rampart Banner', ask: '“Our banner fell with the bridge. If it washed down here, I would know it anywhere.”', done: '“It still smells of rain. Look, here. That stitch is mine. I was terrible at it.”' },
            { title: 'Last to Fall Back', goal: 'boss', target: 1, ask: '“Whatever broke that bridge answers to a guardian. I would like to have a word.”', done: '“I was the last to fall back once. Never again. Where you stand, I stand.”' },
        ],
        banter: ['“Shields up. Always up.”', '“My knee says rain. We are underground.”', '“Stay behind me. Or beside me. Beside is good.”', '“The rampart had better soup.”'],
    },
    'Runic Initiate': {
        power: 'echo', ultimate: 'starfall', reward: { spell: 10, cdr: 4 },
        chapters: [
            { title: 'The Cold Memory', goal: 'floors', target: 2, ask: '“Something from the circle still follows me. Deeper. I can feel where it wants to go.”', done: '“It is quieter down here. Not gone. Listening.”' },
            { title: 'The Missing Page', goal: 'relic', target: 1, relic: 'Frostbitten Page', ask: '“I tore a page from the ritual before I ran. I need to know what I read aloud.”', done: '“Oh. It was never a summoning. It was a lullaby. I woke it up in the middle.”' },
            { title: 'Finish the Song', goal: 'kills', target: 40, ask: '“The memory is made of everything that died here afraid. Put forty of them to rest and I can sing the ending.”', done: '“There. Asleep at last. It left me something, I think. Listen: when I speak now, it echoes.”' },
        ],
        banter: ['“Technically this wall is a verb.”', '“Do not lick the runes. I am speaking from experience.”', '“Shh. The stones are gossiping.”', '“I counted the stars below us. Twice. The number changed.”'],
    },
    'Shadow Strider': {
        power: 'shadowClone', ultimate: 'thousandcuts', reward: { crit: 5, speed: 4 },
        chapters: [
            { title: 'Old Servants', goal: 'kills', target: 20, ask: '“The servants here still take orders from someone. Make some noise. I want to see who comes to look.”', done: '“Nobody came. That worries me more.”' },
            { title: 'The Hidden Door', goal: 'relic', target: 1, relic: 'Key Without Teeth', ask: '“There is a door in this dungeon that only opens for a key with no teeth. I used to have it.”', done: '“You found it. I told everyone I threw it away. I lied. I am trying to do less of that.”' },
            { title: 'What Was Behind It', goal: 'floors', target: 3, ask: '“The door is always three floors further down. Walk with me?”', done: '“It was a mirror. My shadow stepped out of it and asked if we were done running. I said yes.”' },
        ],
        banter: ['“I have been standing here for a while, actually.”', '“That chest blinked.”', '“You walk like a parade.”', '“Left. Trust me. Or right. It is all very sinister.”'],
    },
    'Forest Warden': {
        power: 'volley', ultimate: 'phoenixflight', reward: { damage: 8, crit: 3 },
        chapters: [
            { title: 'Undergrowth of Stone', goal: 'floors', target: 2, ask: '“The wardstone fell through the roots. Down is the only trail there is.”', done: '“Smell that? Sap. Something down here still remembers being a tree.”' },
            { title: 'The Wardstone', goal: 'relic', target: 1, relic: 'Grove Wardstone', ask: '“It hums when it is close to a friend. Keep an ear open.”', done: '“It hums louder near you than near me. I am choosing not to be hurt.”' },
            { title: 'Replanting', goal: 'boss', target: 1, ask: '“The grove will not grow under a guardian’s shadow. Bring one down and I can plant it here.”', done: '“One day somebody will find a forest at the bottom of the world and wonder. Let them.”' },
        ],
        banter: ['“Even the moss here is tired.”', '“One arrow. One brute. That is the deal.”', '“I miss birds. Not bats. Birds.”', '“Something is flowering. In here. Good for it.”'],
    },
    'Boneguard Squire': {
        power: 'executioner', ultimate: 'judgement', reward: { damage: 5, hp: 20 },
        chapters: [
            { title: 'The Oath', goal: 'kills', target: 30, ask: '“I swore to avenge my squad. Thirty should make it hurt.”', done: '“Thirty. It does not hurt less. I think I had the maths wrong.”' },
            { title: 'Four Tin Cups', goal: 'relic', target: 1, relic: 'Four Tin Cups', ask: '“We shared four cups between five of us. They will be in the dark somewhere, tied with red string.”', done: '“Still tied. Sit a moment. Have the fifth sip. That was always the best one.”' },
            { title: 'Sir', goal: 'boss', target: 1, ask: '“A squire becomes a knight by standing in front of something that should have killed them. Shall we?”', done: '“Nobody left to tap my shoulders with a sword. Would you? ... Thank you. It weighs less than I thought.”' },
        ],
        banter: ['“Did you hear that? No? Good. Me neither.”', '“I sharpened everything. Everything.”', '“My captain would have hated you. High praise.”', '“If I get bitten, you did not see me cry.”'],
    },
};
/** What a companion says when you win, nearly die, or stand around. */
export const REACTIONS = {
    boss: ['“Did we... did we just do that?”', '“Tell everyone I was braver.”', '“It is down! Do not poke it!”'],
    low: ['“You are bleeding on the scenery!”', '“Potion! Now!”', '“Stay with me!”'],
    legend: ['“That thing is humming.”', '“Dibs. No? Worth asking.”'],
    revive: ['“I saw a very bright garden.”', '“Five more minutes...”', '“I owe you one.”'],
};
