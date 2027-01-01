import type { Profile } from '../engine/profile';

/** What somebody in Lanternrest asks of you. Their stories carry on from one adventure to the next. */
export type Goal = 'parts' | 'count' | 'slay' | 'find' | 'gold' | 'depth';
export interface Ask {
    title: string; ask: string; goal: Goal; target: number; /** A part, a statistic, monster names with | between them, or the name of a lost thing. */ id?: string; done: string;
}
/** What the finished story gives every adventure from then on. */
export type GiftKind = 'potion' | 'mana' | 'map' | 'mount' | 'ward' | 'light' | 'glide' | 'ult' | 'mend' | 'haste' | 'reroll' | 'gold' | 'boon' | 'rivals' | 'skill';
export interface Tale { steps: Ask[]; after: string; gift: GiftKind; gives: string; /** What appears in town. */ sight: string; }

const A = (title: string, goal: Goal, id: string | undefined, target: number, ask: string, done: string): Ask => ({ title, goal, id, target, ask, done });
const T = (gift: GiftKind, gives: string, sight: string, after: string, ...steps: Ask[]): Tale => ({ gift, gives, sight, after, steps });
export const TALES: Record<string, Tale> = {
    baker: T('potion', 'You start every adventure with a warm loaf: one more healing potion', 'A bread oven on the square', '“The whole island wakes up to my bread now. I cried into the dough. It is better with salt.”',
        A('A Fire That Stays', 'parts', 'ember', 3, '“My oven will not hold a flame up here. The wind takes it. Could you bring me three Living Embers? Ask them nicely. They like that.”', '“Look at them. They are humming. They have not stopped since you put them in.”'),
        A('My Mother’s Starter', 'find', 'Jar of Old Dough', 1, '“When I ran, I dropped the jar. It is a hundred years of dough. It was my mother’s, and hers. It is somewhere down there, being patient.”', '“It is still alive! Of course it is. It has survived three wars and my brother.”'),
        A('First Morning', 'gold', undefined, 250, '“I want to give everybody on the island a free breakfast. Just once. I need 250 gold for flour, and somebody to say it is a good idea.”', '“They queued. They actually queued. Sit down, yours has the egg.”')),
    glassblower: T('mana', 'You start every adventure with one more mana elixir', 'Glass floats that catch the light', '“I made one for everyone who is still down there. When they come home, they can take theirs off the string.”',
        A('Sand From Somewhere Cold', 'parts', 'frost', 3, '“The best glass starts with ice that forgot how to melt. Three pieces. Do not put them in your pocket. Trust me.”', '“Hear that? It rings. Ordinary ice just sulks.”'),
        A('The Blue', 'parts', 'voidglass', 3, '“There was a blue my master could make and never explain. I think it was Voidglass. Bring me three and I will find out if I am brave.”', '“That is it. That is the blue. Oh, I wish I could show him.”'),
        A('Bring One Home', 'count', 'secrets', 2, '“I made two lanterns with nowhere to hang. Find two hidden rooms for me and leave one in each. Somebody may need to find the way out.”', '“Two lights in the walls. I will sleep better. So will someone else.”')),
    cartographer: T('map', 'The stairs down are marked on your map from the start of every floor', 'A great table map of the island', '“The map is finished, which is a lie. It will never be finished. Is that not wonderful?”',
        A('The Shape of Down', 'depth', undefined, 4, '“I have mapped eleven countries and not one staircase that stays put. Go to floor 4 and tell me which way you turned. I will wait.”', '“Left, left, down, scream, left. Yes. Yes, I see it.”'),
        A('Ink That Remembers', 'parts', 'ink', 3, '“Ordinary ink forgets where the walls were. Unspoken Ink never forgets anything. Three bottles should do.”', '“It is drawing the corner I left off. By itself. I am only a little frightened.”'),
        A('Here Be', 'depth', undefined, 8, '“The bottom half of the page still says HERE BE and nothing after it. Go to floor 8. Tell me what there be.”', '“Worse than dragons? Much worse? Good. I will use the red pen.”')),
    beekeeper: T('mount', 'Honeybell the bee will carry you. Pick her in your fellowship window', 'A row of humming hives', '“Honeybell follows you about the sky, you know. She has never done that for anyone who did not smell of smoke.”',
        A('Something Flowering', 'parts', 'thorn', 3, '“Bees will not live where nothing blooms. Bring me three Warm Thorns. I can get a rose out of them if I talk to them about my day.”', '“Two roses and something that is either a cabbage or a miracle.”'),
        A('The Queen', 'find', 'Sleeping Queen', 1, '“I had one queen left. I put her in a matchbox with a bit of wool and I lost her on the stairs. She will be cross. Be polite.”', '“There you are, your majesty. No, I know. I know. I am sorry.”'),
        A('Honeybell', 'slay', 'Giant Spider|Dream Moth', 8, '“One of the grubs is growing. And growing. She is the size of a pony. The webs down there scare her. Could you clear out eight spiders or moths, so she dares to fly?”', '“She let me scratch her behind the wing. Go on. She wants to take you somewhere.”')),
    'bell-ringer': T('ward', 'Every new floor begins with a shield that stops one blow', 'The bell tower', '“I ring it at dusk. One for each of you still out there. It takes a long time. I do not mind.”',
        A('A Tongue for the Bell', 'parts', 'gilt', 2, '“This bell has no clapper, so it has never said a word. Two lumps of Breathing Gold. It ought to have a good voice.”', '“Dong. Did you hear that? It said dong. First word!”'),
        A('The Three Who Did Not Hear', 'count', 'bosses', 2, '“I was meant to ring the alarm that night. I was asleep. Put two guardians in the ground for me, and I will try to ring without my hands shaking.”', '“They shook anyway. I rang it anyway.”'),
        A('Ring Them Home', 'find', 'Rope of the Old Bell', 1, '“The rope is still down there. Thirty years of hands on it, and mine the last. I would like to hold it again and do it right.”', '“There is a place worn smooth where my thumb goes. Listen, now. This one is for you.”')),
    lamplighter: T('light', 'You see further in the dark on every floor', 'A lamp on every path', '“Ninety-one lamps. I know all their names. The crooked one is called you.”',
        A('Oil', 'parts', 'ichor', 3, '“You will laugh. The best lamp oil is Cave Ichor. It smells like a wet dog and it burns like a promise. Three jars?”', '“It does smell. We will put that one by the cheesemonger.”'),
        A('My Ladder', 'find', 'Folding Ladder', 1, '“I can reach most of them if I jump. I am not a young person. My ladder folds up to the size of a book, and I have left it in hell.”', '“Ha! And it still squeaks. Hello, squeak.”'),
        A('The Dark Ones', 'slay', 'Wraith|Banshee|Phantasm|Ice Wraith|Shadow Guard', 10, '“Something down there eats light. I have seen it. I have seen the gaps it leaves. Ten of them, please. For the lamps I lost.”', '“I lit ten more, so we are even. I never liked arithmetic until now.”')),
    'kite-maker': T('glide', 'You can stay in the air half as long again', 'Kites over the island', '“The big red one is tied to your doorstep. If you ever get lost, follow the string.”',
        A('Silk', 'parts', 'silk', 3, '“Paper tears, linen sulks, but Dreaming Silk wants to go up. Three lengths, and I will make you something that wants to go up too.”', '“Hold this corner. No, hold it. HOLD IT. Good. We nearly lost you.”'),
        A('Test Pilot', 'count', 'glides', 6, '“I would test them myself but I have a thing about falling. Glide across to an island six times, and tell me if your hat stayed on.”', '“Six! And you still have both eyebrows. I owe the hat-maker money.”'),
        A('The Red One', 'parts', 'cloth', 4, '“My daughter’s kite was red. I have not been able to use red. I think I am ready. Four lengths of Wraithcloth, and I will dye it myself.”', '“Up it goes. Look at that. She would have said it was too small. She always said that.”')),
    'piano tuner': T('ult', 'Every new floor begins with your ultimate a quarter charged', 'A piano under the stars', '“Play something. Anything. It is only out of tune when nobody is listening.”',
        A('Eighty-Eight Teeth', 'parts', 'bone', 4, '“The keys rotted. I know what you will say, but Whispering Bone holds a pitch better than ivory, and nobody had to lose an elephant. Four pieces.”', '“A flat is a little rude. I like that in an A flat.”'),
        A('Middle C', 'find', 'Lost Tuning Fork', 1, '“I can tune eighty-seven notes by ear. I need the fork for the one in the middle. Everything hangs off the one in the middle.”', '“Mmmmmm. There. Now everything else knows where to stand.”'),
        A('A Duet', 'count', 'finales', 1, '“There is a song here for two people who have been through something. Help one of your companions finish their story, then come back and tell me how it ended. I need the last bar.”', '“Oh. It ends quietly. I had written something loud. Quiet is right.”')),
    gardener: T('mend', 'Taking the stairs to a new floor heals you by a third', 'A garden of night roses', '“The one by the gate came up by itself. I did not plant it. I think it heard about us.”',
        A('Good Dirt', 'slay', 'Zombie|Ghoul|Skeleton', 12, '“There is nothing to grow in up here but sky. But what falls down there turns to very good soil. Twelve of the dead ones. They would like to be useful, I think.”', '“Lovely and crumbly. Please do not tell the children what it is.”'),
        A('Seed', 'find', 'Packet of Moon Seeds', 1, '“I had a packet of moon seeds sewn into my coat. I gave the coat to a boy who was cold. He had gone by morning. The coat must be somewhere.”', '“It was folded. He folded it. Then maybe he got out. I am going to believe he got out.”'),
        A('Water From a Wish', 'count', 'wishes', 4, '“They will only open if they are watered with a wish. Throw four coins in the wells for me. Wish for anything. They are not fussy.”', '“Look. LOOK. They are glowing. Was one of those wishes for me? You soft thing.”')),
    'clock-mender': T('haste', 'Every new floor begins with a burst of speed', 'A clock that runs on starlight', '“It is always exactly now. I checked.”',
        A('Stubborn Parts', 'parts', 'gear', 4, '“I am building a clock for the square. Four Stubborn Gears, please. The stubborn ones are best. They refuse to be late.”', '“They argue with each other. That is called ticking.”'),
        A('What Time Did It Happen', 'find', 'Stopped Pocket Watch', 1, '“My watch stopped the moment I fell. I would like to know what time that was. It is the last thing I do not know about it.”', '“Ten past four. I was going to be home by five.” A small click. “There. It is running again.”'),
        A('Five More Minutes', 'depth', undefined, 6, '“I need to know if time runs slower at the bottom. Take this egg timer to floor 6 and see who wins.”', '“You were gone longer than the egg thought. Fascinating. Also, the egg is ruined.”')),
    puppeteer: T('reroll', 'You start every adventure with one more chance to change a boon', 'A puppet theatre', '“Tonight it is the one where you win. They always ask for the one where you win.”',
        A('Strings', 'parts', 'silk', 2, '“All my strings were cut. That is not a metaphor. Well. Two lengths of Dreaming Silk, and my little people can stand up again.”', '“Look, he is waving. I am not doing that. ...I am doing that.”'),
        A('The Villain', 'slay', 'Cultist|Lich|Hydromancer', 6, '“Every good show needs a bad one, and I want to get the walk right. Fight six people in robes for me, and remember how they flounce.”', '“Flounce, flounce, turn, curse. Oh, that is horrible. That is perfect.”'),
        A('The Hero', 'find', 'Puppet With No Face', 1, '“I never finished the hero. I could not think of a face. I dropped it and ran, and I have felt bad about it since. Would you look?”', '“Hold still. Chin up. There. I know what the face is now.”')),
    cheesemonger: T('gold', 'You start every adventure with 150 more gold', 'A very serious cheese cart', '“They said you cannot make cheese on a floating rock. They said many things. They are eating it now.”',
        A('Cave-Aged', 'count', 'secrets', 1, '“A great cheese needs a room nobody knows about. Find me one hidden room. One. I will do the rest. Ask no questions about the rest.”', '“Dark, damp, dreadful. I have never been so happy.”'),
        A('Rats', 'slay', 'Plague Rat', 8, '“They know. They always know. Eight rats. I do not want them hurt, I want them discouraged. Permanently.”', '“They left a note. It says sorry. It is in very good handwriting. I feel dreadful.”'),
        A('The Great Wheel', 'gold', undefined, 400, '“There is a cheese in the Golden Treasury the size of a cart. It is for sale. It is 400 gold. I have never asked anybody for anything.”', '“We rolled it home. It got away from us twice. It is the best day I have had.”')),
    stargazer: T('boon', 'You start every adventure with one more boon to choose', 'A telescope as long as a boat', '“There is a new one tonight, just over your house. I have put it down as yours. You cannot give it back.”',
        A('A Lens', 'parts', 'stardust', 2, '“You cannot look at stars through ordinary glass. You need a bit of the star itself. Two pinches of Stardust will do.”', '“Oh, they are so much nearer than they let on.”'),
        A('The One That Went Out', 'count', 'rifts', 1, '“There is a hole in the Lantern Constellation. I think the star fell into a rift. Win a trial in one and look up while you are there.”', '“It was there? You are sure? Then it did not go out. It only moved. People do that.”'),
        A('The Sky Below', 'count', 'bosses', 3, '“There are stars under us as well, and the guardians stand in front of them. Three, please. I would like to finish the chart before I am old.”', '“There. The whole of it, above and below. We are right in the middle. We were always in the middle.”')),
    'letter-writer': T('rivals', 'Every rival adventurer starts out liking you a little more', 'A post box with wings', '“Nine letters today. Somebody wrote one to the dungeon. I posted it. You never know.”',
        A('Something to Write With', 'parts', 'ink', 2, '“Everyone here has somebody they never wrote to. I can write it, if they cannot. I only need two bottles of Unspoken Ink. It is good at things people do not say.”', '“The baker’s took me three hours. We both needed the handkerchief.”'),
        A('Undelivered', 'find', 'Bundle of Letters', 1, '“I was carrying the post when I fell. Forty letters. People are still waiting for them. I think about that every day.”', '“All forty. This one says ‘please come home.’ The address is here. It is HERE. They meant here.”'),
        A('To Whoever Is Down There', 'depth', undefined, 9, '“I have written to everyone else. This one is for whoever is at the bottom. Take it to floor 9 and leave it where somebody might look.”', '“What does it say? It says there is soup. It says we left a light on. What else would it say?”')),
    'hat-maker': T('skill', 'You start every adventure with one more skill point', 'A hat stand with opinions', '“It is not a hat. It is a small house for your best ideas.”',
        A('Felt', 'parts', 'cloth', 2, '“A hat should weigh nothing and mean everything. Two lengths of Wraithcloth. It is halfway to not being there already.”', '“Put it on. No? You look like somebody who has read a book. Keep it.”'),
        A('Measuring', 'slay', 'Ogre|Magma Ogre|Frost Golem|Gold Golem|Earth Golem', 5, '“I have never made a hat for a really large head. I need to know how large. Get near five large ones and hold up your thumb.”', '“Two thumbs and a knuckle! That is not a hat, that is a tent. I will make a tent.”'),
        A('The Hat I Owe', 'find', 'Unfinished Hat', 1, '“I promised my brother a hat for his wedding. I had one feather left to sew. It fell when I fell. I know it is late. I would still like to finish it.”', '“Green. I had forgotten it was green. I will keep it by the door, with his name in it. In case.”')),
};
/** Everybody has a little favour in them, even if nobody has written down their whole story. */
export const taleOf = (trade: string): Tale | null => TALES[trade] || null;
export const taleDone = (f: { trade: string; story?: number }) => { const t = TALES[f.trade]; return !!t && (f.story || 0) >= t.steps.length; };
export const gifts = (p: Pick<Profile, 'folk'>) => new Set(p.folk.filter(taleDone).map(f => TALES[f.trade].gift));
/** One sentence on what is still to do. */
export function askText(a: Ask, n: number, partName = ''): string {
    const left = `${Math.min(n, a.target)} of ${a.target}`;
    switch (a.goal) {
        case 'parts': return `Bring ${a.target} × ${partName}`;
        case 'gold': return `Bring ${a.target} gold`;
        case 'find': return n ? `You have the ${a.id}` : `Find the ${a.id}, somewhere below floor 1`;
        case 'depth': return `Reach floor ${a.target}`;
        case 'slay': return `${left} slain: ${a.id!.split('|').join(', ')}`;
        default: return `${left} ${({ secrets: 'hidden rooms found', bosses: 'guardians defeated', glides: 'islands reached by gliding', finales: 'companion stories finished', wishes: 'wishes made', rifts: 'rift trials won' } as Record<string, string>)[a.id!] || a.id}`;
    }
}
