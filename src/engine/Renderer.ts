import { drawGuard, drawMosaic, drawPlanks, drawShafts, drawTurn, drawWallDress, trapBody, trapFloor, wallDress } from '../render/depths';
import { gloom } from './depths';
import { bridge } from './plans';
import { drawChild, drawDeco, drawKeepsake, drawKite, drawLamp, drawLastDoor, drawPrize, drawSign, drawSteed, drawUpdraft, SADDLE } from '../render/steeds';
import { drawAsleep, drawBeacon, drawCourse, drawFishing, drawGate, drawHoard, drawJetty, drawLever, drawSkipper, drawWindpost } from '../render/isles';
import { drawFurniture, drawRug } from '../render/home';
import { furnitureById } from '../data/home';
import { lampsLeft } from './ruins';
import { skipperMark } from './skipper';
import { STEEDS } from '../data/steeds';
import { rivalById } from '../data/rivals';
import { mark as markOf } from './errands';
import { ready as townReady } from './town';
import { weaponClass, MATERIAL_TIERS } from '../data/items';
import { BIOME_DB, BOSSES, ELITES, ENEMY_DB, HAZARD } from '../data/world';
import { alpha, drawGlow, shade } from '../render/color';
import { drawFamiliar, drawHazard, drawMotes, drawPhoenix, drawProp, drawRelic, drawRift, drawSky, drawWell, propAt, rootSprite, type Prop } from '../render/fantasy';
import { drawBarrel, drawChest, drawCorpse, drawFountain, drawHero, drawMerchant, drawMonster, drawShrine, type HeroLook, type Pose } from '../render/sprites';
import { drawBeam, drawBuilding, drawCrack, drawCrystal, drawFace, drawHouse, drawLantern, drawLens, drawMirror, drawMural, drawPlinth, drawRune, drawString, drawWaystone, drawWeather, kept, seasonTile } from '../render/realm';
import { RUNES } from '../data/puzzles';
import { FINALES } from '../data/finales';
import { seasonOf } from '../data/weather';
import { trace } from './puzzles';
import { petById, stageOf } from '../data/pets';
import { drawPet } from '../render/pets';
import { clampHop, drawThing } from '../render/things';
import '../render/festival';
import '../render/paintings';
import '../render/ship';
import '../render/town-night';
import '../render/evening';
import '../render/camp';
import { drawWanderers } from '../render/giants';
import { profile } from './profile';
import { backMini, overMini, paintOver, underMini } from '../render/minis';
import { FLOOR_VARIANTS, TILE_H, TILE_W, tileSet, WALL_VARIANTS } from '../render/tiles';
import type { Entity } from './entity';
import type { Game } from './Game';
import { clamp, COS, isoX, isoY, lerp, SQUASH, TILE, tileHash, WALL_H } from './iso';
import { AIR, CRACKED, DOOR, OPEN_DOOR, type Level } from './Level';
import { Player } from './Player';
import type { Projectile } from './Projectile';
import { keyLabel } from './binds';
import { loadSettings } from './save';

const RARITY: Record<string, string> = { iron: '#9a9a9a', steel: '#d5dde6', mithril: '#5bc5db', dragon: '#ff5252' };
const ARMOR_TINT: Record<string, string> = { iron: '#77706a', steel: '#8f98a6', mithril: '#5c9fb0', dragon: '#8c3f46' };
const WEAPON_TINT: Record<string, string> = { Ancient: '#aab0ba', Imperial: '#d5dde6', Mithril: '#7fe0f2', Dragonglass: '#7a5cd6', Abyssal: '#4c7ad8', Relic: '#ffb84d', Celestial: '#ffe98a' };
const FONT = "'MedievalSharp', cursive";

const images = new Map<string, HTMLImageElement>();
const image = (src: string) => { let i = images.get(src); if (!i) { i = new Image(); i.src = src; images.set(src, i); } return i.complete && i.naturalWidth ? i : null; };

export function heroLook(p: Player): HeroLook {
    const w = p.equipment.weapon, mat = w ? Object.keys(MATERIAL_TIERS).find(m => w.name.startsWith(m)) : null;
    return { role: p.role, classId: p.role && p.role !== 'Twin Soul' ? undefined : p.classId, wings: p.wingsTimer > 0 || p.fullSets.includes('phoenix') ? 'fire' : p.fullSets.includes('celestial') || p.fullSets.includes('radiant') ? 'light' : p.fullSets.includes('void') || p.fullSets.includes('abyssal') ? 'dark' : undefined, armor: p.equipment.chestplate ? ARMOR_TINT[p.equipment.chestplate.rarity] : '#7b6248', weapon: weaponClass(w).kind, weaponColor: mat ? WEAPON_TINT[mat] : '#b4b8c0', helm: !!p.equipment.helmet };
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
    /** Mist, sky and drifting lights. Off means a plain dark backdrop, for slow machines. */
    fancy = loadSettings().fancy;
    /** A small copy of where the scene is solid, so the light map leaves the sky alone. */
    private mask = document.createElement('canvas'); private mctx = this.mask.getContext('2d')!;
    private props = new WeakMap<Level, (Prop & { x: number; y: number; gx: number; gy: number } | null)[]>();

    constructor(private game: Game) { this.ctx = game.ctx; }
    resize(dpr: number) { this.dpr = dpr; this.light.width = Math.ceil(this.game.width / 3); this.light.height = Math.ceil(this.game.height / 3); this.mask.width = Math.ceil(this.game.width / 2 * Math.min(dpr, 1.4)); this.mask.height = Math.ceil(this.game.height / 2 * Math.min(dpr, 1.4)); }

    draw(dt: number) {
        const { ctx: c, game: g } = this, { level, fx } = g;
        this.t += dt; const t = this.t;
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        const biome = Object.keys(BIOME_DB).find(k => BIOME_DB[k] === level.biomeAt(g.player.x, g.player.y)) || 'crypt', fancy = this.fancy, sky = level.dawn || level.indoors && g.townLevel?.dawn ? 'dawn' : level.indoors || level.cosy ? 'haven' : biome;
        if (fancy) c.clearRect(0, 0, g.width, g.height); else { c.fillStyle = level.paper || '#050408'; c.fillRect(0, 0, g.width, g.height); }
        const sh = fx.shake, ox = sh ? (Math.random() - 0.5) * sh : 0, oy = sh ? (Math.random() - 0.5) * sh : 0;
        const cx = isoX(g.cam.x, g.cam.y), cy = isoY(g.cam.x, g.cam.y);
        c.save(); c.translate(g.width / 2 + ox + (g.mini?.sway?.x || 0), g.height / 2 + oy + (g.mini?.sway?.y || 0)); c.scale(g.zoom, g.zoom); c.translate(-cx, -cy);
        const hw = g.width / 2 / g.zoom, hh = g.height / 2 / g.zoom;
        const seen = (sx: number, sy: number, m = 60) => sx > cx - hw - m && sx < cx + hw + m && sy > cy - hh - m && sy < cy + hh + m + WALL_H;
        this.lights.length = 0; this.list.length = 0;

        if (g.mini) backMini(c, g, t); else if (level.town && !level.indoors && fancy) drawWanderers(c, g, t, g.isSandbox ? ['turtle', 'bear', 'whale'] : profile.giants);
        this.floors(c, seen, dt, t);
        this.groundLayer(c, t, seen); if (g.mini) underMini(c, g, t, seen, this.lights);
        this.collect(seen);
        this.list.sort((a, b) => a.d - b.d);
        const pd = g.player.x + g.player.y, psx = isoX(g.player.x, g.player.y), psy = isoY(g.player.x, g.player.y);
        for (const i of this.list) {
            if (i.k === 0) this.wall(c, i, pd, psx, psy);
            else if (i.k === 1) this.entity(c, i.ref, t);
            else if (i.k === 2) this.hero(c, i.ref, t);
            else if (i.k === 4) { c.save(); c.translate(i.x, i.y); c.globalAlpha = i.ref.v; this.shadow(c, 0, 0, 12); drawProp(c, i.ref.p, i.ref.p.gx, i.ref.p.gy, t); c.restore(); c.globalAlpha = 1; }
            else if (i.k === 5) this.pet(c, i, t);
            else if (i.k === 6) { const b = i.ref; c.save(); c.translate(i.x, i.y); this.shadow(c, 0, 0, 11); c.translate(0, -b.z - clampHop(g.time - b.hop)); drawPet(c, b.kind, t, stageOf(b.love), b); c.restore(); this.lights.push([i.x, i.y - 16, 110, petById(b.kind)!.color, 0.6]); }
            else { c.globalAlpha = this.cover(i.x, i.y + 38 - TILE * COS * SQUASH, i.d, pd, psx, psy); this.torch(c, i, t); c.globalAlpha = 1; }
        }
        this.sceneLights(t);
        if (fancy) { const m = this.mctx; m.globalCompositeOperation = 'copy'; m.drawImage(c.canvas, 0, 0, this.mask.width, this.mask.height); }
        this.applyLight(cx, cy, hw, hh, dt);
        if (fancy) {
            // The light map also painted the empty air. Cut it back out, then slide the sky in underneath.
            c.save(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(this.mask, 0, 0, g.width, g.height); c.restore();
            this.under(c, cx, cy, t, dt, sky);
            if (!level.paper) drawMotes(c, BIOME_DB[biome].decor, cx, cy, hw, hh, t);
        }

        this.beams(c, t); if (this.fancy) drawShafts(c, level, t, seen);
        c.globalCompositeOperation = 'lighter';
        for (const i of this.list) if (i.k === 3) { const f = 0.75 + Math.sin(t * 11 + i.ref.seed * 7) * 0.12; drawGlow(c, i.x, i.y - 8, 46, BIOME_DB[level.biomeMap[i.ref.y][i.ref.x]].light, 0.5 * f); }
        g.projectiles.forEach(p => this.projectile(c, p));
        this.gazes(c, t); this.bursts(c, t);
        for (const s of fx.sparks) { const a = Math.min(1, s.life / s.max * 1.6), sx = isoX(s.x, s.y), sy = isoY(s.x, s.y) - s.z; if (!s.glow) continue; drawGlow(c, sx, sy, s.size * 2.6, s.color, a); }
        c.globalCompositeOperation = 'source-over';
        for (const s of fx.sparks) if (!s.glow) { c.globalAlpha = Math.min(1, s.life / s.max * 1.6); c.fillStyle = s.color; c.fillRect(isoX(s.x, s.y) - s.size / 2, isoY(s.x, s.y) - s.z, s.size * 1.4, s.size * 1.4); }
        c.globalAlpha = 1; drawWeather(c, level.weather, cx, cy, hw, hh, t, g.sky.flash);
        if (g.mini) { overMini(c, g, t, seen); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); paintOver(c, g, c.canvas.width, c.canvas.height, t); c.restore(); }
        if (!g.photo) this.overlay(c, t, seen);
        c.restore();
    }
    /** Paints the sky behind everything already on the canvas. */
    private back = document.createElement('canvas');
    private under(c: CanvasRenderingContext2D, cx: number, cy: number, t: number, dt: number, biome: string) {
        const g = this.game, b = this.back, S = 0.6, w = Math.ceil(g.width * S), h = Math.ceil(g.height * S); if (b.width !== w || b.height !== h) { b.width = w; b.height = h; }
        const x = b.getContext('2d')!; x.setTransform(S, 0, 0, S, 0, 0); x.globalCompositeOperation = 'source-over'; if (g.level.paper) { x.fillStyle = g.level.paper; x.fillRect(0, 0, g.width, g.height); } else drawSky(x, g.width, g.height, cx * g.zoom + (g.mini?.wind || 0) * t, cy * g.zoom, t, dt, biome, true);
        c.save(); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalCompositeOperation = 'destination-over'; c.drawImage(b, 0, 0, g.width, g.height); c.restore();
    }
    private growth(level: Level) {
        let l = this.props.get(level); if (l) return l;
        const busy = new Set(level.entities.filter(e => e.type !== 'enemy').map(e => Math.floor(e.y / TILE) * level.width + Math.floor(e.x / TILE))); l = [];
        for (let y = 0; y < level.height; y++) for (let x = 0; x < level.width; x++) {
            const i = y * level.width + x; if (level.tiles[y][x] !== 0 || level.hazard[i] || level.cosy || level.giant || busy.has(i) || (level.town && level.biomeMap[y][x] !== 'haven')) { l.push(null); continue; }
            const n = level.solid(x, y - 1), w = level.solid(x - 1, y), p = propAt(BIOME_DB[level.biomeMap[y][x]].decor, x, y, n || w);
            l.push(p && { ...p, gx: x, gy: y, x: (x + (w ? 0.27 : 0.25 + tileHash(x, y, 31) * 0.5)) * TILE, y: (y + (n ? 0.27 : 0.25 + tileHash(x, y, 32) * 0.5)) * TILE });
        }
        this.props.set(level, l); return l;
    }
    private pet(c: CanvasRenderingContext2D, i: Item, t: number) {
        const f = i.ref; c.save(); c.translate(i.x, i.y); this.shadow(c, 0, 0, 9); c.translate(0, -f.z - (f.id === 'cat' ? 9 : 0) - Math.sin(clamp(f.leap / 0.3, 0, 1) * Math.PI) * 30); drawFamiliar(c, f.id, t, f.face); c.restore();
        this.lights.push([i.x, i.y - f.z, f.id === 'wisp' ? 230 : 100, ({ wisp: '#ffd98a', drake: '#ff9a4a', fairy: '#8dffc8', jelly: '#7fe6ff' } as Record<string, string>)[f.id] || '#c4b3ff', 0.75]);
    }
    /** Light from every lens you can see, off the mirrors and on. */
    private beams(c: CanvasRenderingContext2D, t: number) {
        const { level } = this.game;
        // Strings of little lights between the lantern posts.
        if (level.town) for (const e of level.entities) if (e.type === 'lantern' && e.next) drawString(c, isoX(e.x, e.y), isoY(e.x, e.y) - 82, isoX(e.next.x, e.next.y), isoY(e.next.x, e.next.y) - 82, t, e.seed, !!(e.out || e.next.out));
        for (const e of level.entities) if (e.type === 'lens' && !e.dead && level.fogAt(e.x, e.y)) { const b = trace(level, e), seen = b.points.filter((p, i) => !i || level.fogAt(p.x, p.y) || level.isWall(p.x, p.y)); drawBeam(c, seen.map(p => ({ x: isoX(p.x, p.y), y: isoY(p.x, p.y) - 34 })), t, b.hit); }
    }
    /** Names and speech for small things. */
    private thingLabel(e: Entity, x: number, y: number, label: (s: string, x: number, y: number, col: string, size: number, a?: number) => void, bubble: (say: string, time: number, x: number, y: number) => void) {
        const g = this.game, near = Math.hypot(e.x - g.player.x, e.y - g.player.y) < 320; if (e.sayTimer > 0) bubble(e.say, Math.min(4.2, e.sayTimer), x, y + (e.sayUp || 0)); else if (e.name && near && !e.hush) label(e.name, x, y - (e.tall || 66), '#ffe9c8', 13);
    }
    /** The long stare of the Dreaming Eye. */
    private gazes(c: CanvasRenderingContext2D, t: number) {
        for (const e of this.game.foes) if (e.gaze > 0 && e.gazeR) {
            const x = isoX(e.x, e.y), y = isoY(e.x, e.y) - 30, tx = isoX(e.x + Math.cos(e.gazeA) * e.gazeR, e.y + Math.sin(e.gazeA) * e.gazeR), ty = isoY(e.x + Math.cos(e.gazeA) * e.gazeR, e.y + Math.sin(e.gazeA) * e.gazeR) - 10; c.lineCap = 'round';
            for (const [w, s] of [[46, 'rgba(255,120,220,0.22)'], [24, 'rgba(255,150,235,0.45)'], [9 + Math.sin(t * 40) * 2, '#ffffff']] as const) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(tx, ty); c.stroke(); } drawGlow(c, tx, ty, 70, '#ff9ae6');
        }
    }

    // ── Ground ─────────────────────────────────────────────────────────────
    private floors(c: CanvasRenderingContext2D, seen: (x: number, y: number, m?: number) => boolean, dt: number, t: number) {
        const { level } = this.game, k = 1 - Math.exp(-dt * 8), W = level.width, grows = this.growth(level), dark = this.game.allTwists.includes('lightsout'), season = level.season || (level.town || this.game.trial ? '' : seasonOf(level.depth).id);
        const back = (x: number, y: number) => level.solid(x, y) && level.tiles[y]?.[x] !== AIR && level.tiles[y]?.[x] !== 6;
        for (let y = 0; y < level.height; y++) for (let x = 0; x < W; x++) {
            const f = level.fog[y][x], i = y * W + x, want = f === 2 ? 1 : f === 1 ? 0.78 : 0;
            if (!f && !level.vis[i]) continue;
            const v = level.vis[i] += (want - level.vis[i]) * k;
            const sx = (x - y) * TILE * COS, sy = (x + y) * TILE * COS * SQUASH;
            if (!seen(sx, sy + 32, 100)) continue;
            const tile = level.tiles[y][x], hz = level.hazard[i];
            // Rock hangs down wherever nothing is known to stand in front.
            if (this.fancy && !level.giant && !level.fog[y + 1]?.[x + 1] && !(level.fog[y][x + 1] && level.fog[y + 1]?.[x])) { c.globalAlpha = v; c.drawImage(rootSprite(level.biomeMap[y][x], (x * 7 + y * 3) % 3), sx - 47, sy + TILE_H / 2 - 1, 94, 120); }
            if (tile === 1 || tile === DOOR || tile === CRACKED) { this.list.push({ d: (x + y + 1) * TILE, k: 0, x: sx, y: sy, ref: { x, y, v, door: tile === DOOR, crack: tile === CRACKED } }); continue; }
            const set = tileSet(level.biomeMap[y][x]);
            c.globalAlpha = v;
            if (hz) {
                const same = (a: number, b: number) => level.hazard[b * W + a] === hz, edge = (same(x, y - 1) ? 0 : 1) | (same(x + 1, y) ? 0 : 2) | (same(x, y + 1) ? 0 : 4) | (same(x - 1, y) ? 0 : 8);
                c.save(); c.translate(sx, sy);
                if (hz === HAZARD.rift) {
                    if (!this.fancy) { c.save(); this.iso(c); c.fillStyle = '#150b30'; c.fillRect(-0.7, -0.7, 65.4, 65.4); c.restore(); }
                    for (const [bit, s] of [[1, 1], [8, -1]]) if (edge & bit) { c.save(); c.transform(COS * s, COS * SQUASH, 0, 1, 0, 0); const g = c.createLinearGradient(0, 0, 0, 30); g.addColorStop(0, shade(BIOME_DB[level.biomeMap[y][x]].wall, s > 0 ? 0.6 : 0.8)); g.addColorStop(1, alpha(BIOME_DB[level.biomeMap[y][x]].wall, 0)); c.fillStyle = g; c.fillRect(0, 0, 64, 30); c.restore(); }
                }
                this.iso(c); drawHazard(c, hz, x, y, t, edge); c.restore();
                if (f === 2 && (x + y) % 2 === 0) this.lights.push([sx, sy + 32, hz === HAZARD.lava ? 170 + Math.sin(t * 2 + x) * 14 : 125, ['', '#ff7a2a', '#a5dcff', '#8aff6a', '#a58aff'][hz], hz === HAZARD.lava ? 0.85 : 0.6]);
                if (f === 2 && hz === HAZARD.lava && Math.random() < dt * 0.35 && !this.game.isPaused) this.game.fx.sparks.push({ x: (x + Math.random()) * TILE, y: (y + Math.random()) * TILE, z: 1, vx: 0, vy: 0, vz: 70, life: 1.1, max: 1.1, size: 3, color: '#ffb13a', grav: 20, glow: true });
                continue;
            }
            const plank = level.plan === 'chasm' || level.plan === 'well' ? bridge(level, x, y) : 0, p = plank ? null : grows[i]; if (p) { const px = isoX(p.x, p.y), py = isoY(p.x, p.y); this.list.push({ d: p.x + p.y, k: 4, x: px, y: py, ref: { p, v } }); if (f === 2 && p.glow && !(dark && p.kind === 'candles')) this.lights.push([px, py - 14, p.r!, p.glow, 0.6]); }
            c.drawImage(set.floors[(level.indoors || level.cosy) && level.biomeMap[y][x] === 'library' ? floorVariant(x, y) % PLAIN : floorVariant(x, y)], sx - TILE_W / 2, sy - 0.75, TILE_W, TILE_H); if (season) c.drawImage(seasonTile(season, level.weather, x, y), sx - TILE_W / 2, sy - 0.75, TILE_W, TILE_H);
            if (plank) { c.save(); c.translate(sx, sy); this.iso(c); drawPlanks(c, plank, x, y); c.restore(); }
            // Contact shadow where a wall stands behind this tile.
            const n = back(x, y - 1), w = back(x - 1, y);
            if (n || w) { c.save(); c.translate(sx, sy); this.iso(c); c.fillStyle = 'rgba(0,0,0,0.3)'; if (n) c.fillRect(0, 0, TILE, 15); if (w) c.fillRect(0, 0, 15, TILE); c.restore(); }
            if (tile === OPEN_DOOR) { c.save(); c.translate(sx, sy); this.iso(c); c.strokeStyle = '#c5a059'; c.lineWidth = 4; c.strokeRect(3, 3, 58, 58); c.restore(); }
            if (f === 2 && BIOME_DB[level.biomeMap[y][x]].decor === 'lava' && floorVariant(x, y) >= PLAIN) this.lights.push([sx, sy + 32, 95 + Math.sin(t * 2 + x) * 10, '#ff5a1f', 0.55]);
            if (f === 2 && tileHash(x, y, 9) < 0.05 && ['void', 'toxic', 'stars', 'garden', 'astral'].includes(BIOME_DB[level.biomeMap[y][x]].decor)) this.lights.push([sx, sy + 32, 110, BIOME_DB[level.biomeMap[y][x]].accent, 0.4]);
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
        for (const e of level.entities) if (e.rugR && (level.fogAt(e.x, e.y + TILE) && seen(isoX(e.x, e.y), isoY(e.x, e.y), 300))) drawMosaic(c, e, BIOME_DB[level.biomeMap[Math.floor(e.y / TILE)][Math.floor(e.x / TILE)]].accent, t);
        drawTurn(c, g, t);
        for (const e of level.entities) if (!e.dead && vis(e)) {
            if (e.type === 'trap') { trapFloor(c, e, t, g); continue; } if (e.enemyType === 'Bulwark') drawGuard(c, e, g.time);
            if (e.type === 'spikes') {
                c.fillStyle = 'rgba(10,8,14,0.75)'; c.fillRect(e.x - 27, e.y - 27, 54, 54); c.strokeStyle = e.phase > 1.6 ? '#c0564a' : '#4a4652'; c.lineWidth = 2; c.strokeRect(e.x - 27, e.y - 27, 54, 54);
                c.fillStyle = '#000'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(e.x - 17 + (i % 3) * 17, e.y - 17 + Math.floor(i / 3) * 17, 4, 0, 7); c.fill(); }
            } else if (e.type === 'furniture' && e.flat) { const f = furnitureById(e.id); c.save(); c.translate(e.x, e.y); if (e.flip) c.rotate(Math.PI / 2); drawRug(c, e.id, f.w, f.h); c.restore(); }
            else if (e.type === 'way-out') { c.fillStyle = '#7a5a34'; c.fillRect(e.x - 27, e.y - 20, 54, 40); c.fillStyle = '#c9a468'; c.fillRect(e.x - 23, e.y - 16, 46, 32); c.fillStyle = '#7a4a2a'; for (let i = 0; i < 4; i++) c.fillRect(e.x - 18 + i * 10, e.y - 10, 5, 20); }
            else if (e.type === 'stairs-down') this.stairs(c, e, t);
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
        // The piece in your hands, and whether it fits there.
        if (g.ghost) { const q = g.ghost; c.fillStyle = q.ok ? 'rgba(140,255,170,0.35)' : 'rgba(255,110,90,0.4)'; c.strokeStyle = q.ok ? '#b0ffc4' : '#ff8a7a'; c.lineWidth = 3; c.fillRect(q.tx * TILE + 2, q.ty * TILE + 2, q.w * TILE - 4, q.h * TILE - 4); c.strokeRect(q.tx * TILE + 2, q.ty * TILE + 2, q.w * TILE - 4, q.h * TILE - 4); if (q.flat) { const f = furnitureById(q.id); c.save(); c.globalAlpha = 0.85; c.translate((q.tx + q.w / 2) * TILE, (q.ty + q.h / 2) * TILE); if (q.flip) c.rotate(Math.PI / 2); drawRug(c, q.id, f.w, f.h); c.restore(); } }
        // Aim marker under the cursor.
        if (!g.isPaused && !g.isGameOver && !g.ui.touch.active && !g.photo) { const m = g.input.mousePosWorld; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2; c.beginPath(); c.arc(m.x, m.y, 11, 0, 7); c.stroke(); }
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
        const add = (o: any, k: number) => { const x = isoX(o.x, o.y), y = isoY(o.x, o.y), big = o.w && k === 1; if (seen(x, y, o.wide || (big ? 280 : 90))) L.push({ d: big ? (o.tx + o.ty + (o.w + o.h) / 2) * TILE : o.x + o.y, k, x, y, ref: o }); };
        for (const e of level.entities) if (!e.dead && !e.type.startsWith('stairs') && level.fogAt(e.x, e.y) === 2) add(e, 1);
        if (!g.mini?.unseen) for (const p of g.roster) if (p === g.player || level.fogAt(p.x, p.y) === 2) add(p, 2);
        if (g.pet && !g.mini?.alone) add(g.pet, 5); if (g.buddy && !level.indoors && !g.mini?.alone) add(g.buddy, 6);
        if (!g.allTwists.includes('lightsout')) for (const o of level.torches) if (level.fog[o.y][o.x] === 2) { const l = o.face === 'l', wx = (o.x + (l ? 0.5 : 1)) * TILE, wy = (o.y + (l ? 1 : 0.5)) * TILE, x = isoX(wx, wy), y = isoY(wx, wy) - 38; if (seen(x, y, 200)) L.push({ d: (o.x + o.y + 1) * TILE + 2, k: 3, x, y, ref: o }); }
    }
    /** Opacity of something standing at (x, y): lower when it would hide you. */
    private cover(x: number, y: number, d: number, pd: number, px: number, py: number) {
        const dx = Math.abs(x - px), dy = y + 32 - py;
        if (d <= pd || dx >= 95 || dy <= -10 || dy >= 125) return 1;
        return lerp(0.24, 1, Math.max(clamp((dx - 45) / 50, 0, 1), clamp((dy - 80) / 45, 0, 1)));
    }
    private wall(c: CanvasRenderingContext2D, i: Item, pd: number, px: number, py: number, t = this.t) {
        const { x, y, v, door, crack } = i.ref, { level } = this.game, set = tileSet(level.biomeMap[y][x]);
        // Walls between you and the camera turn see-through.
        c.globalAlpha = v * this.cover(i.x, i.y, i.d, pd, px, py);
        c.drawImage(set.walls[Math.floor(tileHash(x, y, 4) * WALL_VARIANTS)], i.x - TILE_W / 2, i.y - WALL_H - 0.75, TILE_W, TILE_H + WALL_H);
        const hung = crack || door ? null : this.hang(level, x, y); if (hung) { drawWallDress(c, hung, i.x, i.y - WALL_H, t); if (level.fog[y][x] === 2) this.lights.push([i.x + (hung.side === 'l' ? -24 : 24), i.y + 10, 130, hung.glow, 0.55]); }
        if (crack) { c.save(); c.translate(i.x, i.y - WALL_H); drawCrack(c, t, WALL_H); c.restore(); this.lights.push([i.x, i.y + 14, 120, '#ffd98a', 0.5]); }
        if (door) {
            c.save(); c.translate(i.x, i.y - WALL_H); c.transform(COS, COS * SQUASH, 0, 1, -TILE * COS, TILE * COS * SQUASH);
            c.fillStyle = '#3a2414'; c.fillRect(8, 8, 48, WALL_H - 8); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#6b4526' : '#7a5230'; c.fillRect(10 + k * 11, 10, 10.4, WALL_H - 10); } c.fillStyle = '#c5a059'; c.fillRect(8, 18, 48, 4); c.fillRect(8, 44, 48, 4); c.fillRect(26, 27, 13, 14); c.fillStyle = '#1a1010'; c.beginPath(); c.arc(32.5, 32, 2.6, 0, 7); c.fill(); c.fillRect(31.4, 32, 2.4, 6); c.restore();
            this.lights.push([i.x - 18, i.y + 8, 90, '#ffd75a', 0.7]);
        }
        c.globalAlpha = 1;
    }
    private dressed = new WeakMap<Level, Map<number, ReturnType<typeof wallDress>>>();
    private hang(l: Level, x: number, y: number) { let m = this.dressed.get(l); if (!m) this.dressed.set(l, m = new Map()); const k = y * l.width + x; let q = m.get(k); if (q === undefined) m.set(k, q = wallDress(l, x, y)); return q; }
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
            case 'jetty': drawJetty(c, e.a, t); this.lights.push([x + isoX(Math.cos(e.a), Math.sin(e.a)) * 80, y + isoY(Math.cos(e.a), Math.sin(e.a)) * 80 - 20, 230, '#ffc98a', 0.9]); break;
            case 'skipper': this.shadow(c, 0, 0, 20); drawSkipper(c, t); this.lights.push([x, y - 30, 130, '#ffe0b0', 0.6]); break;
            case 'windpost': this.shadow(c, 0, 0, 14); drawWindpost(c, t); this.lights.push([x, y - 60, 170, '#ffe27a', 0.7]); break;
            case 'gate': drawGate(c, t); this.lights.push([x, y - 30, 220, '#a8dcff', 1]); break;
            case 'beacon': { const on = e.lit !== undefined; this.shadow(c, 0, 0, 20); drawBeacon(c, t, on ? g.time - e.lit : -1); this.lights.push([x, y - 60, on ? 420 + Math.sin(t * 7) * 10 : 110, on ? '#ffb35a' : '#8fa4ff', on ? 1 : 0.5]); break; }
            case 'lever': this.shadow(c, 0, 0, 19); drawLever(c, t, !!e.flip); this.lights.push([x, y - 40, 120, e.flip ? '#ffb35a' : '#8fb4ff', 0.7]); break;
            case 'hoard': { const cold = lampsLeft(g) > 0; drawHoard(c, e.id, t, cold); this.lights.push([x, y - 40, cold ? 130 : 330, '#dfe9ff', cold ? 0.5 : 1]); break; }
            case 'trap': { const q = trapBody(c, e, t); if (q) this.lights.push([x + q[0], y + q[1], q[2], q[3], q[4]]); break; }
            case 'thing': { const q = drawThing(c, e, t, g); if (q) this.lights.push([x + q[0], y + q[1], q[2], q[3], q[4]]); break; }
            case 'furniture': { const f = furnitureById(e.id); if (e.flat) break; c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 4, 36, 21, 0, 0, 7); if (f.w < 2) c.fill(); drawFurniture(c, e.id, t, e.flip); if (f.light) this.lights.push([x, y - 46, f.light[1], f.light[0], 0.9]); break; }
            case 'way-out': { c.lineWidth = 1.6; for (const s of [-1, 1]) { c.save(); c.translate(s * 26, s * 18 + 8); drawLantern(c, t, s + 1); c.restore(); } this.lights.push([x, y - 30, 200, '#ffd98a', 0.8]); break; }
            case 'glim': { const z = 46 + Math.sin(t * 2.4) * 6; c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -z, 74, '#ffd98a', 0.9); drawGlow(c, 0, -z, 30, '#ffffff', 1); c.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) { c.save(); c.translate(0, -z); c.rotate(s * (0.5 + Math.sin(t * 22) * 0.35)); c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(s * 15, -5, 13, 6, 0, 0, 7); c.fill(); c.restore(); } c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(0, -z, 11, 0, 7); c.fill(); c.fillStyle = '#4a3010'; c.beginPath(); c.arc(-3.6, -z - 1, 1.7, 0, 7); c.arc(3.6, -z - 1, 1.7, 0, 7); c.fill(); c.strokeStyle = '#4a3010'; c.lineWidth = 1.3; c.beginPath(); c.arc(0, -z + 2, 3.2, 0.3, 2.8); c.stroke(); this.lights.push([x, y - 30, 330, '#ffe0a0', 1]); break; }
            case 'updraft': if (e.asleep) { drawAsleep(c, t + e.x); break; } drawUpdraft(c, t + e.x); this.lights.push([x, y - 30, 150, '#bfe8ff', 0.8]); break;
            case 'wild': { const q = e.tame ? Math.sin(t * 0.5 + e.seed * 2) : Math.sin(t * 0.4); this.shadow(c, 0, 0, 27); if (q < 0) c.scale(-1, 1); c.scale(1.12, 1.12); drawSteed(c, e.id, t + (e.seed || 0), 0, false); this.lights.push([x, y - 26, 190, STEEDS[e.id].color, 0.9]); break; }
            case 'champion': {
                const r = e.rival ? rivalById(e.rival) : null, look: HeroLook = r ? { role: '', classId: r.classId, armor: r.armor, weapon: r.weapon, weaponColor: r.weaponColor, helm: false } : { role: e.role || '', armor: '#8a8498', weapon: e.role === 'Forest Warden' ? 'bow' : e.role === 'Runic Initiate' ? 'staff' : 'sword', weaponColor: '#dfe4ee', helm: false }, ps = this.pose(e, t, e.color), sw = e.swing > 0, a = Math.atan2(isoY(Math.cos(e.aim || 0), Math.sin(e.aim || 0)), isoX(Math.cos(e.aim || 0), Math.sin(e.aim || 0)));
                this.shadow(c, 0, 0, 18); c.strokeStyle = e.color; c.globalAlpha = 0.7; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 21, 11, 0, 0, 7); c.stroke(); c.globalAlpha = 1; if (e.down) { c.translate(-20, -6); c.rotate(-1.45); } const f = (e.face || 1) < 0; if (f) c.scale(-1, 1); drawHero(c, { ...ps, swing: 0, flash: false }, look, a + (sw && look.weapon !== 'bow' && look.weapon !== 'staff' ? (0.5 - e.swing / 0.22) * 2 : 0), sw, f); this.lights.push([x, y - 20, 150, e.color, 0.65]); break;
            }
            case 'keepsake': this.shadow(c, 0, 0, 12); drawKeepsake(c, t); this.lights.push([x, y - 14, 180, '#ffd9a0', 0.95]); break;
            case 'last-door': this.shadow(c, 0, 0, 36); drawLastDoor(c, t); this.lights.push([x, y - 20, 280, '#a8b4ff', 0.95]); break;
            case 'lamp': { const age = e.lit === undefined ? -1 : g.time - e.lit; drawLamp(c, t, e.n, age); if (age >= 0) this.lights.push([x, y - 20, 330 * Math.min(1, age * 1.5), '#ffcf8a', 1]); break; }
            case 'deco': this.shadow(c, 0, 0, 28); drawDeco(c, e.id, t); this.lights.push([x, y - 30, 150, '#ffd9a0', 0.5]); break;
            case 'prize': this.shadow(c, 0, 0, 34); drawPrize(c, e.id, t, townReady(g, `isle:${e.id}`)); this.lights.push([x, y - 30, 210, '#dfe9ff', 0.6]); break;
            case 'sign': this.shadow(c, 0, 0, 14); drawSign(c); this.lights.push([x, y - 24, 90, '#ffe0b0', 0.5]); break;
            case 'folk': {
                if (e.child) { this.shadow(c, 0, 0, 12); if (e.face < 0) c.scale(-1, 1); drawChild(c, t, e.walk || 0, !!e.moving, g.level.town); this.lights.push([x, y - 14, 150, g.level.town ? '#ffcf7a' : '#b8c4ff', 0.9]); break; }
                if (e.rival) { const r = rivalById(e.rival)!; this.shadow(c, 0, 0, 17); const f = e.face < 0; if (f) c.scale(-1, 1); drawHero(c, { t: t + e.seed, walk: e.walk || 0, moving: !!e.moving, swing: 0, wind: 0, color: r.color, flash: false, boss: false }, { role: '', classId: r.classId, armor: r.armor, weapon: 'fist', weaponColor: r.weaponColor, helm: false }, 0, false, f); this.lights.push([x, y - 20, 100, r.color, 0.5]); break; }
                this.shadow(c, 0, 0, 17); const role = e.role || '', face = e.face < 0; if (face) c.scale(-1, 1); drawHero(c, { t: t + (e.seed || 0), walk: e.walk || 0, moving: !!e.moving, swing: 0, wind: 0, color: e.color, flash: false, boss: false }, { role, armor: shade(e.color, 0.7), weapon: 'fist', weaponColor: '#b4b8c0', helm: false }, 0, false, face);
                this.lights.push([x, y - 20, e.lost ? 150 : 80, '#ffe0b0', e.lost ? 0.8 : 0.4]); break;
            }
            case 'rune': drawRune(c, t, e.rune, !!e.lit); if (e.lit) this.lights.push([x, y - 26, 130, RUNES[e.rune].color, 0.9]); break;
            case 'mural': this.shadow(c, 0, 0, 30); drawMural(c, t); this.lights.push([x, y - 30, 130, '#ffcf9a', 0.75]); break;
            case 'lens': drawLens(c, t, e.dir); this.lights.push([x, y - 30, 150, '#ffe9a8', 0.9]); break;
            case 'mirror': drawMirror(c, t, e.lean, e.spin === undefined ? 9 : g.time - e.spin, !!e.done); this.lights.push([x, y - 30, 100, '#cfe8ff', 0.7]); break;
            case 'crystal': drawCrystal(c, t, !!e.done); this.lights.push([x, y - 30, e.done ? 230 : 95, e.done ? '#8dffe6' : '#b0a4e8', 0.8]); break;
            case 'face': this.shadow(c, 0, 0, 34); drawFace(c, t, !e.used); if (!e.used) this.lights.push([x, y - 40, 150, '#ff9a4a', 0.75]); break;
            case 'waystone': this.shadow(c, 0, 0, 30); drawWaystone(c, t); this.lights.push([x, y - 40, 210, '#ffd98a', 0.95]); break;
            case 'lantern': { const q = e.full ? e.out ? 0 : 0.35 + 0.65 * e.glow / e.full : 1, n = g.level.night || 0; drawLantern(c, t, e.seed, q); if (q) this.lights.push([x, y - 30, (210 + n * 15) * q, ['#ffb35a', '#ff8ab0', '#8fd0ff', '#ffe48a'][e.seed % 4], 0.6 + n * 1.3]); if (e.decoy) { c.save(); c.globalAlpha = 0.6 + Math.sin(t * 9) * 0.2; c.strokeStyle = '#e8d8ff'; c.setLineDash([3, 5]); c.beginPath(); c.ellipse(0, 0, 26, 15, 0, 0, 7); c.stroke(); c.restore(); } if (e.out) { c.save(); c.strokeStyle = 'rgba(20,10,30,0.7)'; c.lineWidth = 9; c.beginPath(); c.ellipse(0, 0, 40, 23, 0, 0, 6.3); c.stroke(); c.strokeStyle = '#ffd98a'; c.lineWidth = 5; c.beginPath(); c.ellipse(0, 0, 40, 23, 0, -1.57, -1.57 + 6.283 * (e.stoke || 0)); c.stroke(); c.restore(); this.lights.push([x, y - 20, 90, '#a89aff', 0.5]); } break; }
            case 'statue': c.drawImage(kept(`statue:${e.role}`, 90, 130, 45, 112, 0, 1e9, k => { drawPlinth(k); k.translate(0, -22); k.filter = 'grayscale(1) brightness(1.5) contrast(0.85)'; drawHero(k, { t: 0, walk: 0, moving: false, swing: 0, wind: 0, color: '#c9c3d6', flash: false, boss: false }, { role: e.role, armor: '#a8a2b8', weapon: e.role === 'Forest Warden' ? 'bow' : e.role === 'Runic Initiate' ? 'staff' : 'sword', weaponColor: '#d8d2e2', helm: false }, 0, false, false); k.filter = 'none'; }), -45, -112, 90, 130); this.lights.push([x, y - 40, 110, e.color, 0.7]); break;
            case 'building': case 'house': {
                // Drawn from its top corner. Turns see-through while you stand behind it.
                const bx = (e.tx - e.ty) * TILE * COS - x, by = (e.tx + e.ty) * TILE * COS * SQUASH - y, W = (e.w + e.h) * TILE * COS + 90, top = 215, H = (e.w + e.h) * TILE * COS * SQUASH + top + 40, ox = e.h * TILE * COS + 45, id = e.type === 'house' ? `house${e.look}` : e.id;
                const pic = kept(`town:${id}`, W, H, ox, top, t, ['hearth', 'riftgate'].includes(e.id) ? 0.06 : 0.18 + (id.charCodeAt(id.length - 1) % 7) * 0.02, k => e.type === 'house' ? drawHouse(k, e.look, t) : drawBuilding(k, e.id, e.w, e.h, t));
                const p = g.player, behind = p.x + p.y < (e.tx + e.ty + (e.w + e.h) / 2) * TILE, dx = Math.abs(isoX(p.x, p.y) - x - bx - (e.w - e.h) * TILE * COS / 2), dy = isoY(p.x, p.y) - y - by; if (behind && dx < W / 2 - 40 && dy > -150 && dy < 60) c.globalAlpha = 0.42;
                c.drawImage(pic, bx - ox, by - top, W, H); c.globalAlpha = 1; const col = ({ hearth: '#ff9a3a', riftgate: '#b9a4ff', tree: '#ffb3e2', garden: '#c8ffb0', library: '#ffb3e6' } as Record<string, string>)[e.id] || '#ffd98a'; this.lights.push([x, y - 20, e.id === 'hearth' ? 430 : 250, col, 0.85], [x + bx * 0.5, y + by * 0.5 - 50, 230, col, 0.5]); break;
            }
            case 'well': this.shadow(c, 0, 0, 32); drawWell(c, t, !!e.used); if (!e.used) this.lights.push([x, y - 22, 150, '#9fb4ff', 0.85]); break;
            case 'rift': case 'rift-home': { const col = e.secret ? '#ff7ad0' : e.type === 'rift' ? '#a58aff' : '#8fffd0'; this.shadow(c, 0, 0, 20); drawRift(c, t + e.x, col); this.lights.push([x, y - 40, 260, col, 1]); break; }
            case 'relic': this.shadow(c, 0, 0, 12); drawRelic(c, t); this.lights.push([x, y - 24, 170, '#ffe48a', 1]); break;
            case 'mirror_image': this.shadow(c, 0, 0, 18); c.globalAlpha = 0.55 + Math.sin(t * 9) * 0.1; if (e.face < 0) c.scale(-1, 1); drawHero(c, { ...this.pose(e, t, e.shade ? '#4a3a6a' : g.player.displayColor()), walk: e.walk || 0 }, heroLook(g.hero), 0.2, e.swing > 0, false); this.lights.push([x, y - 20, 90, '#a29bfe', 0.6]); break;
            case 'barrel': this.shadow(c, 0, 0, 17); drawBarrel(c, !!e.explosive); break;
            case 'shrine': this.shadow(c, 0, 0, 24); drawShrine(c, t, !!e.used); if (!e.used) this.lights.push([x, y - 50, 170, '#ffe48a', 0.9]); break;
            case 'fountain': this.shadow(c, 0, 0, 32); drawFountain(c, t, !!e.used); if (!e.used) this.lights.push([x, y - 16, 150, '#6fe0ff', 0.8]); break;
            case 'spikes': if (e.up || e.phase < 0.12) { const h = e.up ? Math.min(1, (e.phase - 2.2) * 14) * 25 : 8; for (let i = 0; i < 9; i++) { const wx = -17 + (i % 3) * 17, wy = -17 + Math.floor(i / 3) * 17, sx = (wx - wy) * COS, sy = (wx + wy) * COS * SQUASH; c.fillStyle = '#c3cad6'; c.beginPath(); c.moveTo(sx - 3.4, sy); c.lineTo(sx, sy - h); c.lineTo(sx, sy + 1); c.fill(); c.fillStyle = '#6e7686'; c.beginPath(); c.moveTo(sx, sy + 1); c.lineTo(sx, sy - h); c.lineTo(sx + 3.4, sy); c.fill(); } } break;
            case 'item_drop': {
                const it = e.item!, gold = it.id === 'gold_pile', bob = Math.sin(t * 3 + e.x) * 3;
                this.shadow(c, 0, 0, gold ? 9 : 13);
                if (gold) { for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#ffd75a' : '#e2ac34'; c.strokeStyle = '#6b4a12'; c.lineWidth = 1; c.beginPath(); c.ellipse(-5 + (i % 2) * 9, -2 - i * 3, 5.5, 3.4, 0, 0, 7); c.fill(); c.stroke(); } this.lights.push([x, y, 45, '#ffd75a', 0.6]); break; }
                const col = it.legend ? '#ffb347' : it.type === 'key' ? '#ffd75a' : RARITY[it.rarity];
                if (it.legend) { c.save(); c.globalCompositeOperation = 'lighter'; const lg = c.createLinearGradient(0, -330, 0, 0); lg.addColorStop(0, 'rgba(255,180,70,0)'); lg.addColorStop(1, 'rgba(255,205,110,0.75)'); c.fillStyle = lg; c.fillRect(-11 - Math.sin(t * 4) * 2, -330, 22 + Math.sin(t * 4) * 4, 330); for (let i = 0; i < 6; i++) { const k = (t * 0.5 + i / 6) % 1; drawGlow(c, Math.cos(i * 2 + t * 2) * 17, -k * 130, 7, '#ffd98a', 1 - k); } c.restore(); this.lights.push([x, y - 60, 190, col, 0.9]); }
                const gr = c.createLinearGradient(0, -110, 0, 0); gr.addColorStop(0, alpha(col, 0)); gr.addColorStop(1, alpha(col, 0.5)); c.fillStyle = gr; c.fillRect(-7, -110, 14, 110);
                const im = it.image && image(it.image); if (im) c.drawImage(im, -17, -40 + bob, 34, 34); else { c.font = '25px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(it.icon, 0, -13 + bob); }
                this.lights.push([x, y - 18, 85, col, 0.85]);
            }
        }
        c.restore(); c.globalAlpha = 1;
    }
    private pose(e: any, t: number, color: string): Pose { return { t: t + (e.x % 7), walk: e.walk || 0, moving: !!e.moving && !this.game.isPaused, swing: clamp((e.swing || 0) / 0.22, 0, 1), wind: e.windup > 0 ? 1 - e.windup / (e.windupMax || 0.35) : 0, color, flash: e.flash > 0, boss: e.boss !== undefined }; }

    private monster(c: CanvasRenderingContext2D, e: Entity, x: number, y: number, t: number) {
        const size = (e.size || 1) * (e.isSmall ? 0.62 : 1), boss = e.boss !== undefined;
        if (e.under) { c.save(); c.translate(x, y); for (let i = 0; i < 5; i++) { const a = i * 1.3 + t * 3; c.fillStyle = i % 2 ? '#8a7458' : '#6a563f'; c.strokeStyle = 'rgba(12,8,16,.8)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(Math.cos(a) * 14, Math.sin(a) * 7, 9, 5 + Math.sin(t * 20 + i) * 2, 0, 0, 7); c.fill(); c.stroke(); } c.restore(); return; }
        if (e.disguised) { c.save(); c.translate(x, y); this.shadow(c, 0, 0, 24); drawChest(c, false, false); c.restore(); this.lights.push([x, y - 14, 70, '#ffd075', 0.6]); return; }
        const el = e.elite ? ELITES[e.elite] : null, look = boss ? BOSSES[e.boss!].look : ENEMY_DB[e.enemyType!]?.look || 'skeleton', stone = e.petrifiedTimer > 0;
        c.save(); c.translate(x, y); this.shadow(c, 0, 0, 20 * size);
        const ring = e.type === 'enchanted_ally' ? '#7dff9a' : e.named ? '#ffcf5a' : el ? el.color : boss ? '#ff5a4a' : null;
        if (ring) { c.strokeStyle = ring; c.globalAlpha = 0.75; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, 0, 24 * size, 12 * size, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
        if (e.drop > 0) c.translate(0, -e.drop * 420); c.save(); c.scale((e.face || 1) * size, size);
        if (e.thrall) c.globalAlpha = 0.85;
        if (e.enemyType === 'Phantasm') c.globalAlpha = 0.45 + Math.sin(t * 3 + e.x) * 0.25;
        drawMonster(c, look, stone ? { ...this.pose(e, 0, '#9b9aa0'), moving: false } : this.pose(e, t, e.baseColor!));
        c.restore();
        if (e.flash > 0) this.flash(c, size, '#ffffff', boss ? 0.35 : 0.75);
        this.status(c, e, size, t);
        if (e.asleep && !e.awake) { c.font = `19px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#cfe0ff'; for (let i = 0; i < 2; i++) { const q = (t * 0.45 + i / 2 + e.x) % 1; c.globalAlpha = Math.sin(q * Math.PI); c.fillText('z', 9 + q * 13, -56 * size - q * 24); } c.globalAlpha = 1; }
        if (e.windup > 0) { c.font = `bold ${20 * Math.min(1.4, size)}px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#ff5a4a'; c.fillText('!', 0, -70 * size); }
        c.restore();
        const hot = ({ jelly: '#7fe6ff', moth: '#e0a8ff', imp: '#ffd75a', elemental: '#ff8a3a', lich: '#b98bff', reaver: '#9a5cff', ghost: '#9fdcff', tome: '#a8a2ff', drone: '#ff6a4a' } as Record<string, string>)[look];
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
        const level = this.game.level, sky = p.z > 0 && level.isAir(p.x, p.y);
        c.save(); c.translate(x, y); if (!sky) this.shadow(c, 0, 0, 18 * (1 - p.z / 170)); if (p.z > 0) { c.translate(0, -p.z); if (!p.mounted) { c.save(); if (p.face < 0) c.scale(-1, 1); drawKite(c, t); c.restore(); } }
        if (p.mounted) { c.save(); c.scale(p.face * 1.12, 1.12); drawSteed(c, p.mounted, t, p.walk, p.moving && !this.game.isPaused, p.z > 0); c.restore(); c.translate(SADDLE[p.mounted][0] * p.face, -SADDLE[p.mounted][1]); this.lights.push([x, y - p.z - 30, 230, STEEDS[p.mounted].color, 0.8]); }
        if (you && !p.mounted && !p.z) { c.strokeStyle = col; c.globalAlpha = 0.85; c.lineWidth = 2.2; c.beginPath(); c.ellipse(0, 0, 23, 12, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
        if (p.downed) { c.save(); c.translate(-20, -6); c.rotate(-1.45); c.globalAlpha = 0.85; drawHero(c, this.pose({ x: 0 }, 0, col), heroLook(p), 0, false, false); c.restore(); c.restore(); this.lights.push([x, y, 90, '#ff6a6a', 0.7]); return; }
        const swinging = p.swingTime > 0, w = weaponClass(p.equipment.weapon), k = swinging ? 1 - p.swingTime / p.swingMax : 0;
        const melee = !['bow', 'staff'].includes(w.kind), thrust = w.kind === 'spear' || w.kind === 'dagger';
        const wa = p.swingAngle + (swinging && melee && !thrust ? (k - 0.5) * w.arc * 2.2 * p.swingDir : 0), aim = Math.atan2(isoY(Math.cos(wa), Math.sin(wa)), isoX(Math.cos(wa), Math.sin(wa)));
        if (p.ascended) { const q = FINALES[p.role]?.color || '#ffe48a'; c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -34, 52, q, 0.3 + Math.sin(t * 2.4) * 0.07); for (let i = 0; i < 4; i++) { const a = t * 1.3 + i * 1.571; drawGlow(c, Math.cos(a) * 24, -52 + Math.sin(a) * 7, 8, q, 0.9); } c.restore(); }
        const s = p.avatarTimer > 0 ? 1.5 : 1; if (s > 1) { c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -40, 110, '#ffd06a', 0.5 + Math.sin(t * 7) * 0.1); c.globalCompositeOperation = 'source-over'; }
        c.save();
        if (p.etherealTimer > 0) c.globalAlpha = 0.45 + Math.sin(t * 9) * 0.12;
        const face = swinging ? (isoX(Math.cos(p.swingAngle), Math.sin(p.swingAngle)) >= 0 ? 1 : -1) : p.face;
        c.scale(face * s, s);
        if (thrust && swinging) c.translate(Math.sin(k * Math.PI) * 7, 0);
        drawHero(c, { t, walk: p.walk, moving: p.moving && !this.game.isPaused && !p.mounted && !p.z, swing: 0, wind: 0, color: col, flash: false, boss: false }, heroLook(p), aim, swinging, face < 0);
        c.restore();
        if (p.flash > 0) this.flash(c, 1, '#ff3a2a', 0.9);
        if (p.fortressTimer > 0 || p.parryTimer > 0 || p.armorBuffs.length || p.manaShieldTimer > 0) { const q = p.fortressTimer > 0 ? '#dfe6f2' : p.parryTimer > 0 ? '#ffe27a' : p.manaShieldTimer > 0 ? '#5aa8ff' : '#c9d6e6'; c.strokeStyle = q; c.globalAlpha = 0.55 + Math.sin(t * 8) * 0.15; c.lineWidth = 2.4; c.beginPath(); c.ellipse(0, -30, 27, 39, 0, 0, 7); c.stroke(); c.globalAlpha = 0.1; c.fillStyle = q; c.fill(); c.globalAlpha = 1; }
        if (p.ward) { c.globalAlpha = 0.6 + Math.sin(t * 3) * 0.2; c.strokeStyle = '#ffe9a0'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = t * 1.1 + i * 2.094; c.save(); c.translate(Math.cos(a) * 25, -30 + Math.sin(a) * 9); c.beginPath(); c.moveTo(0, -11); c.lineTo(8, -7); c.lineTo(7, 4); c.lineTo(0, 11); c.lineTo(-7, 4); c.lineTo(-8, -7); c.closePath(); c.fillStyle = 'rgba(255,226,140,0.3)'; c.fill(); c.stroke(); c.restore(); } c.globalAlpha = 1; }
        if (p.has('orbitals')) for (const i of [0, 1]) { const a = this.game.time * 3.4 + i * Math.PI, u = Math.cos(a) * 86, w = Math.sin(a) * 86; c.save(); c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 5; k++) { const q = a - k * 0.13; drawGlow(c, isoX(Math.cos(q) * 86, Math.sin(q) * 86), isoY(Math.cos(q) * 86, Math.sin(q) * 86) - 24, 20 - k * 3, '#bfe0ff', 0.8 - k * 0.15); } c.fillStyle = '#fff'; c.beginPath(); c.arc(isoX(u, w), isoY(u, w) - 24, 5, 0, 7); c.fill(); c.restore(); }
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
        for (const b of fx.bursts) if (['explosion', 'shockwave', 'heal_burst', 'shield_burst', 'level', 'cone', 'line_fissure', 'zap', 'meteor', 'phoenix', 'pillar', 'rise', 'ult', 'starfall', 'bolt'].includes(b.type)) this.lights.push([isoX(b.x, b.y), isoY(b.x, b.y) - 10, (b.r || 130) * 1.7, b.color, b.life / b.max]);
        void t;
    }
    /** Multiplies the scene by a low-resolution light map, so darkness really is dark. */
    private dim = 0;
    private applyLight(cx: number, cy: number, hw: number, hh: number, dt: number) {
        const { lctx: l, light, game: g, ctx: c } = this, b = g.level.biomeAt(g.player.x, g.player.y).light;
        this.dim += (gloom(g) - this.dim) * (1 - Math.exp(-dt * 3)); const want = g.level.bright ? [226, 222, 216] : [1, 3, 5].map((o, i) => [46, 42, 60][i] + parseInt(b.slice(o, o + 2), 16) * 0.12 + (({ aurora: [2, 20, 18], heat: [22, 11, 0], embers: [18, 6, 0], snow: [16, 18, 24], storm: [-9, -7, 0], fog: [10, 11, 15], petals: [13, 6, 11],  clear: [6, 7, 12] } as Record<string, number[]>)[g.level.weather]?.[i] || 0) + (g.level.town || g.level.cosy || g.level.giant ? g.level.dawn ? [128, 104, 84][i] : [62, 48, 58][i] * (1 - (g.level.night || 0)) : 0) - (g.level.night || 0) * [44, 40, 20][i]), k = 1 - Math.exp(-dt * 2), fl = g.sky.flash * 120;
        this.ambient = this.ambient.map((v, i) => v + (want[i] - v) * k);
        l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.fillStyle = `rgb(${this.ambient.map(v => Math.min(255, v + fl) | 0).join()})`; l.fillRect(0, 0, light.width, light.height);
        l.globalCompositeOperation = 'lighter'; const s = light.width / (hw * 2), late = g.level.night || 0;
        for (const [x, y, r, col, a] of this.lights) { const sx = (x - cx + hw) * s, sy = (y - cy + hh) * s, sr = r * s; if (sx < -sr || sy < -sr || sx > light.width + sr || sy > light.height + sr) continue; drawGlow(l, sx, sy, sr * (1 - this.dim * 0.34) * (1 - late * 0.22), col, Math.min(1, a * (1 - late * 0.56)) * (1 - this.dim * 0.3)); }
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
            case 'crescent': { const s = (p.opt.size || 34); c.lineWidth = s * 0.42; c.strokeStyle = alpha(col, 0.55); c.lineCap = 'round'; c.beginPath(); c.arc(-s * 0.7, 0, s, -1.05, 1.05); c.stroke(); c.lineWidth = s * 0.16; c.strokeStyle = '#fff3c0'; c.stroke(); drawGlow(c, 0, 0, s * 1.6, col, 0.6); break; }
            case 'petal': c.rotate(t * 7); for (let i = 0; i < 5; i++) { c.rotate(1.2566); c.fillStyle = i % 2 ? '#ffb3e2' : col; c.beginPath(); c.ellipse(7, 0, 7.5, 4, 0, 0, 7); c.fill(); } c.fillStyle = '#fff6c0'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); break;
            case 'phoenix': drawPhoenix(c, t, 1.5); if (!this.game.isPaused) this.game.fx.spray(p.x, p.y, Math.random() < 0.5 ? '#ffb13a' : '#ff5a1f', 2, 90, { vz: 60, grav: 30 }); break;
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
                case 'starfall': { const h = (1 - k) * 520, sx = h * 0.4; const g = c.createLinearGradient(sx, -h, sx + 90, -h - 220); g.addColorStop(0, alpha(col, 0.9)); g.addColorStop(1, alpha(col, 0)); c.strokeStyle = g; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, -h); c.lineTo(sx + 90, -h - 220); c.stroke(); c.translate(sx, -h); drawGlow(c, 0, 0, 46, col); c.rotate(t * 8); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? 6 : 16; c.lineTo(Math.cos(i * 0.628) * q, Math.sin(i * 0.628) * q); } c.closePath(); c.fill(); break; }
                case 'bolt': { let bx = Math.sin(b.x) * 90, by = -640; c.lineCap = 'round'; const pts: number[][] = [[bx, by]]; for (let i = 1; i < 11; i++) { by += 64; bx = bx * 0.72 + (tileHash(i, Math.floor(b.x + b.life * 30), 5) - 0.5) * 78; pts.push([bx, by]); } pts.push([0, 0]); for (const [w, s] of [[20, alpha(col, 0.35)], [9, alpha(col, 0.8)], [3.4, '#ffffff']] as const) { c.globalAlpha = fade; c.strokeStyle = s; c.lineWidth = w; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.stroke(); } drawGlow(c, 0, -10, 150, col, fade); break; }
                case 'toss': { const u = Math.cos(b.angle!) * r * k, v = Math.sin(b.angle!) * r * k, h = 28 + Math.sin(k * Math.PI) * 130, sx = isoX(u, v), sy = isoY(u, v) - h; drawGlow(c, sx, sy, 40, col); c.translate(sx, sy); c.rotate(t * 14); c.fillStyle = '#fff'; c.fillRect(-4, -8, 8, 15); c.fillStyle = col; c.fillRect(-6, -2, 12, 9); break; }
                case 'rise': { const g = c.createLinearGradient(0, -120, 0, 0); g.addColorStop(0, alpha(col, 0)); g.addColorStop(1, alpha(col, 0.75 * fade)); c.fillStyle = g; c.fillRect(-20, -120, 40, 120); this.iso(c); c.rotate(t * 2); c.globalAlpha = fade; c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.stroke(); c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.cos(i * 2.51) * 40, Math.sin(i * 2.51) * 40); c.stroke(); break; }
                case 'phoenix': c.translate(0, -40 - k * 190); c.globalAlpha = Math.min(1, fade * 2); c.rotate(-Math.PI / 2); drawPhoenix(c, t, 1.6 + k * 1.5); break;
                case 'ult': { drawGlow(c, 0, -30, 320 * (0.3 + k), col, fade * 0.8); c.translate(0, -30); c.fillStyle = alpha(col, 0.35 * fade); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + k * 0.9, l = 420 * Math.sqrt(k); c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 14); c.lineTo(Math.cos(a - 0.05) * l, Math.sin(a - 0.05) * l * 0.7); c.lineTo(Math.cos(a + 0.05) * l, Math.sin(a + 0.05) * l * 0.7); c.fill(); } break; }
                case 'pillar': { const w = 34 * Math.sin(Math.min(1, k * 3) * Math.PI / 2) * Math.min(1, fade * 2), g = c.createLinearGradient(0, -900, 0, 0); g.addColorStop(0, alpha(col, 0)); g.addColorStop(0.5, alpha(col, 0.6)); g.addColorStop(1, alpha(col, 0.95)); c.fillStyle = g; c.fillRect(-w, -900, w * 2, 900); c.fillStyle = `rgba(255,255,255,${0.85 * fade})`; c.fillRect(-w * 0.4, -900, w * 0.8, 900); drawGlow(c, 0, 0, 90, col, fade); this.iso(c); c.strokeStyle = '#fff'; c.lineWidth = 4 * fade; c.beginPath(); c.arc(0, 0, 60 * Math.sqrt(k), 0, 7); c.stroke(); break; }
                case 'brambles': this.iso(c); c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.min(1, fade * 2); c.strokeStyle = '#3f6b3a'; c.lineWidth = 6; for (let i = 0; i < 7; i++) { const a = i * 0.9, l = r * Math.min(1, k * 4); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a + 0.5) * l * 0.6, Math.sin(a + 0.5) * l * 0.6, Math.cos(a) * l, Math.sin(a) * l); c.stroke(); c.fillStyle = i % 2 ? '#ff6a9a' : '#ffc0dc'; c.beginPath(); c.arc(Math.cos(a) * l, Math.sin(a) * l, 8, 0, 7); c.fill(); } break;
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
        const bubble = (say: string, time: number, x: number, y: number) => {
                c.font = `14px ${FONT}`; const lines: string[] = []; let line = ''; for (const w of say.split(' ')) { if (c.measureText(line + w).width > 190) { lines.push(line.trim()); line = ''; } line += `${w} `; } lines.push(line.trim());
                const w = Math.max(...lines.map(l => c.measureText(l).width)) + 22, h = lines.length * 17 + 13, by = y - 106 - h; c.globalAlpha = Math.min(1, time * 2.5, (4.2 - time) * 6 + 0.1); c.fillStyle = 'rgba(247,238,215,0.96)'; c.strokeStyle = '#5a3f22'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x - w / 2, by, w, h, 9); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 6, by + h - 1); c.lineTo(x + 1, by + h + 9); c.lineTo(x + 7, by + h - 1); c.fill(); c.fillStyle = '#2c1c10'; c.textAlign = 'center'; lines.forEach((l, i) => c.fillText(l, x, by + 20 + i * 17)); c.globalAlpha = 1;
        };
        for (const e of level.entities) {
            if (e.dead || e.disguised || level.fogAt(e.x, e.y) !== 2) continue;
            const x = isoX(e.x, e.y), y = isoY(e.x, e.y); if (!seen(x, y)) continue;
            const s = (e.size || 1) * (e.isSmall ? 0.62 : 1), top = y - 68 * s - 8;
            if (e.type === 'enemy' && e.sayTimer > 0) bubble(e.say, e.sayTimer, x, y - 70);
            if (e.type === 'enemy' || e.type === 'enchanted_ally') {
                if (e.named || e.guest) label(e.name, x, top - 7, e.named ? '#ffcf5a' : '#9fdcff', e.named ? 16 : 13); else if (e.elite) label(`${ELITES[e.elite].name} ${e.enemyType}`, x, top - 7, ELITES[e.elite].color, 13);
                if (e.boss === undefined && (e.hp! < e.maxHp! || e.elite || e.named)) bar(x, top, (e.named ? 40 : 0) + 46 * Math.min(s, 1.5), e.hp! / e.maxHp!, e.type === 'enchanted_ally' ? '#5fe08a' : e.elite ? ELITES[e.elite].color : '#e8433f');
            } else if (e.type === 'mirror_image') bar(x, top, 40, e.hp! / e.maxHp!, '#a29bfe');
            else if (e.type === 'recruitable_npc') { label(e.name, x, top - 8, '#bfe0ff', 14); label('!', x, top - 24 + Math.sin(t * 4) * 3, '#ffe27a', 25); }
            else if (e.type === 'champion') { label(e.name, x, top - 9, e.color, 14); if (!e.down && e.fighting) bar(x, top, 46, e.hp! / e.maxHp!, '#8fd0ff'); if (e.down) label('down', x, y + 22, '#ff9a9a', 13); else if (!e.ally && !e.calm && !e.met) label('!', x, top - 26 + Math.sin(t * 4) * 3, e.color, 25); if (e.sayTimer > 0) bubble(e.say, Math.min(4.2, e.sayTimer), x, y); }
            else if (e.type === 'thing') this.thingLabel(e, x, y, label, bubble);
            else if (e.type === 'keepsake') label(e.name, x, y - 40, '#ffe6c0', 13);
            else if (e.type === 'updraft') { if (e.name && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 330) label(e.name, x, y - 62, '#dff2ff', 12, 0.9); }
            else if (e.type === 'folk') { const mk = level.town && e.who >= 0 && g.mini?.kind !== 'case' ? markOf(g, e) : ''; if (mk) label(mk, x, top - 20 + Math.sin(t * 4) * 3, mk === '?' ? '#8dffb0' : mk === '!' ? '#ffd98a' : '#b9b4c8', mk === '…' ? 20 : 25); if (e.lost) { label(e.name, x, top - 8, '#ffe0b0', 14); label('!', x, top - 24 + Math.sin(t * 4) * 3, '#ffd98a', 25); } else if (e.name && (e.child || Math.hypot(e.x - g.player.x, e.y - g.player.y) < 230)) label(e.name, x, top - (e.child ? -18 : 4), '#ffe9c8', 12, 0.9); if (e.sayTimer > 0) bubble(e.say, e.sayTimer, x, y); }
            else if (e.type === 'skipper') { const mk = g.isSandbox ? '' : skipperMark(); label('Captain Merrow', x, y - 80, '#ffe9c8', 13); if (mk) label(mk, x, y - 98 + Math.sin(t * 4) * 3, mk === '?' ? '#8dffb0' : mk === '!' ? '#ffd98a' : '#b9b4c8', 25); }
            else if (e.type === 'prize' && g.carry?.stops.includes(e.id)) label(`${g.carry.icon} here!`, x, y - 96 + Math.sin(t * 5) * 4, '#ffe27a', 18);
            else if (e.type === 'npc') { label(e.name, x, top - 12, '#ffe9a8', 14); if (g.quest?.completed) label('?', x, top - 29 + Math.sin(t * 4) * 3, '#ffe27a', 27); }
        }
        for (const p of g.roster) if (p !== g.player && level.fogAt(p.x, p.y) === 2) { const x = isoX(p.x, p.y), y = isoY(p.x, p.y) - 80; label(p.name.split(' ')[0], x, y - 5, p.downed ? '#ff8a8a' : '#cfeaff', 13); if (!p.downed) bar(x, y, 40, p.hp / p.maxHp, '#5fe08a', 4); }
        if (g.focus && !g.focus.dead) { const f = g.focus, x = isoX(f.x, f.y), y = isoY(f.x, f.y); c.save(); c.translate(x, y); c.scale(1, 0.5); c.rotate(t * 1.5); c.strokeStyle = '#ffb36a'; c.lineWidth = 4; const r = 34 * (f.size || 1) + Math.sin(t * 6) * 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, r, i * 1.571, i * 1.571 + 0.9); c.stroke(); } c.restore(); }
        for (const p of g.roster) {
            const x = isoX(p.x, p.y), y = isoY(p.x, p.y);
            if (p === g.second) { c.strokeStyle = '#7dffb0'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, y, 23, 12, 0, 0, 7); c.stroke(); label('P2', x, y + 26, '#7dffb0', 14); }
            else if (p !== g.player && p.order === 'hold') label('⚓', x, y + 25, '#cfeaff', 15);
            if (p.sayTimer > 0 && p.say && level.fogAt(p.x, p.y) === 2) bubble(p.say, p.sayTimer, x, y);
        }
        for (const f of g.fx.texts) { const k = f.life / f.max, pop = k > 0.82 ? 1 + (k - 0.82) * 3.4 : 1; label(f.text, isoX(f.x, f.y), isoY(f.x, f.y) - f.z, f.color, f.size * pop, Math.min(1, k * 2.4)); }
        if (g.race) drawCourse(c, g.race, t, g.time, seen); if (g.fishing) drawFishing(c, g.fishing, isoX(g.player.x, g.player.y), isoY(g.player.x, g.player.y), g.player.face, t);
        if (g.ghost && !g.ghost.flat) { const q = g.ghost; c.save(); c.globalAlpha = q.ok ? 0.9 : 0.55; c.translate(isoX((q.tx + q.w / 2) * TILE, (q.ty + q.h / 2) * TILE), isoY((q.tx + q.w / 2) * TILE, (q.ty + q.h / 2) * TILE)); drawFurniture(c, q.id, t, q.flip); c.restore(); }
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
