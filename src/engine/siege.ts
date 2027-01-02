import { DAWN_LINES, helperOf, SIEGE_TEXT, siegeMedal, WAVES } from '../data/siege';
import { MEDALS, MEDAL_NAME } from '../data/isles';
import { furnitureById } from '../data/home';
import { rivalById } from '../data/rivals';
import { audio } from './Audio';
import { ship } from './airship';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { AIR, type Level } from './Level';
import { profile, saveProfile } from './profile';
import { champion } from './rivals';
import { tidyEvening } from './cases';
import { people, ready } from './town';
import { teach, thing, type Mini } from './things';

/** The Long Night. They come up over the edge and put out the lamps, one by one, and then the Hearth. Everybody you ever brought home is there to stop them. */
export const SIEGE_FOLK = 6; const MID = 26.5 * TILE, HEARTH = { x: 26.6 * TILE, y: 27.5 * TILE };
export interface Siege extends Mini { wave: number; rest: number; gates: { x: number; y: number; a: number }[]; lamps: Entity[]; decoy: Entity | null; hearth: number; full: number; has: Set<string>; away: Entity[]; flows: Map<Entity | 'hearth', Int16Array>; cds: Record<string, number>; doused: number; over: number; won: boolean; gull: number; boss: Entity | null; breath: number; began: number; }
const siege = (g: Game) => g.mini?.kind === 'siege' ? g.mini as Siege : null;
export const placeBell = (l: Level, tamed: boolean) => {
    const s = l.freeSpot(28.7 * TILE, 32.6 * TILE); l.entities.push(thing(s.x, s.y, 'nightbell', { use: 'nightbell', name: 'The night bell', tall: 96 }));
    if (tamed) { const q = l.freeSpot(MID + 1.9 * TILE, MID + 1.9 * TILE); l.entities.push(thing(q.x, q.y, 'lilhush', { use: 'lilhush', name: 'A very small quiet', tall: 52 })); }
};
/** What the bell says when it is not time yet. Empty means it is. */
export function bellWaits(g: Game) { const n = people(g).length; return n < SIEGE_FOLK ? `It takes ${SIEGE_FOLK} people to hold a town. There ${n === 1 ? 'is' : 'are'} ${n} so far` : !g.isSandbox && g.run.bosses < 1 && !profile.siege.runs ? 'Nobody will wake them until you have beaten one guardian' : !g.isSandbox && !ready(g, 'bell') ? 'Everybody is asleep. After the next guardian falls' : ''; }
function askBell(g: Game, e: Entity) {
    const no = bellWaits(g), b = profile.siege.best, helps = [...new Set(people(g).map(f => f.trade))].map(helperOf).filter(Boolean);
    g.ui.openChoice(e, 'THE NIGHT BELL', `${SIEGE_TEXT}${helps.length ? `\nAlready wearing a hat: ${helps.map(h => `${h!.icon} the ${h!.trade}`).join(', ')}.` : ''}${b ? `\nYour best night: ${MEDALS[b]}` : ''}`, no ? [{ label: no, run: () => audio.play('deny') }] : [{ label: '🔔 Ring it', run: () => beginNight(g) }, { label: 'Not tonight', run: () => 0 }]);
}
/** Where the rock stops, in one direction. */
function rim(l: Level, home: Int16Array, a: number) { let x = MID, y = MID; for (let r = 0; r < 20; r += 0.25) { const nx = MID + Math.cos(a) * r * TILE, ny = MID + Math.sin(a) * r * TILE, i = Math.floor(ny / TILE) * l.width + Math.floor(nx / TILE); if (l.tiles[Math.floor(ny / TILE)]?.[Math.floor(nx / TILE)] === AIR) break; if (home[i] >= 0) { x = nx; y = ny; } } return { x, y, a }; }
export function beginNight(g: Game) {
    const l = g.level, p = g.player; if (!g.town || g.mini) return; tidyEvening(g, true); p.mounted = null; g.carry = null; if (!g.isSandbox) { g.townUsed.bell = g.run.bosses; profile.siege.runs++; saveProfile(); }
    const has = new Set(people(g).map(f => f.trade)), lamps = l.entities.filter(e => e.type === 'lantern'), home = l.flood(26, 30, undefined, false, true), full = 320 + people(g).length * 8, flows = new Map<Entity | 'hearth', Int16Array>(), near = l.freeSpot(HEARTH.x, HEARTH.y + 20);
    lamps.forEach(o => { o.full = has.has('glassblower') ? 165 : 100; o.glow = o.full; o.out = false; flows.set(o, l.flood(Math.floor(o.x / TILE), Math.floor(o.y / TILE), undefined, false, true)); }); flows.set('hearth', l.flood(Math.floor(near.x / TILE), Math.floor(near.y / TILE), undefined, false, true));
    let decoy: Entity | null = null; if (has.has('puppeteer')) { const s = l.freeSpot(MID + 6.4 * TILE, MID + 5 * TILE); decoy = { x: s.x, y: s.y, type: 'lantern', seed: 1, glow: 190, full: 190, decoy: true, dead: false }; l.entities.push(decoy); flows.set(decoy, l.flood(Math.floor(s.x / TILE), Math.floor(s.y / TILE), undefined, false, true)); }
    // Anybody who can hold a sword does. The rest stand round the fire.
    const away = l.entities.filter(e => e.type === 'folk' && (e.rival || e.role) || e.type === 'npc' || e.toy); let n = 0; l.entities = l.entities.filter(e => !away.includes(e));
    for (const e of away) if (e.type === 'folk' && n < 5) { n++; champion(g, e.x, e.y, { rival: e.rival ? rivalById(e.rival) || undefined : undefined, role: e.role, name: e.name, color: e.color, style: n % 2 ? 'melee' : 'ranged' }, { ally: true, met: true, rises: true, guard: true }); }
    const m: Siege = { kind: 'siege', song: 'hush', quiet: true, t: 0, wave: -1, rest: 7, gates: [], lamps, decoy, hearth: full, full, has, away, flows, cds: {}, doused: 0, over: 0, won: false, gull: 5, boss: null, breath: 6, began: g.time, update: updateSiege, stop: q => endNight(q, false, true), lose: q => { q.roster.forEach(c => { c.downed = false; c.hp = c.maxHp * 0.6; }); endNight(q, false); }, line: q => siegeLine(q.mini as Siege) };
    g.mini = m; m.home = home; l.night = 1; aim(g, m); audio.play('holy'); g.fx.kick(8); g.updateMood();
    g.ui.toast('The Long Night', 'big', 'Keep the lamps lit. Stand by a dark one to light it again'); let k = 0; for (const e of l.entities) if (e.type === 'folk' && helperOf(e.trade) && k < 4) { const h = helperOf(e.trade)!; g.fx.after(1 + k++ * 1.2, () => { e.say = `“${h.does[0].toUpperCase()}${h.does.slice(1)}!”`; e.sayTimer = 3.6; }); }
}
const aim = (g: Game, m: Siege) => { const w = WAVES[m.wave + 1]; if (!w) return; const a = Math.random() * 6.28; m.gates = Array.from({ length: w.sides }, (_, i) => rim(g.level, m.home as Int16Array, a + i / w.sides * 6.283 + (Math.random() - 0.5) * 0.5)); };
const lit = (m: Siege) => m.lamps.filter(o => !o.out);
export const siegeLine = (m: Siege) => m.over ? m.won ? '🌅 It is morning' : '🌑 It is very quiet' : `🔔 ${m.wave < 0 ? 'They are coming' : `Wave ${m.wave + 1} of ${WAVES.length}`}${m.rest > 0 ? ` · ${Math.ceil(m.rest)} s` : ''}<small>${m.lamps.map(o => o.out ? '⚫' : '🏮').join('')}</small><small>🔥 ${Math.ceil(m.hearth / m.full * 100)}%</small>`;
function spawn(g: Game, m: Siege, what: string, at: { x: number; y: number }) {
    const s = g.level.freeSpot(at.x + (Math.random() - 0.5) * 130, at.y + (Math.random() - 0.5) * 130), e = g.level.makeEnemy(s.x, s.y, what); Object.assign(e, { awake: true, shade: true, rising: 0.7 }); e.hp = e.maxHp = Math.round(e.hp! * (0.9 + Math.min(0.5, people(g).length * 0.022)) * (1 + Math.min(0.45, (g.roster.length - 1) * 0.16)));
    g.level.entities.push(e); g.fx.burst('implode', s.x, s.y, '#8f7ad8', 0.5, { r: 60 }); return e;
}
function nextWave(g: Game, m: Siege) {
    const w = WAVES[++m.wave], all = [...Array(w.small).fill('Hushling'), ...Array(w.moth).fill('Snuffer'), ...Array(w.tall).fill('Tall Quiet')] as string[]; g.ui.toast(`Wave ${m.wave + 1}`, 'boss', w.say); audio.play('roar'); g.fx.kick(6);
    all.forEach((k, i) => g.fx.after(i * 0.26, () => { if (g.mini === m && !m.over) spawn(g, m, k, m.gates[i % m.gates.length]); })); m.due = g.time + all.length * 0.26 + 0.4;
    if (w.all) g.fx.after(2.4, () => { if (g.mini !== m || m.over) return; m.boss = spawn(g, m, 'The Hush', m.gates[0]); m.boss.named = undefined; g.fx.kick(14); audio.play('roar', 1); g.ui.toast('The Hush', 'boss', 'It has come to see what all the light is about'); });
    if (m.has.has('letter-writer')) g.roster.forEach(c => { if (!c.downed) c.heal(c.maxHp * 0.3); }); if (m.has.has('hat-maker')) g.roster.forEach(c => { c.ward = true; }); if (m.has.has('piano tuner')) g.roster.forEach(c => { c.hasteTimer = Math.max(c.hasteTimer, 9); });
}
/** Where a shade is going, when nobody is in its way. True if it has been moved. */
export function stalk(g: Game, e: Entity, dt: number): boolean {
    const m = siege(g); if (!m || !e.shade) return false; if (e.rising > 0) { e.rising -= dt; return true; } if (m.over) return true; const big = e.enemyType === 'The Hush', tall = big || e.enemyType === 'Tall Quiet', moth = e.enemyType === 'Snuffer';
    const foe = g.friends.find(f => Math.hypot(f.x - e.x, f.y - e.y) < (big ? 150 : tall ? 110 : moth ? 60 : e.cross > g.time ? 300 : 105)); if (e.hurtAt && g.time - e.hurtAt < 0.2) e.cross = g.time + 1.6; const decoy = m.decoy; if (foe && !(big && g.time % 5 > 2)) return false;
    const on = lit(m); if (e.prey?.out || e.prey === undefined || decoy && e.prey === decoy && decoy.out) { const c = [...on, ...(decoy && !decoy.out ? [decoy] : [])]; e.prey = big || tall && Math.random() < 0.5 || !c.length ? null : c.reduce((a, b) => Math.hypot(a.x - e.x, a.y - e.y) * (a.decoy ? 0.5 : 1) < Math.hypot(b.x - e.x, b.y - e.y) * (b.decoy ? 0.5 : 1) ? a : b); }
    const goal: { x: number; y: number } = e.prey || HEARTH, d = Math.hypot(goal.x - e.x, goal.y - e.y), reach = e.prey ? 44 : big ? 130 : 92;
    if (d > reach) {
        const f = m.flows.get(e.prey || 'hearth')!, a = moth || d < 150 ? Math.atan2(goal.y - e.y, goal.x - e.x) : g.level.downhill(f, e.x, e.y) ?? Math.atan2(goal.y - e.y, goal.x - e.x); const s = (big ? 46 : tall ? 82 : moth ? 190 : 140) * (m.has.has('clock-mender') ? 0.8 : 1) * (e.slowTimer > 0 ? 0.45 : 1) * (e.rootTimer > 0 ? 0 : 1);
        if (moth) { e.x += Math.cos(a) * s * dt; e.y += Math.sin(a) * s * dt; } else g.level.move(e, Math.cos(a) * s * dt, Math.sin(a) * s * dt, 15); e.moving = true; e.walk = (e.walk || 0) + dt * (tall ? 4 : 9); e.face = Math.cos(a) - Math.sin(a) >= 0 ? 1 : -1; e.sip = 0; return true;
    }
    e.sip = Math.min(1, (e.sip || 0) + dt * 2); const bite = (e.prey ? big ? 34 : tall ? 24 : moth ? 26 : 15 : big ? 12 : tall ? 9 : moth ? 8 : 6) * dt;
    if (e.prey) { const o = e.prey as Entity; o.glow -= bite; o.sipped = g.time; if (o.glow <= 0 && !o.out) { o.out = true; if (!o.decoy) m.doused++; g.fx.burst('implode', o.x, o.y, '#8f7ad8', 0.7, { r: 150 }); g.fx.text(o.x, o.y, 'Shhh', '#b8a8ff', 24, 110); audio.play('dark', 0.8); } }
    else { m.hearth -= bite; m.nip = g.time; if (m.hearth <= 0) endNight(g, false); }
    return true;
}
function light(g: Game, m: Siege, o: Entity) { o.out = false; o.glow = o.full * 0.75; o.stoke = 0; g.fx.burst('ring', o.x, o.y, '#ffd98a', 0.6, { r: 170 }); g.fx.spray(o.x, o.y, '#ffe6b0', 22, 240); audio.play('boon', 0.7); for (const e of g.foes) if (e.shade && Math.hypot(e.x - o.x, e.y - o.y) < 170) { g.applyEffect(e, 'petrify', 0, e.enemyType === 'The Hush' ? 0.4 : 1.2); } g.count('relit'); void m; }
function updateSiege(g: Game, dt: number) {
    const m = g.mini as Siege, l = g.level, p = g.player; m.t += dt; if (!g.town) { g.mini = null; return; }
    if (m.over) { l.night = Math.max(0, (l.night || 0) - dt * (m.won ? 0.35 : 0.12)); if ((m.over -= dt) <= 0) finish(g, m); return; }
    const foes = g.foes.filter(e => e.shade); m.left = foes.length;
    for (const o of m.lamps) { if (!o.out) { if (!(o.sipped > g.time - 2)) o.glow = Math.min(o.full, o.glow + dt * 3); continue; } const by = g.roster.some(c => !c.downed && Math.hypot(c.x - o.x, c.y - o.y) < 74); o.stoke = Math.max(0, (o.stoke || 0) + (by ? dt / 1.1 : -dt)); if (o.stoke >= 1) light(g, m, o); }
    if (m.rest > 0) { m.rest -= dt; if (m.rest <= 0) nextWave(g, m); }
    else if (g.time > m.due && !foes.length && !(WAVES[m.wave].all && !m.boss)) { if (m.wave >= WAVES.length - 1) { endNight(g, true); return; } m.rest = 8; m.hearth = Math.min(m.full, m.hearth + m.full * 0.1); aim(g, m); audio.play('boon'); g.ui.toast('They have gone back down', '', WAVES[m.wave + 1].all ? 'Something is still coming' : 'For now'); g.roster.forEach(c => { if (c.downed) g.revive(c); }); }
    help(g, m, foes, dt);
    // The big one breathes out, and a lamp goes with it.
    const b = m.boss; if (b && !b.dead && (m.breath -= dt) <= 0) { m.breath = 6.5; const on = lit(m), o = on.length && Math.random() < 0.6 ? pick(on) : p; g.fx.warn({ x: o.x, y: o.y, r: 150, life: 1.5, color: '#8f7ad8', fire: () => 0 }); const x = o.x, y = o.y; g.fx.after(1.5, () => { if (g.mini !== m || b.dead || m.over) return; g.fx.burst('implode', x, y, '#b8a8ff', 0.6, { r: 170 }); g.fx.kick(7); audio.play('dark'); for (const f of g.friends) if (Math.hypot(f.x - x, f.y - y) < 145) g.damageFriend(f as never, b, g.floorHit * 1.5, { kx: f.x - x, ky: f.y - y, knock: 60 }); for (const q of lit(m)) if (Math.hypot(q.x - x, q.y - y) < 120) { q.glow -= 90; q.sipped = g.time; if (q.glow <= 0) { q.out = true; m.doused++; } } if (g.foes.length < 14) for (let i = 0; i < 2; i++) spawn(g, m, 'Hushling', { x: b.x, y: b.y }); }); }
    void p;
}
/** Everyone does what they are good at. */
function help(g: Game, m: Siege, foes: Entity[], dt: number) {
    const hit = g.level.entities.filter(e => e.type === 'folk'), up = foes.filter(e => !(e.rising > 0)), unit = g.floorHit * 1.5;
    for (const e of hit) {
        const h = helperOf(e.trade), far = Math.hypot(e.x - HEARTH.x, e.y - HEARTH.y);
        if (e.trade === 'lamplighter') { const o = m.lamps.filter(q => q.out).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]; if (o) { if (Math.hypot(o.x - e.x, o.y - e.y) < 62) { e.wait = 1; if ((e.work = (e.work || 0) + dt) > 2.2) { e.work = 0; light(g, m, o); } } else { e.wait = 0; e.goal = { x: o.x + 20, y: o.y + 20 }; e.steps = 0; } continue; } }
        if (far > 3.4 * TILE && !e.goal) { const a = Math.random() * 6.28; e.goal = g.level.freeSpot(HEARTH.x + Math.cos(a) * 130, HEARTH.y + Math.sin(a) * 130); e.wait = 0; e.steps = 0; }
        if (!h || !h.every || !up.length) continue; const k = `${h.trade}`; if (m.cds[k] === undefined) m.cds[k] = h.every * (0.4 + Math.random() * 0.5); if ((m.cds[k] -= dt) > 0) continue; m.cds[k] = h.every; const t = pick(up), from = { x: e.x, y: e.y };
        if (h.cry.length && !(e.sayTimer > 0)) { e.say = pick(h.cry); e.sayTimer = 2.2; }
        const deal = (x: Entity, n: number, col: string) => g.damageEnemy(x, unit * n, { by: from as never, color: col, quiet: true, knock: 20 });
        switch (h.trade) {
            case 'baker': { const c = g.roster.filter(q => !q.downed).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (!c || c.hp > c.maxHp * 0.92) { m.cds[k] = 1; break; } c.heal(c.maxHp * 0.16, g); g.fx.text(c.x, c.y, '🥖', '#fff', 26, 100); g.fx.spray(c.x, c.y, '#ffe0a0', 12, 150); break; }
            case 'beekeeper': { const q = up.sort((a, b) => Math.hypot(a.x - MID, a.y - MID) - Math.hypot(b.x - MID, b.y - MID))[0]; for (let i = 0; i < 4; i++) g.fx.after(i * 0.12, () => { if (!q.dead) { deal(q, 0.35, '#ffd75a'); g.fx.spray(q.x, q.y, '#ffd75a', 5, 130); } }); break; }
            case 'bell-ringer': g.fx.burst('ring', MID, MID, '#fff1b0', 0.9, { r: 620 }); g.fx.kick(5); audio.play('holy'); for (const q of up) if (Math.hypot(q.x - MID, q.y - MID) < 620) { g.applyEffect(q, 'petrify', 0, q === m.boss ? 0.8 : 2); } break;
            case 'kite-maker': { const q = up.filter(o => o !== m.boss && o.enemyType !== 'Tall Quiet')[0]; if (!q) break; g.fx.burst('pillar', q.x, q.y, '#8fe4ff', 0.9); g.fx.text(q.x, q.y, '🪁 Wheee!', '#cfeaff', 24, 120); audio.play('dash'); q.hp = 0; g.damageEnemy(q, 1, { quiet: true }); break; }
            case 'gardener': for (const o of lit(m)) for (const q of up) if (Math.hypot(q.x - o.x, q.y - o.y) < 90) { deal(q, 0.8, '#ff8ab0'); g.applyEffect(q, 'root', 0, 1.4); g.fx.spray(q.x, q.y, '#6fc06a', 8, 120); } break;
            case 'cheesemonger': { const a = Math.atan2(t.y - e.y, t.x - e.x); g.level.entities.push(thing(e.x, e.y, 'cheese', { toy: true, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, born: g.time, hits: [], tick: true })); audio.play('door'); break; }
            case 'stargazer': { const s = { x: t.x, y: t.y }; g.fx.warn({ ...s, r: 120, life: 0.9, color: '#ffe27a', fire: () => 0 }); g.fx.after(0.9, () => { if (g.mini !== m) return; g.fx.burst('pillar', s.x, s.y, '#fff1b0', 0.8); g.fx.burst('ring', s.x, s.y, '#ffe27a', 0.5, { r: 130 }); g.fx.kick(6); audio.play('star'); for (const q of g.foes) if (q.shade && Math.hypot(q.x - s.x, q.y - s.y) < 130) deal(q, 3.4, '#ffe27a'); }); break; }
        }
    }
    for (const c of g.level.entities) if (c.look === 'cheese') { c.x += c.vx * dt; c.y += c.vy * dt; if (g.time - c.born > 2.4) c.dead = true; for (const q of up) if (!c.hits.includes(q) && Math.hypot(q.x - c.x, q.y - c.y) < 58) { c.hits.push(q); g.damageEnemy(q, unit * 2, { by: c as never, color: '#ffd75a', knock: 70 }); g.applyEffect(q, 'petrify', 0, 0.7); } }
    if ((g.isSandbox || ship(g).gull.friend) && up.length && (m.gull -= dt) <= 0) { m.gull = 6.5; const t = pick(up), s = { x: t.x, y: t.y }; if (Math.random() < 0.4) g.log(pick(['Captain Gull: “FIRE! Mind the bakery!”', 'Pim: “I HIT one! I hit ONE!”', 'Captain Gull: “NOBODY turns off MY supper!”'])); audio.play('boom', 0.5); g.fx.warn({ ...s, r: 110, life: 1, color: '#ff9a5a', fire: () => 0 }); g.fx.after(1, () => { if (g.mini !== m) return; g.fx.burst('fire_burst', s.x, s.y, '#ff9a5a', 0.6, { r: 120 }); g.fx.kick(6); audio.play('boom'); for (const q of g.foes) if (q.shade && Math.hypot(q.x - s.x, q.y - s.y) < 120) g.damageEnemy(q, unit * 2.6, { by: s as never, color: '#ff9a5a', knock: 60 }); }); }
}
function endNight(g: Game, won: boolean, early = false) {
    const m = siege(g); if (!m || m.over) return; m.won = won; m.early = early; m.over = early ? 0.01 : won ? 6.5 : 4; m.kept = lit(m).length; for (const e of g.foes) if (e.shade) { e.dead = true; g.fx.burst('implode', e.x, e.y, '#b8a8ff', 0.6, { r: 70 }); } g.fx.telegraphs = []; if (early) return;
    if (won) { audio.play('victory'); g.ui.toast('Morning', 'big', `${m.kept} of ${m.lamps.length} lamps never mind the dark`); m.lamps.forEach((o, i) => g.fx.after(0.4 + i * 0.22, () => { o.out = false; o.glow = o.full; g.fx.burst('level', o.x, o.y, pick(['#ffb3d9', '#ffe27a', '#8fe4ff', '#9aff9a']), 1.1); audio.play('star', 0.4); })); g.fx.burst('pillar', HEARTH.x, HEARTH.y, '#ffd98a', 2); g.level.entities.filter(e => e.type === 'folk').slice(0, 7).forEach((e, i) => g.fx.after(0.8 + i * 0.5, () => { e.say = DAWN_LINES[i % DAWN_LINES.length]; e.sayTimer = 4; })); }
    else { audio.play('dark'); g.ui.toast('It is very quiet', 'big', 'Everybody goes indoors and holds somebody’s hand. In the morning, the bell is still there'); }
}
function finish(g: Game, m: Siege) {
    const l = g.level; g.mini = null; l.night = 0; l.entities = l.entities.filter(e => e.type !== 'champion' && !e.toy && e !== m.decoy && !e.shade); l.entities.push(...m.away); m.lamps.forEach(o => { o.out = false; o.glow = o.full; }); g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); }); g.updateMood(); if (m.early) { g.ui.toast('You let them sleep', '', 'The bell will wait'); return; }
    const k = siegeMedal(m.won, m.kept), s = profile.siege; if (!m.won || g.isSandbox) { if (m.won) g.ui.toast(`${MEDALS[k]} ${MEDAL_NAME[k]}`, 'big', 'Sandbox nights do not count, but it was a good one'); else if (!g.isSandbox) g.save(); return; }
    const first = !s.wins, more = Math.max(0, k - s.best); s.wins++; s.best = Math.max(s.best, k); g.gainEmbers(4 + more * 6); const gifts = [first ? 'hushlamp' : '', k === 3 && more ? 'saucepan' : ''].filter(Boolean); gifts.forEach((id, i) => { profile.home.own[id] = (profile.home.own[id] || 0) + 1; const f = furnitureById(id); g.fx.after(3 + i * 3, () => g.ui.toast(`${f.icon} ${f.name}`, '', 'For your house')); });
    if (first) g.fx.after(1, () => { const q = l.freeSpot(MID + 1.9 * TILE, MID + 1.9 * TILE); l.entities.push(thing(q.x, q.y, 'lilhush', { use: 'lilhush', name: 'A very small quiet', tall: 52 })); g.fx.burst('ring', q.x, q.y, '#b8a8ff', 0.8, { r: 90 }); g.log('One of them has stayed behind. It is sitting by the fire. It is very small.'); g.townKey = ''; });
    g.ui.toast(`${MEDALS[k]} ${MEDAL_NAME[k]}`, 'big', k === 3 ? 'They will be telling this one for years' : `${k === 2 ? 'Gold' : 'Silver'} is ${k === 2 ? 7 : 4} lamps still lit at dawn`); saveProfile(); g.save();
}
const SMALL = ['It has a candle of its own now. It holds it very carefully, at arm’s length.', '“…warm,” it says. It is the only word it knows. It knows it very well.', 'It has been given a hat. Nobody will say by whom. It will not take it off.', 'It leans on your leg. It weighs about as much as a held breath.', 'It is teaching the children how to be quiet. The parents are delighted.'];
teach({ nightbell: { label: g => bellWaits(g) ? 'Look at the night bell' : 'Ring the night bell', run: askBell }, lilhush: { label: () => 'Sit with it a moment', run: (g, e) => { e.glad = g.time; audio.play('heal', 0.4); g.ui.toast('A very small quiet', '', pick(SMALL)); } } });
