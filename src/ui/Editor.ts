import { CLASSES } from '../data/classes';
import { WEATHERS } from '../data/weather';
import { BIOME_DB, BOSSES, ENEMY_DB } from '../data/world';
import { audio } from '../engine/Audio';
import { BEASTS, blankFloor, clean, decode, encode, fromLevel, GUARDIANS, LANDS, LIMITS, loadShelf, problems, saveShelf, tidy, type Floor, type Kind, type Thing } from '../engine/floorcode';
import { clamp, COS, SQUASH, TILE, tileHash, WALL_H } from '../engine/iso';
import { AIR, CRACKED, DOOR, FLOOR, Level, WALL } from '../engine/Level';
import { nebula } from '../render/fantasy';
import { drawWell } from '../render/fantasy';
import { drawBarrel, drawChest, drawFountain, drawMerchant, drawMonster, drawShrine } from '../render/sprites';
import { drawSign, drawUpdraft } from '../render/steeds';
import { tileSet, TILE_H, TILE_W } from '../render/tiles';
import { MOST, shareFloor } from '../net/gallery';
import { $, button, confirmBox, el, esc } from './dom';

/** Draw your own floor, try it, and send it to somebody as a line of text. */
type Tool = { k: 'tile'; id: number } | { k: 'hazard'; id: number } | { k: 'land' } | { k: 'thing'; id: Kind; who?: string } | { k: 'erase' } | { k: 'hand' };
type C = CanvasRenderingContext2D;
const LOW = 17, GROUND: [string, string, number, string][] = [['⬜', 'Ground', FLOOR, 'Somewhere to walk'], ['🧱', 'Rock', WALL, 'Solid. The edge of the map is always rock'], ['🚪', 'Locked door', DOOR, 'Needs a key. Place one somewhere'], ['💥', 'Cracked wall', CRACKED, 'Somebody will have to push it'], ['🌌', 'Open sky', AIR, 'Nobody walks here, but you can glide across']];
const HAZARDS: [string, string, number][] = [['🔥', 'Lava', 1], ['🧊', 'Ice', 2], ['🧪', 'Poison', 3], ['🌀', 'Rift', 4]];
const THINGS: [string, string, Kind, string][] = [['🚶', 'Start', 'start', 'Where everybody comes in'], ['⏬', 'Stairs down', 'stairs', 'Reaching them finishes the floor'], ['📦', 'Chest', 'chest', ''], ['🎁', 'Treasure', 'treasure', 'The good kind'], ['🔑', 'Key', 'key', 'Opens one locked door'], ['🧪', 'Potion', 'potion', ''], ['🪙', 'Gold', 'gold', ''], ['🛢️', 'Barrel', 'barrel', ''], ['💣', 'Fire barrel', 'bomb', 'Goes off when it is hit'], ['📍', 'Spikes', 'spikes', ''], ['⛲', 'Fountain', 'fountain', 'Heals everyone once'], ['✨', 'Shrine', 'shrine', ''], ['🪙', 'Wishing well', 'well', ''], ['🧙', 'Merchant', 'merchant', ''], ['🌬️', 'Updraft', 'updraft', 'Lifts people up so they can glide'], ['🪧', 'Sign', 'sign', 'Write something on it']];
const same = (a: Tool, b: Tool) => JSON.stringify(a) === JSON.stringify(b);

const lows = new Map<string, HTMLCanvasElement>();
/** Walls cut down to ankle height, so that you can see what you are drawing. */
function lowWall(land: string, v: number) {
    const key = land + v; let cv = lows.get(key); if (cv) return cv; const src = tileSet(land).walls[v], k = src.width / TILE_W; cv = document.createElement('canvas'); cv.width = src.width; cv.height = Math.ceil((TILE_H + LOW) * k); const c = cv.getContext('2d')!, w = cv.width, h = TILE_H * k, l = LOW * k;
    c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w, h / 2); c.lineTo(w, h / 2 + l); c.lineTo(w / 2, h + l); c.lineTo(0, h / 2 + l); c.lineTo(0, h / 2); c.closePath(); c.clip(); c.drawImage(src, 0, (WALL_H - LOW) * k, w, h + l, 0, 0, w, h + l); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w, h / 2); c.lineTo(w / 2, h); c.lineTo(0, h / 2); c.closePath(); c.clip(); c.drawImage(src, 0, 0, w, h, 0, 0, w, h); lows.set(key, cv); return cv;
}
const pose = (color: string) => ({ t: 1.2, walk: 0, moving: false, swing: 0, wind: 0, color, flash: false, boss: false });

class Editor {
    private f: Floor = blankFloor(); private tool: Tool = { k: 'tile', id: FLOOR }; private land = 'crypt'; private brush = 1; private shape: 'draw' | 'box' | 'fill' = 'draw'; private elite = false; private tab: 'ground' | 'things' | 'monsters' = 'ground';
    private past: string[] = []; private next: string[] = []; private cam = { x: 0, y: 0 }; private zoom = 0.7; private dirty = true; private ready = false; private open_ = false; private hover: [number, number] | null = null; private box: [number, number] | null = null; private classId = 'warrior'; private id: string | null = null;
    private play: (f: Floor, classId: string) => void = () => 0; private leave: () => void = () => 0;
    get isOpen() { return this.open_; }

    open(play: (f: Floor, classId: string) => void, leave: () => void, code?: string) {
        this.play = play; this.leave = leave; this.open_ = true; $('editor').hidden = false; if (!this.ready) { this.ready = true; this.wire(); }
        const s = loadShelf(), given = code ? decode(code) : null; this.f = given || (s.draft && decode(s.draft)) || this.sample(); if (code && !given) this.say('That code is not a floor, or part of it is missing.', true); this.past = []; this.next = []; this.id = null; this.resize(); this.fit(); this.paint(); this.frame();
    }
    close() { this.keep(); this.open_ = false; $('editor').hidden = true; this.leave(); }
    /** Something small to start from, rather than an empty page. */
    private sample(): Floor {
        const f = blankFloor(30), n = f.size, rect = (x: number, y: number, w: number, h: number, t = FLOOR, land = 'garden') => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) { f.tiles[b * n + a] = t; f.lands[b * n + a] = land; } }; f.tiles.fill(WALL); f.lands.fill('garden'); f.name = 'The First Sketch'; f.depth = 2; f.weather = 'petals'; f.things = [];
        rect(4, 4, 7, 7); rect(11, 7, 4, 2); rect(15, 4, 9, 8); rect(18, 12, 2, 4); rect(13, 16, 12, 10, AIR, 'astral'); rect(18, 16, 2, 2, FLOOR, 'garden'); rect(17, 20, 4, 3, FLOOR, 'astral'); rect(5, 15, 6, 8, FLOOR, 'ruins'); rect(7, 11, 2, 4, FLOOR, 'ruins'); f.hazards[17 * n + 7] = f.hazards[17 * n + 8] = f.hazards[18 * n + 7] = f.hazards[18 * n + 8] = 3;
        f.things.push({ kind: 'start', x: 5, y: 5 }, { kind: 'sign', x: 8, y: 5, text: 'Draw over this, or clear it and start again.' }, { kind: 'monster', x: 18, y: 7, who: 'Thornling' }, { kind: 'monster', x: 21, y: 9, who: 'Dream Moth' }, { kind: 'chest', x: 22, y: 5 }, { kind: 'updraft', x: 18, y: 17 }, { kind: 'treasure', x: 19, y: 21 }, { kind: 'updraft', x: 17, y: 20 }, { kind: 'stairs', x: 8, y: 21 }, { kind: 'monster', x: 9, y: 19, who: 'Slime', elite: true }, { kind: 'fountain', x: 6, y: 16 }); return tidy(f);
    }
    private keep() { const s = loadShelf(); s.draft = encode(this.f); saveShelf(s); }
    private say(t: string, bad = false) { const d = $('ed-say'); d.textContent = t; d.classList.toggle('bad', bad); }

    // ── History ────────────────────────────────────────────────────────────
    private mark() { this.past.push(encode(this.f)); if (this.past.length > 80) this.past.shift(); this.next = []; }
    private undo(from: string[], to: string[]) { const c = from.pop(); if (!c) { audio.play('deny'); return; } to.push(encode(this.f)); this.f = decode(c) || this.f; audio.play('ui'); this.changed(true); }
    private changed(panel = false) { this.dirty = true; if (panel) this.paint(); const p = problems(this.f); this.say(p[0] || `Ready to play. ${this.f.things.filter(t => t.kind === 'monster').length} monsters, ${this.f.things.length} of ${LIMITS.things} things.`, !!p.length); $<HTMLButtonElement>('ed-play').disabled = p.length > 0; }

    // ── Painting ───────────────────────────────────────────────────────────
    private at(x: number, y: number) { return this.f.things.findIndex(t => t.x === x && t.y === y); }
    private put(x: number, y: number, tool = this.tool) {
        const { f } = this, n = f.size, i = y * n + x; if (x < 0 || y < 0 || x >= n || y >= n) return; const edge = !x || !y || x === n - 1 || y === n - 1, thing = this.at(x, y);
        switch (tool.k) {
            case 'tile': if (edge && tool.id !== AIR) return; f.tiles[i] = tool.id; if (tool.id !== AIR) f.lands[i] = this.land; if (tool.id !== FLOOR) { f.hazards[i] = 0; if (thing >= 0) f.things.splice(thing, 1); } break;
            case 'hazard': if (f.tiles[i] === FLOOR) f.hazards[i] = tool.id; break;
            case 'land': f.lands[i] = this.land; break;
            case 'erase': if (thing >= 0) f.things.splice(thing, 1); else if (f.hazards[i]) f.hazards[i] = 0; else if (!edge) f.tiles[i] = WALL; break;
            case 'thing': {
                if (f.tiles[i] !== FLOOR) { if (edge) return; f.tiles[i] = FLOOR; f.lands[i] = this.land; } if (thing >= 0) f.things.splice(thing, 1); if (tool.id === 'start' || tool.id === 'guardian') f.things = f.things.filter(t => t.kind !== tool.id); if (f.things.length >= LIMITS.things) { this.say(`That is ${LIMITS.things} things already. Even a dungeon has limits.`, true); return; }
                const t: Thing = { kind: tool.id, x, y }; if (tool.who) t.who = tool.who; if (tool.id === 'monster' && this.elite) t.elite = true; f.things.push(t); if (tool.id === 'sign') this.write(t); break;
            }
        }
    }
    private stroke(x: number, y: number, tool = this.tool) { const r = tool.k === 'thing' ? 1 : this.brush, o = Math.floor((r - 1) / 2); for (let b = 0; b < r; b++) for (let a = 0; a < r; a++) this.put(x - o + a, y - o + b, tool); }
    private fill(x: number, y: number) {
        const { f, tool } = this, n = f.size, key = (i: number) => `${f.tiles[i]}:${f.hazards[i]}:${f.lands[i]}`, want = key(y * n + x), q = [[x, y]], seen = new Set([y * n + x]); if (tool.k === 'thing') return;
        for (let h = 0; h < q.length; h++) { const [a, b] = q[h]; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = a + u, Y = b + v, i = Y * n + X; if (X < 1 || Y < 1 || X >= n - 1 || Y >= n - 1 || seen.has(i) || key(i) !== want) continue; seen.add(i); q.push([X, Y]); } } q.forEach(([a, b]) => this.put(a, b));
    }
    private write(t: Thing) { const d = $('ed-sign'), i = $<HTMLInputElement>('ed-sign-text'); d.hidden = false; i.value = t.text || ''; i.maxLength = LIMITS.text; i.focus(); const done = () => { t.text = clean(i.value, LIMITS.text); d.hidden = true; this.changed(); }; $('ed-sign-ok').onclick = done; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') done(); }; }

    // ── The mouse, and fingers ─────────────────────────────────────────────
    private wire() {
        const cv = $<HTMLCanvasElement>('ed-canvas'), fingers = new Map<number, { x: number; y: number }>(); let mode: 'paint' | 'pan' | null = null, erase = false, last: [number, number] | null = null, began = false;
        const tile = (e: { clientX: number; clientY: number }): [number, number] => { const r = cv.getBoundingClientRect(), sx = (e.clientX - r.left - r.width / 2) / this.zoom + this.cam.x, sy = (e.clientY - r.top - r.height / 2) / this.zoom + this.cam.y, u = sx / COS, v = sy / (COS * SQUASH); return [Math.floor((u + v) / 2 / TILE), Math.floor((v - u) / 2 / TILE)]; };
        const line = (a: [number, number], b: [number, number], run: (x: number, y: number) => void) => { const n = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), 1); for (let i = 0; i <= n; i++) run(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n)); };
        cv.oncontextmenu = e => e.preventDefault();
        cv.onpointerdown = e => {
            cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) { if (mode === 'paint' && began) { this.undo(this.past, []); } mode = 'pan'; this.box = null; return; } const t = tile(e); last = t; began = false;
            if (e.button === 1 || this.tool.k === 'hand' || this.space) { mode = 'pan'; return; } mode = 'paint'; erase = e.button === 2; this.mark(); began = true; const tool: Tool = erase ? { k: 'erase' } : this.tool; if (this.shape === 'box' && tool.k !== 'thing') { this.box = t; this.dirty = true; return; } if (this.shape === 'fill' && tool.k !== 'thing' && !erase) { this.fill(...t); audio.play('ui'); this.changed(); return; } this.stroke(...t, tool); this.changed();
        };
        cv.onpointermove = e => {
            const was = fingers.get(e.pointerId), t = tile(e); if (!this.hover || t[0] !== this.hover[0] || t[1] !== this.hover[1]) { this.hover = t; this.dirty = true; } if (!was || !mode) return;
            if (mode === 'pan') { if (fingers.size === 2) { const o = [...fingers.entries()].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(was.x - o.x, was.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (a > 20) this.zoom = clamp(this.zoom * b / a, 0.18, 1.8); } const k = fingers.size === 2 ? 2 : 1; this.cam.x -= (e.clientX - was.x) / this.zoom / k; this.cam.y -= (e.clientY - was.y) / this.zoom / k; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.dirty = true; return; }
            fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.box || this.shape === 'fill' || !last) return; if (t[0] === last[0] && t[1] === last[1]) return; const tool: Tool = erase ? { k: 'erase' } : this.tool; if (tool.k === 'thing' && ['start', 'guardian', 'sign'].includes(tool.id)) return; if (erase && this.at(...t) < 0 && this.f.tiles[t[1] * this.f.size + t[0]] === WALL) { last = t; return; } line(last, t, (x, y) => this.stroke(x, y, tool)); last = t; this.changed();
        };
        const up = (e: PointerEvent) => { fingers.delete(e.pointerId); if (mode === 'paint' && this.box) { const t = tile(e), [a, b] = this.box, tool: Tool = erase ? { k: 'erase' } : this.tool; for (let y = Math.min(b, t[1]); y <= Math.max(b, t[1]); y++) for (let x = Math.min(a, t[0]); x <= Math.max(a, t[0]); x++) this.put(x, y, tool); this.box = null; audio.play('ui'); this.changed(); } if (!fingers.size) { if (mode === 'paint') this.keep(); mode = null; } };
        cv.onpointerup = up; cv.onpointercancel = up; cv.onpointerleave = () => { this.hover = null; this.dirty = true; };
        cv.onwheel = e => { e.preventDefault(); const r = cv.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2, z = clamp(this.zoom * (e.deltaY > 0 ? 0.88 : 1.14), 0.18, 1.8); this.cam.x += mx / this.zoom - mx / z; this.cam.y += my / this.zoom - my / z; this.zoom = z; this.dirty = true; };
        addEventListener('resize', () => { if (this.open_) this.resize(); });
        addEventListener('keyup', e => { if (e.code === 'Space') this.space = false; });
        addEventListener('keydown', e => {
            if (!this.open_ || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return; const z = e.ctrlKey || e.metaKey; if (e.code === 'KeyZ' && z) { e.preventDefault(); if (e.shiftKey) this.undo(this.next, this.past); else this.undo(this.past, this.next); } else if (e.code === 'KeyY' && z) { e.preventDefault(); this.undo(this.next, this.past); } else if (e.code === 'Space') { e.preventDefault(); this.space = true; } else if (e.code === 'Escape') { if (!$('ed-share').hidden) $('ed-share').hidden = true; } else if (!z && /^Digit[1-5]$/.test(e.code)) { this.tool = { k: 'tile', id: GROUND[Number(e.code[5]) - 1][2] }; this.tab = 'ground'; this.paint(); } else if (!z && e.code === 'KeyE') { this.tool = { k: 'erase' }; this.paint(); } else if (!z && e.code === 'KeyF') { this.shape = this.shape === 'fill' ? 'draw' : 'fill'; this.paint(); } else if (!z && e.code === 'KeyB') { this.shape = this.shape === 'box' ? 'draw' : 'box'; this.paint(); }
        });
        $('ed-back').onclick = () => this.close(); $('ed-undo').onclick = () => this.undo(this.past, this.next); $('ed-redo').onclick = () => this.undo(this.next, this.past); $('ed-play').onclick = () => { this.keep(); this.play(tidy(decode(encode(this.f))!), this.classId); }; $('ed-share-btn').onclick = () => this.share(); $('ed-share-close').onclick = () => { $('ed-share').hidden = true; };
    }
    private space = false;
    private resize() { const cv = $<HTMLCanvasElement>('ed-canvas'), d = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; this.dirty = true; }
    private fit() { const cv = $<HTMLCanvasElement>('ed-canvas'), n = this.f.size * TILE; this.cam = { x: 0, y: n * COS * SQUASH }; this.zoom = clamp(Math.min(cv.clientWidth / (n * COS * 2), cv.clientHeight / (n * COS * SQUASH * 2)) * 0.98, 0.18, 1); this.dirty = true; }

    // ── Drawing ────────────────────────────────────────────────────────────
    private frame = () => { if (!this.open_) return; requestAnimationFrame(this.frame); if (this.dirty) { this.dirty = false; this.draw(); } };
    private draw() {
        const cv = $<HTMLCanvasElement>('ed-canvas'), c = cv.getContext('2d')!, { f } = this, n = f.size, d = cv.width / Math.max(1, cv.clientWidth), W = cv.width, H = cv.height; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; const k = Math.max(W / 1024, H / 640); c.drawImage(nebula('haven'), W / 2 - 512 * k, H / 2 - 320 * k, 1024 * k, 640 * k); c.fillStyle = 'rgba(8,6,18,.45)'; c.fillRect(0, 0, W, H);
        const z = this.zoom * d; c.setTransform(z, 0, 0, z, W / 2 - this.cam.x * z, H / 2 - this.cam.y * z); const things = new Map(f.things.map(t => [t.y * n + t.x, t])), hw = W / 2 / z + 80, hh = H / 2 / z + 120, diamond = (x: number, y: number, s = 1) => { const sx = (x - y) * TILE * COS, sy = (x + y) * TILE * COS * SQUASH; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + TILE * COS * s, sy + TILE * COS * SQUASH * s); c.lineTo(sx, sy + TILE * COS * SQUASH * 2 * s); c.lineTo(sx - TILE * COS * s, sy + TILE * COS * SQUASH * s); c.closePath(); };
        for (let q = 0; q < n * 2 - 1; q++) for (let x = Math.max(0, q - n + 1); x <= Math.min(q, n - 1); x++) {
            const y = q - x, i = y * n + x, sx = (x - y) * TILE * COS, sy = (x + y) * TILE * COS * SQUASH; if (Math.abs(sx - this.cam.x) > hw || Math.abs(sy - this.cam.y) > hh) continue; const t = f.tiles[i], land = f.lands[i];
            if (t === AIR) { diamond(x, y); c.strokeStyle = 'rgba(190,215,255,.16)'; c.lineWidth = 1; c.stroke(); continue; }
            if (t === WALL || t === CRACKED) { c.drawImage(lowWall(land, Math.floor(tileHash(x, y, 4) * 4) % tileSet(land).walls.length), sx - TILE_W / 2, sy - LOW - 0.75, TILE_W, TILE_H + LOW); if (t === CRACKED) { c.strokeStyle = '#ffd98a'; c.lineWidth = 3; c.beginPath(); c.moveTo(sx - 18, sy + 10 - LOW + 10); c.lineTo(sx - 4, sy + 24 - LOW); c.lineTo(sx - 9, sy + 34 - LOW); c.lineTo(sx + 14, sy + 44 - LOW); c.stroke(); } continue; }
            c.drawImage(tileSet(land).floors[Math.floor(tileHash(x, y, 2) * 8)], sx - TILE_W / 2, sy - 0.75, TILE_W, TILE_H); const h = f.hazards[i]; if (h) { diamond(x, y); c.globalAlpha = 0.72; c.fillStyle = ['', '#ff6a24', '#a9dcff', '#7cd04e', '#6a42d0'][h]; c.fill(); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.75)'; for (let b = 0; b < 3; b++) c.fillRect(sx - 14 + b * 13, sy + 22 + (b % 2) * 14, 5, 2.4); }
            if (t === DOOR) { c.fillStyle = '#6b4526'; c.strokeStyle = '#1a1010'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx - 30, sy + 32); c.lineTo(sx, sy + 46); c.lineTo(sx + 30, sy + 32); c.lineTo(sx + 30, sy + 4); c.lineTo(sx, sy - 10 + 28); c.lineTo(sx - 30, sy + 4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#ffd75a'; c.beginPath(); c.arc(sx, sy + 32, 5, 0, 7); c.fill(); }
            const o = things.get(i); if (o) { c.save(); c.translate(sx, sy + TILE * COS * SQUASH); this.thing(c, o); c.restore(); }
        }
        const show = (x: number, y: number) => { diamond(x, y); c.fillStyle = 'rgba(255,226,140,.3)'; c.fill(); c.strokeStyle = '#ffe28c'; c.lineWidth = 2; c.stroke(); };
        if (this.hover) { const [x, y] = this.hover; if (this.box) { const [a, b] = this.box; for (let v = Math.min(b, y); v <= Math.max(b, y); v++) for (let u = Math.min(a, x); u <= Math.max(a, x); u++) show(u, v); } else if (this.tool.k !== 'hand') { const r = this.tool.k === 'thing' || this.shape === 'fill' ? 1 : this.brush, o = Math.floor((r - 1) / 2); for (let b = 0; b < r; b++) for (let a = 0; a < r; a++) show(x - o + a, y - o + b); } }
    }
    private thing(c: C, o: Thing) {
        const t = 1.2, big = (s: string, size = 30) => { c.font = `${size}px sans-serif`; c.textAlign = 'center'; c.fillText(s, 0, 2); }, ring = (col: string) => { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(0, 0, 26, 15, 0, 0, 7); c.stroke(); };
        switch (o.kind) {
            case 'start': ring('#8dffb0'); big('🚶', 38); break; case 'stairs': c.fillStyle = '#05040c'; c.beginPath(); c.ellipse(0, 0, 30, 18, 0, 0, 7); c.fill(); ring('#8fb4ff'); big('⏬'); break;
            case 'chest': drawChest(c, false, false); break; case 'treasure': drawChest(c, true, false); break; case 'barrel': drawBarrel(c, false); break; case 'bomb': drawBarrel(c, true); break; case 'shrine': drawShrine(c, t, false); break; case 'fountain': drawFountain(c, t, false); break; case 'well': drawWell(c, t, false); break; case 'merchant': drawMerchant(c, t, false); break; case 'updraft': drawUpdraft(c, t); break; case 'sign': drawSign(c); break;
            case 'spikes': c.fillStyle = '#c3cad6'; for (let i = 0; i < 9; i++) { const u = -17 + (i % 3) * 17, v = -17 + Math.floor(i / 3) * 17, x = (u - v) * COS, y = (u + v) * COS * SQUASH; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x, y - 15); c.lineTo(x + 3, y); c.fill(); } break;
            case 'key': big('🔑'); break; case 'potion': big('🧪'); break; case 'gold': big('🪙'); break;
            case 'monster': { const m = ENEMY_DB[o.who!]; if (o.elite) ring('#ffb04a'); c.scale(m.size || 1, m.size || 1); drawMonster(c, m.look, pose(m.color)); break; }
            case 'guardian': { const m = BOSSES[Number(o.who)]; ring('#ff5a4a'); c.scale(1.9, 1.9); drawMonster(c, m.look, pose(m.color)); break; }
        }
    }

    // ── The panel ──────────────────────────────────────────────────────────
    private paint() {
        const { f } = this, b = $('ed-tools'), top = b.scrollTop; b.innerHTML = ''; document.querySelectorAll<HTMLElement>('#ed-tabs button').forEach(t => { t.classList.toggle('on', t.dataset.tab === this.tab); t.onclick = () => { this.tab = t.dataset.tab as any; audio.play('ui'); this.paint(); }; });
        const grid = (title: string, cls = '') => { const g = el('div', `ed-grid ${cls}`); if (title) b.append(el('h4', '', title)); b.append(g); return g; }, add = (g: HTMLElement, icon: string, name: string, tool: Tool, tip = '') => { const x = el('button', `ed-tool ${same(this.tool, tool) ? 'on' : ''}`, `<span>${icon}</span>${esc(name)}`); if (tip) x.title = tip; x.onclick = () => { this.tool = tool; audio.play('ui'); this.paint(); }; g.append(x); return x; };
        const modes = el('div', 'ed-modes'), mode = (label: string, on: boolean, run: () => void, tip: string) => { const x = button(label, () => { run(); audio.play('ui'); this.paint(); }, `pick ${on ? 'on' : ''}`); x.title = tip; modes.append(x); }; mode('✋ Move', this.tool.k === 'hand', () => { this.tool = { k: 'hand' }; }, 'Drag the map. The middle button or space does the same'); mode('🧽 Erase', this.tool.k === 'erase', () => { this.tool = { k: 'erase' }; }, 'So does the right button'); mode('▭ Box', this.shape === 'box', () => { this.shape = this.shape === 'box' ? 'draw' : 'box'; }, 'Drag out a rectangle'); mode('🪣 Fill', this.shape === 'fill', () => { this.shape = this.shape === 'fill' ? 'draw' : 'fill'; }, 'Fills everything that touches'); for (const r of [1, 2, 3, 5]) mode(String(r), this.brush === r && this.shape === 'draw', () => { this.brush = r; this.shape = 'draw'; }, `Brush ${r} wide`); b.append(modes);
        if (this.tab === 'ground') {
            const g = grid('Ground'); for (const [i, n, id, tip] of GROUND) add(g, i, n, { k: 'tile', id }, tip); const h = grid('Underfoot'); for (const [i, n, id] of HAZARDS) add(h, i, n, { k: 'hazard', id }); add(h, '🧹', 'Nothing', { k: 'hazard', id: 0 });
            const l = grid('What it looks like', 'lands'); for (const id of LANDS) { const x = el('button', `ed-tool land ${this.land === id ? 'on' : ''}`), p = el('canvas'); p.width = 92; p.height = 66; const k = p.getContext('2d')!; k.scale(0.96, 0.96); k.drawImage(tileSet(id).floors[1], 0, 2, TILE_W, TILE_H); x.append(p, document.createTextNode(BIOME_DB[id].name)); x.onclick = () => { this.land = id; if (!['tile', 'land'].includes(this.tool.k)) this.tool = { k: 'land' }; audio.play('ui'); this.paint(); }; l.append(x); } add(grid(''), '🎨', 'Repaint only', { k: 'land' }, 'Changes the look and leaves the shape alone');
        } else if (this.tab === 'things') { const g = grid(''); for (const [i, n, id, tip] of THINGS) add(g, i, n, { k: 'thing', id }, tip); }
        else {
            const row = el('label', 'ed-elite'), ch = el('input'); ch.type = 'checkbox'; ch.checked = this.elite; ch.onchange = () => { this.elite = ch.checked; }; row.append(ch, document.createTextNode(' Elite: bigger, meaner, better loot')); b.append(row); const g = grid('Monsters', 'beasts-pick'), face = (x: HTMLElement, look: string, color: string, s: number) => { const p = el('canvas'); p.width = 100; p.height = 92; const k = p.getContext('2d')!; k.translate(50, 84); k.scale(1.06 * s, 1.06 * s); drawMonster(k, look, pose(color)); x.querySelector('span')!.replaceWith(p); };
            for (const who of BEASTS) { const m = ENEMY_DB[who]; face(add(g, '', who, { k: 'thing', id: 'monster', who }), m.look, m.color, Math.min(1, 1.15 / (m.size || 1)) * Math.min(1.1, m.size || 1)); } const q = grid('Guardians. One to a floor, and it seals the stairs', 'beasts-pick'); for (const i of GUARDIANS) face(add(q, '', BOSSES[i].name, { k: 'thing', id: 'guardian', who: String(i) }, BOSSES[i].title), BOSSES[i].look, BOSSES[i].color, 0.9);
        } b.scrollTop = top;
        const s = $('ed-setup'); s.innerHTML = ''; const field = (label: string, x: HTMLElement) => { const l = el('label', '', `<span>${label}</span>`); l.append(x); s.append(l); }, text = (v: string, max: number, set: (v: string) => void) => { const i = el('input'); i.type = 'text'; i.value = v; i.maxLength = max; i.spellcheck = false; i.onchange = () => { set(i.value); this.keep(); }; return i; }, choose = (list: [string, string][], v: string, set: (v: string) => void) => { const x = el('select'); for (const [id, n] of list) { const o = el('option'); o.value = id; o.textContent = n; o.selected = id === v; x.append(o); } x.onchange = () => { set(x.value); audio.play('ui'); }; return x; };
        field('Name', text(f.name, LIMITS.name, v => { f.name = clean(v, LIMITS.name, 'A floor'); })); field('By', text(f.author, LIMITS.author, v => { f.author = clean(v, LIMITS.author, 'A dreamer'); })); field('Danger', choose(Array.from({ length: LIMITS.depth }, (_, i) => [String(i + 1), `Floor ${i + 1}`]), String(f.depth), v => { this.mark(); f.depth = Number(v); this.keep(); })); field('Sky', choose(Object.entries(WEATHERS).map(([k, w]) => [k, `${w.icon} ${w.name}`]), f.weather, v => { this.mark(); f.weather = v; this.keep(); })); field('Size', choose([24, 30, 36, 42, 48].concat([24, 30, 36, 42, 48].includes(f.size) ? [] : [f.size]).sort((x, y) => x - y).map(n => [String(n), `${n} × ${n}`]), String(f.size), v => this.scale(Number(v)))); field('Play as', choose(Object.values(CLASSES).map(c => [c.id, `${c.icon} ${c.name}`]), this.classId, v => { this.classId = v; }));
        const r = el('div', 'ed-row'); r.append(button('🎲 Dream one up', () => this.dream(), 'btn'), button('🧹 Clear', () => confirmBox('Clear the whole floor? You can still undo it.', 'Clear it', () => { this.mark(); this.f = { ...blankFloor(f.size), name: f.name, author: f.author, depth: f.depth, weather: f.weather }; this.changed(true); this.keep(); }), 'btn')); s.append(r); this.changed();
    }
    private scale(n: number) {
        this.mark(); const o = this.f, f = { ...blankFloor(n), name: o.name, author: o.author, depth: o.depth, weather: o.weather, things: [] as Thing[] }, d = Math.floor((n - o.size) / 2); f.tiles.fill(WALL); for (let y = 0; y < o.size; y++) for (let x = 0; x < o.size; x++) { const X = x + d, Y = y + d; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const i = Y * n + X, j = y * o.size + x; f.tiles[i] = o.tiles[j]; f.lands[i] = o.lands[j]; f.hazards[i] = o.hazards[j]; } f.things = o.things.map(t => ({ ...t, x: t.x + d, y: t.y + d })).filter(t => t.x >= 0 && t.y >= 0 && t.x < n && t.y < n); this.f = tidy(f); this.fit(); this.changed(true); this.keep();
    }
    /** Lets the dungeon draw one, so there is something to change. */
    private dream() {
        this.mark(); const o = this.f; for (let i = 0; i < 12; i++) { const f = fromLevel(new Level(o.depth, {}, false, 42), o.name); if (!f) break; f.author = o.author; const t = decode(encode(tidy(f))); if (!t || problems(t).length) continue; this.f = t; break; } audio.play('wish'); this.fit(); this.changed(true); this.keep();
    }

    // ── Keeping and sending ────────────────────────────────────────────────
    private share() {
        this.keep(); const box = $('ed-share'), b = $('ed-share-body'), { f } = this, code = encode(f), bad = problems(f); b.innerHTML = ''; box.hidden = false; const note = el('p', 'hint'), copy = async (t: string, from: HTMLTextAreaElement | HTMLInputElement) => { try { await navigator.clipboard.writeText(t); note.textContent = 'Copied.'; } catch { from.focus(); from.select(); note.textContent = 'Press copy on your keyboard: it is selected.'; } audio.play('ui'); };
        b.append(el('h4', '', 'Send it to somebody')); if (bad.length) b.append(el('p', 'bad', `It cannot be finished yet. ${esc(bad[0])}`)); const ta = el('textarea'); ta.readOnly = true; ta.value = code; ta.rows = 4; b.append(ta); const r = el('div', 'row'); r.append(button('Copy the code', () => void copy(code, ta), 'btn big'));
        // Inside another page the address is not ours to give out, so only the code is offered there.
        if (window.top === window && location.protocol.startsWith('http')) r.append(button('Copy a link', () => void copy(`${location.href.split('#')[0]}#floor=${code}`, ta), 'btn big')); b.append(r, note, el('p', 'hint', `${code.length.toLocaleString()} characters. Anybody with the game can paste it in below.`));
        const up = button('Hang it in the gallery', () => { up.disabled = true; note.textContent = 'Looking for a nail…'; void shareFloor(f).then(r => { up.disabled = false; audio.play(r === 'shared' || r === 'local' ? 'boon' : 'deny'); note.textContent = ({ shared: 'It is up. Everyone with the game can find it in the Gallery.', local: 'It is up, but there is no shared gallery here, so only you can see it. Send the code instead.', full: `You already have ${MOST} up. Take one down in the Gallery first.`, again: 'That one is already hanging there.', bad: 'It cannot be finished yet, so it cannot go up yet.', denied: 'You were not given permission to add to this gallery. It is in yours, and the code above works for anyone.', failed: 'The gallery did not answer. Try again in a moment.' } as const)[r]; }); }, 'btn big'); up.disabled = !!bad.length; r.append(up);
        b.append(el('h4', '', 'Open one you were sent')); const inp = el('textarea'); inp.rows = 2; inp.placeholder = 'Paste a code or a link here'; b.append(inp); const r2 = el('div', 'row'), why = el('p', 'bad'); r2.append(button('Open it', () => { const g = decode(inp.value); if (!g) { why.textContent = 'That is not a floor, or part of it is missing. Copy the whole line.'; audio.play('deny'); return; } this.mark(); this.f = g; this.id = null; box.hidden = true; this.fit(); this.changed(true); this.keep(); audio.play('boon'); this.say(`“${g.name}” by ${g.author}. Play it, or change it.`); }, 'btn big')); b.append(r2, why);
        b.append(el('h4', '', 'Your shelf')); const s = loadShelf(), list = el('div', 'deeds'), r3 = el('div', 'row'); r3.append(button('Put this floor on the shelf', () => { const q = loadShelf(), old = this.id ? q.mine.find(m => m.id === this.id) : null; if (old) Object.assign(old, { name: f.name, code }); else { this.id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; q.mine.unshift({ id: this.id, name: f.name, code }); q.mine = q.mine.slice(0, 40); } note.textContent = ''; if (saveShelf(q)) { audio.play('equip'); this.share(); } else { why.textContent = 'This browser will not keep anything. Copy the code somewhere safe instead.'; audio.play('deny'); } }, 'btn big')); b.append(r3);
        if (!s.mine.length) list.append(el('p', 'hint', 'Nothing here yet.')); for (const m of s.mine) { const d = el('div', `deed ${m.id === this.id ? 'has' : ''}`, `<div><b>${esc(m.name)}</b></div>`); d.append(button('Open', () => { const g = decode(m.code); if (!g) { audio.play('deny'); return; } this.mark(); this.f = g; this.id = m.id; box.hidden = true; this.fit(); this.changed(true); this.keep(); }), button('Throw away', () => confirmBox(`Throw away “${m.name}”?`, 'Throw it away', () => { const q = loadShelf(); q.mine = q.mine.filter(x => x.id !== m.id); saveShelf(q); this.share(); }))); list.append(d); } b.append(list);
    }
}
export const editor = new Editor();
