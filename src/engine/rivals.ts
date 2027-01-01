import { FRIEND_AT, rivalById, RIVALS, type Rival } from '../data/rivals';
import { getRandomLoot, legendaryDrop } from '../data/items';
import { BOSSES, floorDmg, floorHp, isBossDepth } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { Level } from './Level';
import { profile, saveProfile, type Bond } from './profile';
import { seeded } from './rng';

/** The one other person who is always a little ahead of you. */
export interface RivalRun { id: string; race: { target: number; at: number; stake: number } | null; drank: boolean; gave: boolean; }
const lent: Record<string, Bond> = {};
export function bondOf(g: Game, id: string): Bond { const all = g.isSandbox ? lent : profile.rivals; return all[id] ||= { regard: 0, met: 0, friend: false, duels: 0 }; }
export const friends = (g: Game): Rival[] => RIVALS.filter(r => g.isSandbox ? true : profile.rivals[r.id]?.friend);
/** Somebody you have not won over yet, if there is anybody left. The same seed meets the same person. */
export function pickRival(g: Game): RivalRun | null { if (g.daily || g.custom) return null; const left = RIVALS.filter(r => !profile.rivals[r.id]?.friend), pool = left.length ? left : RIVALS; return { id: seeded(`${g.seed}:rival`, () => pick(pool)).id, race: null, drank: false, gave: false }; }
const warm = (g: Game, r: Rival, n: number, x: number, y: number) => { const b = bondOf(g, r.id); b.regard = Math.min(FRIEND_AT, b.regard + n); g.fx.text(x, y, '♥'.repeat(n), '#ff9ac0', 20, 110); g.fx.spray(x, y, '#ff9ac0', 10, 130); if (!g.isSandbox) saveProfile(); };
export const say = (e: Entity, s: string, t = 4.2) => { e.say = s; e.sayTimer = t; };

/** Somebody who fights on your side and cannot die, only sit down for a while. */
export function champion(g: Game, x: number, y: number, o: { rival?: Rival; role?: string; name?: string; color?: string; style?: 'melee' | 'ranged' }, extra: Partial<Entity> = {}): Entity {
    const r = o.rival, hp = Math.round(floorHp(g.currentDepth) * 2.6), e: Entity = { x, y, type: 'champion', rival: r?.id, role: o.role, name: r?.name || o.name!, color: r?.color || o.color!, style: r?.style || o.style || 'melee', hp, maxHp: hp, dead: false, face: 1, ...extra }; g.level.entities.push(e); return e;
}
export const RIVAL_FLOOR = (d: number) => d % 3 === 2;
/** Decides where on a new floor you run into each other, if at all. */
export function placeRival(g: Game, l: Level) {
    const run = g.rival; if (!run || !RIVAL_FLOOR(l.depth) || l.entities.some(e => e.type === 'champion')) return; const r = rivalById(run.id)!, b = bondOf(g, r.id);
    const open = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE), undefined, false, true), far = l.rooms.map(q => ({ q, d: open[q.cy * l.width + q.cx] })).filter(o => o.d > 7).sort((a, c) => a.d - c.d); if (!far.length) return;
    const trouble = b.met > 0 && !b.friend && l.depth > 2 && l.depth % 6 !== 2, at = far[Math.min(far.length - 1, trouble ? Math.floor(far.length * 0.6) : Math.floor(far.length * 0.35))].q, s = l.freeSpot((at.cx + 0.5) * TILE + 30, (at.cy + 0.5) * TILE + 30);
    const hp = Math.round(floorHp(l.depth) * 2.6), e: Entity = { x: s.x, y: s.y, type: 'champion', rival: r.id, name: r.name, color: r.color, style: r.style, hp, maxHp: hp, dead: false, face: 1, trouble }; l.entities.push(e);
    if (trouble) { const pool = l.entities.filter(o => o.type === 'enemy' && o.boss === undefined && o.enemyType !== 'Treasure Imp').map(o => o.enemyType!); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5, p = l.freeSpot(s.x + Math.cos(a) * 120, s.y + Math.sin(a) * 120), m = l.makeEnemy(p.x, p.y, pool.length ? pick(pool) : 'Skeleton'); Object.assign(m, { disguised: false, hp: Math.round(m.hp! * 0.8), maxHp: Math.round(m.maxHp! * 0.8) }); l.entities.push(m); } }
}
/** A friend keeps their promise: on a guardian's floor, one of them is waiting at the stairs. */
export function friendArrives(g: Game) {
    const f = friends(g); if (!f.length || g.daily || g.custom || g.isSandbox || !isBossDepth(g.currentDepth) || g.level.entities.some(e => e.type === 'champion')) return; const r = pick(f), p = g.player, s = g.level.freeSpot(p.x - 60, p.y + 30), e = champion(g, s.x, s.y, { rival: r }, { ally: true, met: true });
    g.fx.after(1.2, () => { say(e, pick(r.ally)); g.ui.toast(`${r.icon} ${r.name} came`, '', 'They said they would'); audio.play('boon'); });
}

/** They got through it, or you got them through it. */
export function checkTrouble(g: Game, e: Entity) { if (!e.trouble || !e.fighting || e.down || g.foes.some(o => o.awake && Math.hypot(o.x - e.x, o.y - e.y) < 460) || Math.hypot(g.player.x - e.x, g.player.y - e.y) > 420) return; e.trouble = false; const r = rivalById(e.rival)!; say(e, r.saved, 6); warm(g, r, 1, e.x, e.y); audio.play('boon'); }

// ── The race ───────────────────────────────────────────────────────────────
export function startRace(g: Game, r: Rival, e: Entity) {
    const d = g.currentDepth; let target = d + 1; while (!isBossDepth(target)) target++; g.rival!.race = { target, at: d + 0.04, stake: 120 + d * 70 }; audio.play('roar', 0.3); audio.play('dash'); g.ui.toast('The race is on!', 'big', `First to floor ${target}, against ${r.name}`); g.fx.spray(e.x, e.y, r.color, 30, 300); g.fx.burst('ghost', e.x, e.y, r.color, 0.5); e.dead = true;
}
export function updateRace(g: Game, dt: number) {
    const run = g.rival, c = run?.race; if (!run || !c || g.town || g.trial) return; const r = rivalById(run.id)!, was = c.at; c.at = Math.min(c.target, c.at + dt / (r.pace * 2 * g.difficulty.hp ** -0.2));
    if (Math.floor(was) < Math.floor(c.at)) { const t = pick(r.taunt).replace('#', String(Math.floor(c.at))); g.log(t); g.ui.toast(t); audio.play('deny', 0.6); }
}
export function endRace(g: Game) {
    const run = g.rival, c = run?.race; if (!run || !c || g.currentDepth < c.target) return; const r = rivalById(run.id)!, won = c.at < c.target, p = g.player; run.race = null;
    g.fx.after(2.6, () => {
        const s = g.level.freeSpot(p.x + 80, p.y - 20), e = champion(g, s.x, s.y, { rival: r }, { met: true, calm: true }); say(e, won ? r.won : r.lost, 6); g.ui.toast(won ? 'You won the race!' : `${r.name} was here first`, 'big', won ? `${c.stake} gold, and something they were carrying` : 'They waited for you, though'); warm(g, r, 1, s.x, s.y);
        if (won) { g.count('races'); g.dropGold(s.x, s.y, c.stake); g.drop(s.x, s.y, getRandomLoot(g.currentDepth + 1, 600 + g.currentDepth * 120, 1, false, 1)[0], 60); audio.play('victory'); g.gainEmbers(3); } else audio.play('death', 0.3);
    });
}

// ── Talking ────────────────────────────────────────────────────────────────
export function meet(g: Game, e: Entity) {
    const r = rivalById(e.rival); if (!r) { say(e, pick(['“Right behind you.”', '“Go on. We have this.”'])); return; }
    const b = bondOf(g, r.id), run = g.rival, mine = run?.id === r.id ? run : null; if (e.trouble && g.foes.some(o => o.awake && Math.hypot(o.x - e.x, o.y - e.y) < 420)) { say(e, r.trouble); return; }
    if (e.down) { e.down = false; e.hp = e.maxHp! * 0.6; e.trouble = false; warm(g, r, 1, e.x, e.y); say(e, r.saved, 6); audio.play('heal'); g.fx.burst('heal_burst', e.x, e.y, '#ffe9a0', 0.9); return; }
    if (e.ally || e.calm && !mine) { say(e, pick(r.ally)); return; }
    const first = b.met === 0; if (!e.met) { b.met++; e.met = true; if (!g.isSandbox) saveProfile(); }
    if (!b.friend && b.regard >= FRIEND_AT) {
        g.ui.openChoice(e, r.full, r.friend, [{ label: '🏮 There is always room. Come home.', run: () => { b.friend = true; g.gainEmbers(20); g.townKey = ''; if (!g.isSandbox) saveProfile(); audio.play('ult'); g.fx.burst('ult', e.x, e.y, r.color, 1.4); g.fx.spray(e.x, e.y, '#ffd0e0', 60, 380); g.ui.toast(`${r.name} is your friend`, 'big', 'They will live in Lanternrest, and wait for you on guardians’ floors'); g.log(`${r.full} is no longer your rival.`); e.ally = true; if (run) run.race = null; } }, { label: 'I need to think about it.', run: () => 0 }]); return;
    }
    const pots = g.player.inventory.findIndex(i => i?.id === 'health_potion'), options: { label: string; run: () => void }[] = [];
    if (mine && !mine.race && !e.calm) options.push({ label: `🏁 Race you to the next guardian. (${120 + g.currentDepth * 70} gold)`, run: () => startRace(g, r, e) });
    options.push({ label: '⚔️ Shall we? (A duel. Nobody gets hurt.)', run: () => askDuel(g, r, e) });
    if (mine && !mine.drank && pots >= 0) options.push({ label: '🧪 Here, you look like you need this. (Healing potion)', run: () => { mine.drank = true; g.player.inventory[pots] = null; warm(g, r, 1, e.x, e.y); say(e, pick(['“For me? What is wrong with it?”', '“...thank you. Nobody does that.”', '“I will pay you back. I always pay people back.”'])); audio.play('potion'); } });
    if (mine && !mine.gave && b.regard >= 3) { options.push({ label: '🎁 What are you hiding behind your back?', run: () => { mine.gave = true; g.drop(e.x, e.y, legendaryDrop(g.currentDepth), 60); say(e, r.gift, 6); audio.play('wish'); } }); }
    options.push({ label: 'See you down there.', run: () => say(e, pick(['“Not if I see you first.”', '“Mind the third step.”', '“Try to live. It is no fun otherwise.”'])) });
    g.ui.openChoice(e, `${r.icon} ${r.full}`, first ? r.hello : pick(r.again), options);
}

// ── Duels ──────────────────────────────────────────────────────────────────
function askDuel(g: Game, r: Rival, e: Entity) {
    if (!g.isSafe()) { g.log('Not with monsters this close.'); audio.play('deny'); return; }
    g.ui.openChoice({ ...e }, 'A DUEL', r.duel, [{ label: '⚔️ On three.', run: () => openDuel(g, r) }, { label: 'Another day.', run: () => 0 }]);
}
export function openDuel(g: Game, r: Rival) {
    g.save(); const b = BOSSES[r.boss], arena = Level.arena(Math.max(1, g.currentDepth), b.biome); g.trial = { wave: 0, waves: 1, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 1.8, done: false, duel: r.id };
    g.moveTo(arena, arena.spawnX, arena.spawnY); arena.fog.forEach(q => q.fill(2)); arena.vis.fill(1); g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); }); audio.play('portal'); g.ui.toast(`You against ${r.name}`, 'big', 'The first to go down buys supper');
}
export function duelOver(g: Game, won: boolean, x = g.level.spawnX, y = g.level.spawnY) {
    const t = g.trial!; if (t.done) return; t.done = true; const r = rivalById(t.duel!)!, b = bondOf(g, r.id), p = g.player, first = won && b.duels === 0; g.level.bossAlive = false; g.projectiles = []; g.slowmo = 0.8; g.level.entities.forEach(o => { if (o.type === 'enemy') o.dead = true; }); g.fx.telegraphs = [];
    if (!won) { p.hp = Math.max(1, p.maxHp * 0.5); p.invuln = 3; p.downed = false; } const s = g.level.freeSpot(x, y), e = champion(g, s.x, s.y, { rival: r }, { calm: true, met: true, down: won, hp: won ? 0 : 1 }); if (won) g.fx.after(1.4, () => { e.down = false; e.hp = e.maxHp; });
    say(e, won ? r.beaten : r.beat, 6); warm(g, r, 1, s.x, s.y); if (won) { b.duels++; g.count('duels'); g.gainEmbers(4); g.drop(s.x, s.y, first ? legendaryDrop(g.currentDepth) : getRandomLoot(g.currentDepth + 1, 600 + g.currentDepth * 110, 1, false, 1)[0], 60); } audio.play(won ? 'victory' : 'death', won ? 1 : 0.5); g.ui.toast(won ? 'You win' : `${r.name} wins`, 'big', won ? r.beaten.slice(1, 60).split(/[.!?]/)[0] + '.' : 'Nobody saw. Probably'); if (!g.isSandbox) saveProfile();
    g.level.entities.push({ x: g.level.spawnX, y: g.level.spawnY + 90, type: 'rift-home', dead: false });
}
/** A warrior's hit, for AI. */
export const championDamage = (g: Game) => floorDmg(g.level.depth) * 3.2;
