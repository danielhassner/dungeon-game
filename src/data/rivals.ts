/** Other people who think this dungeon is theirs to beat. One of them is ahead of you in every adventure. */
export interface Rival {
    id: string; name: string; full: string; icon: string; color: string; classId: string; weapon: string; weaponColor: string; armor: string;
    /** Index into BOSSES, for when it comes to blows. */ boss: number; /** Seconds they need for a floor. */ pace: number; style: 'melee' | 'ranged'; /** How they feel about you, from cold to warm. */
    tag: string; hello: string; again: string[]; race: string; won: string; lost: string; trouble: string; saved: string; down: string; duel: string; beaten: string; beat: string; gift: string; friend: string; ally: string[]; town: string[]; taunt: string[]; epilogue: string;
}
export const RIVALS: Rival[] = [
    {
        id: 'isolde', name: 'Isolde', full: 'Isolde Quickly', icon: '🗝️', color: '#e85a8a', classId: 'rogue', weapon: 'dagger', weaponColor: '#ffd75a', armor: '#5a3a4a', boss: 12, pace: 85, style: 'melee', tag: 'Opens everything first',
        hello: '“Oh! Company. I am Isolde, I was here first, and that chest behind you was empty when I found it. Mostly.”', again: ['“You again! Did you get shorter?”', '“I left you a chest. I did not leave you what was in it.”'],
        race: '“First one to the next guardian buys nobody anything and is insufferable about it. Deal?”', won: '“You beat me? You? Fine. FINE. Here. It was heavy anyway.”', lost: '“What kept you? I have had a nap, a sandwich and a small existential crisis.”',
        trouble: '“I had this completely under control until just now!”', saved: '“That was... you could have just walked past. I would have walked past. I think I would have walked past.”', down: 'Isolde is down! Help her up when it is safe.',
        duel: '“No chests. No tricks. I only want to know. Please.”', beaten: '“Ow. Yes. Good. I needed that more than I thought.”', beat: '“Ha! Up you get. Nobody saw. I will tell everyone, but nobody saw.”',
        gift: '“Here. I stole it for you. That is the nicest thing I know how to say.”', friend: '“I have opened every lock there is, and there was never anybody on the other side. Then you turned up. Can I come and live where you live?”',
        ally: ['“Behind you! You are welcome!”', '“I am robbing it while you hit it!”', '“This is the best friend I have ever had and I am NOT CRYING.”'], town: ['“I have not stolen anything for nine days. I keep the list on my wall.”', '“They gave me a key. To a door. And it is my door.”'], taunt: ['Isolde has picked the lock on floor #', 'Isolde waves from floor #'],
        epilogue: 'Isolde Quickly never locked her door again. Things kept appearing on other people’s doorsteps: lost rings, old letters, one cat.',
    },
    {
        id: 'barnaby', name: 'Barnaby', full: 'Sir Barnaby Thrum', icon: '🥁', color: '#f0a03a', classId: 'warrior', weapon: 'hammer', weaponColor: '#c8d2de', armor: '#9a8a6a', boss: 13, pace: 110, style: 'melee', tag: 'Louder than the monsters',
        hello: '“HELLO! I am Sir Barnaby Thrum! I am NOT LOST! I have been past this pillar FOUR TIMES ON PURPOSE!”', again: ['“FRIEND! Or foe! I forget which, but it is YOU!”', '“I HAVE SLAIN ELEVEN AND A HALF! Do not ask about the half!”'],
        race: '“A RACE! To the next guardian! On your marks! I have already started!”', won: '“MAGNIFICENT! You were like the WIND! Smaller than the wind! But FAST!”', lost: '“VICTORY! Sit! Breathe! I will tell you about my route! It was MOSTLY WALLS!”',
        trouble: '“I AM WINNING! I am winning LESS than before! HELP!”', saved: '“Nobody has ever come back for me.” A pause, and quietly: “I am usually too loud to need it.”', down: 'Sir Barnaby is down! Help him up when it is safe.',
        duel: '“I have never lost! Because nobody has ever said yes! WILL YOU SAY YES?”', beaten: '“I LOST! It is WONDERFUL down here! I can see the CEILING!”', beat: '“UP! UP! You nearly had me! I shall say you DID have me! It is a better story!”',
        gift: '“I made you this! I am BAD AT MAKING THINGS! I hope it is a sword!”', friend: '“I shout so that it does not get quiet.” He looks at his boots. “It is not so bad, being quiet, when you are here. May I come home with you?”',
        ally: ['“NOT ON MY WATCH!”', '“HIT IT! HIT IT TOGETHER! LIKE A DUET!”', '“FOR SOUP!”'], town: ['“They asked me to call the children in for supper! They can hear me from EVERY ISLAND!”', '“I whispered yesterday. Ask anyone. Well, ask the goat.”'], taunt: ['You hear Barnaby singing from floor #', 'A distant voice: “FLOOR #! IT HAS STAIRS!”'],
        epilogue: 'Sir Barnaby Thrum calls the whole island to supper every evening. On still nights, people climb out of the dungeon just by following the noise.',
    },
    {
        id: 'ferrow', name: 'Ferrow', full: 'Madame Ferrow', icon: '📜', color: '#7a6cf0', classId: 'mage', weapon: 'staff', weaponColor: '#9fe8ff', armor: '#3a3560', boss: 14, pace: 100, style: 'ranged', tag: 'Has read the ending',
        hello: '“You are standing on my notes. No, stay. You have improved them. I am Madame Ferrow, and I am going to prove that this place is alive. Try not to die near my sentences.”', again: ['“Ah. My favourite variable.”', '“I predicted you would be dead by now. I am delighted to be wrong. Write that down.”'],
        race: '“An experiment. We both walk to the next guardian. I hypothesise that I will be first, and smug.”', won: '“Hm. Unexpected. Reproducible? No, do not answer that. Take this, it was the control.”', lost: '“As predicted. I did leave you some margin for feelings.”',
        trouble: '“Kindly remove these. I am in the middle of a footnote!”', saved: '“I had already written my last line, you know. It was quite good. Now I shall have to think of another. How inconvenient. How... thank you.”', down: 'Madame Ferrow is down! Help her up when it is safe.',
        duel: '“I have a theory about you. It cannot be tested politely.”', beaten: '“Conclusive. I am, it seems, second. I have never been second. It is roomier than I expected.”', beat: '“Up. You dropped your guard on the third step. You always do. I have diagrams.”',
        gift: '“I finished this last night. There is a page in it about you. Do not read it in front of me.”', friend: '“I came here to prove this place is alive. It is. It is lonely, and so was I, and one of us found somebody first. Is there a library where you live?”',
        ally: ['“Left flank. No, its left.”', '“Hypothesis: it dislikes fire.”', '“I am not worried about you. I am merely counting your heartbeats.”'], town: ['“The library was in alphabetical order. By FIRST NAME. I have never been so needed.”', '“I have stopped writing about endings. It is mostly soup recipes now.”'], taunt: ['A note on the wall: “Floor #. Tedious. F.”', 'Ferrow has published her findings on floor #'],
        epilogue: 'Madame Ferrow finished her book. The last chapter is one line long. It says: it only wanted somebody to come.',
    },
    {
        id: 'tick', name: 'Tick', full: 'Tick of the Long Shot', icon: '🎯', color: '#4fc08d', classId: 'ranger', weapon: 'bow', weaponColor: '#c98a4a', armor: '#3d5a46', boss: 15, pace: 95, style: 'ranged', tag: 'Frightened of everything, misses nothing',
        hello: '“Don’t shoot! Sorry. I nearly shot you. Three times. I am Tick. I am only here because I am more scared of going home without it than of... all this.”', again: ['“Oh, it is you! I have not slept! How are you!”', '“I counted the arrows in the ceiling. They are all mine.”'],
        race: '“We could... go down at the same time? And see who gets there? Then I would know somebody was there. On the other stairs. That would be nice.”', won: '“You made it! I kept listening for you. I got lost listening. Here, you won this.”', lost: '“I won? I never win. I ran the whole way. Something was behind me. I think it was me.”',
        trouble: '“There are more of them than arrows! I can count! I wish I could not count!”', saved: '“You came back. Everyone says they will come back.”', down: 'Tick is down! Help them up when it is safe.',
        duel: '“If I can face you, I can face the next one. Can I be frightened of you for a bit? On purpose?”', beaten: '“I am on the floor and I am not scared. Huh. HUH.”', beat: '“Did I... are you all right? I am so sorry. That was AMAZING. I am so sorry.”',
        gift: '“It is my lucky arrow. Well, it is the metal from it. It never hit anything. I think it was waiting.”', friend: '“I came down for a cure for my sister. She wrote. She got better in spring. I have been down here all summer because I did not know how to stop. Can I stop at yours?”',
        ally: ['“I have got your back! I have got everyone’s back! I am very high up!”', '“Got it! Got it. Got it?”', '“I am scared and I am DOING IT ANYWAY!”'], town: ['“My sister is coming to visit. I have told her about the goat.”', '“I sleep now. It is like being down there, but nothing happens. I love it when nothing happens.”'], taunt: ['An arrow with a note in it: “floor #. sorry. tick”', 'Tick has reached floor # at a run'],
        epilogue: 'Tick’s sister came to visit and stayed. The two of them keep the watch on the north rock, and nothing has happened there for years. They love it.',
    },
];
export const rivalById = (id: string) => RIVALS.find(r => r.id === id);
/** How much they have to like you before they say so. */
export const FRIEND_AT = 5;
export const REGARD = ['Cold', 'Curious', 'Warming up', 'Fond of you', 'Nearly says it', 'Friend'];
