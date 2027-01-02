import { BEASTS as NEWER } from './beasts';
import { alpha, drawGlow, shade } from './color';
import { BEASTS, drawWings } from './fantasy';
import { drawLost } from './steeds';
import { rivalById } from '../data/rivals';

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Everything a character sprite needs to know about its current pose. */
export interface Pose {
    t: number; walk: number; moving: boolean;
    /** 0..1 while an attack is swinging, 0..1 while it is being wound up. */
    swing: number; wind: number;
    color: string; flash: boolean; boss: boolean;
}

const INK = 'rgba(12,8,16,0.85)';
function ell(c: C, x: number, y: number, rx: number, ry: number, fill: string, stroke = true, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); }
function poly(c: C, pts: number[], fill: string, stroke = true) { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); }
function limb(c: C, pts: number[], w: number, col: string) { c.lineCap = c.lineJoin = 'round'; const old = c.strokeStyle, lw = c.lineWidth; for (const [s, k] of [[INK, w + 2.6], [col, w]] as const) { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.strokeStyle = s; c.lineWidth = k; c.stroke(); } c.strokeStyle = old; c.lineWidth = lw; }
function eyes(c: C, x: number, y: number, gap: number, r: number, col: string) { c.fillStyle = col; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * gap, y, r, 0, TAU); c.fill(); } c.globalAlpha *= 0.35; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * gap, y, r * 2.3, 0, TAU); c.fill(); } c.globalAlpha /= 0.35; }
function skull(c: C, x: number, y: number, s: number, col: string, eye: string) {
    ell(c, x, y, 9 * s, 9.5 * s, col); poly(c, [x - 5 * s, y + 6 * s, x + 6 * s, y + 6 * s, x + 5 * s, y + 13 * s, x - 4 * s, y + 13 * s], col);
    ell(c, x - 2.5 * s, y + 1 * s, 2.7 * s, 3.2 * s, '#17101c', false); ell(c, x + 5 * s, y + 1 * s, 2.5 * s, 3 * s, '#17101c', false);
    c.fillStyle = eye; c.beginPath(); c.arc(x - 2 * s, y + 1 * s, 1.3 * s, 0, TAU); c.arc(x + 5 * s, y + 1 * s, 1.3 * s, 0, TAU); c.fill();
    c.fillStyle = '#17101c'; for (let i = 0; i < 3; i++) c.fillRect(x - 3 * s + i * 3 * s, y + 9 * s, 0.9 * s, 4 * s);
}
function crown(c: C, x: number, y: number, s: number, col = '#ffd75a') { poly(c, [x - 9 * s, y, x - 11 * s, y - 10 * s, x - 5 * s, y - 5 * s, x, y - 13 * s, x + 5 * s, y - 5 * s, x + 11 * s, y - 10 * s, x + 9 * s, y], col); c.fillStyle = '#e8364f'; c.beginPath(); c.arc(x, y - 4 * s, 1.9 * s, 0, TAU); c.fill(); }
function legs(c: C, p: Pose, col: string, w = 6, hip = -18, spread = 5) { const s = p.moving ? Math.sin(p.walk) * 6 : 0; limb(c, [-spread, hip, -spread + s, -2], w, shade(col, 0.75)); limb(c, [spread, hip, spread - s, -2], w, col); }

// ── Weapons, drawn pointing along +x from the hand ─────────────────────────
export function weapon(c: C, kind: string, col: string, glowCol?: string) {
    c.lineWidth = 1.6; c.strokeStyle = INK;
    const wood = '#7a5230';
    switch (kind) {
        case 'dagger': poly(c, [4, -2.4, 17, -1.6, 22, 0, 17, 1.8, 4, 2.4], col); poly(c, [2, -4.5, 5, -4.5, 5, 4.5, 2, 4.5], '#c9a04a'); limb(c, [-4, 0, 2, 0], 2.6, wood); break;
        case 'spear': limb(c, [-20, 0, 38, 0], 2.8, wood); poly(c, [37, -4, 53, 0, 37, 4, 41, 0], col); break;
        case 'hammer': limb(c, [-8, 0, 27, 0], 3.4, wood); poly(c, [23, -10, 37, -10, 37, 10, 23, 10], col); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(25, -8, 10, 3); break;
        case 'axe': limb(c, [-8, 0, 31, 0], 3, wood); c.beginPath(); c.moveTo(21, -2); c.quadraticCurveTo(19, -17, 34, -16); c.quadraticCurveTo(38, -4, 31, 1); c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); break;
        case 'scythe': limb(c, [-14, 0, 38, 0], 2.8, wood); c.beginPath(); c.moveTo(35, 0); c.quadraticCurveTo(37, -22, 12, -25); c.quadraticCurveTo(29, -17, 30, 0); c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); break;
        case 'bow': c.lineWidth = 5.4; c.beginPath(); c.arc(-3, 0, 20, -1.15, 1.15); c.stroke(); c.lineWidth = 3; c.strokeStyle = wood; c.stroke(); c.lineWidth = 1; c.strokeStyle = '#e8e2d0'; c.beginPath(); c.moveTo(5, -18); c.lineTo(5, 18); c.stroke(); break;
        case 'staff': limb(c, [-20, 0, 27, 0], 3.2, '#5b3d6e'); ell(c, 32, 0, 6, 6, glowCol || '#7fd0ff'); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(30, -2, 2, 0, TAU); c.fill(); break;
        case 'club': limb(c, [-4, 0, 14, 0], 5, wood); limb(c, [14, 0, 30, 0], 10, '#8d6138'); c.fillStyle = '#d6d0c0'; for (const [x, y] of [[20, -6], [27, 5], [31, -4]]) { c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); } break;
        case 'fist': break;
        default: poly(c, [6, -3, 33, -2.4, 40, 0, 33, 2.8, 6, 3], col); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(8, 0); c.lineTo(34, 0); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.6; poly(c, [3, -7, 7, -7, 7, 7, 3, 7], '#c9a04a'); limb(c, [-6, 0, 3, 0], 3, wood);
    }
}
function held(c: C, p: Pose, x: number, y: number, kind: string, col: string, size = 1) {
    c.save(); c.translate(x, y); c.scale(size, size);
    c.rotate(p.wind > 0 ? -0.6 - p.wind * 1.5 : p.swing > 0 ? 1.1 - p.swing * 2.6 : -0.75 + Math.sin(p.t * 2) * 0.06);
    weapon(c, kind, col); c.restore();
}

// ── Monsters ───────────────────────────────────────────────────────────────
const LOOKS: Record<string, (c: C, p: Pose) => void> = {
    skeleton(c, p) {
        const b = p.color, y = p.moving ? Math.abs(Math.sin(p.walk)) * -2 : Math.sin(p.t * 2);
        legs(c, p, b, 3.4, -18, 4); c.translate(0, y);
        if (p.boss) poly(c, [-10, -40, -20, -4, 12, -4, 8, -40], '#5c1f2c');
        limb(c, [0, -18, 0, -40], 3.4, b); for (let i = 0; i < 3; i++) limb(c, [-8 + i, -36 + i * 6, 0, -34 + i * 6, 8 - i, -36 + i * 6], 2.4, b);
        ell(c, 0, -18, 6, 3.4, b); limb(c, [-7, -38, -12, -29, -8, -22], 3, shade(b, 0.8)); limb(c, [7, -38, 13, -31, 15, -26], 3, b);
        held(c, p, 15, -26, p.boss ? 'axe' : 'sword', '#b9bcc6'); skull(c, 0, -51, 1, b, p.boss ? '#ff4a3a' : '#ff8a5a'); if (p.boss) crown(c, 1, -58, 1);
    },
    zombie(c, p) {
        const b = p.color, reach = p.swing > 0 ? 8 : p.wind > 0 ? -6 : Math.sin(p.t * 2.4) * 2;
        c.rotate(0.07); legs(c, p, '#5a4a3c', 6.5);
        poly(c, [-10, -40, 10, -40, 12, -15, 6, -18, 2, -13, -4, -18, -10, -14], '#6b5a48'); c.fillStyle = 'rgba(120,20,20,0.6)'; c.fillRect(-3, -32, 7, 6);
        limb(c, [-6, -37, 8 + reach, -34], 5.4, shade(b, 0.7)); limb(c, [8, -37, 21 + reach, -31], 5.4, b);
        ell(c, 2, -49, 9.5, 10, b); ell(c, 6, -50, 2.6, 3, '#1a1410', false); ell(c, -1, -50, 2.2, 2.6, '#1a1410', false); c.fillStyle = '#fff36a'; c.fillRect(5.4, -51, 1.8, 1.8); c.fillStyle = '#3a1512'; c.fillRect(0, -44, 7, 2.4); c.fillStyle = shade(b, 0.55); c.fillRect(-6, -58, 8, 4);
    },
    ogre(c, p) {
        const b = p.color, y = Math.sin(p.t * 2) * 1.2; legs(c, p, shade(b, 0.8), 9, -15, 8); c.translate(0, y);
        limb(c, [-13, -34, -19, -20], 9, shade(b, 0.75)); ell(c, 0, -26, 18, 17, b); ell(c, 3, -22, 12, 11, shade(b, 1.22), false);
        poly(c, [-16, -16, 16, -16, 12, -7, 0, -10, -12, -7], '#5b3c28'); limb(c, [13, -34, 21, -24], 9, b); held(c, p, 21, -24, 'club', '#888');
        ell(c, 3, -46, 10, 9, b); poly(c, [-1, -41, 1, -47, 3, -41], '#f4ecd6'); poly(c, [7, -41, 9, -47, 11, -41], '#f4ecd6'); eyes(c, 5, -49, 3.4, 1.5, '#ffdf3a'); limb(c, [-2, -53, 11, -52], 2.4, shade(b, 0.6));
    },
    slime(c, p) {
        const q = Math.sin(p.moving ? p.walk * 0.8 : p.t * 3) * 0.12 + (p.wind ? -0.22 * p.wind : 0) + (p.swing ? 0.2 : 0); c.scale(1 - q, 1 + q); const b = p.color;
        c.beginPath(); c.moveTo(-23, -2); c.bezierCurveTo(-25, -36, 25, -36, 23, -2); c.quadraticCurveTo(0, 5, -23, -2); c.fillStyle = alpha(b.startsWith('#') ? b : '#2ecc71', 0.82); c.fill(); c.stroke();
        ell(c, 0, -8, 13, 5, shade(b, 0.65), false); ell(c, -8, -21, 5, 3, 'rgba(255,255,255,0.6)', false, -0.5); ell(c, 3, -15, 3.4, 4.4, '#102515', false); ell(c, 13, -15, 3.2, 4.2, '#102515', false); c.fillStyle = '#fff'; c.fillRect(3, -18, 2, 2); c.fillRect(13, -18, 2, 2);
    },
    spider(c, p) {
        const b = p.color; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const w = Math.sin((p.moving ? p.walk * 1.4 : p.t * 1.5) + i * 1.6 + s) * 4, x = -9 + i * 6; limb(c, [x, -14, x + s * 13 + w, -28 + i, x + s * 23 + w, 0], 2.4, shade(b, s < 0 ? 0.6 : 0.85)); }
        ell(c, -10, -18, 15, 12, b); poly(c, [-14, -24, -8, -18, -14, -12, -9, -18], '#e8364f', false); ell(c, 8, -14, 9, 8, shade(b, 1.12)); c.fillStyle = '#ff4a4a'; for (const [x, y] of [[9, -17], [13, -16], [11, -12], [14, -12], [6, -14]]) { c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill(); } limb(c, [13, -9, 16, -4], 2, '#e8e2d0'); limb(c, [10, -8, 11, -3], 2, '#e8e2d0');
    },
    elemental(c, p) {
        const flame = (s: number, col: string, o: number) => { c.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI, up = i % 2 ? 1.45 : 0.95, k = 19 * s * (1 + Math.sin(p.t * 9 + i * 1.7 + o) * 0.1); c.lineTo(Math.cos(a) * k, -14 + Math.sin(a) * k * up); } c.quadraticCurveTo(12 * s, 2, 0, 0); c.quadraticCurveTo(-12 * s, 2, -19 * s, -14); c.fillStyle = col; c.fill(); };
        c.translate(0, -6 + Math.sin(p.t * 3) * 3); flame(1.35, '#e0401a', 0); flame(1.05, p.color, 2); flame(0.68, '#ffe27a', 4); ell(c, -3, -20, 2.6, 4, '#4a1206', false); ell(c, 7, -20, 2.6, 4, '#4a1206', false);
    },
    golem(c, p) {
        const b = p.color, y = p.moving ? Math.abs(Math.sin(p.walk * 0.6)) * -3 : 0, s = p.moving ? Math.sin(p.walk * 0.6) * 4 : 0, arm = p.wind > 0 ? -16 * p.wind : p.swing > 0 ? 8 : 0;
        poly(c, [-14 + s, -14, -3 + s, -14, -2 + s, 0, -16 + s, 0], shade(b, 0.6)); poly(c, [3 - s, -14, 14 - s, -14, 16 - s, 0, 2 - s, 0], shade(b, 0.75)); c.translate(0, y);
        poly(c, [-27, -38 + arm, -17, -40, -15, -16 + arm, -24, -10 + arm, -30, -18 + arm], shade(b, 0.65)); poly(c, [-18, -42, -6, -49, 14, -46, 19, -30, 12, -12, -12, -12, -19, -26], b); poly(c, [-18, -42, -6, -49, 14, -46, 2, -37], shade(b, 1.25), false);
        const g = 0.6 + Math.sin(p.t * 3) * 0.3; c.fillStyle = `rgba(255,240,190,${g})`; c.beginPath(); c.arc(3, -28, 5, 0, TAU); c.fill(); c.lineWidth = 1.4; c.strokeStyle = `rgba(255,230,160,${g})`; c.beginPath(); c.moveTo(3, -28); c.lineTo(-9, -36); c.moveTo(3, -28); c.lineTo(11, -18); c.moveTo(3, -28); c.lineTo(-6, -18); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.6;
        poly(c, [15, -42, 26, -38 + arm, 30, -18 + arm, 22, -9 + arm, 15, -18], shade(b, 0.9)); poly(c, [-7, -46, -4, -59, 10, -59, 13, -47, 3, -43], shade(b, 1.08)); eyes(c, 4, -52, 3.6, 1.8, '#fff2b0'); if (p.boss) { poly(c, [-6, -58, -13, -72, -1, -60], '#3a1a12'); poly(c, [12, -58, 19, -72, 6, -60], '#3a1a12'); }
    },
    ghost(c, p) {
        const b = p.color; c.translate(0, -8 + Math.sin(p.t * 2.6) * 4); c.globalAlpha *= 0.84; c.beginPath(); c.moveTo(-15, -30); c.bezierCurveTo(-16, -58, 18, -58, 17, -30); c.lineTo(18, -4);
        for (let i = 0; i < 5; i++) c.lineTo(18 - (i + 0.5) * 7, (i % 2 ? -3 : -13) + Math.sin(p.t * 5 + i) * 3); c.lineTo(-19, 0); c.closePath(); c.fillStyle = b; c.fill(); c.stroke();
        ell(c, 1, -36, 11, 12, 'rgba(14,16,34,0.88)', false); eyes(c, 4, -38, 4.2, 2.2, '#a8f4ff'); const r = p.swing > 0 ? 12 : 0; limb(c, [12, -26, 21 + r, -30], 4, b); limb(c, [-9, -26, 4 + r, -21], 4, b); if (p.wind) { ell(c, 4, -29, 3, 2 + p.wind * 5, '#05060f', false); }
    },
    robe(c, p) {
        const b = p.color, w = p.moving ? Math.sin(p.walk) * 3 : 0, up = p.swing > 0 ? -14 : 0; c.beginPath(); c.moveTo(-8, -42); c.quadraticCurveTo(-13, -18, -17 - w, 0); c.lineTo(15 - w, 0); c.quadraticCurveTo(13, -20, 9, -42); c.closePath(); c.fillStyle = b; c.fill(); c.stroke();
        poly(c, [-2, -40, 4, -40, 6, 0, -5, 0], shade(b, 0.65), false); c.fillStyle = '#d6b25a'; c.fillRect(-11, -24, 22, 3); limb(c, [8, -36, 18, -28 + up], 5.4, shade(b, 1.12)); c.fillStyle = shade(b, 1.6); c.globalAlpha *= 0.85; c.beginPath(); c.arc(22, -30 + up, 5 + Math.sin(p.t * 6), 0, TAU); c.fill(); c.globalAlpha /= 0.85;
        c.beginPath(); c.moveTo(-11, -38); c.quadraticCurveTo(-13, -62, 3, -63); c.quadraticCurveTo(15, -58, 12, -38); c.closePath(); c.fillStyle = shade(b, 0.88); c.fill(); c.stroke(); ell(c, 4, -46, 7, 8, '#0c0a16', false); eyes(c, 5, -47, 3, 1.7, shade(b, 1.9));
    },
    lich(c, p) {
        const b = p.color; c.translate(0, -5 + Math.sin(p.t * 2) * 3); c.beginPath(); c.moveTo(-10, -44); c.quadraticCurveTo(-14, -20, -20, 0); for (let i = 0; i < 6; i++) c.lineTo(-20 + i * 7.6, i % 2 ? -6 : 1); c.quadraticCurveTo(14, -22, 11, -44); c.closePath(); c.fillStyle = '#3a2458'; c.fill(); c.stroke(); poly(c, [-3, -42, 5, -42, 8, -4, -6, -4], b, false);
        poly(c, [-17, -44, 0, -49, 18, -44, 13, -34, 0, -39, -12, -34], shade(b, 0.75)); limb(c, [10, -38, 19, -28], 4, '#e8e2d0'); c.save(); c.translate(20, -28); c.rotate(p.swing > 0 ? -0.9 : -1.35); weapon(c, 'staff', b, '#c78bff'); c.restore(); skull(c, 0, -56, 1, '#e8e2d0', '#c27bff'); crown(c, 1, -63, 0.95, p.boss ? '#ffd75a' : '#a8a2b8');
    },
    reaver(c, p) {
        const b = p.color, y = Math.sin(p.t * 3) * 2; for (const s of [-1, 1]) poly(c, [s * 6, -40 + y, s * 34, -60 + y * 2, s * 27, -37, s * 33, -24, s * 9, -22], alpha(b.startsWith('#') ? b : '#7d3cff', 0.5)); legs(c, p, '#2a1c3d', 5.5); c.translate(0, y);
        poly(c, [-12, -42, 12, -42, 8, -16, -8, -16], '#2f2145'); poly(c, [-3, -36, 0, -40, 3, -36, 0, -22], b, false); limb(c, [-11, -39, -17, -26], 5, '#2a1c3d'); limb(c, [11, -39, 19, -28], 5, '#3a2856'); held(c, p, 19, -28, 'scythe', b, 0.95);
        poly(c, [-8, -44, -10, -56, -15, -66, -4, -60, 4, -62, 15, -68, 11, -55, 9, -44], '#2f2145'); eyes(c, 2, -52, 4, 2, '#e0b8ff'); if (p.boss) crown(c, 0, -62, 1, '#c58bff');
    },
    mimic(c, p) {
        const o = 0.35 + Math.sin(p.t * 8) * 0.12 + (p.wind || 0) * 0.4 - (p.swing > 0 ? 0.3 : 0), hop = p.moving ? -Math.abs(Math.sin(p.walk)) * 9 : 0; c.translate(0, hop); poly(c, [-22, -18, 22, -18, 20, 0, -20, 0], '#8a5326'); c.fillStyle = '#d9a52e'; c.fillRect(-22, -18, 44, 3); c.fillRect(-14, -18, 4, 18); c.fillRect(10, -18, 4, 18);
        poly(c, [-20, -19, 20, -19, 20, -19 - o * 20, -20, -19 - o * 20], '#3a0d14', false); c.beginPath(); c.moveTo(-4, -18); c.quadraticCurveTo(20, -14, 27, 2 + Math.sin(p.t * 6) * 3); c.quadraticCurveTo(12, -4, -10, -17); c.fillStyle = '#e0506a'; c.fill(); for (let i = 0; i < 7; i++) { poly(c, [-20 + i * 6, -18, -14 + i * 6, -18, -17 + i * 6, -26], '#fff6df', false); poly(c, [-20 + i * 6, -19 - o * 20, -14 + i * 6, -19 - o * 20, -17 + i * 6, -12 - o * 20], '#fff6df', false); }
        c.save(); c.translate(0, -19 - o * 20); poly(c, [-22, 0, 22, 0, 18, -14, -18, -14], '#9a6030'); c.fillStyle = '#d9a52e'; c.fillRect(-22, -3, 44, 3); eyes(c, 2, -8, 8, 3, '#ffef5a'); c.restore();
    },
    tome(c, p) {
        const f = Math.sin(p.t * 7) * 0.25, b = p.color; c.translate(0, -26 + Math.sin(p.t * 3) * 5); for (const s of [-1, 1]) { c.save(); c.rotate(s * f); poly(c, [0, -14, s * 23, -19, s * 23, 10, 0, 15], b); poly(c, [0, -11, s * 20, -16, s * 20, 6, 0, 11], '#f3e7c8'); c.fillStyle = 'rgba(60,40,30,0.6)'; for (let i = 0; i < 4; i++) c.fillRect(s > 0 ? 4 : -17, -8 + i * 4.4, 13, 1.4); c.restore(); } eyes(c, 0, -2, 8, 2.8, '#d04bff'); if (p.swing > 0) { c.fillStyle = '#e2b8ff'; c.beginPath(); c.arc(0, -4, 8, 0, TAU); c.fill(); }
    },
    rat(c, p) {
        const b = p.color, w = p.moving ? Math.sin(p.walk * 1.6) * 5 : 0; c.lineWidth = 4; c.strokeStyle = '#c98a8a'; c.beginPath(); c.moveTo(-15, -9); c.quadraticCurveTo(-30, -20 + Math.sin(p.t * 4) * 5, -34, -5); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.6; limb(c, [-9, -8, -9 + w, 0], 3.6, shade(b, 0.6)); limb(c, [7, -8, 7 - w, 0], 3.6, shade(b, 0.6));
        ell(c, -2, -13, 18, 11, b); for (let i = 0; i < 3; i++) ell(c, -10 + i * 7, -17 + (i % 2) * 5, 2.4, 2, '#d8ff7a', false); ell(c, 14, -16, 10, 7.5, b, true, 0.25); ell(c, 9, -24, 4.4, 5, '#c98a8a'); eyes(c, 17, -18, 2, 1.5, '#ff4a4a'); ell(c, 24, -14, 2, 1.8, '#e59aa6', false); poly(c, [18, -10, 20, -10, 19, -5], '#fff', false);
    },
    clockwork(c, p) {
        const b = p.color; legs(c, p, '#6d6a70', 6); poly(c, [-13, -42, 13, -42, 11, -16, -11, -16], b); poly(c, [-13, -42, 13, -42, 8, -36, -8, -36], shade(b, 1.35), false); ell(c, 0, -28, 8, 8, '#241a16'); c.save(); c.translate(0, -28); c.rotate(p.t * 2); c.fillStyle = '#ffcf6a'; for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.fillRect(-1.6, -7, 3.2, 5); } c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.restore();
        limb(c, [-13, -39, -18, -26], 6, shade(b, 0.7)); limb(c, [13, -39, 19, -28], 6, shade(b, 0.95)); held(c, p, 19, -28, 'spear', '#c9d2dc', 0.85); poly(c, [-8, -44, -8, -56, 9, -56, 9, -44], shade(b, 1.1)); c.fillStyle = '#241a16'; c.fillRect(-3, -53, 12, 4.4); c.fillStyle = '#ff5a3a'; c.fillRect(2 + Math.sin(p.t * 3) * 3, -52.4, 4, 3); c.save(); c.translate(-13, -34); c.rotate(p.t * 3); c.fillStyle = '#d6b25a'; c.fillRect(-7, -2, 14, 4); c.restore();
    },
    drone(c, p) {
        const b = p.color; c.translate(0, -28 + Math.sin(p.t * 5) * 4); limb(c, [0, -14, 0, -10], 3, '#555'); c.globalAlpha *= 0.55; ell(c, 0, -15, 22 * Math.abs(Math.cos(p.t * 26)) + 4, 2.4, '#dfe8ee', false); c.globalAlpha /= 0.55; ell(c, 0, 0, 16, 11, b); ell(c, 0, -4, 12, 5, shade(b, 1.35), false); for (const s of [-1, 1]) limb(c, [s * 10, 7, s * 15, 15], 2.6, '#5a6470'); const h = p.wind || p.swing ? 1 : 0.5 + Math.sin(p.t * 7) * 0.4; ell(c, 6, 1, 5.6, 5.6, '#1a1418'); c.fillStyle = `rgba(255,70,40,${h})`; c.beginPath(); c.arc(6, 1, 3.4, 0, TAU); c.fill();
    },
    fiend(c, p) {
        const b = p.color; legs(c, p, shade(b, 0.7), 7); limb(c, [-14, -40, -21, -24], 7, shade(b, 0.8)); poly(c, [-16, -46, 16, -46, 11, -16, -11, -16], b); limb(c, [-12, -42, 12, -20], 2.6, '#aeb2bd'); limb(c, [12, -42, -10, -20], 2.6, '#aeb2bd'); limb(c, [14, -41, 21, -26], 7, b);
        c.lineWidth = 2; c.strokeStyle = '#c3c7d2'; for (let i = 0; i < 6; i++) { const s = p.swing > 0 ? i * 8 : i * 1.5; c.beginPath(); c.ellipse(22 + s, -22 + (p.swing > 0 ? Math.sin(i) * 3 : i * 4.4), 2.4, 3.4, i, 0, TAU); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; ell(c, 2, -53, 9.5, 9, b); poly(c, [-6, -58, -15, -71, -1, -61], '#e2d6bd'); poly(c, [8, -59, 17, -72, 11, -55], '#e2d6bd'); eyes(c, 5, -54, 3.4, 1.8, '#ff5a2a');
    },
    knight(c, p) {
        const b = p.color; legs(c, p, shade(b, 0.8), 7); poly(c, [-9, -42, -19 - (p.moving ? Math.sin(p.walk) * 3 : 0), -3, -4, -8], '#191926'); poly(c, [-13, -43, 13, -43, 10, -15, -10, -15], b); poly(c, [-13, -43, 13, -43, 0, -30], shade(b, 1.5), false); ell(c, -13, -41, 6.5, 5.5, shade(b, 1.2)); ell(c, 13, -41, 6.5, 5.5, shade(b, 1.35)); limb(c, [13, -38, 18, -27], 5.6, b); held(c, p, 18, -27, 'sword', '#8f8ab8', 1.12);
        poly(c, [-15, -36, -3, -38, -2, -20, -9, -11, -16, -20], shade(b, 1.6)); c.fillStyle = '#9b6bff'; c.beginPath(); c.arc(-9, -27, 3, 0, TAU); c.fill(); poly(c, [-9, -45, -9, -58, 1, -65, 10, -58, 10, -45], shade(b, 1.1)); c.fillStyle = '#0c0a16'; c.fillRect(-3, -55, 13, 4); eyes(c, 4, -53, 3, 1.4, '#b98bff');
    },
};
export function drawMonster(c: C, look: string, p: Pose) { c.lineWidth = 1.6; c.strokeStyle = INK; if (look === 'lost') { drawLost(c, p); return; } const r = look.startsWith('rival:') ? rivalById(look.slice(6)) : null; if (r) { drawHero(c, { ...p, swing: 0, wind: 0 }, { role: '', classId: r.classId, armor: r.armor, weapon: r.weapon, weaponColor: r.weaponColor, helm: false }, p.wind > 0 ? -1.2 - p.wind * 0.8 : 0.9 - p.swing * 1.8, p.wind > 0 || p.swing > 0, false); return; } (NEWER[look] || LOOKS[look] || BEASTS[look] || LOOKS.skeleton)(c, p); }

// ── Heroes and townsfolk ───────────────────────────────────────────────────
export interface HeroLook { role: string; armor: string; weapon: string; weaponColor: string; helm: boolean; classId?: string; wings?: string; }
/** `aim` is the on-screen angle of the weapon while attacking. */
export function drawHero(c: C, p: Pose, h: HeroLook, aim: number, attacking: boolean, mirror: boolean) {
    if (h.wings) drawWings(c, h.wings, p.t);
    c.lineWidth = 1.6; c.strokeStyle = INK;
    const cloak = p.color, bob = p.moving ? Math.abs(Math.sin(p.walk)) * -2.4 : Math.sin(p.t * 2.2) * 0.9, sway = p.moving ? Math.sin(p.walk) * 3 : Math.sin(p.t * 1.6) * 1.2;
    const arm = (front: boolean) => {
        c.save(); c.translate(front ? 8 : -6, -33);
        const a = mirror ? Math.PI - aim : aim; c.rotate(attacking ? a : h.weapon === 'bow' ? 0.35 : 0.95);
        limb(c, [0, 0, 11, 0], 5, shade(h.armor, 0.85)); c.translate(12, 0); if (!attacking) c.rotate(h.weapon === 'bow' ? -0.3 : -1.75 + Math.sin(p.t * 2) * 0.04); weapon(c, h.weapon, h.weaponColor); c.fillStyle = '#e6b48c'; c.beginPath(); c.arc(0, 0, 2.8, 0, TAU); c.fill(); c.restore();
    };
    const step = p.moving ? Math.sin(p.walk) * 7 : 0;
    limb(c, [-4, -17, -4 + step, -2], 5.6, '#3d3340'); limb(c, [4, -17, 4 - step, -2], 5.6, '#52454f');
    c.translate(0, bob);
    c.beginPath(); c.moveTo(-7, -43); c.quadraticCurveTo(-20 - sway, -24, -18 - sway * 1.6, -5); c.lineTo(3, -7); c.lineTo(6, -43); c.closePath(); c.fillStyle = shade(cloak, 0.7); c.fill(); c.stroke();
    if (h.role === 'Wounded Vanguard' || h.role === 'Boneguard Squire') { poly(c, [-17, -38, -5, -40, -4, -21, -11, -12, -18, -21], '#9aa6b5'); poly(c, [-13, -34, -9, -35, -9, -19, -12, -17], cloak, false); }
    poly(c, [-9, -42, 9, -42, 10, -16, -9, -16], h.armor); poly(c, [-9, -42, 9, -42, 4, -34, -4, -34], shade(h.armor, 1.4), false); c.fillStyle = '#6b4a2c'; c.fillRect(-9, -23, 19, 3.6); c.fillStyle = '#e8c35a'; c.fillRect(-1, -23.4, 4.4, 4.4);
    // Head
    ell(c, 2, -50, 8.4, 9, '#e6b48c');
    if (h.classId && h.classId !== 'wanderer') hat(c, h.classId, cloak, p.t);
    else if (h.role === 'Runic Initiate') { c.beginPath(); c.ellipse(1, -55, 16, 4.4, -0.08, 0, TAU); c.fillStyle = cloak; c.fill(); c.stroke(); poly(c, [-8, -56, -5, -73, -14, -80, 5, -73, 10, -56], cloak); c.fillStyle = '#ffe27a'; c.fillRect(-8, -59, 18, 2.4); c.fillStyle = '#e8e2d0'; poly(c, [-2, -45, 9, -45, 5, -33], '#e8e2d0'); }
    else if (h.role === 'Wounded Vanguard' || h.role === 'Boneguard Squire') { poly(c, [-8, -46, -9, -58, 1, -63, 11, -58, 11, -50, 3, -50, 3, -44], '#b4bfcc'); poly(c, [-3, -61, -10, -70, 2, -64], '#c0392b'); }
    else { c.beginPath(); c.moveTo(-9, -41); c.quadraticCurveTo(-14, -64, 2, -64); c.quadraticCurveTo(12, -62, 10, -54); c.quadraticCurveTo(0, -58, -2, -41); c.closePath(); c.fillStyle = cloak; c.fill(); c.stroke(); if (h.helm) { poly(c, [-1, -56, 10, -56, 11, -51, 0, -51], shade(h.armor, 1.3)); } if (h.role === 'Shadow Strider') poly(c, [-2, -48, 10, -48, 7, -41, -1, -41], '#2c2434'); }
    c.fillStyle = '#1c1420'; c.fillRect(3, -52, 2, 3.2); c.fillRect(7.6, -52, 2, 3.2);
    arm(true);
    if (h.classId === 'warlock') { c.globalCompositeOperation = 'lighter'; drawGlow(c, -17, -56 + Math.sin(p.t * 3) * 3, 12, '#5fffb0', 0.8); c.globalCompositeOperation = 'source-over'; c.lineWidth = 1.2; c.strokeStyle = INK; skull(c, -18, -58 + Math.sin(p.t * 3) * 3, 0.45, '#eaf5e0', '#5fffb0'); }
}
/** Every class wears something you can recognise from across a room. */
function hat(c: C, id: string, col: string, t: number) {
    const hood = (fill: string) => { c.beginPath(); c.moveTo(-9, -41); c.quadraticCurveTo(-14, -65, 2, -65); c.quadraticCurveTo(12, -62, 10, -54); c.quadraticCurveTo(0, -58, -2, -41); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); };
    switch (id) {
        case 'warrior': poly(c, [-8, -46, -9, -57, 1, -63, 11, -58, 11, -52, 1, -52, 1, -45], '#9aa0ac'); poly(c, [-8, -56, 11, -56, 11, -53, -8, -53], '#d0a040', false); poly(c, [-7, -58, -19, -64, -17, -75, -11, -66, -3, -61], '#efe3c8'); poly(c, [7, -60, 18, -66, 18, -76, 11, -68, 4, -62], '#efe3c8'); poly(c, [-3, -44, 9, -44, 6, -37, 0, -36], '#8a4a24'); break;
        case 'mage': c.beginPath(); c.ellipse(1, -55, 17, 4.8, -0.08, 0, TAU); c.fillStyle = col; c.fill(); c.stroke(); poly(c, [-9, -56, -5, -73, -16 + Math.sin(t * 1.7) * 2, -86, 5, -75, 11, -56], col); c.fillStyle = '#ffe27a'; c.fillRect(-8.6, -60, 19, 2.8); for (const [x, y, r] of [[-1, -68, 1.7], [4, -64, 1.2], [-6, -77, 1.3]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } break;
        case 'rogue': hood(shade(col, 0.6)); poly(c, [-2, -48, 10, -48, 7, -41, -1, -41], '#241a30'); poly(c, [-9, -44, 9, -43, 5, -37, -8, -37], shade(col, 0.85)); break;
        case 'ranger': poly(c, [-10, -54, -4, -65, 8, -63, 20, -53, 8, -55], shade(col, 0.8)); c.strokeStyle = '#e8473f'; c.lineWidth = 3; c.beginPath(); c.moveTo(-3, -60); c.quadraticCurveTo(-15, -69, -19 + Math.sin(t * 2) * 1.5, -79); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.6; poly(c, [-7, -56, -8, -45, -3, -51], '#a8622a', false); break;
        case 'paladin': poly(c, [-8, -44, -9, -58, 1, -65, 11, -58, 11, -50, 4, -50, 4, -43], '#f2e6c0'); poly(c, [-8, -55, 11, -55, 11, -52, -8, -52], '#d6a438', false); poly(c, [-7, -57, -18, -66, -20, -78, -10, -70, -2, -62], '#ffffff'); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,225,130,0.85)'; c.lineWidth = 2.2; c.beginPath(); c.ellipse(1, -74 + Math.sin(t * 2), 11, 3.4, 0, 0, TAU); c.stroke(); c.globalCompositeOperation = 'source-over'; c.strokeStyle = INK; c.lineWidth = 1.6; break;
        case 'warlock': hood('#1f3a36'); poly(c, [-9, -57, -12, -70, -3, -62, 1, -72, 5, -62, 13, -68, 9, -56], '#d8d0b8'); break;
    }
}
export function drawMerchant(c: C, t: number, god: boolean) {
    c.lineWidth = 1.6; c.strokeStyle = INK; const b = god ? '#e9c451' : '#43a047', y = Math.sin(t * 1.8);
    c.translate(0, y * 0.6); ell(c, -15, -32, 14, 17, '#7a5230'); limb(c, [-24, -42, -6, -44], 3, '#c9a04a'); c.fillStyle = '#d8473f'; c.fillRect(-25, -51, 13, 6); c.fillStyle = '#4a78c0'; c.fillRect(-19, -55, 10, 5);
    c.beginPath(); c.moveTo(-9, -42); c.quadraticCurveTo(-16, -18, -16, 0); c.lineTo(17, 0); c.quadraticCurveTo(15, -20, 10, -42); c.closePath(); c.fillStyle = b; c.fill(); c.stroke(); c.fillStyle = '#c9a04a'; c.fillRect(-12, -23, 25, 3.6); ell(c, 3, -49, 9, 9, '#e6b48c'); poly(c, [-3, -46, 13, -46, 7, -31, 1, -31], '#e8e2d0');
    c.beginPath(); c.ellipse(2, -55, 18, 4.6, 0, 0, TAU); c.fillStyle = shade(b, 0.6); c.fill(); c.stroke(); poly(c, [-8, -56, -5, -69, 9, -69, 12, -56], shade(b, 0.75)); c.fillStyle = '#1c1420'; c.fillRect(4, -51, 2, 3); c.fillRect(9, -51, 2, 3); limb(c, [11, -37, 21, -32], 5, b); limb(c, [21, -42, 21, -34], 1.6, '#4a3a2a'); ell(c, 21, -27, 5, 6.4, '#ffd98a');
    if (god) crown(c, 2, -68, 0.8);
}

// ── Objects ────────────────────────────────────────────────────────────────
export function drawChest(c: C, special: boolean, open: boolean) {
    c.lineWidth = 1.6; c.strokeStyle = INK; const w = special ? '#7a3fa0' : '#8a5326', m = special ? '#ffd75a' : '#c9a04a';
    if (open) { poly(c, [-20, -34, 20, -34, 22, -18, -22, -18], shade(w, 0.6)); poly(c, [-20, -20, 20, -20, 17, -14, -17, -14], '#1a0f0a'); c.fillStyle = '#ffd75a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-13 + i * 5, -17 - (i % 2) * 2, 2.6, 0, TAU); c.fill(); } } else { c.beginPath(); c.moveTo(-22, -18); c.quadraticCurveTo(-22, -34, 0, -34); c.quadraticCurveTo(22, -34, 22, -18); c.closePath(); c.fillStyle = shade(w, 1.15); c.fill(); c.stroke(); }
    poly(c, [-22, -18, 22, -18, 20, 0, -20, 0], w); c.fillStyle = m; c.fillRect(-22, -19, 44, 3.4); c.fillRect(-14, -17, 4, 17); c.fillRect(10, -17, 4, 17); if (!open) { poly(c, [-4, -21, 4, -21, 4, -11, -4, -11], shade(m, 1.2)); c.fillStyle = '#2a1a10'; c.fillRect(-1, -17, 2, 4); }
}
export function drawCorpse(c: C) { c.lineWidth = 1.4; c.strokeStyle = INK; limb(c, [-16, -2, 0, -6], 3, '#d8d0bc'); limb(c, [-4, 1, 13, -5], 3, '#c8c0ac'); skull(c, 12, -11, 0.62, '#d8d0bc', '#17101c'); poly(c, [-13, -4, -6, -17, 4, -17, 9, -2, -2, 3], '#8a6238'); limb(c, [-6, -15, 4, -15], 2, '#d6b25a'); }
export function drawBarrel(c: C, explosive: boolean) {
    c.lineWidth = 1.6; c.strokeStyle = INK; const w = explosive ? '#a8372c' : '#8a5a30'; c.beginPath(); c.moveTo(-13, -30); c.quadraticCurveTo(-19, -15, -13, 0); c.quadraticCurveTo(0, 5, 13, 0); c.quadraticCurveTo(19, -15, 13, -30); c.closePath(); c.fillStyle = w; c.fill(); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.3)'; for (const x of [-6, 1, 8]) { c.beginPath(); c.moveTo(x, -30); c.lineTo(x * 1.2, 2); c.stroke(); } c.strokeStyle = '#5c5f68'; c.lineWidth = 3; for (const y of [-23, -7]) { c.beginPath(); c.moveTo(-16, y); c.quadraticCurveTo(0, y + 6, 16, y); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; ell(c, 0, -30, 13, 5, shade(w, 1.25)); if (explosive) { skull(c, -1, -18, 0.55, '#ffe6b0', '#a8372c'); }
}
export function drawShrine(c: C, t: number, used: boolean) {
    c.lineWidth = 1.6; c.strokeStyle = INK; poly(c, [-22, 0, 22, 0, 17, -9, -17, -9], '#6a6878'); poly(c, [-12, -9, 12, -9, 9, -45, -9, -45], '#83809a'); poly(c, [-12, -9, 0, -9, 0, -45, -9, -45], '#9a97b2', false); poly(c, [-15, -45, 15, -45, 11, -52, -11, -52], '#a8a5c0');
    if (used) return; const y = Math.sin(t * 2) * 3; poly(c, [0, -84 + y, 9, -70 + y, 0, -56 + y, -9, -70 + y], '#ffe48a'); poly(c, [0, -84 + y, 0, -56 + y, -9, -70 + y], '#fff6cf', false); c.strokeStyle = '#ffe48a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-4, -34); c.lineTo(0, -18); c.lineTo(4, -34); c.closePath(); c.stroke();
}
export function drawFountain(c: C, t: number, used: boolean) {
    c.lineWidth = 1.6; c.strokeStyle = INK; ell(c, 0, -6, 31, 15, '#7d8794'); ell(c, 0, -10, 26, 11, used ? '#39424d' : '#4fc3e8'); if (!used) for (let i = 0; i < 2; i++) { const k = (t * 0.7 + i / 2) % 1; c.strokeStyle = `rgba(230,250,255,${1 - k})`; c.beginPath(); c.ellipse(0, -10, 24 * k, 10 * k, 0, 0, TAU); c.stroke(); } c.strokeStyle = INK; poly(c, [-5, -10, 5, -10, 4, -34, -4, -34], '#98a3b1'); ell(c, 0, -35, 13, 5.5, '#aab5c2'); if (!used) { c.strokeStyle = 'rgba(190,240,255,0.85)'; c.lineWidth = 2.6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 10, -35); c.quadraticCurveTo(s * 17, -30, s * 16, -12 + Math.sin(t * 9) * 1.5); c.stroke(); } }
}
