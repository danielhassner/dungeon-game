import { BUILDS, CREW, INES, landById, LANDS, MERROW_SAYS, SHIP_NAMES, type Land } from '../data/ship';
import { giantById } from '../data/giants';
import { furnitureById } from '../data/home';
import { PARTS } from '../data/crafting';
import { plantById } from '../data/cooking';
import type { Ruin } from '../data/isles';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { clamp, pick, TILE } from './iso';
import { leaveRift } from './journey';
import { AIR, Level } from './Level';
import { reseason } from './kitchen';
import { giveEgg } from './pets';
import type { Controls } from './Player';
import { profile, saveProfile, type ShipLog } from './profile';
import { gullOut, hitGull, updateGull, type Gull } from './pirates';
import { buildRuin } from './ruins';
import { teach, thing, type Mini } from './things';

/** Building the ship, sailing it, and what is there when you arrive. */
const SEA = 130, MID = SEA / 2, R2 = Math.SQRT1_2; export const HOME_U = -76, PORT_U = 74, WIDE = 10.5;
/** u runs from home to the harbor, v across the way there, in tiles. On screen that is left to right, and up and down. */
export const sea = (u: number, v: number) => ({ x: (MID + (u + v) * R2) * TILE, y: (MID + (v - u) * R2) * TILE });
export const seaAt = (x: number, y: number) => { const a = x / TILE - MID, b = y / TILE - MID; return { u: (a - b) * R2, v: (a + b) * R2 }; };
const lentGull = { met: 1, heart: 0, friend: false, last: -1 };
export const ship = (g: Game): ShipLog => g.isSandbox ? { name: SHIP_NAMES[0], stage: 3, lands: LANDS.map(l => l.id), met: LANDS.map(l => l.id), best: 0, gull: lentGull } : profile.ship;
const open = (g: Game) => g.isSandbox ? LANDS : LANDS.slice(0, ship(g).lands.length + 1);

// ── At the dock ────────────────────────────────────────────────────────────
export function placeDock(l: Level, stage: number, ines: boolean, shore: (a: number) => { x: number; y: number }) {
    const s = shore(-0.19); l.entities.push(thing(s.x, s.y, 'dock', { use: 'dock', stage, wide: 420, mark: '⛵', markCol: '#ffd98a' })); if (!ines) return; const m = l.entities.find(e => e.type === 'skipper'); if (m) { const q = l.freeSpot(m.x + 70, m.y + 62); l.entities.push(thing(q.x, q.y, 'ines', { use: 'ines', name: 'Ines', sky: true })); }
}
function atDock(g: Game, e: Entity) {
    const s = ship(g), lit = profile.sky.ruins.length, T = 'THE DOCK'; if (s.stage < 3) {
        const b = BUILDS[s.stage], ok = lit >= b.needs, rich = profile.embers >= b.embers; g.ui.openChoice(e, T, `${s.stage ? '' : 'Captain Merrow is standing on a dock with no ship at it, looking at where the ship would be. '}${ok ? b.ask : `“A ship needs ${b.name}, and I know where ${s.stage ? 'they are' : 'one is'}. ${['The lamps in the Drowned Belfry have to be lit first. Three map pieces will take you there.', 'They are in the Weather House. Light the lamps there, and the winds will let us have them.', 'It is in the Star Mill, where the floor turns. Light the lamps there first.'][s.stage]}”`}`, [...(ok ? [{ label: `🔨 Build ${b.name} (${b.embers} embers${rich ? '' : `, you have ${profile.embers}`})`, run: () => { if (!rich) { audio.play('deny'); return; } build(g, e); } }] : []), { label: 'Later', run: () => 0 }]); return;
    }
    const news = LANDS.find(l => s.lands.includes(l.id) && !s.met.includes(l.id)); if (news) { g.ui.openChoice(e, T, `You tell Captain Merrow about ${news.name}.\n${news.after}`, [{ label: news.id === 'farlight' ? '🤍' : 'We will find out', run: () => { s.met.push(news.id); saveProfile(); atDock(g, e); } }]); return; }
    g.ui.openChoice(e, (s.name || SHIP_NAMES[0]).toUpperCase(), `${s.lands.length ? s.lands.length >= LANDS.length ? '“All of it. We have sailed off all four edges. ...Shall we go round again?”' : '“She wants to go. Look at her, pulling at the rope.”' : '“Maiden voyage. I have a list of places that are not on any map. It is a short list. They keep being moved.”'}\n${crewLine(g)}`, [...open(g).map(l => ({ label: `${l.icon} ${l.name}${s.lands.includes(l.id) ? ' (seen)' : ''}`, run: () => g.ui.openChoice(e, l.name.toUpperCase(), l.sail, [{ label: '⛵ Set sail', run: () => setSail(g, l) }, { label: 'Not today', run: () => 0 }]) })), { label: '🖌️ Paint another name on her', run: () => rename(g, e) }, { label: 'Stay ashore', run: () => 0 }]);
}
const crew = (g: Game) => g.party.filter(c => CREW[c.role]); const crewLine = (g: Game) => { const c = crew(g); return c.length ? `Your crew: ${c.map(p => `${p.name} (${CREW[p.role].job}: ${CREW[p.role].does.toLowerCase()})`).join(', ')}.` : 'You have no crew but Merrow. Companions who travel with you each do something useful on board.'; };
function build(g: Game, e: Entity) { const s = profile.ship, b = BUILDS[s.stage]; profile.embers -= b.embers; s.stage++; if (!s.name) s.name = pick(SHIP_NAMES); saveProfile(); e.stage = s.stage; audio.play('ult'); audio.play('break'); for (let i = 0; i < 5; i++) g.fx.after(i * 0.16, () => { g.fx.spray(e.x + 130, e.y - 20, i % 2 ? '#ffe2a8' : '#c99a5a', 26, 320); audio.play('break', 0.4); }); g.ui.toast(s.stage >= 3 ? `${s.name} is ready` : `The ship has ${b.name}`, 'big', s.stage >= 3 ? 'She has been ready for years, she says' : `${3 - s.stage} more to go`); g.fx.after(1.6, () => g.ui.openChoice(e, 'CAPTAIN MERROW', b.done, [{ label: s.stage >= 3 ? 'Where to, Captain?' : 'Look at her.', run: () => { if (s.stage >= 3) atDock(g, e); } }])); g.checkAchievements(); }
function rename(g: Game, e: Entity) { g.ui.openChoice(e, 'A POT OF PAINT', '“It is bad luck to change a ship’s name. She has had nine. So that is all the bad luck used up.”', [...SHIP_NAMES.map(n => ({ label: n, run: () => { if (!g.isSandbox) { profile.ship.name = n; saveProfile(); } audio.play('equip'); g.ui.toast(n, 'big', 'The paint is still wet'); } })), { label: 'Leave it', run: () => 0 }]); }

// ── Under way ──────────────────────────────────────────────────────────────
export interface Rock { x: number; y: number; r: number; hp: number; seed: number; dead?: boolean; } export interface Cloud { x: number; y: number; r: number; seed: number; } export interface Lamp { x: number; y: number; got?: number; crate?: boolean; }
export interface Raider { x: number; y: number; vx: number; vy: number; hp: number; max: number; cd: number; side: number; seed: number; hit: number; dead?: number; } export interface Ball { x: number; y: number; vx: number; vy: number; life: number; mine: boolean; ally?: boolean; }
export interface Voyage extends Mini { land: Land; x: number; y: number; vx: number; vy: number; hull: number; max: number; rocks: Rock[]; clouds: Cloud[]; lamps: Lamp[]; raiders: Raider[]; balls: Ball[]; waves: { u: number; n: number }[]; loot: number; cool: number; auto: number; gust: number; rest: number; hurt: number; slow: number; docked: number; flash: number; say: { text: string; t: number } | null; talk: number; roles: string[]; near?: boolean; zoom: number; /** The other ship, where she turns up, and a moment’s peace to talk. */ gull?: Gull | null; gullAt?: number; truce?: boolean; pass?: () => void; shout?: { text: string; t: number } | null; }
/** Lays out the sea in front of a land. There is always a way through: the lanterns are hung along it. */
export function layChart(l: Land, rnd: () => number): Pick<Voyage, 'rocks' | 'clouds' | 'lamps' | 'waves'> {
    const a = rnd() * 6, lane = (u: number) => Math.sin(u * 0.085 + a) * 5.4 + Math.sin(u * 0.19 + a * 2) * 2, lamps: Lamp[] = [], rocks: Rock[] = [], clouds: Cloud[] = [], span = PORT_U - HOME_U; for (let i = 0; i < 30; i++) { const u = HOME_U + 9 + i * (span - 18) / 30; lamps.push(sea(u, lane(u))); }
    const off = (r: number) => { for (let k = 0; k < 60; k++) { const u = HOME_U + 14 + rnd() * (span - 30), v = (rnd() * 2 - 1) * WIDE; if (Math.abs(v - lane(u)) * TILE > r + 92 && [...rocks, ...clouds].every(o => Math.hypot(o.x - sea(u, v).x, o.y - sea(u, v).y) > o.r + r + 40)) return sea(u, v); } return null; };
    for (let i = 0; i < l.sea[1]; i++) { const r = 44 + rnd() * 34, p = off(r); if (p) rocks.push({ ...p, r, hp: r > 60 ? 3 : 2, seed: Math.floor(rnd() * 99) }); } for (let i = 0; i < l.sea[0]; i++) { const r = 76 + rnd() * 52, p = off(r * 0.7); if (p) clouds.push({ ...p, r, seed: rnd() * 9 }); } for (let i = 0; i < 7; i++) { const p = off(30); if (p) lamps.push({ ...p, crate: true }); }
    return { rocks, clouds, lamps, waves: Array.from({ length: l.sea[2] }, (_, i) => ({ u: HOME_U + span * (0.2 + i * 0.66 / l.sea[2]), n: Math.min(3, 1 + Math.floor((i + (LANDS.indexOf(l) > 1 ? 1 : 0)) / 2)) })) };
}
export function setSail(g: Game, land: Land) {
    if (!g.town || g.mini || g.trial) return; g.save(); const l = new Level(g.currentDepth, {}, true, SEA); for (let y = 0; y < SEA; y++) for (let x = 0; x < SEA; x++) { l.tiles[y][x] = AIR; l.fog[y][x] = 0; l.biomeMap[y][x] = land.land; } l.entities = []; l.torches = []; l.trial = l.bright = true; l.weather = 'clear'; const s = sea(HOME_U, 0); l.spawnX = s.x; l.spawnY = s.y;
    g.carry = null; g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, name: 'Under way' }; g.moveTo(l, s.x, s.y); g.player.mounted = null; const roles = crew(g).map(c => c.role), has = (r: string) => roles.includes(r), max = 100 + (has('Wounded Vanguard') ? 40 : 0);
    const v: Voyage = { kind: 'voyage', land, song: 'voyage', quiet: true, alone: true, unseen: true, zoom: 0.72, wind: 30, x: s.x, y: s.y, vx: 260, vy: -260, hull: max, max, ...layChart(land, Math.random), raiders: [], balls: [], loot: 0, cool: 0, auto: 0, gust: 0, rest: 0, hurt: 0, slow: 0, docked: 0, flash: 0, say: null, talk: 9, roles, update: sail, drive: steer, lose: sink, stop: turnBack, line: line, bar: (g2: Game) => [`${ship(g2).name || SHIP_NAMES[0]} · hull`, clamp((g2.mini as Voyage).hull / (g2.mini as Voyage).max, 0, 1)] };
    if (gullOut(g)) v.gullAt = ship(g).gull.friend ? HOME_U + 6 : HOME_U + (PORT_U - HOME_U) * (0.26 + Math.random() * 0.14);
    g.mini = v; g.cam = { ...s }; g.updateMood(); audio.play('door'); audio.play('dash'); if (!g.isSandbox) g.count('voyages'); speakUp(v, MERROW_SAYS.go); g.ui.toast(land.name, 'big', g.ui.touch.active ? 'Follow the lanterns. Attack to fire, dash for a gust' : g.usingPad ? 'Follow the lanterns. Attack to fire, dash for a gust' : 'Follow the lanterns. Click to fire, dash for a gust of wind');
}
const line = (g: Game) => { const v = g.mini as Voyage, k = clamp((seaAt(v.x, v.y).u - HOME_U) / (PORT_U - HOME_U), 0, 1); return `⛵ <span class="way"><i style="width:${(k * 100).toFixed(0)}%"></i></span> ${v.land.icon}<small>${v.loot} ${v.loot === 1 ? 'lantern' : 'lanterns'} caught</small>`; };
const speakUp = (v: Voyage, from: string[], who = 'Merrow') => { const t = pick(from); v.say = { text: `${who}: ${t}`, t: 4.6 }; v.talk = 8 + Math.random() * 5; };
function steer(g: Game, dt: number, c: Controls) {
    const v = g.mini as Voyage, p = g.player; if (v.docked) { p.moving = false; return; } const d = c.dir, l = d ? Math.hypot(d.x, d.y) || 1 : 1; v.rest -= dt; if (c.dash && v.rest <= 0) { v.rest = 3.6; v.gust = 1; audio.play('dash'); g.fx.burst('ring', v.x, v.y, '#dff2ff', 0.5, { r: 120 }); } v.gust = Math.max(0, v.gust - dt); v.slow = Math.max(0, v.slow - dt);
    const top = 300 * (v.roles.includes('Shadow Strider') ? 1.15 : 1) * (v.gust > 0 ? 1.7 : 1) * (v.slow > 0 ? 0.5 : 1), k = 1 - Math.exp(-dt * 2.6); v.vx += ((d ? d.x / l * top : 0) - v.vx) * k; v.vy += ((d ? d.y / l * top : 0) - v.vy) * k; let n = seaAt(v.x + v.vx * dt, v.y + v.vy * dt); n = { u: clamp(n.u, HOME_U - 2, PORT_U + 1), v: clamp(n.v, -WIDE - 1, WIDE + 1) }; const q = sea(n.u, n.v); v.x = q.x; v.y = q.y;
    v.cool -= dt; if (c.attack && v.cool <= 0) { const auto = g.ui.touch.active || g.usingPad, n = nearest(v, 760), off = n ? Math.abs(Math.atan2(Math.sin(Math.atan2(n.y - v.y, n.x - v.x) - Math.atan2(c.aim.y - v.y, c.aim.x - v.x)), Math.cos(Math.atan2(n.y - v.y, n.x - v.x) - Math.atan2(c.aim.y - v.y, c.aim.x - v.x)))) : 9, t = auto || off < 0.45 ? n : c.aim; fire(g, v, t ? ahead(v, t) : { x: v.x + v.vx, y: v.y + v.vy }); v.cool = 0.55; } if (v.roles.includes('Boneguard Squire') && (v.auto -= dt) <= 0) { const t = nearest(v, 560); if (t) { fire(g, v, ahead(v, t)); v.auto = 1.2; } }
    for (const o of g.roster) { o.x = v.x; o.y = v.y; o.moving = false; } p.vx = v.vx; p.vy = v.vy;
}
const nearest = (v: Voyage, r: number) => [...(v.gull?.mode === 'hunt' ? [v.gull] : []), ...v.raiders.filter(e => !e.dead), ...v.rocks.filter(e => !e.dead && Math.hypot(e.x - v.x, e.y - v.y) < 330)].map(e => ({ e, d: Math.hypot(e.x - v.x, e.y - v.y) })).filter(q => q.d < r).sort((a, b) => a.d - b.d)[0]?.e;
/** Where it will be by the time the ball gets there. */
const ahead = (v: Voyage, t: { x: number; y: number; vx?: number; vy?: number }) => { const T = Math.hypot(t.x - v.x, t.y - v.y) / 880; return { x: t.x + ((t.vx || 0) - v.vx * 0.3) * T, y: t.y + ((t.vy || 0) - v.vy * 0.3) * T }; };
function fire(g: Game, v: Voyage, t: { x: number; y: number }) { const a = Math.atan2(t.y - v.y, t.x - v.x); v.flash = 0.16; v.balls.push({ x: v.x + Math.cos(a) * 30, y: v.y + Math.sin(a) * 30, vx: Math.cos(a) * 860 + v.vx * 0.3, vy: Math.sin(a) * 860 + v.vy * 0.3, life: 1, mine: true }); audio.play('boom', 0.35); g.fx.kick(3); g.fx.spray(v.x + Math.cos(a) * 50, v.y + Math.sin(a) * 50, '#ffe2a8', 7, 200); }
function wound(g: Game, v: Voyage, n: number, why: string[] | null) { if (v.hurt > 0 || v.docked || v.truce) return; v.hurt = 0.7; v.hull -= n; g.fx.kick(14); audio.play('hurt'); audio.play('break', 0.6); g.fx.spray(v.x, v.y, '#c99a5a', 22, 300, { glow: false }); g.fx.text(v.x, v.y, `-${Math.round(n)}`, '#ff8a6a', 24, 130); if (v.hull <= 0) { sink(g); return; } if (v.hull < v.max * 0.35) speakUp(v, MERROW_SAYS.low); else if (why && Math.random() < 0.6) speakUp(v, why); }
function sail(g: Game, dt: number) {
    const v = g.mini as Voyage, at = seaAt(v.x, v.y); v.hurt -= dt; v.flash -= dt; if (v.say && (v.say.t -= dt) <= 0) v.say = null; v.sway = { x: 0, y: Math.sin(g.time * 1.2) * 5 }; if (v.docked) { if ((v.docked -= dt) <= 0) land_(g, v.land, v.loot); return; }
    if (v.roles.includes('Forest Warden')) v.hull = Math.min(v.max, v.hull + dt * 0.8); if (Math.random() < dt * 24) g.fx.spray(v.x - v.vx * 0.2, v.y - v.vy * 0.2, '#dfeaff', 1, 40);
    if ((v.talk -= dt) <= 0 && !v.say) { const c = pick([null, ...crew(g)]); if (c) speakUp(v, CREW[c.role].lines, c.name.split(' ')[0]); else speakUp(v, MERROW_SAYS.quiet); }
    for (const o of v.lamps) if (!o.got && Math.hypot(o.x - v.x, o.y - v.y) < 82) { o.got = g.time; const n = o.crate ? 3 : 1; v.loot += n; audio.play(o.crate ? 'pickup' : 'coin', 0.7); g.fx.spray(o.x, o.y, '#ffe2a8', o.crate ? 22 : 10, 200); g.fx.text(o.x, o.y, `+${n}`, '#ffe9a8', o.crate ? 24 : 17, 110); if (v.loot % 10 === 0) { v.hull = Math.min(v.max, v.hull + 8); g.fx.text(v.x, v.y, 'Patched up', '#9affb0', 18, 160); } }
    for (const o of v.rocks) { if (o.dead) continue; const dx = v.x - o.x, dy = v.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < o.r + 34) { v.vx = dx / d * 260; v.vy = dy / d * 260; wound(g, v, 13, MERROW_SAYS.rock); if (g.mini !== v) return; } }
    for (const o of v.clouds) if (Math.hypot(v.x - o.x, v.y - o.y) < o.r * 0.85 && !v.roles.includes('Forest Warden')) { v.slow = 0.25; if (v.hurt <= 0 && Math.random() < dt * 1.3) { g.fx.burst('zap', v.x, v.y, '#cfd8ff', 0.3, { angle: Math.random() * 6, r: 100 }); audio.play('lightning', 0.6); wound(g, v, 7, MERROW_SAYS.storm); if (g.mini !== v) return; } }
    updateGull(g, v, dt); while (v.waves[0] && at.u > v.waves[0].u && v.gull?.mode !== 'hunt' && v.gull?.mode !== 'flag') { const w = v.waves.shift()!; for (let i = 0; i < w.n; i++) { const s = i % 2 ? 1 : -1, q = sea(at.u + 15 + i * 2, at.v + s * 6), hp = 2 + Math.floor(LANDS.indexOf(v.land) / 2); v.raiders.push({ ...q, vx: 0, vy: 0, hp, max: hp, cd: 1.6 + i * 0.7, side: s, seed: Math.random() * 9, hit: 0 }); } speakUp(v, MERROW_SAYS.raid); audio.play('roar', 0.5); }
    for (const r of v.raiders) {
        if (r.dead) { r.dead += dt; continue; } r.hit -= dt; const w = sea(at.u + 5.2 + Math.sin(g.time * 0.5 + r.seed) * 1.6, clamp(at.v + r.side * 4 + Math.sin(g.time * 0.9 + r.seed) * 1.5, -WIDE - 2, WIDE + 2)), dx = w.x - r.x, dy = w.y - r.y, d = Math.hypot(dx, dy) || 1, s = Math.min(330, d * 2), k = 1 - Math.exp(-dt * 2.4); r.vx += (dx / d * s - r.vx) * k; r.vy += (dy / d * s - r.vy) * k; r.x += r.vx * dt; r.y += r.vy * dt;
        if ((r.cd -= dt) <= 0 && Math.hypot(v.x - r.x, v.y - r.y) < 620) { r.cd = 2.5 + Math.random() * 1.2; const T = Math.hypot(v.x - r.x, v.y - r.y) / 400, a = Math.atan2(v.y + v.vy * T * 0.6 - r.y, v.x + v.vx * T * 0.6 - r.x); v.balls.push({ x: r.x, y: r.y, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, life: 2, mine: false }); audio.play('bow', 0.5); g.fx.spray(r.x, r.y, '#ff9a6a', 6, 160); }
    }
    const splash = v.roles.includes('Runic Initiate'); for (const b of v.balls) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (b.life <= 0) continue; const rock = v.rocks.find(o => !o.dead && Math.hypot(o.x - b.x, o.y - b.y) < o.r + 8); if (rock) { b.life = 0; g.fx.spray(b.x, b.y, '#a8a0c0', 10, 200, { glow: false }); if (b.mine && --rock.hp <= 0) { rock.dead = true; g.fx.burst('explosion', rock.x, rock.y, '#cfc8e8', 0.5, { r: rock.r * 2 }); g.fx.spray(rock.x, rock.y, '#8a84a8', 30, 320, { glow: false }); audio.play('boom', 0.5); } continue; }
        if (!b.mine) { if (Math.hypot(b.x - v.x, b.y - v.y) < 50) { b.life = 0; wound(g, v, 9, null); if (g.mini !== v) return; } continue; }
        if (!b.ally && hitGull(g, v, b.x, b.y)) { b.life = 0; continue; } const r = v.raiders.find(o => !o.dead && Math.hypot(o.x - b.x, o.y - b.y) < 62); if (!r) continue; b.life = 0; g.fx.burst('explosion', b.x, b.y, splash ? '#a8c4ff' : '#ffce8a', 0.35, { r: splash ? 170 : 80 }); for (const o of v.raiders) if (!o.dead && (o === r || splash && Math.hypot(o.x - r.x, o.y - r.y) < 190)) { o.hp--; o.hit = 0.15; if (o.hp <= 0) { o.dead = 0.01; v.loot += 4; g.fx.text(o.x, o.y, 'They are leaving! +4', '#ffe9a8', 20, 120); g.fx.spray(o.x, o.y, '#ffce8a', 34, 340); audio.play('boom', 0.7); } }
    }
    v.balls = v.balls.filter(b => b.life > 0); v.raiders = v.raiders.filter(r => !r.dead || r.dead < 3);
    if (!v.near && at.u > PORT_U - 18) { v.near = true; speakUp(v, MERROW_SAYS.near); } if (at.u > PORT_U - 1.2) { v.docked = 1.7; v.balls = []; audio.play('boon'); audio.play('holy'); g.fx.burst('ring', v.x, v.y, '#ffe9b0', 1, { r: 260 }); g.ui.toast('Harbor', 'big', `${v.loot} lanterns on the way`); }
}
function sink(g: Game) { const v = g.mini as Voyage; if (!v) return; g.mini = null; audio.play('portal'); leaveRift(g); g.ui.toast('Merrow turns her around', 'big', `“She floats better backwards.” You are home, with ${v.loot} lanterns and some new holes`); pay(g, Math.floor(v.loot / 2)); }
function turnBack(g: Game) { if (!g.mini) return; g.mini = null; leaveRift(g); g.ui.toast('Home again', '', 'The sky will still be there tomorrow'); }
function pay(g: Game, n: number) { if (!n || g.isSandbox) return; g.dropGold(g.player.x, g.player.y, n * (5 + g.currentDepth * 1.5)); g.gainEmbers(Math.min(6, Math.floor(n / 8))); const ids = Object.keys(PARTS).filter(i => i !== 'heart'); for (let i = 0; i < n / 12; i++) { const q = pick(ids); g.parts[q] = (g.parts[q] || 0) + 1; } if (n > profile.ship.best) profile.ship.best = n; saveProfile(); }
export function land_(g: Game, r: Land, loot: number) {
    g.mini = null; const l = buildRuin(r, g.currentDepth), t = g.trial!; t.ruin = r.id; t.name = r.name; t.lit = []; g.moveTo(l, l.spawnX, l.spawnY); g.roster.forEach(c => { c.downed = false; c.heal(c.maxHp); }); g.updateMood(); audio.play('door'); pay(g, loot); g.fx.after(1.9, () => { if (g.level === l) g.ui.toast(r.name, 'big', r.intro); });
}

// ── Somewhere else ─────────────────────────────────────────────────────────
/** Swaps the letters on the drawing for people, plants and your own ship. */
export function dressLand(r: Ruin, l: Level) {
    const q = landById(r.id); if (!q) return; let n = 0; if (q.id === 'farlight') { const h = l.entities.find(e => e.type === 'hoard')!; l.entities.push(thing(h.x - 105, h.y - 105, 'tower', { wide: 1600 })); } for (const e of l.entities) { if (e.type !== 'thing') continue; if (e.look === 'R') { const p = q.people[n % q.people.length]; Object.assign(e, { look: 'local', use: 'local', id: q.id, n: n % q.people.length, name: p.name, color: p.color, role: p.role, seed: n * 3 + 1, mark: '●', markCol: p.color }); n++; } else if (e.look === 'P') { const p = plantById(pick(q.plants))!; Object.assign(e, { look: 'herb', use: 'herb', id: p.id, mark: '✿', markCol: p.color }); } else if (e.look === 'N') Object.assign(e, { look: 'moored', use: 'moored', stage: 3, wide: 420, mark: '⛵', markCol: '#ffd98a' }); }
}
/** Steps back for a moment, to let you see it. */
export function glimpse(g: Game, x: number, y: number, secs = 6) { g.mini = { kind: 'glimpse', t: secs, quiet: true, zoom: 0.55, look: { x, y }, update: (g2, dt) => { const m = g2.mini!; if ((m.t -= dt) <= 0) g2.mini = null; } }; }
export function landed(g: Game, l: Land) { if (l.id === 'farlight') glimpse(g, g.player.x - 260, g.player.y - 260, 7); profile.home.own[l.prizeId] = (profile.home.own[l.prizeId] || 0) + 1; g.townKey = ''; reseason(g); saveProfile(); const f = furnitureById(l.prizeId); g.fx.after(5, () => g.ui.toast(`${f.icon} ${f.name}`, '', 'For your house in Lanternrest')); if (l.id === 'farlight') g.fx.after(9, () => giveEgg(g, 'hare', 'It was asleep on the lens. It had been keeping her company')); const next = LANDS[LANDS.indexOf(l) + 1]; if (next) g.fx.after(3, () => g.log(`Somebody here has drawn you a way to ${next.name}.`)); g.checkAchievements(); }
teach({
    dock: { label: (_, e) => e.stage >= 3 ? 'Go aboard' : 'Look at the dock', run: atDock },
    moored: { label: () => 'Sail home', run: (g, e) => g.ui.openChoice(e, 'CAPTAIN MERROW', g.trial?.done ? '“Got it? Good. Home, then. The wind is behind us the whole way. I asked.”' : '“Already? I have only just put the kettle on. Lamps you have lit will have gone out by the time we come back.”', [{ label: '⛵ Home', run: () => leaveRift(g) }, { label: 'Not yet', run: () => 0 }]) },
    local: { label: (_, e) => `Talk to ${e.name}`, run: (g, e) => { const p = landById(e.id)!.people[e.n], i = e.talk || 0; e.talk = i + 1; g.ui.openChoice(e, p.name.toUpperCase(), g.trial?.done && e.id === 'farlight' ? '“...He stood up? He has bad knees, he never stands up. ...I will get my coat.”' : p.say[i % p.say.length], [{ label: 'Go on', run: () => { if (i + 1 < p.say.length) useLocal(g, e); } }]); } },
    ines: { label: () => 'Talk to Ines', run: (g, e) => g.ui.openChoice(e, 'INES', pick(INES), [{ label: 'Sit for a while', run: () => 0 }]) },
});
const useLocal = (g: Game, e: Entity) => { const p = landById(e.id)!.people[e.n], i = e.talk || 0; e.talk = i + 1; g.ui.openChoice(e, p.name.toUpperCase(), p.say[i % p.say.length], [{ label: 'Good to know', run: () => 0 }]); };
export const whoFollows = () => profile.giants.length ? giantById(profile.giants[profile.giants.length - 1]) : null;
