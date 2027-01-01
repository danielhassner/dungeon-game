import { RUINS, ruinById, type Ruin } from '../data/isles';
import { getRandomLoot, goldPile, legendaryDrop } from '../data/items';
import { landById } from '../data/ship';
import { dressLand, landed } from './airship';
import { thing } from './things';
import { audio } from './Audio';
import type { Entity } from './entity';
import { charted } from './fishing';
import type { Game } from './Game';
import { tame } from './glide';
import { pick, TILE } from './iso';
import { AIR, FLOOR, Level, WALL } from './Level';
import type { Trial } from './journey';
import { profile, saveProfile } from './profile';
import { hear } from './skipper';

/** The three places on the map. Cold lamps, bridges that remember, winds that are asleep, and a floor that turns. */
export function buildRuin(r: Ruin, depth: number): Level {
    const n = Math.max(r.map.length, ...r.map.map(s => s.length)) + 2, l = new Level(depth, {}, true, n), at = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }), pairs: Record<string, [number, number][]> = {}; l.trial = true; l.weather = r.weather; let lamp = 0, stone = 0; l.swaps = []; l.grows = {};
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const ch = r.map[y - 1]?.[x - 1] || ' ', e = at(x, y); l.biomeMap[y][x] = r.land; l.tiles[y][x] = ch === ' ' || ch === 'B' || 'abcdefgh'.includes(ch) ? AIR : ch === '#' ? WALL : FLOOR; l.fog[y][x] = l.tiles[y][x] === AIR ? 0 : 1;
        if (ch === 'A' || ch === 'B') l.swaps.push([x, y]); else if ('abcdefgh'.includes(ch)) (l.grows[ch] ||= []).push([x, y]); else if (ch >= '1' && ch <= '9') (pairs[ch] ||= []).push([x, y]);
        else if (ch === 'S') { l.spawnX = e.x; l.spawnY = e.y; } else if (ch === 'L') l.entities.push({ ...e, type: 'beacon', n: lamp++, dead: false }); else if (ch === 'T') l.entities.push({ ...e, type: 'lever', dead: false }); else if (ch === 'X') l.entities.push({ ...e, type: 'hoard', id: r.id, name: r.prize, dead: false });
        else if (ch === 'R' || ch === 'P' || ch === 'N') l.entities.push(thing(e.x, e.y, ch, {}));
        else if (ch === 't') l.entities.push({ ...e, type: 'mural', text: r.tablets[stone++ % r.tablets.length], dead: false }); else if (ch === 'C') l.entities.push({ ...e, type: 'chest', isSpecial: true, inventory: [goldPile(70 + depth * 55), ...getRandomLoot(depth + 1, 600 + depth * 110, 1, false, 1)], dead: false });
        else if (ch === 'M' || ch === 'E') { const m = l.makeEnemy(e.x, e.y, pick(r.foes), ch === 'E' ? pick(['frenzied', 'armored', 'vampiric']) : undefined); m.disguised = false; if (ch === 'M') m.hp = m.maxHp = Math.round(m.maxHp! * 0.8); l.entities.push(m); }
    }
    dressLand(r, l); for (const [k, [a, b]] of Object.entries(pairs)) for (const [p, q] of [[a, b], [b, a]]) l.entities.push({ ...at(...p), type: 'updraft', toX: (q[0] + 0.5) * TILE, toY: (q[1] + 0.5) * TILE, key: k, asleep: !!r.needs[k], dead: false });
    l.rooms = [{ x: 1, y: 1, w: n - 2, h: n - 2, cx: n / 2, cy: n / 2 }]; return l;
}
export function openGate(g: Game, e: Entity) {
    const s = profile.sky, known = g.isSandbox ? RUINS : RUINS.slice(0, charted()); g.ui.openChoice(e, 'THE PLACE ON THE MAP', 'A flat stone with a hollow in it, exactly the shape of a map. When you lay yours down, the lines on it light up, and point straight off the edge.', [...known.map(r => ({ label: `${r.icon} ${r.name}${s.ruins.includes(r.id) ? ' (lit)' : ''}`, run: () => enterRuin(g, r.id) })), { label: 'Fold it up again', run: () => 0 }]);
}
export function enterRuin(g: Game, id: string) {
    const r = ruinById(id); if (!g.isSafe()) return; g.save(); const l = buildRuin(r, g.currentDepth); g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, ruin: id, lit: [] }; g.carry = null;
    g.moveTo(l, l.spawnX, l.spawnY); g.roster.forEach(c => c.heal(c.maxHp)); audio.play('portal'); g.ui.toast(r.name, 'big', r.intro);
}
/** Turns a tile of sky into ground or back, and looks after anybody it concerns. */
export function setTile(g: Game, l: Level, x: number, y: number, ground: boolean) {
    l.tiles[y][x] = ground ? FLOOR : AIR; l.fog[y][x] = ground ? 2 : 0; if (!ground) l.vis[y * l.width + x] = 0; const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE; g.fx.spray(cx, cy, ground ? '#ffe9b0' : '#9fb0e0', 5, 90); if (ground) return;
    for (const o of [...g.roster, ...l.entities]) if (Math.floor(o.x / TILE) === x && Math.floor(o.y / TILE) === y) { const s = l.freeSpot(o.x, o.y); o.x = s.x; o.y = s.y; }
}
export function lightBeacon(g: Game, e: Entity) {
    const t = g.trial, l = g.level; if (!t?.ruin || e.lit !== undefined) return; const r = ruinById(t.ruin); e.lit = g.time; t.lit!.push(e.n); audio.play('boon'); g.fx.burst('pillar', e.x, e.y, '#ffcf8a', 1); g.fx.spray(e.x, e.y, '#ffe6b0', 34, 280); g.roster.forEach(c => c.heal(c.maxHp * 0.15, g));
    const all = l.entities.filter(o => o.type === 'beacon').length; g.ui.toast(t.lit!.length >= all ? 'Every lamp is lit' : `${t.lit!.length} of ${all} lamps lit`, '', t.lit!.length >= all ? `${r.prize} is waiting` : '');
    for (const [k, need] of Object.entries(r.needs)) if (need.includes(e.n) && need.every(i => t.lit!.includes(i))) {
        const grow = l.grows![k]; if (grow) { const o = [...grow].sort((a, b) => Math.hypot(a[0] * TILE - e.x, a[1] * TILE - e.y) - Math.hypot(b[0] * TILE - e.x, b[1] * TILE - e.y)); o.forEach(([x, y], i) => g.fx.after(0.5 + i * 0.09, () => { if (g.level !== l) return; setTile(g, l, x, y, true); if (i % 2 === 0) audio.play('coin', 0.35); if (i === o.length - 1) l.invalidate(); })); g.fx.after(0.5, () => audio.play('door', 0.6)); }
        else for (const u of l.entities) if (u.type === 'updraft' && u.key === k && u.asleep) { u.asleep = false; g.fx.after(0.6, () => { g.fx.burst('shockwave', u.x, u.y, '#dff2ff', 0.6, { r: 110 }); audio.play('dash'); }); }
    }
}
export function pullLever(g: Game, e: Entity) {
    const l = g.level; if (!l.swaps || e.busy > g.time) return; l.entities.forEach(o => { if (o.type === 'lever') { o.flip = !o.flip; o.busy = g.time + 0.9; } }); audio.play('door'); g.fx.kick(6); g.fx.text(e.x, e.y, 'The floor turns over', '#cfc2ff', 16, 100);
    l.swaps.forEach(([x, y]) => setTile(g, l, x, y, l.tiles[y][x] === AIR)); l.invalidate();
}
export const lampsLeft = (g: Game) => g.level.entities.filter(e => e.type === 'beacon' && e.lit === undefined).length;
export function takeHoard(g: Game, e: Entity) {
    const t = g.trial as Trial, r = ruinById(t.ruin!), n = lampsLeft(g); if (n) { audio.play('deny'); g.ui.toast('It will not let go in the dark', '', `${n} ${n === 1 ? 'lamp is' : 'lamps are'} still cold`); return; } if (g.foes.some(f => f.awake && Math.hypot(f.x - e.x, f.y - e.y) < 500)) { g.log('Not with company.'); audio.play('deny'); return; }
    const far = landById(r.id), book = far ? profile.ship.lands : profile.sky.ruins, first = !g.isSandbox && !book.includes(r.id); e.dead = true; t.done = true; audio.play('ult'); audio.play('victory'); g.fx.burst('pillar', e.x, e.y, '#fff1b0', 1.6); g.fx.burst('level', e.x, e.y, '#fff1b0', 1.4); g.fx.spray(e.x, e.y, '#ffe9a0', 60, 420);
    if (first) { book.push(r.id); g.gainEmbers(20); saveProfile(); if (far) landed(g, far); else hear(g, 'ruins'); } else { g.gainEmbers(4); g.dropGold(e.x, e.y, 120 + g.currentDepth * 70); } g.drop(e.x, e.y, first ? legendaryDrop(g.currentDepth + 1) : getRandomLoot(g.currentDepth + 1, 600 + g.currentDepth * 110, 1, false, 1)[0], 60);
    g.level.entities.push({ x: e.x, y: e.y + 10, type: 'rift-home', dead: false }); if (r.id === 'mill' && (first || g.isSandbox)) tame(g, 'whale'); g.ui.toast(first ? r.prize : r.name, 'big', first ? r.gives : 'Still lit. Somebody has been sweeping'); if (first) g.fx.after(1.7, () => g.ui.openChoice({ x: g.player.x, y: g.player.y, type: 'relic', dead: false }, r.prize.toUpperCase(), `${r.done} (${r.gives})`, [{ label: 'Keep it safe', run: () => 0 }]));
}
/** Somebody turns the lamp down and carries you home. */
export function wakeOutside(g: Game, t: Trial) { g.trial = null; g.roster.forEach(c => { c.downed = false; c.hp = c.maxHp * 0.6; }); g.moveTo(t.home, t.x, t.y); audio.play('portal'); g.ui.toast('You wake up on the grass', 'big', 'The lamps you lit have gone out. They will remember you'); }
/** The Quiet Bell: once in every run it is not your turn yet. */
export function bellSaves(g: Game) {
    if (g.isSandbox || g.daily || g.run.bell || !profile.sky.ruins.includes('belfry')) return false; const p = g.player; g.run.bell = 1; p.hp = p.maxHp * 0.45; p.invuln = 2.4; p.burnTimer = p.poisonTimer = 0; g.slowmo = 0.8; audio.play('wish'); audio.play('holy'); g.fx.burst('pillar', p.x, p.y, '#cfe0ff', 1.3); g.fx.burst('shockwave', p.x, p.y, '#cfe0ff', 0.9, { r: 320 }); g.ui.toast('The Quiet Bell rings', 'big', 'It is not your turn yet');
    for (const e of g.foes) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < 320 && e.boss === undefined) g.level.move(e, (e.x - p.x) / (d || 1) * 120, (e.y - p.y) / (d || 1) * 120, 15); } return true;
}
