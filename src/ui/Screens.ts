import { affordable, known, PARTS, RECIPES } from '../data/crafting';
import { evolutionsOf, masteryNeed, type AbilityKind } from '../data/evolutions';
import { FINALES } from '../data/finales';
import { PATH_KINDS, pathRisk, pathsTo, type Path } from '../data/paths';
import { nextBuilding, BUILDINGS } from '../data/town';
import { SEASONS, seasonOf, WEATHERS } from '../data/weather';
import { BIOME_DB, bossFor, isBossDepth } from '../data/world';
import { audio } from '../engine/Audio';
import { craft } from '../engine/craft';
import type { Entity } from '../engine/entity';
import { evolve, kindOf, ripe, shown } from '../engine/evolve';
import type { Game } from '../engine/Game';
import { TILE } from '../engine/iso';
import type { Player } from '../engine/Player';
import { dailyFor, profile } from '../engine/profile';
import { people, sendHome } from '../engine/town';
import { postcard } from '../render/realm';
import { drawBoard } from './Board';
import { $, button, el, esc } from './dom';
import { LAST_LINES } from '../data/endings';
import type { Standing } from '../engine/ending';
import { drawChild } from '../render/steeds';
import { weapon } from '../render/sprites';
import type { UI } from './UI';

/** The bigger windows: forks in the road, evolutions, the workbench, and what the town's buildings show you. */
interface Card { html: string; color: string; cls?: string; top?: HTMLElement; pick: () => void; }
/** Fills the screen with cards. Number keys pick one. */
function deal(ui: UI, g: Game, title: string, line: string, color: string, cards: Card[], actions: { label: string; run: () => void }[]) {
    ui.closeAll(); ui.choosing = true; g.setPause('boons', true); const box = $('boon-cards'), act = $('boon-actions'); $('boon-screen').hidden = false; $('boon-screen').querySelector('h2')!.textContent = title; $('boon-line').textContent = line; $('boon-line').style.color = color; box.innerHTML = act.innerHTML = '';
    const done = (run: () => void) => { if (!ui.choosing) return; removeEventListener('keydown', key, true); ui.choosing = false; $('boon-screen').hidden = true; g.setPause('boons', false); run(); };
    const key = (e: KeyboardEvent) => { const c = /^Digit\d$/.test(e.code) ? box.children[Number(e.code.slice(5)) - 1] as HTMLElement : null; if (c) { e.preventDefault(); e.stopImmediatePropagation(); c.click(); } else if (e.code === 'Escape' && act.firstChild) { e.preventDefault(); e.stopImmediatePropagation(); (act.lastChild as HTMLElement).click(); } };
    cards.forEach((c, i) => { const b = el('button', `boon-card ${c.cls || ''}`, `${c.html}<kbd>${i + 1}</kbd>`); if (c.top) b.prepend(c.top); b.style.setProperty('--c', c.color); b.style.animationDelay = `${i * 0.09}s`; b.onclick = () => done(c.pick); box.append(b); });
    actions.forEach(a => act.append(button(a.label, () => done(a.run), 'menu-btn quiet'))); addEventListener('keydown', key, true);
}
const pips = (icon: string, n: number) => `<span class="pips">${icon.repeat(n)}<i>${icon.repeat(3 - n)}</i></span>`, RISK = ['Calm', 'Some danger', 'Dangerous', 'Deadly'];

export function openPaths(ui: UI, g: Game, d: number, list: Path[], go: (p: Path) => void) {
    const s = seasonOf(d), boss = isBossDepth(d) ? bossFor(d) : null; audio.play('stairs');
    deal(ui, g, 'THE WAY FORKS', `Floor ${d} · ${s.icon} ${s.name}. ${boss ? `Every road leads to ${boss.name}.` : s.desc}`, s.color, list.map(p => {
        const k = PATH_KINDS[p.kind], w = WEATHERS[p.weather], b = BIOME_DB[p.biome], risk = pathRisk(p);
        return { color: b.accent, cls: 'path-card', top: postcard(p.biome, p.weather, d, 520, 330), pick: () => go(p), html: `<b>${esc(p.name)}</b><em>${k.icon} ${esc(b.name)}</em><div class="path-lines"><p class="good">${esc(k.good)}</p><p class="bad">${esc(k.bad)}</p><p>${w.icon} <strong>${esc(w.name)}.</strong> ${esc(w.desc)}</p></div><small title="${RISK[risk]}">${pips('💀', risk)}${pips('🎁', k.gift)}</small>` };
    }), [{ label: 'Not yet', run: () => audio.play('ui') }]);
}
export function openEvolution(ui: UI, g: Game, p: Player, id: string) {
    const kind = kindOf(id), b = shown(p, kind, id); audio.play('wish');
    deal(ui, g, `${b.base.name.toUpperCase()} WANTS TO CHANGE`, `${p.name} has used it ${p.mastery[id]} times. It has been paying attention.`, b.color, evolutionsOf(kind, id).map(e => ({ color: e.color || b.color, cls: 'evo-card', pick: () => evolve(g, p, kind, id, e.id), html: `<i class="halo"></i><span class="glyph">${e.icon}</span><em>${b.base.icon} ${esc(b.base.name)} becomes</em><b>${esc(e.name)}</b><p>${esc(e.desc)}</p>` })), [{ label: 'Ask me later', run: () => { g.evoLater.add(id); g.ui.toast('It can wait', '', 'Open the spellbook when you have decided'); } }]);
}
/** What an ability is growing towards, for tooltips. */
export function masteryHtml(p: Player, kind: AbilityKind, id: string) {
    const s = shown(p, kind, id); if (s.evo) return `<p class="tt-legend">✨ Evolved from ${esc(s.base.name)}</p>`; if (!evolutionsOf(kind, id).length) return '';
    const n = p.mastery[id] || 0, m = masteryNeed(kind, id); return n >= m ? '<p class="tt-legend">✨ Ready to evolve</p>' : `<p class="tt-note">Used ${n} of ${m} times. After that it evolves.</p>`;
}
/** Buttons in the spellbook for abilities that are waiting for a decision. */
export function ripeRow(ui: UI, g: Game, p: Player) { const list = ripe(p); if (!list.length) return null; const r = el('div', 'row ripe'); list.forEach(id => r.append(button(`✨ Evolve ${shown(p, kindOf(id), id).name}`, () => { g.evoLater.delete(id); openEvolution(ui, g, p, id); }, 'btn big'))); return r; }

/** What to do with the one who was lost first. */
export function openVerdict(ui: UI, g: Game, s: Standing, done: (id: string) => void) {
    const hand = s.dawn ? 'dawn' : s.hand ? 'light' : 'nobody', pic = (paint: (c: CanvasRenderingContext2D) => void) => { const c = el('canvas'); c.width = 300; c.height = 210; const k = c.getContext('2d')!; k.translate(150, 186); paint(k); return c; }; audio.play('wish');
    deal(ui, g, 'IT LOOKS AT YOUR HANDS', s.hand ? LAST_LINES.down : LAST_LINES.alone, '#c9cfff', [
        { color: '#ffcf8a', cls: 'end-card', top: pic(c => { c.scale(3.4, 3.4); drawChild(c, 1, 0, false, s.hand); }), pick: () => done(hand), html: `<b>Hold out your hand</b><p>${s.dawn ? 'Everybody behind you is already holding out theirs.' : s.hand ? `${s.folk} people brought lamps. It might be enough.` : 'It is looking for somebody who is not there.'}</p>` },
        { color: '#e0705a', cls: 'end-card', top: pic(c => { c.translate(-46, -52); c.rotate(-0.7); c.scale(3.2, 3.2); weapon(c, 'sword', '#dfe4ee'); }), pick: () => done('blade'), html: '<b>Finish it</b><p>Nobody would ever be lost down here again. That is what you would tell them.</p>' },
        { color: '#a57aff', cls: 'end-card', top: pic(c => { c.fillStyle = '#5f5288'; c.strokeStyle = '#17101c'; c.lineWidth = 4; for (const [x, y, w, h] of [[-38, -138, 76, 92], [-44, -56, 88, 18], [-42, -38, 13, 40], [29, -38, 13, 40]]) { c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); } }), pick: () => done('keeper'), html: '<b>Sit down in the chair</b><p>It can go. Somebody has to stay and mind the walls.</p>' },
    ], []);
}

// ── The workbench ──────────────────────────────────────────────────────────
export function openWorkbench(ui: UI, g: Game, e: Entity, back?: () => void) { ui.begin(e, 'forge', 'The workbench'); drawBench(ui, g, e, back); }
function drawBench(ui: UI, g: Game, e: Entity, back?: () => void) {
    const b = $('int-body'), top = b.scrollTop; b.innerHTML = ''; const free = g.rich, have = Object.values(PARTS).filter(p => g.parts[p.id]);
    const pouch = el('div', 'pouch'); if (free) pouch.append(el('span', '', 'Sandbox: everything is free')); else if (!have.length) pouch.append(el('span', '', 'Your pouch is empty. Monsters leave parts behind, elites always do.')); have.forEach(p => { const s = el('span', '', `${p.icon} ${esc(p.name)} <b>${g.parts[p.id]}</b>`); s.style.setProperty('--c', p.color); s.title = p.from.length ? `From ${p.from.join(', ')}` : 'From guardians'; pouch.append(s); });
    const list = el('div', 'recipes'), sorted = [...RECIPES].sort((x, y) => rank(y) - rank(x)); function rank(r: typeof RECIPES[number]) { return known(r, profile.bestiary, free) ? affordable(r, g.parts) || free ? 2 : 1 : 0; }
    for (const r of sorted) {
        const k = rank(r), needs = Object.entries(r.needs).map(([id, n]) => `<span class="${free || (g.parts[id] || 0) >= n ? 'ok' : 'no'}" title="${esc(PARTS[id].name)}${PARTS[id].from.length ? `: from ${esc(PARTS[id].from.join(', '))}` : ': from guardians'}">${PARTS[id].icon} ${free ? n : `${g.parts[id] || 0}/${n}`}</span>`).join('');
        const row = el('div', `recipe ${k ? '' : 'unknown'}`, k ? `<i>${r.icon}</i><div><b>${esc(r.name)}${r.count && r.count > 1 ? ` ×${r.count}` : ''}</b><small>${esc(r.desc)}</small><p>${needs}</p></div>` : `<i>❔</i><div><b>Unknown recipe</b><small>${esc(r.beast!)} would know. Slain ${profile.bestiary[r.beast!] || 0} of ${r.kills}.</small></div>`);
        if (k) { const x = button('Craft', () => { if (craft(g, r)) drawBench(ui, g, e, back); }, 'btn big'); x.disabled = k < 2; row.append(x); } list.append(row);
    }
    const foot = el('div', 'row'); foot.append(button('Temper and reforge', () => { ui.begin(e, 'forge', 'The forge'); ui.drawForge(e, () => openWorkbench(ui, g, e, back)); }, 'btn')); if (back) foot.append(button('Back', back)); b.append(pouch, list, foot); b.scrollTop = top;
}

// ── In town ────────────────────────────────────────────────────────────────
export function openObservatory(ui: UI, g: Game, e: Entity) {
    const b = ui.begin(e, 'sky' as any, 'The Observatory'), d = g.currentDepth, now = seasonOf(d + 1), ring = el('div', 'seasons'); b.append(el('p', 'speech', 'The lens turns on its own, slowly, toward the floors you have not walked yet.'));
    SEASONS.forEach(s => ring.append(el('div', s === now ? 'on' : '', `<span>${s.icon}</span><b>${s.name}</b><small>${esc(s.desc)}</small>`))); b.append(ring);
    for (let i = 1; i <= 3; i++) { const box = el('div', 'forecast'), boss = isBossDepth(d + i) ? bossFor(d + i) : null; box.append(el('h4', '', `Floor ${d + i} ${seasonOf(d + i).icon}${boss ? ` · 👑 ${esc(boss.name)}` : ''}`)); pathsTo(g.seed, d + i).forEach(p => box.append(el('div', '', `${PATH_KINDS[p.kind].icon} <b>${esc(p.name)}</b> <span title="${esc(WEATHERS[p.weather].desc)}">${WEATHERS[p.weather].icon} ${WEATHERS[p.weather].name}</span> ${pips('💀', pathRisk(p))}`))); b.append(box); }
    const rows = el('div'); b.append(el('h4', '', 'Today’s daily dungeon'), rows); void drawBoard(rows, dailyFor().date);
}
export function openLibrary(ui: UI, g: Game, e: Entity) {
    const b = ui.begin(e, 'forge', 'Library of Second Thoughts'), draw = () => {
        b.innerHTML = ''; b.append(el('p', 'speech', 'Every book here is about something you could have done differently. The librarian lets you try.')); let any = false;
        for (const p of g.roster) for (const id of Object.keys(p.evolved)) {
            const kind = kindOf(id), s = shown(p, kind, id), other = evolutionsOf(kind, id).find(o => o.id !== p.evolved[id]); if (!s.evo || !other) continue; any = true;
            const row = el('div', 'recipe', `<i>${s.icon}</i><div><b>${esc(s.name)}</b><small>${esc(p.name)}: ${esc(s.desc)}</small><p><span>${other.icon} ${esc(other.name)}: ${esc(other.desc)}</span></p></div>`); row.append(button('Rewrite', () => { p.evolved[id] = other.id; audio.play('wish'); g.fx.burst('level', p.x, p.y, other.color || s.color, 1); draw(); }, 'btn big')); b.append(row);
        }
        const wait = ripeRow(ui, g, g.player); if (wait) b.append(wait); if (!any && !wait) b.append(el('p', 'hint', 'Nothing of yours has evolved yet. Use an ability often enough and it will.'));
    }; draw();
}
export function openStatue(ui: UI, g: Game, e: Entity) { const f = FINALES[e.role]; ui.openChoice(e, f?.title || 'A statue', f?.won || '', [{ label: 'Lay a flower', run: () => { g.fx.spray(e.x, e.y, '#ffb3e2', 18, 160); audio.play('star'); } }]); }
export function openLost(ui: UI, g: Game, e: Entity) {
    const n = people(g).length, next = nextBuilding(n), b = BUILDINGS.find(o => o.at === n + 1), foes = g.foes.some(o => o.awake && Math.hypot(o.x - e.x, o.y - e.y) < 9 * TILE);
    if (foes) { g.log(`${e.name} will not move with monsters this close.`); g.fx.text(e.x, e.y, 'Not while they are here!', '#ffe0b0', 14, 90); audio.play('deny'); return; }
    ui.openChoice(e, `${e.name}, ${e.trade}`, `${e.text} ${b ? `(With one more pair of hands, Lanternrest could build ${b.name}.)` : next ? `(${next.name} needs ${next.at - n} more people.)` : ''}`, [{ label: '🏮 Show them the way to Lanternrest', run: () => sendHome(g, e) }, { label: 'Stay hidden. I will come back.', run: () => 0 }]);
}
