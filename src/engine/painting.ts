import { PAINTINGS, paintingById, type Painting } from '../data/paintings';
import { furnitureById } from '../data/home';
import { PLANTS } from '../data/cooking';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE, tileHash } from './iso';
import { leaveRift } from './journey';
import { stow } from './kitchen';
import { AIR, FLOOR, Level } from './Level';
import { profile, saveProfile } from './profile';
import { thing, type Mini } from './things';

/** Stepping into a picture, and back out with paint on your boots. */
const mid = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
export const seenInside = (g: Game, id: string) => g.isSandbox || profile.canvases.includes(id);
/** The easel shows the next picture once you have finished the one before it. */
export const hanging = (g: Game) => PAINTINGS.filter((_, i) => !i || seenInside(g, PAINTINGS[i - 1].id));
export function openEasel(g: Game, e: Entity) {
    const one = e.id.startsWith('art-') && e.id !== 'art-mine' ? paintingById(e.id.slice(4)) : null; if (e.id === 'art-mine') { g.ui.openShelf(e); return; } if (one) { ask(g, e, one); return; } const h = hanging(g);
    g.ui.openChoice(e, 'THE EASEL', h.length > 1 ? 'There are several canvases leaning against each other. They move over to make room for you.' : 'There is a canvas on it that somebody else started, and a clean sheet behind that nobody has.', [{ label: '🎨 Paint a picture of your own', run: () => g.ui.openShelf(e) }, ...h.map(p => ({ label: `${p.icon} ${p.name}${seenInside(g, p.id) ? '' : ' (new)'}`, run: () => ask(g, e, p) })), { label: 'Leave them be', run: () => 0 }]);
}
function ask(g: Game, e: Entity, p: Painting) { g.ui.openChoice(e, p.name.toUpperCase(), `${p.look}\n${p.by}.\n${p.icon} ${p.how}`, [{ label: 'Step into the picture', run: () => enter(g, p) }, { label: 'Only look', run: () => 0 }]); }

// ── The pictures ───────────────────────────────────────────────────────────
function sheet(depth: number, size: number, biome: string, land: (x: number, y: number) => boolean) {
    const l = new Level(depth, {}, true, size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const on = x > 0 && y > 0 && x < size - 1 && y < size - 1 && land(x, y); l.tiles[y][x] = on ? FLOOR : AIR; l.biomeMap[y][x] = biome; if (on) { l.fog[y][x] = 2; l.vis[y * size + x] = 1; } } l.trial = true; l.weather = 'clear'; return l;
}
const blob = (cx: number, cy: number, r: number, k: number) => (x: number, y: number) => { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < r + Math.sin(a * 3 + k) * r * 0.1 + Math.sin(a * 5 + k * 2) * r * 0.06 + (tileHash(x, y, 50 + k) - 0.5) * 0.8; };
export const SEALS = [[8, 9], [25, 7], [30, 20], [20, 30], [7, 27]], COINS = 20;
export function buildPainting(id: Painting['id'], depth: number): Level {
    if (id === 'ink') {
        const hubs = [[18, 18, 5], ...SEALS.map(([x, y]) => [x, y, 4.2])], on = hubs.map(([x, y, r], i) => blob(x, y, r, i)), path = (x: number, y: number) => SEALS.some(([sx, sy], i) => { const px = x + 0.5 - 18, py = y + 0.5 - 18, vx = sx - 18, vy = sy - 18, L = Math.hypot(vx, vy), u = (px * vx + py * vy) / L; return u > 0 && u < L && Math.abs((px * vy - py * vx) / L - Math.sin(u / L * 6.28 + i) * 1.5) < 1.35; });
        const l = sheet(depth, 37, 'ruins', (x, y) => on.some(f => f(x, y)) || path(x, y)), s = mid(18, 18); l.spawnX = s.x; l.spawnY = s.y; SEALS.forEach(([x, y], i) => { const p = mid(x, y); l.entities.push(thing(p.x, p.y, 'seal', { n: i, asleep: true, name: '', mark: '■', markCol: '#e8433f' })); }); return l;
    }
    if (id === 'pixel') {
        const cells: [number, number, number, number][] = []; for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const c = r % 2 ? 3 - k : k, w = 4 + Math.floor(tileHash(c, r, 7) * 3), h = 4 + Math.floor(tileHash(c, r, 8) * 2); cells.push([2 + c * 10 + Math.floor(tileHash(c, r, 9) * 3), 2 + r * 10 + Math.floor(tileHash(c, r, 10) * 3), w, h]); }
        const on = new Set<number>(), put = (x: number, y: number) => on.add(y * 44 + x), c = (i: number) => [cells[i][0] + Math.floor(cells[i][2] / 2), cells[i][1] + Math.floor(cells[i][3] / 2)]; cells.forEach(([x, y, w, h]) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) put(x + a, y + b); }); const roads: [number, number][] = [];
        for (let i = 1; i < cells.length; i++) { let [x, y] = c(i - 1); const [tx, ty] = c(i); while (x !== tx || y !== ty) { if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + a, y + b); roads.push([x, y]); } }
        const l = sheet(depth, 44, 'garden', (x, y) => on.has(y * 44 + x)), s = mid(...c(0) as [number, number]); l.spawnX = s.x; l.spawnY = s.y; let n = 0; const coin = (x: number, y: number) => { const p = mid(x, y); if (!l.entities.some(e => Math.hypot(e.x - p.x, e.y - p.y) < 60)) l.entities.push(thing(p.x, p.y, 'pixel-coin', { seed: n++ })); };
        roads.forEach(([x, y], i) => { if (i % 4 === 2) coin(x, y); }); cells.forEach(([x, y, w, h], i) => { if (!i) return; coin(x, y); coin(x + w - 1, y + h - 1); if (i % 2 && i < 15) { const p = mid(x + w / 2 - 0.5, y + h / 2 - 0.5); l.entities.push(thing(p.x, p.y, 'pixel-blob', { ox: p.x, oy: p.y, r: (Math.min(w, h) / 2 - 0.6) * TILE, seed: i })); } });
        const f = mid(...c(15) as [number, number]); l.entities.push(thing(f.x, f.y, 'pixel-flag', { mark: '⚑', markCol: '#7dff9a' })); return l;
    }
    if (id === 'crayon') {
        const l = sheet(depth, 40, 'haven', blob(20, 20, 15, 4)), s = mid(20, 23); l.spawnX = s.x; l.spawnY = s.y; const h = mid(20, 19); for (let y = 17; y < 20; y++) for (let x = 19; x < 22; x++) l.tiles[y][x] = 6; l.entities.push(thing(h.x, h.y, 'crayon-house', { mark: '⌂', markCol: '#ffd75a' })); const k = mid(22, 21); l.entities.push(thing(k.x, k.y, 'crayon-kid', { name: 'Mo' }));
        ([['red', '#e8433f', 8, 16], ['yellow', '#ffc82a', 31, 14], ['blue', '#3a8ae8', 22, 33]] as const).forEach(([n, c, x, y]) => { const p = l.freeSpot(mid(x, y).x, mid(x, y).y); l.entities.push(thing(p.x, p.y, 'crayon', { name: '', col: c, id: n, mark: '●', markCol: c })); });
        ([[11, 21], [13, 13], [27, 12], [30, 21], [27, 29], [16, 30], [19, 29]] as const).forEach(([x, y], i) => { const p = l.freeSpot(mid(x, y).x, mid(x, y).y); l.entities.push(thing(p.x, p.y, 'scribble', { ox: p.x, oy: p.y, seed: i, a: i })); }); return l;
    }
    const l = sheet(depth, 40, 'haven', (x, y) => blob(20, 20, 13.5, 2)(x, y)), s = mid(20, 23); l.spawnX = s.x; l.spawnY = s.y; const f = mid(20, 20); l.tiles[20][20] = 6; l.entities.push(thing(f.x, f.y, 'oil-fire', { mark: '♨', markCol: '#ffb35a' }));
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.5, p = l.freeSpot((20.5 + Math.cos(a) * 10.5) * TILE, (20.5 + Math.sin(a) * 10.5) * TILE); l.entities.push(thing(p.x, p.y, 'oil-star', { n: i, lit: 0, mark: '★', markCol: '#8fa4ff' })); } for (let i = 0; i < 5; i++) { const a = i * 1.257 + 1, p = l.freeSpot((20.5 + Math.cos(a) * 6.3) * TILE, (20.5 + Math.sin(a) * 6.3) * TILE); l.entities.push(thing(p.x, p.y, 'cypress', { seed: i })); } return l;
}
export function enter(g: Game, p: Painting) {
    const l = buildPainting(p.id, Math.max(1, g.currentDepth)); l.paper = p.paper; l.bright = !!p.paper; g.carry = null; g.trial = { wave: 0, waves: 0, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 0, done: false, name: p.name }; g.moveTo(l, l.spawnX, l.spawnY); g.roster.forEach(c => c.heal(c.maxHp));
    const m: Mini = { kind: `art-${p.id}`, style: p.id, art: p.id, song: p.song, quiet: true, got: 0, update, stop: g2 => leave(g2, false), lose: g2 => leave(g2, false, 'You fall out of the frame'), line: say }; if (p.id === 'pixel') m.t = 75; if (p.id === 'oil') { m.flame = 0; m.gusts = Array.from({ length: 5 }, (_, i) => ({ a: i * 1.257, r: 5 + (i % 3) * 2.4, v: (i % 2 ? 1 : -1) * (0.28 + i * 0.03), x: 0, y: 0 })); }
    g.mini = m; g.ui.homeButton(); audio.play('portal'); g.updateMood(); g.ui.toast(p.hello, 'big', p.name);
}
function say(g: Game): string {
    const m = g.mini!; switch (m.art) { case 'ink': return `🟥 ${m.got} of ${SEALS.length} seals`; case 'pixel': return `🪙 ${m.got} / ${COINS} &nbsp; TIME ${Math.ceil(m.t)}<small>${m.got >= COINS ? 'To the flag!' : 'The flag opens at 20'}</small>`; case 'crayon': return `🖍️ ${m.got} of 3 crayons<small>${m.got >= 3 ? 'Take them to the house' : 'Do not touch the scribbles'}</small>`; default: return `⭐ ${m.got} of 6${m.flame > 0 ? `<small>🔥 ${'▮'.repeat(Math.ceil(m.flame * 8))}</small>` : '<small>Fetch a flame from the fire</small>'}`; }
}
const close = (g: Game, e: Entity, r: number) => Math.hypot(e.x - g.player.x, e.y - g.player.y) < r;
function update(g: Game, dt: number) {
    const m = g.mini!, p = g.player, es = g.level.entities; if (m.over) { if ((m.over -= dt) <= 0) leave(g, true); return; }
    if (m.art === 'ink') {
        for (const e of es) {
            if (e.look !== 'seal') continue; if (e.asleep && close(g, e, 190) && !es.some(o => o.look === 'seal' && o.awake)) { e.asleep = false; e.awake = true; audio.play('dark'); g.fx.kick(5); for (let i = 0; i < 2 + Math.floor((m.got + 1) / 2); i++) { const a = i * 2.3 + e.n, s = g.level.freeSpot(e.x + Math.cos(a) * 130, e.y + Math.sin(a) * 130), q = g.level.makeEnemy(s.x, s.y, pick(['Skeleton', 'Wraith', 'Ghoul', 'Goblin'])); Object.assign(q, { awake: true, disguised: false, summoned: true, hp: q.hp! * 0.75, maxHp: q.maxHp! * 0.75 }); es.push(q); g.fx.burst('implode', s.x, s.y, '#20202a', 0.5, { r: 80 }); g.fx.spray(s.x, s.y, '#1a1a24', 26, 260, { glow: false }); } }
            if (e.awake && !g.foes.length) { e.awake = false; e.open = true; audio.play('star'); } if (e.open && close(g, e, 60)) { e.dead = true; m.got++; audio.play('boon'); g.fx.burst('level', e.x, e.y, '#e8433f', 1); g.fx.spray(e.x, e.y, '#e8433f', 30, 260); g.roster.forEach(c => c.heal(c.maxHp * 0.3)); if (m.got >= SEALS.length) win(g); }
        }
    } else if (m.art === 'pixel') {
        m.t -= dt; for (const e of es) {
            if (e.look === 'pixel-coin' && close(g, e, 46)) { e.dead = true; m.got++; audio.play('coin'); g.fx.text(e.x, e.y, '+1', '#ffe27a', 17, 60); if (m.got === COINS) { audio.play('star'); g.fx.text(p.x, p.y, 'FLAG OPEN', '#7dff9a', 24, 120); } }
            else if (e.look === 'pixel-blob') { const a = g.time * 1.5 + e.seed; e.x = e.ox + Math.sin(a) * e.r; e.y = e.oy + Math.sin(a * 2) * e.r * 0.5; if (close(g, e, 46)) { if (p.dashTimer > 0) { e.dead = true; m.got += 2; audio.play('break'); g.fx.text(e.x, e.y, '+2', '#7dff9a', 22, 80); g.fx.spray(e.x, e.y, '#ff5a8a', 18, 260, { glow: false }); } else if (p.invuln <= 0) { p.invuln = 1.4; const n = Math.min(3, m.got); m.got -= n; audio.play('hurt'); g.fx.kick(6); g.fx.text(p.x, p.y, n ? `-${n}` : 'Ow', '#ff8a8a', 22, 90); for (let i = 0; i < n; i++) { const s = g.level.freeSpot(p.x + Math.cos(i * 2.1) * 120, p.y + Math.sin(i * 2.1) * 120); es.push(thing(s.x, s.y, 'pixel-coin', { seed: i })); } } } }
            else if (e.look === 'pixel-flag' && close(g, e, 60) && m.got >= COINS) { e.up = true; win(g); }
        }
        if (m.t <= 0 && !m.over) leave(g, false, 'GAME OVER. Insert coin');
    } else if (m.art === 'crayon') {
        for (const e of es) {
            if (e.look === 'crayon' && close(g, e, 52)) { e.dead = true; m.got++; m.home = { x: e.x, y: e.y }; audio.play('boon'); g.fx.spray(e.x, e.y, e.col, 40, 320); g.fx.burst('shockwave', e.x, e.y, e.col, 0.8, { r: 320 }); g.fx.text(e.x, e.y, `${e.id}!`, e.col, 26, 110); }
            else if (e.look === 'scribble') {
                const d = Math.hypot(p.x - e.x, p.y - e.y), far = Math.hypot(e.x - e.ox, e.y - e.oy); e.mad = d < 250 && far < 430 && p.invuln <= 0; const a = e.mad ? Math.atan2(p.y - e.y, p.x - e.x) : far > 190 ? Math.atan2(e.oy - e.y, e.ox - e.x) : e.a += (Math.random() - 0.5) * dt * 7, v = e.mad ? 205 + m.got * 16 : 85; if (!g.level.move(e, Math.cos(a) * v * dt, Math.sin(a) * v * dt, 18)) e.a += 1.7;
                if (d < 40 && p.invuln <= 0) { const h = m.home || { x: g.level.spawnX, y: g.level.spawnY }; audio.play('hurt'); g.fx.spray(p.x, p.y, '#3a3040', 24, 260, { glow: false }); g.fx.text(p.x, p.y, pick(['SCRIBBLED', 'no', 'you are crossed out']), '#5a4a5a', 24, 110); p.x = h.x; p.y = h.y; p.invuln = 2.4; g.fx.burst('implode', h.x, h.y, '#8a7a9a', 0.5, { r: 90 }); }
            } else if (e.look === 'crayon-kid') { e.sayTimer = Math.max(0, (e.sayTimer || 0) - dt); if (m.got >= 3 && close(g, e, 130)) { e.say = 'you can live here if you want'; e.sayTimer = 4; win(g); } else if (!e.sayTimer && close(g, e, 190)) { e.say = ['they took my colors', 'one more. no. two more', 'the scribbels are scared of tidy people', 'hurry it is nearly bedtime'][Math.min(3, m.got + (e.told ? 1 : 0))]; e.sayTimer = 4.2; e.told = true; } }
        }
    } else {
        const C0 = 20.5 * TILE; for (const q of m.gusts) { q.a += q.v * dt; q.x = C0 + Math.cos(q.a) * q.r * TILE; q.y = C0 + Math.sin(q.a) * q.r * TILE; if (m.flame > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 105) { m.flame -= dt * 0.42; p.x += Math.cos(q.a + 1.57 * Math.sign(q.v)) * 60 * dt; if (Math.random() < dt * 20) g.fx.spray(p.x, p.y, '#ffb35a', 2, 200); } }
        if (m.flame > 0 && (m.flame -= dt * 0.085) <= 0) { m.flame = 0; audio.play('deny'); g.fx.text(p.x, p.y, 'Out. Back to the fire', '#b8c8ff', 17, 110); }
        for (const e of es) { if (e.look === 'oil-fire' && m.flame < 0.95 && close(g, e, 92)) { if (m.flame <= 0.05) { audio.play('boom', 0.25); g.fx.spray(e.x, e.y, '#ffb35a', 20, 200); } m.flame = 1; } else if (e.look === 'oil-star' && !e.lit && m.flame > 0 && close(g, e, 70)) { e.lit = g.time; e.markCol = '#ffe27a'; m.got++; m.flame = 0; audio.play('wish'); g.fx.burst('level', e.x, e.y, '#ffe27a', 1.2); g.fx.spray(e.x, e.y, '#ffe27a', 40, 320); if (m.got >= 6) win(g); } }
    }
}
function win(g: Game) { const m = g.mini!; if (m.over) return; m.over = 2.2; audio.play('victory'); g.player.invuln = 4; g.fx.burst('ult', g.player.x, g.player.y, '#ffe9c0', 1.4); g.ui.toast(paintingById(m.art).name, 'big', 'Finished'); }
function leave(g: Game, won: boolean, why = '') {
    const m = g.mini; if (!m || !g.trial) return; const p = paintingById(m.art), coins = m.art === 'pixel' ? m.got : 0; g.mini = null; g.level.bossAlive = false; leaveRift(g); g.ui.homeButton(); if (!won) { if (why) g.ui.toast(why, 'big', 'The picture is still wet. Try again whenever you like'); return; }
    const first = !g.isSandbox && !profile.canvases.includes(p.id); g.ui.toast(p.name, 'big', p.won); if (g.isSandbox) return;
    if (first) { profile.canvases.push(p.id); profile.home.own[`art-${p.id}`] = 1; g.gainEmbers(15); const f = furnitureById(`art-${p.id}`); g.fx.after(3.4, () => g.ui.toast(`${f.icon} ${f.name}`, '', `For your wall. ${PAINTINGS[profile.canvases.length] ? 'There is another one behind it on the easel' : 'That was the last canvas'}`)); saveProfile(); }
    else if ((g.townUsed[`art:${p.id}`] ?? -1) < g.run.bosses) { g.gainEmbers(3); for (let i = 0; i < 3; i++) stow(g, pick(PLANTS).id); } g.townUsed[`art:${p.id}`] = g.run.bosses; g.dropGold(g.player.x, g.player.y, 30 + coins * 4 + g.currentDepth * 20);
}
