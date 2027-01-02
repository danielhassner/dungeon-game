import { DEEDS, HUNTERS, hunterById, inPattern, LANDMARKS, landmarkFor, PLANS, STAGES, TRAPS, type DeedKind, type Pattern, type PlanId, type TrapKind } from '../data/depths';
import { getRandomLoot, getRandomSpellbook, goldPile, legendaryDrop, reforge } from '../data/items';
import { BIOME_DB, ENEMY_DB, HAZARD } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { clamp, pick, TILE } from './iso';
import { AIR, BLOCKED, FLOOR, WALL, type Level } from './Level';
import { profile } from './profile';
import type { Room } from './plans';
import { rnd, shuffle } from './rng';
import { teach, thing } from './things';

/** Everything that makes a floor worth walking around in: great places, traps, errands, patrols and the named things that hunt there. */
const mid = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }), tile = (v: number) => Math.floor(v / TILE), count = (f: Int16Array) => f.reduce((n, v) => n + (v >= 0 ? 1 : 0), 0);
const near = (g: Game, o: { x: number; y: number }, r: number) => g.roster.some(c => !c.downed && Math.hypot(c.x - o.x, c.y - o.y) < r);

// ── Building ───────────────────────────────────────────────────────────────
/** Puts one great place in a big enough room, and keeps the space around it clear. */
export function placeLandmark(l: Level, start: Room, exit: Room): Room | null {
    if (l.depth < 2) return null; const size = (r: Room) => Math.min(r.w, r.h), rooms = shuffle(l.rooms.filter(r => r !== start && r !== exit && size(r) >= 6)).sort((a, b) => Math.min(size(b), 9) - Math.min(size(a), 9));
    for (const r of rooms) {
        const x = Math.floor(r.x + r.w / 2), y = Math.floor(r.y + r.h / 2), kind = landmarkFor(l.biomeMap[y][x]); if (!kind) continue; let ok = true;
        for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) if (l.tiles[y + b]?.[x + a] !== FLOOR) { ok = false; break; } if (!ok) continue;
        const before = count(l.flood(start.cx, start.cy)); l.tiles[y][x] = BLOCKED; const after = l.flood(start.cx, start.cy); if (count(after) < before - 1 || after[(y + 1) * l.width + x] < 0) { l.tiles[y][x] = FLOOR; continue; }
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) l.held.add((y + b) * l.width + x + a);
        l.entities.push(thing((x + 0.5) * TILE, (y + 0.5) * TILE, `mark:${kind.id}`, { use: 'landmark', id: kind.id, name: kind.name, mark: '❂', markCol: kind.glow, wide: 260, tall: 150, rugR: clamp(size(r) / 2 - 1, 1.9, 3.4) })); return r;
    }
    return null;
}
/** Finds a run of open floor starting next to a wall. Only the two walls you can see the front of. */
function runs(l: Level, lo: number, hi: number) {
    const out: { x: number; y: number; dx: number; dy: number; len: number }[] = [];
    for (let y = 2; y < l.height - 2; y++) for (let x = 2; x < l.width - 2; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) { if (l.tiles[y][x] !== FLOOR || l.tiles[y - dy][x - dx] !== WALL) continue; let n = 0; while (n < hi && l.tiles[y + dy * n]?.[x + dx * n] === FLOOR) n++; if (n >= lo) out.push({ x, y, dx, dy, len: n }); }
    return out;
}
export function dress(l: Level, start: Room, exit: Room, big: Room | null) {
    const d = l.depth, W = l.width, reach = l.flood(start.cx, start.cy), busy = new Set(l.entities.filter(e => e.type !== 'enemy').map(e => tile(e.y) * W + tile(e.x))), away = (x: number, y: number, r: Room, n: number) => Math.abs(x - r.cx) + Math.abs(y - r.cy) >= n;
    const free = (x: number, y: number) => l.tiles[y]?.[x] === FLOOR && reach[y * W + x] >= 0 && !busy.has(y * W + x) && !l.held.has(y * W + x) && away(x, y, start, 5) && away(x, y, exit, 3), take = (x: number, y: number) => { busy.add(y * W + x); };
    const spot = (r: Room, edge = false) => { for (let t = 0; t < 50; t++) { const x = r.x + Math.floor(rnd() * r.w), y = r.y + Math.floor(rnd() * r.h); if (!free(x, y) || edge && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => l.tiles[y + b][x + a] === WALL)) continue; take(x, y); return mid(x, y); } return null; };
    const others = shuffle(l.rooms.filter(r => r !== start && r !== exit && reach[r.cy * W + r.cx] >= 0));
    // An errand of its own.
    if (d > 1 && others.length > 3 && (l.bossAlive ? rnd() < 0.4 : rnd() < 0.8)) {
        const kinds = (Object.keys(DEEDS) as DeedKind[]).filter(k => DEEDS[k].from <= d); let at = rnd() * kinds.reduce((n, k) => n + DEEDS[k].weight, 0), kind = kinds[0]; for (const k of kinds) if ((at -= DEEDS[k].weight) < 0) { kind = k; break; }
        const spread = (n: number, make: (p: { x: number; y: number }, i: number) => Entity, edge = false) => { let k = 0; for (const r of [...others, ...others]) { if (k >= n) break; const p = spot(r, edge); if (p) l.entities.push(make(p, k++)); } return k; };
        let need = 0, who: string | undefined;
        if (kind === 'braziers') need = spread(4, p => thing(p.x, p.y, 'brazier', { use: 'brazier', deed: true, mark: '♨', markCol: '#9fb4d8' }));
        if (kind === 'idols') need = spread(3, p => thing(p.x, p.y, 'idol', { use: 'idol', deed: true, mark: '♜', markCol: '#ff7a6a', tall: 80 }));
        if (kind === 'wisps') need = spread(5, (p, i) => thing(p.x, p.y, 'wisp', { deed: true, seed: i, mark: '•', markCol: '#bfeaff' }));
        if (kind === 'nests') need = spread(3, p => ({ ...l.makeEnemy(p.x, p.y, 'Brood Nest'), deed: true, brood: pick(BIOME_DB[l.biomeMap[tile(p.y)][tile(p.x)]].enemyPool) }), true);
        if (kind === 'vigil') { const r = others.filter(q => q !== big && Math.min(q.w, q.h) >= 6)[0], p = r && mid(r.cx, r.cy); if (p && free(r.cx, r.cy)) { take(r.cx, r.cy); l.entities.push(thing(p.x, p.y, 'vigil', { use: 'vigil', deed: true, mark: '✺', markCol: '#ffdf9a' })); need = 1; } }
        if (kind === 'hunter') { const r = others.reduce((m, q) => reach[q.cy * W + q.cx] > reach[m.cy * W + m.cx] ? q : m), p = spot(r), h = HUNTERS[Math.floor(rnd() * HUNTERS.length)]; if (p) { l.entities.push(makeHunter(l, p.x, p.y, h.id)); need = 1; who = h.id; } }
        if (need) l.deed = { kind, need, got: 0, who };
    }
    // Traps, in corridors and along walls.
    const lanes = shuffle(runs(l, 3, 6).filter(r => away(r.x, r.y, start, 6))), long = lanes.filter(r => r.len >= 6), plates = (x: number, y: number) => free(x, y) && !l.harmful(x, y), names = (Object.keys(TRAPS) as TrapKind[]).filter(k => TRAPS[k].from <= d), total = names.reduce((n, k) => n + TRAPS[k].weight, 0);
    for (let i = Math.round(Math.min(2 + d * 0.9, 11) * Math.min(1, W / 50)); i > 0; i--) {
        let at = rnd() * total, kind = names[0]; for (const k of names) if ((at -= TRAPS[k].weight) < 0) { kind = k; break; } const add = (x: number, y: number, o: object) => { take(x, y); l.entities.push({ ...mid(x, y), type: 'trap', kind, dead: false, ...o } as Entity); };
        if (kind === 'jet') { const r = lanes.find(q => q.len >= 3 && plates(q.x, q.y)); if (r) { lanes.splice(lanes.indexOf(r), 1); add(r.x, r.y, { dx: r.dx, dy: r.dy, len: Math.min(r.len, 5), phase: rnd() * 3.4, hz: hazardOf(l, r.x, r.y) }); } }
        else if (kind === 'saw') { const r = lanes.find(q => q.len >= 4 && plates(q.x, q.y)); if (r) { lanes.splice(lanes.indexOf(r), 1); add(r.x, r.y, { dx: r.dx, dy: r.dy, len: Math.min(r.len, 6) - 1, phase: rnd() * 6 }); } }
        else if (kind === 'darts') { const r = lanes.find(q => q.len >= 4 && plates(q.x + q.dx * 2, q.y + q.dy * 2)); if (r) { lanes.splice(lanes.indexOf(r), 1); add(r.x + r.dx * 2, r.y + r.dy * 2, { fx: (r.x + 0.5 - r.dx * 0.45) * TILE, fy: (r.y + 0.5 - r.dy * 0.45) * TILE, dx: r.dx, dy: r.dy, len: r.len + 0.9 }); } }
        else if (kind === 'boulder') { const r = long.find(q => lanes.includes(q) && plates(q.x + q.dx * 4, q.y + q.dy * 4)); if (r) { lanes.splice(lanes.indexOf(r), 1); let n = r.len; while (l.tiles[r.y + r.dy * n]?.[r.x + r.dx * n] === FLOOR && n < 16) n++; add(r.x + r.dx * 4, r.y + r.dy * 4, { fx: (r.x + 0.5) * TILE, fy: (r.y + 0.5) * TILE, dx: r.dx, dy: r.dy, len: n }); } }
        else { const r = pick(others.length ? others : [exit]), p = r !== big && spot(r); if (p) l.entities.push({ ...p, type: 'trap', kind, dead: false, ...(kind === 'ambush' ? { who: pick(BIOME_DB[l.biomeMap[tile(p.y)][tile(p.x)]].enemyPool.filter(e => e !== 'Mimic')), n: 3 + Math.min(4, Math.floor(d / 3)) } : {}) } as Entity); }
    }
    // Some packs are asleep, and some are walking their rounds.
    const packs = new Map<number, Entity[]>(); for (const e of l.entities) if (e.type === 'enemy' && e.pack !== undefined) packs.set(e.pack, [...packs.get(e.pack) || [], e]);
    for (const p of packs.values()) { const roll = rnd(); if (roll < 0.2 && d > 1) p.forEach(e => { if (e.boss === undefined && !e.disguised) e.asleep = true; }); else if (roll < 0.46 && p.length > 1 && others.length > 2) { const to = pick(others), a = tile(p[0].y) * W + tile(p[0].x), b = to.cy * W + to.cx; if (a !== b) p.forEach(e => { if (!e.disguised) e.beat = [b, a]; }); } }
}
const hazardOf = (l: Level, x: number, y: number) => ({ frost: HAZARD.ice, toxic: HAZARD.poison, moss: HAZARD.poison, garden: HAZARD.poison, void: HAZARD.rift, astral: HAZARD.rift, stars: HAZARD.rift } as Record<string, number>)[BIOME_DB[l.biomeMap[y][x]].decor] || HAZARD.lava;
export function makeHunter(l: Level, x: number, y: number, id: string): Entity { const h = hunterById(id)!, e = l.makeEnemy(x, y, h.base), hp = Math.round(e.hp! * h.hp); return Object.assign(e, { named: id, name: h.name, hp, maxHp: hp, size: h.size, baseColor: h.color, disguised: false, might: h.dmg, haste: h.spd, deed: true }); }
/** What to say about the shape of the place. */
export const planLine = (l: Level) => PLANS[l.plan as PlanId]?.line || '';

// ── Errands ────────────────────────────────────────────────────────────────
export const deedLine = (g: Game) => { const q = g.level.deed; if (!q?.known || q.done || g.trial || g.town) return ''; const D = DEEDS[q.kind], h = hunterById(q.who); return q.kind === 'vigil' && q.t !== undefined ? `${D.icon} Stay inside the ring <b>${Math.ceil(q.t)}</b>` : `${D.icon} ${h ? `Find ${h.name} before they find you` : D.line}${q.need > 1 ? ` <b>${q.got}/${q.need}</b>` : ''}`; };
/** Curses count for everybody while even one stone stands. */
export const grudge = (g: Game) => g.level.deed?.kind === 'idols' && !g.level.deed.done && !g.trial ? 1.22 : 1;
function found(g: Game) { const q = g.level.deed!; q.known = true; q.age = 0; const D = DEEDS[q.kind], h = hunterById(q.who); g.ui.toast(h ? `${D.icon} ${h.name}, ${h.title}` : `${D.icon} ${D.name}`, '', h ? 'It is on this floor, and it is looking for you' : D.find); g.log(`${D.name}: ${D.find}.`); audio.play('wish', 0.5); }
export function deedStep(g: Game, at: { x: number; y: number }) { const q = g.level.deed; if (!q || q.done) return; if (!q.known) q.known = true; q.got++; if (q.got < q.need) { g.fx.text(at.x, at.y, `${q.got} of ${q.need}`, '#ffe9c0', 20, 110); return; } finishDeed(g, at); }
function finishDeed(g: Game, at: { x: number; y: number }) {
    const q = g.level.deed!, D = DEEDS[q.kind], d = g.currentDepth, s = g.level.freeSpot(at.x + 70, at.y + 40); q.done = true; g.count('deeds'); g.gainEmbers(3 + Math.floor(d / 2)); g.fx.burst('ult', at.x, at.y, '#ffe9a0', 1); audio.play('boon'); g.ui.toast(`${D.icon} ${D.name}`, 'big', D.end);
    const loot = [goldPile(Math.round((50 + Math.random() * 50) * (1 + d * 0.3))), ...getRandomLoot(d + 1, 700 + d * 110, 2, false, 1)]; if (Math.random() < 0.4) loot.push(getRandomSpellbook()); if (q.kind === 'hunter') loot.push(Math.random() < 0.4 ? legendaryDrop(d) : getRandomLoot(d + 2, 1000 + d * 130, 1, false, 1)[0]); g.level.entities.push({ x: s.x, y: s.y, type: 'chest', isSpecial: true, inventory: loot.filter(Boolean), dead: false }); g.fx.spray(s.x, s.y, '#ffe27a', 26, 200);
    if (q.kind === 'braziers') { g.roster.forEach(c => { c.ward = true; c.heal(c.maxHp * 0.5, g); }); reveal(g, false); } if (q.kind === 'wisps') g.roster.forEach(c => c.charge(100)); if (q.kind === 'vigil') g.skillPoints++;
}
/** Draws the whole floor on your map. Hidden rooms stay hidden unless asked for. */
export function reveal(g: Game, all: boolean) { const l = g.level, f = l.flood(tile(g.player.x), tile(g.player.y), undefined, all); for (let y = 0; y < l.height; y++) for (let x = 0; x < l.width; x++) if (f[y * l.width + x] >= 0) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (l.fog[y + b]?.[x + a] === 0 && l.tiles[y + b][x + a] !== AIR) l.fog[y + b][x + a] = 1; }
/** Called when something with an errand attached to it dies. */
export function deedKill(g: Game, e: Entity) { if (e.deed && !g.trial) deedStep(g, e); if (e.named) { g.count('hunters'); g.fx.kick(14); g.slowmo = 0.5; } }

// ── Every frame ────────────────────────────────────────────────────────────
const hurt = (g: Game, x: number, y: number, hit: (o: { x: number; y: number }) => boolean, k: number, o: { effect?: string; knock?: number; kx?: number; ky?: number } = {}) => {
    if (!g.level.tame) for (const f of [...g.friends]) if (hit(f) && !(f.trapCd > g.time)) { f.trapCd = g.time + 0.45; g.damageFriend(f, null, (6 + g.floorHit * 0.9) * k * (f === g.player || f === g.second ? 1 : 0.3), { ...o, kx: o.kx ?? f.x - x, ky: o.ky ?? f.y - y }); }
    for (const e of [...g.foes]) if (e.boss === undefined && !e.disguised && !e.under && hit(e) && !(e.trapCd > g.time)) { e.trapCd = g.time + 0.45; g.damageEnemy(e, (30 + g.currentDepth * 14) * k * (g.level.tame ? 1.6 : 1), { color: '#cfd6e0', proc: true }); if (o.effect && o.effect !== 'weaken') g.applyEffect(e, o.effect, 20 + g.currentDepth * 8); }
};
const EFFECT = ['', 'burn', 'slow', 'poison', 'weaken'], stepOn = (g: Game, e: Entity) => !g.level.tame && g.humans.some(p => !p.downed && !(p.air > 0) && Math.abs(p.x - e.x) < 27 && Math.abs(p.y - e.y) < 27) || g.foes.some(f => f.awake && f.boss === undefined && g.level.tame && Math.hypot(f.x - e.x, f.y - e.y) < 27);
export const JET = { cycle: 3.4, warn: 1.9, fire: 2.5 };
/** Where a saw is along its track, from 0 to 1. */
export const sawAt = (e: Entity) => 0.5 - Math.cos(e.phase * 3.2 / Math.max(1.6, e.len * 0.55)) * 0.5;
function updateTrap(g: Game, e: Entity, dt: number) {
    const p = g.player; if (Math.abs(e.x - p.x) > 1100 || Math.abs(e.y - p.y) > 1100) return; if (e.cd > 0) e.cd -= dt;
    switch (e.kind as TrapKind) {
        case 'jet': { const was = e.phase; e.phase = (e.phase + dt) % JET.cycle; if (e.phase < JET.fire) return; if (was < JET.fire && near(g, e, 620)) audio.play(e.hz === HAZARD.ice ? 'ice' : 'fire', 0.3); const L = e.len * TILE; hurt(g, e.x, e.y, o => { const u = (o.x - e.x) * e.dx + (o.y - e.y) * e.dy + 32, v = Math.abs((o.x - e.x) * e.dy + (o.y - e.y) * e.dx); return u > 0 && u < L && v < 30; }, 0.8, { effect: EFFECT[e.hz] }); break; }
        case 'saw': { e.phase += dt; const k = sawAt(e), x = e.x + e.dx * k * e.len * TILE, y = e.y + e.dy * k * e.len * TILE; hurt(g, x, y, o => Math.hypot(o.x - x, o.y - y) < 36, 1, { knock: 46 }); break; }
        case 'darts': if (!(e.cd > 0) && stepOn(g, e)) { e.cd = 2.6; e.down = g.time; audio.play('equip'); const a = Math.atan2(e.dy, e.dx), L = e.len * TILE; g.fx.warn({ x: e.fx, y: e.fy, r: 22, len: L, angle: a, life: 0.5, color: '#ffe0a0', fire: () => { audio.play('bow', 0.7); for (let i = 0; i < 9; i++) { const k = i / 9 * L; g.fx.spray(e.fx + e.dx * k, e.fy + e.dy * k, '#ffe9c8', 2, 90); } g.fx.burst('darts', e.fx, e.fy, '#ffe9c8', 0.25, { angle: a, r: L }); hurt(g, e.fx, e.fy, o => { const u = (o.x - e.fx) * e.dx + (o.y - e.fy) * e.dy, v = Math.abs((o.x - e.fx) * e.dy + (o.y - e.fy) * e.dx); return u > 0 && u < L && v < 34; }, 1.1); } }); } break;
        case 'boulder': {
            if (e.roll === undefined) { if (!(e.cd > 0) && stepOn(g, e)) { e.cd = 14; e.down = g.time; audio.play('boom', 0.5); g.fx.kick(8); g.fx.text(e.x, e.y, 'Click.', '#ffd0a0', 20, 96); g.fx.warn({ x: e.fx, y: e.fy, r: 40, len: e.len * TILE, angle: Math.atan2(e.dy, e.dx), life: 0.8, color: '#c8a878', fire: () => { e.roll = 0; } }); } return; }
            e.roll += dt * 560; const x = e.fx + e.dx * e.roll, y = e.fy + e.dy * e.roll; if (Math.random() < dt * 30) g.fx.spray(x, y, '#a89a84', 3, 90); hurt(g, x, y, o => Math.hypot(o.x - x, o.y - y) < 48, 2.1, { kx: e.dx, ky: e.dy, knock: 110 }); if (e.roll > (e.len - 0.6) * TILE) { e.roll = undefined; g.fx.spray(x, y, '#8a7e6c', 34, 260); g.fx.kick(10); audio.play('break'); } break;
        }
        case 'bell': if (!(e.cd > 0) && stepOn(g, e)) { e.cd = 20; e.down = g.time; audio.play('quest'); g.fx.burst('ring', e.x, e.y, '#ffd98a', 0.9, { r: 520 }); g.ui.toast('🔔 A bell rings in the dark', '', 'Everything nearby heard it'); g.foes.forEach(f => { if (f.boss === undefined && !f.disguised && Math.hypot(f.x - e.x, f.y - e.y) < 900) { f.asleep = false; f.awake = true; } }); } break;
        case 'ambush': if (g.humans.some(q => !q.downed && Math.hypot(q.x - e.x, q.y - e.y) < 95) && !g.boss) { e.dead = true; spring(g, e, e.who, e.n); } break;
    }
}
/** They drop from the ceiling, in a ring, with a moment to get out of it. */
export function spring(g: Game, at: { x: number; y: number }, who: string, n: number, hushed = false) {
    if (!hushed) { g.ui.toast('⚠️ Ambush!', '', 'Look up'); audio.play('roar', 0.5); g.fx.kick(6); }
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + 0.4, s = g.level.freeSpot(at.x + Math.cos(a) * 150, at.y + Math.sin(a) * 150); g.fx.warn({ x: s.x, y: s.y, r: 42, life: 0.7 + i * 0.09, color: '#c8a0ff', fire: () => { const m = g.level.makeEnemy(s.x, s.y, who); Object.assign(m, { awake: true, disguised: false, drop: 0.3, hp: m.hp! * 0.75, maxHp: m.maxHp! * 0.75 }); g.level.entities.push(m); g.fx.burst('shockwave', s.x, s.y, '#d8ccb8', 0.3, { r: 70 }); g.fx.spray(s.x, s.y, '#b8ac98', 12, 180); audio.play('break', 0.4); } }); }
}
export function updateDepths(g: Game, dt: number) {
    const l = g.level; if (g.town) return; for (const e of l.entities) if (e.type === 'trap' && !e.dead) updateTrap(g, e, dt); updateTurn(g, dt); const q = l.deed; if (!q || q.done || g.trial) return;
    for (const e of l.entities) if (e.deed && !e.dead) {
        if (!q.known && l.fogAt(e.x, e.y) === 2 && near(g, e, 480)) found(g);
        if (e.look === 'wisp' && near(g, e, 62)) { e.dead = true; audio.play('star'); g.fx.burst('ring', e.x, e.y, '#bfeaff', 0.5, { r: 80 }); g.fx.spray(e.x, e.y, '#dff6ff', 16, 150); deedStep(g, e); }
        // It gives you a while, and then it stops waiting.
        if (e.named && q.known && (q.age = (q.age || 0) + dt) > 40 && !e.awake) { e.awake = true; g.ui.toast(`🎯 ${e.name} is coming`, 'boss', hunterById(e.named)!.intro); audio.play('roar'); g.fx.kick(8); }
        if (e.look === 'vigil' && q.t !== undefined) {
            const inside = g.humans.some(c => !c.downed && Math.hypot(c.x - e.x, c.y - e.y) < 190); e.out = inside ? 0 : (e.out || 0) + dt; if (inside) q.t -= dt; e.flame = clamp(1 - e.out / 6, 0, 1); if (e.out > 6) { q.t = undefined; g.ui.toast('The candle went out', '', 'You can light it again'); audio.play('deny'); continue; }
            if ((e.next = (e.next || 0) - dt) <= 0 && q.t > 4) { e.next = 6.5; spring(g, e, pick2(g, e), 2 + Math.min(3, Math.floor(g.currentDepth / 3)), true); } if (q.t <= 0) { q.t = undefined; e.use = undefined; e.lit = true; deedStep(g, e); }
        }
    }
}
const pick2 = (g: Game, e: { x: number; y: number }) => pick(g.level.biomeAt(e.x, e.y).enemyPool.filter(n => n !== 'Mimic'));

// ── A guardian and its floor ───────────────────────────────────────────────
export interface Turn { level: Level; tiles: number[]; hazard: number; warn: number; life: number; old: number[]; }
/** Once it is hurt, the floor itself joins in. */
export function guardianTurn(g: Game, e: Entity, dt: number) {
    if (g.trial || e.homeX === undefined || g.turn || e.hp! > e.maxHp! * 0.72) return; e.turnCd = (e.turnCd ?? 1) - dt; if (e.turnCd > 0) return; const s = STAGES[e.boss!]; if (!s) return; const l = g.level, cx = tile(e.homeX), cy = tile(e.homeY), pat: Pattern = s.patterns[(e.turns = (e.turns || 0) + 1) % s.patterns.length], tiles: number[] = [];
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const i = (cy + y) * l.width + cx + x; if (Math.hypot(x, y) < 7.2 && l.tiles[cy + y]?.[cx + x] === FLOOR && !l.hazard[i] && inPattern(pat, x, y)) tiles.push(i); }
    e.turnCd = e.hp! < e.maxHp! * 0.35 ? 11 : 15; g.turn = { level: l, tiles, hazard: s.hazard, warn: 1.5, life: 5.5, old: tiles.map(() => 0) }; g.ui.toast(s.line, 'boss'); audio.play('roar', 0.6); g.fx.kick(9);
}
function updateTurn(g: Game, dt: number) {
    const q = g.turn; if (!q) return; const back = () => { q.tiles.forEach(i => { q.level.hazard[i] = 0; }); g.turn = null; }; if (q.level !== g.level || !g.boss && q.warn <= 0) { back(); return; }
    if (q.warn > 0) { q.warn -= dt; if (q.warn <= 0) { q.tiles.forEach(i => { q.level.hazard[i] = q.hazard; }); audio.play('boom'); g.fx.kick(12); for (const i of q.tiles) if (Math.random() < 0.3) g.fx.spray((i % q.level.width + 0.5) * TILE, (Math.floor(i / q.level.width) + 0.5) * TILE, ['', '#ff9a3a', '#cfeaff', '#9be86a', '#b9a4ff'][q.hazard], 4, 150); } return; }
    q.life -= dt; if (q.life <= 0) back();
}
export const endTurn = (g: Game) => { if (g.turn) { g.turn.tiles.forEach(i => { g.turn!.level.hazard[i] = 0; }); g.turn = null; } };

// ── Great places ───────────────────────────────────────────────────────────
const ACTS: Record<string, (g: Game, e: Entity) => string | void> = {
    rob(g, e) { g.drop(e.x + 60, e.y + 60, getRandomLoot(g.currentDepth + 2, 900 + g.currentDepth * 130, 1, false, 1)[0]); g.fx.after(0.8, () => spring(g, e, 'Skeleton', 5 + Math.min(4, Math.floor(g.currentDepth / 3)))); g.fx.after(6, () => { if (!g.trial) spring(g, e, 'Skeleton', 3, true); }); return 'His eyes are open. So are everybody else’s'; },
    tuck(g) { g.roster.forEach(c => { c.ward = true; c.heal(c.maxHp * 0.35, g); }); return 'He snores. It sounds like a blessing, and it is one'; },
    red(g) { g.roster.forEach(c => { c.regenTimer = 600; c.regenRate = Math.max(c.regenRate, 1.5 + g.currentDepth * 0.5); c.heal(c.maxHp, g); }); return 'You can feel your heartbeat in the roots'; },
    blue(g) { g.roster.forEach(c => { c.manaShieldTimer = Math.max(c.manaShieldTimer, 25); c.charge(60); }); return 'For a while, spells cost you nothing but breath'; },
    blade(g) { const w = g.player.equipment.weapon; if (!w) return void g.ui.toast('The anvil waits', '', 'You are not holding a weapon'); reforge(w, g.currentDepth + 2); g.player.recalc(); g.fx.spray(g.player.x, g.player.y, '#ffb13a', 50, 300); audio.play('parry'); return `It hands back your ${w.name}. It is better than it was`; },
    free(g, e) { const s = g.level.freeSpot(e.x + 70, e.y + 50), m = g.level.makeEnemy(s.x, s.y, 'Shadow Guard'); Object.assign(m, { type: 'enchanted_ally', name: 'Sir Somebody', baseColor: '#8fd4ff', hp: m.hp! * 4, maxHp: m.maxHp! * 4, guest: true }); g.level.entities.push(m); g.fx.spray(e.x, e.y, '#dff5ff', 50, 320); audio.play('break'); return '“—BEHIND YOU! …Oh. Thank you. Shall we?”'; },
    sing(g) { g.roster.forEach(c => { c.hp = Math.max(1, c.hp * 0.66); }); g.pendingBoons++; audio.play('dark'); return 'It was a duet all along'; },
    hush(g) { g.foes.forEach(f => { if (!f.awake && f.boss === undefined && !f.named && !f.disguised) { f.asleep = true; f.beat = undefined; } }); return 'It stops. Everything on this floor that was not awake is now properly asleep'; },
    small: (g, e) => weigh(g, e, 0.12), large: (g, e) => weigh(g, e, 0.5),
    gold(g, e) { for (let i = 0; i < 14; i++) g.fx.after(i * 0.08, () => { const a = Math.random() * 6.28, r = 60 + Math.random() * 90; g.dropGold(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 8 + g.currentDepth * 5); }); const s = g.level.freeSpot(e.x + 120, e.y); g.level.entities.push(Object.assign(g.level.makeEnemy(s.x, s.y, 'Treasure Imp'), { awake: true })); return 'It is a short chapter, and an imp is in it'; },
    friend(g, e) { const c = g.roster.find(p => p.downed); if (c) g.revive(c); g.roster.forEach(p => { p.heal(p.maxHp, g); p.charge(40); }); const s = g.level.freeSpot(e.x + 70, e.y + 60); g.level.entities.push({ x: s.x, y: s.y, type: 'chest', inventory: [getRandomSpellbook(), ...getRandomLoot(g.currentDepth, 500 + g.currentDepth * 80, 1)], dead: false }); return 'You read it twice. Everybody feels a good deal better'; },
    dragon(g, e) { const h = HUNTERS[Math.floor(Math.random() * HUNTERS.length)], s = g.level.freeSpot(e.x + 130, e.y + 60), m = makeHunter(g.level, s.x, s.y, h.id); Object.assign(m, { deed: undefined, awake: true, prose: true }); g.level.entities.push(m); g.fx.burst('ult', s.x, s.y, h.color, 1); audio.play('roar'); g.ui.toast(`${h.name}, ${h.title}`, 'boss', h.intro); },
    pull(g) { const l = g.level; for (let i = 0; i < l.hazard.length; i++) if (l.hazard[i] === HAZARD.poison) l.hazard[i] = 0; g.fx.kick(14); audio.play('portal'); for (let i = 0; i < 5; i++) { const r = l.rooms[Math.floor(Math.random() * l.rooms.length)], s = l.freeSpot((r.cx + Math.random() * 2) * TILE, (r.cy + Math.random() * 2) * TILE); g.drop(s.x, s.y, Math.random() < 0.5 ? goldPile(20 + g.currentDepth * 12) : getRandomLoot(g.currentDepth, 400, 1)[0]); } g.fx.after(1, () => spring(g, g.player, 'Plague Rat', 7)); return 'Glug. Things are lying about that used to be underwater, and the rats want a word'; },
    ask(g) { g.level.tame = true; audio.play('level'); return 'Click, click, click, says every trap on the floor, and looks the other way'; },
    rev(g) { g.roster.forEach(c => { c.hasteTimer = 90; c.powerTimer = 20; }); g.foes.forEach(f => { f.frenzy = 20; f.awake = f.awake || Math.random() < 0.4 && f.boss === undefined && !f.disguised; }); return 'Everything on this floor is now late for something'; },
    hum(g, e) { const s = g.level.freeSpot(e.x + 80, e.y + 50); g.level.entities.push({ ...s, type: 'folk', lost: true, name: pick(['Ottoline', 'Bram', 'Posy', 'Ferris', 'Maud']), trade: pick(['bell-ringer', 'baker', 'piano tuner', 'lamplighter']), color: '#c0a85a', text: '“I had nearly finished the tune. Is it still Tuesday?”', dead: false }); return 'Somebody steps out, still humming'; },
    breathe(g, e) { spring(g, e, 'Chain Fiend', 2 + Math.floor(g.currentDepth / 4)); g.fx.after(1.6, () => { const s = g.level.freeSpot(e.x - 70, e.y + 60); g.level.entities.push({ ...s, type: 'chest', isSpecial: true, inventory: [goldPile(120 + g.currentDepth * 50), ...getRandomLoot(g.currentDepth + 2, 900 + g.currentDepth * 120, 2, false, 1)], dead: false }); }); return 'It was guarding something'; },
    silent(g, e) { g.drop(e.x + 66, e.y + 50, getRandomSpellbook()); g.skillPoints++; return 'An empty cell, and a whole life scratched very neatly into the wall. You learn something'; },
    dance(g) { g.roster.forEach(c => { c.hasteTimer = Math.max(c.hasteTimer, 75); c.charge(100); c.heal(c.maxHp * 0.5, g); }); audio.play('star'); return 'One, two, three. One, two, three. Your feet remember it for the rest of the floor'; },
    clap(g, e) { const s = g.level.freeSpot(e.x + 70, e.y + 60); g.drop(s.x, s.y, getRandomLoot(g.currentDepth + 1, 700 + g.currentDepth * 110, 1, false, 1)[0]); g.gainEmbers(4); return 'They curtsey. Somebody throws you a rose, and something else'; },
    look(g) { reveal(g, true); audio.play('wish'); return 'The whole floor, upside down and the right way round'; },
    drink(g) { g.roster.forEach(c => { c.heal(c.maxHp, g); c.charge(50); c.ward = true; c.burnTimer = c.poisonTimer = 0; }); return 'It tastes like being read to'; },
    throw(g, e) { g.fx.burst('ult', e.x, e.y, '#fff0b0', 1.4); audio.play('wish'); g.fx.after(1.1, () => { const a = g.foes.filter(f => f.boss === undefined && !f.disguised); a.forEach((f, i) => g.fx.after(Math.min(2, i * 0.07), () => { if (f.dead) return; g.fx.burst('starfall', f.x, f.y, '#fff0b0', 0.3); g.damageEnemy(f, f.maxHp! * (f.named ? 0.25 : 0.55), { color: '#fff0b0', quiet: true, proc: true }); })); g.fx.kick(16); audio.play('boom'); }); return 'It waves. Then it tells its friends about you'; },
    keep(g) { g.skillPoints++; g.roster.forEach(c => c.charge(100)); return 'You understand something, all at once, and it stays understood'; },
};
function weigh(g: Game, e: Entity, k: number) {
    const gold = g.gold, n = Math.max(1, Math.round(gold * k)); if (gold < 20) return void g.ui.toast('The scales look at you', '', 'They would like you to have a little more first'); g.gold -= n; e.left = (e.left ?? 3) - 1; const r = Math.random(), m = r < 0.4 ? 0 : r < 0.85 ? 2 : 4; audio.play(m ? 'coin' : 'deny'); if (m) for (let i = 0; i < 6; i++) g.dropGold(e.x + 60 + Math.cos(i) * 40, e.y + 60 + Math.sin(i) * 40, n * m / 6);
    g.ui.toast(m > 2 ? 'Four times over!' : m ? 'Double!' : 'The scales keep it', '', m > 2 ? 'They thought very highly of it' : m ? 'They liked it' : '“Hm,” says the plaque'); if (e.left > 0) return; return 'The pans swing level, and stay there';
}
const FREE = new Set(['leave']);
teach({
    landmark: {
        label: (_g, e) => `${LANDMARKS.find(k => k.id === e.id)!.name}`, run(g, e) {
            const k = LANDMARKS.find(q => q.id === e.id)!; if (g.foes.some(f => f.awake && Math.hypot(f.x - e.x, f.y - e.y) < 380)) { g.fx.text(e.x, e.y, 'Not while something is trying to eat you', '#ffd0c0', 15, 120); audio.play('deny'); return; }
            g.ui.openChoice(e, k.title, k.text, [...k.acts.map(a => ({ label: a.label, run: () => { if (FREE.has(a.id) || e.used) return; const gamble = k.id === 'scales'; const say = ACTS[a.id](g, e); if (gamble ? e.left === 0 : a.id !== 'blade' || say) { e.used = true; e.mark = ''; e.usedAt = g.time; e.act = a.id; g.fx.burst('ring', e.x, e.y, k.glow, 0.8, { r: 190 }); g.count('marks'); if (!g.isSandbox) seen(k.id); } if (say) g.ui.toast(`${k.icon} ${k.name}`, '', say); } })), ...(k.acts.some(a => a.id === 'leave') ? [] : [{ label: 'Not yet', run: () => 0 }])]);
        },
    },
    brazier: { label: (_g, e) => e.lit ? '' : 'Light it', run(g, e) { if (e.lit) return; e.lit = true; e.mark = ''; audio.play('fire'); g.fx.spray(e.x, e.y, '#ffb13a', 24, 200, { vz: 160 }); g.fx.burst('ring', e.x, e.y, '#ffc98a', 0.6, { r: 170 }); light(g, e, 9); deedStep(g, e); } },
    idol: { label: () => 'Push it over', run(g, e) { e.used = true; e.fell = g.time; e.mark = ''; audio.play('break'); g.fx.kick(9); g.fx.after(0.35, () => { g.fx.spray(e.x, e.y, '#8a8494', 30, 220); g.fx.burst('shockwave', e.x, e.y, '#ff8a7a', 0.4, { r: 110 }); spring(g, e, pick2(g, e), 2 + Math.min(3, Math.floor(g.currentDepth / 4)), true); deedStep(g, e); }); } },
    vigil: { label: g => g.level.deed?.t === undefined ? 'Light the candle and keep it lit' : '', run(g, e) { const q = g.level.deed; if (!q || q.t !== undefined) return; q.known = true; q.t = 26; e.next = 2; e.out = 0; e.flame = 1; audio.play('fire', 0.6); g.ui.toast('🕯️ The Vigil', 'boss', 'Stay inside the ring until it is done'); } },
});
const seen = (id: string) => { if (!profile.marks.includes(id)) profile.marks.push(id); };
/** Shows a round patch of the map. */
function light(g: Game, e: { x: number; y: number }, r: number) { const l = g.level, cx = tile(e.x), cy = tile(e.y); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) < r && l.inBounds(cx + x, cy + y) && l.fog[cy + y][cx + x] === 0 && l.tiles[cy + y][cx + x] === FLOOR) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (l.inBounds(cx + x + a, cy + y + b) && !l.fog[cy + y + b][cx + x + a] && l.tiles[cy + y + b][cx + x + a] !== AIR) l.fog[cy + y + b][cx + x + a] = 1; }

// ── How the newer monsters fight ───────────────────────────────────────────
/** A raised shield stops most of what comes from the front. */
export function guarded(g: Game, e: Entity, from: { x: number; y: number } | undefined) { if (e.enemyType !== 'Bulwark' || !e.awake || e.petrifiedTimer > 0 || e.rootTimer > 0 || e.lowered > g.time || !from) return false; const a = Math.atan2(from.y - e.y, from.x - e.x), d = Math.atan2(Math.sin(a - (e.guard ?? a)), Math.cos(a - (e.guard ?? a))); return Math.abs(d) < 1.15; }
/** Runs before the ordinary thinking. Returns true if there is nothing left to think about. */
export function quirks(g: Game, e: Entity, t: { x: number; y: number }, td: number, dt: number, dmg: number): boolean {
    const a = Math.atan2(t.y - e.y, t.x - e.x);
    if (e.drop > 0) { e.drop -= dt; return true; }
    if (e.enemyType === 'Bulwark') { const d = Math.atan2(Math.sin(a - (e.guard ?? a)), Math.cos(a - (e.guard ?? a))); e.guard = (e.guard ?? a) + clamp(d, -1.5 * dt, 1.5 * dt); if (e.windup > 0) e.lowered = g.time + 0.8; }
    if (e.enemyType === 'Brood Nest') { e.abilityCd -= dt; if (e.abilityCd <= 0 && td < 620 && g.foes.filter(f => f.nest === e || f.hatched && Math.hypot(f.x - e.x, f.y - e.y) < 700).length < 4) { e.abilityCd = 5.5; e.pulse = g.time; const s = g.level.freeSpot(e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70), m = g.level.makeEnemy(s.x, s.y, e.brood || 'Slime'); Object.assign(m, { awake: true, disguised: false, summoned: true, hatched: true, hp: m.hp! * 0.55, maxHp: m.maxHp! * 0.55, size: (m.size || 1) * 0.85 }); g.level.entities.push(m); g.fx.spray(s.x, s.y, '#c8ff9a', 16); audio.play('break', 0.4); } return true; }
    if (e.enemyType === 'Gravemole') {
        if (e.under) { const sp = 300 * dt, d = Math.hypot(t.x - e.x, t.y - e.y); if (d > 30) g.level.move(e, Math.cos(a) * Math.min(sp, d), Math.sin(a) * Math.min(sp, d), 15); if (Math.random() < dt * 26) g.fx.spray(e.x, e.y, '#8a7458', 3, 80); e.dig -= dt; if (d < 40 || e.dig <= 0) { e.under = false; e.up = true; e.rootTimer = 0.7; g.fx.warn({ x: e.x, y: e.y, r: 88, life: 0.62, color: '#c8a070', fire: () => { if (e.dead) return; e.up = false; e.swing = 0.25; g.fx.burst('shockwave', e.x, e.y, '#c8a070', 0.35, { r: 90 }); g.fx.spray(e.x, e.y, '#8a7458', 26, 240); g.fx.kick(5); audio.play('break'); for (const f of g.friends) if (Math.hypot(f.x - e.x, f.y - e.y) < 88) g.damageFriend(f, e, dmg * 1.5, { kx: f.x - e.x, ky: f.y - e.y, knock: 70 }); } }); } return true; }
        if (e.up) return true; e.abilityCd -= dt; if (e.abilityCd <= 0 && td < 560 && td > 90) { e.abilityCd = 5; e.under = true; e.dig = 3; g.fx.spray(e.x, e.y, '#8a7458', 22, 200); audio.play('break', 0.5); return true; }
    }
    return false;
}
export function newAbility(e: Entity, t: { x: number; y: number }, dmg: number, g: Game): boolean {
    const { fx } = g, pals = g.foes.filter(f => f !== e && f.boss === undefined && f.awake && !f.under && Math.hypot(f.x - e.x, f.y - e.y) < 400);
    switch (e.enemyType) {
        case 'War Drummer': e.abilityCd = 5.5; e.swing = 0.2; if (!pals.length) return true; fx.burst('ring', e.x, e.y, '#ff8a5a', 0.6, { r: 380 }); fx.text(e.x, e.y, 'DOOM. DOOM.', '#ffb08a', 17, 88); audio.play('boom', 0.5); pals.forEach(f => { f.frenzy = Math.max(f.frenzy || 0, 3.2); }); return true;
        case 'Candlewick': { const w = pals.filter(f => f.hp! < f.maxHp! * 0.9).sort((p, q) => p.hp! / p.maxHp! - q.hp! / q.maxHp!)[0]; e.abilityCd = 2.4; if (!w) { g.shoot(e.x, e.y, Math.atan2(t.y - e.y, t.x - e.x), 'ember', e, dmg * 0.8, '#ffd98a', 'circle', 'burn', { speed: 380 }); return true; } const n = Math.min(w.maxHp! - w.hp!, w.maxHp! * 0.2); w.hp! += n; e.swing = 0.2; fx.burst('drain', w.x, w.y, '#ffe9a0', 0.5, { angle: Math.atan2(e.y - w.y, e.x - w.x), r: Math.hypot(e.x - w.x, e.y - w.y) }); fx.text(w.x, w.y, `+${Math.round(n)}`, '#ffe27a', 17); audio.play('heal', 0.4); return true; }
        case 'Bog Mortar': e.abilityCd = 4.2; e.swing = 0.3; audio.play('bow', 0.6); for (let i = 0; i < 3; i++) { const x = t.x + (i ? (Math.random() - 0.5) * 230 : 0), y = t.y + (i ? (Math.random() - 0.5) * 230 : 0); fx.warn({ x, y, r: 74, life: 0.95 + i * 0.22, color: '#a8d84a', fire: () => { fx.burst('explosion', x, y, '#a8d84a', 0.4, { r: 90 }); audio.play('boom', 0.5); for (const f of g.friends) if (Math.hypot(f.x - x, f.y - y) < 74) g.damageFriend(f, e, dmg, { effect: 'poison' }); } }); } return true;
        case 'Lantern Eater': e.abilityCd = 6; fx.burst('implode', t.x, t.y, '#5a4a9a', 0.6, { r: 190 }); fx.text(e.x, e.y, 'It eats the light', '#b8a8ff', 15, 90); audio.play('dark', 0.6); for (const f of g.friends) if (Math.hypot(f.x - e.x, f.y - e.y) < 240) g.damageFriend(f, e, dmg * 0.6, { effect: 'blind' }); e.hp = Math.min(e.maxHp!, e.hp! + e.maxHp! * 0.08); return true;
        case 'Bulwark': e.abilityCd = 4.5; if (Math.hypot(t.x - e.x, t.y - e.y) > 220) return true; { const a = Math.atan2(t.y - e.y, t.x - e.x); e.rootTimer = 0.55; e.lowered = g.time + 1.5; fx.warn({ x: e.x, y: e.y, r: 40, len: 210, angle: a, life: 0.55, color: '#b8c4d6', fire: () => { if (e.dead || e.petrifiedTimer > 0) return; e.charge = 0.3; e.chargeA = a; e.rammed = false; audio.play('dash'); } }); } return true;
    }
    return false;
}
/** How much darker it is with something around that eats lamps. */
export const gloom = (g: Game) => g.foes.some(e => e.enemyType === 'Lantern Eater' && e.awake && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 560) ? 1 : 0;
/** Walking a round nobody asked for, until they see you. */
export function patrol(g: Game, e: Entity): number | null {
    const l = g.level, W = l.width; if (!e.beat) return null; const to = e.beat[0]; let f = g.beats.get(to); if (!f) { f = l.flood(to % W, Math.floor(to / W), undefined, false, true); g.beats.set(to, f); if (g.beats.size > 40) g.beats.delete(g.beats.keys().next().value!); }
    const x = tile(e.x), y = tile(e.y), here = f[y * W + x]; if (here < 0) { e.beat = undefined; return null; } if (here < 2) { e.beat = [e.beat[1], e.beat[0]]; e.rest = 2.5; return null; } return l.downhill(f, e.x, e.y);
}
export const SUPPORT = Object.keys(ENEMY_DB).filter(k => ENEMY_DB[k].support);
