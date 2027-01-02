import type { Game } from '../engine/Game';
import { how } from '../engine/lesson';
import { nearSky, steed } from '../engine/glide';
import { profile } from '../engine/profile';
import { TILE } from '../engine/iso';

/** One small piece of advice each, the first time it would actually help, and never again. */
export interface Tip { id: string; when: (g: Game) => boolean; text: (g: Game) => string; }
const T = (id: string, when: Tip['when'], text: Tip['text']): Tip => ({ id, when, text });
const close = (g: Game, type: string, r = 320, ok: (e: any) => boolean = () => true) => g.level.entities.some(e => !e.dead && e.type === type && g.level.fogAt(e.x, e.y) === 2 && Math.hypot(e.x - g.player.x, e.y - g.player.y) < r && ok(e));
const below = (g: Game) => !g.town && !g.trial;
export const TIPS: Tip[] = [
    T('hurt', g => g.player.hp < g.player.maxHp * 0.4 && g.player.inventory.some(i => i?.id === 'health_potion'), g => `You are badly hurt. Drink a healing potion with ${how(g, 'heal')}.`),
    T('skill', g => g.skillPoints > 0 && !g.rich && !g.inFight, g => `You have a skill point. Open your skills (${how(g, 'skills')}) and spend it on a new ability or spell.`),
    T('gear', g => !g.inFight && g.player.inventory.some(i => i && ['helmet', 'chestplate', 'leggings', 'boots'].includes(i.type) && !g.player.equipment[i.type as 'boots']), g => `There is armor in your bag that nobody is wearing. Open it with ${how(g, 'inventory')} and click the piece twice.`),
    T('ult', g => g.player.ult >= 100 && g.inFight, g => `Your ultimate is ready. Use ${how(g, 'ultimate')} when you are surrounded.`),
    T('lost', g => close(g, 'folk', 420, e => e.lost), () => 'Somebody is lost down here. Clear the monsters, then talk to them. They go to live in Lanternrest, and the town grows.'),
    T('town', g => !!g.town && !g.level.indoors && g.time > 2, () => 'This is Lanternrest. Everyone you save moves in. Talk to people with a mark over their heads, and use the standing stone to go back down.'),
    T('home', g => !!g.town && !g.level.indoors && close(g, 'building', 300, e => e.id === 'home'), () => 'That little house with the blue door is yours. Go in, and make it look like you live there.'),
    T('jetty', g => close(g, 'jetty', 420), g => `You can fish in the sky. Stand on the planks and use ${how(g, 'interact')}. When it bites, press it, then hold and let go to keep the light on the fish.`),
    T('post', g => close(g, 'windpost', 260), () => 'The post with the ribbons starts races through the sky. Every ring gives you more air.'),
    T('door', g => below(g) && g.deepest > 1 && g.level.hasVault && !g.roster.some(c => c.inventory.some(i => i?.type === 'key')) && g.level.tiles.some((r, y) => r.some((t, x) => t === 2 && Math.hypot((x + 0.5) * TILE - g.player.x, (y + 0.5) * TILE - g.player.y) < 260)), () => 'That door is a vault. Something on this floor is carrying the key.'),
    T('crack', g => below(g) && g.level.cracks.some(c => g.level.fog[c.y][c.x] === 2 && Math.hypot((c.x + 0.5) * TILE - g.player.x, (c.y + 0.5) * TILE - g.player.y) < 260), () => 'That wall is cracked. Give it a push.'),
    T('shrine', g => close(g, 'shrine', 320, e => !e.used), () => 'A shrine gives you one of three things, once. Read all three before you choose.'),
    T('elite', g => g.foes.some(e => e.elite && e.awake), () => 'A monster with a colored name is an elite. It has a power of its own, and it drops better things.'),
    T('boss', g => below(g) && g.level.bossAlive && !g.boss, () => 'A guardian lives on this floor and keeps the stairs shut. Look around and drink up before you wake it.'),
    T('pool', g => below(g) && g.level.hazard[Math.floor(g.player.y / TILE) * g.level.width + Math.floor(g.player.x / TILE)] > 0, () => 'Watch the ground. Lava burns, ice slides and poison lingers. Monsters mind it too, so you can push them in.'),
    T('wind', g => below(g) && close(g, 'updraft', 300), g => `An updraft will carry you over the gap. Or stand at any edge and glide with ${how(g, 'mount')}.`),
    T('wild', g => close(g, 'wild', 320, e => !e.tame), () => 'A wild creature. Go up to it gently. If you have what it wants, it will carry you from now on.'),
    T('ride', g => !!steed(g) && !g.inFight && below(g) && g.time > 20 && !nearSky(g.level, g.player.x, g.player.y), g => `${steed(g)!.name} is waiting. Ride with ${how(g, 'mount')} when there is nothing to fight.`),
    T('friend', g => close(g, 'recruitable_npc', 420), () => 'This one could join you. Companions fight by your side, and each has a story that you can help to finish.'),
    T('orders', g => g.party.length > 0 && g.inFight, g => `You can tell companions to hold with ${how(g, 'hold')}, or to attack what you point at with ${how(g, 'focus')}.`),
    T('down', g => g.roster.some(c => c.downed), () => 'Someone is down. Stand next to them to help them up. You only lose when everybody has fallen.'),
    T('full', g => !g.player.inventory.includes(null), () => 'Your bag is full. Sell things to a merchant, or break them into parts at a workbench.'),
    T('nest', g => profile.nest.eggs.length > 0 && !g.inFight, () => 'You are carrying an egg. Put a nest in your house in Lanternrest. It warms up each time you reach a new floor.'),
    T('rope', g => below(g) && g.level.entities.some(e => !e.dead && e.look === 'rope' && g.level.fogAt(e.x, e.y) === 2 && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 420), () => 'That is not a floor. It is breathing. Climb up, hold on when it shakes, and pull out the spears. It only wants them gone.'),
    T('letter', g => below(g) && g.level.entities.some(e => !e.dead && e.look === 'letter' && !e.tame && g.level.fogAt(e.x, e.y) === 2 && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 300), g => `Somebody left a letter. Read it, and leave one of your own with ${how(g, 'letter')}.`),
    T('dock', g => !!g.town && !g.level.indoors && g.level.entities.some(e => e.look === 'dock' && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 420), () => 'An empty dock. Light the lamps in the hidden ruins and there will be something to tie to it.'),
    T('mark', g => below(g) && g.level.entities.some(e => e.use === 'landmark' && !e.used && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 320), g => `There is only one of these in the whole land. Look at it with ${how(g, 'interact')}. Nothing happens until you choose.`),
    T('deed', g => below(g) && !!g.level.deed && !g.level.deed.done && g.time > 30 && !g.inFight, () => 'This floor has a job for you. It is written under the small map. You can leave without doing it, but it always pays.'),
    T('traps', g => below(g) && g.level.entities.some(e => e.type === 'trap' && e.kind !== 'ambush' && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 260), () => 'Traps do not care who you are. They hurt monsters just as much, so lead some through.'),
    T('asleep', g => below(g) && g.level.entities.some(e => e.asleep && !e.awake && !e.dead && g.level.fogAt(e.x, e.y) === 2 && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 380), () => 'Those are asleep. The first hit on a sleeper counts double.'),
    T('guard', g => below(g) && g.level.entities.some(e => e.enemyType === 'Bulwark' && e.awake && !e.dead && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 300), () => 'Nothing gets through that shield. Go around it, or wait until it lifts the shield to hit you.'),
    T('bell', g => !!g.town && !g.level.indoors && !g.mini && g.level.entities.some(e => e.look === 'nightbell' && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 300), () => 'The night bell wakes everybody up. Something will come, and it will want the lamps. Ring it when you have six people at home.'),
    T('watch', g => !!g.town && !g.level.indoors && !g.mini && g.level.entities.some(e => e.look === 'watch' && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 300), () => 'That is the Night Watch. Something is missing, and six visitors are in town. One case after every guardian.'),
    T('horn', g => !!g.town && !g.level.indoors && !g.mini && g.level.entities.some(e => e.look === 'horn' && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 340), () => 'Blow the long horn and a giant you freed will come to the edge. You can build a camp on it, and go places.'),
    T('parts', g => Object.values(g.parts).reduce((a, b) => a + b, 0) >= 8 && !g.inFight, () => 'You are carrying monster parts. A forge or the workshop in town can turn them into something.'),
    T('depth', g => below(g) && g.currentDepth === 2 && g.time > 10, () => 'From here on you choose your way down. Skulls are danger, and stars are treasure.'),
];
/** The next thing worth saying, if there is one. */
export const nextTip = (g: Game) => TIPS.find(t => !profile.tips.includes(t.id) && t.when(g));
