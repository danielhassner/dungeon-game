import { BIOME_DB, ELITES, ENEMY_DB, floorHp, isBossDepth, bossFor } from '../data/world';
import { ITEM_POOL, byType, getRandomLoot, getRandomSpellbook, goldPile } from '../data/items';
import { STARTER_GEAR } from '../data/companions';
import type { Entity } from './entity';
import { TILE, clamp, pick, rand } from './iso';

export const FLOOR = 0, WALL = 1, DOOR = 2, OPEN_DOOR = 3;

interface Room { x: number; y: number; w: number; h: number; cx: number; cy: number; }

export interface LevelOptions {
    sandbox?: boolean;
    /** Supplies a wanderer to rescue, if any are left. */
    companion?: () => any | null;
}

export class Level {
    width: number; height: number; depth: number;
    tiles: number[][]; fog: number[][]; biomeMap: string[][];
    /** Smoothed visibility 0..1 used for fading tiles in and out. */
    vis: Float32Array;
    entities: Entity[] = [];
    torches: { x: number; y: number; face: 'l' | 'r'; seed: number }[] = [];
    decals: { x: number; y: number; r: number; color: string; rot: number }[] = [];
    pins: { x: number; y: number }[] = [];
    spawnX = 0; spawnY = 0;
    rooms: Room[] = [];
    hasVault = false;
    bossAlive = false;
    /** Steps to the player from each tile. Enemies walk downhill on this to path around walls. */
    flow: Int16Array; private flowKey = -1; private fogKey = -1;

    constructor(depth: number, opts: LevelOptions = {}, empty = false, size = 44 + Math.min(depth * 2, 24)) {
        this.depth = depth;
        this.width = this.height = size;
        this.tiles = Array.from({ length: size }, () => Array(size).fill(WALL));
        this.fog = Array.from({ length: size }, () => Array(size).fill(0));
        this.biomeMap = Array.from({ length: size }, () => Array(size).fill('crypt'));
        this.vis = new Float32Array(size * size);
        this.flow = new Int16Array(size * size).fill(-1);
        if (!empty) this.generate(opts);
    }

    // ── Queries ────────────────────────────────────────────────────────────
    inBounds(tx: number, ty: number) { return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height; }
    tileAt(x: number, y: number) { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return this.inBounds(tx, ty) ? this.tiles[ty][tx] : WALL; }
    fogAt(x: number, y: number) { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return this.inBounds(tx, ty) ? this.fog[ty][tx] : 0; }
    biomeAt(x: number, y: number) { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return BIOME_DB[this.inBounds(tx, ty) ? this.biomeMap[ty][tx] : 'crypt']; }
    solid(tx: number, ty: number) { return !this.inBounds(tx, ty) || this.tiles[ty][tx] === WALL || this.tiles[ty][tx] === DOOR; }
    isWall(x: number, y: number) { return this.solid(Math.floor(x / TILE), Math.floor(y / TILE)); }
    blocked(x: number, y: number, r: number) { return this.isWall(x - r, y - r) || this.isWall(x + r, y - r) || this.isWall(x - r, y + r) || this.isWall(x + r, y + r); }

    /** Moves something, sliding along walls. Safe for big knockbacks: it can never end up inside a wall. */
    move(e: { x: number; y: number }, dx: number, dy: number, r = 16) {
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 14));
        let moved = false;
        for (let i = 0; i < steps; i++) {
            const nx = e.x + dx / steps, ny = e.y + dy / steps;
            if (!this.blocked(nx, e.y, r)) { e.x = nx; moved = true; }
            if (!this.blocked(e.x, ny, r)) { e.y = ny; moved = true; }
        }
        return moved;
    }
    /** Like move, but nudges a walker sideways into a doorway they only just missed. */
    walk(e: { x: number; y: number }, dx: number, dy: number, r = 16) {
        const x0 = e.x, y0 = e.y; this.move(e, dx, dy, r);
        const want = Math.hypot(dx, dy); if (!want || Math.hypot(e.x - x0, e.y - y0) > want * 0.3) return;
        const ux = dx / want, uy = dy / want;
        for (let o = 4; o <= 34; o += 5) for (const s of [1, -1]) {
            const nx = e.x - uy * o * s, ny = e.y + ux * o * s;
            if (this.blocked(nx, ny, r) || this.blocked(nx + ux * 14, ny + uy * 14, r)) continue;
            this.move(e, -uy * s * Math.min(want, o), ux * s * Math.min(want, o), r); return;
        }
    }
    lineOfSight(ax: number, ay: number, bx: number, by: number) {
        const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 14);
        for (let i = 1; i < n; i++) if (this.isWall(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
        return true;
    }
    /** Nearest open spot to a point, searching outwards. */
    freeSpot(x: number, y: number, r = 18) {
        if (!this.blocked(x, y, r)) return { x, y };
        for (let d = 16; d < 420; d += 16) for (let a = 0; a < 12; a++) {
            const nx = x + Math.cos(a * Math.PI / 6) * d, ny = y + Math.sin(a * Math.PI / 6) * d;
            if (!this.blocked(nx, ny, r)) return { x: nx, y: ny };
        }
        return { x: this.spawnX, y: this.spawnY };
    }

    // ── Per-frame helpers ──────────────────────────────────────────────────
    updateFog(px: number, py: number, viewDist = 11) {
        const key = Math.floor(px / 16) * 100000 + Math.floor(py / 16) + viewDist * 1e10;
        if (key === this.fogKey) return;
        this.fogKey = key;
        for (const row of this.fog) for (let x = 0; x < row.length; x++) if (row[x] === 2) row[x] = 1;
        for (let i = 0; i < 200; i++) {
            const a = (i / 200) * Math.PI * 2, c = Math.cos(a) * 24, s = Math.sin(a) * 24;
            let x = px, y = py;
            for (let d = 0; d < viewDist * TILE; d += 24) {
                const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
                if (!this.inBounds(tx, ty)) break;
                this.fog[ty][tx] = 2;
                if (this.solid(tx, ty)) break;
                x += c; y += s;
            }
        }
        // Reveal the walls next to every visible floor tile so corners have no holes.
        const vis: [number, number][] = [];
        for (let y = 1; y < this.height - 1; y++) for (let x = 1; x < this.width - 1; x++) if (this.fog[y][x] === 2 && !this.solid(x, y)) vis.push([x, y]);
        for (const [x, y] of vis) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.solid(x + dx, y + dy)) this.fog[y + dy][x + dx] = 2;
    }
    updateFlow(px: number, py: number) {
        const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE), key = ty * this.width + tx;
        if (key === this.flowKey || !this.inBounds(tx, ty)) return;
        this.flowKey = key;
        this.flood(tx, ty, this.flow);
    }
    invalidate() { this.flowKey = -1; this.fogKey = -1; }
    /** Breadth-first walking distance from a tile. -1 means unreachable. */
    flood(tx: number, ty: number, out: Int16Array = new Int16Array(this.width * this.height), doors = false) {
        out.fill(-1);
        const w = this.width, q = [ty * w + tx];
        out[q[0]] = 0;
        for (let i = 0; i < q.length; i++) {
            const c = q[i], x = c % w, y = (c / w) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx, ny = y + dy, n = ny * w + nx;
                if (!this.inBounds(nx, ny) || out[n] !== -1) continue;
                if (doors ? this.tiles[ny][nx] === WALL : this.solid(nx, ny)) continue;
                out[n] = out[c] + 1; q.push(n);
            }
        }
        return out;
    }
    /** Direction to walk to get closer to the player, following corridors. */
    flowDir(x: number, y: number): number | null {
        const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
        let best = this.inBounds(tx, ty) ? this.flow[ty * this.width + tx] : -1, bx = 0, by = 0, found = false;
        if (best < 0) best = 9999;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if ((!dx && !dy) || this.solid(tx + dx, ty + dy)) continue;
            if (dx && dy && (this.solid(tx + dx, ty) || this.solid(tx, ty + dy))) continue;
            const f = this.flow[(ty + dy) * this.width + tx + dx];
            if (f >= 0 && f < best) { best = f; bx = dx; by = dy; found = true; }
        }
        return found ? Math.atan2((ty + by + 0.5) * TILE - y, (tx + bx + 0.5) * TILE - x) : null;
    }

    // ── Generation ─────────────────────────────────────────────────────────
    private carve(x: number, y: number) { if (x > 0 && y > 0 && x < this.width - 1 && y < this.height - 1) this.tiles[y][x] = FLOOR; }

    private generate(opts: LevelOptions) {
        const d = this.depth, W = this.width, H = this.height, boss = isBossDepth(d);
        this.generateBiomes(boss ? bossFor(d).biome : null);

        // 1. Rooms: a mix of halls and rounded caverns.
        const want = 9 + Math.min(d, 7);
        for (let tries = 0; tries < 400 && this.rooms.length < want; tries++) {
            const arena = boss && this.rooms.length === 0;
            const w = arena ? 13 : 5 + Math.floor(Math.random() * 6), h = arena ? 13 : 5 + Math.floor(Math.random() * 6);
            const x = 2 + Math.floor(Math.random() * (W - w - 4)), y = 2 + Math.floor(Math.random() * (H - h - 4));
            if (this.rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
            this.rooms.push({ x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2) });
            const cave = !arena && Math.random() < 0.45;
            for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) {
                const nx = (tx + 0.5 - x) / w * 2 - 1, ny = (ty + 0.5 - y) / h * 2 - 1;
                if (cave && nx * nx + ny * ny > 0.95 + Math.random() * 0.4) continue;
                if (arena && nx * nx + ny * ny > 1.25) continue;
                this.carve(tx, ty);
            }
            if (!arena && !cave && w >= 7 && h >= 7 && Math.random() < 0.7) // Pillars
                for (const [px, py] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) this.tiles[py][px] = WALL;
        }

        // 2. Corridors: join everything with the shortest tree, then add a few loops.
        const joined = [this.rooms[0]], left = this.rooms.slice(1);
        while (left.length) {
            let best = Infinity, a = joined[0], bi = 0;
            for (const j of joined) left.forEach((l, i) => { const dd = Math.abs(j.cx - l.cx) + Math.abs(j.cy - l.cy); if (dd < best) { best = dd; a = j; bi = i; } });
            const b = left.splice(bi, 1)[0];
            this.corridor(a, b); joined.push(b);
        }
        for (let i = 0; i < 3; i++) this.corridor(pick(this.rooms), pick(this.rooms));

        // 3. Start and exit: the exit is always the room furthest from where you arrive.
        let exit = this.rooms[0], start: Room;
        if (boss) {
            const f = this.flood(exit.cx, exit.cy);
            start = this.rooms.slice(1).reduce((m, r) => f[r.cy * W + r.cx] > f[m.cy * W + m.cx] ? r : m);
        } else {
            start = pick(this.rooms);
            const f = this.flood(start.cx, start.cy);
            exit = this.rooms.reduce((m, r) => f[r.cy * W + r.cx] > f[m.cy * W + m.cx] ? r : m);
        }
        this.spawnX = (start.cx + 0.5) * TILE; this.spawnY = (start.cy + 0.5) * TILE;
        if (d > 1) this.entities.push({ x: this.spawnX, y: this.spawnY, type: 'stairs-up', dead: false });
        this.entities.push({ x: (exit.cx + 0.5) * TILE, y: (exit.cy + 0.5) * TILE, type: 'stairs-down', dead: false });

        if (d > 1 && Math.random() < 0.6) this.placeVault();
        if (boss) this.placeBoss(exit);
        this.populate(start, exit, opts, boss);
        this.placeTorches();
    }

    private generateBiomes(bossBiome: string | null) {
        const keys = Object.keys(BIOME_DB), centers = Array.from({ length: 3 + Math.floor(Math.random() * 3) }, () => ({
            x: Math.random() * this.width, y: Math.random() * this.height, b: bossBiome && Math.random() < 0.7 ? bossBiome : pick(keys)
        }));
        // Wavy borders instead of per-tile noise, so regions stay in one piece.
        const p = Math.random() * 9;
        for (let y = 0; y < this.height; y++) for (let x = 0; x < this.width; x++) {
            const wx = x + Math.sin(y * 0.45 + p) * 2.2, wy = y + Math.cos(x * 0.4 + p) * 2.2;
            this.biomeMap[y][x] = centers.reduce((m, c) => Math.hypot(wx - c.x, wy - c.y) < Math.hypot(wx - m.x, wy - m.y) ? c : m).b;
        }
    }

    private corridor(a: Room, b: Room) {
        if (a === b) return;
        let x = a.cx, y = a.cy;
        const wide = Math.random() < 0.75, xFirst = Math.random() < 0.5;
        const dig = () => { this.carve(x, y); if (wide) { this.carve(x + 1, y); this.carve(x, y + 1); this.carve(x + 1, y + 1); } };
        const goX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); dig(); } };
        const goY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); dig(); } };
        if (xFirst) { goX(); goY(); } else { goY(); goX(); }
    }

    /** A sealed 3x3 treasure room dug out of solid rock, with one locked door. */
    private placeVault() {
        for (let t = 0; t < 400; t++) {
            const vx = 4 + Math.floor(Math.random() * (this.width - 8)), vy = 4 + Math.floor(Math.random() * (this.height - 9));
            let solid = true;
            for (let y = vy - 2; y <= vy + 3 && solid; y++) for (let x = vx - 2; x <= vx + 2; x++) if (this.tiles[y][x] !== WALL) { solid = false; break; }
            if (!solid) continue;
            // Tunnel from the doorstep to the closest floor without touching the vault walls.
            const w = this.width, from = (vy + 3) * w + vx, prev = new Map<number, number>([[from, -1]]), q = [from];
            let end = -1;
            for (let i = 0; i < q.length && end < 0; i++) {
                const c = q[i], cx = c % w, cy = (c / w) | 0;
                if (this.tiles[cy][cx] === FLOOR) { end = c; break; }
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nx = cx + dx, ny = cy + dy, n = ny * w + nx;
                    if (nx < 1 || ny < 1 || nx >= this.width - 1 || ny >= this.height - 1 || prev.has(n)) continue;
                    if (Math.abs(nx - vx) <= 2 && Math.abs(ny - vy) <= 2) continue;
                    prev.set(n, c); q.push(n);
                }
            }
            if (end < 0) continue;
            for (let c = end; c !== -1; c = prev.get(c)!) this.tiles[(c / w) | 0][c % w] = FLOOR;
            for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { this.tiles[vy + y][vx + x] = FLOOR; this.biomeMap[vy + y][vx + x] = 'golden'; }
            this.tiles[vy + 2][vx] = DOOR;
            const at = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
            this.entities.push({ ...at(vx, vy - 1), type: 'chest', isSpecial: true, inventory: [...getRandomLoot(this.depth, 900 + this.depth * 120, 3, false, 1), getRandomSpellbook()], dead: false });
            for (const s of [-1, 1]) this.entities.push({ ...at(vx + s, vy - 1), type: 'chest', inventory: getRandomLoot(this.depth, 500 + this.depth * 80, 2), dead: false });
            this.hasVault = true;
            return;
        }
    }

    makeEnemy(x: number, y: number, eType: string, elite?: string): Entity {
        const def = ENEMY_DB[eType] || ENEMY_DB['Skeleton'], el = elite ? ELITES[elite] : null;
        const hp = Math.round(floorHp(this.depth) * def.hp * (el?.hp || 1));
        return { x, y, type: 'enemy', enemyType: eType, hp, maxHp: hp, dead: false, baseColor: def.color, size: def.size * (el ? 1.18 : 1), elite, abilityCd: rand(1.5, 4), attackCd: rand(0, 1), disguised: eType === 'Mimic' && !elite };
    }

    private placeBoss(room: Room) {
        const b = bossFor(this.depth), index = this.depth / 3 - 1, again = Math.floor(index / 4);
        const hp = Math.round(floorHp(this.depth) * b.hp * 2.2 * (1 + again * 0.5));
        this.bossAlive = true;
        this.entities.push({ x: (room.cx + 0.5) * TILE, y: (room.cy - 1.5) * TILE, type: 'enemy', enemyType: b.name, boss: index % 4, hp, maxHp: hp, dead: false, baseColor: b.color, size: b.size, abilityCd: 2.5, attackCd: 1, homeX: (room.cx + 0.5) * TILE, homeY: (room.cy + 0.5) * TILE });
    }

    private populate(start: Room, exit: Room, opts: LevelOptions, boss: boolean) {
        const d = this.depth, reach = this.flood(start.cx, start.cy), taken = new Set<number>();
        const spot = (r: Room, edge = false) => {
            for (let t = 0; t < 60; t++) {
                const x = r.x + Math.floor(Math.random() * r.w), y = r.y + Math.floor(Math.random() * r.h), k = y * this.width + x;
                if (this.tiles[y][x] !== FLOOR || taken.has(k) || reach[k] < 0) continue;
                if (Math.abs(x - start.cx) + Math.abs(y - start.cy) < 2 || Math.abs(x - exit.cx) + Math.abs(y - exit.cy) < 2) continue;
                if (edge && !this.solid(x - 1, y) && !this.solid(x + 1, y) && !this.solid(x, y - 1) && !this.solid(x, y + 1)) continue;
                taken.add(k);
                return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, tx: x, ty: y };
            }
            return null;
        };
        const others = this.rooms.filter(r => r !== start && !(boss && r === exit));
        const shuffled = [...others].sort(() => Math.random() - 0.5);

        // Merchant, rescued wanderer, shrine and fountain each get their own room where possible.
        const shop = shuffled[0] || start, ms = spot(shop) || { tx: start.cx + 1, ty: start.cy };
        this.spawnMerchant(ms.tx, ms.ty, opts.sandbox);
        if (d > 1 && opts.companion && Math.random() < 0.75) {
            const c = opts.companion(), s = c && spot(shuffled[1] || shop);
            if (c && s) this.entities.push({ ...c, x: s.x, y: s.y });
        }
        if (Math.random() < 0.65) { const s = spot(shuffled[2] || shop); if (s) this.entities.push({ x: s.x, y: s.y, type: 'shrine', dead: false }); }
        if (boss || Math.random() < 0.45) { const s = spot(boss ? start : shuffled[3] || shop); if (s) this.entities.push({ x: s.x, y: s.y, type: 'fountain', dead: false }); }

        // Monsters come in packs that suit the local biome.
        const budget = Math.min(9 + d * 2, 34);
        let count = 0;
        for (let i = 0; count < budget && i < 60; i++) {
            const r = shuffled[i % shuffled.length];
            if (r === shop && i < shuffled.length) continue;
            const pool = [...BIOME_DB[this.biomeMap[r.cy][r.cx]].enemyPool];
            if (d > 3) pool.push('Ogre');
            if (d > 5) pool.push('Wraith');
            if (d > 8) pool.push('Lich', 'Ghoul');
            const lead = pick(pool), swarm = lead === 'Plague Rat' ? 2 : 0, n = 1 + swarm + Math.floor(Math.random() * (2 + Math.min(2, d / 4)));
            for (let k = 0; k < n && count < budget; k++) {
                const s = spot(r); if (!s) break;
                const elite = Math.random() < clamp(0.03 + d * 0.012, 0, 0.18) ? pick(Object.keys(ELITES)) : undefined;
                this.entities.push(this.makeEnemy(s.x, s.y, k === 0 || Math.random() < 0.6 ? lead : pick(pool), elite));
                count++;
            }
        }
        // The vault key is always on this floor, in the hands of something that will fight for it.
        if (this.hasVault) {
            const foes = this.entities.filter(e => e.type === 'enemy' && !e.boss && e.boss !== 0 && !e.disguised);
            if (foes.length) pick(foes).carriesKey = true;
            else { const s = spot(shop); if (s) this.entities.push({ x: s.x, y: s.y, type: 'item_drop', item: { ...ITEM_POOL['vault_key'] }, dead: false }); }
        }

        for (let i = 0; i < 4 + Math.min(3, Math.floor(d / 3)); i++) { const s = spot(pick(others.length ? others : [start]), true); if (s) this.entities.push({ x: s.x, y: s.y, type: 'chest', inventory: [goldPile(Math.round((25 + Math.random() * 45) * (1 + d * 0.3))), ...getRandomLoot(d, 500 + d * 60)], dead: false }); }
        for (let i = 0; i < 14 + d; i++) { const s = spot(pick(this.rooms), true); if (s) this.entities.push({ x: s.x, y: s.y, type: 'barrel', hp: 1, maxHp: 1, dead: false, explosive: Math.random() < 0.2 }); }
        for (let i = 0; i < Math.min(2 + d, 10); i++) {
            const r = pick(others.length ? others : [start]), s = r !== shop && spot(r);
            if (s) this.entities.push({ x: s.x, y: s.y, type: 'spikes', dead: false, phase: Math.random() * 3 });
        }
    }

    private placeTorches() {
        for (let y = 1; y < this.height - 1; y++) for (let x = 1; x < this.width - 1; x++) {
            if (this.tiles[y][x] !== WALL) continue;
            const l = this.tiles[y + 1][x] === FLOOR, r = this.tiles[y][x + 1] === FLOOR;
            if ((!l && !r) || Math.random() > 0.22) continue;
            if (this.torches.some(t => Math.abs(t.x - x) + Math.abs(t.y - y) < 5)) continue;
            this.torches.push({ x, y, face: l ? 'l' : 'r', seed: Math.random() * 9 });
        }
    }

    spawnMerchant(rx: number, ry: number, sandbox = false) {
        const stock = getRandomLoot(this.depth + 1, 1200 + this.depth * 150, 8, sandbox);
        if (Math.random() < 0.7) stock.push(getRandomSpellbook(sandbox));
        stock.push({ ...ITEM_POOL['health_potion'] }, { ...ITEM_POOL['health_potion'] }, { ...ITEM_POOL['mana_potion'] });
        this.entities.push({ x: (rx + 0.5) * TILE, y: (ry + 0.5) * TILE, type: 'npc', name: 'Merchant', inventory: stock.sort(byType), dead: false });
    }
    spawnGodMerchant() {
        if (this.entities.some(e => e.god)) return;
        const s = this.freeSpot(this.spawnX + 110, this.spawnY);
        this.entities.push({ x: s.x, y: s.y, type: 'npc', name: 'God Merchant', god: true, inventory: Level.godStock(), dead: false });
    }
    static godStock() { return Object.values(ITEM_POOL).filter(it => it.id !== 'start_dagger').sort(byType); }

    // ── Saving ─────────────────────────────────────────────────────────────
    serialize() {
        const biomes = Object.keys(BIOME_DB), rows = (g: number[][]) => g.map(r => r.join('')).join('');
        return {
            depth: this.depth, size: this.width, tiles: rows(this.tiles), fog: rows(this.fog).replace(/2/g, '1'),
            biomes: this.biomeMap.map(r => r.map(b => biomes.indexOf(b).toString(36)).join('')).join(''),
            entities: this.entities.filter(e => !e.dead && e.type !== 'mirror_image').map(e => e.god ? { ...e, inventory: [] } : Object.fromEntries(Object.entries(e).filter(([, v]) => typeof v !== 'object' || v === null || Array.isArray(v) || v.id || v.weapon !== undefined))),
            torches: this.torches, pins: this.pins, spawn: [this.spawnX, this.spawnY], hasVault: this.hasVault, bossAlive: this.bossAlive
        };
    }
    static deserialize(s: any) {
        const l = new Level(s.depth, {}, true, s.size), biomes = Object.keys(BIOME_DB), n = s.size;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const i = y * n + x;
            l.tiles[y][x] = +s.tiles[i]; l.fog[y][x] = +s.fog[i]; l.biomeMap[y][x] = biomes[parseInt(s.biomes[i], 36)] || 'crypt';
        }
        l.entities = s.entities.map((e: any) => e.god ? { ...e, inventory: Level.godStock() } : e);
        l.torches = s.torches; l.pins = s.pins || []; [l.spawnX, l.spawnY] = s.spawn; l.hasVault = s.hasVault; l.bossAlive = s.bossAlive;
        return l;
    }
}

export function starterGear(role: string) {
    const g = STARTER_GEAR[role];
    const empty = { helmet: null, chestplate: null, leggings: null, boots: null, weapon: null };
    return g ? { equipment: { ...empty, ...g.equipment }, inventory: g.inventory.map(i => ({ ...i })) } : { equipment: empty, inventory: [] };
}
