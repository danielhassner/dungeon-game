import type { Game } from './Game';
import { unIso } from './iso';
import type { Controls, Player } from './Player';

/** Standard gamepad layout, the same numbering for Xbox, PlayStation and most others. */
export const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
const DEAD = 0.24;

/** One controller, with fresh presses worked out by comparing against the last frame. */
export class Pad {
    private now: boolean[] = []; private was: boolean[] = []; move = { x: 0, y: 0 }; look = { x: 0, y: 0 }; private aimAt = { x: 1, y: 1 };
    constructor(readonly index: number) {}
    read(p: Gamepad) {
        this.was = this.now; this.now = p.buttons.map(b => b.pressed || b.value > 0.4);
        const s = (x = 0, y = 0) => { const l = Math.hypot(x, y); return l < DEAD ? { x: 0, y: 0 } : { x: x / Math.max(1, l), y: y / Math.max(1, l) }; };
        this.move = s(p.axes[0], p.axes[1]); this.look = s(p.axes[2], p.axes[3]);
    }
    down(i: number) { return !!this.now[i]; }
    hit(i: number) { return !!this.now[i] && !this.was[i]; }
    get used() { return this.now.some(Boolean) || !!(this.move.x || this.move.y || this.look.x || this.look.y); }
    /** What this controller is asking a character to do. */
    controls(p: Player, g: Game): Controls {
        const m = this.move, l = this.look, dir = m.x || m.y ? unIso(m.x, m.y) : null, layer = this.down(BTN.rb) ? 1 : this.down(BTN.lb) ? 2 : this.down(BTN.lt) ? 3 : 0, face = [BTN.a, BTN.b, BTN.x, BTN.y].map(b => this.down(b));
        if (l.x || l.y) this.aimAt = unIso(l.x, l.y); else if (dir) this.aimAt = dir;
        const len = Math.hypot(this.aimAt.x, this.aimAt.y) || 1, free = { x: p.x + this.aimAt.x / len * 230, y: p.y + this.aimAt.y / len * 230 };
        return {
            dir, aim: g.assist(p, free, !(l.x || l.y)), dash: !layer && this.down(BTN.b), attack: this.down(BTN.rt) || (!layer && this.down(BTN.x)), ultimate: !layer && this.hit(BTN.y),
            spells: [0, 1, 2, 3, 4, 5, 6, 7].map(i => layer === (i < 4 ? 1 : 2) && face[i % 4]), melee: face.map(f => layer === 3 && f),
        };
    }
}

/** Every connected controller. The first drives you; press View (or Share) on one to join as player two. */
export class Pads {
    all = new Map<number, Pad>(); first: Pad | null = null; second: Pad | null = null; everUsed = false;
    poll() {
        const list = navigator.getGamepads ? [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected) : [];
        for (const p of list) { let q = this.all.get(p.index); if (!q) this.all.set(p.index, q = new Pad(p.index)); q.read(p); if (q !== this.second && q.used) { this.first = q; this.everUsed = true; } }
        for (const i of [...this.all.keys()]) if (!list.some(p => p.index === i)) { const q = this.all.get(i)!; this.all.delete(i); if (this.first === q) this.first = null; if (this.second === q) this.second = null; }
        return this.all.size > 0;
    }
    /** Two sets of controls folded into one, so the keyboard keeps working beside a controller. */
    static merge(a: Controls, b: Controls | null, useB: boolean): Controls {
        if (!b) return a;
        return { dir: b.dir || a.dir, aim: useB ? b.aim : a.aim, dash: a.dash || b.dash, attack: a.attack || b.attack, ultimate: a.ultimate || b.ultimate, spells: a.spells.map((s, i) => s || b.spells[i]), melee: a.melee.map((s, i) => s || b.melee[i]) };
    }
}
