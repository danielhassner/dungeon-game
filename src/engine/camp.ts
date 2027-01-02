import { CAMP_SAYS, pieceById, PIECES, PLOTS, RIDE_SAYS, type Piece } from '../data/camps';
import { larderItem } from '../data/cooking';
import { PARTS } from '../data/crafting';
import { giantById, GIANTS, type Giant } from '../data/giants';
import { LANDS } from '../data/ship';
import { audio } from './Audio';
import { land_, ship } from './airship';
import type { Entity } from './entity';
import type { Game } from './Game';
import { along, buildBack, girth, whereOn } from './giant';
import { pick } from './iso';
import { leaveRift } from './journey';
import { pickGarden } from './kitchen';
import type { Level } from './Level';
import { pathsTo } from '../data/paths';
import { profile, saveProfile } from './profile';
import { ready } from './town';
import { teach, thing, type Mini } from './things';

/** Living on a giant, and going places on it. It was nailed down for a thousand years, and it would like to stretch. */
export type Camp = Record<string, string>;
export const tamed = (g: Game) => g.isSandbox ? GIANTS.map(k => k.id as string) : profile.giants;
const lent: Record<string, Camp> = { turtle: { 0: 'tent', 1: 'patch', 2: 'fire', 3: 'band', 5: 'lanterns', 6: 'kites' }, bear: { 3: 'fire' }, whale: {} };
export const campOf = (g: Game, id: string): Camp => g.isSandbox ? lent[id] ||= {} : profile.camps[id] ||= {};
export const has = (g: Game, id: string, piece: string) => Object.values(campOf(g, id)).includes(piece);
export const placeHorn = (l: Level, s: { x: number; y: number }) => { l.entities.push(thing(s.x, s.y, 'horn', { use: 'horn', name: 'The long horn', mark: '⛰', markCol: '#ffe2a8', tall: 70 })); };

export function buildCamp(k: Giant, depth: number, camp: Camp): Level {
    const l = buildBack(k, depth); l.entities = l.entities.filter(e => e.look === 'grip'); l.cosy = true; PLOTS.forEach(([u, v], n) => { const p = along(u, v); l.entities.push(thing(p.x, p.y, 'plot', { use: 'plot', n, id: k.id, piece: camp[n] || '', wide: 130, mark: camp[n] ? '▲' : '○', markCol: k.color, tall: 76 })); });
    const r = along(19.5, 0); l.entities.push(thing(r.x, r.y, 'reins', { use: 'reins', id: k.id, mark: '✦', markCol: '#ffe27a', tall: 60 })); const d = along(-22.5, 1); l.entities.push(thing(d.x, d.y, 'ladder', { use: 'ladder', id: k.id, mark: '▼', markCol: '#fff' })); return l;
}
/** Everything you can do on its back that is not a ride. */
const resting = (k: Giant): Mini => ({ kind: 'camp', giant: k.id, song: 'saddle', halt: 'Climb down', zoom: 0.7, wind: 12, calm: 1, free: 0, sway: { x: 0, y: 0 }, update: (g, dt) => { const m = g.mini!; m.sway = { x: Math.sin(g.time * 0.5) * 5, y: Math.sin(g.time * 0.8) * 5 }; if (m.hum > 0) m.hum -= dt; }, stop: climbDown, lose: climbDown, line: () => `${'🤍'} ${k.name}<small>${k.title}</small>` });
export function callGiant(g: Game, k: Giant) {
    if (!g.town || g.trial || g.mini) return; g.save(); const l = buildCamp(k, g.currentDepth, campOf(g, k.id)); g.carry = null; g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, name: k.name }; g.moveTo(l, l.spawnX, l.spawnY); g.mini = resting(k); g.updateMood(); audio.play('portal'); g.ui.toast(k.name, 'big', Object.keys(campOf(g, k.id)).length ? 'It held very still while you climbed up' : 'There is room here for a small camp. It has been hoping you would ask');
}
function climbDown(g: Game) { if (!g.mini) return; g.mini = null; leaveRift(g); g.ui.toast('Lanternrest', '', 'It waves with something the size of a street'); }
function blowHorn(g: Game, e: Entity) {
    g.ui.openChoice(e, 'THE LONG HORN', 'It is longer than you are. Somebody has carved very large footprints all the way round it. When you blow it nothing happens, and then, a long way off, something changes direction.', [...tamed(g).map(giantById).map(k => ({ label: `${{ turtle: '🐢', bear: '🐻‍❄️', whale: '🐋' }[k.id]} ${k.name}`, run: () => { audio.play('roar', 0.5); callGiant(g, k); } })), { label: 'Put it down gently', run: () => 0 }]);
}
function atPlot(g: Game, e: Entity) {
    const k = giantById(e.id), camp = campOf(g, k.id), p = pieceById(camp[e.n]); if (!p) { shop(g, e, k); return; }
    const uses: { label: string; run: () => void }[] = []; if (p.id === 'tent') uses.push({ label: '😴 Sleep for a bit', run: () => { g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); c.ward = true; }); g.fx.burst('heal_burst', e.x, e.y, '#ffd98a', 1); audio.play('heal'); g.ui.toast('Rested', '', 'It breathed very quietly the whole time'); } });
    if (p.id === 'fire' || p.id === 'band') uses.push({ label: p.id === 'fire' ? '🔥 Sit down' : '🎻 Play something', run: () => { e.glad = g.time; g.mini!.hum = 4; audio.play(p.id === 'fire' ? 'fire' : 'star', 0.4); g.ui.toast(k.name, '', pick(CAMP_SAYS[k.id])); } });
    if (p.id === 'patch') { const key = `patch:${k.id}`, ok = g.isSandbox || ready(g, key); uses.push({ label: ok ? '🌻 Pick what has grown' : '🌻 Nothing yet. After the next guardian', run: () => { if (!ok) { audio.play('deny'); return; } g.townUsed[key] = g.run.bosses; const got = pickGarden(g); audio.play('pickup'); g.ui.toast('For your larder', '', got.map(i => larderItem(i).icon).join(' ')); } }); }
    g.ui.openChoice(e, p.name.toUpperCase(), `${p.desc}\n${p.perk}.`, [...uses, { label: '🔨 Put something else here', run: () => shop(g, e, k) }, { label: 'Lovely', run: () => 0 }]);
}
export const affords = (g: Game, p: Piece) => g.isSandbox || profile.embers >= p.cost && (!p.part || (g.parts[p.part[0]] || 0) >= p.part[1]);
function shop(g: Game, e: Entity, k: Giant) {
    const camp = campOf(g, k.id); g.ui.openChoice(e, 'A GOOD FLAT BIT', `What would you like here? You have ${g.isSandbox ? 'all the' : profile.embers} embers.`, [...PIECES.filter(p => !Object.values(camp).includes(p.id)).map(p => ({ label: `${p.icon} ${p.name} · ${p.cost} embers${p.part ? ` and ${p.part[1]} ${PARTS[p.part[0]].icon} ${PARTS[p.part[0]].name}` : ''} · ${p.perk}`, run: () => {
        if (!affords(g, p)) { audio.play('deny'); g.ui.toast('Not enough yet', '', p.part ? `You have ${g.parts[p.part[0]] || 0} ${PARTS[p.part[0]].name}` : ''); return; } if (!g.isSandbox) { profile.embers -= p.cost; if (p.part) g.parts[p.part[0]] -= p.part[1]; } camp[e.n] = p.id; e.piece = p.id; e.born = g.time; e.mark = '▲'; if (!g.isSandbox) saveProfile(); audio.play('equip'); audio.play('boon', 0.6); g.fx.spray(e.x, e.y, '#ffe2a8', 30, 260); g.ui.toast(p.name, 'big', p.perk); g.checkAchievements();
    } })), { label: 'Leave it as it is', run: () => 0 }]);
}

// ── Going somewhere ────────────────────────────────────────────────────────
export interface Ride extends Mini { giant: string; t: number; len: number; stars: number; next: number; lean: { v: number; t: number; max: number; hit?: boolean } | null; leanIn: number; board: number; hull: number; to: () => void; where: string; drift: number; toss: number; over: number; }
function atReins(g: Game, e: Entity) {
    const k = giantById(e.id), sh = ship(g), d = g.currentDepth + 1, home = g.town?.home, go = (where: string, to: () => void) => ({ run: () => beginRide(g, k, where, to) });
    g.ui.openChoice(e, 'BEHIND ITS EARS', `You sit down behind its ears, or where ears would be. It waits to be told. ${pick(RIDE_SAYS)}`, [{ label: '🌠 Once around the stars', ...go('Once around the stars', () => backToCamp(g, k)) }, ...(home && !home.bossAlive ? [{ label: `🕳️ Down to floor ${d}`, ...go(`Floor ${d}`, () => down(g, d)) }] : []), ...LANDS.filter(l => sh.lands.includes(l.id)).map(l => ({ label: `${l.icon} ${l.name}`, ...go(l.name, () => { const n = (g.mini as Ride).stars; land_(g, l, n); }) })), { label: 'Scratch it, and get up', run: () => { audio.play('heal', 0.4); g.ui.toast(k.name, '', pick(CAMP_SAYS[k.id])); } }]);
}
function down(g: Game, d: number) { const k = giantById((g.mini as Ride).giant); backToCamp(g, k); if (g.levels.has(d)) { g.mini = null; g.trial = null; g.enterLevel(d, true); arrive(g); return; } g.ui.openPaths(d, pathsTo(g.seed, d), p => { g.mini = null; g.trial = null; g.enterLevel(d, true, p); arrive(g); }); }
const arrive = (g: Game) => { g.roster.forEach(c => { c.heal(c.maxHp); c.ward = true; }); g.fx.burst('ring', g.player.x, g.player.y, '#ffe9b0', 0.9, { r: 220 }); g.log('It lowered its head, and you walked down its nose.'); };
function backToCamp(g: Game, k: Giant) { const m = g.mini as Ride; pay(g, m.stars); g.mini = resting(k); g.updateMood(); g.level.entities.filter(e => e.use).forEach(e => { e.off = false; }); }
export const ridePay = (n: number, depth: number) => ({ gold: Math.round(n * (6 + depth * 1.6)), embers: Math.min(7, Math.floor(n / 6)) });
function pay(g: Game, n: number) { if (!n) return; const r = ridePay(n, g.currentDepth); g.ui.toast(`${n} ${n === 1 ? 'star' : 'stars'}`, 'big', `They are still warm. ${r.gold} gold${r.embers ? ` and ${r.embers} embers` : ''}`); if (g.isSandbox) return; g.gold += r.gold; if (r.embers) g.gainEmbers(r.embers); saveProfile(); }
export function beginRide(g: Game, k: Giant, where: string, to: () => void) {
    const fast = has(g, k.id, 'kites'); g.level.entities.filter(e => e.use).forEach(e => { e.off = true; }); const m: Ride = { kind: 'ride', giant: k.id, song: 'saddle', quiet: true, halt: 'Turn back', zoom: 0.6, wind: 90, calm: 1, free: 0, t: 0, len: fast ? 52 : 64, stars: 0, next: 1.5, lean: null, leanIn: 9, board: 16, hull: 3, where, to, drift: 0, toss: 3, over: 0, sway: { x: 0, y: 0 }, update: ride, stop: q => { q.ui.toast('It turns round', '', 'Without being asked twice'); bail(q, k); }, lose: q => { q.roster.forEach(c => { c.downed = false; c.hp = c.maxHp * 0.5; }); q.ui.toast('It takes you home', 'big', 'Very slowly, so as not to wake you'); bail(q, k); }, line: q => { const r = q.mini as Ride; return r.lean && !r.lean.hit ? `⚠️ LEAN ${r.lean.v < 0 ? 'TO THE NEAR SIDE' : 'TO THE FAR SIDE'}<small>Stand where the arrows are</small>` : `⛰️ <span class="way"><i style="width:${(100 * Math.min(1, r.t / r.len)).toFixed(0)}%"></i></span> ${'🤍'.repeat(r.hull)}<small>${r.stars} ${r.stars === 1 ? 'star' : 'stars'} · ${where}</small>`; } };
    g.mini = m; g.updateMood(); g.count('rides'); audio.play('roar', 0.5); audio.play('dash'); g.fx.kick(8); g.ui.toast(where, 'big', 'Catch the stars that land. When it has to dodge, run where the arrows point');
}
function bail(g: Game, k: Giant) { const m = g.mini as Ride; g.level.entities = g.level.entities.filter(e => e.type !== 'enemy' && e.look !== 'fallstar'); m.stars = Math.floor(m.stars / 2); backToCamp(g, k); }
function ride(g: Game, dt: number) {
    const m = g.mini as Ride, k = giantById(m.giant), l = g.level, p = g.player; if (m.over) { if ((m.over -= dt) <= 0) m.to(); return; } m.t += dt; m.drift += ((m.lean ? (m.lean.v < 0 ? 1 : -1) * 130 : 0) - m.drift) * dt * 1.4; m.sway = { x: Math.sin(g.time * 0.9) * 8, y: Math.sin(g.time * 1.3) * 8 + m.drift };
    if (has(g, k.id, 'fire')) g.roster.forEach(c => { if (!c.downed) c.heal(c.maxHp * 0.012 * dt); });
    // Stars come down wherever they like.
    if ((m.next -= dt) <= 0 && m.t < m.len - 2) { m.next = has(g, k.id, 'kites') ? 0.72 : 0.95; const u = -14 + Math.random() * 32, v = (Math.random() * 2 - 1) * (girth(u) - 1.2), q = along(u, v); l.entities.push(thing(q.x, q.y, 'fallstar', { z: 760, big: Math.random() < 0.12, seed: Math.random() * 9 })); }
    for (const e of l.entities) { if (e.look !== 'fallstar' || e.dead) continue; if (e.z > 0) { e.z -= dt * 560; if (e.z <= 0) { e.z = 0; e.life = 7; audio.play('coin', 0.2); g.fx.spray(e.x, e.y, '#fff1b0', 9, 170); } continue; } const w = whereOn(e.x, e.y); e.life -= dt; const back = along(w.u - dt * 0.5, w.v); e.x = back.x; e.y = back.y; const d = Math.hypot(p.x - e.x, p.y - e.y); if (has(g, k.id, 'lanterns') && d < 260) { e.x += (p.x - e.x) / d * 210 * dt; e.y += (p.y - e.y) / d * 210 * dt; } if (d < 54 || g.second && Math.hypot(g.second.x - e.x, g.second.y - e.y) < 54) { e.dead = true; const n = e.big ? 3 : 1; m.stars += n; audio.play(e.big ? 'star' : 'coin', 0.7); g.fx.text(e.x, e.y, `+${n}`, '#ffe9a8', e.big ? 28 : 19, 80); g.fx.spray(e.x, e.y, '#ffe9a8', e.big ? 24 : 10, 210); } else if (e.life <= 0) e.dead = true; }
    // Something in the way, on one side. Everybody lean.
    if (!m.lean && (m.leanIn -= dt) <= 0 && m.t < m.len - 7) { const max = has(g, k.id, 'lookout') ? 5 : 3.6; m.lean = { v: Math.random() < 0.5 ? -1 : 1, t: max, max }; audio.play('dark', 0.7); g.fx.text(p.x, p.y, 'Lean!', '#ffd98a', 28, 120); }
    if (m.lean) { const q = m.lean, was = q.t; q.t -= dt; if (was > 0 && q.t <= 0) { const w = whereOn(p.x, p.y), ok = w.v * q.v < -0.5; q.hit = true; if (ok) { m.stars += 2; g.fx.text(p.x, p.y, pick(['Missed it! +2', 'By a whisker! +2', 'Wheeeee! +2']), '#9affb0', 24, 110); audio.play('parry'); } else { m.hull--; g.fx.kick(24); audio.play('boom'); audio.play('hurt'); g.roster.forEach(c => { if (!c.downed) g.damageFriend(c, null, c.maxHp * 0.14, { kx: -q.v, ky: -q.v, knock: 130 }); }); g.fx.text(p.x, p.y, 'Ow', '#ff9a8a', 30, 120); if (g.mini !== m) return; if (m.hull <= 0) { g.ui.toast('It needs a lie down', 'big', 'It is not cross. It takes you back'); bail(g, k); return; } } } if (q.t < -1.4) { m.lean = null; m.leanIn = 8 + Math.random() * 5; } }
    // And people with no ticket.
    if ((m.board -= dt) <= 0 && m.t < m.len - 12) { m.board = 19; const n = 2 + Math.min(3, Math.floor(g.currentDepth / 4)), c = along(-4 + Math.random() * 10, 0); g.ui.toast('Somebody has climbed aboard', '', 'Without asking'); audio.play('roar', 0.4); for (let i = 0; i < n; i++) { const a = i / n * 6.283, s = l.freeSpot(c.x + Math.cos(a) * 150, c.y + Math.sin(a) * 150), e = l.makeEnemy(s.x, s.y, pick([...k.crew, 'Scrap Drone'])); Object.assign(e, { awake: true, hp: e.hp! * 0.55, maxHp: e.maxHp! * 0.55, summoned: i > 0 }); l.entities.push(e); g.fx.burst('implode', s.x, s.y, k.color, 0.5, { r: 70 }); if (has(g, k.id, 'band')) g.applyEffect(e, 'petrify', 0, 3.5); } if (has(g, k.id, 'band')) g.fx.text(c.x, c.y, '♪ ♫ ♪', '#ffe27a', 30, 120); }
    if (has(g, k.id, 'cushions') && g.foes.length && (m.toss -= dt) <= 0) { m.toss = 2.6; const t = pick(g.foes), from = l.entities.find(e => e.piece === 'cushions')!; from.glad = g.time; audio.play('dash', 0.5); g.fx.after(0.35, () => { if (t.dead) return; g.fx.spray(t.x, t.y, '#fff6ea', 18, 220, { glow: false }); g.damageEnemy(t, g.floorHit * 3, { by: from as never, color: '#ffd9e6', knock: 110 }); g.applyEffect(t, 'petrify', 0, 0.7); }); }
    if (m.t >= m.len && !m.lean) { m.over = 1.8; l.entities = l.entities.filter(e => e.type !== 'enemy' && e.look !== 'fallstar'); audio.play('boon'); audio.play('holy'); g.fx.burst('ring', p.x, p.y, '#ffe9b0', 1, { r: 240 }); g.ui.toast(m.where.startsWith('Once') ? 'And home again' : m.where, 'big', pick(CAMP_SAYS[k.id])); g.roster.forEach(c => { if (c.downed) g.revive(c); }); }

}
teach({ horn: { label: () => 'Blow the long horn', run: blowHorn }, plot: { label: (_, e) => e.off ? '' : e.piece ? pieceById(e.piece)!.name : 'Build something here', run: atPlot }, reins: { label: (_, e) => e.off ? '' : 'Ask it to take you somewhere', run: atReins }, ladder: { label: (_, e) => e.off ? '' : 'Climb down', run: climbDown } });
