import { ACHIEVEMENTS } from '../data/achievements';
import { FAMILIARS, PERKS } from '../data/classes';
import { bagText, LEGENDS, POWERS, setNeed, SETS } from '../data/powers';
import { PARTS, partOf, RECIPES } from '../data/crafting';
import { BOSSES, ENEMY_DB, MONSTER_NOTES } from '../data/world';
import { audio } from '../engine/Audio';
import type { Game } from '../engine/Game';
import { buyFamiliar, buyPerk, perkCost, profile } from '../engine/profile';
import { drawMonster } from '../render/sprites';
import { $, button, draggable, el, esc } from './dom';

/** What a monster leaves behind, and which recipes it knows. */
const craftHtml = (name: string, boss: boolean, n: number) => { const p = PARTS[partOf(name, boss)]; return `<p class="beast-craft"><span title="${esc(p.name)}">${p.icon} ${esc(p.name)}</span>${RECIPES.filter(r => r.beast === name).map(r => `<span class="${n >= r.kills! ? 'ok' : ''}">${n >= r.kills! ? `${r.icon} ${esc(r.name)}` : `❔ ${n}/${r.kills}`}</span>`).join('')}</p>`; };
type Page = 'bestiary' | 'deeds' | 'sets' | 'legends';
/** What you have seen, done and worn. Opens from the home screen and in the middle of a game. */
class Chronicle {
    private page: Page = 'bestiary'; private ready = false; private game: Game | null = null;
    get isOpen() { return !$('chronicle-panel').hidden; }
    open(game: Game | null) {
        this.game = game; if (!this.ready) { this.ready = true; draggable($('chronicle-panel')); $('close-chronicle').onclick = () => this.close(); document.querySelectorAll<HTMLElement>('#chronicle-tabs button').forEach(b => b.onclick = () => { this.page = b.dataset.tab as Page; audio.play('ui'); this.draw(); }); }
        $('chronicle-panel').hidden = false; game?.setPause('chronicle', true); this.draw();
    }
    close() { $('chronicle-panel').hidden = true; this.game?.setPause('chronicle', false); }
    private draw() {
        const b = $('chronicle-body'); b.innerHTML = ''; b.scrollTop = 0; document.querySelectorAll<HTMLElement>('#chronicle-tabs button').forEach(t => t.classList.toggle('on', t.dataset.tab === this.page)); this[this.page](b);
    }
    private bestiary(b: HTMLElement) {
        const beasts = [...Object.entries(ENEMY_DB).map(([n, d]) => ({ n, look: d.look, color: d.color, size: d.size || 1, note: MONSTER_NOTES[n] || '', boss: false })), ...BOSSES.map(o => ({ n: o.name, look: o.look, color: o.color, size: 1.35, note: `${o.title}. ${o.intro}`, boss: true }))], met = beasts.filter(x => profile.bestiary[x.n]).length;
        b.append(el('p', 'hint', `${met} of ${beasts.length} met. Slay something to learn about it.`)); const g = el('div', 'beasts'); b.append(g);
        for (const x of beasts) {
            const n = profile.bestiary[x.n] || 0, d = el('div', `beast ${n ? '' : 'unknown'} ${x.boss ? 'boss' : ''}`), c = el('canvas'); c.width = 180; c.height = 170; const k = c.getContext('2d')!, s = Math.min(2, 2.1 / Math.max(1, x.size * 0.95));
            k.setTransform(s * x.size * 0.95, 0, 0, s * x.size * 0.95, 90, 148); drawMonster(k, x.look, { t: 1.2, walk: 0, moving: false, swing: 0, wind: 0, color: x.color, flash: false, boss: false }); d.append(c, el('div', '', `<b>${n ? esc(x.n) : '???'}</b><small>${n ? `${n} slain` : 'Not met yet'}</small>${n ? `<p>${esc(x.note)}</p>${craftHtml(x.n, x.boss, n)}` : ''}`)); g.append(d);
        }
    }
    private deeds(b: HTMLElement) {
        b.append(el('p', 'hint', `${profile.achievements.length} of ${ACHIEVEMENTS.length} done. Each one pays embers.`)); const g = el('div', 'deeds'); b.append(g);
        for (const a of ACHIEVEMENTS) { const has = profile.achievements.includes(a.id); g.append(el('div', `deed ${has ? 'has' : ''}`, `<span>${a.icon}</span><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small></div><em>🔥 ${a.embers}</em>`)); }
    }
    private sets(b: HTMLElement) {
        b.append(el('p', 'hint', 'Pieces match by name, in any material. Wear two for a bonus and enough of them for the power.')); const p = this.game?.player, g = el('div', 'deeds'); b.append(g);
        for (const [k, s] of Object.entries(SETS)) { const n = p?.setCount[k] || 0; g.append(el('div', `deed ${n >= setNeed(k) ? 'has' : n >= 2 ? 'half' : ''}`, `<div><b>${esc(s.name)}${n ? ` · wearing ${n}` : ''}</b><small>2 pieces: ${bagText(s.two)}</small><small>${setNeed(k)} pieces: ${esc(POWERS[s.full])}</small></div>`)); }
    }
    private legends(b: HTMLElement) {
        b.append(el('p', 'hint', `${profile.legends.length} of ${Object.keys(LEGENDS).length} found. Guardians, rifts, imps and wells are the best places to look.`)); const g = el('div', 'deeds'); b.append(g);
        for (const [k, l] of Object.entries(LEGENDS)) { const has = profile.legends.includes(k); g.append(el('div', `deed ${has ? 'has' : ''}`, `<span>${has ? '✨' : '❔'}</span><div><b>${has ? esc(l.title) : 'Unknown legend'}</b><small>${has ? esc(POWERS[l.power]) : 'Equip it to write it down.'}</small></div>`)); }
    }
}
export const chronicle = new Chronicle();

/** Where embers are spent, between runs. */
export function openSanctum(done: () => void) {
    const box = $('sanctum-panel'), b = $('sanctum-body'); box.hidden = false; $('close-sanctum').onclick = () => { box.hidden = true; done(); };
    const draw = () => {
        b.innerHTML = ''; b.append(el('p', 'purse', `You carry <b>🔥 ${profile.embers}</b> embers. They come from new floors, elites, guardians, rifts and achievements.`));
        const grid = (title: string) => { const g = el('div', 'deeds'); b.append(el('h4', '', title), g); return g; }, a = grid('Lasting gifts');
        for (const p of Object.values(PERKS)) { const n = profile.perks[p.id] || 0, full = n >= p.max, d = el('div', `deed ${n ? 'has' : ''}`, `<span>${p.icon}</span><div><b>${esc(p.name)} ${'●'.repeat(n)}${'○'.repeat(p.max - n)}</b><small>${esc(p.desc)}</small></div>`), x = button(full ? 'Complete' : `🔥 ${perkCost(p.id)}`, () => { if (buyPerk(p.id)) { audio.play('boon'); draw(); } else audio.play('deny'); }); x.disabled = full || profile.embers < perkCost(p.id); d.append(x); a.append(d); }
        const f = grid('Familiars');
        for (const p of Object.values(FAMILIARS)) {
            const own = profile.familiars.includes(p.id), on = profile.familiar === p.id, d = el('div', `deed ${own ? 'has' : ''}`, `<span>${p.icon}</span><div><b>${esc(p.name)}</b><small>${esc(p.desc)}</small></div>`), x = button(own ? on ? 'With you' : 'Call' : `🔥 ${p.cost}`, () => { if (own) { profile.familiar = on ? null : p.id; audio.play('ui'); draw(); } else if (buyFamiliar(p.id)) { audio.play('boon'); draw(); } else audio.play('deny'); }); x.disabled = !own && profile.embers < p.cost; d.append(x); f.append(d);
        }
    };
    draw();
}
