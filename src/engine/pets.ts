import { petById, PETS, stageOf, WARM, type PetKind } from '../data/pets';
import { floorHp } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { reseason, stored, takeOut } from './kitchen';
import type { Level } from './Level';
import { profile, saveProfile, type Nest, type PetLog } from './profile';
import { teach, thing } from './things';

/** Eggs, what comes out of them, and what they turn into if somebody feeds them. */
export const pets = (g: Game): Nest => g.isSandbox ? g.lentNest ||= { eggs: [], pets: PETS.map((k, i) => ({ kind: k.id, name: k.names[0], love: [12, 5, 0, 12, 5, 12, 5, 12][i], fed: -1, played: -1 })), along: 0, seen: 9 } : profile.nest;
const keep = (g: Game) => { if (!g.isSandbox) saveProfile(); };
/** Something you do not have yet, if there is such a thing. Two kinds only ever come from one place each. */
export function freshKind(g: Game, except = ['lampling', 'hare']): PetKind { const n = pets(g), have = new Set([...n.pets.map(p => p.kind), ...n.eggs.map(e => e.kind)]), all = PETS.filter(k => !except.includes(k.id)), fresh = all.filter(k => !have.has(k.id)); return pick(fresh.length ? fresh : all); }
export function giveEgg(g: Game, kind: string, how: string) {
    const n = pets(g); n.eggs.push({ kind, warm: 0 }); n.seen++; if (!g.isSandbox && !profile.home.own.nest) { profile.home.own.nest = 1; g.fx.after(3, () => g.ui.toast('🪺 A nest', '', 'For your house in Lanternrest. Somebody is going to need it')); } keep(g);
    audio.play('boon'); g.fx.burst('level', g.player.x, g.player.y, petById(kind)!.shell[0], 1); g.ui.toast('An egg', 'big', how); g.log(`It is warm. Keep it with you for ${WARM} new floors, then take it home and see who knocks.`);
}
/** An egg on an island in the sky. The first one is a promise, the others are luck. */
export function layEgg(g: Game, l: Level) {
    const n = pets(g); if (n.eggs.length >= 3 || n.pets.length + n.eggs.length >= 12) return; const isle = l.entities.find(e => e.sky && ['chest', 'wild', 'jetty'].includes(e.type)); if (!isle || n.seen && Math.random() > 0.4) return;
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, s = l.freeSpot(isle.x + Math.cos(a) * 90, isle.y + Math.sin(a) * 90); if (l.isAir(s.x, s.y) || l.entities.some(e => Math.hypot(e.x - s.x, e.y - s.y) < 50)) continue; l.entities.push(thing(s.x, s.y, 'egg', { use: 'egg', id: freshKind(g).id, sky: true, mark: '⬮', markCol: '#fff0d0' })); return; }
}
export function warmEggs(g: Game) { if (g.daily || g.custom) return; for (const e of pets(g).eggs) { e.warm++; if (e.warm === WARM) g.fx.after(4, () => { g.ui.toast('Something is knocking', '', 'From inside the egg. Take it home to Lanternrest'); audio.play('star'); }); } keep(g); }

// ── At home ────────────────────────────────────────────────────────────────
/** Puts everybody who lives in your house where they like to be. */
export function bringOut(g: Game, l: Level) {
    const n = pets(g), nest = l.entities.find(e => e.type === 'furniture' && e.id === 'nest'), put = (i: number) => { const a = i * 2.4, r = 70 + i * 16, s = l.freeSpot((nest?.x ?? 13 * TILE) + Math.cos(a) * r, (nest?.y ?? 13 * TILE) + Math.sin(a) * r); return s; };
    n.eggs.forEach((e, i) => { const s = put(i); l.entities.push(thing(s.x, s.y, 'egg', { use: 'tend', id: e.kind, n: i, ripe: e.warm >= WARM })); }); n.pets.forEach((p, i) => { const s = put(i + 3); l.entities.push(critter(s.x, s.y, p, i)); });
}
const critter = (x: number, y: number, p: PetLog, i: number) => thing(x, y, 'critter', { use: 'critter', id: p.kind, name: p.name, n: i, love: p.love, wait: Math.random() * 3, seed: i });
export function hatch(g: Game, e: Entity) {
    const n = pets(g), k = petById(e.id)!, i = n.eggs.findIndex(q => q.kind === e.id && q.warm >= WARM); if (i < 0) return; n.eggs.splice(i, 1); const used = new Set(n.pets.map(p => p.name)), p: PetLog = { kind: k.id, name: pick(k.names.filter(x => !used.has(x))) || k.names[0], love: 0, fed: -1, played: -1 }; n.pets.push(p); g.count('hatched'); keep(g);
    e.dead = true; g.fx.burst('pillar', e.x, e.y, k.color, 1.3); g.fx.spray(e.x, e.y, k.shell[0], 40, 300); g.fx.kick(6); audio.play('wish'); audio.play('boon'); const c = critter(e.x, e.y, p, n.pets.length - 1); c.hop = g.time; g.level.entities.push(c); g.ui.toast(`${k.icon} ${k.name}`, 'big', k.born); g.fx.after(1.8, () => g.ui.openPet(c));
}
export const canFeed = (g: Game, p: PetLog) => p.fed < g.run.bosses;
export const canPlay = (g: Game, p: PetLog) => p.played < g.run.bosses;
function grow(g: Game, p: PetLog, n: number, e: Entity) { const was = stageOf(p.love); p.love += n; e.love = p.love; e.hop = g.time; keep(g); g.fx.text(e.x, e.y, '♥'.repeat(n), '#ff9ac0', 20, 70); if (stageOf(p.love) > was) { g.fx.burst('level', e.x, e.y, petById(p.kind)!.color, 1.2); audio.play('level'); g.ui.toast(`${p.name} has grown`, 'big', stageOf(p.love) === 2 ? 'All the way. It looks at you, and then at the door' : 'You are going to need a bigger basket'); } reseason(g); }
export function feed(g: Game, e: Entity, food: string) { const p = pets(g).pets[e.n], k = petById(p.kind)!; if (!canFeed(g, p) || !stored(g, food) || !takeOut(g, food)) return false; const love = k.loves === food; p.fed = g.run.bosses; audio.play(love ? 'wish' : 'potion'); g.fx.spray(e.x, e.y, love ? '#ff9ac0' : '#ffe9c0', love ? 26 : 10, 180); if (love) g.log(`${p.name} has never been this happy. ${k.line}`); grow(g, p, love ? 3 : 1, e); return true; }
export function play(g: Game, e: Entity) { const p = pets(g).pets[e.n]; if (!canPlay(g, p)) return false; p.played = g.run.bosses; audio.play('star'); for (let i = 0; i < 4; i++) g.fx.after(i * 0.28, () => { e.hop = g.time; g.fx.spray(e.x, e.y, petById(p.kind)!.color, 7, 150); audio.play('coin', 0.4); }); grow(g, p, 1, e); return true; }
export function bringAlong(g: Game, i: number) { const n = pets(g); n.along = n.along === i ? -1 : i; keep(g); reseason(g); g.buddy = newBuddy(g); audio.play('ui'); const p = n.pets[i]; g.ui.toast(n.along === i ? `${p.name} is coming with you` : `${p.name} is staying in`, '', n.along === i ? petById(p.kind)!.does : 'It has found a warm spot'); }
export function updateCritters(g: Game, dt: number) {
    for (const e of g.level.entities) {
        if (e.look !== 'critter') continue; e.moving = false; if (Math.hypot(g.player.x - e.x, g.player.y - e.y) < 84) { e.face = (g.player.x - g.player.y) > (e.x - e.y) ? 1 : -1; continue; } if ((e.wait -= dt) > 0) continue;
        if (!e.goal) { const a = Math.random() * 6.28; e.goal = g.level.freeSpot(e.x + Math.cos(a) * 130, e.y + Math.sin(a) * 130); e.steps = 0; if (Math.random() < 0.2) { e.hop = g.time; e.goal = null; e.wait = 1.5; } continue; }
        const dx = e.goal.x - e.x, dy = e.goal.y - e.y, d = Math.hypot(dx, dy); if (d < 10 || (e.steps += dt) > 4 || !g.level.move(e, dx / d * 70 * dt, dy / d * 70 * dt, 12)) { e.goal = null; e.wait = 1 + Math.random() * 5; continue; } e.moving = true; e.walk = (e.walk || 0) + dt * 9; e.face = dx - dy > 0 ? 1 : -1;
    }
}

// ── Out in the world ───────────────────────────────────────────────────────
export interface Buddy { kind: string; name: string; love: number; x: number; y: number; face: number; walk: number; moving: boolean; cd: number; hop: number; z: number; }
export const newBuddy = (g: Game): Buddy | null => { if (g.daily || g.custom || g.lesson) return null; const n = pets(g), p = n.pets[n.along]; return p ? { kind: p.kind, name: p.name, love: p.love, x: g.player.x + 40, y: g.player.y + 30, face: 1, walk: 0, moving: false, cd: 3, hop: -9, z: 0 } : null; };
export function updateBuddy(g: Game, b: Buddy, dt: number) {
    const p = g.player, k = petById(b.kind)!, d = Math.hypot(p.x - b.x, p.y - b.y); b.z = p.air > 0 ? p.z : 0;
    if (d > 700 || p.air > 0 && d > 90) { b.x = p.x - 30; b.y = p.y + 30; } const far = d > 78; b.moving = far; if (far) { const s = Math.min(1, (d > 220 ? 540 : 330) * dt / d), nx = b.x + (p.x - b.x) * s, ny = b.y + (p.y - b.y) * s; b.face = (nx - ny) - (b.x - b.y) > 0 ? 1 : -1; b.x = nx; b.y = ny; b.walk += dt * 12; }
    if ((b.cd -= dt) > 0 || stageOf(b.love) < 2) return; b.cd = 0.4; const near = g.foes.filter(e => e.awake && !e.disguised && Math.hypot(e.x - b.x, e.y - b.y) < 360 && g.level.lineOfSight(b.x, b.y, e.x, e.y)).sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0], dmg = 8 + floorHp(g.currentDepth) * 0.06, done = (s: number) => { b.cd = s; b.hop = g.time; };
    switch (k.trick) {
        case 'spark': if (near) { g.shoot(b.x, b.y, Math.atan2(near.y - b.y, near.x - b.x), 'ember', p, dmg, k.color, 'circle', 'burn', { speed: 520, proc: true }); done(2.2); } break;
        case 'frost': if (near) { g.shoot(b.x, b.y, Math.atan2(near.y - b.y, near.x - b.x), 'ember', p, dmg * 0.8, '#6a5aff', 'circle', 'slow', { speed: 480, proc: true }); done(2.4); } break;
        case 'stun': if (near && near.boss === undefined && Math.hypot(near.x - b.x, near.y - b.y) < 170) { b.x = near.x; b.y = near.y; g.damageEnemy(near, dmg * 1.3, { proc: true, by: p, color: k.color }); g.applyEffect(near, 'petrify', 0, 1.1); g.fx.burst('shockwave', near.x, near.y, k.color, 0.4, { r: 60 }); done(5); } break;
        case 'mend': { const c = g.roster.filter(o => !o.downed && o.hp < o.maxHp * 0.55).sort((a, q) => a.hp / a.maxHp - q.hp / q.maxHp)[0]; if (c) { b.x = c.x + 24; b.y = c.y + 24; c.heal(c.maxHp * 0.14, g); g.fx.spray(c.x, c.y, k.color, 14, 130); audio.play('heal', 0.4); done(11); } break; }
        case 'ward': if (near && !p.ward && p.hp < p.maxHp * 0.8) { p.ward = true; g.fx.burst('shield_burst', p.x, p.y, k.color, 0.5); g.fx.text(b.x, b.y, 'Baa', k.color, 15, 60); done(20); } break;
        case 'fetch': if (!near && !g.town && !g.trial && !g.level.cosy && Math.random() < 0.3) { g.dropGold(b.x, b.y, 6 + g.currentDepth * 4); audio.play('coin', 0.4); done(26); } break;
    }
}
teach({
    egg: { label: () => 'Pick up the egg', run: (g, e) => { e.dead = true; giveEgg(g, e.id, 'It is warm, and it is leaning towards you'); } },
    tend: { label: (_, e) => e.ripe ? 'Something is knocking' : 'Listen to the egg', run: (g, e) => { if (e.ripe) hatch(g, e); else { const left = WARM - (pets(g).eggs[e.n]?.warm || 0); g.ui.toast('A very small snore', '', `It wants to see ${left} more new ${left === 1 ? 'floor' : 'floors'} first`); audio.play('ui'); } } },
    critter: { label: (_, e) => `Say hello to ${e.name}`, run: (g, e) => { e.hop = g.time; g.fx.text(e.x, e.y, '♥', '#ff9ac0', 18, 60); g.ui.openPet(e); } },
});
