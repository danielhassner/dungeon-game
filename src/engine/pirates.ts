import { GULL, GULL_HEART, GULL_HOME, GULL_JOIN, GULL_PARLEY, GULL_SAYS, PIM } from '../data/pirates';
import { getRandomLoot } from '../data/items';
import { PARTS } from '../data/crafting';
import { LANDS } from '../data/ship';
import { sea, seaAt, ship, type Voyage } from './airship';
import { audio } from './Audio';
import type { Game } from './Game';
import { clamp, pick } from './iso';
import type { Level } from './Level';
import { profile, saveProfile } from './profile';
import { teach, thing } from './things';

/** The other airship. She chases you, robs you badly, and can be fed. */
export interface Gull { x: number; y: number; vx: number; vy: number; hp: number; max: number; mode: 'hunt' | 'flag' | 'help' | 'away'; cd: number; aim: number; hit: number; talk: number; took: number; side: number; gone: number; }
const log = (g: Game) => ship(g).gull;
/** Whether she is out today, and where. Never on a maiden voyage. */
export function gullOut(g: Game) { const q = log(g); return q.friend || g.isSandbox || profile.stats.voyages >= 2 && (!q.met || q.heart >= GULL_HEART - 1 || Math.random() < 0.72); }
export function spawnGull(g: Game, v: Voyage) {
    const q = log(g), at = seaAt(v.x, v.y), p = sea(at.u + (q.friend ? -9 : 17), at.v + 7), max = 9 + LANDS.indexOf(v.land) * 2 + Math.min(4, q.met); v.gull = { ...p, vx: 0, vy: 0, hp: max, max, mode: q.friend ? 'help' : 'hunt', cd: 3, aim: 0, hit: 0, talk: 5, took: 0, side: 1, gone: 0 };
    shout(v, q.friend ? GULL_SAYS.help : q.met ? GULL_SAYS.hunt : GULL_SAYS.first); audio.play('roar', 0.3); audio.play('dash'); if (q.friend) return; v.song = 'gull'; g.updateMood(); g.ui.toast(`${GULL.ship}!`, 'boss', q.met ? 'Her again' : 'That ship has a skull on it. The skull has a napkin');
}
const shout = (v: Voyage, from: string[]) => { v.shout = { text: pick(from), t: 3.8 }; if (v.gull) v.gull.talk = 7 + Math.random() * 5; };
export function updateGull(g: Game, v: Voyage, dt: number) {
    // Closing the window without an answer is an answer.
    if (v.truce && !g.ui.isOpen('interaction-panel')) { const f = v.pass; v.pass = undefined; if (f) f(); v.truce = false; }
    if (v.shout && (v.shout.t -= dt) <= 0) v.shout = null; const at = seaAt(v.x, v.y); if (v.gull === undefined) { if (at.u > (v.gullAt ?? 999)) spawnGull(g, v); return; } const b = v.gull; if (!b) return; b.hit -= dt;
    const me = seaAt(b.x, b.y), steer = (u: number, w: number, top: number) => { const p = sea(u, clamp(w, -12, 12)), dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1, s = Math.min(top, d * 1.6), k = 1 - Math.exp(-dt * 2); b.vx += (dx / d * s - b.vx) * k; b.vy += (dy / d * s - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt; };
    if (b.mode === 'away') { b.gone += dt; steer(me.u + 20, me.v + b.side * 14, 520); if (b.gone > 6) v.gull = null; return; } if (b.mode === 'flag') { steer(at.u + 2.5, at.v + b.side * 4.2, 300); return; }
    if ((b.talk -= dt) <= 0 && !v.shout) shout(v, b.mode === 'help' ? GULL_SAYS.help : GULL_SAYS.hunt);
    if (b.mode === 'help') {
        steer(at.u - 2.4, at.v + 5 * b.side, 360); if ((b.cd -= dt) > 0) return; const t = v.raiders.filter(r => !r.dead).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]; if (!t || Math.hypot(t.x - b.x, t.y - b.y) > 760) return;
        b.cd = 1.7; const T = Math.hypot(t.x - b.x, t.y - b.y) / 820, a = Math.atan2(t.y + t.vy * T - b.y, t.x + t.vx * T - b.x); v.balls.push({ x: b.x, y: b.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, life: 1.1, mine: true, ally: true }); audio.play('boom', 0.25); g.fx.spray(b.x, b.y, '#ffce8a', 6, 180); return;
    }
    { const dx = b.x - v.x, dy = b.y - v.y, d = Math.hypot(dx, dy) || 1; if (d < 290) { b.vx += dx / d * 900 * dt; b.vy += dy / d * 900 * dt; } }
    // She runs alongside, and swaps sides when she has fired. Any lantern near her is hers.
    steer(at.u + 3.4 + Math.sin(g.time * 0.6) * 2.2, at.v + b.side * (4.6 + Math.sin(g.time * 0.9)), 385);
    for (const o of v.lamps) if (!o.got && Math.hypot(o.x - b.x, o.y - b.y) < 96) { o.got = g.time; b.took += o.crate ? 3 : 1; g.fx.text(o.x, o.y, 'Mine!', '#ff9ab0', 19, 110); audio.play('coin', 0.4); if (b.took % 5 === 1) shout(v, GULL_SAYS.steal); }
    if (b.aim > 0) { if ((b.aim -= dt) <= 0) { const a = Math.atan2(v.y + v.vy * 0.5 - b.y, v.x + v.vx * 0.5 - b.x); for (const o of [-0.24, 0, 0.24]) v.balls.push({ x: b.x, y: b.y, vx: Math.cos(a + o) * 430, vy: Math.sin(a + o) * 430, life: 1.8, mine: false }); audio.play('boom', 0.6); g.fx.kick(4); g.fx.spray(b.x, b.y, '#ffb36a', 16, 260); b.cd = 2.9; if (Math.random() < 0.5) b.side *= -1; } return; }
    if ((b.cd -= dt) <= 0 && Math.hypot(b.x - v.x, b.y - v.y) < 640) { b.aim = 0.75; audio.play('bow', 0.5); }
}
/** One of your shots, somewhere near her. */
export function hitGull(g: Game, v: Voyage, x: number, y: number) {
    const b = v.gull; if (!b || b.mode !== 'hunt' || Math.hypot(b.x - x, b.y - y) > 84) return false; b.hp--; b.hit = 0.15; g.fx.burst('explosion', x, y, '#ffce8a', 0.35, { r: 90 }); g.fx.spray(x, y, '#c99a5a', 14, 260, { glow: false }); audio.play('hit'); if (Math.random() < 0.3) shout(v, GULL_SAYS.hit);
    if (b.hp <= 0) { b.mode = 'flag'; v.balls = v.balls.filter(o => o.mine); audio.play('boon'); v.shout = { text: '“FLAG! White one! Pim, the WHITE one!”', t: 3 }; g.fx.after(1.5, () => { if (g.mini === v) parley(g, v); }); } return true;
}
function parley(g: Game, v: Voyage) {
    const q = log(g), b = v.gull!, e = { x: g.player.x, y: g.player.y, type: 'thing' as const, look: 'gull', dead: false }, can = v.loot >= 6, done = (say: string, h: number) => { q.heart = Math.max(0, q.heart + h); q.met++; q.last = profile.stats.voyages; saveProfile(); b.mode = 'away'; b.took = 0; v.truce = false; v.song = 'voyage'; g.updateMood(); g.ui.toast(GULL.name, '', say); g.checkAchievements(); }; v.truce = true;
    const text = `${GULL_PARLEY[Math.min(q.met, GULL_PARLEY.length - 1)]}${b.took ? `\nThere are ${b.took} of your lanterns on her deck.` : ''}`; if (q.met >= 3 && q.heart >= GULL_HEART) { g.ui.openChoice(e, 'CAPTAIN GULL', text, [{ label: '🤍 “There is. Follow us home.”', run: () => g.ui.openChoice(e, 'CAPTAIN GULL', GULL_JOIN, [{ label: 'Only for the bread', run: () => { q.friend = true; done('She is coming home with you. Only for the bread', 1); b.mode = 'help'; b.hp = b.max; g.townKey = ''; audio.play('victory'); g.fx.burst('ring', v.x, v.y, '#ffb0c8', 1.2, { r: 320 }); g.checkAchievements(); } }]) }, { label: 'Not today', run: () => done('“No. No, of course. Silly.”', 0) }]); v.pass = () => done('“No. No, of course. Silly.”', 0); return; }
    g.ui.openChoice(e, 'CAPTAIN GULL', text, [
        { label: `🥪 Send over some lunch (6 lanterns${can ? '' : `, you have ${v.loot}`})`, run: () => { if (!can) { audio.play('deny'); done('You have not got six. She has counted. She gives you one of hers', 1); v.loot++; return; } v.loot -= 6; audio.play('heal'); done(pick(['“What do you want for it? ...Nothing? That is DISGUSTING. Is there mustard?”', 'There is a lot of chewing. Somebody small shouts “THANK YOU!”', '“I shall remember this. I shall write it DOWN.”']), 2); } },
        { label: 'Let them go', run: () => done('“HA! Fools! ...Thank you.”', 1) },
        { label: `Take it all back (+${b.took + 10} lanterns)`, run: () => { v.loot += b.took + 10; audio.play('coin'); done('“That is fair,” she says. “That is exactly what I would do.” It does not make you feel better', -1); } },
    ]); v.pass = () => done('“HA! Fools! ...Thank you.”', 1);
}
/** Tied up at Lanternrest, behind the good ship, being no trouble at all. */
export function moorGull(l: Level, at: { x: number; y: number }) { l.entities.push(thing(at.x, at.y, 'gullship', { use: 'gull', name: GULL.ship, wide: 420, tall: 90, mark: '☠', markCol: '#ff9ab8' })); const s = l.freeSpot(at.x + 70, at.y + 75); l.entities.push(thing(s.x, s.y, 'pim', { use: 'pim', name: 'Pim' })); }
teach({
    gull: { label: () => 'Call up to Captain Gull', run: (g, e) => { const fresh = (g.townUsed.gull ?? -1) < g.run.bosses; g.ui.openChoice(e, 'CAPTAIN GULL', pick(GULL_HOME), [...(fresh ? [{ label: '“What have you stolen today?”', run: () => { g.townUsed.gull = g.run.bosses; const it = getRandomLoot(g.currentDepth + 2, 700 + g.currentDepth * 130, 1, false, 1)[0]; if (it) g.drop(g.player.x, g.player.y, it, 30); const id = pick(Object.keys(PARTS).filter(i => i !== 'heart')); g.parts[id] = (g.parts[id] || 0) + 2; audio.play('coin'); g.ui.toast('“FOUND. I said FOUND.”', '', it ? `${it.name}, and something for the forge` : 'Something for the forge'); g.save(); } }] : []), { label: 'Ask about the hat', run: () => g.ui.openChoice(e, 'CAPTAIN GULL', '“It was my mother’s. She was a REAL pirate. She once stole a whole Wednesday.” She turns it round in her hands. “She would have liked it here. She would have robbed you BLIND.”', [{ label: 'Good hat', run: () => 0 }]) }, { label: 'Goodbye', run: () => 0 }]); } },
    pim: { label: () => 'Talk to Pim', run: (g, e) => g.ui.openChoice(e, 'PIM', pick(PIM), [{ label: 'Nice to meet you, Pim', run: () => 0 }]) },
});
