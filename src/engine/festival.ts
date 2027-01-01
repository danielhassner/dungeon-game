import { FESTIVALS, type Festival } from '../data/festivals';
import { MEDAL_NAME, MEDALS } from '../data/isles';
import { larderItem } from '../data/cooking';
import { furnitureById } from '../data/home';
import { seasonOf } from '../data/weather';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { stow } from './kitchen';
import { AIR, FLOOR, type Level } from './Level';
import { giveEgg } from './pets';
import type { Controls } from './Player';
import { profile, saveProfile } from './profile';
import { teach, thing, type Mini } from './things';

/** The party in the square, and the four games people play at it. Everything in the air is an ordinary entity, so it is lit and sorted like the rest of the town. */
const MID = 26.5 * TILE;
export const festivalOf = (depth: number): Festival => FESTIVALS[seasonOf(depth).id];
export function dressTown(l: Level, f: Festival) {
    l.weather = f.weather; l.season = f.id; const put = (a: number, r: number, look: string, o: Partial<Entity> = {}) => { const s = l.freeSpot(MID + Math.cos(a) * r * TILE, MID + Math.sin(a) * r * TILE), e = thing(s.x, s.y, look, { season: f.id, ...o }); l.entities.push(e); return e; };
    put(-0.62, 3.55, 'centrepiece', { name: f.sight }); put(0.42, 3.5, 'host', { use: 'host', name: f.host, mark: f.icon, markCol: f.color }); for (let i = 0; i < 3; i++) put(1.9 + i * 1.15, 4.6, 'party-table', { n: i });
}
function askHost(g: Game, e: Entity) {
    const f = festivalOf(g.currentDepth), m = profile.fests[f.id] || 0, fed = (g.townUsed[`fest:${f.id}`] ?? -1) >= g.run.bosses;
    g.ui.openChoice(e, `${f.name.toUpperCase()}`, `${f.host}: “${f.hello}”\n${f.icon} ${f.game}. ${f.how} 🥉 ${f.par[0]} · 🥈 ${f.par[1]} · 🥇 ${f.par[2]}${m ? `. Your best: ${MEDALS[m]}` : ''}`, [
        { label: `${f.icon} Play ${f.game} (${f.secs} seconds)`, run: () => startGame(g, f) },
        { label: fed ? '🍽️ The table is empty for now' : '🍽️ Take something from the table', run: () => { if (fed) { audio.play('deny'); g.ui.toast('They are still washing up', '', 'After the next guardian falls'); return; } g.townUsed[`fest:${f.id}`] = g.run.bosses; f.table[1].forEach(i => stow(g, i)); g.roster.forEach(c => c.heal(c.maxHp)); audio.play('potion'); g.ui.toast('For your larder', '', `${f.table[0]} ${[...new Set(f.table[1])].map(i => larderItem(i).icon).join(' ')}`); } }, { label: 'Just looking', run: () => 0 }]);
}

// ── The games ──────────────────────────────────────────────────────────────
const NO = (c: Controls): Controls => ({ ...c, attack: false, ultimate: false, spells: c.spells.map(() => false), melee: c.melee.map(() => false) });
const spot = (g: Game, lo: number, hi: number) => { for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = (lo + Math.random() * (hi - lo)) * TILE, x = MID + Math.cos(a) * r, y = MID + Math.sin(a) * r, t = g.level.tiles[Math.floor(y / TILE)]?.[Math.floor(x / TILE)]; if (t === FLOOR) return { x, y }; } return g.level.freeSpot(MID, MID + 3 * TILE); };
const add = (g: Game, e: Entity) => { e.toy = true; g.level.entities.push(e); return e; };
const score = (g: Game, n: number, e: { x: number; y: number }, col: string, say = '') => { const m = g.mini!; m.score = Math.max(0, m.score + n); g.fx.text(e.x, e.y, say || (n > 0 ? `+${n}` : String(n)), col, n > 2 ? 26 : 20, 90); audio.play(n > 2 ? 'star' : n > 0 ? 'coin' : 'deny', n > 0 ? 0.8 : 0.6); g.fx.spray(e.x, e.y, col, n > 2 ? 24 : 10, 190); };
export function startGame(g: Game, f: Festival) {
    if (!g.town || g.mini) return; const p = g.player; p.mounted = null; g.carry = null; const s = g.level.freeSpot(MID, MID + 3 * TILE); p.x = s.x; p.y = s.y;
    const m: Mini = { kind: 'festival', season: f.id, song: 'festival', t: f.secs, wait: 3, score: 0, next: 0, quiet: true, cool: 0, update: updateGame, stop: g2 => endGame(g2, true), drive: (g2, dt, c) => { const q = g2.mini!; if (q.wait > 0) { p.moving = false; return; } g2.player.control(dt, g2, NO(c)); if (f.id === 'winter') throwSnow(g2, q as Mini, dt, c); }, line: g2 => `${f.icon} ${Math.ceil(g2.mini!.t)} s · ${g2.mini!.score}<small>🥉 ${f.par[0]} &nbsp; 🥈 ${f.par[1]} &nbsp; 🥇 ${f.par[2]}</small>` };
    g.mini = m; if (f.id === 'summer') for (let i = 0; i < 10; i++) firefly(g, i === 9); if (f.id === 'autumn') { for (let i = 0; i < 3; i++) { const a = [0.5, 2.6, 4.7][i], q = g.level.freeSpot(MID + Math.cos(a) * 6.4 * TILE, MID + Math.sin(a) * 6.4 * TILE); add(g, thing(q.x, q.y, 'cart', { n: i })); } for (let i = 0; i < 6; i++) pumpkin(g, i === 5); }
    if (f.id === 'winter') for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.3, q = g.level.freeSpot(MID + Math.cos(a) * 7.2 * TILE, MID + Math.sin(a) * 7.2 * TILE); add(g, thing(q.x, q.y, 'snowkid', { up: 0, rest: 0.5 + i * 0.5, color: ['#e8705a', '#5a9ae8', '#6fc06a', '#e8b84a', '#b07ae0', '#e87ab0', '#5ac0b8'][i], seed: i })); }
    audio.play('quest'); g.ui.toast(f.game, 'big', f.how);
}
const firefly = (g: Game, gold = false) => { const s = spot(g, 2.6, 8); return add(g, thing(s.x, s.y, 'firefly', { gold, vx: 0, vy: 0, turn: 0, a: Math.random() * 6.28, seed: Math.random() * 9 })); };
const pumpkin = (g: Game, big = false) => { const s = spot(g, 2.4, 5); return add(g, thing(s.x, s.y, 'pumpkin', { big, vx: 0, vy: 0, roll: 0 })); };
function updateGame(g: Game, dt: number) {
    const m = g.mini!, p = g.player, l = g.level; if (!g.town) { g.mini = null; return; }
    if (m.wait > 0) { const n = Math.ceil(m.wait); m.wait -= dt; if (Math.ceil(m.wait) !== n) { audio.play(m.wait <= 0 ? 'star' : 'coin'); g.fx.text(p.x, p.y, m.wait <= 0 ? 'Go!' : String(Math.ceil(m.wait)), '#fff1b0', 36, 90); } return; }
    if (m.over) { if ((m.over -= dt) <= 0) endGame(g, false); return; } m.t -= dt; m.next -= dt; const toys = l.entities.filter(e => e.toy && !e.dead), near = (e: Entity, r: number) => Math.hypot(e.x - p.x, e.y - p.y) < r;
    if (m.season === 'spring') {
        if (m.next <= 0) { m.next = 0.34 + m.t / 45 * 0.2; const s = Math.random() < 0.55 ? { x: p.x + (Math.random() - 0.5) * 520, y: p.y + (Math.random() - 0.5) * 520 } : spot(g, 2.4, 8), t = l.tiles[Math.floor(s.y / TILE)]?.[Math.floor(s.x / TILE)]; if (t === FLOOR) { const r = Math.random(); add(g, thing(s.x, s.y, 'blossom', { bee: r < 0.17, gold: r > 0.9, z: 430, v: 185 + Math.random() * 70 + (45 - m.t) * 2, seed: Math.random() * 9 })); } }
        for (const e of toys) { e.z -= e.v * dt; if (e.z < 54 && near(e, 54)) { e.dead = true; if (e.bee) { score(g, -2, e, '#ffb03a', 'Ow'); p.slowTimer = 0.9; } else score(g, e.gold ? 3 : 1, e, e.gold ? '#ffe27a' : '#ffb3d9'); } else if (e.z <= 0) { e.dead = true; g.fx.spray(e.x, e.y, e.bee ? '#ffd23f' : '#ffb3d9', 5, 90); } }
    } else if (m.season === 'summer') {
        for (const e of toys) {
            const d = Math.hypot(e.x - p.x, e.y - p.y) || 1, scared = d < (e.gold ? 210 : 150), v = scared ? e.gold ? 410 : 300 : 80; if ((e.turn -= dt) <= 0) { e.turn = 0.3 + Math.random() * 0.9; e.a += (Math.random() - 0.5) * 2.2; if (Math.hypot(e.x - MID, e.y - MID) > 8.5 * TILE) e.a = Math.atan2(MID - e.y, MID - e.x); } const a = scared ? Math.atan2(e.y - p.y, e.x - p.x) + Math.sin(g.time * 3 + e.seed) * 0.9 : e.a, k = 1 - Math.exp(-dt * 5); e.vx += (Math.cos(a) * v - e.vx) * k; e.vy += (Math.sin(a) * v - e.vy) * k;
            const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt; if (Math.hypot(nx - MID, ny - MID) < 9.2 * TILE && l.tiles[Math.floor(ny / TILE)]?.[Math.floor(nx / TILE)] === FLOOR) { e.x = nx; e.y = ny; } else { e.a += 2 + Math.random(); e.vx *= -0.6; e.vy *= -0.6; if (scared) { const t = e.a + Math.PI / 2; e.vx = Math.cos(t) * v; e.vy = Math.sin(t) * v; } }
            if (d < 50) { e.dead = true; score(g, e.gold ? 4 : 1, e, e.gold ? '#ffd23f' : '#d8ff8a'); const gold = !!e.gold; g.fx.after(gold ? 5 : 0.8, () => { if (g.mini === m) firefly(g, gold); }); }
        }
    } else if (m.season === 'autumn') {
        const carts = toys.filter(e => e.look === 'cart'); for (const e of toys) {
            if (e.look !== 'pumpkin') continue; const R = e.big ? 30 : 23, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < R + 22) { const f = (p.dashTimer > 0 ? 900 : 430) * (e.big ? 0.72 : 1); e.vx = dx / d * f; e.vy = dy / d * f; if (!(e.bump > g.time)) { e.bump = g.time + 0.25; audio.play('break', 0.35); } }
            for (const o of toys) if (o !== e && o.look === 'pumpkin') { const x = o.x - e.x, y = o.y - e.y, q = Math.hypot(x, y) || 1, min = R + (o.big ? 30 : 23); if (q < min) { const s = Math.hypot(e.vx, e.vy); if (s > 40) { o.vx += x / q * s * 0.7; o.vy += y / q * s * 0.7; e.vx *= 0.5; e.vy *= 0.5; } o.x += x / q * (min - q) * 0.5; o.y += y / q * (min - q) * 0.5; } }
            const s = Math.hypot(e.vx, e.vy); e.roll += s * dt / R; const k = Math.exp(-dt * 1.35); e.vx *= k; e.vy *= k; const at = (x: number, y: number) => l.tiles[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? AIR, nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
            if (at(nx, e.y) > AIR || at(nx, e.y) === 1) e.vx *= -0.7; else e.x = nx; if (at(e.x, ny) > AIR || at(e.x, ny) === 1) e.vy *= -0.7; else e.y = ny;
            if (at(e.x, e.y) === AIR) { e.dead = true; g.fx.text(e.x, e.y, 'Bye!', '#ffcf9a', 20, 60); audio.play('dash'); const big = e.big; g.fx.after(1.2, () => { if (g.mini === m) pumpkin(g, big); }); continue; }
            const c = carts.find(o => Math.hypot(o.x - e.x, o.y - e.y) < 58); if (c) { e.dead = true; c.full = (c.full || 0) + 1; c.hop = g.time; score(g, e.big ? 3 : 1, c, '#ffb04a', e.big ? 'Whopper! +3' : ''); g.fx.kick(4); const big = e.big; g.fx.after(0.9, () => { if (g.mini === m) pumpkin(g, big); }); }
        }
    } else {
        for (const e of toys) {
            if (e.look === 'snowkid') { e.hitT = Math.max(0, (e.hitT || 0) - dt); if (e.up > 0) { e.up -= dt; if (e.up <= 0) { e.rest = 0.8 + Math.random() * 1.8; const d = Math.hypot(p.x - e.x, p.y - e.y), T = 0.35 + d / 620; add(g, thing(e.x, e.y, 'snowball', { foe: true, z: 40, vz: 420 * T - 20, vx: (p.x + p.vx * 0.25 - e.x) / T, vy: (p.y + p.vy * 0.25 - e.y) / T })); audio.play('dash', 0.4); } } else if ((e.rest -= dt) <= 0) { e.up = 1.25 - Math.min(0.45, (45 - m.t) * 0.012); } continue; }
            e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.vz -= 840 * dt; const hit = e.foe ? near(e, 46) && e.z < 60 && p.invuln <= 0 : toys.find(k => k.look === 'snowkid' && k.up > 0 && Math.hypot(k.x - e.x, k.y - e.y) < 52 && e.z < 74);
            if (hit) { e.dead = true; g.fx.spray(e.x, e.y, '#ffffff', 16, 200, { glow: false }); if (e.foe) { score(g, -1, p, '#cfe8ff', 'Splat'); p.slowTimer = 0.7; p.invuln = 0.5; } else { const k = hit as Entity, late = k.up < 0.4; k.up = 0; k.rest = 1.4 + Math.random() * 1.6; k.hitT = 0.5; score(g, late ? 2 : 1, k, late ? '#ffe27a' : '#dff4ff', late ? 'Just in time! +2' : ''); } } else if (e.z <= 0) { e.dead = true; g.fx.spray(e.x, e.y, '#ffffff', 7, 110, { glow: false }); }
        }
    }
    if (m.t <= 0) { m.over = 1; audio.play('holy'); g.fx.text(p.x, p.y, 'Time!', '#ffe9c0', 30, 110); }
}
function throwSnow(g: Game, m: Mini, dt: number, c: Controls) {
    const p = g.player; m.cool -= dt; if (m.cool > 0 || !c.attack || m.over) return; m.cool = 0.36; let t = c.aim; if (g.ui.touch.active || g.usingPad) { const k = g.level.entities.filter(e => e.look === 'snowkid' && e.up > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (k) t = k; } const d = Math.min(760, Math.hypot(t.x - p.x, t.y - p.y)) || 1, a = Math.atan2(t.y - p.y, t.x - p.x), T = 0.2 + d / 950; add(g, thing(p.x, p.y, 'snowball', { z: 40, vz: 420 * T - 10, vx: Math.cos(a) * d / T, vy: Math.sin(a) * d / T })); audio.play('dash', 0.5); p.face = Math.cos(a) - Math.sin(a) >= 0 ? 1 : -1;
}
export const medalOf = (f: Festival, n: number) => f.par.filter(x => n >= x).length;
function endGame(g: Game, early: boolean) {
    const m = g.mini; if (!m) return; const f = FESTIVALS[m.season], n = m.score as number, k = early ? 0 : medalOf(f, n); g.mini = null; g.level.entities = g.level.entities.filter(e => !e.toy); g.player.slowTimer = 0; if (early) { g.ui.toast('Maybe later', '', `${n} ${n === 1 ? 'point' : 'points'}`); return; }
    g.count('games'); audio.play(k ? 'victory' : 'ui'); g.ui.toast(k ? `${MEDALS[k]} ${MEDAL_NAME[k]} · ${n}` : `${n} points`, 'big', k === 3 ? f.won : k ? `${MEDAL_NAME[k + 1]} is ${f.par[k]}` : `Bronze is ${f.par[0]}. Everybody claps anyway`); if (k) for (let i = 0; i < 6; i++) g.fx.after(i * 0.25, () => { const a = Math.random() * 6.28; g.fx.burst('level', MID + Math.cos(a) * 260, MID + Math.sin(a) * 260, pick(['#ffb3d9', '#ffe27a', '#8fe4ff', '#9aff9a']), 1); audio.play('star', 0.4); }); if (g.isSandbox) return;
    const had = profile.fests[f.id] || 0; if (k > had) { profile.fests[f.id] = k; g.gainEmbers((k - had) * 4); if (k === 3) { profile.home.own[f.gift] = (profile.home.own[f.gift] || 0) + 1; const q = furnitureById(f.gift); g.fx.after(2.6, () => g.ui.toast(`${q.icon} ${q.name}`, '', 'For your house')); } if (k >= 2 && !profile.nest.pets.some(p => p.kind === 'lampling') && !profile.nest.eggs.some(e => e.kind === 'lampling')) g.fx.after(5, () => giveEgg(g, 'lampling', 'Somebody left it on the prize table. Nobody knows who')); } else if (k) g.gainEmbers(1); saveProfile();
}
teach({ host: { label: (_, e) => `Talk to ${e.name}`, run: askHost } });
