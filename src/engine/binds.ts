export const DEFAULT_BINDS: Record<string, string> = {
    moveUp: 'KeyW', moveDown: 'KeyS', moveLeft: 'KeyA', moveRight: 'KeyD',
    dash: 'ShiftLeft', interact: 'KeyE', heal: 'KeyH', mana: 'KeyG',
    inventory: 'Tab', map: 'KeyM', skills: 'KeyK', pause: 'Space', swap: 'KeyC',
    ultimate: 'KeyT', hold: 'KeyZ', focus: 'KeyX', party: 'KeyB', chronicle: 'KeyN', photo: 'KeyP', mount: 'KeyY', letter: 'KeyL',
    melee1: 'KeyQ', melee2: 'KeyF', melee3: 'KeyR', melee4: 'KeyV',
    spell1: 'Digit1', spell2: 'Digit2', spell3: 'Digit3', spell4: 'Digit4', spell5: 'Digit5', spell6: 'Digit6', spell7: 'Digit7', spell8: 'Digit8',
};
const KEY = 'dungeon_game_keybinds';
const LABELS: Record<string, string> = { ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`' };
export const keyLabel = (code: string) => LABELS[code] || (code.startsWith('Unbound') ? 'None' : '') || code.replace(/^(Key|Digit)/, '');

export function loadBinds(): Record<string, string> {
    try {
        const mine = JSON.parse(localStorage.getItem(KEY) || '{}'), all = { ...DEFAULT_BINDS, ...mine };
        // An action added since you last changed your keys may want one you already use. Yours wins.
        for (const k in DEFAULT_BINDS) if (!(k in mine) && Object.values(mine).includes(DEFAULT_BINDS[k])) all[k] = 'Unbound' + k;
        return all;
    } catch { return { ...DEFAULT_BINDS }; }
}
export function saveBinds(b: Record<string, string>) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* storage unavailable */ } }
