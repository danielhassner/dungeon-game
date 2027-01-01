import { giantAt, giantById, GIANTS, type Giant } from '../data/giants';
import { PARTS } from '../data/crafting';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { leaveRift } from './journey';
import { AIR, FLOOR, Level } from './Level';
import { legendaryDrop } from '../data/items';
import { profile, saveProfile } from './profile';
import { teach, thing, type Mini } from './things';

/** Climbing something alive. u runs from the tail to the head, v from the far flank to the near one, both in tiles. */
export const SIZE = 50, MID = 25; const R2 = Math.SQRT1_2;
export const along = (u: number, v: number) => ({ x: (MID + (u + v) * R2) * TILE, y: (MID + (v - u) * R2) * TILE });
export const whereOn = (x: number, y: number) => { const a = x / TILE - MID, b = y / TILE - MID; return { u: (a - b) * R2, v: (a + b) * R2 }; };
/** Half the width of the back at u. */
export const girth = (u: number) => u < -26.5 || u > 27 ? 0 : u > 21 ? 4.6 * Math.sqrt(Math.max(0, 1 - ((u - 23.4) / 3.7) ** 2)) + 0.2 : Math.max(2.1, 8.2 * Math.sqrt(Math.max(0, 1 - ((u + 2) / 25.4) ** 2)));
export const SPEARS: [number, number][] = [[-15, -3.4], [-7.5, 4.2], [0.5, -4.8], [8.5, 4], [15.5, -2.4]], CROWN: [number, number] = [23.4, 0], GRIPS: [number, number][] = [[-20, 1.6], [-14.5, 2.8], [-11, -3.8], [-4, -2], [-3, 5.2], [4, 2], [5, -4.6], [11.5, -1.5], [12.5, 4], [18.5, 1.4], [21.6, -2.6], [24, 3]];
export function buildBack(k: Giant, depth: number): Level {
    const l = new Level(depth, {}, true, SIZE); for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const { u, v } = whereOn((x + 0.5) * TILE, (y + 0.5) * TILE), on = Math.abs(v) < girth(u); l.tiles[y][x] = on ? FLOOR : AIR; l.biomeMap[y][x] = k.biome; if (on) { l.fog[y][x] = 2; l.vis[y * SIZE + x] = 1; } }
    l.trial = true; l.giant = k.id; l.weather = k.id === 'bear' ? 'snow' : 'clear'; const s = along(-23, 0); l.spawnX = s.x; l.spawnY = s.y; SPEARS.forEach(([u, v], n) => { const p = along(u, v); l.entities.push(thing(p.x, p.y, 'harpoon', { n, got: 0, mark: '⚓', markCol: '#ff8a6a' })); }); GRIPS.forEach(([u, v], n) => { const p = along(u, v); l.entities.push(thing(p.x, p.y, 'grip', { n, kind: k.id })); }); const c = along(...CROWN); l.entities.push(thing(c.x, c.y, 'crown', { got: 0, kind: k.id })); return l;
}
/** Ties a rope somewhere quiet on the floors that have something above them. */
export function tieRope(g: Game, l: Level) {
    const k = giantAt(l.depth) || (g.isSandbox && l.depth < 4 ? GIANTS[l.depth - 1] : null); if (!k) return; const reach = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE)), spots = l.rooms.filter((r, i) => i && reach[Math.floor(r.cy) * l.width + Math.floor(r.cx)] > 14 && !l.entities.some(e => e.boss !== undefined && Math.hypot(e.x - r.cx * TILE, e.y - r.cy * TILE) < 620)); const r = pick(spots.length ? spots : l.rooms); if (!r) return;
    for (let i = 0; i < 20; i++) { const s = l.freeSpot((r.x + 1 + Math.random() * Math.max(1, r.w - 2)) * TILE, (r.y + 1 + Math.random() * Math.max(1, r.h - 2)) * TILE); if (l.isAir(s.x, s.y) || l.entities.some(e => Math.hypot(e.x - s.x, e.y - s.y) < 80)) continue; l.entities.push(thing(s.x, s.y, 'rope', { use: 'rope', id: k.id, mark: '⛰', markCol: k.color })); return; }
}
export function climb(g: Game, k: Giant, rope: Entity | null) {
    g.save(); const l = buildBack(k, g.currentDepth); g.carry = null; g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, name: k.name }; g.moveTo(l, l.spawnX, l.spawnY); g.roster.forEach(c => c.heal(c.maxHp * 0.5));
    const m: Mini = { kind: 'giant', giant: k.id, song: k.song, rope, got: 0, calm: 0, shake: 12, brace: 0, blow: 8, sweep: null, quiet: true, zoom: 0.88, wind: 46, sway: { x: 0, y: 0 }, update, lose: g2 => { const r = g2.mini!.rope; quit(g2); if (r) g2.ui.toast('You let go', 'big', 'It catches you, and puts you down at the bottom of the rope. It is not a monster'); }, stop: quit, line: g2 => { const q = g2.mini!; return q.free ? `🤍 ${k.name} is free` : q.brace > 0 ? '⚠️ HOLD ON!<small>Get to a glowing handhold</small>' : `⛓️ ${q.got} of ${SPEARS.length} irons${q.got >= SPEARS.length ? '<small>Now the crown, on the back of its neck</small>' : '<small>Stand by one to work it loose</small>'}`; }, bar: (g2: Game) => [k.name, 1 - (g2.mini!.got + g2.mini!.crown / 1) / (SPEARS.length + 1)], crown: 0 };
    g.mini = m; audio.play('portal'); g.updateMood(); g.ui.toast(k.arrive, 'big', `${k.name}, ${k.title}`);
}
const quit = (g: Game) => { if (!g.mini) return; g.mini = null; g.level.bossAlive = false; leaveRift(g); };
function wave(g: Game, n: number, x: number, y: number, pool: string[], tough = 1) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(), s = g.level.freeSpot(x + Math.cos(a) * 210, y + Math.sin(a) * 210), e = g.level.makeEnemy(s.x, s.y, pick(pool)); Object.assign(e, { awake: true, disguised: false, hp: e.hp! * 0.62 * tough, maxHp: e.maxHp! * 0.62 * tough, summoned: i > 1 }); g.level.entities.push(e); g.fx.burst('implode', s.x, s.y, giantById(g.mini!.giant).color, 0.5, { r: 70 }); } }
function update(g: Game, dt: number) {
    const m = g.mini!, k = giantById(m.giant), p = g.player, es = g.level.entities, done = m.got >= SPEARS.length, wild = (m.brace > 0 ? 2.6 : 1) * (m.free ? 0.4 : 1); m.sway = { x: Math.sin(g.time * 0.7) * 9 * wild, y: Math.sin(g.time * 1.1) * 7 * wild + (m.brace > 0 && m.brace < 0.9 ? (Math.random() - 0.5) * 9 : 0) }; m.calm += ((m.got + m.crown) / 6 - m.calm) * dt * 1.5;
    if (m.free) { if ((m.free -= dt) <= 0) reward(g, k); return; }
    // Hold on.
    if (m.brace > 0) { const was = m.brace; m.brace -= dt; if (was > 0.9 && m.brace <= 0.9) { audio.play('boom', 0.5); g.fx.kick(8); } if (m.brace <= 0) buck(g); } else if (g.foes.length < 9 && (m.shake -= dt) <= 0) { m.brace = 2.5; m.shake = done ? 10 : 15; audio.play('dark'); g.fx.text(p.x, p.y, 'Hold on!', '#ffd98a', 26, 120); }
    if (m.got > 0 && m.brace <= 0 && (m.blow -= dt) <= 0) { m.blow = done ? 5.5 : 8 - m.got * 0.3; blow(g, k); } if (m.sweep && (m.sweep.t += dt) > 0.9) m.sweep = null;
    for (const e of es) {
        const crown = e.look === 'crown'; if (e.look !== 'harpoon' && !crown || e.dead || crown && !done || m.brace > 0) continue; const near = g.roster.some(c => !c.downed && (c === p || c === g.second) && Math.hypot(c.x - e.x, c.y - e.y) < (crown ? 120 : 92)); e.pulling = near; if (!near) continue;
        if (!e.met) { e.met = true; wave(g, 2 + Math.ceil(m.got / 2) + (crown ? 1 : 0), e.x, e.y, k.crew); } const was = e.got; e.got += dt / (crown ? 8 : 3.6); if (was < 0.5 && e.got >= 0.5) { wave(g, crown ? 4 : 1 + Math.ceil(m.got / 2), e.x, e.y, k.iron, crown ? 1.25 : 1); audio.play('break'); g.fx.kick(5); } if (crown) m.crown = Math.min(1, e.got); if (Math.random() < dt * 14) g.fx.spray(e.x, e.y, '#ffce8a', 3, 220);
        if (e.got >= 1) { e.dead = true; g.fx.kick(18); g.fx.burst('explosion', e.x, e.y, '#ffce8a', 0.6, { r: 170 }); g.fx.spray(e.x, e.y, '#b8b4c0', 40, 420, { glow: false }); audio.play('boom'); audio.play(crown ? 'victory' : 'level'); g.roster.forEach(c => c.heal(c.maxHp * 0.25, g)); g.foes.slice().forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 230) g.damageEnemy(o, o.maxHp! * 0.4, { by: p, proc: true, knock: 120 }); }); if (crown) freed(g, k); else { m.got++; if (!g.isSandbox) { const q = pick(Object.keys(PARTS).filter(i => i !== 'heart')); g.parts[q] = (g.parts[q] || 0) + 2; } g.fx.text(e.x, e.y, m.got < SPEARS.length ? pick(['It sighs', 'It is listening', 'The whole world rumbles', 'Better']) : 'The crown!', '#ffe9c0', 22, 130); } }
    }
}
/** Anyone not holding on finds out how big it is. */
function buck(g: Game) {
    g.fx.kick(30); audio.play('boom'); g.slowmo = 0.25; const grips = g.level.entities.filter(e => e.look === 'grip'), held = (o: { x: number; y: number }) => grips.some(e => Math.hypot(e.x - o.x, e.y - o.y) < 104);
    for (const c of g.friends) if (!(c as any).downed) { if (held(c) || c !== g.player && c !== g.second) { if (c === g.player) g.fx.text(c.x, c.y, 'Held on!', '#9affb0', 20, 100); continue; } const { u, v } = whereOn(c.x, c.y), a = Math.PI / 4 + (v > 0 ? Math.PI : 0) + (Math.random() - 0.5); g.damageFriend(c, null, (c as any).maxHp * 0.24, { kx: Math.cos(a), ky: Math.sin(a), knock: 190 }); void u; }
    for (const e of g.foes.slice()) { g.damageEnemy(e, e.maxHp! * 0.3, { by: g.player, proc: true, knock: 170 }); } for (let i = 0; i < 12; i++) { const q = along(-22 + i * 4, (Math.random() - 0.5) * 7); g.fx.burst('shockwave', q.x, q.y, '#ffe9c0', 0.5, { r: 110 }); }
}
function blow(g: Game, k: Giant) {
    const { u } = whereOn(g.player.x, g.player.y), w = girth(u) + 1, a = along(u, -w), r = 74; audio.play('dash'); g.fx.warn({ x: a.x, y: a.y, r, angle: Math.PI / 4, len: w * 2 * TILE, life: 1.35, color: k.color, fire: () => {
        if (g.mini?.kind !== 'giant') return; g.mini.sweep = { u, t: 0 }; g.fx.kick(15); audio.play('boom'); const hit = (o: Entity | { x: number; y: number }) => Math.abs(whereOn(o.x, o.y).u - u) * TILE < r + 10; g.friends.forEach(f => { if (hit(f)) g.damageFriend(f, null, g.floorHit * 2.1, { kx: (whereOn(f.x, f.y).u > u ? 1 : -1), ky: (whereOn(f.x, f.y).u > u ? -1 : 1), knock: 130 }); }); g.foes.slice().forEach(e => { if (hit(e)) g.damageEnemy(e, e.maxHp! * 0.55, { by: g.player, proc: true, knock: 130 }); }); for (let i = 0; i < 7; i++) { const q = along(u, -w + i * w / 3); g.fx.spray(q.x, q.y, k.color, 9, 260, { glow: false }); }
    } });
}
function freed(g: Game, k: Giant) { const m = g.mini!; m.free = 7.5; m.crown = 1; m.zoom = 0.62; m.look = along(27, 0); g.roster.forEach(c => { c.invuln = 8; if (c.downed) g.revive(c); c.heal(c.maxHp); }); g.level.entities.forEach(e => { if (e.type === 'enemy') g.fx.after(Math.random() * 0.8, () => { if (!e.dead) g.kill(e, false); }); }); g.slowmo = 0.8; const c = along(...CROWN); g.fx.burst('ult', c.x, c.y, k.color, 2); g.fx.burst('pillar', c.x, c.y, '#ffe9c0', 2); for (let i = 0; i < 14; i++) g.fx.after(i * 0.3, () => { const q = along(-20 + Math.random() * 44, (Math.random() - 0.5) * 9); g.fx.burst('level', q.x, q.y, pick([k.color, '#ffe9c0', '#ffb3d9']), 1); g.fx.text(q.x, q.y, '♥', '#ffb3d9', 26, 90); audio.play('star', 0.3); }); g.ui.toast(`${k.name} is free`, 'big', k.says); }
function reward(g: Game, k: Giant) {
    const m = g.mini!, rope = m.rope as Entity | null; if (rope) rope.dead = true; g.mini = null; leaveRift(g); const p = g.player, first = !g.isSandbox && !profile.giants.includes(k.id); g.drop(p.x, p.y, legendaryDrop(g.currentDepth + 1), 60); g.dropGold(p.x, p.y, 90 + g.currentDepth * 45); g.pendingBoons++; if (!g.isSandbox) { if (first) { profile.giants.push(k.id); g.gainEmbers(25); profile.home.own.fossil = (profile.home.own.fossil || 0) + 1; } else g.gainEmbers(8); g.townKey = ''; saveProfile(); }
    g.ui.openChoice({ x: p.x, y: p.y, type: 'relic', dead: false }, k.name.toUpperCase(), `${k.free}\n${k.says}`, [{ label: first ? 'Wave until it is out of sight' : 'Wave', run: () => { if (first) g.ui.toast(`${k.name} is out there now`, '', 'Look up from Lanternrest. Something from its back is waiting in your house'); } }]); g.save();
}
teach({ rope: { label: (_, e) => `Climb up to ${giantById(e.id).name}`, run: (g, e) => { const k = giantById(e.id); g.ui.openChoice(e, 'SOMETHING VERY LARGE', `${k.rope}\nYou can come back down whenever you like.`, [{ label: '🧗 Climb', run: () => climb(g, k, e) }, { label: 'Not now', run: () => 0 }]); } } });
