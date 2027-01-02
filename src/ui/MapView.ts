import { mark as talkMark } from '../engine/errands';
import type { Game } from '../engine/Game';
import type { Level } from '../engine/Level';
import { BIOME_DB, HAZARD } from '../data/world';
import { clamp, COS, TILE } from '../engine/iso';
import { rgb } from '../render/color';
import { skipperMark } from '../engine/skipper';
import { $ } from './dom';

const MARKS: [string, string, string][] = [['#ffd9a0', '❂', 'Somewhere worth seeing'], ['#ffb35a', '♨', 'Cold brazier'], ['#ff7a6a', '♜', 'Idol'], ['#bfeaff', '•', 'Lost light'], ['#ffdf9a', '✺', 'Vigil candle'], ['#8fb4ff', '▼', 'Stairs down'], ['#d8d0c0', '▲', 'Stairs up'], ['#ffe27a', '●', 'Merchant'], ['#c58b4a', '■', 'Chest'], ['#fff1b0', '✦', 'Shrine'], ['#6fe0ff', '♥', 'Fountain'], ['#ffd700', '◆', 'Vault door'], ['#bfe8ff', '⇡', 'Updraft'], ['#8fe0ff', '⚓', 'Somewhere to fish'], ['#ffb3d9', '✿', 'Something to cook with'], ['#fff0d0', '⬮', 'An egg'], ['#8fc4ff', '⌂', 'Your house'], ['#ffb36a', '♣', 'Wild creature'], ['#ff9ac0', '♟', 'Another adventurer'], ['#9fb4ff', '◍', 'Wishing well'], ['#c08aff', '✸', 'Rift'], ['#ffb3d9', '❖', 'Companion’s keepsake'], ['#7ec8ff', '?', 'Wanderer'], ['#ffd98a', '☺', 'Lost traveler'], ['#c9b8ff', '◈', 'Puzzle'], ['#ffd98a', '▲', 'Waystone'], ['#ff5a4a', '●', 'Enemy in sight'], ['#ff9af0', '✕', 'Your pin']];

/** The corner minimap and the full map, both turned the same way as the screen. */
export class MapView {
    private tiles = document.createElement('canvas'); private img: ImageData | null = null; private forLevel: Level | null = null;
    private pan = { x: 0, y: 0 }; private zoom = 17; private ready = false;
    constructor(private game: Game) {}

    private bake() {
        const { level: l } = this.game, w = l.width, c = this.tiles.getContext('2d')!;
        if (this.forLevel !== l) { this.forLevel = l; this.tiles.width = this.tiles.height = w; this.img = c.createImageData(w, w); this.pan = { x: 0, y: 0 }; }
        const d = this.img!.data;
        for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4, f = l.fog[y][x]; if (!f) { d[i + 3] = 0; continue; }
            const raw = l.tiles[y][x]; if (raw === 5) { d[i + 3] = 0; continue; } const t = raw === 4 || raw === 6 ? 1 : raw, [r, g, b] = t === 2 ? [255, 215, 0] : rgb(BIOME_DB[l.biomeMap[y][x]].floor), hz = l.hazard[y * w + x], k = t === 1 ? 0.55 : f === 2 ? 1.75 : 1.2;
            d[i] = r * k; d[i + 1] = g * k; d[i + 2] = b * k; d[i + 3] = t === 1 ? 190 : 255;
            if (hz) { const [a, q, z] = hz === HAZARD.lava ? [255, 96, 30] : hz === HAZARD.ice ? [165, 220, 250] : hz === HAZARD.poison ? [100, 210, 80] : [90, 60, 190]; d[i] = a; d[i + 1] = q; d[i + 2] = z; }
        }
        c.putImageData(this.img!, 0, 0);
    }
    private paint(c: CanvasRenderingContext2D, w: number, h: number, s: number, cx: number, cy: number, big: boolean) {
        const { game: g } = this, { level: l } = g; this.bake(); c.clearRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2);
        const at = (x: number, y: number): [number, number] => [(x / TILE - cx - (y / TILE - cy)) * COS * s, (x / TILE - cx + (y / TILE - cy)) * COS * s * 0.8];
        c.save(); c.transform(COS * s, COS * s * 0.8, -COS * s, COS * s * 0.8, 0, 0); c.imageSmoothingEnabled = false; c.drawImage(this.tiles, -cx, -cy); c.restore();
        c.textAlign = 'center'; c.textBaseline = 'middle'; const f = big ? 17 : 15;
        const mark = (x: number, y: number, col: string, ch: string, k = 1) => { const [a, b] = at(x, y); c.font = `bold ${f * k}px sans-serif`; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(ch, a, b); c.fillStyle = col; c.fillText(ch, a, b); };
        for (const e of l.entities) {
            if (e.dead) continue; const fog = l.fogAt(e.x, e.y); if (!fog) continue;
            if (e.type === 'stairs-down') mark(e.x, e.y, '#8fb4ff', '▼', 1.2); else if (e.type === 'stairs-up') mark(e.x, e.y, '#d8d0c0', '▲'); else if (e.type === 'npc') mark(e.x, e.y, '#ffe27a', '●');
            else if (e.type === 'chest' && !e.isCorpse && e.inventory!.length || e.disguised) mark(e.x, e.y, '#c58b4a', '■', 0.85); else if (e.type === 'shrine' && !e.used) mark(e.x, e.y, '#fff1b0', '✦'); else if (e.type === 'fountain' && !e.used) mark(e.x, e.y, '#6fe0ff', '♥', 0.9);
            else if (e.type === 'well' && !e.used) mark(e.x, e.y, '#9fb4ff', '◍'); else if (e.type === 'rift' || e.type === 'rift-home') mark(e.x, e.y, '#c08aff', '✸', 1.2); else if (e.type === 'relic') mark(e.x, e.y, '#ffb3d9', '❖', 1.1); else if (e.type === 'folk') { if (e.lost) mark(e.x, e.y, '#ffd98a', '☺'); else if (l.town && ['!', '?'].includes(talkMark(g, e))) mark(e.x, e.y, '#ffd98a', talkMark(g, e), 1.1); } else if (e.type === 'updraft') mark(e.x, e.y, '#bfe8ff', '⇡', 1.1); else if (e.type === 'thing') { if (e.mark) mark(e.x, e.y, e.markCol || '#ffe9c8', e.mark); } else if (e.type === 'jetty') mark(e.x, e.y, '#8fe0ff', '⚓', 0.9); else if (e.type === 'skipper' && skipperMark()) mark(e.x, e.y, '#ffd98a', skipperMark(), 1.1); else if (e.type === 'windpost') mark(e.x, e.y, '#ff9ac0', '⚑'); else if (e.type === 'gate' || e.type === 'hoard') mark(e.x, e.y, '#fff1b0', '★', 1.2); else if (e.type === 'beacon') mark(e.x, e.y, e.lit === undefined ? '#8f9ac0' : '#ffb35a', '♦'); else if (e.type === 'lever') mark(e.x, e.y, '#b9a4ff', '⇄'); else if (e.type === 'building' && e.id === 'home') mark(e.x, e.y, '#8fc4ff', '⌂', 1.2); else if (e.type === 'champion') mark(e.x, e.y, e.color, '♟', 1.1); else if (e.type === 'keepsake') mark(e.x, e.y, '#ffd9a0', '✿', 1.2); else if (e.type === 'last-door') mark(e.x, e.y, '#c9cfff', '∩', 1.5); else if (e.type === 'wild') mark(e.x, e.y, '#ffb36a', '♣', 1.1); else if (['mural', 'lens', 'face'].includes(e.type) && !e.used && !e.done) mark(e.x, e.y, '#c9b8ff', '◈'); else if (e.type === 'waystone') mark(e.x, e.y, '#ffd98a', '▲'); else if (e.type === 'building') mark(e.x, e.y, '#ffd98a', '■', 0.9); else if (e.type === 'recruitable_npc') mark(e.x, e.y, '#7ec8ff', '?', 1.1); else if (e.type === 'enemy' && fog === 2) mark(e.x, e.y, '#ff5a4a', '●', e.boss !== undefined ? 1.7 : 0.7); else if (e.item?.type === 'key') mark(e.x, e.y, '#ffd700', '◆');
        }
        if (big) for (let y = 0; y < l.height; y++) for (let x = 0; x < l.width; x++) if (l.tiles[y][x] === 2 && l.fog[y][x]) mark((x + 0.5) * TILE, (y + 0.5) * TILE, '#ffd700', '◆');
        l.pins.forEach(p => mark(p.x, p.y, '#ff9af0', '✕'));
        g.roster.forEach(p => { const [a, b] = at(p.x, p.y), you = p === g.player; c.fillStyle = you ? p.displayColor() : '#7dff9a'; c.strokeStyle = '#fff'; c.lineWidth = you ? 2 : 0.8; c.beginPath(); c.arc(a, b, you ? 5.5 : 3.6, 0, 7); c.fill(); c.stroke(); });
        c.restore();
    }
    mini() { const c = $<HTMLCanvasElement>('mini-map-canvas'), p = this.game.player; this.paint(c.getContext('2d')!, c.width, c.height, 13, p.x / TILE, p.y / TILE, false); }
    draw() { const c = $<HTMLCanvasElement>('map-canvas'), p = this.game.player; this.paint(c.getContext('2d')!, c.width, c.height, this.zoom, p.x / TILE + this.pan.x, p.y / TILE + this.pan.y, true); }
    open() {
        const c = $<HTMLCanvasElement>('map-canvas'); c.width = c.clientWidth; c.height = c.clientHeight; this.pan = { x: 0, y: 0 }; this.draw();
        if (this.ready) return; this.ready = true;
        $('map-legend').innerHTML = MARKS.map(([col, ch, n]) => `<span><i style="color:${col}">${ch}</i>${n}</span>`).join('') + '<em>Drag to move, wheel to zoom, right-click to place or remove a pin.</em>';
        const tile = (dx: number, dy: number) => { const u = dx / (COS * this.zoom), v = dy / (COS * this.zoom * 0.8); return { x: (u + v) / 2, y: (v - u) / 2 }; };
        c.onpointerdown = e => { if (e.button) return; c.setPointerCapture(e.pointerId); c.onpointermove = m => { const t = tile(m.movementX, m.movementY); this.pan.x -= t.x; this.pan.y -= t.y; this.draw(); }; };
        c.onpointerup = () => { c.onpointermove = null; };
        c.onwheel = e => { e.preventDefault(); this.zoom = clamp(this.zoom * (e.deltaY > 0 ? 0.88 : 1.14), 5, 30); this.draw(); };
        c.oncontextmenu = e => {
            e.preventDefault(); const r = c.getBoundingClientRect(), t = tile(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2), p = this.game.player, l = this.game.level;
            const x = p.x + (this.pan.x + t.x) * TILE, y = p.y + (this.pan.y + t.y) * TILE, i = l.pins.findIndex(q => Math.hypot(q.x - x, q.y - y) < TILE * 1.6); if (i >= 0) l.pins.splice(i, 1); else l.pins.push({ x, y }); this.draw();
        };
    }
}
