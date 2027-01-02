import { AXES, traitOf, type Axis } from '../data/cases';
import { audio } from '../engine/Audio';
import { accuse, enough, evening } from '../engine/cases';
import type { Entity } from '../engine/entity';
import type { Game } from '../engine/Game';
import { drawVisitor } from '../render/evening';
import { button, confirmBox, el, esc } from './dom';

/** What you know, who was there, and who you have crossed out. */
const ASK: Record<Axis, [string, string]> = { step: ['👣', 'Look at where it was taken from'], carry: ['🧺', 'Follow the footprints'], hat: ['🎩', 'A neighbor saw them go past'], coat: ['🧥', 'Another neighbor was at the window'] };
export function openNotebook(g: Game, e: Entity) {
    const m = evening(g); if (!m) return; const b = g.ui.begin(e, 'notebook', m.m.case.name), again = () => openNotebook(g, e), clues = el('div', 'clues'); b.append(el('p', 'speech', `${esc(m.m.case.call)}<br>Missing: <b>${esc(m.m.case.what)}</b>.`), clues);
    for (const a of ['step', 'carry', 'hat', 'coat'] as Axis[]) { const f = m.found[a], t = a === 'coat' && m.m.blur.length > 1 ? m.m.blur.map(c => traitOf('coat', c).name).join(' or ') : traitOf(a, m.m.who[m.m.guilty].traits[a]).name; clues.append(el('div', `clue${f ? ' got' : ''}`, `<span>${ASK[a][0]}</span><div><b>${f ? esc(t[0].toUpperCase() + t.slice(1)) : '?'}</b><small>${f ? 'They had this' : ASK[a][1]}</small></div>`)); }
    const grid = el('div', 'faces'), sure = enough(m); b.append(grid);
    m.m.who.forEach((v, i) => {
        const c = el('div', `face${m.out[i] ? ' out' : ''}`), cv = el('canvas'); cv.width = 168; cv.height = 176; const x = cv.getContext('2d')!; x.translate(84, 164); x.scale(1.82, 1.82); drawVisitor(x, v, 1.2, false); c.append(cv, el('b', '', esc(v.name)), el('small', 'looks', AXES.map(a => `<span>${esc(traitOf(a, v.traits[a]).name.replace(/^an? /, '').replace(' on their boots', ''))}</span>`).join(' · ')), el('small', 'says', m.told[i] ? esc(v.says) : 'You have not asked yet.'));
        const r = el('div', 'row'); if (!m.done) { r.append(button(m.out[i] ? 'Put back' : 'Cross out', () => { m.out[i] = !m.out[i]; audio.play('ui'); again(); }, 'btn')); const q = button('It was you', () => confirmBox(`Say that it was ${v.name}?${m.tries ? ' This is your last go.' : ''}`, 'Say it', () => accuse(g, e, i)), 'btn'); q.disabled = !sure || m.out[i]; if (!sure) q.title = 'Find two clues first'; r.append(q); } c.append(r); grid.append(c);
    });
    b.append(el('p', 'hint', m.m.blur.length > 1 && m.found.coat ? 'One of your witnesses is not sure. Two people who were together will both say so. If one says it and the other does not, somebody is fibbing.' : sure ? 'Only one of them matches everything. If two stories do not agree, somebody is fibbing.' : 'Find at least two clues before you say a name out loud.'));
}
