import { CLASSES, TWISTS } from '../data/classes';
import { audio } from '../engine/Audio';
import { dailyFor, profile } from '../engine/profile';
import { fetchBoard, signAs, submit, type Board } from '../net/board';
import { cleanName } from '../net/score';
import { $, button, draggable, el } from './dom';

/** The daily leaderboard: everyone who walked the same floors today. Names come from strangers, so they are only ever written as text. */
const day = (back: number) => dailyFor(new Date(Date.now() - back * 864e5)).date, clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const span = (cls: string, text: string) => { const s = el('span', cls); s.textContent = text; return s; };

export function boardRows(b: Board) {
    const list = el('ol', 'board-list'); if (!b.entries.length) { list.append(el('p', 'hint', 'Nobody yet. The first name on the board could be yours.')); return list; }
    b.entries.forEach((e, i) => { const c = CLASSES[e.classId], r = el('li', `${i === b.me ? 'me' : ''} ${i < 3 ? `top${i + 1}` : ''}`); r.append(span('rank', ['🥇', '🥈', '🥉'][i] || String(i + 1)), span('who', `${c?.icon || '🧍'} ${e.name}`), span('far', `Floor ${e.floor}`), span('small', `${e.bosses} 👑 · ${e.kills} slain · ${clock(e.time)}`), span('score', e.score.toLocaleString())); list.append(r); }); return list;
}
export async function drawBoard(box: HTMLElement, date: string) {
    const token = box.dataset.want = `${date}:${Math.random()}`; box.replaceChildren(el('p', 'hint', 'Reading the board…')); const b = await fetchBoard(date); if (box.dataset.want !== token) return;
    box.replaceChildren(...(b.note ? [el('p', 'hint board-note', b.note)] : []), boardRows(b));
}
let ready = false, back = 0, onClose: (() => void) | null = null;
export const board = {
    get isOpen() { return !$('board-panel').hidden; },
    open(done?: () => void) { onClose = done || null; if (!ready) { ready = true; draggable($('board-panel')); $('close-board').onclick = () => board.close(); } back = 0; $('board-panel').hidden = false; this.draw(); },
    close() { $('board-panel').hidden = true; onClose?.(); },
    draw() {
        const b = $('board-body'), date = day(back), d = dailyFor(new Date(Date.now() - back * 864e5)), rows = el('div'), tabs = el('div', 'filters'); b.replaceChildren();
        ['Today', 'Yesterday', 'The day before'].forEach((n, i) => tabs.append(button(n, () => { back = i; audio.play('ui'); this.draw(); }, `chip ${i === back ? 'on' : ''}`)));
        const form = el('div', 'row board-name'), input = el('input', 'search'); input.type = 'text'; input.maxLength = 20; input.placeholder = 'Your name on the board'; input.value = profile.boardName; input.setAttribute('aria-label', 'Your name on the board');
        const sign = () => { if (!input.value.trim()) return; signAs(cleanName(input.value)); input.value = profile.boardName; audio.play('boon'); rows.replaceChildren(el('p', 'hint', 'Writing your name…')); void submit(day(0)).then(() => drawBoard(rows, date)); };
        input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') sign(); }; form.append(input, button(profile.boardName ? 'Change name' : 'Sign the board', sign, 'btn big'));
        b.append(tabs, el('p', '', `${CLASSES[d.classId].icon} <b>${CLASSES[d.classId].name}</b> · ${d.twists.map(t => `${TWISTS[t].icon} ${TWISTS[t].name}`).join(' + ')}`), form, el('p', 'hint', 'Everyone gets the same hero and the same floors. Only runs with a name are shared: that name, the class, and how far you got.'), rows); void drawBoard(rows, date);
    },
};
