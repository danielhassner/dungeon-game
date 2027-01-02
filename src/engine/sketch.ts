import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { leaveRift } from './journey';
import { AIR, BLOCKED, FLOOR, Level } from './Level';
import { profile, saveProfile, type Sketch } from './profile';
import { thing, type Mini } from './things';

/** Pictures you paint yourself, and then walk about in. Thirty-two squares each way, and every color means something. */
export const N = 32, MAX_SKETCHES = 6, MAX_STAMPS = 40, MAX_STARS = 12;
export interface Paint { k: string; name: string; col: string; kind: 'paper' | 'ground' | 'wall' | 'ice' | 'hot'; does: string; }
const P = (k: string, name: string, col: string, kind: Paint['kind'], does: string): Paint => ({ k, name, col, kind, does });
export const PAINTS: Paint[] = [
    P('g', 'Grass', '#6cc457', 'ground', 'Walk on it'), P('d', 'Forest', '#2f8a4a', 'ground', 'Walk on it'), P('y', 'Sand', '#f6d36a', 'ground', 'Walk on it'), P('n', 'Path', '#b97f4c', 'ground', 'Walk on it'), P('p', 'Blossom', '#ff9ac6', 'ground', 'Walk on it'), P('v', 'Evening', '#9a7ae8', 'ground', 'Walk on it'), P('w', 'Snow', '#f4f6ff', 'ground', 'Walk on it'),
    P('b', 'Water', '#4aa8ee', 'ice', 'You slide on it'), P('r', 'Lava', '#f0543a', 'hot', 'Hop across, quickly'), P('k', 'Wall', '#4a4460', 'wall', 'Nobody gets through'), P('o', 'Brick', '#e0894a', 'wall', 'Nobody gets through'), P('.', 'Paper', '#fffdf4', 'paper', 'Nothing there at all'),
];
export const paintOf = (k: string) => PAINTS.find(p => p.k === k) || PAINTS[PAINTS.length - 1];
export const STAMPS: { id: string; icon: string; name: string; max: number; does: string }[] = [
    { id: 'you', icon: '🧍', name: 'You', max: 1, does: 'Where you step in' }, { id: 'star', icon: '⭐', name: 'Star', max: MAX_STARS, does: 'Find them all to finish' }, { id: 'grump', icon: '👹', name: 'Grump', max: 8, does: 'Chases you. Only wants to talk' }, { id: 'friend', icon: '🙂', name: 'Friend', max: 6, does: 'Says something nice' },
    { id: 'tree', icon: '🌳', name: 'Tree', max: 20, does: 'Is a tree' }, { id: 'house', icon: '🏠', name: 'House', max: 4, does: 'Somebody lives there' }, { id: 'flower', icon: '🌼', name: 'Flower', max: 20, does: 'Smells of crayon' }, { id: 'sun', icon: '☀️', name: 'Sun', max: 2, does: 'Floats about, being warm' },
];
export const STYLES: { id: string; icon: string; name: string }[] = [{ id: 'crayon', icon: '🖍️', name: 'Crayon' }, { id: 'pixel', icon: '👾', name: 'Squares' }, { id: 'oil', icon: '🌌', name: 'Oils' }, { id: 'ink', icon: '🖌️', name: 'Ink' }, { id: 'plain', icon: '🎨', name: 'Poster paint' }];
const lent: Sketch[] = []; export const sketches = (g: Game) => g.isSandbox ? lent : profile.sketches;
const blob = (r: number, x: number, y: number, cx = 15.5, cy = 15.5) => { const a = Math.atan2(y - cy, x - cx); return Math.hypot(x - cx, y - cy) < r + Math.sin(a * 3 + 1) * 1.6 + Math.sin(a * 5) * 0.9; };
/** Something to paint over, so that nobody has to look at a white page. */
export function starter(): Sketch {
    let px = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px += !blob(12.5, x, y) ? '.' : Math.hypot(x - 20, y - 11) < 3.2 ? 'b' : Math.abs(x - 15 - Math.sin(y * 0.5) * 1.6) < 1.2 ? 'n' : blob(10.6, x, y) ? (x * 7 + y * 13) % 11 ? 'g' : 'd' : 'y';
    return { id: `s${Date.now().toString(36)}`, name: 'My Picture', style: 'crayon', px, stamps: [['you', 15, 22], ['house', 10, 11], ['tree', 7, 16], ['tree', 22, 19], ['flower', 12, 19], ['flower', 19, 22], ['sun', 24, 6], ['friend', 12, 14], ['star', 15, 7], ['star', 25, 14], ['star', 8, 21]], best: 0 };
}
export const clean = (s: Sketch): Sketch => { const ok = new Set(PAINTS.map(p => p.k)); return { ...s, name: s.name.replace(/[<>&"]/g, '').trim().slice(0, 28) || 'My Picture', style: STYLES.some(q => q.id === s.style) ? s.style : 'crayon', px: Array.from({ length: N * N }, (_, i) => ok.has(s.px[i]) ? s.px[i] : '.').join(''), stamps: s.stamps.filter(q => STAMPS.some(o => o.id === q[0]) && q[1] >= 0 && q[2] >= 0 && q[1] < N && q[2] < N).slice(0, MAX_STAMPS) }; };
/** Why it cannot be walked into yet, or nothing. */
export const trouble = (s: Sketch) => ![...s.px].some(k => ['ground', 'ice'].includes(paintOf(k).kind)) ? 'There is nowhere to stand yet. Paint some ground.' : !s.stamps.some(q => q[0] === 'star') ? 'Put at least one star in it, so there is something to find.' : '';
export const keep = (g: Game, s: Sketch) => { const list = sketches(g), i = list.findIndex(o => o.id === s.id), c = clean(s); if (i >= 0) list[i] = c; else if (list.length < MAX_SKETCHES) list.push(c); if (!g.isSandbox) saveProfile(); return c; };
export const bin = (g: Game, s: Sketch) => { const list = sketches(g), i = list.findIndex(o => o.id === s.id); if (i >= 0) list.splice(i, 1); if (!g.isSandbox) saveProfile(); };

/** Turns the picture into somewhere. Whatever you cannot get to is moved to where you can. */
export function buildSketch(s: Sketch, depth: number): Level {
    const S = N + 4, l = new Level(depth, {}, true, S), at = (x: number, y: number) => ({ x: (x + 2.5) * TILE, y: (y + 2.5) * TILE }); l.trial = l.cosy = true; l.weather = 'clear';
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = x > 1 && y > 1 && x < N + 2 && y < N + 2 ? paintOf(s.px[(y - 2) * N + x - 2]) : paintOf('.'), i = y * S + x; l.tiles[y][x] = k.kind === 'paper' ? AIR : k.kind === 'wall' ? BLOCKED : FLOOR; l.biomeMap[y][x] = 'haven'; if (k.kind === 'ice') l.hazard[i] = 2; if (k.kind === 'hot') l.hazard[i] = 1; if (k.kind !== 'paper') { l.fog[y][x] = 2; l.vis[i] = 1; } if (k.kind === 'wall') l.entities.push(thing((x + 0.5) * TILE, (y + 0.5) * TILE, 'sk-block', { col: k.col, wide: 90 })); }
    l.sketch = s.px; const houses = s.stamps.filter(q => q[0] === 'house'); houses.forEach(([, x, y]) => { if (l.tiles[y + 2][x + 2] === FLOOR) l.tiles[y + 2][x + 2] = BLOCKED; });
    const you = s.stamps.find(q => q[0] === 'you'), stand: number[] = []; for (let i = 0; i < S * S; i++) if (l.tiles[Math.floor(i / S)][i % S] === FLOOR && l.hazard[i] !== 1) stand.push(i); const near = (x: number, y: number, from: number[]) => from.reduce((a, b) => Math.hypot(b % S - x, Math.floor(b / S) - y) < Math.hypot(a % S - x, Math.floor(a / S) - y) ? b : a, from[0]); const s0 = near((you?.[1] ?? 15) + 2, (you?.[2] ?? 15) + 2, stand), sx = s0 % S, sy = Math.floor(s0 / S); l.spawnX = (sx + 0.5) * TILE; l.spawnY = (sy + 0.5) * TILE;
    const can = l.flood(sx, sy), ok = stand.filter(i => can[i] >= 0), used = new Set<number>([s0]); let n = 0;
    for (const [id, x, y] of s.stamps) { if (id === 'you') continue; let p = at(x, y); if (id === 'star' || id === 'grump' || id === 'friend') { let i = (y + 2) * S + x + 2; if (!(can[i] >= 0) || l.hazard[i] === 1 || used.has(i) && id === 'star') { const free = ok.filter(o => !used.has(o)); i = near(x + 2, y + 2, free.length ? free : ok); } used.add(i); p = { x: (i % S + 0.5) * TILE, y: (Math.floor(i / S) + 0.5) * TILE }; } l.entities.push(thing(p.x, p.y, `sk-${id}`, { seed: n++ * 1.7, ox: p.x, oy: p.y, a: n, ...(id === 'star' ? { mark: '★', markCol: '#ffd23f' } : {}) })); } return l;
}
export function enterSketch(g: Game, s: Sketch) {
    const bad = trouble(s); if (bad) { audio.play('deny'); g.ui.toast('Nearly', '', bad); return; } const l = buildSketch(s, Math.max(1, g.currentDepth)), style = s.style, white = style !== 'oil'; l.paper = style === 'pixel' ? '#241a4a' : style === 'ink' ? '#efe7d2' : white ? '#fffdf4' : ''; l.bright = true; g.carry = null; g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, name: s.name }; g.moveTo(l, l.spawnX, l.spawnY); g.roster.forEach(c => c.heal(c.maxHp));
    const m: Mini = { kind: 'sketch', style, song: 'doodle', quiet: true, halt: 'Step out', s, got: 3, flame: 0, gusts: [], stars: 0, of: l.entities.filter(e => e.look === 'sk-star').length, t: 0, update, stop: q => leave(q, false), lose: q => leave(q, false), line: q => `⭐ ${q.mini!.stars} of ${q.mini!.of}<small>${q.mini!.t.toFixed(0)} s${s.best ? ` · best ${s.best} s` : ''}</small>` }; g.mini = m; g.ui.homeButton(); audio.play('portal'); g.updateMood(); g.ui.toast(s.name, 'big', 'By you. Find every star');
}
const HELLO = ['“you drew me! hi!”', '“i like my hat. do i have a hat”', '“this bit is my favorite bit”', '“the grumps are only hungry”', '“is it always this colorful”', '“can i have a dog? draw me a dog”', '“you are taller than i thought”'];
function update(g: Game, dt: number) {
    const m = g.mini!, p = g.player, l = g.level; if (m.over) { if ((m.over -= dt) <= 0) leave(g, true); return; } m.t += dt; const near = (e: Entity, r: number) => Math.hypot(e.x - p.x, e.y - p.y) < r;
    for (const e of l.entities) {
        if (e.look === 'sk-star' && near(e, 52)) { e.dead = true; m.stars++; m.back = { x: e.x, y: e.y }; audio.play('star'); g.fx.text(e.x, e.y, `${m.stars} of ${m.of}`, '#e8a81e', 24, 90); g.fx.spray(e.x, e.y, pick(['#ffd23f', '#ff9ac6', '#4aa8ee', '#6cc457']), 30, 280); if (m.stars >= m.of) { m.over = 2.4; p.invuln = 4; audio.play('victory'); g.ui.toast('You found them all', 'big', `In ${m.t.toFixed(0)} seconds`); for (let i = 0; i < 8; i++) g.fx.after(i * 0.2, () => g.fx.burst('level', p.x + Math.cos(i) * 160, p.y + Math.sin(i) * 160, pick(['#ffd23f', '#ff9ac6', '#4aa8ee', '#9aff9a']), 1)); return; } }
        else if (e.look === 'sk-friend') { e.sayTimer = Math.max(0, (e.sayTimer || 0) - dt); if (!e.sayTimer && near(e, 110)) { e.say = HELLO[Math.floor(e.seed * 3 + (e.told || 0)) % HELLO.length]; e.told = (e.told || 0) + 1; e.sayTimer = 4.4; } }
        else if (e.look === 'sk-grump') {
            const d = Math.hypot(p.x - e.x, p.y - e.y), far = Math.hypot(e.x - e.ox, e.y - e.oy); e.mad = d < 230 && far < 420 && p.invuln <= 0; const a = e.mad ? Math.atan2(p.y - e.y, p.x - e.x) : far > 160 ? Math.atan2(e.oy - e.y, e.ox - e.x) : e.a += (Math.random() - 0.5) * dt * 7, v = e.mad ? 185 : 70; if (!l.move(e, Math.cos(a) * v * dt, Math.sin(a) * v * dt, 18)) e.a += 1.7;
            if (d < 40 && p.invuln <= 0) { const h = m.back || { x: l.spawnX, y: l.spawnY }; audio.play('hurt'); g.fx.text(p.x, p.y, pick(['GRUMP', 'mine', 'excuse me', 'boo']), '#8a3a5a', 26, 110); g.fx.spray(p.x, p.y, '#c85a8a', 24, 260, { glow: false }); p.x = h.x; p.y = h.y; p.invuln = 2.2; g.fx.burst('implode', h.x, h.y, '#ff9ac6', 0.5, { r: 90 }); }
        }
    }
}
function leave(g: Game, won: boolean) {
    const m = g.mini; if (!m || !g.trial) return; const s = m.s as Sketch, t = Math.max(1, Math.round(m.t)), first = won && !s.best; g.mini = null; leaveRift(g); g.ui.homeButton(); if (!won) { g.ui.toast(s.name, '', 'It is not going anywhere'); return; } const better = first || t < s.best; if (better) s.best = t; g.ui.toast(s.name, 'big', first ? 'Your first time all the way through your own picture' : better ? `${t} seconds. That is your best` : `${t} seconds. Your best is ${s.best}`); if (g.isSandbox) return;
    if (!profile.home.own['art-mine']) { profile.home.own['art-mine'] = 1; g.gainEmbers(10); g.fx.after(3.4, () => g.ui.toast('🎨 Your own picture', '', 'Framed, for your wall')); } else if ((g.townUsed['art:mine'] ?? -1) < g.run.bosses) g.gainEmbers(3); g.townUsed['art:mine'] = g.run.bosses; saveProfile();
}
