import { ISLETS, STEEDS, type Steed } from '../data/steeds';
import { PARTS } from '../data/crafting';
import { getRandomLoot } from '../data/items';
import { gifts } from '../data/requests';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { clamp, pick, TILE } from './iso';
import { mayGlide } from './lesson';
import type { Level } from './Level';
import type { Player } from './Player';
import { profile, saveProfile } from './profile';
import { flyRace } from './races';

/** Riding, and getting across the gaps where there is nothing to ride on. */
const SPEED = 430;
/** The sandbox lends you every creature. The daily dungeon lends nobody any. */
export const mounts = (g: Game) => g.isSandbox ? Object.keys(STEEDS) : g.daily ? [] : profile.mounts.filter(m => STEEDS[m]);
export const steed = (g: Game): Steed | null => { const m = mounts(g), id = g.isSandbox ? g.lentMount : profile.mount; return STEEDS[m.includes(id || '') ? id! : m[0]] || null; };
export function chooseMount(g: Game, id: string) { if (g.isSandbox) g.lentMount = id; else { profile.mount = id; saveProfile(); } if (g.player.mounted) g.player.mounted = id; }
const riding = (p: Player) => p.mounted ? STEEDS[p.mounted] : null;
export const hasPerk = (p: Player, k: Steed['perk']) => riding(p)?.perk === k;

/** Is there sky within a step or two? */
export function nearSky(l: Level, x: number, y: number, r = 1.7) { const tx = x / TILE, ty = y / TILE; for (let yy = Math.floor(ty - r); yy <= ty + r; yy++) for (let xx = Math.floor(tx - r); xx <= tx + r; xx++) if (l.inBounds(xx, yy) && l.tiles[yy][xx] === 5) return true; return false; }
export function airTime(g: Game) { return 1.7 * (!g.isSandbox && !g.daily && gifts(profile).has('glide') ? 1.5 : 1) * (!g.isSandbox && !g.daily && profile.sky.ruins.includes('weather') ? 1.5 : 1) + (riding(g.player)?.air || 0); }
export function takeOff(g: Game, boost = 0, to?: { x: number; y: number }) {
    const p = g.player; if (p.air > 0 || p.downed || p.rootTimer > 0) return; p.launch = { x: p.x, y: p.y }; p.air = p.airMax = Math.max(airTime(g), boost); p.crossed = false; p.drift = to || null; p.dashTimer = 0; p.swingTime = 0;
    audio.play('dash'); audio.play('wish', 0.35); g.fx.burst('shockwave', p.x, p.y, '#e8f6ff', 0.4, { r: 70 }); g.fx.spray(p.x, p.y, '#e8f6ff', 14, 150);
}
/** Is there somewhere to land if you ride off the edge this way? */
export function farShore(g: Game, p: Player, a: number) {
    const l = g.level, c = Math.cos(a), s = Math.sin(a), ahead = 46; if (!l.isAir(p.x + c * ahead, p.y + s * ahead)) return false;
    for (let d = ahead; d < airTime(g) * SPEED * 0.92; d += 24) { const x = p.x + c * d, y = p.y + s * d; if (l.stops(x, y)) return false; if (!l.isAir(x, y) && !l.blocked(x, y, 16)) return true; } return false;
}
export function dismount(g: Game, p: Player) { if (!p.mounted) return; p.mounted = null; g.fx.spray(p.x, p.y, '#ffe9c0', 10, 130); }
/** The ride key: get on, get off, or jump if there is an edge. */
export function rideKey(g: Game) {
    const p = g.player; if (p.downed || p.air > 0 || g.fishing || g.race) return; const no = g.level.indoors ? 'Not in the house.' : g.trial?.ruin ? 'The air is too still to glide on. Somebody has locked the wind up.' : g.lesson && !mayGlide(g) ? 'Glim shakes. “Not yet! Not yet!”' : ''; if (no) { g.log(no); g.fx.text(p.x, p.y, no, '#cfe0ff', 14, 100); audio.play('deny'); return; }
    const s = steed(g), edge = nearSky(g.level, p.x, p.y);
    if (p.mounted && !edge) { dismount(g, p); audio.play('ui'); return; }
    if (edge && (p.mounted || !s || g.trial)) { takeOff(g); return; }
    if (!s) { g.log(g.daily ? 'No riding in the daily dungeon. At the edge of the sky, this key opens your glider.' : 'You have nothing to ride yet. Something may be waiting on an island in the sky.'); audio.play('deny'); return; }
    if (g.inFight || g.trial) { g.log(`${s.name} does not like fighting.`); audio.play('deny'); return; }
    if (g.custom) { g.log('This floor has to be walked.'); audio.play('deny'); return; }
    p.mounted = s.id; g.fx.burst('level', p.x, p.y, s.color, 0.7); g.fx.spray(p.x, p.y, s.color, 18, 200); audio.play('pickup'); g.fx.text(p.x, p.y, s.name, s.color, 17, 100);
}
/** Moves through the air: walls still stop you, holes do not. */
function fly(l: Level, p: Player, dx: number, dy: number) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 14)), hit = (x: number, y: number) => l.stops(x - 15, y - 15) || l.stops(x + 15, y - 15) || l.stops(x - 15, y + 15) || l.stops(x + 15, y + 15); for (let i = 0; i < n; i++) { const nx = p.x + dx / n, ny = p.y + dy / n; if (!hit(nx, p.y)) p.x = nx; if (!hit(p.x, ny)) p.y = ny; } }
export function soar(g: Game, p: Player, dt: number, dir: { x: number; y: number } | null) {
    if (g.race && p === g.player) { flyRace(g, g.race, p, dt, dir); return; }
    const l = g.level; p.air -= dt; let a = dir ? Math.atan2(dir.y, dir.x) : null, s = SPEED * (1 + p.stats.speed / 200);
    if (a === null && p.drift) { const d = Math.hypot(p.drift.x - p.x, p.drift.y - p.y); if (d > 12) { a = Math.atan2(p.drift.y - p.y, p.drift.x - p.x); s = Math.min(s, d * 6); } }
    if (a !== null) { fly(l, p, Math.cos(a) * s * dt, Math.sin(a) * s * dt); p.face = Math.cos(a) - Math.sin(a) >= 0 ? 1 : -1; } p.moving = a !== null; p.walk += dt * 7;
    const up = p.airMax - p.air, over = l.isAir(p.x, p.y); if (over) p.crossed = true; p.z = 66 * clamp(Math.min(up * 4.5, (p.air + 0.12) * 4), 0, 1);
    if (Math.random() < dt * 40) g.fx.spray(p.x, p.y, pick(['#e8f6ff', '#bfe4ff', '#ffe9c0']), 1, 60);
    const ground = !l.blocked(p.x, p.y, 16); if (ground && p.crossed && up > 0.3) { land(g, p); return; }
    if (p.air > 0) return; if (ground) { land(g, p); return; }
    // Out of air. Fingertips count.
    const s2 = l.freeSpot(p.x, p.y); if (Math.hypot(s2.x - p.x, s2.y - p.y) < 90) { p.x = s2.x; p.y = s2.y; g.fx.text(p.x, p.y, 'Just made it!', '#cfe8ff', 15, 90); land(g, p); return; }
    const from = p.launch!; g.fx.burst('implode', p.x, p.y, '#b9a4ff', 0.5, { r: 80 }); p.x = from.x; p.y = from.y; p.air = p.z = 0; p.invuln = 1; audio.play('portal', 0.5); g.fx.text(p.x, p.y, 'The wind puts you back', '#cfc2ff', 15, 90); if (!hasPerk(p, 'soft')) g.damageFriend(p, null, p.maxHp * 0.06, { dot: true, color: '#b9a4ff' });
}
function land(g: Game, p: Player) {
    const l = g.level, from = p.launch!; p.air = p.z = 0; p.invuln = Math.max(p.invuln, 0.4); p.safe = { x: p.x, y: p.y }; g.fx.burst('shockwave', p.x, p.y, '#e8f6ff', 0.35, { r: 60 }); g.fx.spray(p.x, p.y, '#dfe9ff', 12, 130); audio.play('dash', 0.4);
    const reach = l.flood(Math.floor(p.x / TILE), Math.floor(p.y / TILE)), same = reach[Math.floor(from.y / TILE) * l.width + Math.floor(from.x / TILE)] >= 0; if (same) return;
    g.count('glides');
    // Nobody gets left behind on the wrong side.
    g.roster.forEach((c, i) => { if (c === p || c === g.second && Math.hypot(c.x - p.x, c.y - p.y) < 400 || c.order === 'hold') return; if (c.downed) return; if (reach[Math.floor(c.y / TILE) * l.width + Math.floor(c.x / TILE)] >= 0) return; g.fx.after(0.25 + i * 0.2, () => { if (g.level !== l) return; const s = l.freeSpot(p.x + Math.cos(i * 2.2) * 50, p.y + Math.sin(i * 2.2) * 50); g.fx.burst('ghost', c.x, c.y, c.displayColor(), 0.3); c.x = s.x; c.y = s.y; c.safe = { ...s }; g.fx.spray(s.x, s.y, '#e8f6ff', 12, 140); }); });
}

// ── Wild things ────────────────────────────────────────────────────────────
export function meetWild(g: Game, e: Entity) {
    const s = STEEDS[e.id] || STEEDS.fox, mine = mounts(g).includes(s.id) && !g.isSandbox, w = s.wants, have = w ? g.parts[w.part] || 0 : 0, gone = () => { e.dead = true; g.fx.burst('level', e.x, e.y, s.color, 1.2); g.fx.spray(e.x, e.y, s.color, 40, 300); };
    if (mine) { const ids = Object.keys(PARTS).filter(k => k !== 'heart'), id = w?.part || pick(ids); g.ui.openChoice(e, `A ${s.kind}`.toUpperCase(), `It smells ${s.name} on your sleeves, and decides you are family. It has been sitting on something, and now it gets up so that you can have it.`, [{ label: `${PARTS[id].icon} Take the ${PARTS[id].name}`, run: () => { g.parts[id] = (g.parts[id] || 0) + 3; g.gainEmbers(2); gone(); audio.play('pickup'); g.ui.toast(`${PARTS[id].name} ×3`); } }, { label: 'Let it keep it', run: () => { g.gainEmbers(4); gone(); g.ui.toast('It bows', '', 'Kindness is worth a few embers'); } }]); return; }
    const free = !w || have >= w.n || g.isSandbox;
    g.ui.openChoice(e, `A ${s.kind}`.toUpperCase(), `${s.meet}${w && !free ? ` (It wants ${w.n} × ${PARTS[w.part].name}. You have ${have}.)` : ''}`, [...(free ? [{ label: w ? `${PARTS[w.part].icon} Give it ${w.n} × ${PARTS[w.part].name}` : '🤲 Hold out your hand', run: () => {
        if (w && !g.isSandbox) g.parts[w.part] -= w.n; gone(); tame(g, s.id); } }] : []), { label: 'Leave it in peace', run: () => 0 }]);
}
export function tame(g: Game, id: string) {
    const s = STEEDS[id]; if (!g.isSandbox) { if (!profile.mounts.includes(id)) profile.mounts.push(id); profile.mount = id; saveProfile(); } else g.lentMount = id;
    audio.play('ult'); g.ui.toast(`${s.icon} ${s.name}`, 'big', `${s.yes} ${s.desc}`); g.log(`${s.name} the ${s.kind} will carry you. Press the ride key to call.`);
}

// ── The islands around Lanternrest ─────────────────────────────────────────
export function takePrize(g: Game, e: Entity, spend: () => void) {
    const i = ISLETS.find(o => o.id === e.id)!, p = g.player, give = (id: string, n: number) => { g.parts[id] = (g.parts[id] || 0) + n; g.fx.text(e.x, e.y, `${PARTS[id].icon} +${n}`, PARTS[id].color, 16, 100); }, some = () => pick(Object.keys(PARTS).filter(k => k !== 'heart')); spend(); e.taken = true;
    switch (i.prize) {
        case 'pear': p.baseMaxHp += 8; p.heal(p.maxHp, g); break;
        case 'chime': g.roster.forEach(c => { c.ult = 100; }); break;
        case 'wreck': g.drop(e.x, e.y, getRandomLoot(g.currentDepth + 1, 500 + g.currentDepth * 110, 1, false, 1)[0], 50); break;
        case 'pond': g.dropGold(e.x, e.y, 60 + g.currentDepth * 45); g.dropGold(e.x, e.y, 60 + g.currentDepth * 45); break;
        case 'meadow': for (let n = 2 + Math.min(4, mounts(g).length); n > 0; n--) give(some(), 1); break;
    }
    g.fx.burst('level', e.x, e.y, '#ffe9a0', 1); g.fx.spray(e.x, e.y, '#ffe9a0', 26, 240); audio.play('boon'); g.ui.toast(i.name, '', i.line);
}
