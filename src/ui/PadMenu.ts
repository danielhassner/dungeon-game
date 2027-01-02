import { BTN, type Pad } from '../engine/Pads';

/** Lets a controller move through whatever window is open: the stick or d-pad picks, A presses, B goes back. */
export class PadMenu {
    private cur: HTMLElement | null = null; private wait = 0; private brush = false; private last = '';
    private root() {
        const open = ['#confirm-box', '#epilogue', '#ed-sign', '#ed-share', '#editor', '#board-panel', '#gallery-panel', '#boon-screen', '#end-screen', '#controls-panel', '#chronicle-panel', '#sanctum-panel', '#interaction-panel', '#home-panel', '#inventory-panel', '#skill-tree-panel', '#party-panel', '#game-menu', '#color-picker-overlay', '#home-view'];
        return open.map(s => document.querySelector<HTMLElement>(s)).find(e => e && !e.hidden && e.getClientRects().length) || null;
    }
    clear() { this.cur?.classList.remove('pad-focus'); this.cur = null; this.brush = false; }
    private name(e: HTMLElement) { return e.title || e.textContent || ''; }
    private set(e: HTMLElement) { this.clear(); this.cur = e; this.last = this.name(e); e.classList.add('pad-focus'); e.scrollIntoView({ block: 'nearest' }); e.dispatchEvent(new MouseEvent('mouseenter', { clientX: e.getBoundingClientRect().right, clientY: e.getBoundingClientRect().top })); }
    update(p: Pad, dt: number, back: () => void) {
        const root = this.root(); if (!root) { this.clear(); return; }
        const all = [...root.querySelectorAll<HTMLElement>('button, select, canvas[tabindex], .ware, .item-slot, .boon-card')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && !(e as HTMLButtonElement).disabled && r.bottom > -400; }); if (!all.length) return;
        if (!this.cur || !all.includes(this.cur)) { this.set((this.cur && this.last && all.find(e => this.name(e) === this.last)) || all.find(e => e.matches('.boon-card, .primary, .big')) || all.find(e => !e.classList.contains('close-btn')) || all[0]); return; }
        // On paper the stick moves the brush, A paints, and B puts the brush down.
        if (this.brush) { if (p.hit(BTN.b)) { this.brush = false; return; } const say = (key: string) => this.cur!.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true })), wet = p.down(BTN.a), x = p.move.x + (+p.down(BTN.right) - +p.down(BTN.left)), y = p.move.y + (+p.down(BTN.down) - +p.down(BTN.up)); if (p.hit(BTN.a)) say(' '); this.wait -= dt; if (Math.hypot(x, y) < 0.4) { this.wait = 0; return; } if (this.wait > 0) return; this.wait = Math.hypot(x, y) > 0.9 ? 0.06 : 0.14; if (Math.abs(x) > 0.38) say(x > 0 ? 'ArrowRight' : 'ArrowLeft'); if (Math.abs(y) > 0.38) say(y > 0 ? 'ArrowDown' : 'ArrowUp'); if (wet) say('Drag'); return; }
        if (p.hit(BTN.b)) { back(); return; }
        // A list: A goes on to the next thing in it, X goes back.
        const s = this.cur; if (s instanceof HTMLSelectElement && (p.hit(BTN.a) || p.hit(BTN.x))) { const n = s.options.length, name = s.getAttribute('aria-label'); s.selectedIndex = (s.selectedIndex + (p.down(BTN.x) ? n - 1 : 1)) % n; s.dispatchEvent(new Event('change')); const again = [...root.querySelectorAll('select')].find(o => o.getAttribute('aria-label') === name); if (again) this.set(again); return; }
        if (p.hit(BTN.a)) { const c = this.cur; if (c instanceof HTMLCanvasElement) { this.brush = true; this.wait = 0; c.dispatchEvent(new KeyboardEvent('keydown', { key: 'Start' })); return; } c.click(); return; }
        this.wait -= dt; const x = p.move.x + (+p.down(BTN.right) - +p.down(BTN.left)), y = p.move.y + (+p.down(BTN.down) - +p.down(BTN.up));
        if (Math.hypot(x, y) < 0.5) { this.wait = 0; return; } if (this.wait > 0) return; this.wait = 0.19;
        const mid = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(this.cur), h = Math.abs(x) > Math.abs(y);
        let best: HTMLElement | null = null, min = Infinity;
        for (const e of all) { if (e === this.cur) continue; const [ex, ey] = mid(e), along = h ? (ex - cx) * Math.sign(x) : (ey - cy) * Math.sign(y), off = Math.abs(h ? ey - cy : ex - cx); if (along < 4) continue; const s = along + off * 2.2; if (s < min) { min = s; best = e; } }
        if (best) this.set(best);
    }
}
