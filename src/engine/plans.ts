import { PLANS, type PlanId } from '../data/depths';
import { bossIndex, pace } from '../data/world';
import { AIR, FLOOR, WALL, type Level } from './Level';
import { pick, tileHash } from './iso';
import { rnd } from './rng';

/** How a floor is put together before anything moves in: its rooms, the gaps between them and the ways across. */
export interface Room { x: number; y: number; w: number; h: number; cx: number; cy: number; shape?: Shape; }
export type Shape = 'hall' | 'cave' | 'round' | 'octagon' | 'cross' | 'ell' | 'ring' | 'columns' | 'niches' | 'arena';
const room = (x: number, y: number, w: number, h: number, shape: Shape): Room => ({ x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2), shape });
const inner = (l: Level, x: number, y: number) => x > 0 && y > 0 && x < l.width - 1 && y < l.height - 1;
const dig = (l: Level, x: number, y: number, t = FLOOR) => { if (inner(l, x, y)) l.tiles[y][x] = t; };

/** Cuts one room out of the rock. The middle is always somewhere you can stand. */
export function carveRoom(l: Level, r: Room, sky = false) {
    const { x, y, w, h, shape } = r, sx = rnd() < 0.5 ? 1 : -1, sy = rnd() < 0.5 ? 1 : -1, hole = Math.max(1.1, Math.min(w, h) * 0.21), open = rnd() < 0.6;
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) {
        const nx = (tx + 0.5 - x) / w * 2 - 1, ny = (ty + 0.5 - y) / h * 2 - 1, d = nx * nx + ny * ny, ax = Math.abs(nx), ay = Math.abs(ny), ix = tx - x, iy = ty - y; let t = FLOOR;
        switch (shape) {
            case 'cave': if (d > 0.95 + rnd() * 0.4) t = WALL; break;
            case 'round': if (d > 1.06) t = WALL; break;
            case 'arena': if (d > 1.25) t = sky ? AIR : WALL; break;
            case 'octagon': if (ax + ay > 1.48) t = WALL; break;
            case 'cross': if (ax > 0.45 && ay > 0.45) t = WALL; break;
            case 'ell': if (nx * sx > 0.16 && ny * sy > 0.16) t = WALL; break;
            case 'ring': if (Math.hypot(tx + 0.5 - x - w / 2, ty + 0.5 - y - h / 2) < hole) t = open ? AIR : WALL; break;
            case 'columns': if (ix % 3 === 1 && iy % 3 === 1 && ix < w - 1 && iy < h - 1 && (Math.abs(tx - r.cx) > 1 || Math.abs(ty - r.cy) > 1)) t = WALL; break;
            case 'niches': if ((ix === 0 || ix === w - 1) && iy % 2 || (iy === 0 || iy === h - 1) && ix % 2) t = WALL; break;
        }
        if (t !== WALL) dig(l, tx, ty, t);
    }
    // A ring has nothing in the middle, so its heart is on the way round.
    if (shape === 'ring') r.cy = y + (sy > 0 ? 0 : h - 1); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) if (shape !== 'ring' || !a && !b) dig(l, r.cx + a, r.cy + b);
    if (shape === 'hall' && w >= 7 && h >= 7 && rnd() < 0.7) for (const [px, py] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) l.tiles[py][px] = WALL;
}
const clash = (l: Level, x: number, y: number, w: number, h: number, gap = 2) => x < 2 || y < 2 || x + w > l.width - 2 || y + h > l.height - 2 || l.rooms.some(r => x < r.x + r.w + gap && x + w + gap > r.x && y < r.y + r.h + gap && y + h + gap > r.y);
function put(l: Level, x: number, y: number, w: number, h: number, shape: Shape, sky = false, gap = 2) { if (clash(l, x, y, w, h, gap)) return null; const r = room(x, y, w, h, shape); l.rooms.push(r); carveRoom(l, r, sky); return r; }
/** What a room of this size could be. */
function shapeFor(w: number, h: number, d: number): Shape {
    const bag: Shape[] = ['hall', 'hall', 'cave', 'cave', 'cave']; if (d > 1) { bag.push('round', 'octagon'); if (Math.min(w, h) >= 6) bag.push('niches', 'ell', 'octagon'); if (Math.min(w, h) >= 7) bag.push('cross', 'ring', 'columns', 'cross', 'ring'); } return pick(bag);
}

/** Guardians always get the same sort of stage, so you can learn it. */
function stage(l: Level, r: Room) {
    const i = bossIndex(l.depth), p = (x: number, y: number) => { if (l.tiles[r.cy + y]?.[r.cx + x] === FLOOR) l.tiles[r.cy + y][r.cx + x] = WALL; };
    if (i === 0) for (const a of [-4, 4]) for (const b of [-3, 3]) p(a, b); if (i === 2) for (const [x, y] of [[-4, 0], [-4, 1], [4, 0], [4, 1], [-2, 4], [2, 4], [-3, -3], [3, -3]]) p(x, y);
}

/** Chooses a plan for this floor. The first is always simple. */
export function choosePlan(l: Level, boss: boolean): PlanId {
    const d = l.depth, roll = rnd(); if (d < 2) return 'halls'; const ids = (Object.keys(PLANS) as PlanId[]).filter(id => PLANS[id].from <= d && !(boss && PLANS[id].big) && !(l.width < 44 && PLANS[id].big)), sum = ids.reduce((n, id) => n + PLANS[id].weight, 0); let at = roll * sum; for (const id of ids) if ((at -= PLANS[id].weight) < 0) return id; return 'halls';
}

/** Lays out the whole floor. Everything you can walk on afterwards is joined up. */
export function layout(l: Level, boss: boolean) {
    const d = l.depth, W = l.width, plan = l.plan = choosePlan(l, boss); let want = (9 + Math.min(d, 7)) * pace.rooms, lo = 5, hi = 10, only: Shape | null = null; const extra: [Room, Room][] = [];
    if (boss) for (let t = 0; t < 400 && !l.rooms.length; t++) { const r = put(l, 2 + Math.floor(rnd() * (W - 17)), 2 + Math.floor(rnd() * (W - 17)), 13, 13, 'arena', [3, 4].includes(bossIndex(d))); if (r) stage(l, r); }
    const mid = Math.floor(W / 2);
    if (plan === 'well') { const r = put(l, mid - 8, mid - 8, 17, 17, 'round'); if (r) { r.shape = 'ring'; for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const q = Math.hypot(x, y); if (q < 5.4) l.tiles[mid + y][mid + x] = AIR; } r.cx = mid; r.cy = mid - 7; } }
    if (plan === 'nave') {
        const long = Math.min(W - 14, 36), up = rnd() < 0.5, a = Math.floor((W - long) / 2), b = mid - 5, n = up ? put(l, b, a, 10, long, 'arena') : put(l, a, b, long, 10, 'arena');
        if (n) { for (let i = 0; i < long; i++) for (let k = 0; k < 10; k++) { const x = up ? b + k : a + i, y = up ? a + i : b + k; l.tiles[y][x] = (k === 2 || k === 7) && i % 4 === 2 && i < long - 2 ? WALL : FLOOR; } n.shape = 'columns'; n.cx = mid; n.cy = mid; for (let i = 2; i + 6 < long; i += 9) for (const s of [-8, 12]) { const r = up ? put(l, b + s, a + i, 6, 6, pick(['round', 'niches', 'octagon'])) : put(l, a + i, b + s, 6, 6, pick(['round', 'niches', 'octagon'])); if (r) extra.push([n, { ...n, cx: up ? n.cx : r.cx, cy: up ? r.cy : n.cy }], [{ ...n, cx: up ? n.cx : r.cx, cy: up ? r.cy : n.cy }, r]); } want = l.rooms.length + 4; }
    }
    if (plan === 'cloister') {
        const n = W >= 58 ? 5 : 4, pitch = Math.floor((W - 4) / n), s = pitch - 4, grid: (Room | null)[] = [], kind = pick<Shape>(['octagon', 'niches', 'cross', 'hall']), other = pick<Shape>(['round', 'ring', 'columns']);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) grid.push(rnd() < 0.14 ? null : put(l, 3 + x * pitch, 3 + y * pitch, s, s, (x + y) % 2 ? kind : s >= 7 ? other : 'round'));
        grid.forEach((r, i) => { for (const j of [i % n < n - 1 ? i + 1 : -1, i + n]) if (r && grid[j] && rnd() < 0.72) extra.push([r, grid[j]!]); }); want = l.rooms.length;
    }
    if (plan === 'warren') { want = (15 + Math.min(d, 7)) * pace.rooms; lo = 4; hi = 8; only = 'cave'; }
    for (let t = 0; t < 420 && l.rooms.length < want; t++) { const w = lo + Math.floor(rnd() * (hi - lo + 1)), h = lo + Math.floor(rnd() * (hi - lo + 1)); put(l, 2 + Math.floor(rnd() * (W - w - 4)), 2 + Math.floor(rnd() * (W - h - 4)), w, h, only || shapeFor(w, h, d), false, plan === 'warren' ? 1 : 2); }
    if (plan === 'chasm') {
        const flat = rnd() < 0.5, at = W * (0.36 + rnd() * 0.28), p = rnd() * 9, lean = (rnd() - 0.5) * 0.7, thick = 1.9 + rnd() * 1.1;
        for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const u = flat ? x : y, v = flat ? y : x, m = at + (u - W / 2) * lean + Math.sin(u * 0.24 + p) * 3 + Math.sin(u * 0.61 + p * 2) * 1.2; if (Math.abs(v - m) < thick + tileHash(x, y, 77) * 0.9 && l.tiles[y][x] === WALL) l.tiles[y][x] = AIR; }
    }
    // Everything is joined with the shortest tree, and then a few ways round are added.
    const joined = [l.rooms[0]], left = l.rooms.slice(1);
    while (left.length) { let best = Infinity, a = joined[0], bi = 0; for (const j of joined) left.forEach((o, i) => { const q = Math.abs(j.cx - o.cx) + Math.abs(j.cy - o.cy); if (q < best) { best = q; a = j; bi = i; } }); const b = left.splice(bi, 1)[0]; corridor(l, a, b, plan); joined.push(b); }
    for (const [a, b] of extra) corridor(l, a, b, plan); for (let i = plan === 'warren' ? 5 : 3; i > 0; i--) corridor(l, pick(l.rooms), pick(l.rooms), plan);
}

function corridor(l: Level, a: Room, b: Room, plan: PlanId) {
    if (a === b) return; let x = a.cx, y = a.cy; const wide = rnd() < (plan === 'nave' || plan === 'cloister' ? 1 : 0.75), xFirst = rnd() < 0.5, cut = () => { dig(l, x, y); if (wide) { dig(l, x + 1, y); dig(l, x, y + 1); dig(l, x + 1, y + 1); } };
    if (plan === 'warren') { for (let i = 0; i < 400 && (x !== b.cx || y !== b.cy); i++) { const h = rnd() < Math.abs(b.cx - x) / (Math.abs(b.cx - x) + Math.abs(b.cy - y)), stray = rnd() < 0.2 ? (rnd() < 0.5 ? 1 : -1) : 0; if (h) { x += Math.sign(b.cx - x); if (stray && y + stray > 2 && y + stray < l.height - 3) { cut(); y += stray; } } else { y += Math.sign(b.cy - y); if (stray && x + stray > 2 && x + stray < l.width - 3) { cut(); x += stray; } } cut(); } return; }
    const goX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); cut(); } }, goY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); cut(); } }; if (xFirst) { goX(); goY(); } else { goY(); goX(); }
}
/** Planks: floor with nothing on either side of it. 1 runs along x, 2 along y. */
export function bridge(l: Level, x: number, y: number) { const air = (a: number, b: number) => l.tiles[b]?.[a] === AIR; if (!l.plan || l.tiles[y][x] !== FLOOR) return 0; const near = (dx: number, dy: number) => air(x + dx, y + dy) || l.tiles[y + dy]?.[x + dx] === FLOOR && air(x + dx * 2, y + dy * 2), v = near(0, -1) && near(0, 1), h = near(-1, 0) && near(1, 0); return v && !h ? 1 : h && !v ? 2 : 0; }
