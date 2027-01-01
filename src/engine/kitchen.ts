import { ALWAYS, CAFE_STARS, cook, dishById, DISHES, GRUEL, ORDER_LINES, PLANTS, THANKS, type Recipe } from '../data/cooking';
import { FISH } from '../data/isles';
import { petById, petPerk } from '../data/pets';
import type { StatBag } from '../data/powers';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { leaveRift } from './journey';
import { AIR, BLOCKED, FLOOR, Level, WALL } from './Level';
import { pets } from './pets';
import { landById } from '../data/ship';
import { profile, saveProfile, type Kitchen } from './profile';
import { teach, thing, type Mini } from './things';
import { people } from './town';

/** Picking, cooking, eating, and an evening behind the counter. */
export const kitchen = (g: Game): Kitchen => g.isSandbox ? g.lentKitchen ||= { larder: Object.fromEntries([...PLANTS.map(p => p.id), 'fish:minnow', 'fish:carp', 'fish:koi'].map(k => [k, 30])), recipes: [], best: 0 } : profile.kitchen;
export const stored = (g: Game, id: string) => kitchen(g).larder[id] || 0;
export function stow(g: Game, id: string, n = 1) { const k = kitchen(g); k.larder[id] = (k.larder[id] || 0) + n; if (!g.isSandbox) saveProfile(); }
export function takeOut(g: Game, id: string) { const l = kitchen(g).larder; if (!l[id]) return false; if (--l[id] <= 0) delete l[id]; if (!g.isSandbox) saveProfile(); return true; }
export const known = (g: Game, id: string) => kitchen(g).recipes.includes(id);

/** What the last meal, and whoever is trotting along behind you, do for everybody. */
export function seasoning(g: Game): StatBag[] {
    const out: StatBag[] = [], m = g.meal && (g.meal === 'gruel' ? GRUEL : dishById(g.meal)); if (m) out.push(m.stats);
    if (!g.daily && !g.custom) { const n = pets(g), p = n.pets[n.along], k = p && petById(p.kind); if (k) out.push(petPerk(k, p.love)); if (!g.isSandbox) for (const id of profile.ship.lands) { const q = landById(id); if (q) out.push(q.stats); } } return out;
}
export function reseason(g: Game) { const s = seasoning(g); g.roster.forEach(c => { c.extras = s; c.recalc(); }); }
/** Cooks what is in the pot and serves it to everyone there. */
export function serve(g: Game, pot: string[]): { dish: Recipe; first: boolean } | null {
    if (pot.length !== 3) return null; const need: Record<string, number> = {}; pot.forEach(p => need[p] = (need[p] || 0) + 1); if (Object.entries(need).some(([k, n]) => stored(g, k) < n)) return null; pot.forEach(p => takeOut(g, p));
    const r = cook(pot), dish = r || GRUEL, k = kitchen(g), first = !!r && !k.recipes.includes(r.id); if (first) { k.recipes.push(r.id); g.gainEmbers(3); }
    g.meal = dish.id; g.count('meals'); reseason(g); g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp * (r ? 0.5 : 0.15)); }); if (!g.isSandbox) saveProfile();
    const p = g.player; g.fx.burst('level', p.x, p.y, dish.color, 1); g.fx.spray(p.x, p.y, dish.color, 26, 220); audio.play(first ? 'boon' : 'potion'); g.ui.toast(`${dish.icon} ${dish.name}`, first ? 'big' : '', first ? `A new recipe. ${dish.gives} until the next guardian falls` : `${dish.gives} until the next guardian falls`); return { dish, first };
}
/** A guardian has fallen, and lunch was a long time ago. */
export function digest(g: Game) { if (!g.meal) return; const d = g.meal === 'gruel' ? GRUEL : dishById(g.meal); g.meal = null; reseason(g); if (d) g.fx.after(4, () => g.log(`${d.icon} The ${d.name.replace(/^The /, '')} has worn off.`)); }

/** Scatters things worth picking over a new floor. Never on the daily dungeon, and never with the dice the floor was built from. */
export function sow(g: Game, l: Level) {
    const ok = PLANTS.filter(p => p.lands.length), n = 3 + Math.floor(Math.random() * 3); let left = n;
    for (let tries = 0; tries < 400 && left; tries++) {
        const x = 1 + Math.floor(Math.random() * (l.width - 2)), y = 1 + Math.floor(Math.random() * (l.height - 2)), i = y * l.width + x; if (l.tiles[y][x] !== FLOOR || l.hazard[i]) continue; const land = l.biomeMap[y][x], p = ok.find(q => q.lands.includes(land)); if (!p) continue;
        const at = { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }; if (l.entities.some(e => Math.hypot(e.x - at.x, e.y - at.y) < 90)) continue; l.entities.push(thing(at.x, at.y, 'herb', { use: 'herb', id: p.id, mark: '✿', markCol: p.color })); left--;
    }
    // Islands grow their own.
    for (const e of [...l.entities]) if (e.sky && (e.type === 'chest' || e.type === 'wild' || e.type === 'jetty') && Math.random() < 0.7) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, s = l.freeSpot(e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80); if (!l.isAir(s.x, s.y)) l.entities.push(thing(s.x, s.y, 'herb', { use: 'herb', id: pick(['berry', 'honey', 'berry']), sky: true, mark: '✿', markCol: '#ff8ab0' })); }
}
/** The Moon Garden gives you something for the pot as well. */
export function pickGarden(g: Game) { const a = ['wheat', 'wheat', 'honey', pick(PLANTS).id]; a.forEach(id => stow(g, id)); return a; }

// ── An evening in the café ─────────────────────────────────────────────────
export interface Table { x: number; y: number; who: Entity | null; dish: Recipe | null; left: number; max: number; rest: number; }
const SIZE = 18, at = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
const SPOTS = [[5, 8], [8, 9], [11, 8], [6, 12], [10, 12]];
export function buildCafe(menu: Recipe[], depth: number): Level {
    const l = new Level(depth, {}, true, SIZE); for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const inside = x >= 3 && x <= 13 && y >= 4 && y <= 14, edge = !inside && x >= 2 && x <= 13 && y >= 3 && y <= 14; l.tiles[y][x] = inside ? FLOOR : edge ? WALL : AIR; l.biomeMap[y][x] = edge ? 'haven' : 'library'; if (inside || edge) { l.fog[y][x] = 2; l.vis[y * SIZE + x] = 1; } }
    l.trial = true; l.cosy = true; l.weather = 'clear'; const s = at(8, 6); l.spawnX = s.x; l.spawnY = s.y; l.rooms = [{ x: 3, y: 4, w: 11, h: 11, cx: 8, cy: 9 }];
    menu.forEach((d, i) => { const x = 4 + i * 2, p = at(x, 4); l.tiles[4][x] = BLOCKED; l.entities.push(thing(p.x, p.y, 'counter', { id: d.id })); });
    for (const [x, y] of SPOTS) { l.tiles[y][x] = BLOCKED; const p = at(x, y); l.entities.push(thing(p.x, p.y, 'cafe-table', {})); } for (const [x, y] of [[3, 6], [3, 10], [3, 13], [13, 6], [13, 13]]) { const p = at(x, y); l.entities.push(thing(p.x, p.y, 'lamp-post', {})); } const r = at(8, 13); l.entities.push(thing(r.x, r.y, 'menu-board', {})); return l;
}
export function openCafe(g: Game, e: Entity) {
    const k = kitchen(g); g.ui.openChoice(e, 'THE SECOND HELPING', `Seven tables in summer, five in the rain, and one very large pot. The cook has left you an apron and a note: “Back at nine. Do not let them eat the candles.”${k.best ? `\nYour best evening: ${k.best} served.` : ''}`, [
        { label: '👩‍🍳 Work the evening (75 seconds)', run: () => startShift(g) }, { label: '🍲 Use the kitchen', run: () => g.ui.kitchen.open(g, e) }, { label: 'Just passing', run: () => 0 }]);
}
export function startShift(g: Game) {
    const menu = [...new Set([...kitchen(g).recipes.slice(-3), ...ALWAYS])].slice(0, 5).map(id => dishById(id)!), l = buildCafe(menu, g.currentDepth); g.carry = null; g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, name: 'The Second Helping' }; g.moveTo(l, l.spawnX, l.spawnY);
    const tables: Table[] = SPOTS.map(([x, y], i) => ({ ...at(x, y), who: null, dish: null, left: 0, max: 1, rest: 0.6 + i * 2.1 }));
    const m: Mini = { kind: 'cafe', song: 'kitchen', t: 75, tables, menu, hand: null, served: 0, tips: 0, streak: 0, quiet: true, update: updateShift, stop: endShift, lose: endShift, line: g2 => `☕ ${Math.ceil(g2.mini!.t)} s · ${g2.mini!.served} served<small>${g2.mini!.streak > 2 ? `${g2.mini!.streak} in a row!` : 'Pick up at the counter, put down at the table'}</small>` };
    g.mini = m; audio.play('door'); g.ui.toast('The Second Helping', 'big', 'Walk to a dish to pick it up. Walk to whoever wants it');
}
function updateShift(g: Game, dt: number) {
    const m = g.mini!, p = g.player, l = g.level; if (m.over) { if ((m.over -= dt) <= 0) endShift(g); return; } m.t -= dt;
    for (const e of l.entities) if (e.look === 'counter' && m.hand?.id !== e.id && Math.hypot(e.x - p.x, e.y - p.y) < 72) { m.hand = m.menu.find((d: Recipe) => d.id === e.id); audio.play('pickup', 0.6); g.fx.text(p.x, p.y, m.hand.name, m.hand.color, 15, 110); g.fx.spray(e.x, e.y, m.hand.color, 6, 110); }
    const free = people(g), busy = m.tables.filter((t: Table) => t.who).length, hard = 1 - m.t / 75;
    for (const t of m.tables as Table[]) {
        if (!t.who) { if ((t.rest -= dt) <= 0 && m.t > 5 && busy < 5) { const f = free.length ? pick(free) : { name: 'Somebody', color: '#c98a5a', trade: 'guest', role: undefined }; t.dish = pick(m.menu as Recipe[]); t.max = t.left = 19 - hard * 6; t.who = thing(t.x + 46, t.y - 46, 'diner', { name: f.name, color: f.color, role: f.role, seed: Math.random() * 9 }); l.entities.push(t.who); audio.play('ui', 0.5); if (Math.random() < 0.3) { t.who.say = pick(ORDER_LINES); t.who.sayTimer = 2.6; } } continue; }
        t.left -= dt; if (t.who.sayTimer > 0) t.who.sayTimer -= dt;
        if (m.hand && Math.hypot(t.x - p.x, t.y - p.y) < 84) {
            if (m.hand.id === t.dish!.id) { const quick = t.left / t.max; m.served++; m.streak++; m.tips += Math.round(t.dish!.price * 2 + quick * 5 + Math.min(6, m.streak)); audio.play('coin'); if (m.streak % 5 === 0) audio.play('star'); g.fx.text(t.x, t.y, quick > 0.6 ? 'Lovely!' : pick(['Mm!', 'Yum', 'At last']), '#ffe27a', 20, 110); g.fx.spray(t.x, t.y, t.dish!.color, 18, 200); if (Math.random() < 0.35) { g.fx.text(t.x, t.y, pick(THANKS), '#ffe9c8', 13, 150); } t.who.dead = true; t.who = null; m.hand = null; t.rest = 1.2 + Math.random() * 2.4 - hard; }
            else if (!(m.nag > g.time)) { m.nag = g.time + 1.4; audio.play('deny', 0.5); g.fx.text(t.x, t.y, 'Not that one', '#d8c8c0', 14, 110); } continue;
        }
        if (t.left <= 0) { m.streak = 0; g.fx.text(t.x, t.y, 'I will have a biscuit at home', '#c8b8b0', 14, 110); audio.play('deny', 0.6); t.who.dead = true; t.who = null; t.rest = 1.6 + Math.random() * 2; }
    }
    if (m.t <= 0) { m.over = 1.1; audio.play('holy'); g.fx.text(p.x, p.y, 'Closing time', '#ffe9c0', 26, 120); }
}
export const cafeStars = (n: number) => CAFE_STARS.filter(s => s && n >= s).length;
function endShift(g: Game) {
    const m = g.mini; if (!m || !g.trial) return; const n = m.served, k = kitchen(g), best = n > k.best, stars = cafeStars(n), paid = (g.townUsed.cafe ?? -1) >= g.run.bosses; g.mini = null; leaveRift(g); if (!g.isSandbox) profile.stats.served += n;
    const gold = Math.round(m.tips * (0.8 + g.currentDepth * 0.16) * (paid ? 0.3 : 1)); if (gold) g.addGold(gold); if (best) k.best = n; if (!paid && stars) { g.townUsed.cafe = g.run.bosses; g.gainEmbers(stars * 2); } if (!g.isSandbox) saveProfile();
    if (n) { g.ui.toast(`${'⭐'.repeat(stars) || '☕'} ${n} served`, 'big', `${gold} gold in tips${best && n > 3 ? '. Your best evening yet' : ''}${stars && !paid ? ` and ${stars * 2} embers` : ''}`); audio.play('victory'); }
    // The cook always teaches you something if you did well.
    const todo = DISHES.filter(d => !k.recipes.includes(d.id)); if (stars >= 2 && !paid && todo.length) { const d = pick(todo); k.recipes.push(d.id); if (!g.isSandbox) saveProfile(); g.fx.after(2.2, () => g.ui.toast(`${d.icon} ${d.name}`, '', `The cook shows you how: ${d.needs.map(x => x === 'any' ? 'any fish' : PLANTS.find(q => q.id === x)!.name).join(', ')}`)); }
}
teach({
    herb: { label: (_, e) => `Pick the ${PLANTS.find(p => p.id === e.id)?.name}`, run: (g, e) => { const p = PLANTS.find(q => q.id === e.id)!; e.dead = true; stow(g, p.id); audio.play('pickup'); g.fx.spray(e.x, e.y, p.color, 14, 160); g.fx.text(e.x, e.y, `${p.icon} ${p.name}`, p.color, 15, 70); g.log(`${p.icon} ${p.name}. ${p.line}`); } },
});
export const fishIn = (g: Game) => FISH.filter(f => stored(g, `fish:${f.id}`));
