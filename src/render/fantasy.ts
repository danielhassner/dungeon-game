import { BIOME_DB, HAZARD } from '../data/world';
import { tileHash } from '../engine/iso';
import { alpha, drawGlow, shade } from './color';

/** The dreamlike side of the picture: the sky under the dungeon, pools, plants, drifting lights, wings and familiars. */
type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2, INK = 'rgba(12,8,16,0.85)';
const ell = (c: C, x: number, y: number, rx: number, ry: number, fill: string, stroke = false, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); };
const poly = (c: C, pts: number[], fill: string, stroke = false) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) c.stroke(); };
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ── The sky the dungeon floats in ──────────────────────────────────────────
const skies = new Map<string, HTMLCanvasElement>();
const SKY: Record<string, [string, string, string]> = {
    crypt: ['#0b0f26', '#3a3f8a', '#7a4d9e'], ruins: ['#08161c', '#1f6a62', '#8fae5a'], magma: ['#1a0709', '#8a2a1a', '#e0782a'], frozen: ['#07142a', '#2a6fae', '#a5e4ff'], void: ['#0b0418', '#4a1a8a', '#c04ae0'], golden: ['#171007', '#8a5a1a', '#ffcf6a'],
    library: ['#0a0f20', '#3a4a9a', '#c08a5a'], sewers: ['#05130f', '#1a6a4a', '#8ae06a'], workshop: ['#140d0b', '#7a4022', '#e0a05a'], prison: ['#0a0b16', '#3a3f6a', '#7f6aae'], spectral: ['#061521', '#1f6a8f', '#9ff0ff'], garden: ['#0a1030', '#7a3a9e', '#ff9ae0'], astral: ['#060a24', '#3a4ad0', '#e08aff'], haven: ['#141236', '#7a4a9e', '#ffb07a'], first: ['#04050d', '#1c2150', '#4a4a8a'], dawn: ['#5a78c0', '#ffb07a', '#ffe9b0'],
    shellback: ['#0c2430', '#2a7a8a', '#b8e07a'], furback: ['#101c3c', '#4a7ac0', '#d8c8ff'], skinback: ['#050824', '#3a3ac0', '#c07aff'],
};
/** A nebula, painted once for every biome. */
export function nebula(biome: string) {
    let cv = skies.get(biome); if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const c = cv.getContext('2d')!, [base, mid, hot] = SKY[biome] || SKY.crypt, r = seeded(biome.length * 977 + biome.charCodeAt(1));
    const g = c.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, base); g.addColorStop(1, shade(base, 0.55)); c.fillStyle = g; c.fillRect(0, 0, 1024, 640);
    if (biome === 'dawn') {
        // The first morning: a low sun and long clouds.
        const d = c.createLinearGradient(0, 0, 0, 640); for (const [k, q] of [[0, '#4f6fc0'], [0.35, '#a99bd8'], [0.6, '#ffb694'], [0.8, '#ffe0a8'], [1, '#fff0cf']] as const) d.addColorStop(k, q); c.fillStyle = d; c.fillRect(0, 0, 1024, 640); drawGlow(c, 660, 420, 420, '#ffe9b0', 0.9); drawGlow(c, 660, 420, 120, '#ffffff', 1); ell(c, 660, 420, 44, 44, '#fffbe8');
        for (let i = 0; i < 70; i++) { const y = 150 + r() * 430, x = r() * 1024; c.globalAlpha = 0.1 + r() * 0.16; ell(c, x, y, 60 + r() * 150, 5 + r() * 13, y > 380 ? '#fff4dc' : '#ffd0c0'); } c.globalAlpha = 1; skies.set(biome, cv); return cv;
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) { const k = i / 90, x = 1024 * k + (r() - 0.5) * 240, y = 320 + Math.sin(k * 5.2 + 1) * 130 + (r() - 0.5) * 210; drawGlow(c, x, y, 60 + r() * 150, i % 3 ? mid : hot, i % 3 ? 0.13 : 0.075); }
    for (let i = 0; i < 520; i++) { const b = r(); c.fillStyle = b > 0.93 ? hot : '#ffffff'; c.globalAlpha = 0.25 + b * 0.65; const s = b > 0.96 ? 2.2 : 1.1; c.fillRect(r() * 1024, r() * 640, s, s); }
    c.globalAlpha = 1; skies.set(biome, cv); return cv;
}
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: tileHash(i, 1), y: tileHash(i, 2), d: 0.08 + tileHash(i, 3) * 0.22, s: 0.6 + tileHash(i, 4) * 1.7, p: tileHash(i, 5) * 7 }));
let sky = 'crypt', last = 'crypt', blend = 1; let meteor = { t: -9, x: 0, y: 0, a: 0 };
const wrap = (v: number, m: number) => ((v % m) + m) % m;

export function drawSky(c: C, w: number, h: number, cx: number, cy: number, t: number, dt: number, biome: string, fancy: boolean) {
    if (biome !== sky) { last = sky; sky = biome; blend = 0; } blend = Math.min(1, blend + dt * 0.7);
    const paint = (b: string) => { const im = nebula(b), k = Math.max((w + 260) / 1024, (h + 200) / 640), ox = Math.sin(cx * 0.0004) * 120, oy = Math.sin(cy * 0.0004) * 90; c.drawImage(im, w / 2 - 512 * k - ox, h / 2 - 320 * k - oy, 1024 * k, 640 * k); };
    if (blend < 1) paint(last); c.globalAlpha = blend; paint(sky); c.globalAlpha = 1;
    if (!fancy) return;
    const [, mid, hot] = SKY[sky] || SKY.crypt;
    c.globalCompositeOperation = 'lighter';
    // Aurora: a few slow ribbons.
    for (let i = 0; i < 3; i++) {
        const y0 = h * (0.18 + i * 0.27) - wrap(cy * 0.05, 60), g = c.createLinearGradient(0, y0 - 90, 0, y0 + 80); g.addColorStop(0, alpha(i % 2 ? hot : mid, 0)); g.addColorStop(0.65, alpha(i % 2 ? hot : mid, 0.15)); g.addColorStop(1, alpha(hot, 0)); c.fillStyle = g; c.beginPath();
        const wave = (x: number) => Math.sin(x * 0.004 + t * 0.12 + i * 2 - cx * 0.0004) * 46 + Math.sin(x * 0.011 - t * 0.19 + i) * 16;
        for (let x = 0; x <= w + 60; x += 60) c.lineTo(x, y0 - 90 + wave(x)); for (let x = w + 60; x >= 0; x -= 60) c.lineTo(x, y0 + 80 + wave(x + 90)); c.fill();
    }
    for (const s of STARS) { const x = wrap(s.x * w * 1.2 - cx * s.d, w + 20) - 10, y = wrap(s.y * h * 1.2 - cy * s.d, h + 20) - 10, a = 0.45 + Math.sin(t * 1.7 + s.p) * 0.4; drawGlow(c, x, y, s.s * 5, '#ffffff', a * 0.5); c.globalAlpha = a; c.fillStyle = '#fff'; c.fillRect(x - s.s / 2, y - s.s / 2, s.s, s.s); if (s.s > 1.9) { c.fillRect(x - 6, y - 0.4, 12, 0.8); c.fillRect(x - 0.4, y - 6, 0.8, 12); } }
    c.globalAlpha = 1;
    // Now and then something falls.
    if (t > meteor.t + 7) meteor = { t: t + Math.random() * 6, x: Math.random() * w, y: Math.random() * h * 0.5, a: 0.5 + Math.random() * 0.4 };
    const k = (t - meteor.t) / 0.9; if (k > 0 && k < 1) { const x = meteor.x + Math.cos(meteor.a) * k * 460, y = meteor.y + Math.sin(meteor.a) * k * 460, g = c.createLinearGradient(x, y, x - Math.cos(meteor.a) * 130, y - Math.sin(meteor.a) * 130); g.addColorStop(0, `rgba(255,255,255,${1 - k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(meteor.a) * 130, y - Math.sin(meteor.a) * 130); c.stroke(); }
    c.globalCompositeOperation = 'source-over';
    // Far islands, drifting at a fraction of your speed.
    for (let i = 0; i < 4; i++) { const d = 0.14 + i * 0.05, x = wrap(i * 517 + 130 - cx * d, w + 420) - 210, y = wrap(i * 311 + 90 - cy * d, h + 360) - 150 + Math.sin(t * 0.5 + i * 2) * 7; c.drawImage(island(sky, i % 2), x - 100, y - 70, 200, 190); }
}
const isles = new Map<string, HTMLCanvasElement>();
function island(biome: string, v: number) {
    const key = biome + v; let cv = isles.get(key); if (cv) return cv; cv = document.createElement('canvas'); cv.width = 400; cv.height = 380; const c = cv.getContext('2d')!, b = BIOME_DB[biome] || BIOME_DB.haven, r = seeded(v * 313 + biome.length * 71); c.scale(2, 2);
    const g = c.createLinearGradient(0, 60, 0, 170); g.addColorStop(0, shade(b.wall, 0.55)); g.addColorStop(1, shade(b.wall, 0.16)); c.beginPath(); c.moveTo(28, 70); for (let i = 0; i <= 9; i++) { const k = i / 9; c.lineTo(28 + k * 144, 70 + Math.sin(k * Math.PI) * (55 + r() * 42) * (i % 2 ? 1 : 0.7)); } c.fillStyle = g; c.fill();
    ell(c, 100, 70, 72, 17, shade(b.floor, 0.62)); ell(c, 100, 67, 70, 15, shade(b.floor, 0.85));
    if (v) { for (const [x, hh] of [[66, 34], [92, 48], [124, 26]]) { c.fillStyle = shade(b.wall, 0.75); c.fillRect(x, 66 - hh, 13, hh); c.fillStyle = alpha(b.light, 0.9); c.fillRect(x + 4, 66 - hh * 0.7, 4, 6); } poly(c, [88, 18, 98.5, 2, 109, 18], shade(b.accent, 0.6)); }
    else { c.strokeStyle = '#3a2a2a'; c.lineWidth = 6; c.beginPath(); c.moveTo(98, 66); c.quadraticCurveTo(92, 46, 102, 32); c.stroke(); for (let i = 0; i < 9; i++) { c.globalAlpha = 0.85; ell(c, 102 + (r() - 0.5) * 58, 26 + (r() - 0.5) * 30, 12 + r() * 7, 9 + r() * 5, shade(b.accent, 0.5 + r() * 0.35)); } c.globalAlpha = 1; }
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = alpha(SKY[biome]?.[0] || '#0b0f26', 0.45); c.fillRect(0, 0, 200, 190); isles.set(key, cv); return cv;
}

/** Rock hanging under the edge of the map, so floors look like they float. */
const roots = new Map<string, HTMLCanvasElement>();
export function rootSprite(biome: string, v: number) {
    const key = biome + v; let cv = roots.get(key); if (cv) return cv; cv = document.createElement('canvas'); cv.width = 188; cv.height = 240; const c = cv.getContext('2d')!, b = BIOME_DB[biome], r = seeded(v * 97 + biome.length * 13 + 5); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, 118); g.addColorStop(0, shade(b.wall, 0.34)); g.addColorStop(0.5, shade(b.wall, 0.2)); g.addColorStop(1, alpha(b.wall, 0));
    c.fillStyle = g; c.beginPath(); c.moveTo(1, 0); c.lineTo(46.5, 31); c.lineTo(93, 0); for (let i = 6; i >= 0; i--) c.lineTo(1 + i * 15.3, 42 + (i % 2 ? 60 : 18) * (0.4 + r() * 0.6) + (3 - Math.abs(i - 3)) * 7); c.fill();
    c.globalCompositeOperation = 'lighter'; if (v === 1) { drawGlow(c, 46, 56, 17, b.light, 0.4); poly(c, [42, 40, 46, 68, 51, 42], alpha(b.light, 0.6)); } roots.set(key, cv); return cv;
}

// ── Pools ──────────────────────────────────────────────────────────────────
/** `edge` has a bit for each side that borders dry ground: 1 north, 2 east, 4 south, 8 west. Drawn in floor space, corner at 0,0. */
export function drawHazard(c: C, kind: number, x: number, y: number, t: number, edge: number) {
    const h = tileHash(x, y, 7) * 6.28;
    if (kind === HAZARD.rift) {
        const rim = (a: number, b: number, d: number, e: number) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
        for (const [w, s] of [[13, 'rgba(150,120,255,0.18)'], [6, 'rgba(190,160,255,0.45)'], [2, '#efe6ff']] as const) { c.strokeStyle = s; c.lineWidth = w; if (edge & 1) rim(0, 1, 64, 1); if (edge & 2) rim(63, 0, 63, 64); if (edge & 4) rim(0, 63, 64, 63); if (edge & 8) rim(1, 0, 1, 64); } return;
    }
    const p = kind === HAZARD.lava ? ['#c8320c', '#ff7a1f', '#ffd25a'] : kind === HAZARD.ice ? ['#7fb9dc', '#b5e2f7', '#ffffff'] : ['#2f7a3c', '#5cc24a', '#c9ff7a'];
    c.fillStyle = p[0]; c.fillRect(-0.7, -0.7, 65.4, 65.4); c.save(); c.beginPath(); c.rect(-0.7, -0.7, 65.4, 65.4); c.clip();
    if (kind === HAZARD.ice) {
        c.globalAlpha = 0.5; c.fillStyle = p[1]; for (let i = 0; i < 3; i++) { const q = tileHash(x, y, i + 30) * 64; c.save(); c.translate(q, 32); c.rotate(0.78); c.fillRect(-4 - i * 3, -60, 6 + i * 5, 120); c.restore(); }
        c.globalAlpha = 0.65; c.strokeStyle = p[2]; c.lineWidth = 1; for (let i = 0; i < 2; i++) { let a = tileHash(x, y, 40 + i) * 6.28, u = tileHash(x, y, 50 + i) * 64, v = tileHash(x, y, 60 + i) * 64; c.beginPath(); c.moveTo(u, v); for (let k = 0; k < 4; k++) { a += (tileHash(x + k, y, 70 + i) - 0.5) * 1.6; c.lineTo(u += Math.cos(a) * 13, v += Math.sin(a) * 13); } c.stroke(); }
        // A glint that wanders across the whole sheet, not tile by tile.
        const g = ((x + y) * 64 * 0.5 - t * 60) % 520, q = g < 0 ? g + 520 : g; if (q < 90) { c.globalAlpha = 0.28 * Math.sin(q / 90 * Math.PI); c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); }
    } else {
        for (let i = 0; i < 4; i++) { const a = t * (0.35 + i * 0.13) + h + i * 1.7, u = 32 + Math.cos(a) * (15 + i * 5), v = 32 + Math.sin(a * 1.3) * (15 + i * 4); c.globalAlpha = 0.5; ell(c, u, v, 17 - i * 2, 11 - i, i % 2 ? p[2] : p[1]); }
        const k = (t * 0.55 + h) % 1.6; if (k < 1) { const u = 14 + tileHash(x, y, 11) * 36, v = 14 + tileHash(x, y, 12) * 36; c.globalAlpha = 1 - k; c.strokeStyle = p[2]; c.lineWidth = 2; c.beginPath(); c.arc(u, v, 2 + k * 8, 0, TAU); c.stroke(); }
    }
    c.restore(); c.globalAlpha = 1;
    // The bank: a dark lip, then a bright line of light where liquid meets stone.
    const side = (a: number, b: number, w: number, d: number) => c.fillRect(a, b, w, d);
    for (const [col, o, w] of [[kind === HAZARD.ice ? 'rgba(20,50,80,0.4)' : 'rgba(10,4,6,0.62)', 0, 6], [kind === HAZARD.lava ? '#ffcf5a' : kind === HAZARD.ice ? '#ffffff' : '#c6ff8a', 6, 1.8]] as const) { c.fillStyle = col; if (edge & 1) side(0, o, 64, w); if (edge & 4) side(0, 64 - o - w, 64, w); if (edge & 8) side(o, 0, w, 64); if (edge & 2) side(64 - o - w, 0, w, 64); }
}

// ── Small things that grow on the floor ────────────────────────────────────
export interface Prop { kind: string; glow?: string; r?: number; }
const GROWS: Record<string, Prop[]> = {
    none: [{ kind: 'candles', glow: '#ffc46a', r: 95 }, { kind: 'bones' }], moss: [{ kind: 'fern' }, { kind: 'shroom', glow: '#8ff0a0', r: 80 }], lava: [{ kind: 'shard', glow: '#ff6a2a', r: 80 }], frost: [{ kind: 'crystal', glow: '#9fe4ff', r: 85 }], void: [{ kind: 'floater', glow: '#a56aff', r: 90 }],
    gold: [{ kind: 'candles', glow: '#ffd98a', r: 100 }, { kind: 'vase' }], books: [{ kind: 'stack' }, { kind: 'candles', glow: '#ffc46a', r: 95 }], toxic: [{ kind: 'shroom', glow: '#a5f05a', r: 85 }], gears: [{ kind: 'lamp', glow: '#ffb35a', r: 90 }], chains: [{ kind: 'bones' }, { kind: 'candles', glow: '#8fa8ff', r: 80 }],
    haven: [{ kind: 'grass' }, { kind: 'flowers', glow: '#ffd98a', r: 60 }, { kind: 'grass' }, { kind: 'flowers', glow: '#ff9ae0', r: 60 }, { kind: 'fern' }], stars: [{ kind: 'lily', glow: '#9ff0ff', r: 95 }], garden: [{ kind: 'flowers', glow: '#ff9ae0', r: 70 }, { kind: 'shroom', glow: '#8dffe0', r: 100 }, { kind: 'tree', glow: '#ffb3e6', r: 170 }, { kind: 'grass' }], astral: [{ kind: 'crystal', glow: '#b48aff', r: 100 }, { kind: 'lily', glow: '#ffd98a', r: 95 }, { kind: 'floater', glow: '#8fb4ff', r: 90 }],
};
/** What, if anything, grows on this tile. Always the same answer for the same tile. */
export function propAt(decor: string, x: number, y: number, beside: boolean): Prop | null {
    const h = tileHash(x, y, 21), lush = decor === 'garden' ? 2.3 : decor === 'haven' ? 5 : decor === 'astral' || decor === 'stars' ? 1.4 : 1; if (h > (beside ? 0.15 : 0.035) * lush) return null;
    const list = GROWS[decor] || GROWS.none; const p = list[Math.floor(tileHash(x, y, 22) * list.length)]; return p.kind === 'tree' && tileHash(x, y, 23) > 0.5 ? list[0] : p;
}
export function drawProp(c: C, p: Prop, x: number, y: number, t: number) {
    const h = tileHash(x, y, 24), g = p.glow || '#ffffff', sway = Math.sin(t * 1.4 + h * 9) * 1.6; c.lineWidth = 1.4; c.strokeStyle = INK;
    const stem = (a: number, b: number, d: number, e: number, w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a, (b + e) / 2, d, e); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.4; };
    switch (p.kind) {
        case 'candles': for (const [i, o, n] of [[0, -9, 13], [1, 1, 20], [2, 10, 9]]) { c.fillStyle = '#e8dcc0'; c.fillRect(o - 3, -n, 6, n); c.fillStyle = 'rgba(120,90,60,0.4)'; c.fillRect(o + 1, -n, 2, n); const f = Math.sin(t * 11 + i * 2 + h * 5); ell(c, o + f * 0.5, -n - 5 - f * 0.6, 2.3, 5, g); ell(c, o, -n - 4, 1.1, 2.8, '#fffbe0'); } break;
        case 'bones': stem(-10, -2, 7, -5, 3, '#cfc6b0'); stem(-4, 1, 10, -1, 3, '#b8ae98'); ell(c, -8, -7, 6, 6, '#d8cfb8', true); ell(c, -10, -7, 1.6, 2, '#1c1420'); ell(c, -5.4, -7, 1.6, 2, '#1c1420'); break;
        case 'fern': case 'grass': for (let i = 0; i < 7; i++) { const a = -1.57 + (i - 3) * 0.34, l = p.kind === 'fern' ? 24 : 15; stem(i - 3, 0, Math.cos(a) * l + sway, Math.sin(a) * l * 0.95, 2.6, i % 2 ? '#5c9a4a' : '#3f7a3c'); } break;
        case 'shroom': for (const [o, n, s] of [[-9, 12, 0.7], [2, 22, 1.15], [12, 9, 0.6]]) { stem(o, 0, o + sway * 0.3, -n, 4 * s, '#e6ddcf'); c.beginPath(); c.ellipse(o + sway * 0.3, -n, 11 * s, 9 * s, 0, Math.PI, 0); c.closePath(); c.fillStyle = shade(g, 0.8); c.fill(); c.stroke(); for (let i = 0; i < 3; i++) ell(c, o + sway * 0.3 + (i - 1) * 5 * s, -n - 3.5 * s - (i === 1 ? 2.4 : 0), 1.7 * s, 1.3 * s, '#fffbe9'); } break;
        case 'crystal': case 'shard': for (const [o, n, r] of [[-10, 17, -0.35], [0, 34, 0.05], [10, 21, 0.38]]) { c.save(); c.translate(o * 0.7, 1); c.rotate(r); const d = p.kind === 'shard'; poly(c, [-5, 0, -6, -n * 0.7, 0, -n, 6, -n * 0.7, 5, 0], d ? '#2a1a20' : shade(g, 0.75), true); poly(c, [-5, 0, -6, -n * 0.7, 0, -n, 0, 0], d ? '#472630' : shade(g, 1.35)); if (d) { c.strokeStyle = g; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -2); c.lineTo(2, -n * 0.4); c.lineTo(-1, -n * 0.75); c.stroke(); c.strokeStyle = INK; } c.restore(); } break;
        case 'floater': for (let i = 0; i < 3; i++) { const u = Math.cos(t * 0.6 + i * 2.1 + h * 6) * 14, v = -24 - i * 7 + Math.sin(t * 1.3 + i * 2) * 5; poly(c, [u - 6 + i, v, u - 1, v - 8 + i, u + 6 - i, v - 1, u + 1, v + 9 - i], shade(g, 0.45), true); poly(c, [u - 6 + i, v, u - 1, v - 8 + i, u, v], shade(g, 1)); } break;
        case 'vase': ell(c, 0, -12, 9, 11, '#c98f3a', true); poly(c, [-5, -21, 5, -21, 7, -26, -7, -26], '#e0ac52', true); c.fillStyle = '#7a4a1c'; c.fillRect(-8.6, -14, 17, 2.6); break;
        case 'stack': ['#8c3b32', '#39598c', '#3f7350', '#8c7132'].forEach((k, i) => { c.save(); c.translate(Math.sin(i * 3 + h * 7) * 2.4, -4 - i * 6); c.fillStyle = k; c.fillRect(-11, -3, 22, 6); c.strokeRect(-11, -3, 22, 6); c.fillStyle = '#efe3c4'; c.fillRect(-9, 0.6, 19, 1.8); c.restore(); }); break;
        case 'lamp': stem(0, 0, 0, -26, 3.4, '#5a4a40'); poly(c, [-7, -26, 7, -26, 5, -39, -5, -39], alpha(g, 0.85), true); c.fillStyle = '#5a4a40'; c.fillRect(-8, -42, 16, 4); break;
        case 'lily': for (let i = 0; i < 3; i++) { const o = (i - 1) * 11, n = 15 + (i === 1 ? 10 : 0), w = sway * (0.6 + i * 0.2); stem(o * 0.5, 0, o + w, -n, 2, '#3f7f8a'); for (let k = 0; k < 5; k++) { const a = -1.57 + (k - 2) * 0.6; c.globalAlpha = 0.85; ell(c, o + w + Math.cos(a) * 5, -n + Math.sin(a) * 5, 6, 2.4, k % 2 ? g : shade(g, 1.4), false, a); } c.globalAlpha = 1; ell(c, o + w, -n - 1, 2, 2, '#fffbe0'); } break;
        case 'flowers': for (let i = 0; i < 6; i++) { const o = (tileHash(x, y, 80 + i) - 0.5) * 34, n = 7 + tileHash(x, y, 90 + i) * 13, v = (tileHash(x, y, 100 + i) - 0.5) * 12, col = ['#ff9ae0', '#fff0a8', '#b3a4ff', '#ffffff'][Math.floor(tileHash(x, y, 110 + i) * 4)]; stem(o, v, o + sway, v - n, 1.7, '#4f9a55'); for (let k = 0; k < 5; k++) ell(c, o + sway + Math.cos(k * 1.257) * 3, v - n + Math.sin(k * 1.257) * 2.6, 2.4, 2.1, col); ell(c, o + sway, v - n, 1.6, 1.5, '#ffcf4a'); } break;
        case 'tree': {
            c.strokeStyle = INK; for (const [w, col] of [[12, INK], [9, '#5a4552']] as const) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-7, -26, 3, -48); c.moveTo(-2, -30); c.quadraticCurveTo(-15, -40, -20, -52); c.moveTo(1, -36); c.quadraticCurveTo(13, -44, 20, -56); c.stroke(); }
            for (let i = 0; i < 13; i++) { const a = tileHash(i, x, 120) * 6.28, q = tileHash(i, y, 121); c.globalAlpha = 0.9; ell(c, Math.cos(a) * 31 * q + sway * 1.5, -66 + Math.sin(a) * 20 * q, 14, 11, ['#ff9ad6', '#ffb9e6', '#e07ac0', '#ffd6f0'][i % 4]); } c.globalAlpha = 1; break;
        }
    }
}

// ── Drifting things in the air ─────────────────────────────────────────────
const MOTE: Record<string, { col: string[]; rise: number; drift: number; size: number; shape: 'dot' | 'petal' | 'flake' | 'page' | 'bug'; n: number }> = {
    none: { col: ['#ffe0b0'], rise: 5, drift: 9, size: 1.3, shape: 'dot', n: 26 }, moss: { col: ['#d8ff8a', '#ffe98a'], rise: 4, drift: 20, size: 2, shape: 'bug', n: 30 }, lava: { col: ['#ff8a3a', '#ffcf5a'], rise: 52, drift: 16, size: 1.8, shape: 'dot', n: 46 }, frost: { col: ['#ffffff', '#d5f1ff'], rise: -30, drift: 14, size: 2, shape: 'flake', n: 60 },
    void: { col: ['#c08aff', '#7a5cff'], rise: 16, drift: 10, size: 1.8, shape: 'dot', n: 34 }, gold: { col: ['#ffe48a'], rise: 8, drift: 8, size: 1.7, shape: 'dot', n: 32 }, books: { col: ['#f3e7c8'], rise: 7, drift: 22, size: 4, shape: 'page', n: 13 }, toxic: { col: ['#b9ff7a'], rise: 20, drift: 7, size: 2, shape: 'dot', n: 28 }, gears: { col: ['#ffb35a'], rise: 26, drift: 12, size: 1.4, shape: 'dot', n: 24 },
    haven: { col: ['#ffe9a8', '#ffd98a', '#ffc3e0'], rise: 5, drift: 24, size: 2.1, shape: 'bug', n: 40 }, chains: { col: ['#aab4e8'], rise: 4, drift: 8, size: 1.3, shape: 'dot', n: 22 }, stars: { col: ['#c8f7ff', '#ffffff'], rise: 14, drift: 12, size: 2, shape: 'bug', n: 38 }, garden: { col: ['#ffb3e2', '#ffd9f1', '#fff2b0'], rise: -20, drift: 32, size: 3.6, shape: 'petal', n: 46 }, astral: { col: ['#ffffff', '#c9b3ff', '#ffe3a8'], rise: 11, drift: 9, size: 2.1, shape: 'bug', n: 54 },
};
export function drawMotes(c: C, decor: string, cx: number, cy: number, hw: number, hh: number, t: number) {
    const m = MOTE[decor] || MOTE.none, W = hw * 2 + 120, H = hh * 2 + 120;
    for (let i = 0; i < m.n; i++) {
        const a = tileHash(i, 1, 200), b = tileHash(i, 2, 200), d = tileHash(i, 3, 200), sp = 0.6 + d * 0.8, x = cx - W / 2 + wrap(a * W + Math.sin(t * 0.5 * sp + i) * m.drift * 2 + t * m.drift * 0.4 * sp - cx, W), y = cy - H / 2 + wrap(b * H - t * m.rise * sp + Math.cos(t * 0.7 + i) * 8 - cy, H), col = m.col[i % m.col.length], s = m.size * (0.6 + d * 0.8), tw = 0.5 + Math.sin(t * (1.6 + d * 2) + i) * 0.5;
        if (m.shape === 'petal') { c.save(); c.translate(x, y); c.rotate(t * sp + i); c.scale(1, 0.45 + Math.abs(Math.sin(t * 1.3 * sp + i)) * 0.55); c.globalAlpha = 0.8; ell(c, 0, 0, s, s * 0.6, col); c.restore(); }
        else if (m.shape === 'page') { c.save(); c.translate(x, y); c.rotate(Math.sin(t * 0.6 + i) * 0.9); c.scale(1, Math.sin(t * 0.8 + i) * 0.7 + 0.2); c.globalAlpha = 0.5; c.fillStyle = col; c.fillRect(-s, -s * 1.3, s * 2, s * 2.6); c.restore(); }
        else { drawGlow(c, x, y, s * (m.shape === 'flake' ? 2.4 : 5), col, m.shape === 'bug' ? tw * 0.8 : 0.5); c.globalAlpha = m.shape === 'bug' ? tw : 0.8; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, s * 0.5, 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
}

// ── Wings ──────────────────────────────────────────────────────────────────
const WING: Record<string, [string, string]> = { fire: ['#ff7a2a', '#ffe08a'], light: ['#ffe9a8', '#ffffff'], dark: ['#7a3cff', '#e0a8ff'] };
export function drawWings(c: C, kind: string, t: number) {
    const [a, b] = WING[kind] || WING.light, flap = Math.sin(t * 3.2) * 0.13; c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -40, 66, a, 0.35);
    for (const s of [-1, 1]) { c.save(); c.translate(s * 4, -38); c.scale(s, 1); c.rotate(-0.12 - flap); for (let i = 0; i < 7; i++) { const g = c.createLinearGradient(0, 0, 52, 0), l = 56 - i * 5.4; g.addColorStop(0, alpha(b, 0.85)); g.addColorStop(1, alpha(a, 0.12)); c.save(); c.rotate(-0.95 + i * 0.27 + Math.sin(t * 3.2 + i * 0.4) * 0.04); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.55, -8, l, 0); c.quadraticCurveTo(l * 0.5, 7, 0, 3); c.fill(); c.restore(); } c.restore(); }
    c.restore(); c.globalAlpha = 1;
}
/** A bird made of fire. Points along +x. */
export function drawPhoenix(c: C, t: number, s = 1) {
    c.save(); c.scale(s, s); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 80, '#ff7a2a', 0.8); const f = Math.sin(t * 9) * 0.35;
    for (let i = 0; i < 5; i++) { c.save(); c.rotate(Math.PI + (i - 2) * 0.16 + Math.sin(t * 6 + i) * 0.08); const g = c.createLinearGradient(0, 0, 78, 0); g.addColorStop(0, 'rgba(255,220,120,0.9)'); g.addColorStop(1, 'rgba(255,70,20,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(45, -9, 78, 0); c.quadraticCurveTo(45, 9, 0, 4); c.fill(); c.restore(); }
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { c.save(); c.rotate(k * (1.25 + f + i * 0.17)); c.fillStyle = i % 2 ? 'rgba(255,170,60,0.75)' : 'rgba(255,110,30,0.75)'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(30 - i * 2, -9, 62 - i * 6, 0); c.quadraticCurveTo(30, 6, 0, 0); c.fill(); c.restore(); }
    ell(c, 6, 0, 17, 8, '#ffd98a'); ell(c, 21, 0, 7, 6, '#fff0c0'); poly(c, [26, -3, 36, 0, 26, 3], '#ffb13a'); c.restore();
}

// ── Familiars ──────────────────────────────────────────────────────────────
/** Drawn around its own centre, looking right when `face` is 1. */
export function drawFamiliar(c: C, id: string, t: number, face: number) {
    c.save(); c.scale(face, 1); c.lineWidth = 1.2; c.strokeStyle = INK; const flap = Math.sin(t * 12), slow = Math.sin(t * 3);
    switch (id) {
        case 'wisp': c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 26 + slow * 3, '#ffd77a', 0.9); c.globalCompositeOperation = 'source-over'; ell(c, 0, 0, 6, 7, '#fff4cf'); ell(c, -2, -1, 1, 1.7, '#7a4a1c'); ell(c, 2.4, -1, 1, 1.7, '#7a4a1c'); c.strokeStyle = '#ffe9a8'; c.lineWidth = 2; c.beginPath(); c.moveTo(-2, 6); c.quadraticCurveTo(-7, 12 + slow * 2, -3, 17); c.stroke(); break;
        case 'drake': for (const s of [0.65, 1]) { c.save(); c.translate(-1, -4); c.rotate(-0.5 + flap * 0.5 * s); poly(c, [0, 0, -15, -15, -20, -3, -10, 2], s < 1 ? '#a83c1a' : '#e0602a', true); c.restore(); } c.strokeStyle = '#d8502a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-6, 3); c.quadraticCurveTo(-15, 9, -20, 3 + slow * 3); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.2; ell(c, 0, 1, 9, 7, '#ff7a3a', true); ell(c, 2, 4, 6, 4, '#ffd08a'); ell(c, 9, -6, 6.4, 5.6, '#ff7a3a', true); poly(c, [5, -11, 3, -17, 8, -11], '#ffd98a', true); poly(c, [10, -11, 12, -17, 13, -10], '#ffd98a', true); ell(c, 11, -7, 1.7, 2.1, '#1c1420'); ell(c, 11.6, -7.8, 0.6, 0.6, '#fff'); break;
        case 'owl': for (const s of [-1, 1]) { c.save(); c.translate(s * 7, -2); c.rotate(s * (0.4 + flap * 0.35)); ell(c, s * 6, 2, 10, 4.6, '#6f78b8', true, s * 0.3); c.restore(); } ell(c, 0, 0, 9, 11, '#8f98d8', true); ell(c, 0, 4, 6, 6, '#dfe4ff'); poly(c, [-8, -8, -7, -15, -2, -10], '#8f98d8', true); poly(c, [8, -8, 7, -15, 2, -10], '#8f98d8', true); for (const s of [-1, 1]) { ell(c, s * 3.7, -4, 3.7, 3.9, '#fff6cf', true); ell(c, s * 3.7 + 0.5, -4, 1.8, 2.3, '#1c1420'); } poly(c, [-1.4, -1.6, 1.4, -1.6, 0, 1.6], '#ffb13a'); break;
        case 'fairy': c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 23, '#8dffc8', 0.75); c.globalCompositeOperation = 'source-over'; for (const s of [-1, 1]) { c.save(); c.scale(s * (0.7 + Math.abs(flap) * 0.3), 1); c.globalAlpha = 0.7; ell(c, 8, -6, 8, 5, '#d5fff0', true, -0.6); ell(c, 6, 3, 5.6, 3.6, '#b3ffe0', true, 0.5); c.restore(); } poly(c, [-3.4, 0, 3.4, 0, 5, 9, -5, 9], '#6fe0a0', true); ell(c, 0, -4, 4, 4.4, '#ffe0c4', true); c.beginPath(); c.arc(0, -5.2, 4.7, Math.PI, 0); c.fillStyle = '#ffd35a'; c.fill(); ell(c, 1.7, -3.8, 0.8, 1.2, '#1c1420'); ell(c, -1.5, -3.8, 0.8, 1.2, '#1c1420'); break;
        case 'cat': c.strokeStyle = '#2a1f44'; c.lineWidth = 4; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-18, -4, -14, -16 + slow * 4); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.2; for (const x of [-7, -2, 4, 8]) { c.fillStyle = '#231a38'; c.fillRect(x - 1.4, 2, 3, 7); } ell(c, 0, 0, 11, 6.5, '#2e2350', true); for (let i = 0; i < 5; i++) ell(c, -7 + i * 3.4, -2 + (i % 2) * 3, 0.7, 0.7, i % 2 ? '#c9a4ff' : '#fff'); ell(c, 10, -7, 6.6, 6, '#2e2350', true); poly(c, [5, -10, 5, -18, 10, -12.4], '#2e2350', true); poly(c, [11, -12.4, 15, -18, 15.6, -9.6], '#2e2350', true); ell(c, 8.4, -7.4, 1.5, 2.1, '#ffe27a'); ell(c, 13, -7.4, 1.5, 2.1, '#ffe27a'); ell(c, 8.6, -7.4, 0.5, 1.8, '#1c1420'); ell(c, 13.2, -7.4, 0.5, 1.8, '#1c1420'); break;
        default: jelly(c, t, '#7fe6ff', 0.55);
    }
    c.restore(); c.globalAlpha = 1;
}
function jelly(c: C, t: number, col: string, s: number) {
    const q = 1 + Math.sin(t * 3) * 0.09; c.save(); c.scale(s, s); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 44, col, 0.5); c.globalCompositeOperation = 'source-over'; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) { c.strokeStyle = alpha(i % 2 ? '#ffffff' : col, 0.65); c.lineWidth = i % 2 ? 1.6 : 2.8; c.beginPath(); const x = -13 + i * 5.2; c.moveTo(x, 4); for (let k = 1; k < 6; k++) c.lineTo(x + Math.sin(t * 3.4 + k * 0.9 + i) * (2 + k), 4 + k * 5.4); c.stroke(); }
    c.beginPath(); c.moveTo(-20 * q, 5); c.bezierCurveTo(-23 * q, -28, 23 * q, -28, 20 * q, 5); for (let i = 0; i < 5; i++) c.quadraticCurveTo((16 - i * 8) * q, i % 2 ? 1 : 9, (12 - i * 8) * q, 5); c.closePath(); c.fillStyle = alpha(col, 0.72); c.fill(); c.strokeStyle = alpha('#ffffff', 0.8); c.lineWidth = 1.5; c.stroke(); ell(c, 0, -5, 9, 7, alpha('#ffffff', 0.34)); ell(c, -8, -12, 4.6, 2.6, 'rgba(255,255,255,0.75)', false, -0.5); ell(c, 4, -3, 2, 2.8, '#16244a'); ell(c, 12, -3, 1.9, 2.7, '#16244a'); c.restore();
}

// ── New monsters ───────────────────────────────────────────────────────────
interface P { t: number; walk: number; moving: boolean; swing: number; wind: number; color: string; boss: boolean; }
export const BEASTS: Record<string, (c: C, p: P) => void> = {
    jelly(c, p) { c.translate(0, -34 + Math.sin(p.t * 2.4) * 5 - p.wind * 7); jelly(c, p.t, p.color, 1); },
    moth(c, p) {
        const f = Math.sin(p.t * 13) * 0.5 + 0.5, b = p.color; c.translate(0, -34 + Math.sin(p.t * 3) * 5); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 34, b, 0.4); c.globalCompositeOperation = 'source-over';
        for (const s of [-1, 1]) { c.save(); c.scale(s * (0.45 + f * 0.55), 1); c.beginPath(); c.moveTo(2, -3); c.bezierCurveTo(16, -34, 40, -26, 32, -6); c.quadraticCurveTo(22, 2, 2, 2); c.fillStyle = b; c.fill(); c.stroke(); c.beginPath(); c.moveTo(2, 1); c.bezierCurveTo(22, 2, 26, 18, 14, 23); c.quadraticCurveTo(7, 15, 2, 5); c.fillStyle = shade(b, 0.75); c.fill(); c.stroke(); ell(c, 24, -14, 6, 6, '#fff3cf'); ell(c, 24, -14, 3.2, 3.6, '#5b2f7a'); ell(c, 14, 12, 3, 3, '#fff3cf'); c.restore(); }
        ell(c, 0, 3, 5, 12, '#f3e6ff', true); ell(c, 0, -10, 6, 5.6, '#fff', true); ell(c, 2.6, -10, 1.8, 2.4, '#2a1440'); ell(c, -2.6, -10, 1.8, 2.4, '#2a1440'); c.strokeStyle = '#f3e6ff'; c.lineWidth = 1.7; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 2, -14); c.quadraticCurveTo(s * 5, -24, s * 12, -25); c.stroke(); }
    },
    treant(c, p) {
        const b = p.color, w = p.moving ? Math.sin(p.walk) * 5 : 0, up = p.wind > 0 ? -16 * p.wind : p.swing > 0 ? 9 : 0, bark = '#6b4a3a', arm = (x: number, d: number, col: string) => { c.lineCap = 'round'; for (const [k, s] of [[8.6, INK], [6, col]] as const) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(x, -34); c.quadraticCurveTo(x + d * 12, -36 + up, x + d * 17, -18 + up); c.lineTo(x + d * 23, -12 + up); c.moveTo(x + d * 17, -18 + up); c.lineTo(x + d * 14, -8 + up); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; };
        arm(-10, -1, shade(bark, 0.7)); poly(c, [-10 + w, 0, -13, -16, -3, -16, -2 + w, 0], shade(bark, 0.7), true); poly(c, [2 - w, 0, 3, -16, 13, -16, 11 - w, 0], shade(bark, 0.85), true); poly(c, [-13, -14, -11, -40, -4, -48, 9, -47, 13, -36, 14, -14, 0, -9], bark, true); c.strokeStyle = shade(bark, 0.6); for (const x of [-6, 1, 8]) { c.beginPath(); c.moveTo(x, -42); c.quadraticCurveTo(x - 3, -26, x + 1, -13); c.stroke(); } c.strokeStyle = INK; ell(c, 3, -26, 6, 4.6, '#22120e'); arm(11, 1, bark);
        for (let i = 0; i < 10; i++) { const a = Math.PI + i / 9 * Math.PI, s = Math.sin(p.t * 1.6 + i) * 1.4; ell(c, Math.cos(a) * 17 + s, -50 + Math.sin(a) * 13, 9, 8, i % 2 ? b : shade(b, 0.72)); } for (let i = 0; i < 5; i++) { const u = -13 + i * 6.6, v = -55 - (i % 2) * 7; for (let k = 0; k < 5; k++) ell(c, u + Math.cos(k * 1.257) * 2.8, v + Math.sin(k * 1.257) * 2.5, 2.4, 2.2, i % 2 ? '#ff6a9a' : '#ffc0dc'); ell(c, u, v, 1.4, 1.4, '#ffe27a'); } ell(c, -2, -38, 2.7, 2, '#ffe45a'); ell(c, 8, -38, 2.7, 2, '#ffe45a');
    },
    imp(c, p) {
        const b = p.color, y = -Math.abs(Math.sin(p.moving ? p.walk * 1.2 : p.t * 2)) * (p.moving ? 8 : 2), w = p.moving ? Math.sin(p.walk * 1.2) * 7 : 0; c.lineCap = 'round'; for (const [k, s] of [[6.4, INK], [4, shade(b, 0.7)]] as const) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(-3, -12 + y); c.lineTo(-4 + w, -1); c.moveTo(3, -12 + y); c.lineTo(4 - w, -1); c.stroke(); } c.translate(0, y); c.strokeStyle = shade(b, 0.8); c.lineWidth = 2.4; c.beginPath(); c.moveTo(-7, -14); c.quadraticCurveTo(-20, -8, -21, -21 + Math.sin(p.t * 5) * 3); c.stroke(); c.strokeStyle = INK; c.lineWidth = 1.6; poly(c, [-24, -24, -18, -24, -21, -30], shade(b, 0.8), true);
        ell(c, -13, -26, 14, 13, '#a9793f', true); poly(c, [-17, -37, -8, -39, -11, -45, -17, -44], '#8a5f2e', true); for (let i = 0; i < 4; i++) ell(c, -19 + i * 4, -39 - (i % 2) * 3, 3, 2.4, '#ffd75a', true); ell(c, 2, -19, 9, 9, b, true); ell(c, 4, -17, 5.6, 5.6, shade(b, 1.3)); ell(c, 5, -33, 10, 9, b, true); poly(c, [-3, -36, -14, -43, -4, -29], b, true); poly(c, [-2, -40, -3, -51, 4, -42], '#4a2a1c', true); poly(c, [8, -42, 13, -51, 13, -39], '#4a2a1c', true); ell(c, 3, -34, 2.9, 3.5, '#fffbd6'); ell(c, 10, -34, 2.7, 3.3, '#fffbd6'); ell(c, 4, -34, 1.2, 1.8, '#1c1420'); ell(c, 11, -34, 1.2, 1.8, '#1c1420'); c.beginPath(); c.arc(7, -29, 4.6, 0.1, Math.PI - 0.1); c.closePath(); c.fillStyle = '#3a1512'; c.fill(); c.fillStyle = '#fff'; c.fillRect(4, -29, 1.7, 2); c.fillRect(8, -29, 1.7, 2);
    },
    dragon(c, p) {
        const b = p.color, y = -16 + Math.sin(p.t * 2.2) * 4, f = Math.sin(p.t * 3.4), st = (x: number, v: number, r: number) => { c.globalAlpha = 0.6 + Math.sin(p.t * 4 + x) * 0.4; ell(c, x, v, r, r, '#ffffff'); c.globalAlpha = 1; }; c.translate(0, y); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, -28, 68, b, 0.45); c.globalCompositeOperation = 'source-over';
        const wing = (k: number, col: string) => { c.save(); c.translate(-5, -34); c.scale(k, 1); c.rotate(-0.25 - f * 0.3); c.beginPath(); c.moveTo(0, 0); c.lineTo(-20, -39); c.quadraticCurveTo(-31, -31, -48, -31); c.quadraticCurveTo(-39, -20, -46, -9); c.quadraticCurveTo(-31, -11, -28, 1); c.quadraticCurveTo(-16, -5, 0, 7); c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); st(-24, -24, 1.4); st(-35, -21, 1); st(-20, -11, 1.1); c.restore(); };
        c.save(); c.translate(17, 3); wing(-0.62, alpha(b, 0.55)); c.restore(); c.lineCap = 'round'; for (const [k, s] of [[12.6, INK], [10, shade(b, 0.62)]] as const) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(-9, -21); c.quadraticCurveTo(-32, -7, -39, -21 + f * 5); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; poly(c, [-43, -30 + f * 5, -51, -23 + f * 5, -39, -13 + f * 5], '#ffd98a', true); ell(c, 0, -24, 18, 14, shade(b, 0.72), true); ell(c, 4, -19, 11, 8, '#dbe6ff'); for (const x of [-9, 7]) poly(c, [x - 4, -14, x + 5, -14, x + 7, -2, x - 5, -2], shade(b, 0.55), true); for (let i = 0; i < 5; i++) poly(c, [-13 + i * 6, -36 - Math.sin(i) * 2, -10 + i * 6, -44, -7 + i * 6, -36], '#ffd98a', true);
        for (const [k, s] of [[13, INK], [10.4, shade(b, 0.72)]] as const) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(12, -31); c.quadraticCurveTo(23, -41, 19, -52); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 1.6; const jaw = p.wind > 0 ? p.wind * 6 : p.swing > 0 ? 7 : 1; poly(c, [16, -51, 38, -48 + jaw, 33, -44 + jaw, 17, -44], shade(b, 0.55), true); poly(c, [12, -61, 23, -65, 40, -55, 40, -50, 16, -48], shade(b, 0.85), true); poly(c, [13, -60, -2, -74, 18, -65], '#ffd98a', true); poly(c, [19, -63, 11, -79, 24, -65], '#ffd98a', true); ell(c, 25, -58, 2.9, 2.3, '#fff6b0'); ell(c, 26, -58, 1, 2, '#1c1420'); if (jaw > 2) { c.globalCompositeOperation = 'lighter'; drawGlow(c, 34, -47, 15, '#e0a8ff', 1); c.globalCompositeOperation = 'source-over'; } st(-8, -26, 1.6); st(3, -31, 1.2); st(18, -40, 1.3); st(-31, -14, 1.2); wing(1, alpha(b, 0.86));
    },
    eye(c, p) {
        const b = p.color, y = -40 + Math.sin(p.t * 1.8) * 6, blink = (p.t % 5.2) < 0.16 ? 0.1 : p.wind > 0 ? 1.15 : 1; c.translate(0, y); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 62, b, 0.6); c.globalCompositeOperation = 'source-over'; c.lineCap = 'round';
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.sin(p.t * 0.8) * 0.2, wv = (k: number) => Math.sin(p.t * 2.4 + i * 1.3 + k) * 6; for (const [k, s] of [[6.4, INK], [4, i % 2 ? '#7a3c9e' : '#a354b8']] as const) { c.strokeStyle = s; c.lineWidth = k; c.beginPath(); c.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); c.quadraticCurveTo(Math.cos(a) * 32 + wv(0), Math.sin(a) * 32, Math.cos(a) * 41 + wv(1), Math.sin(a) * 38 + wv(2)); c.stroke(); } ell(c, Math.cos(a) * 41 + wv(1), Math.sin(a) * 38 + wv(2), 3.6, 3.6, '#ffd6f4', true); }
        c.strokeStyle = INK; c.lineWidth = 1.8; ell(c, 0, 0, 26, 25, '#5b2a78', true); c.save(); c.beginPath(); c.ellipse(1, 0, 23, Math.max(2, 17 * blink), 0, 0, TAU); c.fillStyle = '#fff4fb'; c.fill(); c.stroke(); c.clip(); const g = c.createRadialGradient(5, 0, 1, 5, 0, 13); g.addColorStop(0, '#1a0826'); g.addColorStop(0.4, '#1a0826'); g.addColorStop(0.45, '#ffe27a'); g.addColorStop(0.75, b); g.addColorStop(1, '#6a2a9a'); ell(c, 5, 0, 13, 13, g as unknown as string); for (let i = 0; i < 8; i++) { const a = i * 0.785 + p.t * 0.6; ell(c, 5 + Math.cos(a) * 9, Math.sin(a) * 9, 0.9, 0.9, '#ffffff'); } ell(c, 0, -5, 3.6, 2.6, 'rgba(255,255,255,0.9)'); c.restore(); for (let i = 0; i < 5; i++) { const x = -12 + i * 6; poly(c, [x - 3, -24 + Math.abs(i - 2) * 2, x, -36 + Math.abs(i - 2) * 3, x + 3, -24 + Math.abs(i - 2) * 2], '#ffd98a', true); }
    },
};

// ── Places of interest ─────────────────────────────────────────────────────
export function drawWell(c: C, t: number, used: boolean) {
    c.lineWidth = 1.6; c.strokeStyle = INK; c.fillStyle = '#5e6472'; c.beginPath(); c.ellipse(0, -4, 27, 13, 0, 0, Math.PI); c.lineTo(-27, -20); c.lineTo(27, -20); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(0,0,0,0.35)'; for (let i = -2; i < 3; i++) { c.beginPath(); c.moveTo(i * 10, -8); c.lineTo(i * 10, 6 - Math.abs(i) * 2); c.stroke(); } c.strokeStyle = INK; ell(c, 0, -20, 27, 13, '#8a91a2', true); ell(c, 0, -20, 20, 9, used ? '#1a1d26' : '#1b2f6a', true);
    if (!used) for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.5; ell(c, Math.cos(a) * 13, -20 + Math.sin(a) * 5, 1.2, 1, i % 2 ? '#ffe9a8' : '#cfe0ff'); }
    for (const x of [-23, 23]) { c.fillStyle = '#6b4a2c'; c.fillRect(x - 2.4, -56, 4.8, 36); c.strokeRect(x - 2.4, -56, 4.8, 36); } poly(c, [-33, -54, 0, -75, 33, -54, 27, -50, 0, -66, -27, -50], '#7a3f5a', true); poly(c, [-33, -54, 0, -75, 0, -66, -27, -50], '#9a5575'); c.strokeStyle = '#c9b48a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -64); c.lineTo(0, -40); c.stroke(); c.strokeStyle = INK; poly(c, [-5, -40, 5, -40, 4, -31, -4, -31], '#a9793f', true);
}
export function drawRift(c: C, t: number, col: string) {
    c.translate(0, -44 + Math.sin(t * 1.6) * 4); c.save(); c.globalCompositeOperation = 'lighter'; drawGlow(c, 0, 0, 78, col, 0.75); c.restore();
    const edge = (k: number) => { c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, j = 1 + Math.sin(i * 5.1 + t * 3) * 0.13 + Math.sin(i * 2.3 - t * 2) * 0.1; c.lineTo(Math.cos(a) * 17 * j * k, Math.sin(a) * 40 * j * k); } c.closePath(); };
    edge(1.22); c.fillStyle = alpha(col, 0.7); c.fill(); edge(1.08); c.fillStyle = '#ffffff'; c.fill(); edge(0.96); c.fillStyle = '#0a0620'; c.fill(); c.save(); edge(0.96); c.clip(); for (let i = 0; i < 22; i++) { const a = i * 2.4 + t * 0.7, r = ((i * 7 + t * 12) % 42); c.globalAlpha = 0.4 + (i % 3) * 0.3; ell(c, Math.cos(a) * r * 0.5, Math.sin(a) * r, 1 + (i % 3) * 0.5, 1 + (i % 3) * 0.5, i % 4 ? '#ffffff' : col); } drawGlow(c, 0, 0, 24, col, 0.5); c.restore();
}
export function drawRelic(c: C, t: number) {
    const y = -26 + Math.sin(t * 2.4) * 4; c.save(); c.globalCompositeOperation = 'lighter'; c.translate(0, y); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); const g = c.createLinearGradient(0, 0, 40, 0); g.addColorStop(0, 'rgba(255,240,180,0.5)'); g.addColorStop(1, 'rgba(255,240,180,0)'); c.save(); c.rotate(t * 0.4); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(42, -5); c.lineTo(42, 5); c.fill(); c.restore(); } drawGlow(c, 0, 0, 34, '#ffe48a', 0.9); c.restore();
    c.lineWidth = 1.5; c.strokeStyle = INK; poly(c, [-9, y - 9, 9, y - 9, 11, y + 9, -11, y + 9], '#a9793f', true); c.fillStyle = '#d8473f'; c.fillRect(-2, y - 9, 4, 18); c.fillRect(-10, y - 2, 20, 4); ell(c, -4, y - 12, 4, 3, '#d8473f', true); ell(c, 4, y - 12, 4, 3, '#d8473f', true);
}
