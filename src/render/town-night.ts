import { isoX, isoY } from '../engine/iso';
import type { Siege } from '../engine/siege';
import { addMiniArt } from './minis';
import { addPainters, begin, ell, limb, poly, shadow, shine } from './things';

/** Lanternrest after dark: the night bell, and everything that comes of ringing it. */
type C = CanvasRenderingContext2D; const TAU = Math.PI * 2;
/** One of the Hush, on its own, which makes it much smaller. */
export function tiny(c: C, t: number, hat = false) {
    begin(c); c.strokeStyle = '#a898ff'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-12, 0); c.quadraticCurveTo(-14, -24, -2, -29); c.quadraticCurveTo(1, -37, -5 + Math.sin(t * 2) * 2, -41); c.quadraticCurveTo(7, -38, 6, -29); c.quadraticCurveTo(15, -22, 12, 0); c.closePath(); const g = c.createLinearGradient(0, -40, 0, 0); g.addColorStop(0, '#7466b0'); g.addColorStop(1, '#2a2148'); c.fillStyle = g; c.fill(); c.stroke();
    const shut = Math.sin(t * 0.7) > 0.93; for (const x of [-3, 6]) { ell(c, x, -18, 3.4, shut ? 0.8 : 4.4, '#f4f0ff'); if (!shut) ell(c, x + 0.6, -17.6, 1.7, 2.5, '#1a1430'); ell(c, x + (x < 0 ? -3 : 3), -12, 2.4, 1.5, '#ff9ac6'); } begin(c); if (hat) { ell(c, 1, -30, 13, 4, '#c8485a', true); poly(c, [-7, -31, 9, -31, 7, -43, -5, -43], '#c8485a'); ell(c, 9, -40, 4, 2.4, '#ffe27a', true); }
    limb(c, [10, -9, 17, -12], 3, '#4a3f78'); limb(c, [18, -7, 18, -17], 4, '#fff3d8'); shine(c, 18, -23, 34, '#ffc46a', 0.9); ell(c, 18, -22 + Math.sin(t * 11) * 0.6, 2.2, 4, '#ffd75a');
}
addPainters({
    nightbell: (c, _e, t) => { shadow(c, 26); begin(c); for (const x of [-27, 27]) { limb(c, [x, 0, x * 0.86, -92], 7, '#6a4a34'); limb(c, [x, 0, x * 1.35, -2], 5, '#5a3e2c'); } limb(c, [-30, -90, 30, -90], 8, '#7a563c'); poly(c, [-36, -94, 36, -94, 0, -116], '#7a4a5a'); poly(c, [-36, -94, 36, -94, 31, -99, -31, -99], '#a06a7a'); c.save(); c.translate(0, -88); c.rotate(Math.sin(t * 1.1) * 0.05); const g = c.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, '#8a6424'); g.addColorStop(0.35, '#ffe9a0'); g.addColorStop(1, '#a87828'); c.beginPath(); c.moveTo(-7, 4); c.quadraticCurveTo(-15, 12, -15, 30); c.quadraticCurveTo(-17, 40, -23, 45); c.lineTo(23, 45); c.quadraticCurveTo(17, 40, 15, 30); c.quadraticCurveTo(15, 12, 7, 4); c.closePath(); c.fillStyle = g; c.fill(); c.stroke(); ell(c, 0, 49, 4.4, 4.4, '#6a4a24', true); limb(c, [0, 52, 2, 74], 1.8, '#d8c09a'); poly(c, [-7, 66, 12, 64, 13, 78, -6, 80], '#fff6ea'); c.restore(); return [0, -60, 120, '#ffd98a', 0.5]; },
    lilhush: (c, e, t, g) => { shadow(c, 12); const u = Math.max(0, 1 - (g.time - (e.glad ?? -9)) * 0.8); c.save(); c.translate(0, -Math.abs(Math.sin(u * 9)) * 9 * u); tiny(c, t, true); c.restore(); if (u > 0) for (let i = 0; i < 3; i++) ell(c, -10 + i * 10, -50 - (1 - u) * 34 - i * 5, 2.6, 2.6, '#ff9ac6'); return [18, -22, 130, '#ffc46a', 0.8]; },
    cheese: (c, _e, t) => { shadow(c, 24); begin(c); c.translate(0, -25); c.save(); c.rotate(t * 11); ell(c, 0, 0, 25, 25, '#e8a82a', true); ell(c, 0, 0, 20, 20, '#ffd75a', true); for (const [x, y, r] of [[-7, -5, 4.5], [8, 2, 3.4], [-2, 9, 2.8], [5, -10, 2.4]]) ell(c, x, y, r, r, '#d89a2a'); c.restore(); return [0, 0, 120, '#ffd75a', 0.6]; },
});
addMiniArt({ siege: {
    under: (c, g, t, seen, lights) => {
        const m = g.mini as Siege; lights.push([isoX(26.5 * 64, 26.5 * 64), isoY(26.5 * 64, 26.5 * 64) - 20, 330 * (0.45 + 0.55 * m.hearth / m.full), '#ff9a4a', 1]);
        // Where the next ones are climbing up. A cartographer has worked it out early.
        const warn = m.rest > 0 && m.rest < (m.has.has('cartographer') ? 7 : 2.5) || g.time < (m.due || 0); if (!warn || m.over) return; for (const q of m.gates) { const x = isoX(q.x, q.y), y = isoY(q.x, q.y); if (!seen(x, y, 160)) continue; c.save(); c.translate(x, y); c.scale(1, 0.6); for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; c.globalAlpha = (1 - u) * 0.7; c.strokeStyle = '#a898ff'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 20 + u * 95, 0, TAU); c.stroke(); } c.restore(); lights.push([x, y, 190, '#8f7ad8', 0.8]); }
    },
    over: (c, g, t) => {
        // An arrow from your feet to each way in, and to any lamp that is being drunk.
        const m = g.mini as Siege, p = g.player, px = isoX(p.x, p.y), py = isoY(p.x, p.y); if (m.over) return; const to = (x: number, y: number, col: string, r: number) => { const sx = isoX(x, y), sy = isoY(x, y), d = Math.hypot(sx - px, sy - py); if (d < 240) return; const a = Math.atan2(sy - py, sx - px), k = r + Math.sin(t * 6) * 5; c.save(); c.translate(px + Math.cos(a) * k, py + Math.sin(a) * k * 0.8 - 20); c.rotate(a); c.globalAlpha = 0.9; c.fillStyle = col; c.strokeStyle = '#14101e'; c.lineWidth = 2; c.beginPath(); c.moveTo(15, 0); c.lineTo(-9, -10); c.lineTo(-3, 0); c.lineTo(-9, 10); c.closePath(); c.fill(); c.stroke(); c.restore(); };
        if (m.rest > 0 && m.rest < (m.has.has('cartographer') ? 7 : 2.5)) m.gates.forEach(q => to(q.x, q.y, '#b8a8ff', 130)); m.lamps.forEach(o => { if (!o.out && o.sipped > g.time - 0.5) to(o.x, o.y, '#ffd98a', 104); else if (o.out) to(o.x, o.y, '#8a84a8', 92); });
    },
} });
