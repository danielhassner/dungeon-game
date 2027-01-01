import { COURSES, MEDAL_NAME, MEDALS, par, type Course } from '../data/isles';
import { audio } from './Audio';
import type { Entity } from './entity';
import { mapPiece } from './fishing';
import type { Game } from './Game';
import { clamp, TILE } from './iso';
import type { Player } from './Player';
import { profile, saveProfile } from './profile';
import { hear } from './skipper';

/** Ring races around Lanternrest. Every ring fills your sails. Miss one and you will find out how long a breath lasts. */
export interface Ring { x: number; y: number; /** Which way through. */ a: number; hit?: number; }
export interface Race { course: Course; rings: Ring[]; clouds: { x: number; y: number; r: number }[]; next: number; t: number; wait: number; phase: 'count' | 'fly'; par: [number, number]; best: number; path: number[]; ghost: number[]; vx: number; vy: number; boost: number; slow: number; home: { x: number; y: number }; length: number; }
const V = 430, MID = 26.5; export const BREATH = 2.5;
/** Lays a course out around a town whose shore is R tiles from the middle. The same course every time for the same size of town. */
export function layCourse(c: Course, R: number, a0: number): { rings: Ring[]; clouds: Race['clouds']; length: number } {
    const B = Math.max(R, 11.5) + 2.3, N = c.rings, at = (k: number) => { const th = a0 + c.sweep * k, r = B + 0.35 + c.swing * (0.5 - 0.5 * Math.cos(c.waves * Math.PI * 2 * k)); return { x: (MID + Math.cos(th) * r) * TILE, y: (MID + Math.sin(th) * r) * TILE }; };
    // Even steps along the real path, not along the angle.
    const S = 900, pts = Array.from({ length: S + 1 }, (_, i) => at(i / S)), len = [0]; for (let i = 1; i <= S; i++) len.push(len[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)); const length = len[S], rings: Ring[] = []; let j = 0;
    for (let i = 1; i <= N; i++) { const d = length * i / N; while (len[j] < d && j < S) j++; const p = pts[j], q = pts[Math.max(0, j - 6)]; rings.push({ x: p.x, y: p.y, a: Math.atan2(p.y - q.y, p.x - q.x) }); }
    const clouds = Array.from({ length: c.clouds }, (_, i) => { const k = Math.floor((i + 0.6) / c.clouds * (N - 1)), p = rings[k], q = rings[k + 1], s = i % 2 ? 1 : -1, n = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2; return { x: (p.x + q.x) / 2 + Math.cos(n) * s * 62, y: (p.y + q.y) / 2 + Math.sin(n) * s * 62, r: 62 }; }); return { rings, clouds, length };
}
export function openCourses(g: Game, e: Entity) {
    const s = profile.sky, pick_ = (c: Course) => { const m = s.medals[c.id] || 0, b = s.times[c.id]; return { label: `${c.icon} ${c.name} ${MEDALS[m]}${b ? ` · best ${b.toFixed(1)} s` : ''}`, run: () => startRace(g, c, e) }; };
    g.ui.openChoice(e, 'THE WIND POST', `Somebody has tied ribbons to a post and written TIMES on a board underneath.\n${COURSES.map(c => `${c.icon} ${c.name}. ${c.desc}`).join('\n')}\nFly through every ring: each one fills your sails. Dead centre makes you faster.`, [...COURSES.map(pick_), { label: 'Just looking', run: () => 0 }]);
}
export function startRace(g: Game, c: Course, e: Entity) {
    const p = g.player, a0 = Math.atan2(e.y / TILE - MID, e.x / TILE - MID), { rings, clouds, length } = layCourse(c, e.R, a0), B = (Math.max(e.R, 11.5) + 2.3 + 0.35) * TILE, s = profile.sky; if (p.downed || g.fishing) return; g.carry = null; p.mounted = null;
    g.race = { course: c, rings, clouds, length, next: 0, t: 0, wait: 3, phase: 'count', par: par(length), best: s.times[c.id] || 0, path: [], ghost: s.ghosts[c.id] || [], vx: 0, vy: 0, boost: 0, slow: 0, home: { x: p.x, y: p.y } };
    p.x = MID * TILE + Math.cos(a0) * B; p.y = MID * TILE + Math.sin(a0) * B; p.launch = { x: g.race.home.x, y: g.race.home.y }; p.air = p.airMax = BREATH; p.z = 66; p.drift = null; p.crossed = true; g.cam = { x: p.x, y: p.y }; audio.play('ui'); g.ui.toast(c.name, 'big', `${rings.length} rings. 🥇 ${g.race.par[0].toFixed(1)} s`);
}
/** Flying in a race: no landing, and you lean into turns instead of turning on the spot. */
export function flyRace(g: Game, r: Race, p: Player, dt: number, dir: { x: number; y: number } | null) {
    p.z = 66; if (r.phase === 'count') { const n = Math.ceil(r.wait); r.wait -= dt; if (Math.ceil(r.wait) !== n) { audio.play(r.wait <= 0 ? 'star' : 'coin'); g.fx.text(p.x, p.y, r.wait <= 0 ? 'Go!' : String(Math.ceil(r.wait)), '#fff1b0', 34, 70); } if (r.wait <= 0) r.phase = 'fly'; p.moving = false; return; }
    r.t += dt; p.air -= dt; r.boost = Math.max(0, r.boost - dt); r.slow = Math.max(0, r.slow - dt); const top = V * (r.boost > 0 ? 1.28 : 1) * (r.slow > 0 ? 0.5 : 1), k = 1 - Math.exp(-dt * 7.5), l = dir ? Math.hypot(dir.x, dir.y) || 1 : 1; r.vx += ((dir ? dir.x / l * top : 0) - r.vx) * k; r.vy += ((dir ? dir.y / l * top : 0) - r.vy) * k;
    const nx = p.x + r.vx * dt, ny = p.y + r.vy * dt, lim = g.level.width * TILE - 20, hit = (x: number, y: number) => g.level.stops(x - 14, y - 14) || g.level.stops(x + 14, y + 14), ox = p.x, oy = p.y; if (!hit(nx, p.y)) p.x = clamp(nx, 20, lim); if (!hit(p.x, ny)) p.y = clamp(ny, 20, lim);
    p.moving = !!dir; p.walk += dt * 8; if (Math.abs(r.vx - r.vy) > 20) p.face = r.vx - r.vy > 0 ? 1 : -1; if (Math.random() < dt * 50) g.fx.spray(p.x, p.y, r.boost > 0 ? '#ffe27a' : '#e8f6ff', 1, 50); if (Math.floor(r.t * 10) * 2 >= r.path.length && r.path.length < 1600) r.path.push(Math.round(p.x), Math.round(p.y));
    for (const c of r.clouds) if (r.slow <= 0 && Math.hypot(c.x - p.x, c.y - p.y) < c.r * 0.8) { r.slow = 0.7; r.boost = 0; g.fx.burst('zap', c.x, c.y, '#cfd8ff', 0.25, { angle: Math.random() * 6, r: 70 }); g.fx.text(p.x, p.y, 'Bzzt', '#cfd8ff', 16, 80); audio.play('lightning', 0.5); g.fx.kick(5); }
    // Through the ring: did this step cross its plane, and close enough to the middle?
    const q = r.rings[r.next], c = Math.cos(q.a), s = Math.sin(q.a), was = (ox - q.x) * c + (oy - q.y) * s, is = (p.x - q.x) * c + (p.y - q.y) * s, side = Math.abs(-(p.x - q.x) * s + (p.y - q.y) * c);
    if (is >= -4 && was < 14 && side < 74 && Math.abs(is) < 60) {
        q.hit = g.time; r.next++; p.air = p.airMax = BREATH; if (!g.isSandbox) profile.stats.rings++; const mid = side < 21; if (mid) { r.boost = 0.75; g.fx.text(p.x, p.y, 'Dead centre!', '#ffe27a', 16, 80); } audio.play(mid ? 'star' : 'coin'); g.fx.burst('ring', q.x, q.y, mid ? '#ffe27a' : '#8ff0ff', 0.5, { r: 80 }); g.fx.spray(q.x, q.y, mid ? '#ffe27a' : '#8ff0ff', 16, 220);
        if (r.next >= r.rings.length) { finishRace(g, r); return; }
    }
    if (p.air <= 0) { endRace(g); audio.play('deny'); g.ui.toast('Out of breath', '', `${r.next} of ${r.rings.length} rings. The wind carries you home`); }
}
export function endRace(g: Game) { const r = g.race; if (!r) return; g.race = null; const p = g.player, s = g.level.freeSpot(r.home.x, r.home.y); p.x = s.x; p.y = s.y; p.air = p.z = 0; p.invuln = 1; g.cam = { ...s }; g.fx.spray(s.x, s.y, '#e8f6ff', 18, 200); g.input.consumeClick(); }
export const medalFor = (t: number, p: [number, number]) => t <= p[0] ? 3 : t <= p[1] ? 2 : 1;
function finishRace(g: Game, r: Race) {
    const s = profile.sky, id = r.course.id, m = medalFor(r.t, r.par), had = s.medals[id] || 0, best = !r.best || r.t < r.best, t = r.t; endRace(g); audio.play('victory'); g.ui.toast(`${MEDALS[m]} ${MEDAL_NAME[m]} · ${t.toFixed(1)} s`, 'big', best && r.best ? `${(r.best - t).toFixed(1)} s faster than you` : m < 3 ? `Gold is ${r.par[0].toFixed(1)} s` : 'The baker has gone very quiet'); if (g.isSandbox) return;
    if (best) { s.times[id] = Math.round(t * 100) / 100; s.ghosts[id] = r.path; } if (m > had) { s.medals[id] = m; g.gainEmbers((m - had) * 4); if (!had) mapPiece(g, 'It was nailed to the back of the board'); } saveProfile(); hear(g, 'race');
}
