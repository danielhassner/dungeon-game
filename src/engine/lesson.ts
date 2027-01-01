import { ITEM_POOL } from '../data/items';
import { audio } from './Audio';
import { keyLabel } from './binds';
import type { Entity } from './entity';
import type { Game } from './Game';
import { TILE } from './iso';
import { AIR, FLOOR, Level } from './Level';
import { profile, saveProfile } from './profile';
import { setTile } from './ruins';
import { visitTown } from './town';

/** The first stair. A small light teaches you everything you need, one island at a time. Nobody can die here. */
export interface Lesson { step: number; /** Seconds into this step, and whether it has been set up yet. */ t: number; ready: boolean; mark: number; glim: Entity; fell: number; }
type Spot = [number, number];
const ISLES: Record<string, Spot> = { A: [7, 7], B: [17, 7], C: [17, 17], D: [29, 17], E: [29, 28], F: [40, 28] }, R: Record<string, number> = { A: 3.3, B: 3.4, C: 3.9, D: 4.3, E: 3.5, F: 3.3 };
const HAT = 'Glim’s Spare Hat', at = ([x, y]: Spot, dx = 0, dy = 0) => ({ x: (x + 0.5 + dx) * TILE, y: (y + 0.5 + dy) * TILE });
const near = (g: Game, k: string, r = 3.2) => Math.hypot(g.player.x - at(ISLES[k]).x, g.player.y - at(ISLES[k]).y) < r * TILE;
/** The name of a control, whichever way you are playing. */
export const how = (g: Game, a: string) => g.ui.touch.active ? ({ move: 'drag anywhere', attack: '⚔️', interact: 'Use', dash: 'Dodge', mount: 'Glide', ultimate: 'the round button', heal: 'the red bottle', letter: 'the button in the pause menu', inventory: '🎒' } as Record<string, string>)[a] || 'its button'
    : g.usingPad ? ({ move: 'left stick', attack: 'X', interact: 'A', dash: 'B', mount: 'right stick click', ultimate: 'Y', heal: 'd-pad up', letter: 'the button in the pause menu', inventory: '☰, then the bag' } as Record<string, string>)[a] || 'RB or LB and a button'
    : a === 'move' ? ['moveUp', 'moveLeft', 'moveDown', 'moveRight'].map(k => keyLabel(g.keyBinds[k])).join(' ') : a === 'attack' ? 'left click' : keyLabel(g.keyBinds[a]);
interface Step { name: string; say: string; keys: (g: Game) => [string, string][]; /** Where the light goes. */ goal: () => { x: number; y: number }; begin?: (g: Game, s: Lesson) => void; done: (g: Game, s: Lesson) => boolean; /** The bridge that comes out afterwards. */ grow?: string; }
const foe = (g: Game, x: number, y: number, hp = 1) => { const e = g.level.makeEnemy(x, y, 'Slime'); e.disguised = false; e.elite = undefined; e.maxHp = e.hp = Math.max(8, Math.round(e.maxHp! * hp)); g.level.entities.push(e); g.fx.burst('rise', x, y, '#9dffb0', 0.5); g.fx.spray(x, y, '#9dffb0', 14, 160); g.wake(e); };
const ring = (g: Game, k: string, n: number, hp: number) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.4, p = at(ISLES[k], Math.cos(a) * 2.6, Math.sin(a) * 2.6), s = g.level.freeSpot(p.x, p.y); foe(g, s.x, s.y, hp); } };
/** Anything you have learned that is not swinging a weapon. */
const ability = (g: Game): [string, string] => { const p = g.player, i = p.hotbar.findIndex(Boolean), m = Object.keys(p.meleeSlots).find(k => p.meleeSlots[k]); return m ? [how(g, m), 'use your ability'] : [how(g, `spell${i + 1}`), 'cast your spell']; };
const cooling = (g: Game) => Object.values(g.player.cooldowns).some(v => v > 0.2) || Object.values(g.player.meleeCooldowns).some(v => v > 0.2), potions = (g: Game) => g.player.inventory.filter(i => i?.id === 'health_potion').length;
export const STEPS: Step[] = [
    { name: 'Walk', say: 'Oh! A person. Hello. I am Glim. I look after the first stair. Can you walk over here, into the light?', keys: g => [[how(g, 'move'), 'walk']], goal: () => at(ISLES.A, 2, -0.6), done: g => Math.hypot(g.player.x - at(ISLES.A, 2, -0.6).x, g.player.y - at(ISLES.A, 2, -0.6).y) < 62, grow: 'a' },
    { name: 'Swing', say: 'See? The bridges are shy, but they come out when you do well. Now, those barrels have been rude to me. Break them.', keys: g => [[how(g, 'attack'), 'swing'], ['hold it', 'keep swinging']], goal: () => at(ISLES.B), done: g => !g.level.entities.some(e => e.type === 'barrel' && !e.dead), grow: 'b' },
    { name: 'Fight', say: 'Now something that hits back. Every third swing is a big one. If the floor turns red, do not be standing on it.', keys: g => [[how(g, 'attack'), 'fight'], ['red floor', 'step out of it']], goal: () => at(ISLES.C), done: (g, s) => s.mark === 1 && !g.foes.length, begin: (_, s) => { s.mark = 0; }, grow: 'c' },
    { name: 'Dodge', say: 'Spikes! They come up every three seconds. Or you can roll straight through. Nothing can touch you while you roll.', keys: g => [[how(g, 'dash'), 'dodge']], goal: () => at(ISLES.D), done: g => near(g, 'D', 2.8) },
    { name: 'Your own trick', say: 'You know something I do not! Show me. It needs a moment to cool down after you use it. They all do.', keys: g => [ability(g)], goal: () => at(ISLES.D, -2.4, -2.4), begin: (g, s) => { s.mark = 0; ring(g, 'D', 3, 1.2); }, done: (g, s) => { if (cooling(g)) s.mark = 1; if (!s.mark && !g.foes.length) ring(g, 'D', 2, 1.2); return !!s.mark && !g.foes.length; } },
    { name: 'The big one', say: 'Fighting fills the round button in the middle of your bar. I have filled it for you. Wait until they are all around you, and then… well. You will see.', keys: g => [[how(g, 'ultimate'), 'ultimate']], goal: () => at(ISLES.D, -2.4, -2.4), begin: (g, s) => { s.mark = 0; g.player.ult = 100; ring(g, 'D', 7, 0.8); }, done: (g, s) => { if (g.player.ult < 60) s.mark = 1; else if (!s.mark) g.player.ult = 100; if (!s.mark && !g.foes.length) ring(g, 'D', 5, 0.8); return !!s.mark && !g.foes.length; }, grow: 'd' },
    { name: 'Presents', say: 'I packed you a present. Open it and take everything. Then look in your bag and put the hat on. Hats matter.', keys: g => [[how(g, 'interact'), 'open'], [how(g, 'inventory'), 'your bag'], [g.ui.touch.active ? 'tap it twice' : g.usingPad ? 'A, twice' : 'click it twice', 'put it on']], goal: () => at(ISLES.E), done: g => g.roster.some(c => c.equipment.helmet?.name === HAT) },
    { name: 'Medicine', say: 'You look a bit pale. That was me, sorry. Have a potion. The red ones are for you, and the blue ones are for your spells.', keys: g => [[how(g, 'heal'), 'drink a healing potion']], goal: () => at(ISLES.E), begin: (g, s) => { const p = g.player; if (!potions(g)) { if (!p.inventory.includes(null)) p.inventory[p.inventory.length - 1] = null; p.addItem({ ...ITEM_POOL.health_potion }); } s.mark = potions(g); p.hp = Math.min(p.hp, p.maxHp * 0.45); }, done: (g, s) => potions(g) < s.mark },
    { name: 'The gap', say: 'There is no bridge here. There never was. Stand at the edge, open your glider, and steer towards me. If you fall short, the wind puts you back.', keys: g => [[how(g, 'mount'), 'glide'], [how(g, 'move'), 'steer']], goal: () => at(ISLES.F), done: g => near(g, 'F', 3.6) && !(g.player.air > 0) },
    { name: 'Down', say: 'That is everything I know! The rest is stairs. If you meet anybody lost down there, send them home. And look at every island twice.', keys: g => [[how(g, 'interact'), 'go down']], goal: () => at(ISLES.F, 1.2, 1.2), done: () => false },
];
/** Steps where the ground ends in a place you are supposed to jump from. */
export const mayGlide = (g: Game) => (g.lesson?.step ?? 99) >= 8;

export function buildLesson(): Level {
    const l = new Level(1, {}, true, 48), put = (x: number, y: number, b: string) => { l.tiles[y][x] = FLOOR; l.biomeMap[y][x] = b; }; l.trial = true; l.weather = 'petals'; l.grows = {}; for (const r of l.tiles) r.fill(AIR); for (const r of l.biomeMap) r.fill('garden');
    for (const [k, [cx, cy]] of Object.entries(ISLES)) for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 6; x <= cx + 6; x++) if (l.inBounds(x, y)) { const a = Math.atan2(y - cy, x - cx); if (Math.hypot(x - cx, y - cy) < R[k] + Math.sin(a * 3 + cx) * 0.35) put(x, y, k === 'F' ? 'astral' : 'garden'); }
    const line = ([ax, ay]: Spot, [bx, by]: Spot) => { const o: [number, number][] = [], h = ay === by; for (let i = h ? ax : ay; i <= (h ? bx : by); i++) for (const w of [0, 1]) { const x = h ? i : ax + w, y = h ? ay + w : i; if (l.tiles[y][x] === AIR) o.push([x, y]); } return o; };
    for (const [k, a, b] of [['a', 'A', 'B'], ['b', 'B', 'C'], ['d', 'D', 'E']] as const) { l.grows[k] = line(ISLES[a], ISLES[b]); for (const [x, y] of l.grows[k]) l.biomeMap[y][x] = 'golden'; }
    // The way from C to D is only missing its first few stones. The rest of it is spikes.
    const way = line(ISLES.C, ISLES.D); l.grows.c = way.slice(0, 2); way.slice(2).forEach(([x, y]) => put(x, y, 'ruins')); way.forEach(([x, y]) => { l.biomeMap[y][x] = 'ruins'; }); for (const x of [23, 24]) for (const y of [17, 18]) l.entities.push({ ...at([x, y]), type: 'spikes', phase: 0, dead: false });
    for (const [x, y] of [[-1, -1], [1, -1.2], [0.4, 1.3]]) l.entities.push({ ...at(ISLES.B, x, y), type: 'barrel', hp: 1, maxHp: 1, dead: false });
    l.entities.push({ ...at(ISLES.E), type: 'chest', isSpecial: true, inventory: [{ id: 'glim_hat', name: HAT, type: 'helmet', value: 3, price: 15, icon: '🎩', image: '', desc: 'It was always going to be yours. It has a small lamp in it.', rarity: 'steel' }, { ...ITEM_POOL.health_potion }, { ...ITEM_POOL.health_potion }], dead: false }, { ...at(ISLES.F, 1.2, 1.2), type: 'stairs-down', dead: false });
    const s = at(ISLES.A, -1.6, -1.2); l.spawnX = s.x; l.spawnY = s.y; l.rooms = Object.entries(ISLES).map(([, [x, y]]) => ({ x: x - 3, y: y - 3, w: 7, h: 7, cx: x, cy: y })); return l;
}
export function startLesson(g: Game) {
    const l = buildLesson(); g.trial = { wave: 0, waves: 0, home: l, x: l.spawnX, y: l.spawnY, secret: false, rest: 0, done: true, lesson: true }; const glim: Entity = { ...at(ISLES.A, 1.4, 1.4), type: 'glim', dead: false }; document.body.classList.add('in-lesson'); l.entities.push(glim); g.lesson = { step: 0, t: 0, ready: false, mark: 0, glim, fell: 0 }; g.moveTo(l, l.spawnX, l.spawnY);
}
export function updateLesson(g: Game, s: Lesson, dt: number) {
    const q = STEPS[s.step], l = g.level, goal = q.goal(), e = s.glim; s.t += dt; if (!s.ready) { s.ready = true; s.t = 0; q.begin?.(g, s); g.refreshLists(); }
    const k = 1 - Math.exp(-dt * 2.4); e.x += (goal.x - e.x) * k; e.y += (goal.y - e.y) * k; e.fly = Math.hypot(goal.x - e.x, goal.y - e.y) > 30; if (Math.random() < dt * 14) g.fx.sparks.push({ x: e.x, y: e.y, z: 44, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, vz: 8, life: 0.9, max: 0.9, size: 3, color: '#ffe9a0', grav: 30, glow: true });
    if (s.step === 2 && !s.mark && near(g, 'C', 2.8)) { s.mark = 1; for (const [x, y] of [[2, 0.5], [0.5, 2]]) foe(g, at(ISLES.C, x, y).x, at(ISLES.C, x, y).y, 1.1); g.refreshLists(); }
    if (s.t < 0.5 || !q.done(g, s)) return;
    audio.play('boon', 0.8); g.fx.burst('ring', g.player.x, g.player.y, '#ffe9a0', 0.6, { r: 90 }); g.fx.text(g.player.x, g.player.y, ['Lovely!', 'Yes!', 'Just like that!', 'You are good at this!', 'Ooh!', 'WOW!', 'Very smart!', 'Better!', 'You flew!'][s.step] || 'Yes!', '#ffe9a0', 21, 105);
    const grow = q.grow && l.grows![q.grow]; if (grow) grow.forEach(([x, y], i) => g.fx.after(0.25 + i * 0.05, () => { if (g.level !== l) return; setTile(g, l, x, y, true); if (i % 3 === 0) audio.play('coin', 0.35); if (i === grow.length - 1) l.invalidate(); }));
    s.step++; s.ready = false; s.mark = 0; s.t = 0;
}
/** Nobody falls over for good in front of Glim. */
export function catchFall(g: Game, s: Lesson) { const p = g.player; p.hp = p.maxHp; p.invuln = 2.2; p.burnTimer = p.poisonTimer = 0; s.fell++; g.fx.burst('heal_burst', p.x, p.y, '#ffe9a0', 1); audio.play('wish'); g.fx.text(p.x, p.y, 'Up you get!', '#ffe9a0', 18, 100); }
/** Down the stairs, or straight past all of it. */
export function endLesson(g: Game, skipped = false) {
    if (!g.lesson) return; g.ui.closeAll(); g.lesson = null; g.trial = null; document.body.classList.remove('in-lesson'); profile.taught = true; if (skipped) for (let i = 0; i < 2; i++) g.hero.addItem({ ...ITEM_POOL.health_potion }); saveProfile(); g.hero.hp = g.hero.maxHp; g.messageLog = [];
    g.enterLevel(1, true); g.generateQuest(); if (!skipped) { g.gainEmbers(5); g.fx.after(2, () => g.ui.toast('🔥 +5 embers', '', 'Glim put them in your pocket')); } g.save(); if (profile.folk.length) visitTown(g);
}
