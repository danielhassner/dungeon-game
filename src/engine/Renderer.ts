import { weaponClass, MATERIAL_TIERS } from '../data/items';
import { BIOME_DB, BOSSES, ELITES, ENEMY_DB } from '../data/world';
import { alpha, drawGlow, shade } from '../render/color';
import { drawBarrel, drawChest, drawCorpse, drawFountain, drawHero, drawMerchant, drawMonster, drawShrine, type HeroLook, type Pose } from '../render/sprites';
import { FLOOR_VARIANTS, TILE_H, TILE_W, tileSet, WALL_VARIANTS } from '../render/tiles';
import type { Entity } from './entity';
import type { Game } from './Game';
import { clamp, COS, isoX, isoY, lerp, SQUASH, TILE, tileHash, WALL_H } from './iso';
import { DOOR, OPEN_DOOR } from './Level';
import { Player } from './Player';
import type { Projectile } from './Projectile';
import { keyLabel } from './binds';

const RARITY: Record<string, string> = { iron: '#9a9a9a', steel: '#d5dde6', mithril: '#5bc5db', dragon: '#ff5252' };
const ARMOR_TINT: Record<string, string> = { iron: '#77706a', steel: '#8f98a6', mithril: '#5c9fb0', dragon: '#8c3f46' };
const WEAPON_TINT: Record<string, string> = { Ancient: '#aab0ba', Imperial: '#d5dde6', Mithril: '#7fe0f2', Dragonglass: '#7a5cd6', Abyssal: '#4c7ad8', Relic: '#ffb84d', Celestial: '#ffe98a' };
const FONT = "'MedievalSharp', cursive";

const images = new Map<string, HTMLImageElement>();
const image = (src: string) => { let i = images.get(src); if (!i) { i = new Image(); i.src = src; images.set(src, i); } return i.complete && i.naturalWidth ? i : null; };

export function heroLook(p: Player): HeroLook {
    const w = p.equipment.weapon, mat = w ? Object.keys(MATERIAL_TIERS).find(m => w.name.startsWith(m)) : null;
    return { role: p.role, armor: p.equipment.chestplate ? ARMOR_TINT[p.equipment.chestplate.rarity] : '#7b6248', weapon: weaponClass(w).kind, weaponColor: mat ? WEAPON_TINT[mat] : '#b4b8c0', helm: !!p.equipment.helmet };
}

/** The first five floor variants are plain stone; the rest carry the biome's decoration and are used sparingly. */
const PLAIN = 5;
const floorVariant = (x: number, y: number) => { const h = tileHash(x, y); return h < 0.8 ? Math.floor(h / 0.8 * PLAIN) : PLAIN + Math.floor((h - 0.8) / 0.2 * (FLOOR_VARIANTS - PLAIN)); };

interface Item { d: number; k: number; x: number; y: number; ref: any; }

export class Renderer {
    private ctx: CanvasRenderingContext2D; private dpr = 1;
    private light = document.createElement('canvas'); private lctx = this.light.getContext('2d')!;
    private ambient = [50, 46, 64]; private t = 0;
    private list: Item[] = [];
    /** Lights gathered while drawing the scene: x, y, radius, colour, strength. */
    private lights: [number, number, number, string, number][] = [];

    constructor(private game: Game) { this.ctx = game.ctx; }
    resize(dpr: number) { this.dpr = dpr; this.light.width = Math.ceil(this.game.width / 3); this.light.height = Math.ceil(this.game.height / 3); }

    draw(dt: number) {
        const { ctx: c, game: g } = this, { level, fx } = g;
        this.t += dt; const t = this.t;
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        c.fillStyle = '#050408'; c.fillRect(0, 0, g.width, g.height);
        const sh = fx.shake, ox = sh ? (Math.random() - 0.5) * sh : 0, oy = sh ? (Math.random() - 0.5) * sh : 0;
        const cx = isoX(g.cam.x, g.cam.y), cy = isoY(g.cam.x, g.cam.y);
        c.save(); c.translate(g.width / 2 + ox, g.height / 2 + oy); c.scale(g.zoom, g.zoom); c.translate(-cx, -cy);
        const hw = g.width / 2 / g.zoom, hh = g.height / 2 / g.zoom;
        const seen = (sx: number, sy: number, m = 60) => sx > cx - hw - m && sx < cx + hw + m && sy > cy - hh - m && sy < cy + hh + m + WALL_H;
        this.lights.length = 0; this.list.length = 0;

        this.floors(c, seen, dt, t);
        this.groundLayer(c, t, seen);
        this.collect(seen);
        this.list.sort((a, b) => a.d - b.d);
        const pd = g.player.x + g.player.y, psx = isoX(g.player.x, g.player.y), psy = isoY(g.player.x, g.player.y);
        for (const i of this.list) {
            if (i.k === 0) this.wall(c, i, pd, psx, psy);
            else if (i.k === 1) this.entity(c, i.ref, t);
            else if (i.k === 2) this.hero(c, i.ref, t);
            else { c.globalAlpha = this.cover(i.x, i.y + 38 - TILE * COS * SQUASH, i.d, pd, psx, psy); this.torch(c, i, t); c.globalAlpha = 1; }
        }
        this.sceneLights(t);
        this.applyLight(cx, cy, hw, hh, dt);

        c.globalCompositeOperation = 'lighter';
        for (const i of this.list) if (i.k === 3) { const f = 0.75 + Math.sin(t * 11 + i.ref.seed * 7) * 0.12; drawGlow(c, i.x, i.y - 8, 46, BIOME_DB[level.biomeMap[i.ref.y][i.ref.x]].light, 0.5 * f); }
        g.projectiles.forEach(p => this.projectile(c, p));
        this.bursts(c, t);
        for (const s of fx.sparks) { const a = Math.min(1, s.life / s.max * 1.6), sx = isoX(s.x, s.y), sy = isoY(s.x, s.y) - s.z; if (!s.glow) continue; drawGlow(c, sx, sy, s.size * 2.6, s.color, a); }
        c.globalCompositeOperation = 'source-over';
        for (const s of fx.sparks) if (!s.glow) { c.globalAlpha = Math.min(1, s.life / s.max * 1.6); c.fillStyle = s.color; c.fillRect(isoX(s.x, s.y) - s.size / 2, isoY(s.x, s.y) - s.z, s.size * 1.4, s.size * 1.4); }
        c.globalAlpha = 1;
        this.overlay(c, t, seen);
        c.restore();
    }

    // ── Ground ─────────────────────────────────────────────────────────────
    private floors(c: CanvasRenderingContext2D, seen: (x: number, y: number, m?: number) => boolean, dt: number, t: number) {
        const { level } = this.game, k = 1 - Math.exp(-dt * 8), W = level.width;
        for (let y = 0; y < level.height; y++) for (let x = 0; x < W; x++) {
            const f = level.fog[y][x], i = y * W + x, want = f === 2 ? 1 : f === 1 ? 0.42 : 0;
            if (!f && !level.vis[i]) continue;
            const v = level.vis[i] += (want - level.vis[i]) * k;
            const sx = (x - y) * TILE * COS, sy = (x + y) * TILE * COS * SQUASH;
            if (!seen(sx, sy + 32, 100)) continue;
            const tile = level.tiles[y][x];
            if (tile === 1 || tile === DOOR) { this.list.push({ d: (x + y + 1) * TILE, k: 0, x: sx, y: sy, ref: { x, y, v, door: tile === DOOR } }); continue; }
            const set = tileSet(level.biomeMap[y][x]);
            c.globalAlpha = v;
            c.drawImage(set.floors[floorVariant(x, y)], sx - TILE_W / 2, sy - 0.75, TILE_W, TILE_H);
            // Contact shadow where a wall stands behind this tile.
            const n = level.solid(x, y - 1), w = level.solid(x - 1, y);
            if (n || w) { c.save(); c.translate(sx, sy); this.iso(c); c.fillStyle = 'rgba(0,0,0,0.3)'; if (n) c.fillRect(0, 0, TILE, 15); if (w) c.fillRect(0, 0, 15, TILE); c.restore(); }
            if (tile === OPEN_DOOR) { c.save(); c.translate(sx, sy); this.iso(c); c.strokeStyle = '#c5a059'; c.lineWidth = 4; c.strokeRect(3, 3, 58, 58); c.restore(); }
            if (f === 2 && BIOME_DB[level.biomeMap[y][x]].decor === 'lava' && floorVariant(x, y) >= PLAIN) this.lights.push([sx, sy + 32, 95 + Math.sin(t * 2 + x) * 10, '#ff5a1f', 0.55]);
            if (f === 2 && tileHash(x, y, 9) < 0.05 && ['void', 'toxic', 'stars'].includes(BIOME_DB[level.biomeMap[y][x]].decor)) this.lights.push([sx, sy + 32, 110, BIOME_DB[level.biomeMap[y][x]].accent, 0.4]);
        }
        c.globalAlpha = 1;
    }
    /** Switches to floor space, where circles lie flat on the ground. */
    private iso(c: CanvasRenderingContext2D) { c.transform(COS, COS * SQUASH, -COS, COS * SQUASH, 0, 0); }

    private groundLayer(c: CanvasRenderingContext2D, t: number, seen: (x: number, y: number, m?: number) => boolean) {
        const { game: g } = this, { level } = g;
        c.save(); this.iso(c);
        const vis = (o: { x: number; y: number }) => level.fogAt(o.x, o.y) === 2 && seen(isoX(o.x, o.y), isoY(o.x, o.y), 220);
        for (const d of level.decals) {
            if (!vis(d)) continue;
            c.save(); c.translate(d.x, d.y); c.rotate(d.rot); c.globalAlpha = 0.38; c.fillStyle = shade(d.color, 0.55);
            c.beginPath(); c.ellipse(0, 0, d.r, d.r * 0.7, 0, 0, 7); c.fill(); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(Math.cos(i * 1.4) * d.r * 1.25, Math.sin(i * 1.4) * d.r, d.r * 0.2, 0, 7); c.fill(); } c.restore();
        }
        for (const e of level.entities) if (!e.dead && vis(e)) {
            if (e.type === 'spikes') {
                c.fillStyle = 'rgba(10,8,14,0.75)'; c.fillRect(e.x - 27, e.y - 27, 54, 54); c.strokeStyle = e.phase > 1.6 ? '#c0564a' : '#4a4652'; c.lineWidth = 2; c.strokeRect(e.x - 27, e.y - 27, 54, 54);
                c.fillStyle = '#000'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(e.x - 17 + (i % 3) * 17, e.y - 17 + Math.floor(i / 3) * 17, 4, 0, 7); c.fill(); }
            } else if (e.type === 'stairs-down') this.stairs(c, e, t);
            else if (e.type === 'stairs-up') { for (let i = 0; i < 4; i++) { c.fillStyle = `rgb(${150 + i * 24},${142 + i * 24},${128 + i * 24})`; c.fillRect(e.x - 29 + i * 6, e.y - 29 + i * 6, 58 - i * 12, 58 - i * 12); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1.5; c.strokeRect(e.x - 29 + i * 6, e.y - 29 + i * 6, 58 - i * 12, 58 - i * 12); } }
        }
        g.fields.forEach(f => { if (vis(f)) this.field(c, f, t); });
        g.portals.forEach(p => { c.save(); c.translate(p.x, p.y); c.rotate(t * 2); for (let i = 3; i > 0; i--) { c.globalAlpha = Math.min(1, p.life) * 0.35; c.fillStyle = p.color; c.beginPath(); c.arc(0, 0, 15 * i, 0, 5.4); c.fill(); } c.globalAlpha = 1; c.fillStyle = '#08040f'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.restore(); this.lights.push([isoX(p.x, p.y), isoY(p.x, p.y), 130, p.color, 0.9]); });
        // Danger zones: the fill grows until it goes off.
        for (const w of g.fx.telegraphs) {
            const k = 1 - w.life / w.max; c.save(); c.translate(w.x, w.y);
            if (w.angle !== undefined) { c.rotate(w.angle); c.globalAlpha = 0.28; c.fillStyle = w.color; c.fillRect(0, -w.r, w.len!, w.r * 2); c.globalAlpha = 0.5; c.fillRect(0, -w.r, w.len! * k, w.r * 2); c.globalAlpha = 0.95; c.strokeStyle = '#ff5a4a'; c.lineWidth = 2.5; c.strokeRect(0, -w.r, w.len!, w.r * 2); }
            else { c.globalAlpha = 0.24; c.fillStyle = w.color; c.beginPath(); c.arc(0, 0, w.r, 0, 7); c.fill(); c.globalAlpha = 0.45; c.beginPath(); c.arc(0, 0, w.r * k, 0, 7); c.fill(); c.globalAlpha = 0.95; c.strokeStyle = '#ff5a4a'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, w.r, 0, 7); c.stroke(); }
            c.restore(); this.lights.push([isoX(w.x, w.y), isoY(w.x, w.y), w.r * 1.5, '#ff5a3a', 0.6]);
        }
        for (const b of g.fx.bursts) if (b.type === 'fire_crater') { const k = Math.min(1, b.life); c.globalAlpha = k * 0.8; c.fillStyle = '#140a08'; c.beginPath(); c.arc(b.x, b.y, 95, 0, 7); c.fill(); c.globalAlpha = 1; this.lights.push([isoX(b.x, b.y), isoY(b.x, b.y), 210, '#ff6a2a', k]); }
        // Aim marker under the cursor.
        if (!g.isPaused && !g.isGameOver && !g.ui.touch.active) { const m = g.input.mousePosWorld; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2; c.beginPath(); c.arc(m.x, m.y, 11, 0, 7); c.stroke(); }
        c.restore(); c.globalAlpha = 1;
    }
    private stairs(c: CanvasRenderingContext2D, e: Entity, t: number) {
        const sealed = this.game.level.bossAlive;
        c.fillStyle = '#4a4552'; c.fillRect(e.x - 33, e.y - 33, 66, 66);
        for (let i = 0; i < 5; i++) { c.fillStyle = sealed ? `rgb(${70 - i * 12},${16 - i * 3},${26 - i * 4})` : `rgb(${92 - i * 19},${84 - i * 18},${108 - i * 20})`; c.fillRect(e.x - 28, e.y - 28 + i * 11.4, 56, 11); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(e.x - 28, e.y - 28 + i * 11.4, 56, 1.5); }
        if (sealed) { c.strokeStyle = `rgba(255,70,60,${0.6 + Math.sin(t * 4) * 0.3})`; c.lineWidth = 3; c.beginPath(); c.arc(e.x, e.y, 24, 0, 7); c.moveTo(e.x - 17, e.y - 17); c.lineTo(e.x + 17, e.y + 17); c.moveTo(e.x + 17, e.y - 17); c.lineTo(e.x - 17, e.y + 17); c.stroke(); }
        this.lights.push([isoX(e.x, e.y), isoY(e.x, e.y), 120, sealed ? '#ff4a3a' : '#7f9cff', 0.75]);
    }
    private field(c: CanvasRenderingContext2D, f: any, t: number) {
        const a = Math.min(1, f.life) * Math.min(1, (f.max - f.life) * 4), cross = f.cross; this.lights.push([isoX(f.x, f.y), isoY(f.x, f.y), f.radius * 1.6, f.color, 0.75 * a]);
        c.save();
        if (cross) { for (const [x, y] of cross) { c.globalAlpha = a * (0.42 + Math.sin(t * 6) * 0.1); c.fillStyle = '#ffe48a'; c.fillRect(x * TILE + 2, y * TILE + 2, 60, 60); c.globalAlpha = a; c.strokeStyle = '#fff3c0'; c.lineWidth = 3; c.strokeRect(x * TILE + 4, y * TILE + 4, 56, 56); } c.restore(); return; }
        c.translate(f.x, f.y); c.fillStyle = f.color; c.globalAlpha = a * 0.24; c.beginPath(); c.arc(0, 0, f.radius, 0, 7); c.fill();
        for (let i = 0; i < 7; i++) { const b = i * 0.9 + t * (i % 2 ? 0.9 : -0.7), r = f.radius * (0.35 + (i % 3) * 0.16); c.globalAlpha = a * 0.2; c.beginPath(); c.arc(Math.cos(b) * r, Math.sin(b) * r, f.radius * (0.38 + Math.sin(t * 3 + i) * 0.06), 0, 7); c.fill(); }
        c.globalAlpha = a * 0.75; c.strokeStyle = f.color; c.lineWidth = 2.5; c.setLineDash([14, 10]); c.lineDashOffset = -t * 40; c.beginPath(); c.arc(0, 0, f.radius, 0, 7); c.stroke(); c.restore();
        if (Math.random() < 0.35 && !this.game.isPaused) { const b = Math.random() * 6.28, r = Math.sqrt(Math.random()) * f.radius; this.game.fx.sparks.push({ x: f.x + Math.cos(b) * r, y: f.y + Math.sin(b) * r, z: 2, vx: 0, vy: 0, vz: 60, life: 0.8, max: 0.8, size: 4, color: f.color, grav: -30, glow: true }); }
    }

    // ── Sorted scene ───────────────────────────────────────────────────────
    private collect(seen: (x: number, y: number, m?: number) => boolean) {
        const { game: g } = this, { level } = g, L = this.list;
        const add = (o: any, k: number) => { const x = isoX(o.x, o.y), y = isoY(o.x, o.y); if (seen(x, y, 90)) L.push({ d: o.x + o.y, k, x, y, ref: o }); };
        for (const e of level.entities) if (!e.dead && !e.type.startsWith('stairs') && level.fogAt(e.x, e.y) === 2) add(e, 1);
        for (const p of g.roster) if (p === g.player || level.fogAt(p.x, p.y) === 2) add(p, 2);
        for (const o of level.torches) if (level.fog[o.y][o.x] === 2) { const l = o.face === 'l', wx = (o.x + (l ? 0.5 : 1)) * TILE, wy = (o.y + (l ? 1 : 0.5)) * TILE, x = isoX(wx, wy), y = isoY(wx, wy) - 38; if (seen(x, y, 200)) L.push({ d: (o.x + o.y + 1) * TILE + 2, k: 3, x, y, ref: o }); }
    }
    /** Opacity of something standing at (x, y): lower when it would hide you. */
    private cover(x: number, y: number, d: number, pd: number, px: number, py: number) {
        const dx = Math.abs(x - px), dy = y + 32 - py;
        if (d <= pd || dx >= 95 || dy <= -10 || dy >= 125) return 1;
        return lerp(0.24, 1, Math.max(clamp((dx - 45) / 50, 0, 1), clamp((dy - 80) / 45, 0, 1)));
    }
    private wall(c: CanvasRenderingContext2D, i: Item, pd: number, px: number, py: number) {
        const { x, y, v, door } = i.ref, { level } = this.game, set = tileSet(level.biomeMap[y][x]);
        // Walls between you and the camera turn see-through.
        c.globalAlpha = v * this.cover(i.x, i.y, i.d, pd, px, py);
        c.drawImage(set.walls[Math.floor(tileHash(x, y, 4) * WALL_VARIANTS)], i.x - TILE_W / 2, i.y - WALL_H - 0.75, TILE_W, TILE_H + WALL_H);
        if (door) {
            c.save(); c.translate(i.x, i.y - WALL_H); c.transform(COS, COS * SQUASH, 0, 1, -TILE * COS, TILE * COS * SQUASH);
            c.fillStyle = '#3a2414'; c.fillRect(8, 8, 48, WALL_H - 8); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#6b4526' : '#7a5230'; c.fillRect(10 + k * 11, 10, 10.4, WALL_H - 10); } c.fillStyle = '#c5a059'; c.fillRect(8, 18, 48, 4); c.fillRect(8, 44, 48, 4); c.fillRect(26, 27, 13, 14); c.fillStyle = '#1a1010'; c.beginPath(); c.arc(32.5, 32, 2.6, 0, 7); c.fill(); c.fillRect(31.4, 32, 2.4, 6); c.restore();
            this.lights.push([i.x - 18, i.y + 8, 90, '#ffd75a', 0.7]);
        }
        c.globalAlpha = 1;
    }
    private torch(c: CanvasRenderingContext2D, i: Item, t: number) {
        const l = i.ref.face === 'l' ? -1 : 1, f = Math.sin(t * 13 + i.ref.seed * 9), col = BIOME_DB[this.game.level.biomeMap[i.ref.y][i.ref.x]].light, x = i.x + l * 3;
        c.strokeStyle = '#2c2018'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(i.x, i.y + 13); c.lineTo(x + l * 3, i.y + 1); c.stroke(); c.fillStyle = '#5c5f68'; c.fillRect(x - 3 + l * 3, i.y - 1, 6, 4);
        for (const [s, k] of [[1, col], [0.55, '#fff4d0']] as const) { c.fillStyle = k; c.beginPath(); c.moveTo(x + l * 3 - 5 * s, i.y); c.quadraticCurveTo(x + l * 3 - 7 * s, i.y - 9 * s, x + l * 3 + f * 2, i.y - (17 + f * 3) * s); c.quadraticCurveTo(x + l * 3 + 7 * s, i.y - 8 * s, x + l * 3 + 5 * s, i.y); c.fill(); }
        this.lights.push([x + l * 14, i.y + 30, 205 + f * 9, col, 0.95]);
    }
    private shadow(c: CanvasRenderingContext2D, x: number, y: number, r: number) { c.fillStyle = 'rgba(0,0,0,0.42)'; c.beginPath(); c.ellipse(x, y, r, r * 0.5, 0, 0, 7); c.fill(); }

    private entity(c: CanvasRenderingContext2D, e: Entity, t: number) {
        const x = isoX(e.x, e.y), y = isoY(e.x, e.y), g = this.game;
        if (e.type === 'enemy' || e.type === 'enchanted_ally') { this.monster(c, e, x, y, t); return; }
        c.save(); c.translate(x, y);
        switch (e.type) {
            case 'chest': this.shadow(c, 0, 0, 24); if (e.isCorpse) { if (e.isSpecial) drawChest(c, true, true); else drawCorpse(c); } else drawChest(c, !!e.isSpecial, !!e.opened); if (e.inventory!.length && !e.isCorpse) this.lights.push([x, y - 14, 70, e.isSpecial ? '#d49bff' : '#ffd075', 0.6]); break;
            case 'npc': this.shadow(c, 0, 0, 20); if (g.player.x - g.player.y < e.x - e.y) c.scale(-1, 1); drawMerchant(c, t, !!e.god); this.lights.push([x, y - 22, 150, '#ffd98a', 0.8]); break;
            case 'recruitable_npc': { this.shadow(c, 0, 0, 18); drawHero(c, this.pose(e, t, e.color), { role: e.role, armor: '#7b6248', weapon: e.role === 'Forest Warden' ? 'bow' : e.role === 'Runic Initiate' ? 'staff' : 'sword', weaponColor: '#b4b8c0', helm: false }, 0, false, false); this.lights.push([x, y - 20, 110, '#bfe0ff', 0.6]); break; }
            case 'mirror_image': this.shadow(c, 0, 0, 18); c.globalAlpha = 0.55 + Math.sin(t * 9) * 0.1; if (e.face < 0) c.scale(-1, 1); drawHero(c, { ...this.pose(e, t, g.player.displayColor()), walk: e.walk || 0 }, heroLook(g.hero), 0.2, e.swing > 0, false); this.lights.push([x, y - 20, 90, '#a29bfe', 0.6]); break;
            case 'barrel': this.shadow(c, 0, 0, 17); drawBarrel(c, !!e.explosive); break;
            case 'shrine': this.shadow(c, 0, 0, 24); drawShrine(c, t, !!e.used); if (!e.used) this.lights.push([x, y - 50, 170, '#ffe48a', 0.9]); break;
            case 'fountain': this.shadow(c, 0, 0, 32); drawFountain(c, t, !!e.used); if (!e.used) this.lights.push([x, y - 16, 150, '#6fe0ff', 0.8]); break;
            case 'spikes': if (e.up || e.phase < 0.12) { const h = e.up ? Math.min(1, (e.phase - 2.2) * 14) * 25 : 8; for (let i = 0; i < 9; i++) { const wx = -17 + (i % 3) * 17, wy = -17 + Math.floor(i / 3) * 17, sx = (wx - wy) * COS, sy = (wx + wy) * COS * SQUASH; c.fillStyle = '#c3cad6'; c.beginPath(); c.moveTo(sx - 3.4, sy); c.lineTo(sx, sy - h); c.lineTo(sx, sy + 1); c.fill(); c.fillStyle = '#6e7686'; c.beginPath(); c.moveTo(sx, sy + 1); c.lineTo(sx, sy - h); c.lineTo(sx + 3.4, sy); c.fill(); } } break;
            case 'item_drop': {
                const it = e.item!, gold = it.id === 'gold_pile', bob = Math.sin(t * 3 + e.x) * 3;
                this.shadow(c, 0, 0, gold ? 9 : 13);
                if (gold) { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#ffd75a' : '#e2ac34'; c.strokeStyle = '#6b4a12'; c.lineWidth = 1; c.beginPath(); c.ellipse(-5 + (i % 2) * 9, -2 - i * 3, 5.5, 3.4, 0, 0, 7); c.fill(); c.stroke(); } this.lights.push([x, y, 45, '#ffd75a', 0.6]); break; }
                const col = it.type === 'key' ? '#ffd75a' : RARITY[it.rarity], gr = c.createLinearGradient(0, -110, 0, 0); gr.addColorStop(0, alpha(col, 0)); gr.addColorStop(1, alpha(col, 0.5)); c.fillStyle = gr; c.fillRect(-7, -110, 14, 110);
                const im = it.image && image(it.image); if (im) c.drawImage(im, -17, -40 + bob, 34, 34); else { c.font = '25px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(it.icon, 0, -13 + bob); }
                this.lights.push([x, y - 18, 85, col, 0.85]);
            }
        }
        c.restore(); c.globalAlpha = 1;
    }
    private pose(e: any, t: number, color: string): Pose { return { t: t + (e.x % 7), walk: e.walk || 0, moving: !!e.moving && !this.game.isPaused, swing: clamp((e.swing || 0) / 0.22, 0, 1), wind: e.windup > 0 ? 1 - e.windup / (e.windupMax || 0.35) : 0, color, flash: e.flash > 0, boss: e.boss !== undefined }; }

    private monster(c: CanvasRenderingContext2D, e: Entity, x: number, y: number, t: number) {
        const size = (e.size || 1) * (e.isSmall ? 0.62 : 1), boss = e.boss !== undefined;
        if (e.disguised) { c.save(); c.translate(x, y); this.shadow(c, 0, 0, 24); drawChest(c, false, false); c.restore(); this.lights.push([x, y - 14, 70, '#ffd075', 0.6]); return; }
        const el = e.elite ? ELITES[e.elite] : null, look = boss ? BOSSES[e.boss!].look : ENEMY_DB[e.enemyType!]?.look || 'skeleton', stone = e.petrifiedTimer > 0;
        c.save(); c.translate(x, y); this.shadow(c, 0, 0, 20 * size);
        const ring = e.type === 'enchanted_ally' ? '#7dff9a' : el ? el.color : boss ? '#ff5a4a' : null;
        if (ring) { c.strokeStyle = ring; c.globalAlpha = 0.75; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, 0, 24 * size, 12 * size, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
        c.save(); c.scale((e.face || 1) * size, size);
        if (e.enemyType === 'Phantasm') c.globalAlpha = 0.45 + Math.sin(t * 3 + e.x) * 0.25;
        drawMonster(c, look, stone ? { ...this.pose(e, 0, '#9b9aa0'), moving: false } : this.pose(e, t, e.baseColor!));
        c.restore();
        if (e.flash > 0) this.flash(c, size, '#ffffff', boss ? 0.35 : 0.75);
        this.status(c, e, size, t);
        if (e.windup > 0) { c.font = `bold ${20 * Math.min(1.4, size)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#ff5a4a'; c.fillText('!', 0, -70 * size); }
        c.restore();
        const hot = ({ elemental: '#ff8a3a', lich: '#b98bff', reaver: '#9a5cff', ghost: '#9fdcff', tome: '#a8a2ff', drone: '#ff6a4a' } as Record<string, string>)[look];
        if (hot || boss || el) this.lights.push([x, y - 26 * size, (boss ? 260 : 105) * (el ? 1.1 : 1), boss ? BOSSES[e.boss!].color : el?.color || hot, 0.7]);
    }
    /** Brief light over something that was just hit. */
    private flash(c: CanvasRenderingContext2D, size: number, col: string, a: number) { c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -30 * size, 40 * size, col, a); c.globalCompositeOperation = 'source-over'; }
    private status(c: CanvasRenderingContext2D, e: any, size: number, t: number) {
        const h = 62 * size;
        if (e.burnTimer > 0) for (let i = 0; i < 3; i++) { const k = (t * 1.6 + i / 3) % 1; c.globalAlpha = 1 - k; c.fillStyle = i % 2 ? '#ffb13a' : '#ff6a2a'; c.beginPath(); c.arc(Math.sin(i * 9 + t * 4) * 13 * size, -8 - k * h * 0.8, 5 * (1 - k * 0.6), 0, 7); c.fill(); }
        if (e.poisonTimer > 0) for (let i = 0; i < 3; i++) { const k = (t * 0.9 + i / 3) % 1; c.globalAlpha = 0.85 * (1 - k); c.fillStyle = e.bleeding ? '#d43a3a' : '#8bea5a'; c.beginPath(); c.arc(Math.sin(i * 7) * 15 * size, e.bleeding ? -30 * size + k * 30 * size : -10 - k * h * 0.7, 3.4, 0, 7); c.fill(); }
        c.globalAlpha = 1; c.lineWidth = 2;
        if (e.slowTimer > 0) { c.fillStyle = 'rgba(150,215,255,0.28)'; c.beginPath(); c.ellipse(0, 0, 22 * size, 11 * size, 0, 0, 7); c.fill(); c.strokeStyle = '#bfe8ff'; for (let i = 0; i < 5; i++) { const a = i * 1.26; c.beginPath(); c.moveTo(Math.cos(a) * 19 * size, Math.sin(a) * 9 * size); c.lineTo(Math.cos(a) * 19 * size, Math.sin(a) * 9 * size - 9); c.stroke(); } }
        if (e.rootTimer > 0.05 && !e.charge && !(e.windup > 0) && e.boss === undefined) { c.strokeStyle = '#7a5a34'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(0, -3 - i * 5, (19 - i * 3) * size, 7 * size, i * 0.3, 0, 7); c.stroke(); } }
        const icon = e.fearTimer > 0 ? '😱' : e.blindTimer > 0 ? '💫' : e.cursedTimer > 0 ? '💀' : e.midasTimer > 0 ? '🪙' : e.weakenTimer > 0 ? '⬇️' : null;
        if (icon) { c.font = '15px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(icon, 0, -h - 12 + Math.sin(t * 5) * 2); }
        if (e.carriesKey) { c.font = '18px sans-serif'; c.textAlign = 'center'; c.fillText('🔑', 0, -h - 24 + Math.sin(t * 3) * 3); }
    }

    private hero(c: CanvasRenderingContext2D, p: Player, t: number) {
        const x = isoX(p.x, p.y), y = isoY(p.x, p.y), you = p === this.game.player, col = p.displayColor();
        c.save(); c.translate(x, y); this.shadow(c, 0, 0, 18);
        if (you) { c.strokeStyle = col; c.globalAlpha = 0.85; c.lineWidth = 2.2; c.beginPath(); c.ellipse(0, 0, 23, 12, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
        if (p.downed) { c.save(); c.translate(-20, -6); c.rotate(-1.45); c.globalAlpha = 0.85; drawHero(c, this.pose({ x: 0 }, 0, col), heroLook(p), 0, false, false); c.restore(); c.restore(); this.lights.push([x, y, 90, '#ff6a6a', 0.7]); return; }
        const swinging = p.swingTime > 0, w = weaponClass(p.equipment.weapon), k = swinging ? 1 - p.swingTime / p.swingMax : 0;
        const melee = !['bow', 'staff'].includes(w.kind), thrust = w.kind === 'spear' || w.kind === 'dagger';
        const wa = p.swingAngle + (swinging && melee && !thrust ? (k - 0.5) * w.arc * 2.2 * p.swingDir : 0), aim = Math.atan2(isoY(Math.cos(wa), Math.sin(wa)), isoX(Math.cos(wa), Math.sin(wa)));
        c.save();
        if (p.etherealTimer > 0) c.globalAlpha = 0.45 + Math.sin(t * 9) * 0.12;
        const face = swinging ? (isoX(Math.cos(p.swingAngle), Math.sin(p.swingAngle)) >= 0 ? 1 : -1) : p.face;
        c.scale(face, 1);
        if (thrust && swinging) c.translate(Math.sin(k * Math.PI) * 7, 0);
        drawHero(c, { t, walk: p.walk, moving: p.moving && !this.game.isPaused, swing: 0, wind: 0, color: col, flash: false, boss: false }, heroLook(p), aim, swinging, face < 0);
        c.restore();
        if (p.flash > 0) this.flash(c, 1, '#ff3a2a', 0.9);
        if (p.fortressTimer > 0 || p.parryTimer > 0 || p.armorBuffs.length || p.manaShieldTimer > 0) { const q = p.fortressTimer > 0 ? '#dfe6f2' : p.parryTimer > 0 ? '#ffe27a' : p.manaShieldTimer > 0 ? '#5aa8ff' : '#c9d6e6'; c.strokeStyle = q; c.globalAlpha = 0.55 + Math.sin(t * 8) * 0.15; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, -30, 27, 39, 0, 0, 7); c.stroke(); c.globalAlpha = 0.1; c.fillStyle = q; c.fill(); c.globalAlpha = 1; }
        this.status(c, p, 1, t);
        c.restore();
        // Weapon arc
        if (swinging && melee && p.bladeTimer <= 0) {
            c.save(); c.translate(x, y - 22); this.iso(c); const r = w.range * 0.86, s = p.swingDir, mid = p.swingAngle;
            c.globalAlpha = (1 - k) * 0.75; c.fillStyle = p.combo === 0 ? '#ffe9a8' : '#eef4ff'; c.beginPath();
            if (thrust) { c.moveTo(Math.cos(mid - 0.12) * 20, Math.sin(mid - 0.12) * 20); c.lineTo(Math.cos(mid) * r * (0.6 + k * 0.4), Math.sin(mid) * r * (0.6 + k * 0.4)); c.lineTo(Math.cos(mid + 0.12) * 20, Math.sin(mid + 0.12) * 20); }
            else { const a0 = mid - w.arc * s, a1 = a0 + w.arc * 2 * s * Math.min(1, k * 1.6); c.arc(0, 0, r, a0, a1, s < 0); c.arc(Math.cos(a1) * 10, Math.sin(a1) * 10, r * 0.66, a1, a0, s > 0); }
            c.fill(); c.restore();
        }
        this.lights.push([x, y - 18, you ? (p.blindTimer > 0 ? 130 : 390) : 210, you ? '#ffe2bd' : '#e8d8c8', you ? 0.95 : 0.55]);
        if (p.stormTimer > 0) this.lights.push([x, y - 20, 190, '#ffe95a', 0.4 + Math.random() * 0.4]);
        if (p.color !== '#f39c12' && you) this.lights.push([x, y - 10, 90, col, 0.5]);
    }

    // ── Lighting ───────────────────────────────────────────────────────────
    private sceneLights(t: number) {
        const { projectiles, fx } = this.game;
        for (const p of projectiles) this.lights.push([isoX(p.x, p.y), isoY(p.x, p.y) - 20, 125, p.color === '#fff' ? '#ffffff' : p.color, 0.8]);
        for (const b of fx.bursts) if (['explosion', 'shockwave', 'heal_burst', 'shield_burst', 'level', 'cone', 'line_fissure', 'zap', 'meteor'].includes(b.type)) this.lights.push([isoX(b.x, b.y), isoY(b.x, b.y) - 10, (b.r || 130) * 1.7, b.color, b.life / b.max]);
        void t;
    }
    /** Multiplies the scene by a low-resolution light map, so darkness really is dark. */
    private applyLight(cx: number, cy: number, hw: number, hh: number, dt: number) {
        const { lctx: l, light, game: g, ctx: c } = this, b = g.level.biomeAt(g.player.x, g.player.y).light;
        const want = [1, 3, 5].map((o, i) => [46, 42, 60][i] + parseInt(b.slice(o, o + 2), 16) * 0.12), k = 1 - Math.exp(-dt * 2);
        this.ambient = this.ambient.map((v, i) => v + (want[i] - v) * k);
        l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.fillStyle = `rgb(${this.ambient.map(v => v | 0).join()})`; l.fillRect(0, 0, light.width, light.height);
        l.globalCompositeOperation = 'lighter'; const s = light.width / (hw * 2);
        for (const [x, y, r, col, a] of this.lights) { const sx = (x - cx + hw) * s, sy = (y - cy + hh) * s, sr = r * s; if (sx < -sr || sy < -sr || sx > light.width + sr || sy > light.height + sr) continue; drawGlow(l, sx, sy, sr, col, Math.min(1, a)); }
        c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = true; c.drawImage(light, cx - hw - 0.5, cy - hh - 0.5, hw * 2 + 1, hh * 2 + 1); c.globalCompositeOperation = 'source-over';
    }

    // ── Effects ────────────────────────────────────────────────────────────
    private projectile(c: CanvasRenderingContext2D, p: Projectile) {
        if (p.attachedTo) { const x = isoX(p.x, p.y), y = isoY(p.x, p.y) - 34; drawGlow(c, x, y, 22 + Math.sin(this.t * 30) * 8, p.color); return; }
        const x = isoX(p.x, p.y), y = isoY(p.x, p.y) - 24, a = Math.atan2(isoY(p.vx, p.vy), isoX(p.vx, p.vy)), col = p.color === '#fff' ? '#ffffff' : p.color === '#30336b' || p.color === '#2d3436' || p.color === '#4a4a4a' ? '#7a5cff' : p.color, t = this.t;
        const big = p.type === 'fireball' ? 1.7 : p.type === 'boss_orb' ? 1.25 : p.type === 'living_bomb' ? 1.4 : 1;
        c.save(); c.translate(x, y);
        c.save(); c.rotate(a); const tr = Math.min(1, p.age * 9), g = c.createLinearGradient(-62 * big * tr, 0, 6, 0); g.addColorStop(0, alpha(col, 0)); g.addColorStop(1, alpha(col, 0.6)); c.fillStyle = g; c.beginPath(); c.moveTo(-62 * big * tr, 0); c.lineTo(0, -8 * big); c.lineTo(0, 8 * big); c.fill(); c.restore();
        drawGlow(c, 0, 0, 30 * big, col); c.rotate(a); c.fillStyle = '#fff'; c.strokeStyle = col;
        switch (p.shape) {
            case 'bolt': c.lineWidth = 5; c.beginPath(); c.moveTo(-22, 0); for (let i = 1; i < 6; i++) c.lineTo(-22 + i * 8, (Math.random() - 0.5) * 17); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); break;
            case 'star': c.rotate(t * 9); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 15; c.lineTo(Math.cos(i * 0.628) * r, Math.sin(i * 0.628) * r); } c.closePath(); c.fill(); break;
            case 'wave': c.lineWidth = 6; c.beginPath(); c.arc(-9, 0, 18, -1, 1); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); break;
            case 'boulder': c.globalCompositeOperation = 'source-over'; c.rotate(t * 7); c.fillStyle = '#8b8f98'; c.beginPath(); for (let i = 0; i < 7; i++) { const r = 12 + Math.sin(i * 2.3) * 4; c.lineTo(Math.cos(i * 0.9) * r, Math.sin(i * 0.9) * r); } c.closePath(); c.fill(); c.strokeStyle = '#3a3d44'; c.lineWidth = 2; c.stroke(); break;
            case 'dart': if (p.type === 'arrow') { c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#8a6238'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-20, 0); c.lineTo(12, 0); c.stroke(); c.fillStyle = '#e8ecf2'; c.beginPath(); c.moveTo(19, 0); c.lineTo(9, -5); c.lineTo(9, 5); c.fill(); c.fillStyle = '#d8473f'; c.fillRect(-21, -3, 7, 6); } else { c.beginPath(); c.moveTo(19, 0); c.lineTo(-9, -6); c.lineTo(-4, 0); c.lineTo(-9, 6); c.fill(); } break;
            case 'beam': c.fillStyle = alpha(col, 0.5); c.fillRect(-46, -7, 72, 14); c.fillStyle = '#fff'; c.fillRect(-40, -2.6, 64, 5.2); break;
            case 'pulse': c.beginPath(); c.arc(0, 0, 6 + Math.sin(t * 24) * 2.5, 0, 7); c.fill(); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 13 + Math.sin(t * 24) * 3, 0, 7); c.stroke(); break;
            default: c.beginPath(); c.arc(0, 0, 6.5 * big, 0, 7); c.fill(); c.lineWidth = 2; for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(0, 0, 11.5 * big, t * 13 + i * Math.PI, t * 13 + i * Math.PI + 1.9); c.stroke(); }
        }
        c.restore();
        if ((p.type === 'fireball' || p.type === 'ignite' || p.type === 'ember') && !this.game.isPaused) this.game.fx.spray(p.x, p.y, Math.random() < 0.5 ? '#ffb13a' : '#ff5a1f', 1, 50, { vz: 40, grav: -40 });
        c.globalCompositeOperation = 'lighter';
    }
    private bursts(c: CanvasRenderingContext2D, t: number) {
        for (const b of this.game.fx.bursts) {
            const k = 1 - b.life / b.max, x = isoX(b.x, b.y), y = isoY(b.x, b.y), r = b.r || 130, fade = 1 - k, col = b.color === '#fff' ? '#ffffff' : b.color;
            c.save(); c.translate(x, y);
            switch (b.type) {
                case 'explosion': drawGlow(c, 0, -10, r * (0.35 + k * 0.75), col, fade); drawGlow(c, 0, -10, r * 0.45 * (1 - k * 0.5), '#ffffff', fade * 0.8); this.iso(c); c.globalAlpha = fade; c.strokeStyle = col; c.lineWidth = 8 * fade; c.beginPath(); c.arc(0, 0, r * Math.sqrt(k), 0, 7); c.stroke(); break;
                case 'shockwave': this.iso(c); c.globalAlpha = fade; c.strokeStyle = col; for (const o of [0, 0.18]) { c.lineWidth = 13 * fade; c.beginPath(); c.arc(0, 0, r * Math.sqrt(Math.max(0, k - o)), 0, 7); c.stroke(); } break;
                case 'ring': this.iso(c); c.globalAlpha = 0.6 * Math.min(1, fade * 3); c.strokeStyle = col; c.lineWidth = 4; c.setLineDash([20, 14]); c.lineDashOffset = t * 60; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); break;
                case 'implode': this.iso(c); c.globalAlpha = 0.7; c.strokeStyle = col; c.lineWidth = 6; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, r * Math.max(0, 1 - k - i * 0.15), i * 2 + t * 9, i * 2 + t * 9 + 4.6); c.stroke(); } break;
                case 'cone': this.iso(c); c.rotate(b.angle!); c.globalAlpha = fade * 0.55; c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 310 * Math.min(1, 0.35 + k * 1.8), -0.62, 0.62); c.fill(); break;
                case 'slash': this.iso(c); c.rotate(b.angle!); c.globalAlpha = fade * 0.55; c.fillStyle = col; c.beginPath(); c.arc(0, 0, r, -1.3, 1.3); c.arc(18, 0, r * 0.66, 1.3, -1.3, true); c.fill(); break;
                case 'spin': this.iso(c); c.rotate(b.angle! + k * 12); c.globalAlpha = fade * 0.6; c.strokeStyle = col; c.lineWidth = 22 * fade; for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(0, 0, r * 0.82, i * Math.PI, i * Math.PI + 2.2); c.stroke(); } break;
                case 'line_fissure': this.iso(c); c.rotate(b.angle!); c.globalAlpha = Math.min(1, fade * 1.6); for (const [w, s] of [[30, alpha(col, 0.35)], [11, col], [4, '#fff']] as const) { c.strokeStyle = s; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); for (let i = 1; i <= 9; i++) if (i / 9 < k * 4 + 0.15) c.lineTo(i * 47, (tileHash(i, Math.floor(b.x)) - 0.5) * 42); c.stroke(); } break;
                case 'star_fissure': this.iso(c); c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.min(1, fade * 1.5) * 0.85; c.strokeStyle = shade(col, 0.4); c.lineWidth = 6; for (let i = 0; i < 9; i++) { const a = i * 0.698, l = r * 1.5 * Math.min(1, k * 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a + 0.12) * l * 0.5, Math.sin(a + 0.12) * l * 0.5); c.lineTo(Math.cos(a - 0.05) * l, Math.sin(a - 0.05) * l); c.stroke(); } break;
                case 'meteor': { const h = (1 - k) * 420; drawGlow(c, h * 0.35, -h, 85, '#ff8a3a'); drawGlow(c, h * 0.35, -h, 38, '#fff2c0'); break; }
                case 'fall': { const h = (1 - k) * 260; c.strokeStyle = alpha(col, 0.7); c.lineWidth = 5; c.beginPath(); c.moveTo(h * 0.2, -h); c.lineTo(h * 0.2 + 13, -h - 58); c.stroke(); drawGlow(c, h * 0.2, -h, 24, col); break; }
                case 'zap': case 'drain': case 'chain': { const ex = isoX(Math.cos(b.angle!) * r, Math.sin(b.angle!) * r), ey = isoY(Math.cos(b.angle!) * r, Math.sin(b.angle!) * r); c.globalAlpha = fade; if (b.type === 'chain') { c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#c3c7d2'; c.lineWidth = 2.4; for (let i = 0; i < r / 11; i++) { const q = i / (r / 11); c.beginPath(); c.ellipse(ex * q, -26 + ey * q, i % 2 ? 6 : 3, 4, 0, 0, 7); c.stroke(); } } else for (const [w, s] of [[6, col], [2, '#fff']] as const) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(0, -26); for (let i = 1; i < 7; i++) c.lineTo(ex * i / 7 + (Math.random() - 0.5) * 18, -26 + ey * i / 7 + (Math.random() - 0.5) * 18); c.lineTo(ex, ey - 26); c.stroke(); } break; }
                case 'ghost': c.globalCompositeOperation = 'source-over'; c.globalAlpha = fade * 0.4; c.fillStyle = col; c.beginPath(); c.ellipse(0, -28, 13, 29, 0, 0, 7); c.fill(); break;
                case 'soul': c.globalAlpha = fade * 0.8; drawGlow(c, Math.sin(k * 8) * 6, -24 - k * 74, 24 * fade + 5, col, fade); break;
                case 'rune_float': c.globalAlpha = fade; c.fillStyle = col; c.font = '27px serif'; c.textAlign = 'center'; c.fillText(b.runeChar || 'ᚱ', 0, -30 - k * 55); break;
                case 'level': for (let i = 0; i < 3; i++) { c.save(); c.translate(0, -k * 85 + i * 17); this.iso(c); c.globalAlpha = fade; c.strokeStyle = col; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 34 + i * 7, 0, 7); c.stroke(); c.restore(); } { const g = c.createLinearGradient(0, -190, 0, 0); g.addColorStop(0, alpha(col, 0)); g.addColorStop(1, alpha(col, 0.6 * fade)); c.fillStyle = g; c.fillRect(-27, -190, 54, 190); } break;
                case 'fire_crater': this.iso(c); for (let i = 0; i < 4; i++) { const a = i * 1.7, q = 30 + i * 13; drawGlow(c, Math.cos(a) * q, Math.sin(a) * q, 26 + Math.sin(t * 9 + i) * 8, '#ff6a2a', Math.min(0.7, b.life)); } break;
                default: // heal, shield, haste, chrono, ethereal
                    drawGlow(c, 0, -26, 55 + k * 40, col, fade * 0.7); this.iso(c); c.globalAlpha = fade; c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 24 + k * 48, 0, 7); c.stroke();
            }
            c.restore(); c.globalAlpha = 1;
        }
        c.globalCompositeOperation = 'lighter';
    }

    // ── Labels drawn on top of everything ──────────────────────────────────
    private overlay(c: CanvasRenderingContext2D, t: number, seen: (x: number, y: number, m?: number) => boolean) {
        const g = this.game, { level } = g;
        const label = (s: string, x: number, y: number, col: string, size: number, a = 1) => { c.globalAlpha = a; c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = size / 5; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,5,12,0.9)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); c.globalAlpha = 1; };
        const bar = (x: number, y: number, w: number, f: number, col: string, h = 5) => { c.fillStyle = 'rgba(8,5,12,0.85)'; c.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, h + 3); c.fillStyle = col; c.fillRect(x - w / 2, y, w * clamp(f, 0, 1), h); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x - w / 2, y, w * clamp(f, 0, 1), 1.4); };
        for (const e of level.entities) {
            if (e.dead || e.disguised || level.fogAt(e.x, e.y) !== 2) continue;
            const x = isoX(e.x, e.y), y = isoY(e.x, e.y); if (!seen(x, y)) continue;
            const s = (e.size || 1) * (e.isSmall ? 0.62 : 1), top = y - 68 * s - 8;
            if (e.type === 'enemy' || e.type === 'enchanted_ally') {
                if (e.elite) label(`${ELITES[e.elite].name} ${e.enemyType}`, x, top - 7, ELITES[e.elite].color, 13);
                if (e.boss === undefined && (e.hp! < e.maxHp! || e.elite)) bar(x, top, 46 * Math.min(s, 1.5), e.hp! / e.maxHp!, e.type === 'enchanted_ally' ? '#5fe08a' : e.elite ? ELITES[e.elite].color : '#e8433f');
            } else if (e.type === 'mirror_image') bar(x, top, 40, e.hp! / e.maxHp!, '#a29bfe');
            else if (e.type === 'recruitable_npc') { label(e.name, x, top - 8, '#bfe0ff', 14); label('!', x, top - 24 + Math.sin(t * 4) * 3, '#ffe27a', 25); }
            else if (e.type === 'npc') { label(e.name, x, top - 12, '#ffe9a8', 14); if (g.quest?.completed) label('?', x, top - 29 + Math.sin(t * 4) * 3, '#ffe27a', 27); }
        }
        for (const p of g.roster) if (p !== g.player && level.fogAt(p.x, p.y) === 2) { const x = isoX(p.x, p.y), y = isoY(p.x, p.y) - 80; label(p.name.split(' ')[0], x, y - 5, p.downed ? '#ff8a8a' : '#cfeaff', 13); if (!p.downed) bar(x, y, 40, p.hp / p.maxHp, '#5fe08a', 4); }
        for (const f of g.fx.texts) { const k = f.life / f.max, pop = k > 0.82 ? 1 + (k - 0.82) * 3.4 : 1; label(f.text, isoX(f.x, f.y), isoY(f.x, f.y) - f.z, f.color, f.size * pop, Math.min(1, k * 2.4)); }
        const pr = g.prompt;
        if (pr && !g.isPaused && !g.isGameOver) {
            const x = isoX(pr.x, pr.y), y = isoY(pr.x, pr.y) - 98 + Math.sin(t * 4) * 2, key = g.ui.touch.active ? '☝' : keyLabel(g.keyBinds.interact); c.font = `15px ${FONT}`; const w = c.measureText(pr.label).width + 46;
            c.fillStyle = 'rgba(14,10,18,0.9)'; c.strokeStyle = '#c5a059'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x - w / 2, y - 14, w, 27, 6); c.fill(); c.stroke(); c.fillStyle = '#c5a059'; c.beginPath(); c.roundRect(x - w / 2 + 5, y - 9, 22, 17, 3); c.fill(); c.textAlign = 'center'; c.fillStyle = '#17101c'; c.fillText(key, x - w / 2 + 16, y + 5); c.fillStyle = '#f2e6c8'; c.textAlign = 'left'; c.fillText(pr.label, x - w / 2 + 34, y + 5);
        }
        // Arrow to the stairs once you have found them, or to the boss.
        const goal = g.boss && !seen(isoX(g.boss.x, g.boss.y), isoY(g.boss.x, g.boss.y), -30) ? g.boss : null;
        if (goal) { const a = Math.atan2(isoY(goal.x - g.player.x, goal.y - g.player.y), isoX(goal.x - g.player.x, goal.y - g.player.y)), px = isoX(g.player.x, g.player.y), py = isoY(g.player.x, g.player.y) - 25; c.save(); c.translate(px + Math.cos(a) * 125, py + Math.sin(a) * 95); c.rotate(a); c.fillStyle = '#ff5a4a'; c.beginPath(); c.moveTo(15, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.fill(); c.restore(); }
    }
}
