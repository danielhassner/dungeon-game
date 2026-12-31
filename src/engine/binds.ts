export const DEFAULT_BINDS: Record<string, string> = {
    moveUp: 'KeyW', moveDown: 'KeyS', moveLeft: 'KeyA', moveRight: 'KeyD',
    dash: 'ShiftLeft', interact: 'KeyE', heal: 'KeyH', mana: 'KeyG',
    inventory: 'Tab', map: 'KeyM', skills: 'KeyK', pause: 'Space', swap: 'KeyC',
    melee1: 'KeyQ', melee2: 'KeyF', melee3: 'KeyR', melee4: 'KeyV',
    spell1: 'Digit1', spell2: 'Digit2', spell3: 'Digit3', spell4: 'Digit4', spell5: 'Digit5', spell6: 'Digit6', spell7: 'Digit7', spell8: 'Digit8',
};
const KEY = 'dungeon_game_keybinds';
const LABELS: Record<string, string> = { ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`' };
export const keyLabel = (code: string) => LABELS[code] || code.replace(/^(Key|Digit)/, '');

export function loadBinds(): Record<string, string> {
    try { return { ...DEFAULT_BINDS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULT_BINDS }; }
}
export function saveBinds(b: Record<string, string>) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* storage unavailable */ } }
