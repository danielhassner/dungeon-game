import { DAWN_NEEDS, ENDINGS, FIRST_LOST, HAND_NEEDS, LAST_BOSS, LAST_LINES } from '../data/endings';
import { COMPANION_TEMPLATES } from '../data/companions';
import { FINAL_DEPTH } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { TILE } from './iso';
import { Level } from './Level';
import { profile, saveProfile } from './profile';
import { champion, friends, say } from './rivals';
import { people } from './town';
import type { Trial } from './journey';

/** The last door. What is behind it depends on who you brought home. */
export interface Standing { folk: number; heroes: string[]; friends: number; hand: boolean; dawn: boolean; }
export function standing(g: Game | null): Standing {
    const folk = g ? people(g).filter(f => f.trade !== FIRST_LOST.trade).length : profile.folk.filter(f => f.trade !== FIRST_LOST.trade).length, heroes = g?.isSandbox ? COMPANION_TEMPLATES.map(t => t.role) : profile.heroes, pals = g ? friends(g).length : Object.values(profile.rivals).filter(r => r.friend).length;
    return { folk, heroes, friends: pals, hand: folk >= HAND_NEEDS, dawn: folk >= DAWN_NEEDS.folk && heroes.length >= DAWN_NEEDS.heroes && pals >= DAWN_NEEDS.friends };
}
/** Opens in the floor of the last guardian's hall once it has fallen. In the sandbox there is one on the first floor, for the curious. */
export function placeDoor(g: Game, l: Level, x?: number, y?: number) {
    if (g.daily || g.custom || l.entities.some(e => e.type === 'last-door') || !(g.isSandbox ? l.depth === 1 : l.depth === FINAL_DEPTH && g.won && !g.ended)) return false;
    const st = l.entities.find(e => e.type === 'stairs-down'), s = l.freeSpot(x ?? (st ? st.x - 170 : l.spawnX - 120), y ?? (st ? st.y - 170 : l.spawnY - 120)); l.entities.push({ x: s.x, y: s.y, type: 'last-door', dead: false }); return true;
}
export function askDoor(g: Game, e: Entity) {
    if (!g.isSafe()) { g.log('Not with monsters this close.'); audio.play('deny'); return; } const s = standing(g);
    g.ui.openChoice(e, 'THE LAST DOOR', `It is a small door, the kind you have to duck for. There is no lock, and no handle on the outside. Somebody is crying behind it, very quietly, as if they have been told not to. ${s.folk ? `Far above you, ${s.folk === 1 ? 'one person looks' : `${s.folk} people look`} up from supper.` : 'You are quite alone.'}`, [{ label: '🚪 Go in', run: () => openLast(g) }, { label: 'Not yet', run: () => 0 }]);
}
const LAMPS = 12;
export function openLast(g: Game) {
    g.save(); const arena = Level.arena(g.currentDepth, 'first', 12.4), { spawnX: x, spawnY: y } = arena; g.trial = { wave: 0, waves: 1, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 3.4, done: false, last: true, phase: 0, lamps: 0 };
    for (let i = 0; i < LAMPS; i++) { const a = i / LAMPS * 6.283 + 0.26; arena.entities.push({ x: x + Math.cos(a) * 11 * TILE, y: y + Math.sin(a) * 11 * TILE, type: 'lamp', n: i, dead: false }); }
    g.moveTo(arena, x, y + 4 * TILE); arena.fog.forEach(r => r.fill(2)); arena.vis.fill(1); g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); }); audio.play('portal'); g.ui.toast('The First Dark', 'big', 'Somebody has been waiting here for a very long time');
}
/** In the order they arrive, each at their own lamp. */
function arrive(g: Game, t: Trial, upTo: number) {
    const folk = people(g).filter(f => f.trade !== FIRST_LOST.trade), lamps = g.level.entities.filter(e => e.type === 'lamp').sort((a, b) => (a.n * 5) % LAMPS - (b.n * 5) % LAMPS), from = t.lamps!; t.lamps = Math.max(from, Math.min(LAMPS, folk.length, upTo));
    for (let i = from; i < t.lamps; i++) g.fx.after((i - from) * 0.42, () => {
        const l = lamps[i], f = folk[i], a = Math.atan2(g.level.spawnY - l.y, g.level.spawnX - l.x); if (!g.trial?.last) return; l.lit = g.time; audio.play('wish', 0.8); g.fx.burst('pillar', l.x, l.y, '#ffd98a', 1); g.fx.spray(l.x, l.y, '#ffe6b0', 22, 220);
        const e: Entity = { x: l.x + Math.cos(a) * 44, y: l.y + Math.sin(a) * 44, type: 'folk', name: f.name, role: f.role, trade: f.trade, color: f.color, seed: i, bearer: true, dead: false }; g.level.entities.push(e); if (i % 2 === 0) say(e, ['“We brought lamps.”', '“You did not think we would let you go alone?”', '“I know the way. You showed me.”', '“Supper can wait.”', '“Is it scared? It looks scared.”', '“I left the oven on. I do not care.”'][(i / 2) % 6]);
        g.roster.forEach(c => c.heal(c.maxHp * 0.07, g));
    });
}
export function updateLast(g: Game, t: Trial, dt: number) {
    for (const e of g.level.entities) if (e.type === 'folk' && e.sayTimer > 0) e.sayTimer -= dt;
    if (t.done) return; if (!t.wave) { if ((t.rest -= dt) > 0) return; t.wave = 1; const l = g.level; l.spawnSecretBoss(LAST_BOSS, 4.8); const b = l.entities[l.entities.length - 1]; b.y = l.spawnY - 3 * TILE; g.fx.burst('implode', b.x, b.y, '#8f98d8', 1, { r: 220 }); return; }
    const b = g.foes.find(e => e.boss === LAST_BOSS); if (!b || b.yielded) return; if (b.sayTimer > 0) b.sayTimer -= dt;
    const gone = 1 - b.hp! / b.maxHp!, step = Math.min(4, Math.floor(gone / 0.19)); if (step <= t.phase!) return; t.phase!++; const s = standing(g), n = t.phase!;
    b.abilityCd = Math.max(b.abilityCd, 2.6); b.rootTimer = 2; g.slowmo = 0.5; g.fx.burst('shockwave', b.x, b.y, '#c9cfff', 0.8, { r: 360 });
    if (!s.folk) { say(b, LAST_LINES.dark[Math.min(n - 1, 2)], 4); g.summon(b, 'Wraith', 2); audio.play('dark'); g.ui.toast('Nobody comes', '', 'It gets a little darker'); return; }
    arrive(g, t, Math.ceil(Math.min(LAMPS, s.folk) * n / 4)); say(b, LAST_LINES.lights[n - 1], 4); audio.play('boon'); if (n === 1) g.ui.toast('There are lights on the stairs', 'big', 'You are not alone down here'); else if (n === 4) g.ui.toast('Every lamp is lit', 'big', 'It has stopped looking at you. It is looking at them');
    const c = { x: g.level.spawnX, y: g.level.spawnY };
    if (n === 2) s.heroes.filter(r => !g.party.some(p => p.role === r)).slice(0, 3).forEach((role, i) => { const q = COMPANION_TEMPLATES.find(o => o.role === role)!, at = g.level.freeSpot(c.x - 180 + i * 180, c.y + 420), f = profile.folk.find(o => o.role === role), e = champion(g, at.x, at.y, { role, name: f?.name || role, color: q.color, style: ['Forest Warden', 'Runic Initiate'].includes(role) ? 'ranged' : 'melee' }, { ally: true, rises: true }); g.fx.burst('pillar', at.x, at.y, q.color, 1); say(e, ['“Sworn is sworn.”', '“Did you start without me?”', '“Where you stand, I stand.”'][i]); });
    if (n === 3) friends(g).forEach((r, i) => { const at = g.level.freeSpot(c.x - 210 + i * 140, c.y + 480), e = champion(g, at.x, at.y, { rival: r }, { ally: true, rises: true }); g.fx.burst('pillar', at.x, at.y, r.color, 1); g.fx.after(0.4 + i * 2.2, () => say(e, r.ally[i % r.ally.length], 2.4)); });
}
/** The lamps burn its shadow away, so every one of them makes it a little easier to reach. */
export const lampBonus = (t: Trial | null) => t?.last ? 0.72 + (t.lamps || 0) * 0.055 : 1;

/** It has had enough. Nobody has to die down here today. */
export function yieldLast(g: Game, e: Entity) {
    const t = g.trial!; t.done = true; e.yielded = true; e.dead = true; g.level.bossAlive = false; g.projectiles = []; g.fields = []; g.fx.telegraphs = []; g.slowmo = 1.4; audio.intensity = 0; audio.setTheme(null, 3); audio.play('star');
    g.level.entities.forEach(o => { if (o.type === 'enemy' && o !== e) { o.dead = true; g.fx.spray(o.x, o.y, '#8f98d8', 20, 200); } }); g.fx.burst('ult', e.x, e.y, '#c9cfff', 2); g.fx.spray(e.x, e.y, '#8f98d8', 80, 460);
    const child: Entity = { x: e.x, y: e.y, type: 'folk', name: '', child: true, color: FIRST_LOST.color, trade: '', seed: 0, dead: false }; g.level.entities.push(child); g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); });
    g.fx.after(3.2, () => g.ui.openVerdict(standing(g), id => finish(g, id)));
}
function finish(g: Game, id: string) {
    const end = ENDINGS[id], first = !profile.endings.includes(id); g.ended = true; const names = people(g).map(f => f.name);
    if (!g.isSandbox) { if (first) profile.endings.push(id); g.gainEmbers(first ? end.embers : Math.ceil(end.embers / 3)); if ((id === 'light' || id === 'dawn') && !profile.folk.some(f => f.trade === FIRST_LOST.trade)) profile.folk.push({ ...FIRST_LOST }); saveProfile(); }
    g.townKey = ''; audio.setTheme(end.song, 2.5); g.checkAchievements();
    g.ui.openEpilogue(id, names, friends(g).map(r => r.id), () => { const t = g.trial; if (!t) return; t.home.entities.forEach(o => { if (o.type === 'last-door') o.dead = true; }); g.trial = null; g.moveTo(t.home, t.x, t.y); g.save(); });
}
