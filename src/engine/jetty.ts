import type { Entity } from './entity';
import { TILE } from './iso';

/** A jetty wherever an island in the sky has room for one. No dice: the same floor always has it in the same place. */
export function placeJetty(l: { tiles: number[][]; width: number; entities: Entity[] }, land: [number, number][], cx: number, cy: number, away: { x: number; y: number }) {
    let best: [number, number, number] | null = null, score = -1e9; for (const [x, y] of land) for (let i = 0; i < 4; i++) { const dx = [1, 0, -1, 0][i], dy = [0, 1, 0, -1][i]; if (l.tiles[y + dy]?.[x + dx] !== 5 || l.tiles[y + dy * 2]?.[x + dx * 2] !== 5) continue; if (l.entities.some(e => Math.hypot(e.x - (x + 0.5) * TILE, e.y - (y + 0.5) * TILE) < 60)) continue; const s = Math.hypot((x + 0.5) * TILE - away.x, (y + 0.5) * TILE - away.y) / TILE - Math.abs((x + 0.5 - cx) * dy - (y + 0.5 - cy) * dx) * 2 + (dx + dy > 0 ? 1.5 : 0); if (s > score) { score = s; best = [x, y, i]; } }
    if (!best) return; const [x, y, i] = best; l.entities.push({ x: (x + 0.5 + [0.15, 0, -0.15, 0][i]) * TILE, y: (y + 0.5 + [0, 0.15, 0, -0.15][i]) * TILE, type: 'jetty', a: i * Math.PI / 2, sky: true, dead: false });
}
