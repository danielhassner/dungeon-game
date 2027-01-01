import { BIOME_DB, ENEMY_DB } from '../data/world';
import { enchantItem, gearAt, getRandomLoot, getRandomSpellbook, goldPile, ITEM_POOL } from '../data/items';
import { WEATHERS } from '../data/weather';
import type { Item } from '../data/types';
import { AIR, CRACKED, DOOR, FLOOR, Level, WALL } from './Level';
import { TILE } from './iso';

/**
 * Floors people draw themselves, and the codes they share them with. A code can come from anywhere, so nothing in it is
 * trusted: every number is checked against what the game knows, and all text is cleaned and only ever shown as text.
 */
export const KINDS = ['start', 'stairs', 'chest', 'treasure', 'barrel', 'bomb', 'spikes', 'shrine', 'fountain', 'well', 'merchant', 'key', 'monster', 'guardian', 'updraft', 'sign', 'potion', 'gold'] as const;
export type Kind = typeof KINDS[number];
export interface Thing { kind: Kind; x: number; y: number; /** A monster’s name, or a guardian’s number. */ who?: string; elite?: boolean; text?: string; }
export interface Floor { name: string; author: string; size: number; depth: number; weather: string; tiles: number[]; lands: string[]; hazards: number[]; things: Thing[]; }
export const LIMITS = { min: 20, max: 48, things: 300, name: 32, author: 20, text: 120, depth: 15, code: 24000 };
export const LANDS = Object.keys(BIOME_DB).filter(b => b !== 'haven' && b !== 'first');
/** New monsters go at the end of ENEMY_DB, or old codes would change. */
export const BEASTS = Object.keys(ENEMY_DB);
/** Only the guardians of the dungeon proper. Duels and endings stay where they belong. */
export const GUARDIANS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SKIES = Object.keys(WEATHERS), TILES = [WALL, FLOOR, DOOR, CRACKED, AIR];
/** Keeps letters, numbers and ordinary punctuation. No control or direction characters, and nothing that looks like a tag. */
export const clean = (s: unknown, max: number, fallback = '') => String(s ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max) || fallback;

export function blankFloor(size = 30): Floor {
    const n = size * size, f: Floor = { name: 'My floor', author: 'A dreamer', size, depth: 3, weather: 'clear', tiles: Array(n).fill(WALL), lands: Array(n).fill('crypt'), hazards: Array(n).fill(0), things: [] }, a = Math.floor(size / 2) - 4;
    for (let y = a; y < a + 8; y++) for (let x = a; x < a + 8; x++) f.tiles[y * size + x] = FLOOR; f.things.push({ kind: 'start', x: a + 1, y: a + 1 }, { kind: 'stairs', x: a + 6, y: a + 6 }); return f;
}
/** Turns a floor the dungeon made by itself into one you can change. */
export function fromLevel(l: Level, name: string): Floor | null {
    if (l.width > LIMITS.max) return null; const n = l.width, f = { ...blankFloor(n), name, depth: Math.min(LIMITS.depth, l.depth), weather: l.weather }, used = new Set<number>(); f.things = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, t = l.tiles[y][x]; f.tiles[i] = TILES.includes(t) ? t : FLOOR; f.lands[i] = LANDS.includes(l.biomeMap[y][x]) ? l.biomeMap[y][x] : 'crypt'; f.hazards[i] = f.tiles[i] === FLOOR ? l.hazard[i] : 0; }
    const put = (kind: Kind, px: number, py: number, o: Partial<Thing> = {}) => { const x = Math.floor(px / TILE), y = Math.floor(py / TILE), i = y * n + x; if (used.has(i) || f.tiles[i] !== FLOOR || f.things.length >= LIMITS.things) return; used.add(i); f.things.push({ kind, x, y, ...o }); };
    put('start', l.spawnX, l.spawnY); for (const e of l.entities) { const k = ({ 'stairs-down': 'stairs', chest: e.isSpecial ? 'treasure' : 'chest', barrel: e.explosive ? 'bomb' : 'barrel', spikes: 'spikes', shrine: 'shrine', fountain: 'fountain', well: 'well', npc: 'merchant', updraft: 'updraft' } as Record<string, Kind>)[e.type]; if (k) put(k, e.x, e.y); else if (e.type === 'enemy') { if (e.boss !== undefined) put('guardian', e.x, e.y, { who: String(e.boss) }); else { put('monster', e.x, e.y, { who: e.enemyType, elite: !!e.elite || undefined }); if (e.carriesKey) put('key', e.x + TILE, e.y); } } } return f;
}

// ── Codes ──────────────────────────────────────────────────────────────────
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
const check = (b: ArrayLike<number>, n: number) => { let h = 0x811c9dc5; for (let i = 0; i < n; i++) { h ^= b[i]; h = Math.imul(h, 0x01000193); } return (h ^ h >>> 16) & 0xffff; };
export function encode(f: Floor): string {
    const o: number[] = [1], num = (n: number) => { while (n > 127) { o.push(n & 127 | 128); n >>>= 7; } o.push(n); }, str = (s: string) => { const b = enc.encode(s); num(b.length); o.push(...b); };
    // Long stretches of the same thing become one number.
    const runs = (v: number[]) => { for (let i = 0; i < v.length;) { let j = i; while (j < v.length && v[j] === v[i]) j++; num(j - i); o.push(v[i]); i = j; } };
    o.push(f.size, f.depth, Math.max(0, SKIES.indexOf(f.weather))); str(clean(f.name, LIMITS.name, 'A floor')); str(clean(f.author, LIMITS.author, 'A dreamer'));
    runs(f.tiles.map(t => TILES.indexOf(t))); runs(f.hazards); runs(f.lands.map(b => LANDS.indexOf(b))); num(f.things.length);
    for (const t of f.things) { o.push(KINDS.indexOf(t.kind), t.x, t.y); if (t.kind === 'monster') o.push(BEASTS.indexOf(t.who!), t.elite ? 1 : 0); else if (t.kind === 'guardian') o.push(Number(t.who)); else if (t.kind === 'sign') str(clean(t.text, LIMITS.text)); }
    const c = check(o, o.length); o.push(c >> 8, c & 255); let s = ''; for (const b of o) s += String.fromCharCode(b); return 'LR1' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Gives back a floor, or null if anything at all about the code is wrong. */
export function decode(code: unknown): Floor | null {
    try {
        const raw = String(code).trim().replace(/^.*#floor=/, ''); if (raw.length > LIMITS.code || !/^LR1[\w-]+$/.test(raw)) return null;
        const b = Uint8Array.from(atob(raw.slice(3).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), end = b.length - 2; let p = 0; if (end < 12 || check(b, end) !== (b[end] << 8 | b[end + 1])) return null;
        const bad = (): never => { throw new Error('bad floor'); }, byte = (below = 256) => { if (p >= end) bad(); const v = b[p++]; return v < below ? v : bad(); }, num = (max: number) => { let v = 0, s = 0, c; do { c = byte(); v += (c & 127) * 2 ** s; s += 7; if (s > 28) bad(); } while (c & 128); return v <= max ? v : bad(); };
        const str = (max: number, or = '') => { const n = num(max * 4); if (p + n > end) bad(); const s = dec.decode(b.slice(p, p + n)); p += n; return clean(s, max, or); };
        if (byte() !== 1) bad(); const size = byte(LIMITS.max + 1), depth = byte(LIMITS.depth + 1), weather = SKIES[byte(SKIES.length)]; if (size < LIMITS.min || depth < 1) bad(); const name = str(LIMITS.name, 'A floor'), author = str(LIMITS.author, 'A dreamer'), total = size * size;
        const runs = (below: number) => { const v: number[] = []; while (v.length < total) { const n = num(total - v.length), x = byte(below); if (!n) bad(); for (let i = 0; i < n; i++) v.push(x); } return v; };
        const tiles = runs(TILES.length).map(t => TILES[t]), hazards = runs(5), lands = runs(LANDS.length).map(i => LANDS[i]), things: Thing[] = [], n = num(LIMITS.things);
        for (let i = 0; i < n; i++) { const kind = KINDS[byte(KINDS.length)], x = byte(size), y = byte(size), t: Thing = { kind, x, y }; if (kind === 'monster') { t.who = BEASTS[byte(BEASTS.length)]; if (byte(2)) t.elite = true; } else if (kind === 'guardian') { t.who = String(GUARDIANS[byte(GUARDIANS.length)]); } else if (kind === 'sign') t.text = str(LIMITS.text); things.push(t); }
        if (p !== end) bad(); const f = { name, author, size, depth, weather, tiles, lands, hazards, things }; return tidy(f);
    } catch { return null; }
}
/** Solid rock around the edge, one thing to a tile, one start, and nothing standing inside a wall. */
export function tidy(f: Floor): Floor {
    const { size: n } = f, seen = new Set<number>(); for (let i = 0; i < n; i++) for (const k of [i, i * n, i * n + n - 1, (n - 1) * n + i]) if (f.tiles[k] !== AIR) f.tiles[k] = WALL; let start = false, boss = false;
    f.hazards = f.hazards.map((h, i) => f.tiles[i] === FLOOR ? h : 0);
    f.things = f.things.filter(t => { const i = t.y * n + t.x; if (f.tiles[i] !== FLOOR || seen.has(i) || t.kind === 'start' && start || t.kind === 'guardian' && boss) return false; start ||= t.kind === 'start'; boss ||= t.kind === 'guardian'; seen.add(i); return true; }).slice(0, LIMITS.things); return f;
}
/** What still has to be fixed before anybody can play it. Empty means it is ready. */
export function problems(f: Floor): string[] {
    const out: string[] = [], start = f.things.find(t => t.kind === 'start'), exits = f.things.filter(t => t.kind === 'stairs'), boss = f.things.find(t => t.kind === 'guardian'), n = f.size; if (!start) out.push('Nobody can come in yet. Place the start.'); if (!exits.length && !boss) out.push('There is no way to finish. Place stairs down, or a guardian.'); if (out.length) return out;
    // Keys open doors and cracked walls can be pushed, so those count as open. Sky counts too if there is somewhere to take off.
    const seen = new Uint8Array(n * n), q = [start!.y * n + start!.x]; seen[q[0]] = 1; for (let h = 0; h < q.length; h++) { const i = q[h], x = i % n, y = Math.floor(i / n); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, j = Y * n + X; if (X < 0 || Y < 0 || X >= n || Y >= n || seen[j] || f.tiles[j] === WALL) continue; seen[j] = 1; q.push(j); } }
    const goal = exits.length ? exits : [boss!]; if (!goal.some(t => seen[t.y * n + t.x])) out.push(exits.length ? 'The stairs cannot be reached from the start.' : 'The guardian cannot be reached from the start.'); if (exits.length && boss && !seen[boss.y * n + boss.x]) out.push('The guardian seals the stairs, and nobody can get to it.');
    const doors = f.tiles.filter(t => t === DOOR).length, keys = f.things.filter(t => t.kind === 'key').length; if (doors && !keys) { const shut = f.tiles.map(t => t === DOOR ? WALL : t), g = { ...f, tiles: shut }; if (problems(g).length) out.push('A locked door is in the way, and there is no key.'); } return out;
}

// ── Making it real ─────────────────────────────────────────────────────────
export function toLevel(f: Floor): Level {
    const l = new Level(f.depth, {}, true, f.size), n = f.size, at = (t: { x: number; y: number }) => ({ x: (t.x + 0.5) * TILE, y: (t.y + 0.5) * TILE }); l.weather = f.weather;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; l.tiles[y][x] = f.tiles[i]; l.biomeMap[y][x] = f.lands[i]; l.hazard[i] = f.hazards[i]; if (f.tiles[i] === CRACKED) l.cracks.push({ x, y }); }
    const s = f.things.find(t => t.kind === 'start')!, p = at(s); l.spawnX = p.x; l.spawnY = p.y; l.rooms = [{ x: s.x - 1, y: s.y - 1, w: 3, h: 3, cx: s.x, cy: s.y }];
    for (const t of f.things) {
        const q = at(t), add = (o: object) => l.entities.push({ ...q, dead: false, ...o } as any); switch (t.kind) {
            case 'stairs': add({ type: 'stairs-down' }); break;
            case 'chest': add({ type: 'chest', inventory: [goldPile(Math.round(20 + f.depth * 14)), ...getRandomLoot(f.depth, 260 + f.depth * 90, 2)] }); break;
            case 'treasure': add({ type: 'chest', isSpecial: true, inventory: [goldPile(80 + f.depth * 40), ...getRandomLoot(f.depth + 1, 650 + f.depth * 110, 3, false, 1), getRandomSpellbook()] }); break;
            case 'barrel': case 'bomb': add({ type: 'barrel', hp: 1, maxHp: 1, explosive: t.kind === 'bomb' }); break;
            case 'spikes': add({ type: 'spikes', phase: (t.x + t.y) % 3 }); break;
            case 'shrine': case 'fountain': case 'updraft': add({ type: t.kind }); break; case 'well': add({ type: 'well', uses: 3 }); break;
            case 'merchant': l.spawnMerchant(t.x, t.y); break;
            case 'key': add({ type: 'item_drop', item: { ...ITEM_POOL.vault_key }, age: 0 }); break; case 'potion': add({ type: 'item_drop', item: { ...ITEM_POOL.health_potion }, age: 0 }); break; case 'gold': add({ type: 'item_drop', item: goldPile(25 + f.depth * 15), age: 0 }); break;
            case 'monster': l.entities.push(l.makeEnemy(q.x, q.y, t.who!, t.elite ? ['frenzied', 'armored', 'vampiric'][(t.x + t.y) % 3] : undefined)); break;
            case 'guardian': { l.spawnSecretBoss(Number(t.who), 1); Object.assign(l.entities[l.entities.length - 1], q); break; }
            case 'sign': add({ type: 'sign', text: t.text }); break;
        }
    } l.placeTorches(); return l;
}
/** Something decent to wear for a floor this deep. */
export function gearFor(slot: string, depth: number): Item | null { const all = gearAt(Math.max(1, depth), 260 + depth * 150).filter(i => i.type === slot).sort((a, b) => b.price - a.price).slice(0, 4); return all.length ? enchantItem(all[Math.floor(Math.random() * all.length)], depth) : null; }

// ── Kept in this browser ───────────────────────────────────────────────────
const KEY = 'dungeon_game_floors';
export interface Shelf { draft: string | null; mine: { id: string; name: string; code: string; best?: number }[]; }
export function loadShelf(): Shelf { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { draft: typeof s.draft === 'string' ? s.draft : null, mine: (Array.isArray(s.mine) ? s.mine : []).filter((m: any) => m && typeof m.code === 'string' && typeof m.id === 'string').slice(0, 40) }; } catch { return { draft: null, mine: [] }; } }
export function saveShelf(s: Shelf) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
