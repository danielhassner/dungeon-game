import { FURNITURE, furnitureById, ROOMS, SKINS, type Furniture } from '../data/home';
import { SONGS } from '../data/music';
import { audio } from '../engine/Audio';
import type { Entity } from '../engine/entity';
import type { Game } from '../engine/Game';
import { cosy, fits, house, owned, rebuild, room, skinsFor, spare, span, trophies } from '../engine/home';
import { TILE } from '../engine/iso';
import { profile, saveProfile, type Placed } from '../engine/profile';
import { drawFurniture, drawRug } from '../render/home';
import { $, button, el, esc } from './dom';
import type { UI } from './UI';

/** The decorating book: pick something, put it somewhere, change your mind. */
export class HomeUI {
    private g!: Game; private ready = false; private room = 'hall'; private tab: 'things' | 'look' = 'things';
    /** What is in your hands, where it came from, and whether you have paid for it just now. */
    private held: { p: Placed; from: Placed | null } | null = null;
    get isOpen() { return !$('home-panel').hidden; }
    constructor(private ui: UI) { void this.ui; }
    open(g: Game) {
        if (!g.level.indoors) return; this.g = g; if (!this.ready) this.setup(); ui_close(g); $('home-panel').hidden = false; document.body.classList.add('decorating'); g.setPause('home', true); const p = g.player, r = ROOMS.find(o => p.x / TILE >= o.x && p.x / TILE < o.x + o.w && p.y / TILE >= o.y && p.y / TILE < o.y + o.h); this.room = r?.id || 'hall'; this.look(); this.draw();
    }
    close() { if (!this.isOpen) return; this.drop(false); $('home-panel').hidden = true; document.body.classList.remove('decorating'); this.g.setPause('home', false); this.g.cam = { x: this.g.player.x, y: this.g.player.y }; if (!this.g.isSandbox) saveProfile(); }
    private get h() { return house(this.g); }
    private look() { const r = room(this.room), g = this.g, q = $('home-panel'), side = q.offsetHeight > innerHeight * 0.7, off = side ? (q.offsetWidth + 20) / 2 / g.zoom : 0, down = side ? 0 : innerHeight * 0.24 / g.zoom; const x = (r.x + r.w / 2) * TILE, y = (r.y + r.h / 2) * TILE, u = off / 0.7071, v = down / 0.495; g.cam = { x: x + u / 2 + v / 2, y: y - u / 2 + v / 2 }; }
    private setup() {
        this.ready = true; $('close-home').onclick = () => this.close(); const c = this.g.canvas; let drag = false;
        const tile = (e: PointerEvent) => { const w = this.g.screenToWorld(e.clientX, e.clientY); return { x: w.x / TILE, y: w.y / TILE }; }, put = (e: PointerEvent) => { const q = this.held!.p, r = room(this.room), t = tile(e), [w, d] = span(furnitureById(q.id), q.f); q.x = Math.max(0, Math.min(r.w - w, Math.round(t.x - r.x - w / 2))); q.y = Math.max(0, Math.min(r.h - d, Math.round(t.y - r.y - d / 2))); this.ghost(); };
        c.addEventListener('pointerdown', e => {
            if (!this.isOpen || e.button > 0) return; const t = tile(e), into = ROOMS.find(r => this.h.rooms.includes(r.id) && t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h); if (!into) return;
            if (this.held) { if (into.id !== this.room) { this.room = into.id; this.held.p.r = into.id; } put(e); drag = true; this.draw(); return; }
            const hit = [...this.h.put].reverse().filter(p => { if (p.r !== into.id) return false; const [w, d] = span(furnitureById(p.id), p.f), x = t.x - into.x - p.x, y = t.y - into.y - p.y; return x >= 0 && y >= 0 && x < w && y < d; }).sort((a, b) => Number(!!furnitureById(a.id).flat) - Number(!!furnitureById(b.id).flat))[0]; this.room = into.id; if (hit) { this.lift(hit); drag = true; } else this.draw();
        });
        addEventListener('pointermove', e => { if (this.isOpen && drag && this.held) put(e); }); addEventListener('pointerup', () => { drag = false; });
        addEventListener('keydown', e => {
            if (!this.isOpen) return; const k = this.g.keyBinds, go: Record<string, [number, number]> = { ArrowUp: [-1, -1], ArrowDown: [1, 1], ArrowLeft: [-1, 1], ArrowRight: [1, -1], [k.moveUp]: [0, -1], [k.moveDown]: [0, 1], [k.moveLeft]: [-1, 0], [k.moveRight]: [1, 0] };
            if (e.code === 'Escape' || e.code === k.map) { e.preventDefault(); e.stopImmediatePropagation(); if (this.held) this.drop(false); else this.close(); return; } if (!this.held) return;
            if (go[e.code]) { e.preventDefault(); e.stopImmediatePropagation(); this.nudge(...go[e.code]); } else if (e.code === 'KeyR') { e.stopImmediatePropagation(); this.turn(); } else if (e.code === 'Enter' || e.code === k.interact) { e.preventDefault(); e.stopImmediatePropagation(); this.drop(true); }
        }, true);
    }
    private ghost() { const q = this.held?.p; if (!q) { this.g.ghost = null; return; } const r = room(q.r), f = furnitureById(q.id), [w, d] = span(f, q.f), ok = fits(this.h, q.id, r, q.x, q.y, !!q.f); this.g.ghost = { id: q.id, tx: r.x + q.x, ty: r.y + q.y, w, h: d, flip: !!q.f, flat: !!f.flat, ok }; const b = document.getElementById('home-put') as HTMLButtonElement | null; if (b) { b.disabled = !ok; b.textContent = ok ? 'Put it here' : 'It does not fit here'; } }
    private lift(p: Placed) { this.drop(false); const h = this.h; h.put.splice(h.put.indexOf(p), 1); this.held = { p: { ...p }, from: p }; rebuild(this.g); audio.play('pickup', 0.6); this.draw(); this.ghost(); }
    private take(id: string) {
        this.drop(false); const h = this.h, r = room(this.room), f = furnitureById(id), spots: [number, number, boolean][] = []; for (const flip of [false, true]) for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) spots.push([x, y, flip]);
        // Somewhere it fits, as near the middle as possible, or against the wall for tall things.
        const mid = f.flat || ['table', 'tea'].includes(id), best = spots.filter(([x, y, flip]) => fits(h, id, r, x, y, flip)).sort((a, b) => { const s = ([x, y, l]: [number, number, boolean]) => (mid ? Math.hypot(x + 1 - r.w / 2, y + 1 - r.h / 2) : Math.min(x, y) * 3 + Math.abs(x - y) * 0.2) + (l ? 0.4 : 0); return s(a) - s(b); })[0]; const [x, y, flip] = best || [0, 0, false];
        this.held = { p: { id, r: this.room, x, y, f: flip || undefined }, from: null }; audio.play('pickup', 0.6); this.draw(); this.ghost();
    }
    /** Lets go: where it is, or back where it was. */
    private drop(here: boolean, away = false) {
        const q = this.held; if (!q) return; const h = this.h, g = this.g;
        if (here) { if (!fits(h, q.p.id, room(q.p.r), q.p.x, q.p.y, !!q.p.f)) { audio.play('deny'); return; } h.put.push(q.p); if (!q.from) { g.count('furnished'); } audio.play('equip'); } else if (q.from && !away) h.put.push(q.from); else if (away) audio.play('ui');
        this.held = null; g.ghost = null; rebuild(g); if (here) { const r = room(q.p.r), [w, d] = span(furnitureById(q.p.id), q.p.f); g.fx.spray((r.x + q.p.x + w / 2) * TILE, (r.y + q.p.y + d / 2) * TILE, '#ffe9c0', 12, 120); } if (this.isOpen) this.draw();
    }
    private nudge(x: number, y: number) { const q = this.held!.p, r = room(q.r), [w, d] = span(furnitureById(q.id), q.f); q.x = Math.max(0, Math.min(r.w - w, q.x + x)); q.y = Math.max(0, Math.min(r.h - d, q.y + y)); audio.play('ui', 0.4); this.ghost(); }
    private turn() { const q = this.held!.p; q.f = !q.f || undefined; this.nudge(0, 0); }
    private pay(n: number, run: () => void) { const g = this.g; if (!g.isSandbox) { if (profile.embers < n) { audio.play('deny'); g.ui.toast('Not enough embers', '', 'They come from new floors, guardians, fish and friends'); return; } profile.embers -= n; } run(); if (!g.isSandbox) saveProfile(); }
    private draw() {
        const g = this.g, h = this.h, b = $('home-body'), old = b.scrollTop; b.innerHTML = ''; const n = cosy(h); $('home-purse').textContent = `${g.isSandbox ? '∞' : profile.embers} 🔥 · cosy ${n}`; $('home-purse').title = 'Different things make a house cosier. The cosier it is, the better you dream.';
        const tabs = el('div', 'filters'); for (const r of ROOMS) { const has = h.rooms.includes(r.id), t = button(has ? r.name : `${r.name} · ${r.cost} 🔥`, () => { const go = () => { this.drop(false); this.room = r.id; this.look(); this.draw(); }; if (has) go(); else this.pay(r.cost, () => { h.rooms.push(r.id); rebuild(g); audio.play('boon'); g.ui.toast(r.name, 'big', r.desc); go(); }); }, `chip ${r.id === this.room ? 'on' : ''}`); t.title = r.desc; tabs.append(t); } b.append(tabs);
        if (this.held) {
            const f = furnitureById(this.held.p.id), box = el('div', 'holding'), c = this.picture(f, 190, 150); box.append(c, el('h4', '', esc(f.name)), el('p', 'hint', esc(f.desc)));
            const pad = el('div', 'nudge'); for (const [ch, x, y, t] of [['↖', -1, 0, 'Back left'], ['↗', 0, -1, 'Back right'], ['↙', 0, 1, 'Front left'], ['↘', 1, 0, 'Front right']] as const) { const k = button(ch, () => this.nudge(x, y)); k.title = t; pad.append(k); } const row = el('div', 'row'), put = button('Put it here', () => this.drop(true), 'btn big'); put.id = 'home-put'; if (!f.flat || f.w !== f.h) row.append(button('↻ Turn it', () => this.turn())); row.append(button('🧺 Put it away', () => { this.drop(false, true); })); box.append(pad, put, row, el('p', 'hint', g.ui.touch.active ? 'Drag it about, or use the arrows.' : 'Drag it about, or use the arrows. R turns it, Enter puts it down, Escape changes your mind.')); b.append(box); this.ghost(); return;
        }
        b.append(el('p', 'hint', `${esc(room(this.room).desc)} ${h.put.length ? `${g.ui.touch.active ? 'Tap' : 'Click'} anything in the room to move it.` : ''}`)); const two = el('div', 'filters'); for (const [k, l] of [['things', '🪑 Furniture'], ['look', '🎨 Floor and walls']] as const) two.append(button(l, () => { this.tab = k; this.draw(); }, `chip ${this.tab === k ? 'on' : ''}`)); b.append(two);
        if (this.tab === 'look') {
            const now = h.skin[this.room] || room(this.room).skin; for (const i of [0, 1] as const) { const row = el('div', 'picks'); for (const k of skinsFor(g)) row.append(button(SKINS[k][i], () => { const s: [string, string] = [...now]; s[i] = k; h.skin[this.room] = s; rebuild(g); audio.play('equip', 0.6); this.draw(); }, `pick ${now[i] === k ? 'on' : ''}`)); b.append(el('h4', '', i ? 'Walls' : 'Floor'), row); } b.append(el('p', 'hint', 'Walk through more lands to bring their floors and walls home.'));
        } else {
            const grid = (title: string, list: Furniture[]) => { if (!list.length) return; const d = el('div', 'wares'); for (const f of list) { const own = owned(g, h, f.id), left = spare(g, h, f.id), c = el('button', `ware-home ${own ? 'own' : ''}`); c.append(this.picture(f, 96, 84), el('b', '', esc(f.name)), el('small', '', g.isSandbox ? 'yours to use' : left > 0 ? `${left} to put out` : f.cost === null ? 'in the room' : `${f.cost} 🔥${own ? ' for another' : ''}`)); c.title = f.desc; c.onclick = () => { if (left > 0) this.take(f.id); else if (f.cost !== null) this.pay(f.cost, () => { h.own[f.id] = (h.own[f.id] || 0) + 1; audio.play('coin'); this.take(f.id); }); else { const p = h.put.find(o => o.id === f.id); if (p) { this.room = p.r; this.look(); this.lift(p); } } }; d.append(c); } b.append(el('h4', '', title), d); };
            const stock = FURNITURE.filter(f => f.cost !== null), earned = [...FURNITURE.filter(f => f.cost === null && owned(g, h, f.id)), ...trophies(g).map(furnitureById)]; grid('Waiting to be put out', g.isSandbox ? [] : stock.filter(f => spare(g, h, f.id) > 0)); grid('Things you earned', earned); grid('From the catalogue', g.isSandbox ? stock : stock.filter(f => spare(g, h, f.id) <= 0));
            const more = FURNITURE.filter(f => f.cost === null && !owned(g, h, f.id)).length; if (more) b.append(el('p', 'hint', `${more} more pieces can only be earned: from Captain Merrow, at the Wind Post, and behind the last door. Every guardian you beat leaves a trophy.`));
        } b.scrollTop = old;
    }
    private picture(f: Furniture, w: number, h: number) { const c = el('canvas'); c.width = w * 2; c.height = h * 2; c.style.width = `${w}px`; const x = c.getContext('2d')!; const s = f.w > 1 || f.h > 1 ? h / 112 : h / 125; x.scale(2, 2); if (f.flat) { x.translate(w / 2, h / 2); x.transform(0.7071 * s * 1.1, 0.495 * s * 1.1, -0.7071 * s * 1.1, 0.495 * s * 1.1, 0, 0); drawRug(x, f.id, f.w, f.h); } else { x.translate(w / 2, h * 0.84 - (f.w > 1 ? h * 0.12 : 0)); x.scale(s, s); drawFurniture(x, f.id, 1.3); } return c; }
}
const ui_close = (g: Game) => { g.ui.closeAll(); };

export function openGramophone(ui: UI, g: Game, e: Entity) {
    const b = ui.begin(e, 'choice', 'The gramophone'), box = el('div', 'songs'), heard = new Set(g.isSandbox ? Object.keys(SONGS) : [...profile.songs, 'title', 'haven']); b.append(el('p', 'speech', 'It plays for as long as you are home.'), box);
    for (const s of Object.values(SONGS)) if (heard.has(s.id)) { const on = (g.homeSong || 'haven') === s.id, x = el('button', `song ${on ? 'on' : ''}`, `<span>${on ? '♫' : '▶'}</span><b>${esc(s.name)}</b><small>${esc(s.where)}</small>`); x.onclick = () => { g.homeSong = s.id; g.updateMood(); openGramophone(ui, g, e); }; box.append(x); }
}
const SHADES = ['#f39c12', '#e8433f', '#ff7ab0', '#c06ad8', '#7a6ae8', '#4a8ae8', '#3ac0d8', '#3ac08a', '#7ac04a', '#d8d04a', '#d8a06a', '#8a6a5a', '#dfe6f2', '#6a7488', 'rainbow'];
export function openMirror(ui: UI, g: Game, e: Entity) {
    const b = ui.begin(e, 'choice', 'The tall mirror'), row = el('div', 'swatches'); b.append(el('p', 'speech', 'You look well. You look like somebody who owns a mirror.'), row);
    for (const c of SHADES) { const x = el('button', `swatch ${g.hero.color === c ? 'on' : ''}`); x.style.background = c === 'rainbow' ? 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' : c; x.setAttribute('aria-label', c === 'rainbow' ? 'Rainbow' : `Color ${c}`); x.onclick = () => { g.hero.color = c; g.fx.burst('level', g.hero.x, g.hero.y, g.hero.displayColor(), 0.7); audio.play('wish', 0.6); openMirror(ui, g, e); }; row.append(x); }
}
