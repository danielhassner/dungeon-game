import { BIOME_DB } from '../data/world';
import { LANDMARKS } from '../data/depths';
import { ACHIEVEMENTS } from '../data/achievements';
import { FAMILIARS, PERKS } from '../data/classes';
import { bagText, LEGENDS, POWERS, setNeed, SETS } from '../data/powers';
import { PARTS, partOf, RECIPES } from '../data/crafting';
import { BOSSES, ENEMY_DB, MONSTER_NOTES } from '../data/world';
import { audio } from '../engine/Audio';
import type { Game } from '../engine/Game';
import { buyFamiliar, buyPerk, perkCost, profile } from '../engine/profile';
import { drawHero, drawMonster } from '../render/sprites';
import { DAWN_NEEDS, ENDINGS, HAND_NEEDS } from '../data/endings';
import { SONGS } from '../data/music';
import { REGARD, RIVALS } from '../data/rivals';
import { standing } from '../engine/ending';
import { COURSES, FISH, MEDALS, PIECES, RUINS } from '../data/isles';
import { GUIDE } from '../data/guide';
import { DISHES } from '../data/cooking';
import { FESTIVALS } from '../data/festivals';
import { GIANTS } from '../data/giants';
import { PAINTINGS } from '../data/paintings';
import { PETS, STAGE_NAME, stageOf } from '../data/pets';
import { LANDS } from '../data/ship';
import { CASES } from '../data/cases';
import { pieceById } from '../data/camps';
import { GULL } from '../data/pirates';
import { BRIEF_MEDALS, briefMedal, mmss } from '../engine/brief';
import { postPage } from './Letters';
import { keyLabel, loadBinds } from '../engine/binds';
import { drawFish } from '../render/isles';
import { $, button, draggable, el, esc } from './dom';

/** What a monster leaves behind, and which recipes it knows. */
const craftHtml = (name: string, boss: boolean, n: number) => { const p = PARTS[partOf(name, boss)]; return `<p class="beast-craft"><span title="${esc(p.name)}">${p.icon} ${esc(p.name)}</span>${RECIPES.filter(r => r.beast === name).map(r => `<span class="${n >= r.kills! ? 'ok' : ''}">${n >= r.kills! ? `${r.icon} ${esc(r.name)}` : `❔ ${n}/${r.kills}`}</span>`).join('')}</p>`; };
type Page = 'guide' | 'fish' | 'bestiary' | 'deeds' | 'sets' | 'legends' | 'rivals' | 'endings' | 'music' | 'beyond' | 'post';
/** What you have seen, done and worn. Opens from the home screen and in the middle of a game. */
class Chronicle {
    private page: Page = 'bestiary'; private ready = false; private game: Game | null = null;
    get isOpen() { return !$('chronicle-panel').hidden; }
    open(game: Game | null) {
        this.game = game; if (!this.ready) { this.ready = true; draggable($('chronicle-panel')); $('close-chronicle').onclick = () => this.close(); document.querySelectorAll<HTMLElement>('#chronicle-tabs button').forEach(b => b.onclick = () => { this.page = b.dataset.tab as Page; audio.play('ui'); this.draw(); }); }
        $('chronicle-panel').hidden = false; game?.setPause('chronicle', true); this.draw();
    }
    close() { if (this.playing) { this.playing = null; audio.setTheme(this.game ? null : 'title', 1); this.game?.updateMood(); } $('chronicle-panel').hidden = true; this.game?.setPause('chronicle', false); }
    private draw() {
        const b = $('chronicle-body'); b.innerHTML = ''; b.scrollTop = 0; document.querySelectorAll<HTMLElement>('#chronicle-tabs button').forEach(t => t.classList.toggle('on', t.dataset.tab === this.page)); this[this.page](b);
    }
    private guide(b: HTMLElement) {
        const k = this.game?.keyBinds || loadBinds(), fill = (t: string) => esc(t).replace(/\{(\w+)\}/g, (_, a) => `<kbd>${esc(keyLabel(k[a]))}</kbd>`); b.append(el('p', 'hint', 'Everything worth knowing, in no hurry. You can also play the first lesson again when you start a new adventure.'));
        for (const s of GUIDE) { const d = el('details', 'guide', `<summary>${s.icon} ${esc(s.title)}</summary><dl>${s.rows.map(([a, t]) => `<dt>${esc(a)}</dt><dd>${fill(t)}</dd>`).join('')}</dl>`); d.open = s === GUIDE[0]; b.append(d); }
    }
    private fish(b: HTMLElement) {
        const s = profile.sky, n = Object.keys(s.fish).length; b.append(el('p', 'hint', `${n} of ${FISH.length} kinds of fish. Cast from any jetty: around Lanternrest, and on islands in the sky.`)); const g = el('div', 'beasts'); b.append(g);
        for (const f of FISH) { const q = s.fish[f.id], d = el('div', `beast ${q ? '' : 'unknown'}`), c = el('canvas'); c.width = 180; c.height = 110; const x = c.getContext('2d')!; x.translate(92, 58); x.scale(1.45, 1.45); drawFish(x, f, 0.4); d.append(c, el('div', '', `<b>${q ? esc(f.name) : '???'}</b><small>${q ? `${q.n} caught · biggest ${f.size[1] > 110 && q.best >= 100 ? `${(q.best / 100).toFixed(2)} m` : `${q.best} cm`}` : esc(f.where)}</small>${q ? `<p>${esc(f.line)}</p>` : ''}`)); g.append(d); }
        b.append(el('h4', '', 'The Wind Post')); const r = el('div', 'deeds'); b.append(r); for (const c of COURSES) { const m = s.medals[c.id] || 0, t = s.times[c.id]; r.append(el('div', `deed ${m ? 'has' : ''}`, `<span>${m ? MEDALS[m] : c.icon}</span><div><b>${esc(c.name)}${t ? ` · ${t.toFixed(1)} s` : ''}</b><small>${esc(c.desc)}</small></div>`)); }
        b.append(el('h4', '', 'The map')); const k = el('div', 'deeds'); b.append(k); RUINS.forEach((o, i) => { const open = s.map >= (i + 1) * PIECES, lit = s.ruins.includes(o.id), have = Math.max(0, Math.min(PIECES, s.map - i * PIECES)); k.append(el('div', `deed ${lit ? 'has' : open ? 'half' : ''}`, `<span>${open ? o.icon : '🧩'}</span><div><b>${open ? esc(o.name) : `${have} of ${PIECES} pieces`}</b><small>${lit ? `${esc(o.prize)}. ${esc(o.gives)}` : open ? 'Waiting, off the far side of Lanternrest.' : 'Bottles on the line, races won, and Captain Merrow.'}</small></div>`)); });
    }
    private bestiary(b: HTMLElement) {
        const beasts = [...Object.entries(ENEMY_DB).map(([n, d]) => ({ n, look: d.look, color: d.color, size: d.size || 1, note: MONSTER_NOTES[n] || '', boss: false })), ...BOSSES.filter(o => !o.look.startsWith('rival:')).map(o => ({ n: o.name, look: o.look, color: o.color, size: 1.35, note: `${o.title}. ${o.intro}`, boss: true }))], met = beasts.filter(x => profile.bestiary[x.n]).length;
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
    private rivals(b: HTMLElement) {
        b.append(el('p', 'hint', 'Four other people are in the dungeon. You will meet one of them in every adventure. Race them, duel them, help them, and see what happens.')); const g = el('div', 'rival-list'); b.append(g);
        for (const r of RIVALS) { const k = profile.rivals[r.id], d = el('div', `rival ${k?.met ? '' : 'unknown'}`), c = el('canvas'); c.width = 170; c.height = 190; const x = c.getContext('2d')!; x.translate(85, 172); x.scale(1.85, 1.85); drawHero(x, { t: 1.2, walk: 0, moving: false, swing: 0, wind: 0, color: r.color, flash: false, boss: false }, { role: '', classId: r.classId, armor: r.armor, weapon: r.weapon, weaponColor: r.weaponColor, helm: false }, 0, false, false); const n = k?.friend ? 5 : Math.min(4, k?.regard || 0); d.style.setProperty('--c', r.color); d.append(c, el('div', '', k?.met ? `<b>${esc(r.full)}</b><small>${esc(r.tag)}</small><span class="hearts">${'♥'.repeat(Math.min(5, k.regard))}<i>${'♥'.repeat(5 - Math.min(5, k.regard))}</i></span><small>${k.friend ? 'Lives in Lanternrest. Comes when it matters' : REGARD[n]}${k.duels ? ` · beaten in ${k.duels} duel${k.duels > 1 ? 's' : ''}` : ''}</small>` : '<b>???</b><small>You have not met yet</small>')); g.append(d); }
    }
    private endings(b: HTMLElement) {
        const s = standing(this.game), need = (ok: boolean, t: string) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '·'} ${t}</span>`; b.append(el('p', 'hint', 'Beneath the twelfth floor there is one more door. What happens behind it depends on who you have brought home.')); const g = el('div', 'endings'); b.append(g);
        for (const e of Object.values(ENDINGS)) { const has = profile.endings.includes(e.id), d = el('div', `ending ${has ? 'has' : ''}`, `<span>${has ? e.icon : '❔'}</span><div><b>${has ? esc(e.name) : 'Not seen yet'}</b><small>${esc(e.hint)}</small>${e.id === 'dawn' ? `<p class="needs">${need(s.folk >= DAWN_NEEDS.folk, `${Math.min(s.folk, DAWN_NEEDS.folk)} of ${DAWN_NEEDS.folk} people home`)}${need(s.heroes.length >= DAWN_NEEDS.heroes, 'One companion’s story finished')}${need(s.friends >= DAWN_NEEDS.friends, 'One rival who became a friend')}</p>` : e.id === 'light' ? `<p class="needs">${need(s.hand, `${Math.min(s.folk, HAND_NEEDS)} of ${HAND_NEEDS} people home`)}</p>` : ''}</div>`); d.style.setProperty('--c', e.color); g.append(d); }
    }
    private post(b: HTMLElement) { postPage(b); }
    private beyond(b: HTMLElement) {
        const part = (title: string, note: string) => { b.append(el('h4', '', title)); if (note) b.append(el('p', 'hint', note)); const g = el('div', 'deeds'); b.append(g); return (has: boolean, icon: string, name: string, text: string) => g.append(el('div', `deed ${has ? 'has' : ''}`, `<span>${has ? icon : '❔'}</span><div><b>${esc(has ? name : 'Not yet')}</b><small>${esc(text)}</small></div>`)); }, p = profile;
        b.append(el('p', 'hint', 'Everything Lanternrest keeps for you from one adventure to the next.')); const s = p.ship, ship = part('The ship', s.stage >= 3 ? `${s.name}. Best voyage: ${s.best} lanterns.` : s.stage ? `${s.name} is being built. ${s.stage} of 3 parts are in.` : 'There is a dock at Lanternrest, and no ship at it.'); for (const l of LANDS) ship(s.lands.includes(l.id), l.icon, l.name, s.lands.includes(l.id) ? `${l.prize}. ${l.gives}` : 'Somewhere past the edge of the map');
        const great = part('Great places', 'One for each land. Look for ❂ on the map.'); for (const m of LANDMARKS) great(profile.marks.includes(m.id), m.icon || '❂', m.name, profile.marks.includes(m.id) ? BIOME_DB[m.biome].name : 'Somewhere you have not been');
        const giants = part('Giants', 'A rope, from floor five onwards. Every third floor.'); for (const g of GIANTS) giants(p.giants.includes(g.id), '🤍', g.name, p.giants.includes(g.id) ? g.title : 'Something very large is asleep'); const art = part('Paintings you have been inside', 'You need an easel in your house.'); for (const a of PAINTINGS) art(p.canvases.includes(a.id), a.icon, a.name, p.canvases.includes(a.id) ? 'Finished' : 'Nobody has looked at this one for long enough');
        const own = part('Your own pictures', p.sketches.length ? 'They are all on the easel.' : 'There is a clean sheet on the easel.'); for (const s of p.sketches) own(true, '🎨', s.name, s.best ? `Every star in ${s.best} s` : 'Not finished from the inside yet'); const camp = part('Camps', 'Blow the long horn at the edge of town.'); for (const k of GIANTS) { const c = Object.values(p.camps[k.id] || {}).filter(Boolean); camp(c.length > 0, '🏕️', k.name, c.length ? c.map(i => pieceById(i)?.icon || '').join(' ') : p.giants.includes(k.id) ? 'Nothing up there but moss' : 'You have not met'); }
        const night = part('After dark', `Short nights finished: ${p.brief.wins}. Times Hester Gull has caught up with you: ${p.ship.gull.met}.`); night(p.brief.wins > 0, '🕯️', 'A short night', p.brief.best ? `Best: ${mmss(p.brief.best)} ${BRIEF_MEDALS[briefMedal(p.brief.best)]}` : 'Six floors, about fifteen minutes'); night(p.siege.wins > 0, p.siege.best ? MEDALS[p.siege.best] : '🔔', 'The Long Night', p.siege.wins ? `Held ${p.siege.wins} ${p.siege.wins === 1 ? 'time' : 'times'}` : 'Six people and a bell'); night(p.ship.gull.friend, '🏴', GULL.ship, p.ship.gull.friend ? 'Tied up at the edge of town, smelling of toast' : 'A black sail, a long way back');
        const shut = part('The Night Watch’s book', `${p.cases.solved} closed${p.cases.wrong ? `, and ${p.cases.wrong} where somebody had to own up` : ''}.`); for (const c of CASES) shut(p.cases.seen.includes(c.id), c.icon, c.name, p.cases.seen.includes(c.id) ? c.back : 'Nobody has reported this yet');
        const fest = part('Festivals', 'One for each season, in the square.'); for (const f of Object.values(FESTIVALS)) { const m = p.fests[f.id] || 0; fest(m > 0, m ? MEDALS[m] : f.icon, f.name, f.game); } const nest = part('Creatures', `${p.nest.pets.length} hatched. Eggs turn up in quiet corners, and a nest in your house keeps them warm.`); for (const k of PETS) { const o = p.nest.pets.find(q => q.kind === k.id); nest(!!o, k.icon, o ? `${o.name} the ${k.name}` : k.name, o ? `${STAGE_NAME[stageOf(o.love)]}. ${k.gives} when grown` : 'Still in its egg, somewhere'); }
        const food = part('Dishes', `${p.kitchen.recipes.length} of ${DISHES.length} cooked. Best evening at the café: ${p.kitchen.best} served.`); for (const d of DISHES) food(p.kitchen.recipes.includes(d.id), d.icon, d.name, p.kitchen.recipes.includes(d.id) ? d.gives : 'Three things in a pot. Which three?');
    }
    private playing: string | null = null;
    private music(b: HTMLElement) {
        const all = Object.values(SONGS), heard = new Set([...profile.songs, 'title']); b.append(el('p', 'hint', `${all.filter(s => heard.has(s.id)).length} of ${all.length} songs heard. Click one to listen. It plays until you close the book.`));
        for (const [kind, title] of [['story', 'The story'], ['land', 'Lands'], ['guardian', 'Guardians']] as const) { const g = el('div', 'songs'); b.append(el('h4', '', title), g); for (const s of all.filter(x => x.kind === kind)) { const has = heard.has(s.id), x = el('button', `song ${this.playing === s.id ? 'on' : ''}`, `<span>${has ? this.playing === s.id ? '♫' : '▶' : '·'}</span><b>${has ? esc(s.name) : '???'}</b><small>${has ? esc(s.where) : s.kind === 'land' ? 'Somewhere you have not been' : s.kind === 'guardian' ? 'Somebody you have not met' : 'Not yet'}</small>`); x.disabled = !has; x.onclick = () => { this.playing = this.playing === s.id ? null : s.id; audio.intensity = s.kind === 'land' ? 1 : 2; audio.setTheme(this.playing, 0.6); this.draw(); }; g.append(x); } }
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
