import { BIOME_DB, type Biome } from '../data/world';
import { COS, SQUASH, TILE, WALL_H, tileHash } from '../engine/iso';
import { alpha, shade } from './color';

/** Tiles are painted once at double size, then stamped with drawImage. */
const S = 2;
export const TILE_W = 2 * TILE * COS + 1.5, TILE_H = 2 * TILE * COS * SQUASH + 1.5;
export const FLOOR_VARIANTS = 8, WALL_VARIANTS = 4;
const HX = TILE_W / 2, kY = COS * SQUASH;

export interface TileSet { floors: HTMLCanvasElement[]; walls: HTMLCanvasElement[]; }
const sets = new Map<string, TileSet>();

function sheet(w: number, h: number) { const c = document.createElement('canvas'); c.width = Math.ceil(w * S); c.height = Math.ceil(h * S); return [c, c.getContext('2d')!] as const; }

/** Stone with a little grain, a lit edge and a shaded edge. */
function slab(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, r: () => number) {
    c.fillStyle = shade(col, 0.86 + r() * 0.26); c.fillRect(x, y, w, h);
    for (let i = 0; i < w * h / 130; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.07)'; const s = 1 + r() * 3; c.fillRect(x + r() * (w - s), y + r() * (h - s), s, s * 0.8); }
    c.fillStyle = 'rgba(255,255,255,0.13)'; c.fillRect(x, y, w, 1.3); c.fillRect(x, y, 1.3, h);
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(x, y + h - 1.6, w, 1.6); c.fillRect(x + w - 1.6, y, 1.6, h);
}
function crack(c: CanvasRenderingContext2D, x: number, y: number, len: number, col: string, r: () => number, w = 1.3) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y);
    let a = r() * 6.28; for (let i = 0; i < 5; i++) { a += (r() - 0.5) * 1.5; x += Math.cos(a) * len / 5; y += Math.sin(a) * len / 5; c.lineTo(x, y); } c.stroke();
}
const blob = (c: CanvasRenderingContext2D, x: number, y: number, rad: number, col: string, r: () => number) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, k = rad * (0.7 + r() * 0.5); c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); c.fill(); };

function floorDecor(c: CanvasRenderingContext2D, b: Biome, v: number, r: () => number) {
    const A = b.accent, x = 12 + r() * 40, y = 12 + r() * 40;
    if (b.decor === 'haven') { for (let i = 0; i < 26; i++) { const u = r() * 62, w = 4 + r() * 56; c.strokeStyle = alpha(['#8fc97a', '#4f7f4c', '#b4dc8a'][i % 3], 0.6); c.lineWidth = 1.2; c.beginPath(); c.moveTo(u, w + 3); c.lineTo(u + 1.5, w - 2); c.stroke(); } if (v > 4) for (let i = 0; i < 5; i++) { c.fillStyle = ['#fff', '#ffd98a', '#ffb3d9'][i % 3]; c.beginPath(); c.arc(r() * 60 + 2, r() * 60 + 2, 1.7, 0, 6.3); c.fill(); } return; }
    if (v < 2) return; // Keep some tiles plain so the floor can breathe.
    switch (b.decor) {
        case 'moss': for (let i = 0; i < (v > 5 ? 7 : 3); i++) blob(c, r() * 64, r() * 64, 3 + r() * 8, alpha(i % 2 ? '#4c7a35' : A, 0.42), r); if (v === 7) for (let i = 0; i < 5; i++) { c.fillStyle = '#e9e36a'; c.fillRect(x + r() * 16 - 8, y + r() * 16 - 8, 2, 2); } break;
        case 'lava': if (v > 4) { crack(c, x, y, 54, '#ff5a1f', r, 4); crack(c, x, y, 40, '#ffc04a', r, 1.6); } break;
        case 'frost': blob(c, x, y, 13, alpha('#eaf8ff', 0.26), r); if (v > 5) for (let i = 0; i < 3; i++) crack(c, x, y, 22, 'rgba(255,255,255,0.5)', r, 1); break;
        case 'void': if (v > 5) { c.strokeStyle = alpha(A, 0.65); c.lineWidth = 1.6; c.beginPath(); c.arc(32, 32, 18, 0, 6.3); c.stroke(); c.beginPath(); for (let i = 0; i < 4; i++) c.lineTo(32 + Math.cos(i * 2.51) * 18, 32 + Math.sin(i * 2.51) * 18); c.stroke(); } else crack(c, x, y, 26, alpha(A, 0.45), r); break;
        case 'gold': if (v > 4) for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ffd75a' : '#d9a52e'; c.beginPath(); c.arc(x + r() * 26 - 13, y + r() * 26 - 13, 2.4, 0, 6.3); c.fill(); } c.strokeStyle = alpha(A, 0.28); c.lineWidth = 1.5; c.strokeRect(6, 6, 52, 52); break;
        case 'books': if (v > 5) for (let i = 0; i < 3; i++) { c.save(); c.translate(x + i * 5 - 8, y + i * 7 - 8); c.rotate(r() * 3); c.fillStyle = i === 1 ? '#efe3c4' : ['#8c3b32', '#39598c', '#3f7350'][Math.floor(r() * 3)]; c.fillRect(-6, -4.5, 12, 9); c.restore(); } break;
        case 'toxic': if (v > 5) { blob(c, x, y, 13, 'rgba(60,190,80,0.45)', r); blob(c, x - 2, y - 2, 6, 'rgba(170,255,150,0.45)', r); } else blob(c, x, y, 8, 'rgba(0,0,0,0.18)', r); break;
        case 'gears': if (v > 5) { c.strokeStyle = alpha(A, 0.55); c.lineWidth = 3; c.beginPath(); c.arc(x, y, 8, 0, 6.3); c.stroke(); for (let i = 0; i < 8; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI / 4); c.fillStyle = alpha(A, 0.55); c.fillRect(-2, 8, 4, 4); c.restore(); } } else for (const [px, py] of [[5, 5], [57, 5], [5, 57], [57, 57]]) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(px, py, 1.8, 0, 6.3); c.fill(); } break;
        case 'chains': if (v > 5) { c.strokeStyle = '#7d7d8c'; c.lineWidth = 1.7; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(8 + i * 9, y + Math.sin(i) * 5, 5, 2.6, i % 2 ? 0.6 : -0.3, 0, 6.3); c.stroke(); } } break;
        case 'garden': for (let i = 0; i < (v > 4 ? 9 : 4); i++) blob(c, r() * 64, r() * 64, 5 + r() * 10, alpha(['#4f8f52', '#6fb560', '#3a7050'][i % 3], 0.5), r); for (let i = 0; i < (v > 4 ? 16 : 6); i++) { const u = r() * 62, w = r() * 60; c.strokeStyle = alpha(i % 2 ? '#8fd07a' : '#5a9a5a', 0.75); c.lineWidth = 1.2; c.beginPath(); c.moveTo(u, w + 4); c.lineTo(u + 2, w); c.stroke(); } for (let i = 0; i < 4; i++) { c.fillStyle = ['#ffb3e2', '#fff2b0', '#ffffff'][i % 3]; c.beginPath(); c.arc(r() * 60, r() * 60, 1.5, 0, 6.3); c.fill(); } break;
        case 'astral': { const pts = Array.from({ length: 5 }, () => [6 + r() * 52, 6 + r() * 52]); if (v > 4) { c.strokeStyle = alpha('#cfe0ff', 0.45); c.lineWidth = 1; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.stroke(); } pts.forEach((p, i) => { c.fillStyle = i % 2 ? '#ffffff' : '#ffe3a8'; c.beginPath(); c.arc(p[0], p[1], v > 4 ? 1.8 : 1, 0, 6.3); c.fill(); }); if (v === 7) { c.strokeStyle = alpha('#ffe3a8', 0.6); c.lineWidth = 1.4; c.beginPath(); c.arc(32, 32, 22, 0, 6.3); c.stroke(); c.beginPath(); c.arc(32, 32, 14, 0.6, 4); c.stroke(); } break; }
        case 'stars': for (let i = 0; i < 4; i++) { c.fillStyle = alpha('#ffffff', 0.35 + r() * 0.5); c.fillRect(r() * 62, r() * 62, 1.6, 1.6); } break;
        default: if (v > 6) { c.fillStyle = '#d8d0bc'; c.save(); c.translate(x, y); c.rotate(r() * 3); c.fillRect(-7, -1, 14, 2.2); c.beginPath(); c.arc(-7, -1, 2, 0, 6.3); c.arc(7, 1, 2, 0, 6.3); c.fill(); c.restore(); }
    }
}

function paintFloor(b: Biome, v: number, seed: number) {
    const [cv, c] = sheet(TILE_W, TILE_H); let n = 0; const r = () => tileHash(v, seed, n++);
    c.setTransform(COS * S, kY * S, -COS * S, kY * S, HX * S, 0.75 * S);
    c.fillStyle = shade(b.floor, 0.45); c.fillRect(-0.8, -0.8, TILE + 1.6, TILE + 1.6);
    const g = 1.1;
    if (b.decor === 'haven') { c.fillStyle = b.floor; c.fillRect(-0.8, -0.8, 65.6, 65.6); for (let i = 0; i < 8; i++) blob(c, r() * 64, r() * 64, 7 + r() * 11, alpha(i % 2 ? '#77a869' : '#4d7a50', 0.4), r); floorDecor(c, b, v, r); return cv; }
    if (b.decor.startsWith('back-')) { // Something alive: no joints, no corners.
        c.fillStyle = b.floor; c.fillRect(-0.8, -0.8, 65.6, 65.6);
        if (b.decor === 'back-fur') for (let i = 0; i < 190; i++) { const x = r() * 66 - 1, y = r() * 66 - 1, l = 7 + r() * 9; c.strokeStyle = ['rgba(255,255,255,0.5)', 'rgba(140,160,200,0.42)', 'rgba(230,240,255,0.5)', 'rgba(170,188,220,0.5)'][i % 4]; c.lineWidth = 1 + r() * 1.3; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - l * 0.5, y + l * 0.2 + r() * 2, x - l * 0.8, y + l * 0.8); c.stroke(); }
        else if (b.decor === 'back-shell') { for (let i = 0; i < 10; i++) blob(c, r() * 64, r() * 64, 6 + r() * 13, alpha(i % 2 ? '#55683c' : '#7f8c54', 0.45), r); if (v > 3) { c.strokeStyle = 'rgba(30,26,12,0.42)'; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < 7; i++) c.lineTo(32 + Math.cos(i * 1.047) * 27, 32 + Math.sin(i * 1.047) * 27); c.stroke(); c.strokeStyle = 'rgba(230,226,160,0.2)'; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < 7; i++) c.lineTo(32 + Math.cos(i * 1.047) * 19, 32 + Math.sin(i * 1.047) * 19); c.stroke(); } for (let i = 0; i < (v % 3 ? 16 : 5); i++) { const x = r() * 62, y = 4 + r() * 58; c.strokeStyle = alpha(['#8fc96a', '#5a8a44', '#bfe08a'][i % 3], 0.75); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + 1.5, y - 3); c.stroke(); } if (v === 6) for (let i = 0; i < 5; i++) { c.fillStyle = ['#fff', '#ffd0e6', '#ffe98a'][i % 3]; c.beginPath(); c.arc(r() * 60, r() * 60, 2, 0, 6.3); c.fill(); } }
        else { for (let i = 0; i < 7; i++) blob(c, r() * 64, r() * 64, 8 + r() * 14, alpha(i % 2 ? '#3a4a9a' : '#5668c0', 0.4), r); for (let i = 0; i < 4 + v; i++) { const x = r() * 62, y = r() * 62, s = 0.7 + r() * (v > 4 ? 2.1 : 1.1); c.fillStyle = i % 3 ? '#dfe8ff' : '#ffe9a8'; c.beginPath(); c.arc(x, y, s, 0, 6.3); c.fill(); if (s > 2) { c.strokeStyle = 'rgba(255,240,190,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); } } }
        return cv;
    }
    if (b.decor === 'books' || b.decor === 'gears') for (let i = 0; i < 4; i++) { const cut = b.decor === 'books' ? 14 + ((i * 23 + v * 9) % 38) : 32; slab(c, 0, i * 16, cut - g, 16 - g, b.floor, r); slab(c, cut, i * 16, 64 - cut, 16 - g, b.floor, r); }
    else if (v % 4 === 0) slab(c, 0, 0, 64 - g, 64 - g, b.floor, r);
    else if (v % 4 === 1) { slab(c, 0, 0, 31, 64 - g, b.floor, r); slab(c, 32, 0, 32 - g, 31, b.floor, r); slab(c, 32, 32, 32 - g, 32 - g, b.floor, r); }
    else if (v % 4 === 2) { slab(c, 0, 0, 64 - g, 31, b.floor, r); slab(c, 0, 32, 31, 32 - g, b.floor, r); slab(c, 32, 32, 32 - g, 32 - g, b.floor, r); }
    else for (const [x, y] of [[0, 0], [32, 0], [0, 32], [32, 32]]) slab(c, x, y, 32 - g, 32 - g, b.floor, r);
    if (r() < 0.5) crack(c, r() * 50 + 7, r() * 50 + 7, 26, 'rgba(0,0,0,0.42)', r);
    floorDecor(c, b, v, r);
    return cv;
}

function paintFace(c: CanvasRenderingContext2D, b: Biome, v: number, r: () => number, dark: number) {
    const col = shadeHex(b.wall, dark);
    c.fillStyle = shade(col, 0.4); c.fillRect(-0.5, 0, 65, WALL_H + 0.8);
    if (b.decor === 'books' && v % 2 === 0) { // Bookshelves
        c.fillStyle = shadeHex('#4a2f1c', dark); c.fillRect(0, 0, 64, WALL_H);
        for (let row = 0; row < 3; row++) {
            c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(3, 5 + row * 19, 58, 15);
            for (let x = 4; x < 58;) { const w = 3 + r() * 4, h = 9 + r() * 5; c.fillStyle = shadeHex(['#8c3b32', '#39598c', '#3f7350', '#8c7132', '#6a4a7a', '#a5a096'][Math.floor(r() * 6)], dark); if (r() > 0.12) c.fillRect(x, 20 + row * 19 - h, w - 0.7, h); x += w; }
            c.fillStyle = shadeHex('#6e4a2c', dark); c.fillRect(0, 20 + row * 19, 64, 3);
        }
    } else {
        const rows = 4, h = WALL_H / rows;
        for (let i = 0; i < rows; i++) { let x = i % 2 ? -16 + (v % 2) * 6 : 0; while (x < 64) { const w = 26 + (tileHash(i, x + v * 7, 3) * 10 | 0), x0 = Math.max(0, x), x1 = Math.min(64, x + w - 1.2); if (x1 > x0) slab(c, x0, i * h, x1 - x0, h - 1.2, col, r); x += w; } }
    }
    const A = b.accent;
    switch (b.decor) {
        case 'moss': for (let i = 0; i < 4 + v; i++) { const x = r() * 60, l = 10 + r() * 34; c.fillStyle = alpha(i % 2 ? '#3f6b2c' : A, 0.75 * dark); c.fillRect(x, 0, 2.4, l); for (let y = 5; y < l; y += 6) { c.beginPath(); c.ellipse(x + (y % 12 ? 3 : -1), y, 3.4, 2, 0.6, 0, 6.3); c.fill(); } } break;
        case 'lava': if (v > 1) { crack(c, r() * 50 + 6, 8, 60, '#ff5a1f', r, 3.4); crack(c, r() * 50 + 6, 8, 50, '#ffb13a', r, 1.4); } break;
        case 'frost': for (let i = 0; i < 6; i++) { const x = r() * 60, l = 6 + r() * 17; c.fillStyle = 'rgba(220,244,255,0.65)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 5, 0); c.lineTo(x + 2.5, l); c.fill(); } break;
        case 'void': if (v > 1) { c.strokeStyle = alpha(A, 0.8); c.lineWidth = 1.8; c.beginPath(); c.moveTo(32, 14); c.lineTo(41, 28); c.lineTo(32, 45); c.lineTo(23, 28); c.closePath(); c.moveTo(32, 9); c.lineTo(32, 50); c.stroke(); } break;
        case 'gold': c.fillStyle = alpha(A, 0.75 * dark); c.fillRect(0, 5, 64, 3); c.fillRect(0, WALL_H - 9, 64, 3); if (v > 1) { c.beginPath(); c.moveTo(32, 18); c.lineTo(42, 31); c.lineTo(32, 44); c.lineTo(22, 31); c.fill(); } break;
        case 'toxic': if (v > 1) { c.fillStyle = '#232c28'; c.beginPath(); c.arc(32, 27, 9, 0, 6.3); c.fill(); c.fillStyle = 'rgba(98,224,122,0.72)'; c.fillRect(27, 29, 10, 33); } break;
        case 'gears': if (v > 1) { c.save(); c.translate(32, 30); c.fillStyle = shadeHex(A, dark * 0.8); for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillRect(-3, -15, 6, 6); } c.beginPath(); c.arc(0, 0, 11, 0, 6.3); c.fill(); c.fillStyle = '#1d1613'; c.beginPath(); c.arc(0, 0, 4.5, 0, 6.3); c.fill(); c.restore(); } else { c.fillStyle = shadeHex('#7a4a2a', dark); c.fillRect(0, 18, 64, 5); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 18, 64, 1.4); } break;
        case 'chains': if (v > 1) { c.strokeStyle = shadeHex('#9696a6', dark); c.lineWidth = 1.8; for (const x of [18, 45]) for (let y = 3; y < 44; y += 7) { c.beginPath(); c.ellipse(x, y, y % 2 ? 2 : 3, 4, 0, 0, 6.3); c.stroke(); } } break;
        case 'garden': for (let i = 0; i < 5 + v * 2; i++) { const x = r() * 60, l = 12 + r() * 38; c.fillStyle = alpha(i % 2 ? '#3f7a45' : '#6fb560', 0.8 * dark); c.fillRect(x, 0, 2.2, l); for (let y = 5; y < l; y += 6) { c.beginPath(); c.ellipse(x + (y % 12 ? 3.4 : -1.4), y, 3.8, 2.3, 0.6, 0, 6.3); c.fill(); } if (i % 2) { c.fillStyle = ['#ff9ae0', '#ffd6f0', '#b3a4ff'][i % 3]; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + 1 + Math.cos(k * 1.257) * 2.6, l + Math.sin(k * 1.257) * 2.6, 2.1, 0, 6.3); c.fill(); } } } break;
        case 'astral': for (let i = 0; i < 16; i++) { c.fillStyle = i % 3 ? `rgba(220,230,255,${0.3 + r() * 0.6})` : 'rgba(255,227,168,0.8)'; c.fillRect(r() * 62, r() * 58, 1.8, 1.8); } c.fillStyle = alpha('#ffdf9a', 0.75 * dark); c.fillRect(0, 5, 64, 1.8); c.fillRect(0, WALL_H - 8, 64, 1.8); if (v > 1) { c.strokeStyle = alpha('#ffdf9a', 0.85); c.lineWidth = 2; c.beginPath(); c.arc(32, 29, 11, 0.7, 5.2); c.stroke(); c.beginPath(); c.arc(37, 27, 8, 1.2, 4.9); c.stroke(); } break;
        case 'stars': for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(210,245,255,${0.3 + r() * 0.6})`; c.fillRect(r() * 62, r() * 58, 1.7, 1.7); } break;
    }
    const g = c.createLinearGradient(0, 0, 0, WALL_H); g.addColorStop(0, 'rgba(255,255,255,0.07)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g; c.fillRect(-0.5, 0, 65, WALL_H + 0.8);
}
const shadeHex = (h: string, f: number) => { const s = shade(h, f).match(/\d+/g)!.map(Number); return '#' + s.slice(0, 3).map(v => v.toString(16).padStart(2, '0')).join(''); };

function paintWall(b: Biome, v: number, seed: number) {
    const [cv, c] = sheet(TILE_W, TILE_H + WALL_H); let n = 500; const r = () => tileHash(v, seed, n++);
    const top = 0.75;
    c.setTransform(COS * S, kY * S, 0, S, (HX - TILE * COS) * S, (TILE * kY + top) * S); paintFace(c, b, v, r, 0.95);
    c.setTransform(COS * S, -kY * S, 0, S, HX * S, (2 * TILE * kY + top) * S); paintFace(c, b, v + 1, r, 0.66);
    c.setTransform(COS * S, kY * S, -COS * S, kY * S, HX * S, top * S);
    c.fillStyle = shade(b.wall, 0.5); c.fillRect(-0.8, -0.8, 65.6, 65.6);
    slab(c, 0, 0, 63.4, 63.4, shadeHex(b.wall, 0.72), r);
    if (b.decor === 'frost') blob(c, 32, 32, 30, 'rgba(235,248,255,0.4)', r);
    if (b.decor === 'moss') for (let i = 0; i < 5; i++) blob(c, r() * 64, r() * 64, 9, 'rgba(90,150,60,0.4)', r);
    return cv;
}

export function tileSet(biome: string): TileSet {
    let s = sets.get(biome);
    if (!s) {
        const b = BIOME_DB[biome], seed = biome.length * 31 + biome.charCodeAt(0);
        s = { floors: Array.from({ length: FLOOR_VARIANTS }, (_, i) => paintFloor(b, i, seed)), walls: Array.from({ length: WALL_VARIANTS }, (_, i) => paintWall(b, i, seed)) };
        sets.set(biome, s);
    }
    return s;
}
