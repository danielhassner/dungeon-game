import { CLASSES } from '../data/classes';
import { WEATHERS } from '../data/weather';
import { BIOME_DB, BOSSES } from '../data/world';
import { audio } from '../engine/Audio';
import type { Floor } from '../engine/floorcode';
import { profile } from '../engine/profile';
import { fetchGallery, hiddenCount, hideFloor, isMine, MOST, myMark, rate, takeDown, unhideAll, type Card, type Gallery as Hall } from '../net/gallery';
import { shade } from '../render/color';
import { $, button, confirmBox, el, esc } from './dom';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const HAZ = ['', '#ff6a20', '#bfe8ff', '#6ad05a', '#5a3ac0'], DOT: Record<string, string> = { start: '#8dffb0', stairs: '#9fc0ff', guardian: '#ff5a4a', treasure: '#ffd75a', monster: '#e0705a', fountain: '#7fe3ff', merchant: '#ffe27a', shrine: '#fff1b0', updraft: '#dff2ff' };
/** A small picture of a whole floor, seen from above and a little to the side. */
export function paintFloor(c: HTMLCanvasElement, f: Floor) {
    const k = c.getContext('2d')!, n = f.size, W = c.width, H = c.height; let x0 = n, x1 = 0, y0 = n, y1 = 0; f.tiles.forEach((t, i) => { if (t !== 1 && t !== 5) { const x = i % n, y = Math.floor(i / n); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    const span = (x1 - x0 + y1 - y0) / 2 + 2, s = Math.min(W / (span * 2), H / (span * 1.15 + 1.5)), ox = W / 2 - ((x0 + x1) / 2 - (y0 + y1) / 2) * s, oy = H / 2 - ((x0 + x1) / 2 + (y0 + y1) / 2 + 1) * s * 0.55, sky = k.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#1a1236'); sky.addColorStop(1, '#0a0716'); k.fillStyle = sky; k.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { k.fillStyle = `rgba(255,255,255,${0.15 + (i * 37 % 50) / 100})`; k.fillRect(i * 97 % W, i * 61 % H, 1.4, 1.4); }
    const tile = (x: number, y: number, up: number, col: string) => { const X = ox + (x - y) * s, Y = oy + (x + y) * s * 0.55 - up; k.fillStyle = col; k.beginPath(); k.moveTo(X, Y); k.lineTo(X + s + 0.4, Y + s * 0.55); k.lineTo(X, Y + s * 1.1 + 0.4); k.lineTo(X - s - 0.4, Y + s * 0.55); k.fill(); return [X, Y]; }, open = (x: number, y: number) => { const t = f.tiles[y * n + x]; return x >= 0 && y >= 0 && x < n && y < n && t !== 1 && t !== 5; };
    for (let d = 0; d < n * 2; d++) for (let x = Math.max(0, d - n + 1); x <= Math.min(n - 1, d); x++) {
        const y = d - x, i = y * n + x, t = f.tiles[i], b = BIOME_DB[f.lands[i]]; if (t === 5) continue; if (t === 1) { let edge = false; for (let a = -1; a <= 1 && !edge; a++) for (let q = -1; q <= 1; q++) if (open(x + a, y + q)) edge = true; if (!edge) continue; }
        const up = t === 1 ? s * 0.7 : 0, top = t === 1 ? shade(b.wall, 1.25) : t === 2 ? '#ffd75a' : f.hazards[i] ? HAZ[f.hazards[i]] : shade(b.floor, (x + y) % 2 ? 1.38 : 1.5), [X, Y] = tile(x, y, up, top), h = (up || s * 0.5) + 0.5; if (t === 1 || !open(x, y + 1) || !open(x + 1, y)) for (const [q, m] of [[-1, 0.62], [1, 0.46]]) { k.fillStyle = shade(b.wall, m); k.beginPath(); k.moveTo(X, Y + s * 1.1); k.lineTo(X + q * s, Y + s * 0.55); k.lineTo(X + q * s, Y + s * 0.55 + h); k.lineTo(X, Y + s * 1.1 + h); k.fill(); }
    }
    for (const t of f.things) if (DOT[t.kind]) { const X = ox + (t.x - t.y) * s, Y = oy + (t.x + t.y + 1) * s * 0.55, r = Math.max(1.6, s * (t.kind === 'guardian' ? 0.75 : t.kind === 'monster' ? 0.32 : 0.5)); k.fillStyle = DOT[t.kind]; k.shadowColor = DOT[t.kind]; k.shadowBlur = r * 2.4; k.beginPath(); k.arc(X, Y - r * 0.5, r, 0, 7); k.fill(); } k.shadowBlur = 0;
}
/** Five stars. Give it a function and they can be pressed. */
export function stars(n: number, pick?: (n: number) => void) {
    const r = el('span', `stars ${pick ? 'live' : ''}`); for (let i = 1; i <= 5; i++) { const s = pick ? button('★', () => pick(i), i <= n ? 'on' : '') : el('i', n >= i - 0.25 ? 'on' : n >= i - 0.75 ? 'half' : '', '★'); if (pick) s.setAttribute('aria-label', `${i} ${i === 1 ? 'star' : 'stars'}`); r.append(s); } return r;
}
/** What to ask somebody who just got out of a floor from the gallery. */
export function ratingRow(key: string) {
    const box = el('div', 'rate-row'), draw = () => { const m = myMark(key); box.replaceChildren(el('span', '', m?.s ? 'Thank you. You gave it' : 'How was it?'), stars(m?.s || 0, n => { rate(key, n); audio.play(n > 3 ? 'boon' : 'coin'); draw(); })); }; if (isMine(key)) return null; draw(); return box;
}

type Sort = 'best' | 'new' | 'played' | 'undone' | 'mine';
const SORTS: [Sort, string][] = [['best', 'Best loved'], ['new', 'Newest'], ['played', 'Most played'], ['undone', 'Not finished yet'], ['mine', 'Yours']];
/** Floors other people drew, hung up like paintings. */
class GalleryWindow {
    private ready = false; private hall: Hall | null = null; private sort: Sort = 'best'; private find = ''; private shown = 12; private classId = 'warrior'; private say = '';
    private play: (c: Card, classId: string) => void = () => 0; private edit: (code: string) => void = () => 0; private leave: () => void = () => 0;
    get isOpen() { return !$('gallery-panel').hidden; }
    open(play: (c: Card, classId: string) => void, edit: (code: string) => void, leave: () => void, classId?: string) {
        Object.assign(this, { play, edit, leave }); if (classId && CLASSES[classId]) this.classId = classId; if (!this.ready) { this.ready = true; $('close-gallery').onclick = () => this.close(); } $('gallery-panel').hidden = false; this.say = ''; this.shown = 12; this.draw(); void this.load();
    }
    close() { $('gallery-panel').hidden = true; this.leave(); }
    private async load() { const h = await fetchGallery(); this.hall = h; if (this.isOpen) this.draw(); }
    private list() {
        const q = this.find.trim().toLowerCase(), all = (this.hall?.cards || []).filter(c => !q || c.floor.name.toLowerCase().includes(q) || c.floor.author.toLowerCase().includes(q)), by: Record<Sort, (a: Card, b: Card) => number> = { best: (a, b) => b.rank - a.rank || b.plays - a.plays || b.at - a.at, new: (a, b) => b.at - a.at, played: (a, b) => b.plays - a.plays || b.rank - a.rank, undone: (a, b) => b.rank - a.rank, mine: (a, b) => b.at - a.at };
        return all.filter(c => this.sort === 'mine' ? c.mine : this.sort === 'undone' ? !c.my?.d && !c.mine : true).sort(by[this.sort]);
    }
    private draw() {
        const b = $('gallery-body'), h = this.hall, top = b.scrollTop; b.innerHTML = ''; const bar = el('div', 'filters'); for (const [id, name] of SORTS) bar.append(button(name, () => { this.sort = id; this.shown = 12; audio.play('ui'); this.draw(); b.scrollTop = 0; }, `chip ${this.sort === id ? 'on' : ''}`));
        const find = el('input', 'search'); find.type = 'text'; find.placeholder = 'Name or artist'; find.value = this.find; find.setAttribute('aria-label', 'Search the gallery'); find.oninput = () => { this.find = find.value; this.shown = 12; this.fill(grid, more); }; bar.append(find); b.append(bar);
        const who = el('div', 'filters who'); who.append(el('span', '', 'Go in as')); for (const c of Object.values(CLASSES).filter(c => profile.classes.includes(c.id))) { const x = button(`${c.icon} ${c.name}`, () => { this.classId = c.id; audio.play('ui'); this.draw(); }, `chip ${this.classId === c.id ? 'on' : ''}`); who.append(x); } b.append(who);
        const note = this.say || (!h ? 'Hanging up the pictures…' : h.note); if (note) b.append(el('p', 'hint', esc(note))); const grid = el('div', 'gallery'), more = el('div', 'row'); b.append(grid, more); this.fill(grid, more);
        if (hiddenCount()) b.append(button(`Bring back the ${hiddenCount()} you hid`, () => { unhideAll(); void this.load(); }, 'btn')); b.append(el('p', 'hint', `To add one of your own, open Draw a floor, then Shelf & share. Everyone can have ${MOST} up at a time. You can rate a floor once you have finished it.`)); b.scrollTop = top;
    }
    private fill(grid: HTMLElement, more: HTMLElement) {
        const all = this.list(); grid.innerHTML = more.innerHTML = ''; if (this.hall && !all.length) grid.append(el('p', 'speech', this.sort === 'mine' ? 'You have nothing up yet. There is a bare patch of wall here with your name on it.' : this.sort === 'undone' && !this.find ? 'You have finished every floor in the gallery. Somebody should draw more.' : 'Nothing by that name.')); for (const c of all.slice(0, this.shown)) grid.append(this.card(c)); if (all.length > this.shown) more.append(button(`Show more (${all.length - this.shown})`, () => { this.shown += 12; this.fill(grid, more); }, 'btn big'));
    }
    private card(c: Card) {
        const f = c.floor, d = el('article', `canvas-card ${c.my?.d ? 'done' : ''}`), pic = el('canvas'), lands = new Map<string, number>(); pic.width = 420; pic.height = 264; paintFloor(pic, f); f.tiles.forEach((t, i) => { if (t !== 1 && t !== 5) lands.set(f.lands[i], (lands.get(f.lands[i]) || 0) + 1); }); const land = [...lands].sort((a, b) => b[1] - a[1])[0]?.[0] || 'crypt', boss = f.things.find(t => t.kind === 'guardian'), w = WEATHERS[f.weather], body = el('div', 'canvas-text', `<b>${esc(f.name)}</b><em>by ${esc(f.author)}</em>`), line = el('p'), facts = el('p', 'facts', `<span title="How dangerous it is">💀 Floor ${f.depth}</span><span>${esc(BIOME_DB[land].name)}</span>${w ? `<span title="${esc(w.desc)}">${w.icon} ${esc(w.name)}</span>` : ''}${boss ? `<span>👑 ${esc(BOSSES[Number(boss.who)].name)}</span>` : ''}`);
        line.append(stars(c.stars)); line.append(el('small', '', c.votes ? `${c.stars.toFixed(1)} from ${c.votes}` : 'Not rated yet')); body.append(line, facts, el('small', '', `${c.plays ? `Played ${c.plays} ${c.plays === 1 ? 'time' : 'times'}, finished by ${c.done}` : 'Nobody has tried it yet'}${c.best ? `. Best: ${clock(c.best.time)} by ${esc(c.best.name)}` : ''}`)); if (c.my?.d) { const m = el('p', 'mine'); m.append(el('small', '', `You: ${clock(c.my.b)}`)); if (!c.mine) m.append(stars(c.my.s, n => { rate(c.key, n); audio.play('boon'); c.my = myMark(c.key); void this.load(); })); body.append(m); }
        const row = el('div', 'row'); row.append(button('▶ Play', () => { $('gallery-panel').hidden = true; this.play(c, this.classId); }, 'btn big'), button('Redraw it', () => { $('gallery-panel').hidden = true; this.edit(c.code); }, 'btn')); row.lastElementChild!.setAttribute('title', 'Opens a copy on your drawing table');
        if (c.mine || this.hall?.keeper && !c.maker) row.append(button('Take down', () => confirmBox(`Take down “${f.name}”? Its ratings go with it.`, 'Take it down', () => void takeDown(c).then(ok => { this.say = ok ? '' : 'That did not work. Try again in a moment.'; audio.play(ok ? 'equip' : 'deny'); void this.load(); })), 'btn')); else if (!c.maker) { const x = button('Hide', () => { hideFloor(c.key); audio.play('ui'); void this.load(); }, 'btn'); x.title = 'You will not see it again on this device'; row.append(x); }
        body.append(row); d.append(pic, body); return d;
    }
}
export const gallery = new GalleryWindow();
