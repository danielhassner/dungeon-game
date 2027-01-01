import { DISHES, larderItem, PLANTS, cook } from '../data/cooking';
import { petById, petPerk, STAGE_NAME, stageOf, GROWN } from '../data/pets';
import { bagText } from '../data/powers';
import { audio } from '../engine/Audio';
import type { Entity } from '../engine/entity';
import type { Game } from '../engine/Game';
import { fishIn, kitchen, serve, stored } from '../engine/kitchen';
import { bringAlong, canFeed, canPlay, feed, pets, play } from '../engine/pets';
import { saveProfile } from '../engine/profile';
import { drawFish } from '../render/isles';
import { drawPet } from '../render/pets';
import { button, el, esc } from './dom';
import type { UI } from './UI';

/** The pot, the larder and the recipe book. And, next door, whoever wants feeding. */
export class KitchenUI {
    private pot: string[] = [];
    constructor(private ui: UI) {}
    open(g: Game, e: Entity) { this.pot = []; this.draw(g, e); }
    private item(g: Game, id: string, run: () => void, n: number) {
        const q = larderItem(id), b = button('', run, 'larder-item'); if (q.fish) { const c = el('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d')!, f = fishIn(g).find(o => `fish:${o.id}` === id); x.translate(50, 33); x.scale(0.95, 0.95); if (f) drawFish(x, f, 0.4); b.append(c); } else b.append(el('span', 'big-ico', q.icon)); b.append(el('b', '', esc(q.name)), el('small', '', `× ${n}`)); b.style.borderColor = q.color; b.disabled = n <= 0; return b;
    }
    private draw(g: Game, e: Entity) {
        const b = this.ui.begin(e, 'kitchen', 'The Kitchen'), k = kitchen(g), left = (id: string) => stored(g, id) - this.pot.filter(p => p === id).length, go = () => this.draw(g, e);
        const top = el('div', 'pot-row'), slots = el('div', 'pot'); for (let i = 0; i < 3; i++) { const id = this.pot[i]; if (id) { const q = larderItem(id), s = button('', () => { this.pot.splice(i, 1); audio.play('ui'); go(); }, 'pot-slot full'); s.title = 'Take it out again'; s.append(el('span', 'big-ico', q.icon), el('small', '', esc(q.name))); slots.append(s); } else slots.append(el('div', 'pot-slot', '<span class="big-ico">·</span>')); }
        const r = cook(this.pot), seen = r && k.recipes.includes(r.id), full = this.pot.length === 3, say = el('div', 'pot-say', full ? r ? seen ? `<b>${r.icon} ${esc(r.name)}</b><small>${esc(r.gives)}</small>` : '<b>That smells like something</b><small>You do not know what yet</small>' : '<b>Hmm</b><small>It will be food. That is all anybody can promise</small>' : '<b>Three things in the pot</b><small>A meal helps everyone until the next guardian falls</small>');
        const fire = button('🔥 Cook it', () => { const pot = this.pot; this.pot = []; if (serve(g, pot)) go(); }, 'btn big'); fire.disabled = !full; top.append(slots, say, fire); b.append(top);
        if (g.meal) { const d = DISHES.find(o => o.id === g.meal); b.append(el('p', 'hint', `Right now: ${d ? `${d.icon} ${esc(d.name)}, ${esc(d.gives)}` : '🥘 Grey Stew, +12 health'}.`)); }
        const shelf = el('div', 'larder'), add = (id: string) => this.item(g, id, () => { if (this.pot.length < 3 && left(id) > 0) { this.pot.push(id); audio.play('pickup', 0.5); go(); } }, left(id)); b.append(el('h4', '', 'The larder'), shelf); for (const p of PLANTS) if (stored(g, p.id)) shelf.append(add(p.id)); for (const f of fishIn(g)) shelf.append(add(`fish:${f.id}`));
        if (!shelf.childElementCount) shelf.append(el('p', 'hint', 'Empty, apart from a spider who says it is his. Pick the glowing plants in the dungeon, ask at the Moon Garden, and keep a fish now and then.'));
        b.append(el('h4', '', `Recipes · ${k.recipes.length} of ${DISHES.length}`)); const book = el('div', 'deeds'); b.append(book);
        for (const d of DISHES) { const has = k.recipes.includes(d.id), need = d.needs.map(n => n === 'any' ? '🐟 any fish' : `${larderItem(n).icon} ${larderItem(n).name}`).join(' · '), row = el('div', `deed ${has ? 'has' : ''}`, `<span>${has ? d.icon : '❔'}</span><div><b>${has ? esc(d.name) : 'Somebody tore the corner off'}</b><small>${has ? `${esc(d.gives)}. ${esc(d.line)}` : `“${esc(d.riddle)}”`}</small>${has ? `<small class="ok">${need}</small>` : ''}</div>`); if (has) { const fill = this.fill(g, d.needs); if (fill) row.append(button('Fill the pot', () => { this.pot = fill; audio.play('pickup'); go(); })); } book.append(row); }
        b.append(button('Leave the kitchen', () => this.ui.close('interaction-panel')));
    }
    /** What you would use for a recipe, if you have it. The commonest fish goes in first. */
    private fill(g: Game, needs: string[]) { const have: Record<string, number> = { ...kitchen(g).larder }, out: string[] = []; for (const n of needs) { const id = n === 'any' ? Object.keys(have).filter(k => k.startsWith('fish:') && have[k] > 0).sort((a, b) => have[b] - have[a])[0] : n; if (!id || !(have[id] > 0)) return null; have[id]--; out.push(id); } return out; }

    // ── Somebody small ─────────────────────────────────────────────────────
    pet(g: Game, e: Entity) {
        const n = pets(g), p = n.pets[e.n]; if (!p) return; const k = petById(p.kind)!, s = stageOf(p.love), b = this.ui.begin(e, 'petting', p.name), again = () => this.pet(g, e), c = el('canvas', 'catch'); c.width = 640; c.height = 280; const x = c.getContext('2d')!, bg = x.createRadialGradient(320, 200, 20, 320, 160, 380); bg.addColorStop(0, '#5a4a7a'); bg.addColorStop(1, '#1a1430'); x.fillStyle = bg; x.fillRect(0, 0, 640, 280); x.translate(320, 236); x.scale(3.4, 3.4); drawPet(x, p.kind, 0.6, s, { face: 1, walk: 0, moving: false }); b.append(c);
        b.append(el('p', 'speech', `${esc(k.line)}`), el('p', 'hint', `${k.icon} ${esc(k.name)} · ${STAGE_NAME[s]}${s < 2 ? ` · ${GROWN[s + 1] - p.love} more ${GROWN[s + 1] - p.love === 1 ? 'heart' : 'hearts'} to grow` : ''}<br>Along with you: ${esc(bagText(petPerk(k, p.love)))}${s === 2 ? `. ${esc(k.does)}` : ''}`));
        const name = el('input'); name.type = 'text'; name.maxLength = 14; name.value = p.name; name.setAttribute('aria-label', 'Name'); name.onchange = () => { p.name = name.value.trim() || k.names[0]; e.name = p.name; if (g.buddy && n.along === e.n) g.buddy.name = p.name; if (!g.isSandbox) saveProfile(); again(); }; const call = el('label', 'seed-field', 'Name '); call.append(name); b.append(call);
        const row = el('div', 'row'), along = n.along === e.n; const toy = button(canPlay(g, p) ? '🧶 Play (+1 ♥)' : '🧶 Worn out for now', () => { if (play(g, e)) again(); }, 'btn big'); toy.disabled = !canPlay(g, p); row.append(toy, button(along ? '🏠 Stay home' : '🎒 Come with me', () => { bringAlong(g, e.n); this.ui.close('interaction-panel'); }, 'btn big')); b.append(row);
        b.append(el('h4', '', canFeed(g, p) ? 'Something to eat?' : 'Full, until the next guardian falls')); if (canFeed(g, p)) { const shelf = el('div', 'larder'); for (const q of PLANTS) if (stored(g, q.id)) { const i = this.item(g, q.id, () => { if (feed(g, e, q.id)) again(); }, stored(g, q.id)); if (k.loves === q.id) i.classList.add('loved'); shelf.append(i); } for (const f of fishIn(g)) shelf.append(this.item(g, `fish:${f.id}`, () => { if (feed(g, e, `fish:${f.id}`)) again(); }, stored(g, `fish:${f.id}`))); if (!shelf.childElementCount) shelf.append(el('p', 'hint', `The larder is empty. Its favorite is ${larderItem(k.loves).icon} ${esc(larderItem(k.loves).name)}.`)); b.append(shelf); }
        b.append(button('Goodbye for now', () => this.ui.close('interaction-panel')));
    }
}
