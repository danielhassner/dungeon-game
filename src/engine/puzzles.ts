import { RIDDLES, RUNES, SECRET_NOTES } from '../data/puzzles';
import { getRandomLoot, getRandomSpellbook } from '../data/items';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { TILE } from './iso';
import type { Level } from './Level';
import { rnd, shuffle } from './rng';

/** Hidden rooms, singing runes, mirrors that bend light, and a stone face with too much time. */
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** A mirror leans one of two ways: 0 is "/", 1 is "\". */
export const bounce = (lean: number, [dx, dy]: readonly [number, number]): [number, number] => lean ? [dy, dx] : [-dy, -dx];
const tile = (v: number) => Math.floor(v / TILE);

export interface Beam { points: { x: number; y: number }[]; hit: boolean; }
/** Follows the light from its lens, off every mirror, until something stops it. */
export function trace(level: Level, lens: Entity): Beam {
    let x = tile(lens.x), y = tile(lens.y), d: [number, number] = [DIRS[lens.dir][0], DIRS[lens.dir][1]]; const points = [{ x: lens.x, y: lens.y }], at = (tx: number, ty: number) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
    for (let i = 0; i < 90; i++) {
        x += d[0]; y += d[1];
        if (level.solid(x, y)) { points.push({ x: (x + 0.5 - d[0] * 0.5) * TILE, y: (y + 0.5 - d[1] * 0.5) * TILE }); return { points, hit: false }; }
        const e = level.entities.find(o => !o.dead && (o.type === 'mirror' || o.type === 'crystal') && o.puzzle === lens.puzzle && tile(o.x) === x && tile(o.y) === y); if (!e) continue;
        points.push(at(x, y)); if (e.type === 'crystal') return { points, hit: true };
        d = bounce(e.lean, d);
    }
    return { points, hit: false };
}

type Spot = () => { x: number; y: number; tx: number; ty: number } | null;
type Room = { x: number; y: number; w: number; h: number };
/** Sets up one puzzle in a room. Returns false when the room has no space for it. */
export function placePuzzle(level: Level, kind: string, id: number, r: Room, spot: Spot, taken: Set<number>): boolean {
    const put = (e: Partial<Entity>) => level.entities.push({ x: 0, y: 0, type: 'rune', dead: false, puzzle: id, ...e });
    if (kind === 'face') { const s = spot(); if (!s) return false; put({ type: 'face', x: s.x, y: s.y, q: Math.floor(rnd() * RIDDLES.length), tries: 2 }); return true; }
    if (kind === 'runes') {
        const at = Array.from({ length: 5 }, spot); if (at.some(s => !s)) return false;
        const picks = shuffle(RUNES.map((_, i) => i)).slice(0, 4), clue = picks.map(i => RUNES[i].clues[Math.floor(rnd() * 2)]);
        put({ type: 'mural', x: at[4]!.x, y: at[4]!.y, text: `“First, ${clue[0]}. Then ${clue[1]}. After that, ${clue[2]}. Last of all, ${clue[3]}.”` });
        picks.forEach((rune, order) => put({ x: at[order]!.x, y: at[order]!.y, rune, order, lit: false })); return true;
    }
    // Mirrors: walk a crooked line first, then hang the mirrors on its corners. That way there is always an answer.
    const free = (x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && level.tiles[y]?.[x] === 0 && !taken.has(y * level.width + x);
    for (let t = 0; t < 260; t++) {
        let x = r.x + Math.floor(rnd() * r.w), y = r.y + Math.floor(rnd() * r.h), dir = Math.floor(rnd() * 4); if (!free(x, y)) continue;
        const used = new Set([y * 1000 + x]), start = { x, y, dir }, mirrors: { x: number; y: number; lean: number }[] = [], turns = 3; let ok = true;
        for (let k = 0; k <= turns && ok; k++) {
            const len = 2 + Math.floor(rnd() * 4);
            for (let i = 0; i < len && ok; i++) { x += DIRS[dir][0]; y += DIRS[dir][1]; ok = free(x, y) && !used.has(y * 1000 + x); used.add(y * 1000 + x); }
            if (!ok || k === turns) break;
            const next = (dir + (rnd() < 0.5 ? 1 : 3)) % 4, lean = [0, 1].find(l => { const b = bounce(l, DIRS[dir]); return b[0] === DIRS[next][0] && b[1] === DIRS[next][1]; })!;
            mirrors.push({ x, y, lean }); dir = next;
        }
        if (!ok) continue;
        const c = (v: number) => (v + 0.5) * TILE, from = level.entities.length;
        put({ type: 'lens', x: c(start.x), y: c(start.y), dir: start.dir }); put({ type: 'crystal', x: c(x), y: c(y) });
        // Knock at least one of them out of true.
        const off = Math.floor(rnd() * turns); mirrors.forEach((m, i) => put({ type: 'mirror', x: c(m.x), y: c(m.y), lean: i === off || rnd() < 0.5 ? 1 - m.lean : m.lean, answer: m.lean }));
        if (trace(level, level.entities[from]).hit) { level.entities.length = from; continue; }
        for (let i = from; i < level.entities.length; i++) { const e = level.entities[i]; taken.add(tile(e.y) * level.width + tile(e.x)); }
        return true;
    }
    return false;
}

// ── Playing them ───────────────────────────────────────────────────────────
const group = (g: Game, e: Entity, type: Entity['type']) => g.level.entities.filter(o => !o.dead && o.type === type && o.puzzle === e.puzzle);
function solved(g: Game, e: Entity, words: string) {
    g.level.entities.forEach(o => { if (o.puzzle === e.puzzle && o.puzzle !== undefined) { o.used = true; o.done = true; if (o.type === 'rune') o.lit = true; } });
    const s = g.level.freeSpot(e.x + 46, e.y + 46), d = g.currentDepth, loot = getRandomLoot(d + 1, 700 + d * 120, 2, false, 1); if (Math.random() < 0.5) loot.push(getRandomSpellbook());
    g.fx.after(0.7, () => { g.level.entities.push({ x: s.x, y: s.y, type: 'chest', isSpecial: true, inventory: loot, dead: false }); g.fx.burst('pillar', s.x, s.y, '#bfe8ff', 1); g.fx.spray(s.x, s.y, '#dff3ff', 40, 320); });
    audio.play('boon'); g.fx.burst('level', e.x, e.y, '#bfe8ff', 1.2); g.gainEmbers(3); g.count('puzzles'); g.ui.toast('Something unlocks', 'big', words); g.log(words);
    if (Math.random() < 0.35) g.pendingBoons++;
}
export function touchRune(g: Game, e: Entity) {
    if (e.lit) return; const all = group(g, e, 'rune'), next = all.filter(r => r.lit).length, r = RUNES[e.rune];
    g.fx.burst('ring', e.x, e.y, r.color, 0.5, { r: 80 }); g.fx.spray(e.x, e.y, r.color, 14);
    if (e.order === next) { e.lit = true; audio.play('star'); if (next + 1 === all.length) solved(g, e, 'The runes sing one chord, and the floor answers.'); else g.fx.text(e.x, e.y, `${next + 1} of ${all.length}`, r.color, 17, 90); return; }
    all.forEach(o => o.lit = false); audio.play('lightning'); g.fx.kick(8); g.log('A wrong note. The runes go dark.'); g.fx.text(e.x, e.y, 'A wrong note', '#ff9a9a', 17, 90);
    g.damageFriend(g.player, null, g.player.maxHp * 0.08, { color: '#b9a4ff' });
}
export const readMural = (g: Game, e: Entity) => g.ui.openChoice(e, 'AN OLD MURAL', e.text, [{ label: 'Remember it', run: () => 0 }]);
export function turnMirror(g: Game, e: Entity) {
    e.lean = 1 - e.lean; e.spin = g.time; audio.play('door', 0.5); g.fx.spray(e.x, e.y, '#dff3ff', 8, 110);
    const lens = group(g, e, 'lens')[0]; if (lens && trace(g.level, lens).hit) { const c = group(g, e, 'crystal')[0]; if (c) solved(g, c, 'The crystal drinks the light, and something behind the walls lets go.'); }
}
export function askRiddle(g: Game, e: Entity) {
    const r = RIDDLES[e.q % RIDDLES.length], options = [...r.a].sort(() => Math.random() - 0.5);
    g.ui.openChoice(e, 'THE STONE FACE', `Its eyes grind open. “Finally. Company. ${r.q}”`, [...options.map(a => ({ label: a, run: () => {
        if (a === r.a[0]) { solved(g, e, '“Correct. I have been saving this. Do not tell the other walls.”'); return; }
        e.tries--; audio.play('roar', 0.6); g.fx.kick(8); g.damageFriend(g.player, null, g.player.maxHp * 0.15, { color: '#ffb36a' });
        if (e.tries > 0) { e.q++; g.ui.toast('“Wrong. Delightfully wrong.”', '', 'It is already thinking of another one'); } else { e.used = true; g.ui.toast('“I am going back to sleep.”', '', 'The stone face will not wake again'); }
    } })), { label: 'Walk away', run: () => 0 }]);
}

// ── Cracked walls ──────────────────────────────────────────────────────────
/** Anything heavy that lands near a cracked wall brings it down. */
export function strikeWalls(g: Game, x: number, y: number, r: number) {
    const { level } = g; if (!level.cracks.length) return;
    for (const c of [...level.cracks]) if (Math.hypot((c.x + 0.5) * TILE - x, (c.y + 0.5) * TILE - y) < r + 34) openCrack(g, c.x, c.y);
}
export function openCrack(g: Game, tx: number, ty: number) {
    const { level } = g, x = (tx + 0.5) * TILE, y = (ty + 0.5) * TILE; if (level.tiles[ty]?.[tx] !== 4) return;
    level.tiles[ty][tx] = 0; level.cracks = level.cracks.filter(c => c.x !== tx || c.y !== ty); level.invalidate(); g.count('secrets');
    g.fx.spray(x, y, '#b0a596', 40, 300, { glow: false }); g.fx.burst('explosion', x, y, '#ffe9b0', 0.5, { r: 120 }); g.fx.kick(12); audio.play('break'); audio.play('wish', 0.7);
    g.ui.toast('A hidden room', 'big', SECRET_NOTES[Math.floor(Math.random() * SECRET_NOTES.length)]); g.log('The wall gives way. There is a room behind it.');
}
