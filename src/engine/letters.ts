import { OLD_LETTERS, spell, SPOTS } from '../data/letters';
import { everyLetter, fetchLetters, like, liked, newHearts, type Found } from '../net/letters';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { FLOOR, type Level } from './Level';
import { teach, thing } from './things';

/** Folded paper on the floor, with the faint shape of whoever left it. */
const NEAR: Record<string, string[]> = { stairs: ['stairs-down'], chest: ['chest'], shrine: ['shrine', 'fountain'], water: ['jetty'], well: ['well'] };
export const canWrite = (g: Game) => !g.custom && !g.town && !g.trial && !g.mini && !g.lesson && !g.level.indoors;
/** Works out what sort of place this is. */
export function spotAt(g: Game): number { const p = g.player, l = g.level, d = (e: Entity) => Math.hypot(e.x - p.x, e.y - p.y); if (l.entities.some(e => e.type === 'enemy' && e.boss !== undefined && d(e) < 620)) return SPOTS.indexOf('guardian'); const near = Object.entries(NEAR).map(([k, t]) => ({ k, d: Math.min(1e9, ...l.entities.filter(e => t.includes(e.type)).map(d)) })).sort((a, b) => a.d - b.d)[0]; if (near && near.d < 280) return SPOTS.indexOf(near.k as 'stairs'); const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (l.isAir((tx + x + 0.5) * TILE, (ty + y + 0.5) * TILE)) return SPOTS.indexOf('edge'); return 0; }
function find(l: Level, k: number): { x: number; y: number } | null {
    const kind = SPOTS[k], free = (x: number, y: number) => { const s = l.freeSpot(x, y); return l.isAir(s.x, s.y) || l.tiles[Math.floor(s.y / TILE)]?.[Math.floor(s.x / TILE)] !== FLOOR || l.entities.some(e => !e.dead && Math.hypot(e.x - s.x, e.y - s.y) < 62) ? null : s; }; const by = (e?: Entity) => { if (!e) return null; for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, r = 90 + Math.random() * 60, s = free(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r); if (s) return s; } return null; };
    if (kind === 'guardian') return by(l.entities.find(e => e.boss !== undefined)); if (NEAR[kind]) { const o = l.entities.filter(e => NEAR[kind].includes(e.type)); return o.length ? by(pick(o)) : null; }
    for (let i = 0; i < 40; i++) { const r = pick(l.rooms); if (!r) return null; const s = free((r.x + Math.random() * r.w) * TILE, (r.y + Math.random() * r.h) * TILE); if (s && (kind !== 'edge' || [[2, 0], [0, 2], [-2, 0], [0, -2]].some(([x, y]) => l.isAir(s.x + x * TILE, s.y + y * TILE)))) return s; } return null;
}
const put = (l: Level, at: { x: number; y: number }, q: { text: string; name: string; cls: string; key?: string; hearts?: number; mine?: boolean }) => { l.entities.push(thing(at.x, at.y, 'letter', { use: 'letter', mark: '✉', markCol: '#cfe0ff', id: q.key || '', text: q.text, name: q.name, cls: q.cls, love: q.hearts || 0, tame: !!q.mine, hush: true, seed: Math.random() * 9 })); };
/** Up to three per floor. Somebody who stood on this exact floor first, then somebody who was this deep, and old ones if nobody has been. */
export function deliver(g: Game, l: Level) {
    if (g.custom || l.town || l.trial || l.mail) return; const all = everyLetter(), key = `${g.seed}`, tile = (o: Found) => ({ x: (o.x + 0.5) * TILE, y: (o.y + 0.5) * TILE }), here = all.filter(o => o.f === l.depth), exact = here.filter(o => o.s === key && l.tiles[o.y]?.[o.x] === FLOOR), rest = here.filter(o => o.s !== key && !o.mine).sort(() => Math.random() - 0.5); let n = 0; const paper = (o: Found) => ({ text: spell(o.m), name: o.name, cls: o.c, key: o.mine ? '' : `${o.who}~${o.id}`, hearts: o.hearts, mine: o.mine });
    for (const o of exact.slice(0, 6)) { put(l, tile(o), paper(o)); if (!o.mine) n++; } for (const o of rest) { if (n >= 3) break; const s = find(l, o.k); if (s) { put(l, s, paper(o)); n++; } } if (rest.length + exact.length) l.mail = true;
    if (!n && !l.entities.some(e => e.look === 'letter') && Math.random() < 0.7) { const o = pick(OLD_LETTERS), s = find(l, o.spot) || find(l, 0); if (s) put(l, s, { text: spell(o.m), name: o.name, cls: o.cls }); }
}
/** Looks for the post once in a while, and hands out what it finds. */
export function postman(g: Game) { void fetchLetters().then(() => { if (!g.town && !g.trial && !g.isGameOver) { const n = g.level.entities.filter(e => e.look === 'letter' && !e.id && !e.tame); if (everyLetter().some(o => o.f === g.level.depth)) { if (!g.level.mail) n.forEach(e => e.dead = true); deliver(g, g.level); } } const h = newHearts(); if (h && !g.isSandbox) { g.gainEmbers(Math.min(5, h)); g.ui.toast(h === 1 ? 'Somebody liked your letter' : `${h} people liked your letters`, '', 'It helped. They wanted you to know'); audio.play('wish'); } }); }
teach({ letter: { label: () => 'Read', run: (g, e) => {
    const old = !e.id && !e.tame, k = e.id as string; audio.play('ui'); g.ui.openChoice(e, 'A LETTER ON THE FLOOR', `“${e.text}”\n— ${e.tame ? 'you' : e.name}${e.love ? ` · ♥ ${e.love}` : ''}`, [...(e.tame ? [] : [{ label: k && liked(k) || e.used ? '♥ It helped' : '♡ It helped', run: () => { if (e.used || k && liked(k)) return; e.used = true; e.love = (e.love || 0) + 1; if (k) like(k); g.fx.spray(e.x, e.y, '#ffb3d9', 14, 160); g.fx.text(e.x, e.y, '♥', '#ffb3d9', 26, 60); audio.play('wish'); if (!g.isSandbox) g.player.heal(g.player.maxHp * 0.08); } }]), { label: old ? 'Leave it for the next one' : 'Leave it where it is', run: () => 0 }]); if (!g.isSandbox && !e.tame && !e.met) { e.met = true; g.count('letters'); }
} } });
