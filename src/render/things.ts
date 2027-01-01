import { dishById, plantById } from '../data/cooking';
import type { Entity } from '../engine/entity';
import type { Game } from '../engine/Game';
import { drawGlow, shade } from './color';
import { drawEgg, drawPet } from './pets';
import { stageOf } from '../data/pets';
import { drawHero } from './sprites';

/** Small things that stand about. Each one draws itself at its feet and says how much it glows. */
type C = CanvasRenderingContext2D;
export type Light = [number, number, number, string, number];
export type Painter = (c: C, e: Entity, t: number, g: Game) => void | Light;
const TAU = Math.PI * 2; export const INK = 'rgba(12,8,16,0.85)';
export const ell = (c: C, x: number, y: number, rx: number, ry: number, col: string, line = false, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU); c.fillStyle = col; c.fill(); if (line) c.stroke(); };
export const poly = (c: C, p: number[], col: string, line = true) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fillStyle = col; c.fill(); if (line) c.stroke(); };
export const limb = (c: C, p: number[], w: number, col: string) => { c.lineCap = 'round'; for (const [k, s] of [[w + 2.6, INK], [w, col]] as const) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; };
export const shine = (c: C, x: number, y: number, r: number, col: string, a = 1) => { const o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; drawGlow(c, x, y, r, col, a); c.globalCompositeOperation = o; };
export const shadow = (c: C, r: number, y = 0) => { c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(0, y, r, r * 0.5, 0, 0, 7); c.fill(); };
export const begin = (c: C) => { c.lineWidth = 1.6; c.strokeStyle = INK; c.lineJoin = 'round'; };
export const plate = (c: C, icon: string, x: number, y: number, s = 1) => { ell(c, x, y, 14 * s, 6.4 * s, '#f6f0e4', true); ell(c, x, y - 0.6, 10 * s, 4.2 * s, '#e2d8c6'); c.font = `${Math.round(21 * s)}px sans-serif`; c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText(icon, x, y + 2 * s); };

const PAINT: Record<string, Painter> = {
    herb: (c, e, t) => {
        const p = plantById(e.id)!, s = Math.sin(t * 1.6 + e.x) * 1.6; shadow(c, 12); begin(c); shine(c, 0, -12, 44 + Math.sin(t * 3 + e.x) * 4, p.color, 0.75); const stem = (x: number, h: number) => { c.strokeStyle = '#3f7a3c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x * 0.4, 0); c.quadraticCurveTo(x * 0.5, -h * 0.5, x + s, -h); c.stroke(); begin(c); };
        switch (p.id) {
            case 'mooncap': for (const [x, h, r] of [[-7, 10, 6], [1, 19, 9], [9, 9, 5]]) { limb(c, [x, 0, x + s * 0.4, -h], 3, '#efe6f6'); c.beginPath(); c.ellipse(x + s * 0.4, -h, r, r * 0.85, 0, Math.PI, 0); c.closePath(); c.fillStyle = p.color; c.fill(); c.stroke(); ell(c, x - r * 0.3, -h - r * 0.35, r * 0.2, r * 0.18, '#fff'); } break;
            case 'pepper': for (const [x, h] of [[-8, 16], [0, 22], [8, 15]]) { stem(x, h); poly(c, [x + s - 3, -h, x + s + 3, -h, x + s + 1, -h + 12], p.color); } break;
            case 'mint': for (const [x, h] of [[-8, 13], [-2, 20], [4, 17], [10, 11]]) { stem(x, h); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) ell(c, x + s * 0.6 + q * 4, -h + i * 5, 4, 2.2, i % 2 ? '#6fd0c6' : p.color, true, q * 0.5); } break;
            case 'plum': stem(0, 20); for (const [x, y] of [[-7, -14], [6, -17], [0, -23], [3, -9]]) { ell(c, x + s, y, 4.6, 4.9, '#3c3aa0', true); ell(c, x + s - 1, y - 1.4, 1, 1, '#fff'); ell(c, x + s + 1.6, y + 1, 0.7, 0.7, '#ffe9a8'); } break;
            case 'root': poly(c, [-6, -4, 6, -4, 2, 7, 0, 10, -2, 7], p.color); for (const q of [-0.6, 0, 0.6]) { c.save(); c.translate(0, -4); c.rotate(q + s * 0.03); ell(c, 0, -9, 2.6, 9, '#6fae4a', true); c.restore(); } break;
            case 'wheat': for (let i = 0; i < 6; i++) { const x = -10 + i * 4, h = 17 + (i * 7 % 9); stem(x, h); for (let k = 0; k < 4; k++) ell(c, x + s + (k % 2 ? 2 : -2), -h + k * 2.8, 2.2, 1.6, p.color, true, k % 2 ? 0.6 : -0.6); } break;
            case 'berry': for (const [x, y] of [[-7, -9], [5, -12], [-1, -19]]) { const b = Math.sin(t * 2 + x) * 2; c.strokeStyle = '#7fb06a'; c.beginPath(); c.moveTo(0, 0); c.lineTo(x, y + b); c.stroke(); begin(c); for (let i = 0; i < 6; i++) ell(c, x + Math.cos(i) * 2.6, y + b + Math.sin(i) * 2.6, 2.5, 2.5, i % 2 ? p.color : '#ffb9d0', true); } break;
            default: { stem(0, 22); poly(c, [-8 + s, -26, 8 + s, -26, 10 + s, -14, -10 + s, -14], p.color); ell(c, s, -26, 8, 3, '#ffd97a', true); for (let i = 0; i < 3; i++) { const q = t * 3 + i * 2.1; ell(c, s + Math.cos(q) * 16, -22 + Math.sin(q * 1.3) * 7, 2, 1.5, '#ffd23f', true); } }
        }
        return [0, -14, 120, p.color, 0.7];
    },
    egg: (c, e, t) => { shadow(c, 15); drawEgg(c, e.id, t + e.x, !!e.ripe); return [0, -16, 150, '#fff0d0', 0.8]; },
    critter: (c, e, t, g) => { shadow(c, 13); const h = clampHop(g.time - (e.hop ?? -9)); c.translate(0, -h); drawPet(c, e.id, t + (e.seed || 0) * 1.7, stageOf(e.love || 0), { face: e.face || 1, walk: e.walk || 0, moving: !!e.moving }); return [0, -14, 120, '#ffe6c0', 0.5]; },
    counter: (c, e, _t, g) => { begin(c); const d = dishById(e.id)!; poly(c, [-45, 0, 0, -32, 45, 0, 45, -26, 0, -58, -45, -26], '#6a4528', false); poly(c, [-45, -26, 0, 6, 0, 32, -45, 0], '#8a5c36'); poly(c, [45, -26, 0, 6, 0, 32, 45, 0], '#6a4528'); poly(c, [-45, -26, 0, -58, 45, -26, 0, 6], '#c9965c'); for (const s of [0.33, 0.66]) { c.globalAlpha = 0.4; c.beginPath(); c.moveTo(-45 + 45 * s, -26 + 32 * s); c.lineTo(45 * s, -58 + 32 * s); c.stroke(); c.globalAlpha = 1; } const on = g.mini?.hand?.id === e.id; if (on) shine(c, 0, -30, 60, d.color, 0.9); plate(c, d.icon, 0, -27, 1.35); return [0, -30, 170, d.color, 0.8]; },
    'cafe-table': (c) => { shadow(c, 30, 4); begin(c); poly(c, [-4, 2, 4, 2, 4, -26, -4, -26], '#5a3a24'); ell(c, 0, -24, 31, 16, '#8a5c36', true); ell(c, 0, -28, 31, 16, '#e8d2b0', true); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.fillStyle = i % 2 ? '#d8503f' : '#fff6ea'; c.beginPath(); c.moveTo(0, -28); c.ellipse(0, -28, 31, 16, 0, a, a + TAU / 12); c.fill(); } c.beginPath(); c.ellipse(0, -28, 31, 16, 0, 0, TAU); c.stroke(); ell(c, 0, -30, 15, 7.6, '#fff6ea', true); poly(c, [-2, -32, 2, -32, 2, -41, -2, -41], '#fff2d8'); shine(c, 0, -46, 22, '#ffc46a', 1); ell(c, 0, -44, 1.8, 3.2, '#ffdc7a'); return [0, -42, 190, '#ffcf8a', 0.9]; },
    'lamp-post': (c, e, t) => { shadow(c, 12); begin(c); limb(c, [0, 0, 0, -66], 3.4, '#5a4636'); ell(c, 0, -2, 9, 4.5, '#5a4636', true); const b = Math.sin(t * 7 + e.x) * 2; shine(c, 0, -74, 60 + b, '#ffb85a', 0.9); poly(c, [-9, -66, 9, -66, 6, -84, -6, -84], '#ffdf9a'); poly(c, [-8, -84, 8, -84, 0, -92], '#5a4636'); return [0, -70, 300 + b * 3, '#ffc27a', 1]; },
    'menu-board': c => { shadow(c, 20); begin(c); for (const x of [-17, 17]) limb(c, [x, 2, x * 0.8, -48], 3, '#8a5c36'); poly(c, [-20, -12, 20, -12, 17, -54, -17, -54], '#2a3430'); c.strokeStyle = '#f2ead8'; c.lineWidth = 1.4; for (let i = 0; i < 4; i++) { c.beginPath(); for (let k = 0; k < 9; k++) c.lineTo(-12 + k * 2.6, -45 + i * 8 + (k % 2 ? 1.4 : -1.4)); c.stroke(); } begin(c); },
    diner: (c, e, t) => { shadow(c, 16); drawHero(c, { t: t + e.seed, walk: 0, moving: false, swing: 0, wind: 0, color: e.color, flash: false, boss: false }, { role: e.role || '', armor: shade(e.color, 0.7), weapon: 'fist', weaponColor: '#b4b8c0', helm: false }, 0, false, false); },
};
export const clampHop = (d: number) => d >= 0 && d < 0.4 ? Math.sin(d / 0.4 * Math.PI) * 17 : 0;
export const addPainters = (p: Record<string, Painter>) => { Object.assign(PAINT, p); };
export const drawThing = (c: C, e: Entity, t: number, g: Game): void | Light => PAINT[e.look]?.(c, e, t, g);
