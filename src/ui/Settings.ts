import { audio } from '../engine/Audio';
import { DEFAULT_BINDS, keyLabel, loadBinds, saveBinds } from '../engine/binds';
import type { Game } from '../engine/Game';
import { loadSettings, saveSettings } from '../engine/save';
import { $, draggable, el } from './dom';

const GROUPS: [string, [string, string][]][] = [
    ['Movement', [['moveUp', 'Move up'], ['moveDown', 'Move down'], ['moveLeft', 'Move left'], ['moveRight', 'Move right'], ['dash', 'Dodge'], ['mount', 'Ride or glide']]],
    ['Actions', [['interact', 'Interact'], ['heal', 'Drink healing potion'], ['mana', 'Drink mana elixir'], ['swap', 'Switch character'], ['pause', 'Pause'], ['ultimate', 'Ultimate']]],
    ['Companions', [['hold', 'Hold or follow'], ['focus', 'Focus on a monster'], ['party', 'Fellowship']]],
    ['Windows', [['inventory', 'Inventory'], ['map', 'Map'], ['skills', 'Skills and spellbook'], ['chronicle', 'Chronicle'], ['letter', 'Leave a letter'], ['photo', 'Photo mode']]],
    ['Melee abilities', [1, 2, 3, 4].map(n => [`melee${n}`, `Melee ability ${n}`])],
    ['Spells', [1, 2, 3, 4, 5, 6, 7, 8].map(n => [`spell${n}`, `Spell ${n}`])],
] as [string, [string, string][]][];
const NAMES = Object.fromEntries(GROUPS.flatMap(g => g[1]));

/** Key bindings and sound. Works on the home screen and in the middle of a game. */
class SettingsPanel {
    /** The action waiting for a key press, if any. */
    listening: string | null = null;
    game: Game | null = null;
    private binds = loadBinds(); private ready = false;

    get isOpen() { return !$('controls-panel').hidden; }
    open(game: Game | null) {
        this.game = game; this.binds = game ? game.keyBinds : loadBinds();
        this.setup(); this.draw(); $('controls-panel').hidden = false; game?.setPause('controls', true);
    }
    close() { this.listening = null; $('controls-panel').hidden = true; this.game?.setPause('controls', false); }

    private setup() {
        if (this.ready) return; this.ready = true;
        draggable($('controls-panel'));
        $('close-controls').onclick = () => this.close();
        $('reset-binds').onclick = () => { Object.assign(this.binds, DEFAULT_BINDS); saveBinds(this.binds); this.listening = null; this.draw('All keys are back to their defaults.'); this.game?.ui.keysChanged(); };
        // Runs before the game sees the key, so the new binding does not trigger itself.
        window.addEventListener('keydown', e => {
            if (!this.listening) return;
            e.preventDefault(); e.stopImmediatePropagation();
            if (e.code === 'Escape') { this.listening = null; this.draw('Unchanged.'); return; }
            const a = this.listening, other = Object.keys(this.binds).find(k => k !== a && this.binds[k] === e.code), old = this.binds[a];
            this.binds[a] = e.code; if (other) this.binds[other] = old;
            saveBinds(this.binds); this.listening = null;
            this.draw(other ? `${keyLabel(e.code)} was "${NAMES[other]}", so the two keys swapped places.` : `${NAMES[a]} is now ${keyLabel(e.code)}.`);
            this.game?.ui.keysChanged();
        }, true);

        const s = loadSettings(), box = $('settings-sliders');
        for (const [k, label] of [['master', 'Volume'], ['music', 'Music'], ['sfx', 'Effects']] as const) {
            const row = el('label', 'slider', `<span>${label}</span>`), i = el('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(s[k]);
            i.oninput = () => { s[k] = Number(i.value); Object.assign(audio.settings, { [k]: s[k] }); audio.applySettings(); saveSettings(s); };
            i.onchange = () => { audio.play('coin'); i.blur(); }; row.append(i); box.append(row);
        }
        for (const [k, label] of [['shake', 'Screen shake'], ['fancy', 'Mist, sky and glow (turn off if it runs slowly)'], ['tips', 'Tips the first time something comes up']] as const) {
            const row = el('label', 'slider', `<span>${label}</span>`), c = el('input'); c.type = 'checkbox'; c.checked = s[k];
            c.onchange = () => { s[k] = c.checked; saveSettings(s); if (this.game) { this.game.fx.shakeEnabled = s.shake; this.game.renderer.fancy = s.fancy; this.game.setAdvice(s.tips); } c.blur(); }; row.append(c); box.append(row);
        }
    }
    private draw(msg = 'Click a key to change it.') {
        $('bind-msg').textContent = msg;
        const list = $('bind-list'); list.innerHTML = '';
        for (const [title, rows] of GROUPS) {
            const g = el('section', '', `<h4>${title}</h4>`);
            for (const [a, name] of rows) {
                const r = el('div', 'bind', `<span>${name}</span>`), b = el('button', this.listening === a ? 'key listening' : 'key');
                b.textContent = this.listening === a ? 'Press a key' : keyLabel(this.binds[a]);
                b.onclick = () => { this.listening = a; this.draw(`Press the new key for "${name}", or Escape to cancel.`); };
                r.append(b); g.append(r);
            }
            list.append(g);
        }
        const m = el('section', '', '<h4>Mouse</h4>');
        for (const [n, k] of [['Attack', 'Left click'], ['Interact', 'Right click'], ['Zoom', 'Wheel']]) m.append(el('div', 'bind', `<span>${n}</span><span class="key fixed">${k}</span>`));
        list.append(m);
        const p = el('section', '', '<h4>Controller</h4>'); for (const [n, k] of [['Attack', 'RT or X'], ['Dodge', 'B'], ['Interact', 'A'], ['Ultimate', 'Y'], ['Spells', 'RB or LB + A B X Y'], ['Melee abilities', 'LT + A B X Y'], ['Potion, elixir', 'D-pad up, down'], ['Hold, focus', 'D-pad left, right'], ['Menu', 'Start'], ['Join as player two', 'View / Share']]) p.append(el('div', 'bind', `<span>${n}</span><span class="key fixed">${k}</span>`)); list.append(p);
    }
}
export const settings = new SettingsPanel();
