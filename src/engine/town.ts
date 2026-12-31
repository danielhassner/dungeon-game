import { BUILDINGS, HOUSES, nextBuilding, SWORN_LINES, TOWN_LINES, type Building } from '../data/town';
import { COMPANION_TEMPLATES } from '../data/companions';
import { ITEM_POOL } from '../data/items';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE, tileHash } from './iso';
import { AIR, BLOCKED, FLOOR, Level } from './Level';
import { openRift } from './journey';
import { profile, saveProfile, type Folk } from './profile';
import { seeded } from './rng';

/** Lanternrest: the town that everyone you save builds together. It is rebuilt from the list of who lives there. */
const SIZE = 34, C = 16.5;
const at = (x: number, y: number) => ({ x: x * TILE, y: y * TILE });
export const built = (n: number) => BUILDINGS.filter(b => b.at <= n);

export function buildTown(depth: number, folk: Folk[], heroes: string[]): Level {
    const l = new Level(depth, {}, true, SIZE), n = folk.length, here = built(n), houses = HOUSES.slice(0, Math.min(HOUSES.length, Math.ceil(n / 2))), W = l.width;
    l.town = true; l.weather = 'petals';
    // The island grows a little with every pair of feet on it.
    const R = 9.6 + Math.min(3.6, n * 0.24), paved = new Set<number>(), pave = (x: number, y: number) => paved.add(y * W + x);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const dx = x + 0.5 - C, dy = y + 0.5 - C, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), edge = R + Math.sin(a * 3 + 1) * 0.9 + Math.sin(a * 5 + 2.6) * 0.6 + (tileHash(x, y, 77) - 0.5) * 0.7;
        l.tiles[y][x] = d < edge ? FLOOR : AIR; l.biomeMap[y][x] = 'haven';
    }
    const solid = (x: number, y: number, w: number, h: number, pad: number) => { for (let yy = y - pad; yy < y + h + pad; yy++) for (let xx = x - pad; xx < x + w + pad; xx++) if (l.tiles[yy]?.[xx] === AIR) l.tiles[yy][xx] = FLOOR; };
    for (const b of here) solid(b.x, b.y, b.w, b.h, 1); for (const [x, y] of houses) solid(x, y, 2, 2, 1);
    // Paths from the plaza to every door.
    for (let y = 12; y <= 20; y++) for (let x = 12; x <= 20; x++) if (Math.hypot(x + 0.5 - C, y + 0.5 - C) < 3.5) pave(x, y);
    const lane = (tx: number, ty: number) => { let x = 16, y = 18; while (x !== tx) { pave(x, y); x += Math.sign(tx - x); } while (y !== ty) { pave(x, y); y += Math.sign(ty - y); } pave(x, y); };
    for (const b of here) if (b.id !== 'hearth') lane(b.x + Math.floor(b.w / 2), b.y + b.h); for (const [x, y] of houses) lane(x + 1, y + 2); lane(16, 23);
    for (const b of here) { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) l.tiles[y][x] = BLOCKED; l.entities.push({ ...at(b.x + b.w / 2, b.y + b.h + 0.4), type: 'building', id: b.id, name: b.name, tx: b.x, ty: b.y, w: b.w, h: b.h, dead: false }); }
    houses.forEach(([x, y], i) => { for (let yy = y; yy < y + 2; yy++) for (let xx = x; xx < x + 2; xx++) l.tiles[yy][xx] = BLOCKED; l.entities.push({ ...at(x + 1, y + 2.4), type: 'house', tx: x, ty: y, w: 2, h: 2, look: i, dead: false }); });
    paved.forEach(i => { const x = i % W, y = Math.floor(i / W); if (l.tiles[y][x] === FLOOR) l.biomeMap[y][x] = 'ruins'; });
    l.spawnX = 16.5 * TILE; l.spawnY = 22 * TILE; l.rooms = [{ x: 12, y: 12, w: 9, h: 9, cx: 16, cy: 16 }];
    l.entities.push({ ...at(16.5, 23.4), type: 'waystone', dead: false });
    // Lantern posts around the plaza, strung together.
    const posts = Array.from({ length: 8 }, (_, i) => at(C + Math.cos(i / 8 * 6.283 + 0.39) * 4.4, C + Math.sin(i / 8 * 6.283 + 0.39) * 4.4)); posts.forEach((p, i) => l.entities.push({ ...p, type: 'lantern', next: posts[(i + 1) % 8], seed: i, dead: false }));
    heroes.forEach((role, i) => { const a = -2.3 + i * 0.42, t = COMPANION_TEMPLATES.find(c => c.role === role); l.entities.push({ ...at(C + Math.cos(a) * 6.2, C + Math.sin(a) * 6.2), type: 'statue', role, color: t?.color || '#ffd75a', dead: false }); });
    // Not everyone is out at once: at most sixteen, or it stops being restful.
    const out = folk.length > 16 ? folk.slice(-16) : folk; out.forEach((f, i) => { const a = i * 2.4, r = 2.6 + (i % 5) * 1.1, s = l.freeSpot((C + Math.cos(a) * r) * TILE, (C + Math.sin(a) * r) * TILE); l.entities.push({ x: s.x, y: s.y, type: 'folk', name: f.name, role: f.role, trade: f.trade, color: f.color, seed: i, wait: i * 0.7, dead: false }); });
    if (here.some(b => b.id === 'stall')) { l.spawnMerchant(12, 13); const m = l.entities[l.entities.length - 1]; m.name = 'Mother Lantern'; m.inventory!.push({ ...ITEM_POOL.vault_key }); }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (l.tiles[y][x] !== AIR) { l.fog[y][x] = 2; l.vis[y * W + x] = 1; }
    return l;
}

// ── Coming and going ───────────────────────────────────────────────────────
export const hasWaystone = (d: number) => d % 3 === 1;
/** Puts the standing stone near the stairs you came down, on floors that have one. */
export function placeWaystone(l: Level) { if (l.town || !hasWaystone(l.depth) || l.entities.some(e => e.type === 'waystone')) return; const s = l.freeSpot(l.spawnX - 95, l.spawnY + 95); l.entities.push({ x: s.x, y: s.y, type: 'waystone', dead: false }); }
export const people = (g: Game) => g.isSandbox ? sandboxFolk() : profile.folk;
const sandboxFolk = (): Folk[] => Array.from({ length: 16 }, (_, i) => ({ name: ['Anwen', 'Hobb', 'Pip', 'Odette'][i % 4], trade: 'dreamer', color: ['#c98a5a', '#7a9ac0', '#b06a8a', '#8ab07a', '#c0a85a', '#8a7ac0'][i % 6], role: i < 5 ? COMPANION_TEMPLATES[i].role : undefined }));
export function visitTown(g: Game, quiet = false) {
    if (g.town || g.trial || g.daily) return; const folk = people(g), key = `${g.currentDepth}:${folk.length}:${profile.heroes.length}`;
    g.town = { home: g.level, x: g.player.x, y: g.player.y };
    if (g.townKey !== key || !g.townLevel) { g.townKey = key; g.townLevel = seeded(`${g.seed}:town:${key}`, () => buildTown(g.currentDepth, folk, g.isSandbox ? COMPANION_TEMPLATES.map(c => c.role) : profile.heroes)); }
    g.floorRules(); g.moveTo(g.townLevel, g.townLevel.spawnX, g.townLevel.spawnY); if (quiet) return;
    const next = nextBuilding(folk.length); audio.play('portal'); g.ui.toast('Lanternrest', 'big', folk.length ? `${folk.length} ${folk.length === 1 ? 'person lives' : 'people live'} here${next ? ` · ${next.name} at ${next.at}` : ''}` : 'An empty island with the fire lit. Send people home to it'); g.log('The wind smells of bread. You are home.'); g.save();
}
export function leaveTown(g: Game) {
    const t = g.town; if (!t) return; g.town = null; g.level = t.home; g.floorRules(); g.moveTo(t.home, t.x, t.y); audio.play('portal'); g.fx.burst('implode', t.x, t.y, '#ffd98a', 0.6, { r: 120 }); g.ui.toast(`Floor ${g.currentDepth}`, 'big', t.home.biomeAt(t.x, t.y).name); g.save();
}
export function sendHome(g: Game, e: Entity) {
    e.dead = true; g.fx.burst('pillar', e.x, e.y, '#ffd98a', 1.2); g.fx.spray(e.x, e.y, '#ffe6b0', 34, 260); audio.play('boon'); g.gainEmbers(2);
    if (g.isSandbox) { g.log(`${e.name} waves, and is gone. Sandbox runs do not change the town.`); return; }
    const before = profile.folk.length; profile.folk.push({ name: e.name, trade: e.trade || (e.role || 'wanderer').toLowerCase(), color: e.color, role: e.role }); saveProfile();
    const b = BUILDINGS.find(o => o.at === before + 1), next = nextBuilding(before + 1); g.ui.toast(`${e.name} is safe`, 'big', b ? `Lanternrest can build ${b.name}` : `Lanternrest: ${before + 1} people${next ? `. ${next.name} at ${next.at}` : ''}`); g.log(`${e.name} is on the way to Lanternrest.`);
}

// ── Life in town ───────────────────────────────────────────────────────────
export function updateTown(g: Game, dt: number) {
    for (const e of g.level.entities) {
        if (e.type !== 'folk') continue; e.moving = false; if (e.sayTimer > 0) e.sayTimer -= dt;
        if (Math.hypot(g.player.x - e.x, g.player.y - e.y) < 80) { e.face = (g.player.x - g.player.y) - (e.x - e.y) > 0 ? 1 : -1; continue; }
        if ((e.wait -= dt) > 0) continue;
        if (!e.goal) { const a = Math.random() * 6.28, r = 2 + Math.random() * 6; e.goal = g.level.freeSpot((C + Math.cos(a) * r) * TILE, (C + Math.sin(a) * r) * TILE); e.steps = 0; }
        const dx = e.goal.x - e.x, dy = e.goal.y - e.y, d = Math.hypot(dx, dy); if (d < 12 || (e.steps += dt) > 7) { e.goal = null; e.wait = 1.5 + Math.random() * 5; continue; }
        if (!g.level.move(e, dx / d * 62 * dt, dy / d * 62 * dt, 14)) { e.goal = null; e.wait = 0.4; continue; } e.walk = (e.walk || 0) + dt * 6; e.moving = true; e.face = dx - dy > 0 ? 1 : -1;
    }
}
export function chat(e: Entity) { e.say = e.role && SWORN_LINES[e.role] && Math.random() < 0.6 ? SWORN_LINES[e.role] : pick(TOWN_LINES); e.sayTimer = 4.2; audio.play('ui'); }

/** Things that refill each time a guardian falls. */
export const ready = (g: Game, id: string) => (g.townUsed[id] ?? -1) < g.run.bosses;
const spend = (g: Game, id: string) => { g.townUsed[id] = g.run.bosses; };
export function useBuilding(g: Game, e: Entity) {
    const b = BUILDINGS.find(o => o.id === e.id) as Building, later = () => { audio.play('deny'); g.ui.toast('Come back later', '', 'After the next guardian falls'); };
    switch (b.id) {
        case 'hearth': g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); c.burnTimer = c.poisonTimer = 0; for (const k in c.cooldowns) c.cooldowns[k] = 0; }); g.fx.burst('heal_burst', g.player.x, g.player.y, '#ffd98a', 1); audio.play('heal'); g.ui.toast('Rested', '', 'Everyone is whole again'); g.save(); break;
        case 'stall': { const m = g.level.entities.find(o => o.type === 'npc'); if (m) g.ui.openMerchant(m); break; }
        case 'workshop': g.ui.openWorkbench(e); break;
        case 'garden': if (!ready(g, b.id)) { later(); break; } spend(g, b.id); for (let i = 0; i < 2; i++) g.drop(e.x, e.y, { ...ITEM_POOL.health_potion }, 50); g.fx.spray(e.x, e.y, '#ffb3e2', 24, 200); audio.play('heal'); g.ui.toast('Fresh from the beds', '', 'Two healing potions'); break;
        case 'observatory': g.ui.openObservatory(e); break;
        case 'library': g.ui.openLibrary(e); break;
        case 'riftgate': if (!ready(g, b.id)) { later(); break; } g.ui.openChoice(e, 'THE RIFT GATE', 'The arch hums when you come close. Someone has tied ribbons to it, for luck. Three waves, one gift, and then supper.', [{ label: '🌀 Step through', run: () => { spend(g, b.id); openRift(g, { x: g.player.x, y: g.player.y, type: 'rift', dead: false }); } }, { label: 'Not today', run: () => 0 }]); break;
        case 'tree': if (!ready(g, b.id)) { later(); break; } spend(g, b.id); g.pendingBoons++; g.fx.spray(e.x, e.y, '#ffd98a', 40, 300); audio.play('wish'); g.ui.toast('A leaf falls into your hand', '', 'Choose a boon'); break;
    }
}
