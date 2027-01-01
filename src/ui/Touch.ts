import type { Game } from '../engine/Game';
import { nearSky, rideKey, steed } from '../engine/glide';
import { unIso } from '../engine/iso';
import { $, el, setClass } from './dom';

/** On-screen stick and buttons. They appear the first time the screen is touched, and aiming becomes automatic. */
export class Touch {
    active = false;
    private stick: HTMLElement; private knob: HTMLElement; private use: HTMLElement; private pad: HTMLElement; private ride!: HTMLElement; private hit!: HTMLElement;
    private aim = { x: 1, y: 1 };
    constructor(private game: Game) {
        this.pad = el('div'); this.pad.id = 'touch'; this.stick = el('div', 'stick'); this.knob = el('i'); this.stick.append(this.knob);
        this.use = this.key('Use', 'use', () => { if (!game.ui.confirmLoot()) game.prompt?.run(); });
        this.pad.append(this.stick, this.use, this.key('Dodge', 'dodge', on => { game.input[on ? 'press' : 'lift'](game.keyBinds.dash); }), this.ride = this.key('Ride', 'ride', on => { if (on) rideKey(game); }), this.hit = this.key('⚔️', 'hit', on => { game.input.mouse.left = on; if (on) game.input.mouse.clicked = true; }));
        const view = $('game-view'); view.append(this.pad);
        if (matchMedia('(pointer: coarse)').matches) this.enable(); else addEventListener('touchstart', () => this.enable(), { once: true });
        const canvas = game.canvas; let id = -1, ox = 0, oy = 0;
        canvas.addEventListener('touchstart', e => { e.preventDefault(); if (id >= 0) return; const t = e.changedTouches[0]; id = t.identifier; ox = t.clientX; oy = t.clientY; this.stick.style.cssText = `left:${ox}px;top:${oy}px;opacity:1`; }, { passive: false });
        canvas.addEventListener('touchmove', e => {
            e.preventDefault(); const t = [...e.changedTouches].find(q => q.identifier === id); if (!t) return;
            const dx = t.clientX - ox, dy = t.clientY - oy, d = Math.hypot(dx, dy), k = Math.min(1, 46 / Math.max(d, 1)); this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
            const w = unIso(dx, dy), l = Math.hypot(w.x, w.y) || 1; game.input.stick = d > 9 ? { x: w.x / l, y: w.y / l } : null; if (d > 9) this.aim = { x: w.x / l, y: w.y / l };
        }, { passive: false });
        const end = (e: TouchEvent) => { if (![...e.changedTouches].some(q => q.identifier === id)) return; id = -1; game.input.stick = null; this.stick.style.cssText = ''; this.knob.style.transform = ''; };
        canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
    }
    private enable() { this.active = true; document.body.classList.add('touch'); }
    private key(label: string, cls: string, run: (on: boolean) => void) {
        const b = el('button', cls); b.textContent = label;
        b.addEventListener('touchstart', e => { e.preventDefault(); b.classList.add('down'); run(true); }, { passive: false });
        for (const ev of ['touchend', 'touchcancel'] as const) b.addEventListener(ev, e => { e.preventDefault(); b.classList.remove('down'); if (cls !== 'use') run(false); });
        return b;
    }
    /** Points at the nearest visible monster, or wherever you last walked. */
    target() {
        const { player: p, foes, level } = this.game; let best = null, min = 620;
        for (const e of foes) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < min && !e.disguised && level.lineOfSight(p.x, p.y, e.x, e.y)) { min = d; best = e; } }
        return best ? { x: best.x, y: best.y } : { x: p.x + this.aim.x * 180, y: p.y + this.aim.y * 180 };
    }
    update() { if (!this.active) return; const g = this.game, p = g.player, edge = nearSky(g.level, p.x, p.y); setClass(this.use, 'on', !!g.prompt); setClass(this.hit, 'fish', !!g.fishing); setClass(this.ride, 'on', !p.air && !g.fishing && !g.level.indoors && !g.trial?.ruin && (!g.lesson || g.lesson.step >= 8) && (edge || !!p.mounted || !!steed(g) && !g.inFight && !g.trial && !g.custom)); const t = edge && (p.mounted || !steed(g) || g.trial) ? 'Glide' : p.mounted ? 'Get off' : 'Ride'; if (this.ride.textContent !== t) this.ride.textContent = t; }
}
