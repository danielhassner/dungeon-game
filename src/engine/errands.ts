import { PARTS } from '../data/crafting';
import { ITEM_POOL } from '../data/items';
import { askText, gifts, TALES, taleDone, taleOf, type Ask } from '../data/requests';
import { TOWN_LINES } from '../data/town';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import type { Level } from './Level';
import { profile, saveProfile, type Folk } from './profile';
import { people } from './town';

/** What the people of Lanternrest ask for, and what happens when you come through. */
const MOST = 3;
export const askOf = (f: Folk): Ask | null => taleOf(f.trade)?.steps[f.story || 0] || null;
/** One storyteller for each trade. A second baker just bakes. */
const tellers = (g: Game) => { const seen = new Set<string>(); return people(g).filter(f => !seen.has(f.trade) && !!seen.add(f.trade)); };
export const active = (g: Game) => tellers(g).filter(f => f.on && askOf(f));
const guardians = (g: Game) => g.isSandbox ? 99 : profile.stats.bosses;
/** People with something on their mind. Never more than three at once, or it stops being a town and becomes a queue. */
export function waiting(g: Game) { const room = MOST - active(g).length; return room <= 0 ? [] : tellers(g).filter(f => !f.on && askOf(f) && (f.rest || 0) <= guardians(g)).slice(0, room); }
export function ready(g: Game, f: Folk) { const a = askOf(f); if (!a || !f.on) return false; return a.goal === 'parts' ? (g.parts[a.id!] || 0) >= a.target || g.isSandbox : a.goal === 'gold' ? g.gold >= a.target || g.isSandbox : (f.n || 0) >= a.target; }
export const line = (f: Folk) => { const a = askOf(f)!; return askText(a, f.n || 0, a.goal === 'parts' ? PARTS[a.id!].name : ''); };
/** The mark over somebody's head: ! has a request, ? is waiting for you, * is ready. */
export function mark(g: Game, e: Entity): '' | '!' | '…' | '?' { const f = people(g)[e.who]; if (!f) return ''; if (f.on) return ready(g, f) ? '?' : '…'; return waiting(g).includes(f) ? '!' : ''; }

export function talk(g: Game, e: Entity) {
    const f = people(g)[e.who], a = f && askOf(f), say = (s: string) => { e.say = s; e.sayTimer = 4.2; audio.play('ui'); };
    if (!f) return false; const title = `${f.name}, ${f.trade}`;
    if (f.on && a) {
        if (!ready(g, f)) { g.ui.openChoice(e, title, a.ask, [{ label: `📜 ${line(f)}`, run: () => 0 }, { label: 'I have not forgotten.', run: () => 0 }]); return true; }
        g.ui.openChoice(e, title, a.ask, [{ label: a.goal === 'parts' ? `${PARTS[a.id!].icon} Hand over ${a.target} × ${PARTS[a.id!].name}` : a.goal === 'gold' ? `🪙 Hand over ${a.target} gold` : a.goal === 'find' ? `🎁 Hand over the ${a.id}` : 'It is done.', run: () => finish(g, e, f, a) }, { label: 'Not yet.', run: () => 0 }]); return true;
    }
    if (a && waiting(g).includes(f)) { g.ui.openChoice(e, title, a.ask, [{ label: `📜 I will. (${askText(a, 0, a.goal === 'parts' ? PARTS[a.id!].name : '')})`, run: () => { f.on = true; f.n = 0; keep(g); audio.play('quest'); g.ui.toast(a.title, '', `For ${f.name}. You can read it again under Quest`); if (a.goal === 'depth' && g.currentDepth >= a.target) f.n = a.target; } }, { label: 'Another time.', run: () => 0 }]); return true; }
    if (taleDone(f) && Math.random() < 0.6) { say(taleOf(f.trade)!.after); return true; }
    if (f.trade === 'first one lost') { say(pick(['“There was another one. Another morning. You said there would be.”', '“I lit the lantern by myself today. Do you want to see? It is on. Look. It is ON.”', '“If somebody gets lost again, I know the way. I can go and get them.”', '“What is soup made of? ...All of it? At once?”'])); return true; }
    say(pick(TOWN_LINES)); return true;
}
function finish(g: Game, e: Entity, f: Folk, a: Ask) {
    const t = TALES[f.trade]; if (!g.isSandbox) { if (a.goal === 'parts') g.parts[a.id!] -= a.target; else if (a.goal === 'gold') g.gold -= a.target; }
    f.story = (f.story || 0) + 1; f.on = false; f.n = 0; f.rest = guardians(g) + 1; if (g.isSandbox) f.rest = 0; const last = f.story >= t.steps.length;
    g.gainEmbers(last ? 15 : 5); audio.play(last ? 'ult' : 'quest'); g.fx.burst('level', e.x, e.y, '#ffd98a', 1.2); g.fx.spray(e.x, e.y, '#ffe6b0', 30, 260);
    if (last) { g.count('tales'); if (t.gift === 'mount' && !g.isSandbox && !profile.mounts.includes('bee')) { profile.mounts.push('bee'); profile.mount = 'bee'; } if (t.gift === 'rivals') for (const k in profile.rivals) profile.rivals[k].regard++; }
    keep(g); const at = { x: e.x, y: e.y, type: 'folk' as const, dead: false };
    g.fx.after(0.15, () => g.ui.openChoice(at, last ? 'THE END OF A STORY' : a.title, a.done, [{ label: last ? `🏮 ${t.gives}` : 'I am glad.', run: () => { if (last) { g.ui.toast(t.sight, 'big', t.gives); g.townKey = ''; } } }]));
}
const keep = (g: Game) => { if (!g.isSandbox) { saveProfile(); g.save(); } };

/** Something happened that somebody may have asked for. */
export function news(g: Game, goal: Ask['goal'], id: string | undefined, n = 1) {
    if (g.custom) return;
    for (const f of active(g)) {
        const a = askOf(f)!; if (a.goal !== goal || (f.n || 0) >= a.target || (a.id && !a.id.split('|').includes(id || ''))) continue;
        f.n = goal === 'depth' ? (n >= a.target ? a.target : 0) : Math.min(a.target, (f.n || 0) + n); if (f.n >= a.target) { audio.play('quest'); g.ui.toast(`For ${f.name}: done`, '', `${a.title}. Tell them when you are back in Lanternrest`); g.log(`You have what ${f.name} asked for.`); if (!g.isSandbox) saveProfile(); }
    }
}
/** Somebody's lost thing washes up on a new floor now and then, never two at a time. */
export function placeKeepsake(g: Game, l: Level) {
    if (g.daily || g.custom || l.depth < 2) return; const f = active(g).filter(o => askOf(o)!.goal === 'find' && !o.n); if (!f.length || Math.random() > (g.isSandbox ? 1 : 0.6)) return;
    const who = pick(f), sx = Math.floor(l.spawnX / TILE), sy = Math.floor(l.spawnY / TILE), open = l.flood(sx, sy), rooms = l.rooms.filter(r => open[r.cy * l.width + r.cx] > 14); if (!rooms.length) return;
    const r = pick(rooms), s = l.freeSpot((r.cx + 0.5) * TILE + 60, (r.cy + 0.5) * TILE - 50); l.entities.push({ x: s.x, y: s.y, type: 'keepsake', name: askOf(who)!.id!, whose: who.name, dead: false }); l.hint = `Something of ${who.name}’s is on this floor.`;
}
export function takeKeepsake(g: Game, e: Entity) { e.dead = true; audio.play('boon'); g.fx.burst('level', e.x, e.y, '#ffe9a0', 1); g.log(`Found: ${e.name}. ${e.whose} will want this.`); news(g, 'find', e.name); }

// ── What finished stories give you ─────────────────────────────────────────
const given = (g: Game) => g.isSandbox || g.daily || g.custom ? new Set<string>() : gifts(profile);
export function startGifts(g: Game) {
    const has = given(g), p = g.hero; if (!has.size) return; if (has.has('potion')) p.addItem({ ...ITEM_POOL.health_potion }); if (has.has('mana')) p.addItem({ ...ITEM_POOL.mana_potion });
    if (has.has('gold')) g.gold += 150; if (has.has('reroll')) g.rerolls++; if (has.has('boon')) g.pendingBoons++; if (has.has('skill')) g.skillPoints++;
}
export function floorGifts(g: Game, fresh: boolean) {
    const has = given(g); if (!has.size || !fresh) return; const p = g.player;
    if (has.has('map')) { const s = g.level.entities.find(e => e.type === 'stairs-down'); if (s) { const x = Math.floor(s.x / TILE), y = Math.floor(s.y / TILE); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (g.level.tiles[y + b][x + a] !== 5) g.level.fog[y + b][x + a] ||= 1; } }
    if (has.has('ward')) p.ward = true; if (has.has('ult')) p.charge(25); if (has.has('haste')) p.hasteTimer = Math.max(p.hasteTimer, 8); if (has.has('mend')) g.roster.forEach(c => c.heal(c.maxHp / 3));
}
export const keenEyes = (g: Game) => given(g).has('light') ? 2 : 0;
