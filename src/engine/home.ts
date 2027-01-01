import { DOORMAT, FURNITURE, furnitureById, JOINS, PAGES, ROOMS, SKINS, VISIT_LINES, type Furniture, type RoomDef } from '../data/home';
import { BOSSES } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { AIR, BLOCKED, FLOOR, Level, WALL } from './Level';
import { openEasel } from './painting';
import { bringOut, pets } from './pets';
import { profile, saveProfile, type House, type Placed } from './profile';

/** Your house: built from a list, like the town around it. */
const SIZE = 30, mid = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
export const house = (g: Game): House => g.isSandbox ? g.lentHouse ||= { rooms: ROOMS.map(r => r.id), own: Object.fromEntries(FURNITURE.map(f => [f.id, 9])), put: starter(), skin: {} } : profile.home;
/** Somebody left a few things so that it would not echo. */
export const starter = (): Placed[] => [{ id: 'rug', r: 'hall', x: 3, y: 2 }, { id: 'chair', r: 'hall', x: 1, y: 1 }, { id: 'candles', r: 'hall', x: 6, y: 0 }, { id: 'trunk', r: 'hall', x: 0, y: 4 }];
export function firstVisit(h: House) { if (h.put.length || Object.keys(h.own).length) return false; h.put = starter(); for (const p of h.put) h.own[p.id] = 1; return true; }
/** How many of a piece you have. Trophies, ribbons and the morning look after themselves. */
export function owned(g: Game, h: House, id: string) {
    if (id.startsWith('trophy:')) return g.isSandbox || (profile.bestiary[id.slice(7)] || 0) > 0 ? 1 : 0;
    return (h.own[id] || 0) + (g.isSandbox ? 0 : id === 'ribbons' && Object.keys(profile.sky.medals).length || id === 'morning' && profile.endings.includes('dawn') ? 1 : 0);
}
export const trophies = (g: Game) => BOSSES.filter(b => !b.look.startsWith('rival:') && b.look !== 'lost' && (g.isSandbox || profile.bestiary[b.name])).map(b => `trophy:${b.name}`);
export const spare = (g: Game, h: House, id: string) => owned(g, h, id) - h.put.filter(p => p.id === id).length;
export const room = (id: string) => ROOMS.find(r => r.id === id)!;
export const span = (f: Furniture, flip?: boolean): [number, number] => flip ? [f.h, f.w] : [f.w, f.h];
/** How homely it is: different things standing around, not how many. */
export const cosy = (h: House) => new Set(h.put.map(p => p.id.split(':')[0] + (p.id.startsWith('trophy') ? p.id : ''))).size;
const taken = (h: House, r: RoomDef, flat: boolean, not?: Placed) => { const t = new Set<number>(); for (const p of h.put) { const f = furnitureById(p.id); if (p === not || p.r !== r.id || !f || !!f.flat !== flat) continue; const [w, d] = span(f, p.f); for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) t.add((r.y + p.y + y) * SIZE + r.x + p.x + x); } return t; };
/** Would it fit there, without standing on something, in a doorway, or between you and the way out? */
export function fits(h: House, id: string, r: RoomDef, x: number, y: number, flip: boolean, not?: Placed) {
    const f = furnitureById(id), [w, d] = span(f, flip); if (x < 0 || y < 0 || x + w > r.w || y + d > r.h) return false; const t = taken(h, r, !!f.flat, not), mine: number[] = []; for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) { const i = (r.y + y + b) * SIZE + r.x + x + a; if (t.has(i)) return false; mine.push(i); } if (f.flat) return true;
    const doors = [[DOORMAT.x, DOORMAT.y], ...JOINS.filter(j => h.rooms.includes(j.room)).map(j => [j.x, j.y])]; for (const i of mine) for (const [dx, dy] of doors) if (Math.abs(i % SIZE - dx) + Math.abs(Math.floor(i / SIZE) - dy) <= 1) return false;
    // Everything you could walk to before, doors included, has to stay within reach.
    const l = lay(h, not); for (const i of mine) l.tiles[Math.floor(i / SIZE)][i % SIZE] = BLOCKED; const reach = l.flood(DOORMAT.x, DOORMAT.y); return doors.every(([dx, dy]) => reach[dy * SIZE + dx] >= 0);
}
/** The bare rooms with furniture-shaped gaps in them. */
function lay(h: House, not?: Placed) {
    const l = new Level(1, {}, true, SIZE); for (const row of l.tiles) row.fill(AIR);
    for (const r of ROOMS) {
        if (!h.rooms.includes(r.id)) continue; const [floor, wall] = h.skin[r.id] || r.skin; for (let y = r.y - 1; y < r.y + r.h; y++) for (let x = r.x - 1; x < r.x + r.w; x++) { const edge = y < r.y || x < r.x; if (edge && l.tiles[y][x] !== AIR || edge && r.id === 'show' && x < r.x) continue; l.tiles[y][x] = edge ? WALL : FLOOR; l.biomeMap[y][x] = edge ? wall : floor; }
    }
    for (const j of JOINS) if (h.rooms.includes(j.room)) { l.tiles[j.y][j.x] = FLOOR; l.biomeMap[j.y][j.x] = (h.skin[j.room] || room(j.room).skin)[0]; }
    for (const p of h.put) { const f = furnitureById(p.id), r = room(p.r); if (p === not || !f || f.flat || !h.rooms.includes(p.r)) continue; const [w, d] = span(f, p.f); for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) if (l.tiles[r.y + p.y + y]?.[r.x + p.x + x] === FLOOR) l.tiles[r.y + p.y + y][r.x + p.x + x] = BLOCKED; } return l;
}
export function buildHome(h: House, depth: number): Level {
    const l = lay(h); l.depth = depth; l.town = l.indoors = true; l.weather = 'clear'; const s = mid(DOORMAT.x, DOORMAT.y - 1); l.spawnX = s.x; l.spawnY = s.y; l.rooms = ROOMS.filter(r => h.rooms.includes(r.id)).map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.x + r.w / 2, cy: r.y + r.h / 2 }));
    l.entities.push({ ...mid(DOORMAT.x, DOORMAT.y), type: 'way-out', dead: false }); for (const p of h.put) if (h.rooms.includes(p.r)) l.entities.push(standing(p));
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (l.tiles[y][x] !== AIR) { l.fog[y][x] = 2; l.vis[y * SIZE + x] = 1; } return l;
}
const standing = (p: Placed): Entity => { const f = furnitureById(p.id), r = room(p.r), [w, d] = span(f, p.f); return { x: (r.x + p.x + w / 2) * TILE, y: (r.y + p.y + d / 2) * TILE, type: 'furniture', id: p.id, name: f.name, flip: p.f, flat: f.flat, put: p, dead: false }; };
/** After something moved: the same people in the same places, and a new room around them. */
export function rebuild(g: Game) { const old = g.level, l = buildHome(house(g), g.currentDepth); l.entities.push(...old.entities.filter(e => e.type === 'folk' || e.type === 'thing')); g.level = l; for (const o of [...g.roster, ...l.entities.filter(e => e.type === 'folk' || e.type === 'thing')]) if (l.blocked(o.x, o.y, 14)) { const s = l.freeSpot(o.x, o.y); o.x = s.x; o.y = s.y; } l.invalidate(); }

export function enterHome(g: Game) {
    const h = house(g), first = !g.isSandbox && firstVisit(h); if (first) saveProfile(); g.carry = null; const l = buildHome(h, g.currentDepth), p = g.player; g.homeDoor = { x: p.x, y: p.y }; g.roster.forEach(c => { c.mounted = null; }); g.moveTo(l, l.spawnX, l.spawnY); audio.play('door');
    // Somebody usually drops by.
    const folk = g.isSandbox ? g.lentFolk || [] : profile.folk; if (folk.length && cosy(h) > 2) for (let i = 0; i < Math.min(2, folk.length); i++) { const who = Math.floor(Math.random() * folk.length), f = folk[who]; if (i && l.entities.some(e => e.type === 'folk' && e.who === who)) continue; const s = l.freeSpot(mid(12 + i * 3, 12).x, mid(12, 13).y); l.entities.push({ ...s, type: 'folk', name: f.name, role: f.role, trade: f.trade, color: f.color, child: f.trade === 'first one lost' || undefined, who, seed: who, wait: 1 + i, guest: true, dead: false }); }
    bringOut(g, l); g.ui.toast('Your house', 'big', first ? 'It is small, and it is yours. Somebody has left you a rug' : cosy(h) > 20 ? 'People talk about it in other towns' : cosy(h) > 9 ? 'Warm, and full of things with stories' : 'There is room for more'); if (g.homeSong) g.updateMood(); g.ui.homeButton();
}
export function leaveHome(g: Game) { if (!g.level.indoors || !g.townLevel) return; g.ui.closeHome(); const d = g.homeDoor || { x: g.townLevel.spawnX, y: g.townLevel.spawnY }; g.moveTo(g.townLevel, d.x, d.y); audio.play('door', 0.7); g.ui.homeButton(); g.save(); }

// ── Furniture that does something ──────────────────────────────────────────
export const USES: Record<NonNullable<Furniture['use']>, string> = { sleep: 'Lie down', music: 'Choose a song', mirror: 'Look in the mirror', read: 'Take down a book', tank: 'Look at the fish', clock: 'Ask her the time', globe: 'Spin the globe', sit: 'Sit for a moment', pet: 'See who is in it', piano: 'Play something', stove: 'See what is cooking', scope: 'Look through it', nest: 'Look in the nest', paint: 'Look into the painting', look: 'Look closer' };
export function useFurniture(g: Game, e: Entity) {
    const f = furnitureById(e.id), h = house(g), p = g.player, say = (t: string, s = '') => { g.ui.toast(t, '', s); audio.play('ui'); };
    switch (f.use) {
        case 'sleep': {
            if ((g.townUsed.bed ?? -1) >= g.run.bosses) { say('You are not tired yet', 'After the next guardian falls'); return; } g.townUsed.bed = g.run.bosses; const n = cosy(h), xp = Math.round((14 + n * 5) * (1 + g.currentDepth * 0.5)); g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp); c.ward = true; c.gainXp(xp, g); }); g.fx.burst('heal_burst', e.x, e.y, '#c9b8ff', 1.2); g.fx.spray(e.x, e.y, '#dfd0ff', 30, 180); audio.play('wish');
            g.ui.toast(pick(['You dream of stairs that go up', 'You dream that the dungeon says sorry', 'You dream of everybody at one long table', 'You dream you are a very good boat', 'You dream of the sea, which you have never seen']), 'big', `Healed, warded, and ${xp} experience wiser`); g.save(); break;
        }
        case 'music': g.ui.openGramophone(e); break;
        case 'mirror': g.ui.openMirror(e); break;
        case 'read': g.ui.openChoice(e, 'A BOOK, OPENED ANYWHERE', pick(PAGES), [{ label: 'Another one', run: () => useFurniture(g, e) }, { label: 'Put it back', run: () => 0 }]); break;
        case 'tank': { const n = Object.keys(profile.sky.fish).length; say(n ? `${n} ${n === 1 ? 'kind' : 'kinds'} of fish` : 'The tank is empty', n ? 'They all turn to look at you' : 'Catch something on the jetty'); break; }
        case 'clock': { const d = new Date(); say(`“It is ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}, dear”`, d.getHours() > 22 || d.getHours() < 5 ? '“And you should be in bed.”' : d.getHours() < 12 ? '“Did you have breakfast?”' : '“Plenty of day left.”'); g.fx.text(e.x, e.y, 'Bong', '#ffe9a0', 17, 110); audio.play('holy', 0.4); break; }
        case 'globe': say(`The deepest hole goes down to floor ${Math.max(g.deepest, profile.stats.deepest)}`, `${profile.stats.runs} ${profile.stats.runs === 1 ? 'journey' : 'journeys'} drawn on it in pencil`); break;
        case 'sit': p.heal(p.maxHp * 0.1, g); g.fx.text(p.x, p.y, pick(['Ahh', 'That is better', 'Five more minutes']), '#ffe9c0', 15, 90); audio.play('heal', 0.5); break;
        case 'pet': say(g.pet ? 'It turns round three times and lies down' : 'There is a warm patch, but nobody in it', g.pet ? 'You are not allowed to move now' : 'Familiars can be found in the Sanctum'); break;
        case 'piano': { [0, 4, 7, 12, 9, 7].forEach((_, i) => g.fx.after(i * 0.17, () => { audio.play('coin', 0.5); g.fx.text(e.x + (Math.random() - 0.5) * 60, e.y, pick(['♪', '♫', '♩']), pick(['#ffe27a', '#ffb3e2', '#8fe4ff']), 20, 80); })); g.fx.after(1.1, () => g.level.entities.filter(o => o.type === 'folk').forEach(o => { o.say = pick(['“Again! Again!”', '“I know that one.”', '“That was nearly a song.”']); o.sayTimer = 3.6; })); break; }
        case 'stove': g.ui.openChoice(e, 'THE STOVE', 'Something is always nearly ready.', [{ label: '🍳 Cook something', run: () => g.ui.kitchen.open(g, e) }, { label: '🥄 Just have some soup', run: () => soup(g, say) }]); break;
        case 'paint': openEasel(g, e); break;
        case 'nest': say('A nest', pets(g).eggs.length ? 'Somebody in there is snoring' : pets(g).pets.length ? 'Still warm' : 'Find an egg on an island in the sky, and bring it here'); break;
        case 'scope': { const n = profile.sky.ruins.length; say(n ? `${n} small ${n === 1 ? 'light' : 'lights'}, a long way off` : 'Dark. Mostly dark', n >= 3 ? 'All of them. You did that' : 'There is room for more'); break; }
    }
}
function soup(g: Game, say: (t: string, s?: string) => void) { if ((g.townUsed.stove ?? -1) >= g.run.bosses) { say('Nearly ready', 'After the next guardian falls'); return; } g.townUsed.stove = g.run.bosses; g.roster.forEach(c => { c.hasteTimer = Math.max(c.hasteTimer, 60); c.regenTimer = Math.max(c.regenTimer, 20); }); say('Soup', 'You feel quick and warm for a minute'); audio.play('potion'); }
export function guestLine(g: Game) { const h = house(g), ids = new Set(h.put.map(p => p.id.split(':')[0])); return pick(VISIT_LINES.filter(([id]) => !id || ids.has(id)))[1]; }
export const skinsFor = (g: Game) => Object.keys(SKINS).filter(k => g.isSandbox || ['library', 'haven', 'crypt', 'void', 'garden', 'golden'].includes(k) || profile.songs.includes(k));
