import { shade } from './color';
import { begin, ell, INK, limb, poly, shine } from './things';
import type { Pose } from './sprites';

/** The newer monsters. Each faces right, with its feet at the origin. */
type C = CanvasRenderingContext2D; const TAU = Math.PI * 2;
const walk = (p: Pose, k = 1) => p.moving ? Math.sin(p.walk) * 6 * k : 0, bob = (p: Pose, k = 1) => p.moving ? Math.abs(Math.sin(p.walk)) * -2.4 * k : Math.sin(p.t * 2) * 0.9 * k;
const eye = (c: C, x: number, y: number, r: number, col: string) => { shine(c, x, y, r * 4, col, 0.8); ell(c, x, y, r, r, col); };
export const BEASTS: Record<string, (c: C, p: Pose) => void> = {
    bulwark(c, p) {
        const s = walk(p), k = p.color; begin(c); limb(c, [-7, -20, -7 + s, -2], 8, shade(k, 0.55)); limb(c, [6, -20, 6 - s, -2], 8, shade(k, 0.7)); c.translate(0, bob(p));
        poly(c, [-13, -22, 11, -22, 14, -46, 2, -54, -14, -48], shade(k, 0.8)); poly(c, [-13, -22, 11, -22, 8, -12, -10, -12], '#5a3a3a'); ell(c, -13, -46, 8, 7, k, true); for (let i = 0; i < 3; i++) poly(c, [-20 + i * 5, -50, -17 + i * 5, -60 + Math.abs(i - 1) * 3, -14 + i * 5, -51], shade(k, 1.3));
        poly(c, [-7, -50, -8, -66, 2, -71, 11, -65, 11, -52, 3, -48], k); poly(c, [0, -62, 11, -61, 11, -57, 0, -57], '#14101a', false); eye(c, 5, -59.5, 1.5, '#ff9a5a'); eye(c, 9, -59.3, 1.3, '#ff9a5a'); poly(c, [-3, -69, -14, -84, -2, -80, 6, -72], '#a83a3a');
        // The wall it carries about.
        const q = p.wind > 0 ? p.wind * 11 : p.swing > 0 ? -12 * p.swing : 0; c.save(); c.translate(15 - q, -31 + (p.wind > 0 ? 8 * p.wind : 0)); c.rotate(p.wind > 0 ? -0.25 * p.wind : 0.02); poly(c, [-8, -30, 10, -33, 14, 2, 7, 29, -7, 26, -11, -2], shade(k, 1.15)); poly(c, [-4, -25, 7, -27, 10, 1, 4, 23, -4, 21, -7, -2], '#54403a'); ell(c, 2, -2, 6.5, 8, '#e8c35a', true); ell(c, 1, -4, 2, 2.4, '#fff3c8'); for (const [x, y] of [[-5, -25], [8, -28], [5, 23], [-6, 21]]) ell(c, x, y, 1.7, 1.7, '#e8e2d0'); c.restore();
    },
    drummer(c, p) {
        const s = walk(p), k = p.color, hit = p.swing > 0, d = hit ? -p.swing * 6 : 0; begin(c); limb(c, [-5, -16, -6 + s, -2], 6, '#4a3528'); limb(c, [5, -16, 5 - s, -2], 6, '#5f4534'); c.translate(0, bob(p, 1.4));
        poly(c, [-10, -16, 10, -16, 9, -38, -9, -38], '#7a4a34'); for (let i = 0; i < 4; i++) poly(c, [-10 + i * 5, -16, -5 + i * 5, -16, -7.5 + i * 5, -9], i % 2 ? k : '#d8c8a8');
        ell(c, 0, -49, 10, 10.5, k, true); poly(c, [-9, -50, -21, -58, -9, -43], k); poly(c, [8, -53, 13, -62, 11, -47], k); eye(c, 2, -50, 1.7, '#fff0a0'); eye(c, 7.5, -50, 1.6, '#fff0a0'); poly(c, [0, -44, 10, -44, 8, -40, 2, -40], '#2c1418'); poly(c, [2, -44, 4, -44, 3, -41], '#fff'); poly(c, [7, -44, 9, -44, 8, -41], '#fff'); poly(c, [-9, -57, 9, -58, 5, -63, 0, -60, -5, -64], '#b83a3a');
        c.save(); c.translate(11, -22); c.rotate(-0.1); poly(c, [-12, -10, 14, -10, 11, 11, -9, 11], '#a8503a'); for (let i = 0; i < 4; i++) { c.strokeStyle = '#ffe2a8'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-10 + i * 6.5, -8); c.lineTo(-6 + i * 5, 10); c.stroke(); } begin(c); ell(c, 1, -10, 13.5, 5.4, '#f6e8c8', true); if (hit) shine(c, 1, -12, 36, '#ff9a5a', p.swing); c.restore();
        for (const q of [-1, 1]) { const u = hit ? q * p.swing : Math.sin(p.t * 7 + q) * 0.35; limb(c, [q * 8, -35, q * 10 + 4, -40 + u * 7 + d], 4.6, k); limb(c, [q * 10 + 4, -40 + u * 7 + d, q * 4 + 13, -33 + u * 5], 2.6, '#e8d8b0'); ell(c, q * 4 + 13, -33 + u * 5, 3, 3, '#e8d8b0', true); }
    },
    candle(c, p) {
        const t = p.t, k = p.color, f = Math.sin(t * 12) * 1.6; begin(c); c.translate(0, -3 + Math.sin(t * 2.4) * 2.6 - (p.moving ? Math.abs(Math.sin(p.walk)) * 5 : 0)); ell(c, 0, 1, 16, 6, '#b88a4a', true); ell(c, 0, -1, 12, 4.4, '#e8c06a', true); limb(c, [15, 0, 22, -5, 17, -9], 2.4, '#c9a04a');
        c.beginPath(); c.moveTo(-10, -2); c.lineTo(-10, -38); c.quadraticCurveTo(-11, -44, -4, -43); c.quadraticCurveTo(0, -40, 4, -43); c.quadraticCurveTo(11, -45, 10, -37); c.lineTo(10, -2); c.closePath(); c.fillStyle = k; c.fill(); c.stroke(); for (const [x, y, h] of [[-10, -36, 15], [9, -38, 20], [-3, -42, 9]]) { ell(c, x, y + h * 0.5, 2.8, h * 0.5, shade(k, 1.1), true); }
        ell(c, 1.5, -25, 1.9, 2.8, '#3a2418'); ell(c, 7, -25, 1.7, 2.6, '#3a2418'); c.strokeStyle = '#3a2418'; c.lineWidth = 1.5; c.beginPath(); c.arc(4.5, -19, 2.6, 0.2, 2.9); c.stroke(); ell(c, -1, -20, 2, 1.3, '#ffb0a0'); begin(c); for (const q of [-1, 1]) limb(c, [q * 9, -22, q * 15, -29 + Math.sin(t * 3 + q) * 2 - (p.swing > 0 ? 8 : 0)], 3, shade(k, 0.9));
        limb(c, [0, -42, 1, -49], 1.6, '#4a3424'); shine(c, 1, -58, 66 + f * 4, '#ffc46a', 1); c.beginPath(); c.moveTo(-5, -50); c.quadraticCurveTo(-8, -60, 1 + f, -73); c.quadraticCurveTo(10, -60, 6, -50); c.quadraticCurveTo(0, -46, -5, -50); c.fillStyle = '#ffb13a'; c.fill(); c.beginPath(); c.moveTo(-2, -51); c.quadraticCurveTo(-4, -57, 1 + f * 0.5, -64); c.quadraticCurveTo(6, -57, 3, -51); c.fillStyle = '#fff6d0'; c.fill();
    },
    mole(c, p) {
        const s = walk(p, 0.7), k = p.color; begin(c); ell(c, -8 + s * 0.5, -3, 7, 4, shade(k, 0.6), true); ell(c, 6 - s * 0.5, -3, 7, 4, shade(k, 0.7), true); c.translate(0, bob(p)); ell(c, -3, -19, 20, 18, k, true); ell(c, 1, -13, 13, 11, shade(k, 1.35)); for (let i = 0; i < 4; i++) poly(c, [-20 + i * 6, -32 - i * 1.4, -17 + i * 6, -41 - i, -13 + i * 6, -34 - i], shade(k, 0.7));
        ell(c, 12, -27, 11, 10, k, true); ell(c, 22, -25, 5, 4.2, '#ff9ab0', true); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + p.t; limb(c, [23, -25, 23 + Math.cos(a) * 7, -25 + Math.sin(a) * 6], 1.8, '#ffb3c4'); } c.strokeStyle = '#1a1014'; c.lineWidth = 1.8; c.beginPath(); c.arc(11, -30, 2.4, 0.2, 2.9); c.stroke(); begin(c); ell(c, 9, -36, 8, 3, '#7a7f8c', true); ell(c, 14, -37, 4, 4, '#ffe9a0', true); shine(c, 15, -37, 30, '#ffe27a', 0.8);
        for (const q of [0, 1]) { const u = p.wind > 0 ? -p.wind * 12 : p.swing > 0 ? p.swing * 10 : Math.sin(p.t * 3 + q * 2) * 2; c.save(); c.translate(8 + q * 9, -15 + u * 0.5); c.rotate(-0.3 + u * 0.05); ell(c, 2, 0, 7, 5.4, shade(k, 0.8), true); for (let i = 0; i < 3; i++) poly(c, [6, -4 + i * 3.4, 16, -4 + i * 4, 6, -1 + i * 3.4], '#f0e8d0'); c.restore(); }
    },
    toad(c, p) {
        const k = p.color, h = p.moving ? Math.abs(Math.sin(p.walk * 0.7)) * 9 : 0, q = 1 + Math.sin(p.t * 2.4) * 0.04 + (p.swing > 0 ? p.swing * 0.16 : 0); begin(c); c.translate(0, -h); ell(c, -16, -7, 9, 9, shade(k, 0.7), true); ell(c, -19, -1, 9, 3.4, shade(k, 0.8), true); ell(c, 15, -3, 8, 3.6, shade(k, 0.9), true); c.save(); c.scale(q, 2 - q); ell(c, 0, -18, 23, 17, k, true); ell(c, 5, -12, 15, 10, '#e8e4a8'); c.restore();
        for (const [x, y, r] of [[-12, -26, 3], [-5, -31, 2.4], [-17, -18, 2.6], [-2, -25, 1.8]]) ell(c, x, y, r, r, shade(k, 1.4), true); // The pipe on its back, still smoking.
        c.save(); c.translate(-7, -31); c.rotate(-0.35); poly(c, [-8, 4, 8, 4, 7, -22, -7, -22], '#5a5f6c'); poly(c, [-10, -20, 10, -20, 10, -27, -10, -27], '#7a808e'); ell(c, 0, -27, 9.6, 3.6, '#1c1a22', true); if (p.swing > 0) { shine(c, 0, -34, 60, '#c8ff6a', p.swing); ell(c, 0, -30 - p.swing * 9, 6, 6, '#a8d84a', true); } c.globalAlpha *= 0.4; for (let i = 0; i < 3; i++) { const u = (p.t * 0.5 + i / 3) % 1; ell(c, Math.sin(u * 5 + i) * 5, -30 - u * 30, 3 + u * 6, 3 + u * 5, '#d8e8a8'); } c.restore();
        for (const [x, y] of [[7, -34], [17, -32]]) { ell(c, x, y, 6, 6, k, true); ell(c, x + 1, y - 0.5, 4, 4, '#ffe27a', true); ell(c, x + 2, y - 0.5, 2.6, 1, '#1a1014'); } c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(2, -19); c.quadraticCurveTo(14, -12, 23, -22); c.stroke();
    },
    angler(c, p) {
        const t = p.t, k = p.color, open = p.wind > 0 ? p.wind * 9 : p.swing > 0 ? 9 * p.swing : 2 + Math.sin(t * 2) * 1.6; begin(c); c.translate(0, -16 + Math.sin(t * 1.9) * 4); c.globalAlpha *= 0.96; const g = c.createRadialGradient(0, -18, 6, 0, -18, 64); g.addColorStop(0, 'rgba(14,8,40,0.75)'); g.addColorStop(1, 'rgba(14,8,40,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, -18, 64, 0, TAU); c.fill();
        const w = Math.sin(t * 5) * 5; poly(c, [-18, -18, -36, -32 + w, -30, -17, -37, -4 - w, -18, -12], shade(k, 0.8)); ell(c, 0, -17, 22, 17, k, true); poly(c, [-10, -32, -2, -46, 6, -33], shade(k, 0.75)); for (let i = 0; i < 4; i++) ell(c, -12 + i * 5, -22 + (i % 2) * 9, 1.6, 1.6, '#a8ffe8');
        c.beginPath(); c.moveTo(23, -22); c.quadraticCurveTo(8, -18 - open * 0.3, 4, -14); c.quadraticCurveTo(9, -4 + open, 24, -7 + open); c.closePath(); c.fillStyle = '#180a24'; c.fill(); c.stroke(); for (let i = 0; i < 4; i++) { poly(c, [9 + i * 4, -18 - i * 0.9, 12 + i * 4, -18.4 - i, 10.5 + i * 4, -11], '#f0fff8', false); poly(c, [9 + i * 4, -6 + open * 0.8, 12 + i * 4, -6 + open * 0.9, 10.5 + i * 4, -12 + open * 0.8], '#f0fff8', false); }
        ell(c, 9, -26, 5, 5, '#fff8d8', true); ell(c, 11, -26, 2.2, 2.6, '#14081c'); c.strokeStyle = shade(k, 1.3); c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -33); c.quadraticCurveTo(8, -62, 30 + Math.sin(t * 2) * 3, -46); c.stroke(); shine(c, 31 + Math.sin(t * 2) * 3, -43, 54, '#a8ffe8', 1); ell(c, 31 + Math.sin(t * 2) * 3, -43, 4.6, 4.6, '#e8fff8', true); begin(c);
    },
    nest(c, p) {
        const t = p.t, k = p.color; begin(c); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; limb(c, [Math.cos(a) * 17, -6 + Math.sin(a) * 7, Math.cos(a + 0.7) * 29, -3 + Math.sin(a + 0.7) * 12 - (i % 3) * 3], 3.4, i % 2 ? shade(k, 0.7) : shade(k, 0.9)); } ell(c, 0, -9, 23, 11, shade(k, 0.5), true);
        for (const [x, y, r, q] of [[-10, -16, 9, 0], [9, -17, 9.6, 2], [0, -25, 11, 4], [1, -11, 8.4, 1]]) { const u = 1 + Math.sin(t * 3.4 + q) * 0.06 + (p.flash ? 0.1 : 0); shine(c, x, y, r * 2.6, '#c8ff8a', 0.5); ell(c, x, y, r * u, r * 1.22 * u, '#e8f0c0', true); ell(c, x + 1, y + 2, r * 0.55, r * 0.7, 'rgba(90,140,50,0.6)'); ell(c, x - r * 0.35, y - r * 0.5, r * 0.22, r * 0.3, '#ffffff'); } for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI; limb(c, [Math.cos(a) * 24, -5 + Math.sin(a) * 9, Math.cos(a + 0.5) * 20, 1 + Math.sin(a + 0.5) * 9], 3, i % 2 ? k : shade(k, 0.8)); }
    },
};

