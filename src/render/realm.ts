import { RUNES } from '../data/puzzles';
import { SEASONS } from '../data/weather';
import { BIOME_DB, HAZARD_OF } from '../data/world';
import { COS, SQUASH, TILE, tileHash } from '../engine/iso';
import { alpha, drawGlow, shade } from './color';
import { drawHazard, drawProp, nebula, propAt, rootSprite } from './fantasy';
import { TILE_H, TILE_W, tileSet } from './tiles';

/** Weather, the seasons on the ground, puzzles, and the houses of Lanternrest. */
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2, INK = 'rgba(12,8,16,0.85)', wrap = (v: number, n: number) => ((v % n) + n) % n;
const ell = (c: C, x: number, y: number, rx: number, ry: number, fill: string, stroke = false, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); };
const poly = (c: C, pts: number[], fill: string, stroke = true) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); };

// ── Weather ────────────────────────────────────────────────────────────────
const FALL: Record<string, { n: number; col: string[]; vx: number; vy: number; size: number; kind: 'drop' | 'leaf' | 'flake' | 'ember' | 'gust' }> = {
    rain: { n: 110, col: ['#a9cfff'], vx: -150, vy: 900, size: 15, kind: 'drop' }, storm: { n: 190, col: ['#b9c9ff'], vx: -330, vy: 1150, size: 20, kind: 'drop' }, petals: { n: 46, col: ['#ffb3d9', '#ffe0f0', '#ff9ac6'], vx: -46, vy: 58, size: 4.6, kind: 'leaf' }, leaves: { n: 54, col: ['#ff9a4a', '#e2622f', '#ffd36a', '#b8442a'], vx: -74, vy: 74, size: 6, kind: 'leaf' },
    snow: { n: 130, col: ['#ffffff'], vx: -28, vy: 84, size: 2.5, kind: 'flake' }, embers: { n: 60, col: ['#ff8a3a', '#ffcf5a', '#ff5a2a'], vx: -40, vy: 96, size: 2.4, kind: 'ember' }, wind: { n: 24, col: ['#e6fff6'], vx: -760, vy: 70, size: 90, kind: 'gust' },
};
let sheet: HTMLCanvasElement | null = null;
/** Three soft grey clouds side by side, painted once. */
function cloud() { if (sheet) return sheet; sheet = document.createElement('canvas'); sheet.width = 512; sheet.height = 256; const c = sheet.getContext('2d')!; for (let i = 0; i < 34; i++) { const x = 90 + tileHash(i, 1, 300) * 332, y = 80 + tileHash(i, 2, 300) * 96, r = 40 + tileHash(i, 3, 300) * 50, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(214,224,242,0.13)'); g.addColorStop(1, 'rgba(214,224,242,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 256); } return sheet; }

/** Falls between the camera and the world. `flash` is how bright the last lightning still is. */
export function drawWeather(c: C, id: string, cx: number, cy: number, hw: number, hh: number, t: number, flash = 0, light = 1) {
    const f = FALL[id], W = hw * 2 + 160, H = hh * 2 + 160, L = cx - W / 2, T = cy - H / 2;
    if (id === 'fog') { for (let i = 0; i < 11; i++) { const s = 1.5 + tileHash(i, 4, 310) * 1.3, x = L - 300 + wrap(tileHash(i, 1, 310) * (W + 600) - t * (12 + i * 2) - cx, W + 600), y = T + wrap(tileHash(i, 2, 310) * H + Math.sin(t * 0.2 + i) * 20 - cy, H); c.globalAlpha = 0.6 * light; c.drawImage(cloud(), x - 256 * s, y - 128 * s, 512 * s, 256 * s); } c.globalAlpha = 1; }
    if (id === 'heat') { const g = c.createLinearGradient(0, T, 0, T + H); g.addColorStop(0, 'rgba(255,170,60,0.16)'); g.addColorStop(0.5, 'rgba(255,120,40,0.04)'); g.addColorStop(1, 'rgba(255,90,30,0.13)'); c.fillStyle = g; c.fillRect(L, T, W, H); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const x = L + wrap(i * 331 + t * 14 - cx * 0.7, W), k = 60 + Math.sin(t * 0.7 + i) * 20, s = c.createLinearGradient(x, 0, x + k, 0); s.addColorStop(0, 'rgba(255,200,110,0)'); s.addColorStop(0.5, 'rgba(255,200,110,0.075)'); s.addColorStop(1, 'rgba(255,200,110,0)'); c.save(); c.transform(1, 0, -0.35, 1, (cy) * 0.35, 0); c.fillStyle = s; c.fillRect(x, T, k, H); c.restore(); } c.globalCompositeOperation = 'source-over'; }
    if (id === 'aurora') {
        c.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 3; b++) { const col = ['#5affc0', '#7a9cff', '#e08aff'][b]; for (let i = 0; i < 26; i++) { const u = i / 26, x = L + u * W, w = W / 26 + 2, y = T + H * (0.1 + b * 0.09) + Math.sin(u * 7 + t * 0.35 + b * 2) * 46 + Math.sin(u * 15 - t * 0.5) * 16, h = 190 + Math.sin(u * 11 + t * 0.8 + b) * 70, g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, alpha(col, 0)); g.addColorStop(0.2, alpha(col, 0.2 + Math.sin(u * 23 + t * 1.1) * 0.07)); g.addColorStop(1, alpha(col, 0)); c.fillStyle = g; c.fillRect(x, y, w, h); } }
        c.globalCompositeOperation = 'source-over';
    }
    if (f) {
        c.lineCap = 'round';
        for (let i = 0; i < f.n; i++) {
            const a = tileHash(i, 1, 320), b = tileHash(i, 2, 320), d = tileHash(i, 3, 320), sp = 0.7 + d * 0.6, x = L + wrap(a * W + f.vx * sp * t + (f.kind === 'leaf' || f.kind === 'flake' ? Math.sin(t * (0.8 + d) + i) * 34 : 0) - cx, W), y = T + wrap(b * H + f.vy * sp * t - cy, H), col = f.col[i % f.col.length], s = f.size * (0.6 + d * 0.8);
            if (f.kind === 'drop') { c.globalAlpha = 0.24 + d * 0.3; c.strokeStyle = col; c.lineWidth = 1 + d; c.beginPath(); c.moveTo(x, y); c.lineTo(x - f.vx / f.vy * s, y - s); c.stroke(); if (i % 4 === 0) { const k = wrap(t * 1.7 + a, 1), rx = L + wrap(b * W * 3 + i * 97 - cx, W), ry = T + wrap(a * H * 5 + i * 53 - cy, H); c.globalAlpha = (1 - k) * 0.4; c.beginPath(); c.ellipse(rx, ry, k * 11, k * 5, 0, 0, TAU); c.stroke(); } }
            else if (f.kind === 'gust') { const k = Math.sin(t * 1.3 + i * 1.7); if (k < 0) continue; c.globalAlpha = k * 0.24; c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + s * 0.5, y - 12, x + s, y + 10, x + s * 1.7, y - 4); if (i % 3 === 0) c.arc(x + s * 1.7, y - 12, 8, Math.PI / 2, -Math.PI * 0.7, true); c.stroke(); if (i % 2) { c.save(); c.globalAlpha = k * 0.8; c.translate(x, y + 20); c.rotate(t * 7 + i); ell(c, 0, 0, 5, 2, i % 4 === 1 ? '#8fd08a' : '#ffb35a'); c.restore(); } }
            else if (f.kind === 'leaf') { c.save(); c.translate(x, y); c.rotate(t * (1 + d) + i); c.scale(1, 0.35 + Math.abs(Math.sin(t * 1.6 * sp + i)) * 0.65); c.globalAlpha = 0.92; c.fillStyle = col; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.8, s, 0); c.quadraticCurveTo(0, s * 0.8, -s, 0); c.fill(); c.strokeStyle = 'rgba(90,30,20,0.35)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s, 0); c.stroke(); c.restore(); }
            else if (f.kind === 'ember') { drawGlow(c, x, y, s * 5, col, 0.65); c.globalAlpha = 1; ell(c, x, y, s * 0.55, s * 0.55, '#fff3c8'); }
            else { c.globalAlpha = 0.5 + d * 0.45; ell(c, x, y, s * 0.8, s * 0.8, col); if (d > 0.8) drawGlow(c, x, y, s * 5, '#cfe8ff', 0.3); }
        }
        c.globalAlpha = 1;
    }
    if (flash > 0) { c.globalAlpha = Math.min(1, flash) * 0.34; c.fillStyle = '#dcd4ff'; c.fillRect(L, T, W, H); c.globalAlpha = 1; }
}
/** What the season leaves on a tile, in floor space. */
export function drawSeason(c: C, season: string, x: number, y: number, weather: string) {
    const h = tileHash(x, y, 330), p = (i: number) => [6 + tileHash(x + i * 7, y, 331) * 52, 6 + tileHash(x, y + i * 7, 332) * 52] as const, snow = weather === 'snow' || (season === 'winter' && h < 0.4);
    if (snow) { c.fillStyle = 'rgba(240,248,255,0.5)'; for (let i = 0; i < 3; i++) { const [u, v] = p(i), r = 9 + tileHash(x, y, 340 + i) * 12; c.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, q = r * (0.75 + tileHash(x + k, y + i, 341) * 0.45); c.lineTo(u + Math.cos(a) * q, v + Math.sin(a) * q); } c.fill(); } return; }
    if (h > 0.5) return;
    if (season === 'autumn') for (let i = 0; i < 4; i++) { const [u, v] = p(i); c.save(); c.translate(u, v); c.rotate(tileHash(x, i, 333) * 6); ell(c, 0, 0, 5, 2.4, ['#d9682f', '#e8a63f', '#a83f28', '#c98a35'][i]); c.restore(); }
    else if (season === 'spring') for (let i = 0; i < 4; i++) { const [u, v] = p(i); c.save(); c.translate(u, v); c.rotate(tileHash(x, i, 333) * 6); ell(c, 0, 0, 3.6, 2, i % 2 ? '#ffc3e0' : '#ffe9f4'); c.restore(); }
    else if (season === 'summer' && h < 0.16) for (let i = 0; i < 3; i++) { const [u, v] = p(i); for (let k = 0; k < 5; k++) ell(c, u + Math.cos(k * 1.257) * 3, v + Math.sin(k * 1.257) * 3, 2, 2, '#fff2a8'); ell(c, u, v, 1.7, 1.7, '#e88a2a'); }
    if (weather === 'rain' || weather === 'storm') if (h < 0.22) { const [u, v] = p(5); ell(c, u, v, 17, 10, 'rgba(150,190,235,0.24)'); ell(c, u - 4, v - 3, 7, 3, 'rgba(225,240,255,0.26)'); }
}

// ── Puzzles ────────────────────────────────────────────────────────────────
export function drawRune(c: C, t: number, rune: number, lit: boolean) {
    const r = RUNES[rune]; c.lineWidth = 1.6; c.strokeStyle = INK; ell(c, 0, -1, 22, 9, '#3a3644', true); poly(c, [-15, -3, -17, -34, -9, -49, 8, -51, 17, -36, 15, -3], lit ? shade(r.color, 0.62) : '#5f5b6b'); poly(c, [-15, -3, -17, -34, -9, -49, -5, -40, -7, -5], lit ? shade(r.color, 0.85) : '#77728a', false);
    c.save(); c.translate(1, -26 + (lit ? Math.sin(t * 3) * 1.5 : 0)); if (lit) drawGlow(c, 0, 0, 40, r.color, 0.85); c.font = '20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = lit ? 1 : 0.6; c.fillText(r.icon, 0, 1); c.restore(); c.globalAlpha = 1;
    if (lit) for (let i = 0; i < 5; i++) { const k = (t * 0.5 + i / 5) % 1; c.globalAlpha = 1 - k; ell(c, Math.sin(i * 2.4 + t) * 13, -30 - k * 44, 1.7, 1.7, r.color); } c.globalAlpha = 1;
}
export function drawMural(c: C, t: number) {
    c.lineWidth = 1.8; c.strokeStyle = INK; poly(c, [-34, 0, -36, -58, -22, -72, 22, -72, 36, -58, 34, 0], '#6e6474'); poly(c, [-28, -5, -29, -55, -18, -65, 18, -65, 29, -55, 28, -5], '#2b2540');
    const g = c.createLinearGradient(0, -64, 0, -5); g.addColorStop(0, '#3b3f92'); g.addColorStop(1, '#b0607a'); c.save(); c.beginPath(); c.moveTo(-26, -7); c.lineTo(-27, -54); c.lineTo(-17, -63); c.lineTo(17, -63); c.lineTo(27, -54); c.lineTo(26, -7); c.closePath(); c.clip(); c.fillStyle = g; c.fillRect(-30, -66, 60, 62);
    ell(c, 10, -48, 6.5, 6.5, '#ffe9b0'); for (let i = 0; i < 9; i++) ell(c, -24 + tileHash(i, 1, 350) * 48, -60 + tileHash(i, 2, 350) * 26, 1, 1, '#fff'); poly(c, [-30, -5, -20, -30, -8, -14, 4, -34, 18, -12, 30, -26, 30, -5], '#3d2a58', false); for (let i = 0; i < 4; i++) { const x = -18 + i * 12; c.strokeStyle = '#ffd98a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, -7); c.lineTo(x, -15); c.stroke(); ell(c, x, -18, 2.6, 2.6, '#ffd98a'); } c.restore(); drawGlow(c, 0, -36, 46, '#ffd9a0', 0.16 + Math.sin(t * 1.5) * 0.06);
}
export function drawLens(c: C, t: number, dir: number) {
    const [ux, uy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][dir]; c.lineWidth = 1.7; c.strokeStyle = INK; ell(c, 0, -2, 18, 8, '#4a4458', true); poly(c, [-6, -3, -4, -26, 4, -26, 6, -3], '#a9823f'); ell(c, 0, -34, 14, 14, '#c9a04a', true); ell(c, 0, -34, 10, 10, '#fff6d8', true); c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -34, 42 + Math.sin(t * 3) * 4, '#ffe9a8', 0.95); c.restore(); poly(c, [ux * 8 - 5, -34 + uy * 9, ux * 8 + 5, -34 + uy * 9, ux * 21, -34 + uy * 15], '#ffe9a8');
}
/** `lean` 0 bends light like "/", 1 like "\\", seen from above. */
export function drawMirror(c: C, t: number, lean: number, spin: number, done: boolean) {
    c.lineWidth = 1.7; c.strokeStyle = INK; ell(c, 0, -2, 19, 8.5, '#4a4458', true); ell(c, 0, -5, 13, 5.5, '#c9a04a', true); poly(c, [-3, -6, -2, -16, 2, -16, 3, -6], '#a9823f');
    // On screen, "/" lies flat across the view and "\\" points straight at you, so the glass is wide or thin.
    const k = Math.min(1, spin / 0.35), w = 5 + 14 * (lean ? 1 - k : k), top = -48; c.save(); poly(c, [-w - 3, -13, -w - 3, top - 2, -w * 0.4, top - 10, w * 0.4, top - 10, w + 3, top - 2, w + 3, -13], done ? '#e9c451' : '#b48a42'); const g = c.createLinearGradient(-w, top, w, -14); g.addColorStop(0, '#f3fbff'); g.addColorStop(0.45, '#8fc4e8'); g.addColorStop(0.55, '#dff3ff'); g.addColorStop(1, '#5a86b8'); c.fillStyle = g; c.beginPath(); c.moveTo(-w, -16); c.lineTo(-w, top); c.lineTo(-w * 0.35, top - 6); c.lineTo(w * 0.35, top - 6); c.lineTo(w, top); c.lineTo(w, -16); c.closePath(); c.fill(); c.stroke(); c.restore();
    drawGlow(c, 0, -34, 34, '#bfe8ff', 0.22 + Math.sin(t * 2) * 0.06);
}
export function drawCrystal(c: C, t: number, lit: boolean) {
    const col = lit ? '#8dffe6' : '#8a7ac8', y = Math.sin(t * 2) * (lit ? 3 : 1); c.lineWidth = 1.7; c.strokeStyle = INK; ell(c, 0, -1, 20, 9, '#4a4458', true); if (lit) { c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -34, 90, col, 0.9); c.restore(); }
    c.translate(0, y - 8); poly(c, [0, -58, 14, -36, 9, -8, 0, 0, -9, -8, -14, -36], shade(col, 0.8)); poly(c, [0, -58, -14, -36, -9, -8, 0, 0, -2, -34], shade(col, 1.35), false); poly(c, [0, -58, 14, -36, 3, -32], shade(col, 1.15), false); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-14, -36); c.lineTo(-2, -33); c.lineTo(14, -36); c.moveTo(-2, -33); c.lineTo(0, 0); c.stroke();
}
/** The path the light takes, given as screen points. */
export function drawBeam(c: C, pts: { x: number; y: number }[], t: number, hit: boolean) {
    const path = () => { c.beginPath(); pts.forEach(p => c.lineTo(p.x, p.y)); c.stroke(); }; c.save(); c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = hit ? 'rgba(141,255,230,0.28)' : 'rgba(255,226,150,0.24)'; c.lineWidth = 17 + Math.sin(t * 5) * 2; path(); c.strokeStyle = hit ? 'rgba(170,255,240,0.65)' : 'rgba(255,232,170,0.6)'; c.lineWidth = 7; path(); c.strokeStyle = '#fffdf0'; c.lineWidth = 2.4; path();
    const e = pts[pts.length - 1]; drawGlow(c, e.x, e.y, 34 + Math.sin(t * 9) * 5, hit ? '#8dffe6' : '#ffe9a8', 0.9); c.restore();
}
export function drawFace(c: C, t: number, awake: boolean) {
    c.lineWidth = 2; c.strokeStyle = INK; poly(c, [-36, 0, -40, -44, -30, -76, 0, -88, 30, -76, 40, -44, 36, 0], '#6b6878'); poly(c, [-36, 0, -40, -44, -30, -76, -12, -83, -20, -46, -18, 0], '#827f92', false); poly(c, [-28, -56, -5, -50, -7, -44, -29, -48], '#4c4958'); poly(c, [28, -56, 5, -50, 7, -44, 29, -48], '#4c4958'); poly(c, [-5, -50, 5, -50, 9, -26, -9, -26], '#7a7788');
    for (const s of [-1, 1]) { ell(c, s * 16, -42, 8, awake ? 5.4 : 1.4, '#17101c', true); if (awake) { ell(c, s * 16 + Math.sin(t * 0.7) * 3, -42, 3, 3, '#ffb35a'); drawGlow(c, s * 16, -42, 20, '#ff9a3a', 0.75); } }
    const m = awake ? 3 + Math.abs(Math.sin(t * 1.3)) * 3 : 1; c.beginPath(); c.moveTo(-20, -16); c.quadraticCurveTo(0, -20 + m * 0.4, 20, -16); c.quadraticCurveTo(0, -14 + m * 2.4, -20, -16); c.fillStyle = '#17101c'; c.fill(); c.stroke(); for (let i = 0; i < 7; i++) ell(c, -34 + tileHash(i, 1, 360) * 68, -4 - tileHash(i, 2, 360) * 12, 5, 3.4, i % 2 ? '#5c8f4a' : '#74a85a'); ell(c, -22, -76, 9, 5, '#6a9d52');
}
/** A glowing crack down both visible faces of a wall block. The pen stands on the block's top corner. */
export function drawCrack(c: C, t: number, h: number) {
    for (const s of [1, -1]) {
        c.save(); c.transform(COS, COS * SQUASH * s, 0, 1, s > 0 ? -TILE * COS : 0, TILE * COS * SQUASH * (s > 0 ? 1 : 2)); c.translate(0, h); c.lineCap = 'round';
        for (const [w, col] of [[6, 'rgba(0,0,0,0.65)'], [2.2, `rgba(255,214,130,${0.75 + Math.sin(t * 2.4) * 0.25})`]] as const) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(30, -h + 2); c.lineTo(22, -h * 0.74); c.lineTo(38, -h * 0.52); c.lineTo(27, -h * 0.3); c.lineTo(36, -2); c.moveTo(22, -h * 0.74); c.lineTo(9, -h * 0.6); c.moveTo(38, -h * 0.52); c.lineTo(55, -h * 0.64); c.moveTo(27, -h * 0.3); c.lineTo(11, -h * 0.16); c.moveTo(33, -h * 0.4); c.lineTo(52, -h * 0.26); c.stroke(); }
        c.restore();
    }
}
export function drawWaystone(c: C, t: number) {
    c.lineWidth = 1.8; c.strokeStyle = INK; c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -46, 74, '#ffd98a', 0.55 + Math.sin(t * 2) * 0.12); c.restore(); ell(c, 0, 0, 30, 13, '#5a5468', true); ell(c, 0, -4, 24, 10, '#77708a', true); poly(c, [-14, -6, -17, -60, -4, -80, 11, -74, 16, -58, 13, -6], '#6b6680'); poly(c, [-14, -6, -17, -60, -4, -80, -3, -58, -5, -6], '#8e88a6', false);
    c.strokeStyle = '#ffe2a0'; c.lineWidth = 2.4; c.beginPath(); c.arc(2, -48, 8, 0, TAU); c.moveTo(2, -40); c.lineTo(2, -18); c.moveTo(-5, -28); c.lineTo(9, -28); c.stroke(); for (let i = 0; i < 6; i++) { const a = t * 0.8 + i * 1.047, k = Math.sin(a * 2 + i) * 8; ell(c, Math.cos(a) * 27, -46 + Math.sin(a) * 9 + k, 2, 2, '#fff0c4'); drawGlow(c, Math.cos(a) * 27, -46 + Math.sin(a) * 9 + k, 9, '#ffd98a', 0.8); }
}

// ── Lanternrest ────────────────────────────────────────────────────────────
/** Moves the pen into a building's own space: +u along its right side, +v along its left, z up. All numbers are pixels. */
const P = (u: number, v: number, z = 0): [number, number] => [(u - v) * COS, (u + v) * COS * SQUASH - z];
const face = (c: C, pts: [number, number][], fill: string, stroke = true) => { c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); };
interface Shell { wall: string; roof: string; h: number; rise: number; timber?: string; }
/** A plaster box with a pitched roof. Its two visible sides are left (long, facing down-left) and right. */
function shell(c: C, w: number, h: number, s: Shell, t: number, seed: number) {
    const W = w * TILE, H = h * TILE, m = 7, z = s.h, r = z + s.rise; c.lineWidth = 1.8; c.strokeStyle = INK; const L = m, R = W - m, T = m, B = H - m;
    face(c, [P(L, B), P(R, B), P(R, B, z), P(L, B, z)], shade(s.wall, 0.92)); face(c, [P(R, B), P(R, T), P(R, T, z), P(R, B, z)], shade(s.wall, 0.68));
    const tim = s.timber || '#5a3b26', beam = (a: [number, number], b: [number, number], k = 4) => { c.strokeStyle = INK; c.lineWidth = k + 2; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.strokeStyle = tim; c.lineWidth = k; c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.8; };
    for (let i = 0; i <= w; i++) { const u = L + (R - L) * i / w; beam(P(u, B), P(u, B, z)); } beam(P(L, B, 4), P(R, B, 4)); for (let i = 0; i <= h; i++) beam(P(R, B - (B - T) * i / h), P(R, B - (B - T) * i / h, z));
    // Gable on the right, long roof slope facing us.
    const mid = (T + B) / 2, o = 11; face(c, [P(R, B, z), P(R, T, z), P(R, mid, r)], shade(s.wall, 0.75)); face(c, [P(L - o, B + o, z - 7), P(R + o, B + o, z - 7), P(R + o, mid, r + 3), P(L - o, mid, r + 3)], s.roof); face(c, [P(L - o, T - o, z - 7), P(L - o, mid, r + 3), P(R + o, mid, r + 3), P(R + o, T - o, z - 7)], shade(s.roof, 0.7));
    c.save(); c.beginPath(); [P(L - o, B + o, z - 7), P(R + o, B + o, z - 7), P(R + o, mid, r + 3), P(L - o, mid, r + 3)].forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.clip(); c.lineWidth = 1.3; for (let k = 0; k < 7; k++) { const f = k / 7, v = B + o + (mid - B - o) * f, zz = z - 7 + (r + 10 - z) * f, n = w * 6; for (let i = 0; i < n; i++) { const u = L - o + (R - L + o * 2) * (i + (k % 2) * 0.5) / n, [x, y] = P(u, v, zz); c.fillStyle = shade(s.roof, 0.86 + tileHash(i, k + seed, 370) * 0.36); c.beginPath(); c.ellipse(x + 6, y - 2, 10, 8, 0.4, 0, TAU); c.fill(); c.strokeStyle = 'rgba(20,8,16,0.32)'; c.stroke(); } } c.restore(); c.strokeStyle = INK; c.lineWidth = 1.8;
    beam(P(R + o, B + o, z - 7), P(R + o, mid, r + 3), 3); beam(P(R + o, mid, r + 3), P(R + o, T - o, z - 7), 3); void t;
    return { L, R, T, B, z, r, mid };
}
const pane = (c: C, at: (a: number, z: number) => [number, number], a: number, z: number, w: number, h: number, t: number, col = '#ffd98a') => { c.lineWidth = 1.6; c.strokeStyle = INK; face(c, [at(a - 3, z - 3), at(a + w + 3, z - 3), at(a + w + 3, z + h + 3), at(a - 3, z + h + 3)], '#5a3b26'); face(c, [at(a, z), at(a + w, z), at(a + w, z + h), at(a, z + h)], col, false); c.strokeStyle = '#5a3b26'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(...at(a + w / 2, z)); c.lineTo(...at(a + w / 2, z + h)); c.moveTo(...at(a, z + h / 2)); c.lineTo(...at(a + w, z + h / 2)); c.stroke(); const [x, y] = at(a + w / 2, z + h / 2); drawGlow(c, x, y, 34, col, 0.42 + Math.sin(t * 1.7 + a) * 0.05); };
const door = (c: C, at: (a: number, z: number) => [number, number], a: number, w: number, h: number, col: string) => { c.lineWidth = 1.7; c.strokeStyle = INK; face(c, [at(a - 3, 0), at(a + w + 3, 0), at(a + w + 3, h + 4), at(a + w / 2, h + 11), at(a - 3, h + 4)], '#4a3020'); face(c, [at(a, 0), at(a + w, 0), at(a + w, h), at(a + w / 2, h + 6), at(a, h)], col); ell(c, ...at(a + w * 0.8, h * 0.45), 1.8, 1.8, '#ffd98a'); };
const sign = (c: C, x: number, y: number, text: string, t: number) => { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.3 + x) * 0.05); c.lineWidth = 1.6; c.strokeStyle = INK; c.fillStyle = '#7a5230'; c.beginPath(); c.roundRect(-16, 0, 32, 26, 5); c.fill(); c.stroke(); c.font = '17px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(text, 0, 14); c.restore(); };
const smoke = (c: C, x: number, y: number, t: number, col = 'rgba(230,225,240,') => { for (let i = 0; i < 6; i++) { const k = (t * 0.17 + i / 6) % 1; ell(c, x + Math.sin(k * 5 + i) * 9 + k * 22, y - k * 74, 5 + k * 15, 4 + k * 12, `${col}${(1 - k) * 0.3})`); } };

export function drawHouse(c: C, look: number, t: number) {
    const roofs = ['#b0493f', '#4a78a8', '#6a9a4a', '#a86a9a', '#c98a3a', '#4a9a92'], walls = ['#efe0c0', '#e6cfae', '#f0e6d6', '#dccab8'], s = shell(c, 2, 2, { wall: walls[look % 4], roof: roofs[look % 6], h: 50 + (look % 3) * 7, rise: 46 }, t, look), left = (a: number, z: number) => P(s.L + a, s.B, z), right = (a: number, z: number) => P(s.R, s.B - a, z);
    door(c, left, 42, 22, 33, ['#7a4a2a', '#4a6a8a', '#8a3f4a'][look % 3]); pane(c, left, 9, 21, 19, 19, t); pane(c, left, 83, 21, 19, 19, t); pane(c, right, 22, 20, 20, 20, t); pane(c, right, 72, 20, 20, 20, t); pane(c, right, 47, s.z + 6, 17, 15, t);
    c.lineWidth = 1.7; c.strokeStyle = INK; const [x, y] = P(s.L + 26, s.mid + 14, s.r - 12); c.fillStyle = '#8a6a5a'; c.fillRect(x - 8, y - 26, 16, 32); c.strokeRect(x - 8, y - 26, 16, 32); c.fillStyle = '#5a4238'; c.fillRect(x - 10, y - 30, 20, 6); smoke(c, x, y - 32, t + look); for (let i = 0; i < 5; i++) { const [a, b] = left(8 + i * 5, 14); for (let k = 0; k < 4; k++) ell(c, a + Math.cos(k * 1.57) * 2.4, b + Math.sin(k * 1.57) * 2.2, 2, 1.8, ['#ff9ac6', '#fff0a8', '#b3a4ff'][(i + look) % 3]); }
}
export function drawBuilding(c: C, id: string, w: number, h: number, t: number) {
    const W = w * TILE, H = h * TILE; c.lineWidth = 1.8; c.strokeStyle = INK; const base = (col: string, z = 7, m = 4) => { face(c, [P(m, H - m), P(W - m, H - m), P(W - m, H - m, z), P(m, H - m, z)], shade(col, 0.85)); face(c, [P(W - m, H - m), P(W - m, m), P(W - m, m, z), P(W - m, H - m, z)], shade(col, 0.6)); face(c, [P(m, m, z), P(W - m, m, z), P(W - m, H - m, z), P(m, H - m, z)], col); };
    switch (id) {
        case 'home': {
            const s = shell(c, w, h, { wall: '#f2e6cc', roof: '#4a6ab0', h: 54, rise: 50 }, t, 2), left = (a: number, z: number) => P(s.L + a, s.B, z), right = (a: number, z: number) => P(s.R, s.B - a, z); c.lineWidth = 1.7; c.strokeStyle = INK;
            door(c, left, 76, 25, 36, '#2f78c0'); pane(c, left, 20, 20, 24, 21, t); pane(c, left, 128, 20, 24, 21, t); pane(c, right, 24, 20, 22, 21, t); pane(c, right, 72, 20, 22, 21, t); const [hx, hy] = left(88, 54); ell(c, hx, hy, 7, 7, '#ffd98a', true); c.fillStyle = '#e8708a'; c.beginPath(); c.moveTo(hx, hy + 4); c.bezierCurveTo(hx - 7, hy - 2, hx - 3, hy - 6, hx, hy - 2); c.bezierCurveTo(hx + 3, hy - 6, hx + 7, hy - 2, hx, hy + 4); c.fill();
            for (const a of [20, 128]) { const [x0, y0] = left(a - 3, 18), [x1, y1] = left(a + 27, 18); face(c, [[x0, y0], [x1, y1], [x1, y1 + 8], [x0, y0 + 8]], '#8a5a34'); for (let i = 0; i < 6; i++) { const k = i / 5; ell(c, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 3 + Math.sin(t + i) * 0.6, 4, 3.6, ['#ff9ac6', '#fff0a8', '#b3a4ff'][i % 3], true); } }
            const [x, y] = P(s.L + 40, s.mid + 14, s.r - 14); c.fillStyle = '#8a6a5a'; c.fillRect(x - 9, y - 30, 18, 36); c.strokeRect(x - 9, y - 30, 18, 36); c.fillStyle = '#5a4238'; c.fillRect(x - 11, y - 34, 22, 6); smoke(c, x, y - 36, t); break;
        }
        case 'hearth': {
            const [x, y] = P(W / 2, H / 2); ell(c, x, y, 58, 41, '#5f5768', true); ell(c, x, y - 7, 53, 37, '#7d7488', true); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ell(c, x + Math.cos(a) * 42, y - 9 + Math.sin(a) * 28, 10, 8, i % 2 ? '#928aa0' : '#a59db2', true); } ell(c, x, y - 9, 33, 21, '#2a1712', true); for (const r of [-0.5, 0.35, 1.2]) { c.save(); c.translate(x, y - 14); c.rotate(r); c.fillStyle = '#5a3a24'; c.fillRect(-25, -4, 50, 8); c.strokeRect(-25, -4, 50, 8); c.restore(); }
            c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, x, y - 36, 120 + Math.sin(t * 9) * 6, '#ff9a3a', 0.75); c.restore(); for (const [k, col, s] of [[0, '#ff6a2a', 1], [1, '#ffae3a', 0.72], [2, '#fff0b0', 0.42]] as const) for (let i = -2; i < 3; i++) { const f = Math.sin(t * 8 + i * 2 + k), n = (62 - Math.abs(i) * 17) * s + f * 6; c.beginPath(); c.moveTo(x + i * 11 * s - 10 * s, y - 12); c.quadraticCurveTo(x + i * 10 * s - 10 * s, y - 12 - n * 0.6, x + i * 8 * s + f * 4, y - 14 - n); c.quadraticCurveTo(x + i * 10 * s + 11 * s, y - 12 - n * 0.5, x + i * 11 * s + 10 * s, y - 12); c.closePath(); c.fillStyle = alpha(col, 0.86); c.fill(); } for (let i = 0; i < 9; i++) { const k = (t * 0.4 + i / 9) % 1; c.globalAlpha = 1 - k; ell(c, x + Math.sin(i * 3 + t * 2) * 20, y - 50 - k * 90, 1.8, 1.8, '#ffd98a'); } c.globalAlpha = 1; break;
        }
        case 'cafe': {
            const s = shell(c, w, h, { wall: '#f6dcc0', roof: '#b0503f', h: 46, rise: 42 }, t, 3), left = (a: number, z: number) => P(s.L + a, s.B, z), right = (a: number, z: number) => P(s.R, s.B - a, z); c.lineWidth = 1.7; c.strokeStyle = INK;
            door(c, left, 74, 24, 34, '#3a8a7a'); pane(c, left, 14, 14, 46, 22, t, '#ffcf7a'); pane(c, left, 116, 14, 40, 22, t, '#ffcf7a'); pane(c, right, 26, 16, 54, 20, t, '#ffcf7a');
            for (const [a, n] of [[10, 9], [112, 8]] as const) for (let i = 0; i < n; i++) { const [x0, y0] = left(a + i * 6, 44), [x1, y1] = left(a + i * 6 + 6, 44); face(c, [[x0, y0], [x1, y1], [x1 - 5, y1 + 17], [x0 - 5, y0 + 17]], i % 2 ? '#ffffff' : '#e8604a'); }
            { const [x, y] = left(88, 62); ell(c, x, y, 17, 14, '#fff3dc', true); c.font = '19px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText('☕', x, y + 7); } const [x, y] = P(s.L + 120, s.mid + 10, s.r - 12); c.fillStyle = '#8a6a5a'; c.fillRect(x - 8, y - 30, 16, 34); c.strokeRect(x - 8, y - 30, 16, 34); smoke(c, x, y - 32, t); smoke(c, x + 2, y - 36, t + 1.7); break;
        }
        case 'stall': {
            base('#7a5a3a', 4, 6); const post = (u: number, v: number, z: number) => { const [x, y] = P(u, v); c.fillStyle = '#6a452a'; c.fillRect(x - 3.5, y - z, 7, z); c.strokeRect(x - 3.5, y - z, 7, z); }; post(14, 14, 100); post(W - 14, 14, 100); face(c, [P(16, H * 0.6), P(W - 10, H * 0.6), P(W - 10, H * 0.6, 32), P(16, H * 0.6, 32)], '#9a6c40'); face(c, [P(16, H * 0.6, 32), P(W - 10, H * 0.6, 32), P(W - 10, H * 0.36, 32), P(16, H * 0.36, 32)], '#c08a55'); face(c, [P(W - 10, H * 0.6), P(W - 10, H * 0.36), P(W - 10, H * 0.36, 32), P(W - 10, H * 0.6, 32)], '#7a5230'); [['🍎', 30], ['🧪', 56], ['📜', 82], ['🗡️', 106]].forEach(([e, u], i) => { const [x, y] = P(u as number, H * 0.48, 36); c.font = '17px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText(e as string, x, y + (i % 2) * 3); });
            post(14, H - 16, 78); post(W - 12, H - 16, 78); const n = 8; for (let i = 0; i < n; i++) { const a = 4 + (W - 6) * i / n, b = 4 + (W - 6) * (i + 1) / n; face(c, [P(a, 6, 106), P(b, 6, 106), P(b, H - 6, 76), P(a, H - 6, 76)], i % 2 ? '#f5e6c8' : '#c8433f', false); const [x, y] = P((a + b) / 2, H - 6, 74); c.beginPath(); c.arc(x, y - 1, 8.5, 0.1, Math.PI + 0.1); c.fillStyle = i % 2 ? '#e6d3ae' : '#a8332f'; c.fill(); } c.beginPath(); [P(4, 6, 106), P(W - 2, 6, 106), P(W - 2, H - 6, 76), P(4, H - 6, 76)].forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.stroke();
            for (let i = 0; i < 4; i++) { const [x, y] = P(20 + i * 30, H - 6, 62); const col = ['#ffb35a', '#ff8ab0', '#8fd0ff', '#b9ff9a'][i], q = Math.sin(t * 1.6 + i) * 2; c.strokeStyle = INK; ell(c, x + q, y + 9, 7.5, 9.5, col, true); drawGlow(c, x + q, y + 9, 36, col, 0.7); } break;
        }
        case 'workshop': { const s = shell(c, w, h, { wall: '#9a8a7a', roof: '#5a6478', h: 58, rise: 44, timber: '#4a3a34' }, t, 3), left = (a: number, z: number) => P(s.L + a, s.B, z), right = (a: number, z: number) => P(s.R, s.B - a, z); door(c, left, 70, 36, 40, '#6a4a30'); pane(c, left, 18, 20, 26, 22, t, '#ff9a4a'); pane(c, left, 132, 20, 26, 22, t, '#ff9a4a'); pane(c, right, 38, 20, 30, 24, t, '#ff9a4a'); const [x, y] = P(s.R - 32, s.mid + 10, s.r - 8); c.strokeStyle = INK; c.lineWidth = 1.8; c.fillStyle = '#6a5a5a'; c.fillRect(x - 12, y - 46, 24, 54); c.strokeRect(x - 12, y - 46, 24, 54); drawGlow(c, x, y - 48, 30, '#ff8a3a', 0.8); smoke(c, x, y - 50, t * 1.4, 'rgba(90,84,100,'); sign(c, ...left(58, 66), '⚒️', t); { const [a, b] = P(s.L + 30, H + 6); c.strokeStyle = INK; c.lineWidth = 1.8; poly(c, [a - 14, b - 18, a + 16, b - 18, a + 10, b - 10, a + 5, b - 8, a + 7, b, a - 9, b, a - 6, b - 8, a - 12, b - 11], '#6b7180'); } break; }
        case 'garden': {
            base('#6a4a34', 6, 6); for (let i = 0; i < 3; i++) { const v = 18 + i * 34; face(c, [P(14, v, 8), P(W - 14, v, 8), P(W - 14, v + 22, 8), P(14, v + 22, 8)], '#4a3226'); for (let k = 0; k < 9; k++) { const [x, y] = P(24 + k * 18, v + 11, 8), o = Math.sin(t * 1.5 + k + i) * 1.6, col = ['#ff8ac0', '#a5f0c8', '#ffe48a'][i]; c.strokeStyle = '#4f9a55'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y - 9, x + o, y - 17); c.stroke(); for (let q = 0; q < 5; q++) ell(c, x + o + Math.cos(q * 1.257) * 3.6, y - 18 + Math.sin(q * 1.257) * 3, 3, 2.6, col); ell(c, x + o, y - 18, 2, 1.8, '#fff6c8'); if (k % 3 === i % 3) drawGlow(c, x + o, y - 18, 22, col, 0.5); } } c.strokeStyle = INK; c.lineWidth = 1.7;
            const arch = (k: number) => { const [a, b] = P(W * k, 8), [d, e] = P(W * k, H - 8); c.strokeStyle = INK; c.lineWidth = 6.5; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a, b - 96, d, e - 96, d, e); c.stroke(); c.strokeStyle = '#e8dcc6'; c.lineWidth = 4; c.stroke(); for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9, g = 1 - f, x = g ** 3 * a + 3 * g * g * f * a + 3 * g * f * f * d + f ** 3 * d, y = g ** 3 * b + 3 * g * g * f * (b - 96) + 3 * g * f * f * (e - 96) + f ** 3 * e; ell(c, x, y, 7, 5.5, i % 2 ? '#4f8f52' : '#6fb560'); if (i % 2) ell(c, x + 2, y - 2, 3, 3, '#ffb3e2'); } }; arch(0.12); arch(0.5); arch(0.88); break;
        }
        case 'observatory': {
            base('#7a7488', 9, 8); const [x, y] = P(W / 2, H / 2, 9), R = 66; c.fillStyle = '#d8cdb8'; c.beginPath(); c.moveTo(x - R, y); c.lineTo(x - R * 0.92, y - 74); c.lineTo(x + R * 0.92, y - 74); c.lineTo(x + R, y); c.ellipse(x, y, R, R * 0.62, 0, 0, Math.PI); c.closePath(); const g = c.createLinearGradient(x - R, 0, x + R, 0); g.addColorStop(0, '#efe4cc'); g.addColorStop(0.45, '#d8c8ac'); g.addColorStop(1, '#8f7f78'); c.fillStyle = g; c.fill(); c.stroke(); for (const z of [22, 50]) { c.strokeStyle = 'rgba(80,60,60,0.4)'; c.beginPath(); c.ellipse(x, y - z, R * 0.96, R * 0.6, 0, 0.1, Math.PI - 0.1); c.stroke(); } c.strokeStyle = INK;
            ell(c, x, y - 74, R * 0.97, R * 0.6, '#c9a04a', true); c.beginPath(); c.arc(x, y - 80, R * 0.9, Math.PI, 0); c.quadraticCurveTo(x, y - 40, x - R * 0.9, y - 80); c.closePath(); const d = c.createRadialGradient(x - 22, y - 118, 6, x, y - 90, R); d.addColorStop(0, '#8fb4ff'); d.addColorStop(0.5, '#3c5ab0'); d.addColorStop(1, '#22306e'); c.fillStyle = d; c.fill(); c.stroke(); for (let i = 0; i < 14; i++) { const a = Math.PI + tileHash(i, 1, 380) * Math.PI, q = tileHash(i, 2, 380) * R * 0.8; ell(c, x + Math.cos(a) * q, y - 82 + Math.sin(a) * q, 1.4 + (i % 3) * 0.6, 1.4 + (i % 3) * 0.6, i % 3 ? '#fff' : '#ffe48a'); }
            c.save(); c.translate(x + 6, y - 112); c.rotate(-0.72 + Math.sin(t * 0.25) * 0.12); c.fillStyle = '#c9a04a'; c.fillRect(0, -11, 62, 22); c.strokeRect(0, -11, 62, 22); c.fillStyle = '#e6c878'; c.fillRect(58, -14, 14, 28); c.strokeRect(58, -14, 14, 28); drawGlow(c, 74, 0, 30, '#bfe0ff', 0.9); c.restore(); const at = (a: number, z: number): [number, number] => [x + (a - 12), y + R * 0.6 - z + 1]; c.strokeStyle = INK; door(c, (a, z) => at(a, z), 0, 24, 40, '#3c4a8a'); for (const s of [-40, 40]) { ell(c, x + s, y + 2, 7, 11, '#ffd98a', true); drawGlow(c, x + s, y + 2, 30, '#ffd98a', 0.5); } break;
        }
        case 'library': { const s = shell(c, w, h, { wall: '#d6c4a8', roof: '#6a4a8a', h: 68, rise: 48 }, t, 5), left = (a: number, z: number) => P(s.L + a, s.B, z), right = (a: number, z: number) => P(s.R, s.B - a, z); door(c, left, 74, 30, 40, '#5a3a7a'); for (const a of [12, 42, 120, 148]) pane(c, left, a, 18, 20, 36, t, '#ffcf9a'); pane(c, right, 24, 18, 20, 36, t, '#ffcf9a'); pane(c, right, 72, 18, 20, 36, t, '#ffcf9a'); { const [x, y] = right(57, s.z + 18); c.strokeStyle = INK; ell(c, x, y, 11, 13, '#ff9ae0', true); drawGlow(c, x, y, 34, '#ff9ae0', 0.7); } sign(c, ...left(92, 76), '📚', t); for (let i = 0; i < 4; i++) { const a = t * 0.5 + i * 1.57, [x, y] = P(W / 2, H / 2, s.r + 26); c.save(); c.translate(x + Math.cos(a) * 46, y + Math.sin(a) * 15); const f = Math.sin(t * 5 + i) * 5; c.strokeStyle = INK; c.lineWidth = 1.2; poly(c, [0, 0, -11, -4 - f, -11, 4 - f, 0, 7], '#f3e7c8'); poly(c, [0, 0, 11, -4 - f, 11, 4 - f, 0, 7], '#e2d2ac'); c.restore(); } break; }
        case 'riftgate': { base('#5a5478', 10, 8); const [x, y] = P(W / 2, H / 2, 10); c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, x, y - 62, 120, '#a58aff', 0.7); c.restore(); c.save(); c.beginPath(); c.ellipse(x, y - 60, 36, 52, 0, 0, TAU); c.clip(); c.fillStyle = '#140a30'; c.fillRect(x - 60, y - 130, 120, 150); for (let i = 0; i < 40; i++) { const a = i * 2.4 + t * 0.9, r = (i * 9 + t * 16) % 58; c.globalAlpha = 0.4 + (i % 3) * 0.3; ell(c, x + Math.cos(a) * r * 0.65, y - 60 + Math.sin(a) * r, 1.4, 1.4, ['#fff', '#b9a4ff', '#8fe4ff'][i % 3]); } c.globalAlpha = 1; drawGlow(c, x, y - 60, 40, '#cbb4ff', 0.7); c.restore(); for (let i = 0; i < 13; i++) { const a = Math.PI * 0.62 + i / 12 * Math.PI * 1.76; c.save(); c.translate(x + Math.cos(a) * 43, y - 60 + Math.sin(a) * 60); c.rotate(a); c.fillStyle = i % 2 ? '#8a84a8' : '#a49ec2'; c.fillRect(-9, -9, 19, 18); c.strokeRect(-9, -9, 19, 18); if (i % 3 === 0) { c.fillStyle = '#d6c8ff'; c.fillRect(-2, -4, 4, 8); } c.restore(); } ['#ff8ab0', '#ffd98a', '#8fe4c8'].forEach((col, i) => { const s = i - 1; c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x + s * 32, y - 100 + Math.abs(s) * 10); c.quadraticCurveTo(x + s * 32 + Math.sin(t * 2 + i) * 12, y - 76, x + s * 36 + Math.sin(t * 2.3 + i) * 9, y - 52); c.stroke(); }); break; }
        case 'tree': {
            const [x, y] = P(W / 2, H / 2); ell(c, x, y, 76, 50, '#4f7a4a', true); for (const [k, col] of [[7, INK], [0, '#6a4a3e']] as const) { c.strokeStyle = col; c.lineCap = 'round'; const br = (w0: number, pts: number[]) => { c.lineWidth = w0 + k * 0.6; c.beginPath(); c.moveTo(x + pts[0], y + pts[1]); c.quadraticCurveTo(x + pts[2], y + pts[3], x + pts[4], y + pts[5]); c.stroke(); }; br(34, [0, 6, -12, -48, 2, -92]); br(18, [-2, -66, -40, -84, -58, -118]); br(17, [2, -74, 38, -92, 56, -128]); br(12, [-10, 4, -30, 6, -44, 16]); br(12, [10, 4, 28, 8, 40, 18]); br(14, [2, -90, 4, -120, -8, -150]); }
            for (let i = 0; i < 54; i++) { const a = tileHash(i, 1, 390) * TAU, q = Math.sqrt(tileHash(i, 2, 390)), o = Math.sin(t * 0.9 + i) * 1.8; ell(c, x + Math.cos(a) * 100 * q + o, y - 146 + Math.sin(a) * 58 * q, 23, 17, ['#e88fc8', '#f7b0de', '#d676b4', '#ffd0ee', '#c9a0ff'][i % 5]); } for (let i = 0; i < 16; i++) { const a = tileHash(i, 3, 390) * TAU, q = 0.3 + tileHash(i, 4, 390) * 0.6, u = x + Math.cos(a) * 92 * q, v = y - 130 + Math.sin(a) * 46 * q, len = 14 + tileHash(i, 5, 390) * 26, k = Math.sin(t * 1.2 + i) * 2.4, col = ['#ffe48a', '#fff', '#8fe4ff', '#ffb35a'][i % 4]; c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(u, v); c.lineTo(u + k, v + len); c.stroke(); ell(c, u + k, v + len, 3.4, 4.2, col); drawGlow(c, u + k, v + len, 24, col, 0.75); } break;
        }
    }
    c.globalAlpha = 1; c.strokeStyle = INK;
}
export function drawLantern(c: C, t: number, seed: number) {
    const col = ['#ffb35a', '#ff8ab0', '#8fd0ff', '#ffe48a'][seed % 4]; c.lineWidth = 1.6; c.strokeStyle = INK; ell(c, 0, 0, 8, 4, '#4a3a34', true); c.fillStyle = '#5a4034'; c.fillRect(-2.6, -84, 5.2, 84); c.strokeRect(-2.6, -84, 5.2, 84); const q = Math.sin(t * 1.5 + seed) * 1.6; ell(c, q, -72, 9.5, 12, col, true); c.fillStyle = '#5a4034'; c.fillRect(q - 5, -86, 10, 4); c.fillRect(q - 4, -61, 8, 3); c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, q, -72, 48, col, 0.85); c.restore();
}
/** A sagging line of little lights between two posts, in screen space. */
export function drawString(c: C, x1: number, y1: number, x2: number, y2: number, t: number, seed: number) {
    c.strokeStyle = 'rgba(40,26,34,0.8)'; c.lineWidth = 1.4; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + 26 + Math.sin(t + seed) * 2; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(mx, my, x2, y2); c.stroke();
    for (let i = 1; i < 6; i++) { const f = i / 6, g = 1 - f, x = g * g * x1 + 2 * g * f * mx + f * f * x2, y = g * g * y1 + 2 * g * f * my + f * f * y2, col = ['#ffd98a', '#ff9ac6', '#a5e4ff', '#c8ffb0'][(i + seed) % 4]; ell(c, x, y + 4, 3, 3.8, col); drawGlow(c, x, y + 4, 19, col, 0.6 + Math.sin(t * 2 + i + seed) * 0.15); }
}
export function drawPlinth(c: C) { c.lineWidth = 1.7; c.strokeStyle = INK; ell(c, 0, 2, 25, 11, '#6a6478', true); c.fillStyle = '#8a849c'; c.beginPath(); c.moveTo(-21, -22); c.lineTo(-22, 1); c.ellipse(0, 1, 22, 9, 0, Math.PI, 0, true); c.lineTo(21, -22); c.closePath(); c.fill(); c.stroke(); ell(c, 0, -22, 21, 8.5, '#b5afc6', true); c.fillStyle = '#ffd98a'; c.fillRect(-10, -9, 20, 8); c.strokeRect(-10, -9, 20, 8); }

// ── Postcards ──────────────────────────────────────────────────────────────
/** A little floating island in the colours of a biome, for the signposts. */
export function postcard(biome: string, weather: string, depth: number, w: number, h: number) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!, b = BIOME_DB[biome], n = nebula(biome); c.drawImage(n, 0, 0, w, h);
    for (let i = 0; i < 60; i++) ell(c, tileHash(i, 1, 400) * w, tileHash(i, 2, 400) * h * 0.8, 0.6 + tileHash(i, 3, 400) * 1.5, 0.6 + tileHash(i, 3, 400) * 1.5, 'rgba(255,255,255,0.8)');
    const s = w / 400, season = SEASONS[Math.floor((Math.max(1, depth) - 1) / 3) % 4].id, set = tileSet(biome), hz = HAZARD_OF[b.decor] || 0; c.save(); c.translate(w / 2, h * 0.27); c.scale(s, s);
    const has = (x: number, y: number) => x >= 0 && y >= 0 && x < 3 && y < 3; drawGlow(c, 0, 60, 190, b.light, 0.35);
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) if (!has(x + 1, y + 1)) c.drawImage(rootSprite(biome, (x * 7 + y * 3) % 3), (x - y) * TILE * COS - 47, (x + y) * TILE * COS * SQUASH + TILE_H / 2 - 1, 94, 100);
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) { const sx = (x - y) * TILE * COS, sy = (x + y) * TILE * COS * SQUASH; if (hz && x === 2 && y === 0) { c.save(); c.translate(sx, sy); c.transform(COS, COS * SQUASH, -COS, COS * SQUASH, 0, 0); if (hz === 4) { c.fillStyle = '#150b30'; c.fillRect(0, 0, 64, 64); } drawHazard(c, hz, x, y, 1.3, 15); c.restore(); continue; } c.drawImage(set.floors[(x * 3 + y * 5) % 8], sx - TILE_W / 2, sy - 0.75, TILE_W, TILE_H); c.save(); c.translate(sx, sy); c.transform(COS, COS * SQUASH, -COS, COS * SQUASH, 0, 0); drawSeason(c, season, x + depth, y, weather); c.restore(); }
    // One wall behind, and whatever likes to grow here.
    for (const [x, y] of [[0, 0]]) { const sx = (x - y) * TILE * COS, sy = (x + y) * TILE * COS * SQUASH, wl = set.walls[(x + y * 2) % set.walls.length]; c.drawImage(wl, sx - TILE_W / 2, sy + TILE_H - wl.height * TILE_W / wl.width, TILE_W, wl.height * TILE_W / wl.width); }
    const spots = [[1.45, 0.75], [0.6, 1.6], [2.3, 1.7], [1.4, 2.4]]; let k = 0; for (let i = 0; i < 400 && k < spots.length; i++) { const p = propAt(b.decor, i, i * 3 + depth, true); if (!p) continue; const [x, y] = spots[k++]; if (p.kind === 'tree' && k !== 1) { k--; continue; } c.save(); c.translate((x - y) * TILE * COS, (x + y) * TILE * COS * SQUASH); if (p.glow) drawGlow(c, 0, -14, 46, p.glow, 0.5); drawProp(c, p, i, i * 3 + depth, 1.4); c.restore(); }
    c.restore(); c.save(); c.scale(s, s); drawWeather(c, weather, w / s / 2, h / s / 2, w / s / 2, h / s / 2, 4.2 + depth, weather === 'storm' ? 0.25 : 0); c.restore();
    const v = c.createLinearGradient(0, h * 0.74, 0, h); v.addColorStop(0, 'rgba(10,6,18,0)'); v.addColorStop(1, 'rgba(18,13,26,0.92)'); c.fillStyle = v; c.fillRect(0, 0, w, h); return cv;
}

// ── Kept pictures ──────────────────────────────────────────────────────────
const S = 1.6, sprites = new Map<string, { cv: HTMLCanvasElement; at: number }>();
/** Paints something once and again every `every` seconds, so that a whole town costs next to nothing. */
export function kept(key: string, w: number, h: number, ox: number, oy: number, t: number, every: number, paint: (c: C) => void) {
    let k = sprites.get(key); if (!k) { const cv = document.createElement('canvas'); cv.width = w * S; cv.height = h * S; sprites.set(key, k = { cv, at: -1e9 }); }
    if (Math.abs(t - k.at) >= every) { k.at = t; const c = k.cv.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, k.cv.width, k.cv.height); c.setTransform(S, 0, 0, S, ox * S, oy * S); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; paint(c); }
    return k.cv;
}
/** Season scatter as one of 24 ready tiles. */
export const seasonTile = (season: string, weather: string, x: number, y: number) => { const v = Math.floor(tileHash(x, y, 71) * 24); return kept(`tile:${season}:${weather}:${v}`, TILE_W, TILE_H, TILE_W / 2, 0.75, 0, 1e9, c => { c.transform(COS, COS * SQUASH, -COS, COS * SQUASH, 0, 0); drawSeason(c, season, v, v * 3 + 1, weather); }); };
/** Drops everything painted for one screen. */
export const forget = (prefix: string) => { for (const k of sprites.keys()) if (k.startsWith(prefix)) sprites.delete(k); };
