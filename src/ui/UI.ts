import { openShelf } from './Pad';
import { openNotebook } from './Notebook';
import { profile } from '../engine/profile';
import { BRIEF_MEDALS, briefLine, mmss } from '../engine/brief';
import { FINAL_DEPTH } from '../data/world';
import { deedLine } from '../engine/depths';
import { ENDINGS } from '../data/endings';
import { rivalById } from '../data/rivals';
import { taleDone, taleOf } from '../data/requests';
import { STEEDS } from '../data/steeds';
import type { Standing } from '../engine/ending';
import { active, askOf, line as errandLine, ready as errandReady, waiting } from '../engine/errands';
import { encode, loadShelf, saveShelf } from '../engine/floorcode';
import { chooseMount, mounts, steed } from '../engine/glide';
import { bondOf } from '../engine/rivals';
import { people } from '../engine/town';
import { drawSteed } from '../render/steeds';
import { playEpilogue } from './Epilogue';
import { COMPANION_TEMPLATES } from '../data/companions';
import { MERCHANT_DIALOGUES } from '../data/dialogue';
import { byType, EQUIP_TYPES, ITEM_POOL, MAX_TEMPER, reforge, reforgeCost, temper, temperCost, temperGain, weaponClass, type EquipSlot } from '../data/items';
import { MELEE_ABILITY_DB, MELEE_SKILL_TREE, SPELL_SKILL_TREE } from '../data/skills';
import { SPELL_DB } from '../data/spells';
import { TWISTS } from '../data/classes';
import { bagText, boonById, boonText, LEGENDS, PATRONS, POWERS, setNeed, setOf, SETS, type Boon } from '../data/powers';
import { STORIES } from '../data/stories';
import type { Item, Quest } from '../data/types';
import { audio } from '../engine/Audio';
import { keyLabel } from '../engine/binds';
import type { Entity } from '../engine/entity';
import type { Game } from '../engine/Game';
import { Level } from '../engine/Level';
import type { Player } from '../engine/Player';
import { heroLook } from '../engine/Renderer';
import { loadSave } from '../engine/save';
import { chapterDone, chapterOf, finishChapter, rollBoons, takeBoon } from '../engine/journey';
import { castUltimate, ultimateOf } from '../engine/powers';
import { canFinish, openFinale } from '../engine/journey';
import { shown } from '../engine/evolve';
import { sendHome } from '../engine/town';
import { FINALES } from '../data/finales';
import type { Path } from '../data/paths';
import { seasonOf, WEATHERS } from '../data/weather';
import { board } from './Board';
import * as screens from './Screens';
import { chronicle } from './Chronicle';
import { drawHero } from '../render/sprites';
import { $, button, draggable, el, esc, icon, reboot, setClass, setHidden, setHtml, setText, setVar } from './dom';
import { MapView } from './MapView';
import { noteFinish } from '../net/gallery';
import { ratingRow } from './Gallery';
import { openWriting, verdictRow } from './Letters';
import { settings } from './Settings';
import { HomeUI, openGramophone, openMirror } from './Home';
import { drawFish } from '../render/isles';
import { ruinById, type Fish } from '../data/isles';
import { skyLine } from '../engine/skipper';
import { KitchenUI } from './Kitchen';
import { endLesson, STEPS } from '../engine/lesson';
import { Touch } from './Touch';

const SLOT_ICON: Record<EquipSlot, string> = { helmet: '🪖', chestplate: '🛡️', leggings: '👖', boots: '🥾', weapon: '⚔️' };
const TYPE_NAME: Record<string, string> = { weapon: 'Weapon', helmet: 'Helmet', chestplate: 'Chestplate', leggings: 'Leggings', boots: 'Boots', potion: 'Potion', spellbook: 'Spellbook', key: 'Key' };
const EFFECTS: [string, string, string][] = [
    ['hasteTimer', '💨', 'Haste'], ['regenTimer', '💚', 'Regenerating'], ['powerTimer', '🔮', 'Arcane power: double spell damage'], ['warCryTimer', '🗣️', 'War cry: more melee damage'], ['fortressTimer', '🏰', 'Fortress: immune to damage'],
    ['parryTimer', '🤺', 'Ready to parry'], ['etherealTimer', '👻', 'Ethereal: immune to hits'], ['stormTimer', '⚡', 'Storm'], ['manaShieldTimer', '🔷', 'Mana surge: spells recharge almost at once'],
    ['burnTimer', '🔥', 'Burning'], ['poisonTimer', '☠️', 'Poisoned'], ['slowTimer', '🐌', 'Slowed'], ['rootTimer', '🌿', 'Rooted'], ['weakenTimer', '📉', 'Weakened'], ['blindTimer', '🌑', 'Blinded'], ['fearTimer', '😱', 'Terrified'],
];
type Tab = 'melee' | 'spell' | 'book' | 'quest';

export class UI {
    logDirty = true; readonly touch: Touch; readonly home: HomeUI; readonly kitchen: KitchenUI; openPet(e: Entity) { this.kitchen.pet(this.game, e); }
    private map: MapView;
    private slots: { root: HTMLElement; ico: HTMLElement; cd: HTMLElement; num: HTMLElement; key: HTMLElement; id?: string | null }[] = [];
    private belt: { root: HTMLElement; id: string }[] = [];
    private plates = new Map<HTMLCanvasElement, string>();
    private tab: Tab = 'melee';
    private picked: { kind: 'spell' | 'melee'; id: string } | null = null;
    private sel = -1;
    private source: Entity | null = null; private mode: 'talk' | 'shop' | 'forge' | 'loot' | 'choice' | 'recruit' | 'sky' | 'kitchen' | 'petting' | 'writing' | 'drawing' | 'notebook' | null = null; openNotebook(e: Entity) { openNotebook(this.game, e); } openShelf(e: Entity) { openShelf(this.game, e); }
    private hurtLevel = 0; private tick = 0; private partyKey = ''; private bagKey = '';

    constructor(private game: Game) {
        this.map = new MapView(game); this.touch = new Touch(game); this.home = new HomeUI(this); this.kitchen = new KitchenUI(this);
        $('sky-stop').onclick = () => { game.stopSky(); $('sky-stop').blur(); }; $('sky-more').onclick = () => { $('sky-more').blur(); game.mini?.more?.run(game); }; $('home-btn').onclick = () => { $('home-btn').blur(); this.home.open(game); }; $('tip-close').onclick = () => { $('tip').hidden = true; }; $('lesson-skip').onclick = () => { $('lesson-skip').blur(); endLesson(game, true); }; $('decorate-btn').onclick = () => { this.close('game-menu'); this.home.open(game); };
        ['inventory-panel', 'interaction-panel', 'skill-tree-panel', 'map-panel', 'party-panel', 'game-menu'].forEach(id => draggable($(id)));
        document.querySelectorAll<HTMLElement>('[data-close]').forEach(b => b.onclick = () => this.close(b.dataset.close!));
        const bind = (id: string, run: () => void) => { $(id).onclick = () => { $(id).blur(); audio.play('ui'); run(); }; };
        bind('inventory-toggle', () => this.toggleInventory()); bind('skills-toggle', () => this.toggleSkills()); bind('map-toggle', () => this.toggleMap()); bind('menu-toggle', () => this.toggleMenu()); bind('party-toggle', () => this.toggleParty()); bind('chronicle-toggle', () => this.toggleChronicle());
        $('ult').onclick = () => { if (!game.isPaused && !game.isGameOver) castUltimate(game, game.player, game.input.mousePosWorld); };
        $('ult').onmouseenter = e => { const u = ultimateOf(game.player); this.tip(`<div class="tt-card"><h4>${u.icon} ${esc(u.name)}</h4><p class="tt-stat">Ultimate · ${Math.floor(game.player.ult)}% charged</p><p class="tt-desc">${esc(u.desc)}</p><p class="tt-note">Fills as you fight, dodge and parry.</p></div>`, e); }; $('ult').onmouseleave = () => this.hideTooltip();
        bind('photo-save', () => this.savePhoto()); bind('photo-exit', () => game.togglePhoto()); bind('letter-btn', () => { this.closeAll(); openWriting(game); }); bind('photo-btn', () => { this.closeAll(); game.togglePhoto(); });
        bind('resume-btn', () => this.close('game-menu')); bind('game-controls-btn', () => settings.open(game));
        bind('save-btn', () => { const ok = game.save(); this.toast(ok ? 'Game saved' : game.isSandbox ? 'Sandbox runs are not saved' : 'Could not save'); });
        bind('main-menu-btn', () => { game.save(); reboot('home'); });
        document.querySelectorAll<HTMLElement>('#skill-tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.tab as Tab; audio.play('ui'); this.drawSkills(); });
        this.buildBars();
        addEventListener('mousemove', e => this.moveTip(e));
        $('game-view').addEventListener('contextmenu', e => e.preventDefault());
    }

    // ── Windows ────────────────────────────────────────────────────────────
    get isRebinding() { return !!settings.listening; }
    isOpen(id: string) { return !$(id).hidden; }
    private open(id: string) { $(id).hidden = false; }
    close(id: string) {
        if (!this.isOpen(id)) return;
        $(id).hidden = true; this.hideTooltip();
        const pause = ({ 'skill-tree-panel': 'skills', 'map-panel': 'map', 'party-panel': 'party', 'game-menu': 'menu' } as Record<string, string>)[id];
        if (pause) this.game.setPause(pause, false);
        if (id === 'skill-tree-panel') { this.picked = null; $('game-view').classList.remove('assigning'); }
        if (id === 'interaction-panel') { const wasShop = this.mode === 'shop' || this.mode === 'loot'; this.source = null; this.mode = null; $('game-view').classList.remove('shopping'); this.game.setPause('talk', false); if (wasShop) this.close('inventory-panel'); }
        if (id === 'inventory-panel') this.sel = -1;
    }
    closeAll() {
        if (!$('confirm-box').hidden) { $('confirm-box').hidden = true; return true; }
        if (settings.isOpen) { settings.close(); return true; }
        if (board.isOpen) { board.close(); return true; }
        if (chronicle.isOpen) { chronicle.close(); return true; }
        if (this.home.isOpen) { this.home.close(); return true; }
        let any = false;
        for (const id of UI.WINDOWS) if (this.isOpen(id)) { this.close(id); any = true; }
        return any;
    }
    private static WINDOWS = ['interaction-panel', 'inventory-panel', 'skill-tree-panel', 'map-panel', 'party-panel', 'game-menu'];
    get anyWindow() { return this.choosing || this.home.isOpen || board.isOpen || settings.isOpen || chronicle.isOpen || !$('confirm-box').hidden || UI.WINDOWS.some(id => this.isOpen(id)); }
    toggleChronicle() { if (chronicle.isOpen) chronicle.close(); else chronicle.open(this.game); }

    // ── The bigger windows, in Screens.ts ──────────────────────────────────
    openPaths(d: number, list: Path[], go: (p: Path) => void) { screens.openPaths(this, this.game, d, list, go); }
    openGramophone(e: Entity) { openGramophone(this, this.game, e); }
    openMirror(e: Entity) { openMirror(this, this.game, e); }
    homeButton() { setHidden($('home-btn'), !this.game.level.indoors); setHidden($('decorate-btn'), !this.game.level.indoors); }
    closeHome() { this.home.close(); }
    /** What came up on the line. */
    openCatch(e: Entity, f: Fish, size: string, badge: string, options: { label: string; run: () => void }[]) {
        const b = this.begin(e, 'choice', f.name), c = el('canvas', 'catch'), col = el('div', 'col'); c.width = 640; c.height = 260; const x = c.getContext('2d')!; const g = x.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, '#1b2450'); g.addColorStop(1, '#4a3f86'); x.fillStyle = g; x.fillRect(0, 0, 640, 260); for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + (i % 5) * 0.14})`; x.fillRect((i * 97) % 640, (i * 61) % 260, 2 + i % 2, 2 + i % 2); } x.translate(320, 138); x.scale(3.1, 3.1); drawFish(x, f, 0.4);
        b.append(c, el('p', 'catch-size', `<b>${esc(size)}</b>${badge ? `<em>${esc(badge)}</em>` : ''}`), el('p', 'speech', esc(f.line)), col); options.forEach(o => col.append(button(o.label, () => { this.close('interaction-panel'); o.run(); }, 'btn')));
    }
    private glim() { const c = $<HTMLCanvasElement>('lesson-glim'), x = c.getContext('2d')!, t = performance.now() / 1000; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 120, 120); x.translate(60, 60 + Math.sin(t * 2.4) * 5); const g = x.createRadialGradient(0, 0, 6, 0, 0, 58); g.addColorStop(0, '#fff8dc'); g.addColorStop(0.35, 'rgba(255,217,138,.6)'); g.addColorStop(1, 'rgba(255,217,138,0)'); x.fillStyle = g; x.fillRect(-60, -70, 120, 140); for (const s of [-1, 1]) { x.save(); x.rotate(s * (0.5 + Math.sin(t * 20) * 0.3)); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(s * 30, -8, 22, 11, 0, 0, 7); x.fill(); x.restore(); } x.fillStyle = '#fff6d0'; x.beginPath(); x.arc(0, 0, 21, 0, 7); x.fill(); x.fillStyle = '#4a3010'; x.beginPath(); x.ellipse(-7, -3, 3, t % 4 < 0.14 ? 0.5 : 3.6, 0, 0, 7); x.ellipse(7, -3, 3, t % 4 < 0.14 ? 0.5 : 3.6, 0, 0, 7); x.fill(); x.strokeStyle = '#4a3010'; x.lineWidth = 2.2; x.beginPath(); x.arc(0, 3, 6, 0.3, 2.8); x.stroke(); }
    /** A quiet word at the bottom of the screen. */
    private tipTimer = 0; hint(text: string) { $('tip-text').textContent = text; $('tip').hidden = false; this.tipTimer = Math.max(7, text.length / 11); audio.play('ui', 0.5); }
    openEvolution(p: Player, id: string) { screens.openEvolution(this, this.game, p, id); }
    openWorkbench(e: Entity, back?: () => void) { screens.openWorkbench(this, this.game, e, back); }
    openObservatory(e: Entity) { screens.openObservatory(this, this.game, e); }
    openLibrary(e: Entity) { screens.openLibrary(this, this.game, e); }
    openStatue(e: Entity) { screens.openStatue(this, this.game, e); }
    openVerdict(s: Standing, done: (id: string) => void) { screens.openVerdict(this, this.game, s, done); }
    /** The painted pages. The game waits behind them. */
    openEpilogue(id: string, _names: string[], pals: string[], done: () => void) { const { game: g } = this, h = g.hero; this.closeAll(); this.choosing = true; g.setPause('victory', true); playEpilogue(id, ENDINGS[id].name, { names: people(g).filter(f => f.trade !== 'first one lost'), rivals: pals }, { color: h.displayColor(), classId: h.classId }, () => { this.choosing = false; g.setPause('victory', false); done(); const e = ENDINGS[id]; this.toast(`${e.icon} ${e.name}`, 'big', id === 'dawn' ? 'It is morning in Lanternrest' : 'One of five endings. The Chronicle keeps them'); }); }
    openLost(e: Entity) { screens.openLost(this, this.game, e); }

    // ── Boons ──────────────────────────────────────────────────────────────
    /** True while a boon has to be picked. There is no closing that window without choosing. */
    choosing = false;
    openBoons() {
        const { game: g } = this, list = rollBoons(g); if (!list.length) return;
        this.closeAll(); this.choosing = true; g.setPause('boons', true); $('boon-screen').hidden = false; $('boon-screen').querySelector('h2')!.textContent = 'CHOOSE A BOON'; audio.play('boon');
        const patron = PATRONS[list[Math.floor(Math.random() * list.length)].patron]; $('boon-line').textContent = `${patron.name}: “${patron.line}”`; $('boon-line').style.color = patron.color;
        const draw = (options: Boon[]) => {
            const box = $('boon-cards'); box.innerHTML = '';
            options.forEach((b, i) => {
                const p = PATRONS[b.patron], have = g.hero.boons[b.id] || 0, c = el('button', `boon-card tier${b.tier}`, `<i class="halo"></i><span class="glyph">${b.icon}</span><em>${esc(p.name)}</em><b>${esc(b.name)}</b><p>${esc(boonText(b))}</p><small>${b.power ? b.tier === 3 ? 'Grand power' : 'Power' : have ? `You have ${have} of ${b.max}` : `Stacks up to ${b.max}`}</small><kbd>${i + 1}</kbd>`);
                c.style.setProperty('--c', p.color); c.style.animationDelay = `${i * 0.09}s`; c.onclick = () => { if (!this.choosing) return; removeEventListener('keydown', key, true); this.choosing = false; $('boon-screen').hidden = true; g.setPause('boons', false); takeBoon(g, b.id); this.toast(`${b.icon} ${b.name}`, '', boonText(b)); }; box.append(c);
            });
            const act = $('boon-actions'); act.innerHTML = ''; const r = button(`Ask again (${g.rerolls} left)`, () => { if (!g.rerolls) return; g.rerolls--; audio.play('wish'); draw(rollBoons(g)); }, 'menu-btn quiet'); r.disabled = !g.rerolls; act.append(r);
        };
        const key = (e: KeyboardEvent) => { const n = Number(e.code.replace('Digit', '')) - 1, c = $('boon-cards').children[n] as HTMLElement; if (c) { e.preventDefault(); e.stopImmediatePropagation(); c.click(); } };
        addEventListener('keydown', key, true); draw(list);
    }

    // ── Fellowship ─────────────────────────────────────────────────────────
    toggleParty() { if (this.isOpen('party-panel')) this.close('party-panel'); else { this.open('party-panel'); this.game.setPause('party', true); this.drawParty(); } }
    private drawParty() {
        const { game: g } = this, b = $('party-body'); b.innerHTML = ''; const h = g.hero, own = mounts(g), now = steed(g);
        if (!g.shut) {
            b.append(el('h4', '', 'Who carries you')); const row = el('div', 'stable'); if (!own.length) b.append(el('p', 'hint', 'Nobody yet. Some floors have an island in the sky, and something may be waiting on it. Glide across from an updraft.'));
            for (const id of own) { const s = STEEDS[id], d = el('button', `steed ${now?.id === id ? 'on' : ''}`), c = el('canvas'); c.width = 170; c.height = 150; const k = c.getContext('2d')!; k.translate(85, 128); k.scale(1.3, 1.3); drawSteed(k, id, 1.1, 0, false); d.append(c, el('span', '', `<b>${esc(s.name)}</b><small>${esc(s.kind)}</small><small>${esc(s.desc)}</small>`)); d.style.setProperty('--c', s.color); d.onclick = () => { chooseMount(g, id); audio.play('equip'); this.drawParty(); }; row.append(d); } if (own.length) b.append(row, el('p', 'hint', `Press ${keyLabel(g.keyBinds.mount)} to ride. Ride off an edge towards an island and you will glide.`));
        }
        if (!g.party.length) b.append(el('p', 'hint', 'You travel alone for now. Look for wanderers in the dark: a blue ? on the map.'));
        for (const c of g.party) {
            const st = STORIES[c.role], ch = chapterOf(c), done = chapterDone(c), card = el('div', 'friend'), pic = el('canvas'); pic.width = pic.height = 120; this.plates.delete(pic); this.portrait(pic, c);
            const say = el('div', 'friend-body', `<div class="friend-top"><b>${esc(c.name)}</b><span class="hearts" title="Bond">${'♥'.repeat(c.bond)}<i>${'♥'.repeat(3 - c.bond)}</i></span></div><small>${esc(c.role)} · level ${c.level}${c === g.second ? ' · player two' : ''}</small>`);
            if (ch) say.append(el('p', 'friend-line', `<b>${esc(ch.title)}.</b> ${esc(done ? 'There is something they want to tell you.' : ch.ask)}`), el('div', 'bar quest', `<i style="width:${Math.min(1, c.storyN / ch.target) * 100}%"></i><span>${ch.goal === 'relic' ? (done ? 'Found' : `Find the ${esc(ch.relic)}`) : `${c.storyN} / ${ch.target} ${{ kills: 'slain', floors: 'new floors', boss: 'guardian' }[ch.goal]}`}</span>`));
            else if (canFinish(c)) say.append(el('p', 'friend-line', `<b>${esc(FINALES[c.role].place)}.</b> ${esc(FINALES[c.role].ask)}`));
            else if (st) say.append(el('p', 'friend-line', c.ascended ? `<b>${esc(FINALES[c.role].title)}.</b> ${bagText(FINALES[c.role].gift)}. ${esc(FINALES[c.role].won)}` : `<b>Sworn.</b> ${esc(st.chapters[2].done)}`), el('p', 'hint', POWERS[st.power]));
            const row = el('div', 'row');
            if (done) row.append(button('Hear them out', () => { const line = ch!.done; finishChapter(g, c); this.drawParty(); this.openLine(c, line); }, 'btn big'));
            if (canFinish(c)) row.append(button(`Go with them: ${FINALES[c.role].place}`, () => { this.close('party-panel'); if (!openFinale(g, c)) { this.toast(g.trial ? 'Finish this first' : 'Not with monsters this close'); audio.play('deny'); } }, 'btn big'));
            if (c !== g.player && c !== g.second) row.append(button(c.order === 'hold' ? 'Holding. Call back' : 'Hold here', () => { c.order = c.order === 'hold' ? 'follow' : 'hold'; c.holdAt = { x: c.x, y: c.y }; audio.play('ui'); this.drawParty(); }));
            if (c !== g.player && c !== g.second && !c.downed) row.append(button('Take control', () => { this.close('party-panel'); g.controlCharacter(c); }));
            say.append(row); card.append(pic, say); b.append(card);
        }
        const boons = Object.keys(h.boons).filter(k => boonById[k]); b.append(el('h4', '', 'Boons'));
        if (!boons.length) b.append(el('p', 'hint', 'None yet. Every new floor offers one.')); else { const l = el('div', 'boon-list'); boons.forEach(k => { const x = boonById[k], d = el('div', '', `<span>${x.icon}</span><div><b>${esc(x.name)}${h.boons[k] > 1 ? ` ×${h.boons[k]}` : ''}</b><small>${esc(boonText(x))}</small></div>`); d.style.setProperty('--c', PATRONS[x.patron].color); l.append(d); }); b.append(l); }
        const worn = Object.entries(g.player.setCount).filter(([k, n]) => n >= 2 && SETS[k]); if (worn.length) { b.append(el('h4', '', 'Sets you are wearing')); for (const [k, n] of worn) b.append(el('p', '', `<b>${esc(SETS[k].name)}</b> ${n}/${setNeed(k)}: ${bagText(SETS[k].two)}${n >= setNeed(k) ? `. ${esc(POWERS[SETS[k].full])}` : ''}`)); }
        b.append(el('p', 'hint', `Seed: ${esc(g.seed)}. Anyone who starts a run with it walks the same halls.`));
    }
    private openLine(c: Player, line: string) { const p = el('p', 'speech story-line'); p.textContent = line; $('party-body').prepend(p); $('party-body').scrollTop = 0; c.say = ''; }

    // ── Photo mode ─────────────────────────────────────────────────────────
    savePhoto() {
        this.game.renderer.draw(0);
        this.game.canvas.toBlob(b => { if (!b) return; const a = el('a'); a.href = URL.createObjectURL(b); a.download = `dungeon-floor-${this.game.currentDepth}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }); audio.play('ui');
    }
    toggleMenu() {
        if (this.isOpen('game-menu')) { this.close('game-menu'); return; }
        const r = this.game.run; $('run-stats').textContent = `${r.kills} kills · ${this.clock(r.time)} played${this.game.isSandbox ? ' · sandbox runs are not saved' : ' · your saga saves by itself whenever you are safe'}`;
        setHidden($('save-btn'), this.game.isSandbox); this.open('game-menu'); this.game.setPause('menu', true);
    }
    toggleInventory() { if (this.isOpen('inventory-panel')) this.close('inventory-panel'); else { this.open('inventory-panel'); this.drawBag(); } }
    toggleMap() { if (this.isOpen('map-panel')) this.close('map-panel'); else { this.open('map-panel'); this.game.setPause('map', true); $('map-title').textContent = `Floor ${this.game.currentDepth}`; this.map.open(); } }
    toggleSkills(tab?: Tab) { if (this.isOpen('skill-tree-panel')) { this.close('skill-tree-panel'); return; } if (tab) this.tab = tab; this.open('skill-tree-panel'); this.game.setPause('skills', true); this.drawSkills(); }
    private clock(s: number) { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m ${Math.floor(s % 60)}s`; }
    keysChanged() { this.slots.forEach(s => s.id = undefined); this.belt.forEach(b => b.root.querySelector('kbd')!.textContent = keyLabel(this.game.keyBinds[b.id === 'health_potion' ? 'heal' : 'mana'])); }

    // ── Action bar ─────────────────────────────────────────────────────────
    private buildBars() {
        const { game } = this, melee = $('melee-hotbar'), spells = $('spell-hotbar'), belt = $('belt');
        for (let i = 0; i < 12; i++) {
            const isMelee = i < 4, root = el('div', isMelee ? 'slot melee-slot' : 'slot hotbar-slot'), ico = el('span', 'ico'), cd = el('i', 'cd'), num = el('b', 'num'), key = el('kbd');
            root.append(ico, cd, num, key); (isMelee ? melee : spells).append(root); this.slots.push({ root, ico, cd, num, key });
            root.onclick = () => { if (this.picked) this.assign(i); else if (!game.isPaused && !game.isGameOver && !game.player.downed) { if (isMelee) game.player.useMelee(`melee${i + 1}`, game); else game.player.castSlot(i - 4, game); } };
            root.oncontextmenu = () => { if (this.isOpen('skill-tree-panel')) { if (isMelee) game.player.meleeSlots[`melee${i + 1}`] = null; else game.player.hotbar[i - 4] = null; this.drawSkills(); } };
            root.onmouseenter = e => { const id = this.slotId(i); if (id) this.tip(this.abilityHtml(isMelee ? 'melee' : 'spell', id), e); };
            root.onmouseleave = () => this.hideTooltip();
        }
        for (const id of ['health_potion', 'mana_potion']) {
            const root = el('div', 'slot belt-slot', `<span class="ico">${ITEM_POOL[id].icon}</span><b class="num"></b><kbd>${keyLabel(game.keyBinds[id === 'health_potion' ? 'heal' : 'mana'])}</kbd>`);
            root.onclick = () => { if (!game.isPaused && !game.isGameOver) game.player.quaff(id, game); };
            root.onmouseenter = e => this.tip(this.itemHtml(ITEM_POOL[id]), e); root.onmouseleave = () => this.hideTooltip();
            belt.append(root); this.belt.push({ root, id });
        }
    }
    private slotId(i: number) { const p = this.game.player; return i < 4 ? p.meleeSlots[`melee${i + 1}`] : p.hotbar[i - 4]; }
    private updateBars() {
        const { player: p, keyBinds: k } = this.game;
        this.slots.forEach((s, i) => {
            const id = this.slotId(i), isMelee = i < 4;
            const look = id && (isMelee ? MELEE_ABILITY_DB : SPELL_DB)[id] ? shown(p, isMelee ? 'melee' : 'spell', id) : null, sig = id ? `${id}|${p.evolved[id] || ''}` : id;
            if (s.id !== sig) {
                s.id = sig; s.key.textContent = keyLabel(k[isMelee ? `melee${i + 1}` : `spell${i - 3}`]);
                const a = look; setClass(s.root, 'evolved', !!look?.evo); s.ico.textContent = a?.icon || ''; s.root.classList.toggle('empty', !a); s.root.style.setProperty('--c', a?.color || '#5a3e1b');
            }
            const left = id ? (isMelee ? p.meleeCooldowns : p.cooldowns)[id] || 0 : 0, max = look?.cooldown || 1;
            setVar(s.cd, '--p', `${Math.round(Math.min(1, left / max) * 60) * 6}deg`); setText(s.num, left > 0.95 ? String(Math.ceil(left)) : ''); setClass(s.root, 'cooling', left > 0);
        });
        const u = ultimateOf(p); setText($('ult-icon'), u.icon); setVar($('ult'), '--p', `${Math.floor(p.ult) * 3.6}deg`); setClass($('ult'), 'ready', p.ult >= 100); setText($('ult-key'), keyLabel(k.ultimate));
        this.belt.forEach(b => { const n = p.inventory.filter(it => it?.id === b.id).length; setText(b.root.querySelector<HTMLElement>('.num')!, String(n)); setClass(b.root, 'none', !n); });
    }

    // ── HUD ────────────────────────────────────────────────────────────────
    update(dt: number) {
        const { game: g } = this, p = g.player; this.tick++;
        this.updateBars(); this.touch.update();
        setText($('stat-name'), p.name); setText($('stat-level'), `Level ${p.level}`);
        setText($('hp-text'), `${Math.max(0, Math.ceil(p.hp))} / ${Math.round(p.maxHp)}`); setVar($('hp-bar'), 'width', `${(Math.max(0, p.hp) / p.maxHp * 100).toFixed(1)}%`); setVar($('xp-bar'), 'width', `${(p.xpProgress * 100).toFixed(1)}%`);
        setText($('stat-ac'), `🛡️ ${p.ac}`); setText($('gold-count'), `🪙 ${g.rich ? '∞' : g.gold.toLocaleString()}`); setText($('stat-sp'), g.skillPoints ? `🌟 ${g.skillPoints} to spend` : '');
        setClass($('skills-toggle'), 'glow', g.skillPoints > 0 && !g.rich); setClass($('hero-plate'), 'low', p.hp / p.maxHp < 0.3);
        const wx = WEATHERS[g.level.weather], sn = seasonOf(g.currentDepth), air = g.level.town || g.trial ? '' : `<span title="${sn.name}: ${esc(sn.desc)}">${sn.icon}</span>${wx ? `<span title="${esc(wx.name)}: ${esc(wx.desc)}">${wx.icon}</span>` : ''}`;
        const errand = deedLine(g), line = g.mini?.line ? g.mini.line(g) : g.race || g.carry ? skyLine(g) : g.brief ? [briefLine(g.run.time, g.currentDepth, FINAL_DEPTH), errand].filter(Boolean).join('<br>') : errand; setHidden($('sky-hud'), !line || this.isOpen('interaction-panel') && !g.mini?.quiet); if (line) { setText($('sky-stop'), g.mini?.halt || 'Give up'); setHtml($('sky-line'), line); setHidden($('sky-more'), !g.mini?.more); if (g.mini?.more) setText($('sky-more'), g.mini.more.label); setHidden($('sky-stop'), !g.race && !g.mini?.stop); } if (this.tipTimer > 0 && !g.isPaused && (this.tipTimer -= dt) <= 0) $('tip').hidden = true;
        const ls = g.lesson; setHidden($('lesson'), !ls); if (ls) { $('lesson').classList.toggle('small', this.anyWindow); const q = STEPS[ls.step]; setHtml($('lesson-text'), `<b>${ls.step + 1}. ${esc(q.name)}</b><p>${esc(q.say)}</p><div>${q.keys(g).map(([k, w]) => `<span><kbd>${esc(k)}</kbd>${esc(w)}</span>`).join('')}</div>`); this.glim(); setVar($('lesson-bar'), 'width', `${ls.step / STEPS.length * 100}%`); }
        setText($('stat-depth'), g.level.indoors ? 'Your house' : g.lesson ? 'The First Stair' : g.trial?.ruin ? ruinById(g.trial.ruin).name : g.town && !g.trial ? 'Lanternrest' : g.trial?.name || `Floor ${g.currentDepth} · ${g.trial ? g.trial.hero ? FINALES[g.trial.hero.role].place : g.trial.duel ? 'A friendly duel' : g.trial.last ? 'The First Dark' : g.trial.secret ? 'The Dream' : `Rift, wave ${g.trial.wave}/${g.trial.waves}` : g.level.biomeAt(p.x, p.y).name}`); const tw = g.allTwists; setHtml($('omens'), air + tw.map(t => `<span title="${esc(TWISTS[t].name)}: ${esc(TWISTS[t].desc)}">${TWISTS[t].icon}</span>`).join(''));
        const rc = g.rival?.race, rv = rc && rivalById(g.rival!.id); setHidden($('race'), !rc || !!g.trial || !!g.town); if (rc && rv) { const d = g.currentDepth, span = rc.target - Math.min(d, Math.floor(rc.at), rc.target - 1); setHtml($('race'), `<b>${rv.icon} ${esc(rv.name)}: floor ${Math.floor(rc.at)}</b><i><u style="left:${Math.round((1 - (rc.target - rc.at) / Math.max(1, span)) * 50) * 2}%">${rv.icon}</u></i><small>Race to floor ${rc.target}</small>`); }
        setClass($('party-toggle'), 'glow', g.party.some(chapterDone));
        this.portrait($('portrait'), p);
        const st = EFFECTS.filter(([k]) => (p as any)[k] > 0); if (p.armorBuffs.length) st.push(['', '🪨', 'Extra armor']); if (p.ward) st.push(['', '🔆', 'Warded: the next hit does nothing']); for (const s of p.fullSets) st.push(['', '👘', `${SETS[s].name}: ${POWERS[SETS[s].full]}`]);
        setHtml($('status-row'), st.map(([, i, n]) => `<span title="${n}">${i}</span>`).join(''));
        this.updateParty(); this.updateQuest();

        setClass($('game-view'), 'sailing', !!g.mini?.unseen);
        const b = g.boss, mb = g.mini?.bar?.(g) as [string, number] | undefined; setHidden($('boss-bar'), !b && !mb); if (mb) { setText($('boss-name'), mb[0]); setVar($('boss-hp'), 'width', `${(mb[1] * 100).toFixed(1)}%`); setClass($('boss-bar'), 'enraged', mb[1] < 0.2); } else
        if (b) { setText($('boss-name'), b.enemyType!); setVar($('boss-hp'), 'width', `${(b.hp! / b.maxHp! * 100).toFixed(1)}%`); setClass($('boss-bar'), 'enraged', b.hp! < b.maxHp! * 0.5); }
        setHidden($('pause-note'), !g.manualPause); setText($('pause-key'), `press ${keyLabel(g.keyBinds.pause)} to resume`);

        this.hurtLevel = Math.max(0, this.hurtLevel - dt * 1.8);
        const low = p.hp / p.maxHp < 0.3 && !g.isGameOver ? 0.35 + Math.sin(performance.now() / 260) * 0.14 : 0;
        setVar($('hurt-vignette'), 'opacity', Math.min(1, this.hurtLevel + low).toFixed(2));
        if (this.logDirty) { this.logDirty = false; const box = $('message-log'); box.innerHTML = ''; g.messageLog.slice(-6).forEach(m => { const d = el('div'); d.textContent = m; box.append(d); }); }
        if (this.tick % 4 === 0) { this.map.mini(); if (this.isOpen('map-panel')) this.map.draw(); }
        if (this.isOpen('inventory-panel') && this.tick % 6 === 0) { const k = this.bagSig(); if (k !== this.bagKey) this.drawBag(); }
    }
    private portrait(c: HTMLCanvasElement, p: Player) {
        const rainbow = p.color === 'rainbow', key = `${p.name}|${p.color}|${rainbow ? this.tick >> 3 : ''}|${EQUIP_TYPES.map(t => p.equipment[t]?.name).join()}|${p.downed}`;
        if (this.plates.get(c) === key) return; this.plates.set(c, key);
        const x = c.getContext('2d')!, s = c.width / 72; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
        const g = x.createRadialGradient(c.width / 2, c.height * 0.4, 4, c.width / 2, c.height / 2, c.width * 0.7); g.addColorStop(0, '#5b4a63'); g.addColorStop(1, '#17111c'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
        if (p.downed) x.filter = 'grayscale(1)';
        x.setTransform(s * 1.55, 0, 0, s * 1.55, c.width / 2, c.height * 1.42);
        drawHero(x, { t: 0, walk: 0, moving: false, swing: 0, wind: 0, color: p.displayColor(), flash: false, boss: false }, heroLook(p), 0.6, false, false); x.filter = 'none';
    }
    private updateParty() {
        const { game: g } = this, others = g.roster.filter(c => c !== g.player), key = others.map(c => c.name).join('|'), box = $('party-hud');
        if (key !== this.partyKey) {
            this.partyKey = key; box.innerHTML = '';
            others.forEach(c => {
                const d = el('div', 'party-card', `<canvas width="80" height="80"></canvas><div><b>${esc(c.name)}</b><small></small><div class="bar hp"><i></i></div></div>`);
                d.title = `Click to take control of ${c.name}`; d.onclick = () => g.controlCharacter(c); box.append(d);
            });
        }
        others.forEach((c, i) => { const d = box.children[i] as HTMLElement; if (!d) return; this.portrait(d.querySelector('canvas')!, c); setVar(d.querySelector<HTMLElement>('i')!, 'width', `${(c.hp / c.maxHp * 100).toFixed(0)}%`); setClass(d, 'downed', c.downed); setText(d.querySelector<HTMLElement>('small')!, c === g.second ? '🎮 Player two' : c.order === 'hold' ? '✋ Holding' : `${c.bond ? `${'♥'.repeat(c.bond)} ` : ''}${c.role || 'Hero'}`); });
    }
    private updateQuest() {
        const q = this.game.quest; setHidden($('quest-tracker'), !q); if (!q) return;
        setText($('qt-name'), q.completed ? `${q.name}: see a merchant` : q.name); setText($('qt-text'), `${q.progress} / ${q.target}`); setVar($('qt-bar'), 'width', `${q.progress / q.target * 100}%`); setClass($('quest-tracker'), 'done', q.completed);
    }
    hurt(frac: number) { this.hurtLevel = Math.min(0.9, this.hurtLevel + 0.22 + frac * 1.6); }
    toast(msg: string, kind = '', sub = '') {
        const box = $('toasts'), d = el('div', `toast ${kind}`); d.textContent = msg; if (sub) { const s = el('small'); s.textContent = sub; d.append(s); }
        box.append(d); while (box.children.length > 3) box.firstChild!.remove(); setTimeout(() => d.remove(), kind ? 3400 : 2500);
    }
    /** Redraws whatever windows are open. */
    refresh() { this.hideTooltip(); if (this.isOpen('inventory-panel')) this.drawBag(); if (this.isOpen('skill-tree-panel')) this.drawSkills(); if (this.mode === 'shop' && this.source) this.drawShop(this.source); }

    // ── Tooltips ───────────────────────────────────────────────────────────
    private tip(html: string, e: MouseEvent) { const t = $('game-tooltip'); t.innerHTML = html; t.hidden = false; this.moveTip(e); }
    private moveTip(e: MouseEvent) {
        const t = $('game-tooltip'); if (t.hidden) return;
        const r = t.getBoundingClientRect(), x = e.clientX + 18 + r.width > innerWidth ? e.clientX - r.width - 14 : e.clientX + 18;
        t.style.left = `${Math.max(6, x)}px`; t.style.top = `${Math.max(6, Math.min(innerHeight - r.height - 6, e.clientY + 14))}px`;
    }
    hideTooltip() { $('game-tooltip').hidden = true; }
    private statLine(it: Item) {
        if (it.type === 'weapon') { const c = weaponClass(it); return `${it.value} damage · ${(1 / c.speed).toFixed(1)} attacks per second · ${c.kind}`; }
        if ((EQUIP_TYPES as readonly string[]).includes(it.type)) return `${it.value} armor`;
        return '';
    }
    /** What the item's set does, and how much of it you are wearing. */
    private setHtml(it: Item) {
        const k = (EQUIP_TYPES as readonly string[]).includes(it.type) ? setOf(it.name) : null; if (!k) return ''; const s = SETS[k], n = this.game.player.setCount[k] || 0, need = setNeed(k);
        return `<div class="tt-set"><b>${esc(s.name)}</b> ${n}/${need}<span class="${n >= 2 ? 'on' : ''}">2: ${bagText(s.two)}</span><span class="${n >= need ? 'on' : ''}">${need}: ${esc(POWERS[s.full])}</span></div>`;
    }
    private itemHtml(it: Item, note = '') {
        const one = (i: Item, tag = '') => `<div class="tt-card">${tag ? `<em>${tag}</em>` : ''}<h4 class="r-${i.rarity} ${i.legend ? 'legend' : ''}">${esc(i.name)}${i.temper ? ` +${i.temper}` : ''}</h4><p class="tt-type">${i.id === 'gold_pile' ? 'Gold' : TYPE_NAME[i.type] || ''}</p>${this.statLine(i) ? `<p class="tt-stat">${this.statLine(i)}</p>` : ''}${(i.affixes || []).map(a => `<p class="tt-affix">${esc(a.label)}</p>`).join('')}${i.legend ? `<p class="tt-legend">✨ ${esc(POWERS[LEGENDS[i.legend].power])}</p>` : ''}${this.setHtml(i)}<p class="tt-desc">${esc(i.desc)}</p>`;
        const slot = (EQUIP_TYPES as readonly string[]).includes(it.type) ? it.type as EquipSlot : null, cur = slot && this.game.player.equipment[slot];
        let diff = '';
        if (slot && cur !== it) { const d = it.value - (cur?.value || 0); diff = `<p class="tt-diff ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? `▲ ${d} better than` : d < 0 ? `▼ ${-d} worse than` : 'Same as'} ${cur ? 'equipped' : 'nothing'}</p>`; }
        return `${one(it)}${diff}${note ? `<p class="tt-note">${note}</p>` : ''}</div>${cur && cur !== it ? `${one(cur, 'Equipped')}</div>` : ''}`;
    }
    private abilityHtml(kind: 'melee' | 'spell', id: string, extra = '') {
        if (!(kind === 'melee' ? MELEE_ABILITY_DB : SPELL_DB)[id]) return ''; const p = this.game.player, a = shown(p, kind, id); if (p.learnedSpells.has(id) || p.unlockedSkills.has(id)) extra += screens.masteryHtml(p, kind, id);
        return `<div class="tt-card"><h4>${a.icon} ${esc(a.name)}</h4><p class="tt-stat">${a.damage && (kind === 'melee' || ['projectile', 'aoe'].includes(SPELL_DB[id].type)) ? `${a.damage} base damage · ` : ''}${Number(a.cooldown.toFixed(1))}s cooldown</p><p class="tt-desc">${esc(a.desc)}</p>${extra}</div>`;
    }

    // ── Inventory ──────────────────────────────────────────────────────────
    private cell(it: Item | null, cls = '', note?: string) {
        const c = el('div', `item-slot ${cls} ${it ? `r-${it.rarity}${it.legend ? ' legend' : ''}` : 'empty'}`);
        if (it) {
            c.append(icon(it.image, it.icon)); if (it.affixes?.length) c.append(el('u', '', '✦'.repeat(it.affixes.length)));
            c.onmouseenter = e => this.tip(this.itemHtml(it, note), e); c.onmouseleave = () => this.hideTooltip();
        }
        return c;
    }
    private bagSig() { const p = this.game.player; return `${p.name}|${p.inventory.map(i => i?.id).join()}|${EQUIP_TYPES.map(t => p.equipment[t]?.id).join()}|${p.level}|${p.ac}|${p.stats.hp}|${this.game.roster.filter(c => !c.downed).length}`; }
    private drawBag() {
        const { game: g } = this, p = g.player; this.bagKey = this.bagSig(); $('inv-title').textContent = `${p.name}'s pack`;
        const eq = $('equip-slots'); eq.innerHTML = '';
        for (const t of EQUIP_TYPES) {
            const it = p.equipment[t], c = this.cell(it, 'equip-slot', 'Click to take off'); if (!it) { c.append(el('span', 'ico ghost', SLOT_ICON[t])); c.title = TYPE_NAME[t]; }
            c.onclick = () => { if (it && !p.unequip(t)) g.log('Inventory full!'); this.refresh(); }; eq.append(c);
        }
        const s = p.stats, rows: [string, string][] = [['Damage', String(Math.round(p.weaponDamage))], ['Armor', String(p.ac)], ['Blocked', `${Math.round(p.mitigation * 100)}%`], ['Critical', `${Math.round(p.critChance * 100)}%`]];
        if (s.spell) rows.push(['Spell power', `+${s.spell}%`]); if (s.lifesteal) rows.push(['Lifesteal', `${s.lifesteal}%`]); if (s.speed) rows.push(['Speed', `+${s.speed}%`]); if (s.regen) rows.push(['Regen', `${s.regen}/s`]); if (s.thorns) rows.push(['Thorns', String(s.thorns)]); if (s.gold) rows.push(['Gold find', `+${s.gold}%`]); if (s.damage) rows.push(['Bonus damage', `+${s.damage}%`]); if (s.cdr) rows.push(['Cooldowns', `-${Math.min(50, s.cdr)}%`]);
        $('hero-stats').innerHTML = rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');

        const grid = $('inventory-grid'), sell = this.mode === 'shop'; grid.innerHTML = '';
        p.inventory.forEach((it, i) => {
            const c = this.cell(it, this.sel === i ? 'selected' : '', sell && it ? `Click to sell for ${this.sellPrice(it)} gold` : it ? 'Click twice or right-click to use' : '');
            c.onclick = () => {
                if (sell) { if (it) this.sell(i); return; }
                if (this.sel === i) { this.sel = -1; p.useItem(i, g); this.after(); return; }
                if (this.sel >= 0) { [p.inventory[i], p.inventory[this.sel]] = [p.inventory[this.sel], p.inventory[i]]; this.sel = -1; } else if (it) this.sel = i;
                this.drawBag();
            };
            c.oncontextmenu = e => { e.preventDefault(); if (!it) return; if (sell) this.sell(i); else { this.sel = -1; p.useItem(i, g); this.after(); } };
            grid.append(c);
        });
        const act = $('inv-actions'); act.innerHTML = '';
        const it = this.sel >= 0 ? p.inventory[this.sel] : null, take = () => { const x = p.inventory[this.sel]!; p.inventory[this.sel] = null; this.sel = -1; return x; };
        if (it && !sell) {
            const verb = (EQUIP_TYPES as readonly string[]).includes(it.type) ? 'Equip' : it.crafted ? /flask|bomb/.test(it.id) ? 'Throw at the cursor' : 'Use' : it.type === 'potion' ? 'Drink' : it.type === 'spellbook' ? 'Learn' : 'Look at';
            act.append(button(verb, () => { const i = this.sel; this.sel = -1; p.useItem(i, g); this.after(); }));
            for (const c of g.roster) if (c !== p && !c.downed) act.append(button(`Give to ${c.name.split(' ')[0]}`, () => { if (!c.inventory.includes(null)) { g.log(`${c.name}'s pack is full!`); return; } c.addItem(take()); audio.play('equip'); this.drawBag(); }));
            if (this.mode === 'loot' && this.source) act.append(button('Put in chest', () => { this.source!.inventory!.push(take()); this.drawBag(); this.drawLoot(this.source!); }));
            act.append(button('Drop', () => { g.drop(p.x, p.y, take(), 70); this.drawBag(); }));
        } else {
            act.append(button('Sort', () => { p.inventory = [...p.inventory.filter(Boolean).sort((a, b) => byType(a!, b!) || b!.value - a!.value), ...p.inventory.filter(x => !x)]; this.sel = -1; this.drawBag(); }));
            if (sell) act.append(button('Sell gear worse than equipped', () => {
                let n = 0, total = 0; p.inventory.forEach((x, i) => { if (x && (EQUIP_TYPES as readonly string[]).includes(x.type) && !x.affixes?.length && !x.legend && x.value <= (p.equipment[x.type as EquipSlot]?.value || 0)) { total += this.sellPrice(x); this.sell(i, true); n++; } });
                g.log(n ? `Sold ${n} items for ${total} gold.` : 'Nothing worse than what you are wearing.'); audio.play(n ? 'coin' : 'deny'); this.refresh();
            }));
        }
        $('inv-hint').textContent = sell ? 'Click an item to sell it. The merchant will sell it back for the same price.' : 'Click to pick up, click again to use. Right-click uses at once.';
    }
    private after() { if (this.isOpen('inventory-panel')) this.drawBag(); }

    // ── People and things you can talk to ──────────────────────────────────
    begin(e: Entity, mode: NonNullable<UI['mode']>, title: string) { this.source = e; this.mode = mode; $('int-title').textContent = title; $('int-body').innerHTML = ''; $('interaction-panel').className = `window parchment ${mode}`; $('game-view').classList.toggle('shopping', mode === 'shop'); this.open('interaction-panel'); this.game.setPause('talk', mode !== 'loot'); this.hideTooltip(); this.sel = -1; this.after(); return $('int-body'); }
    checkDistance() { const s = this.source; if (s && Math.hypot(s.x - this.game.player.x, s.y - this.game.player.y) > 300) this.close('interaction-panel'); }

    openMerchant(e: Entity) {
        const b = this.begin(e, 'talk', e.name), say = el('p', 'speech'); say.textContent = e.god ? 'Everything that was, is, or will be forged. Take what you like.' : MERCHANT_DIALOGUES[Math.floor(Math.random() * MERCHANT_DIALOGUES.length)];
        const q = el('div', 'quest-box'), draw = () => { q.innerHTML = ''; this.drawQuest(q, true, draw); }; draw();
        const row = el('div', 'row'); row.append(button('View merchandise', () => { if (e.god) e.inventory = e.inventory!.length ? e.inventory : Level.godStock(); this.openShop(e); }, 'btn big'), button('Improve my gear', () => { this.begin(e, 'forge', `${e.name}'s forge`); this.drawForge(e); }, 'btn big'), button('Workbench', () => this.openWorkbench(e, () => this.openMerchant(e)), 'btn big'), button('Farewell', () => this.close('interaction-panel'), 'btn'));
        b.append(say, q, row);
    }
    private drawQuest(box: HTMLElement, atMerchant: boolean, redraw: () => void) {
        const { game: g } = this, q: Quest | null = g.quest; if (!q) { box.append(el('p', '', 'No quest at the moment.')); return; }
        box.append(el('div', '', `<h4>${esc(q.name)}</h4><p>${esc(q.desc)}</p><div class="bar quest"><i style="width:${q.progress / q.target * 100}%"></i><span>${q.progress} / ${q.target}</span></div><p class="reward">Reward: ${q.reward} skill point${q.reward > 1 ? 's' : ''}</p>`));
        if (!atMerchant) { box.append(el('p', 'hint', q.completed ? 'Done! Visit any merchant to claim it.' : 'Merchants hand out rewards and new quests.')); return; }
        if (q.completed) box.append(button('Claim reward', () => { g.claimQuest(); redraw(); }, 'btn big'));
        else box.append(button(`Ask for another (${g.rerollCost} gold)`, () => { g.rerollQuest(); redraw(); }));
    }

    /** Spend gold on what you already wear: a sure upgrade, or new bonus stats at random. */
    drawForge(e: Entity, back = () => this.openMerchant(e)) {
        const { game: g } = this, p = g.player, b = $('int-body'); b.innerHTML = ''; this.hideTooltip();
        b.append(el('p', 'purse', `Your gold: <b>${g.rich ? '∞' : g.gold.toLocaleString()}</b>`), el('p', 'hint', 'Tempering makes an item stronger for good. Reforging replaces its bonus stats with new ones.'));
        const list = el('div', 'col'); b.append(list);
        const pay = (cost: number, run: () => void) => { if (!g.rich) { if (g.gold < cost) { this.toast('Not enough gold'); audio.play('deny'); return; } g.gold -= cost; } run(); p.recalc(); audio.play('equip'); audio.play('level', 0.4); this.drawForge(e, back); };
        for (const t of EQUIP_TYPES) {
            const it = p.equipment[t]; if (!it) continue;
            const w = el('div', 'ware forge'), a = el('div', '', `<b class="r-${it.rarity}">${esc(it.name)}${it.temper ? ` +${it.temper}` : ''}</b><span>${this.statLine(it)}</span>`), c1 = temperCost(it), c2 = reforgeCost(it, g.currentDepth);
            const full = (it.temper || 0) >= MAX_TEMPER, b1 = button(full ? 'Perfect' : `Temper: +${temperGain(it)} for ${c1} gold`, () => pay(c1, () => temper(it))), b2 = button(`Reforge: ${c2} gold`, () => pay(c2, () => reforge(it, g.currentDepth))); b1.disabled = full || (!g.rich && g.gold < c1); b2.disabled = !g.rich && g.gold < c2;
            w.append(this.cell(it), a, b1, b2); list.append(w);
        }
        list.append(button('Back', back));
    }

    private price(it: Item, god = false) { return god || this.game.rich ? 0 : (it as any).soldFor ?? Math.ceil(it.price * (1 + this.game.currentDepth * 0.05) * (this.game.allTwists.includes('gilded') ? 2 : 1)); }
    private sellPrice(it: Item) { return Math.max(1, Math.floor(it.price * 0.25)); }
    private filter = 'all'; private query = '';
    private openShop(e: Entity) {
        this.filter = 'all'; this.query = ''; this.begin(e, 'shop', e.god ? 'Everything, free of charge' : `${e.name}'s wares`);
        if (!this.isOpen('inventory-panel')) this.open('inventory-panel'); this.sel = -1; this.drawBag(); this.drawShop(e);
    }
    private drawShop(e: Entity) {
        const { game: g } = this, b = $('int-body'); b.innerHTML = '';
        const bar = el('div', 'filters'); for (const t of ['all', 'weapon', 'helmet', 'chestplate', 'leggings', 'boots', 'potion', 'spellbook']) { const n = t === 'all' ? e.inventory!.length : e.inventory!.filter(i => i.type === t).length; if (!n && t !== 'all') continue; const x = button(t === 'all' ? 'All' : TYPE_NAME[t], () => { this.filter = t; this.drawShop(e); }, `chip ${this.filter === t ? 'on' : ''}`); bar.append(x); }
        const purse = el('p', 'purse', `Your gold: <b>${g.rich ? '∞' : g.gold.toLocaleString()}</b>`); b.append(purse, bar);
        const grid = el('div', 'merchant-grid');
        const fill = () => {
            const q = this.query.toLowerCase(), list = e.inventory!.filter(i => (this.filter === 'all' || i.type === this.filter) && (!q || i.name.toLowerCase().includes(q)));
            grid.innerHTML = ''; let shown = 0;
            // The God Merchant sells over a thousand things, so they are added a page at a time.
            const more = () => { list.slice(shown, shown + 60).forEach(it => grid.append(this.ware(e, it))); shown += 60; };
            more(); grid.onscroll = () => { if (shown < list.length && grid.scrollTop + grid.clientHeight > grid.scrollHeight - 200) more(); };
            if (!list.length) grid.append(el('p', 'hint', 'Nothing here.'));
        };
        if (e.inventory!.length > 40) { const i = el('input', 'search'); i.type = 'text'; i.placeholder = 'Search'; i.value = this.query; i.oninput = () => { this.query = i.value; fill(); }; i.onkeydown = k => { if (k.key === 'Escape') this.closeAll(); }; bar.append(i); }
        fill(); b.append(grid);
    }
    private ware(e: Entity, it: Item) {
        const { game: g } = this, cost = this.price(it, e.god), w = el('div', `ware ${cost > g.gold ? 'dear' : ''}`), c = this.cell(it, '', cost ? `Costs ${cost} gold` : 'Free'), t = el('div', '', `<b class="r-${it.rarity}">${esc(it.name)}</b><span>${cost ? `🪙 ${cost.toLocaleString()}` : 'Free'}</span>`);
        w.onclick = () => {
            if (cost > g.gold) { g.log('Not enough gold!'); this.toast('Not enough gold'); audio.play('deny'); return; }
            const bought = { ...it }; delete (bought as any).soldFor;
            if (!g.player.addItem(bought)) { g.log('Inventory full!'); this.toast('Your pack is full'); audio.play('deny'); return; }
            if (!g.rich) g.gold -= cost; audio.play('coin'); g.log(`Bought ${it.name}.`);
            if (!e.god) e.inventory!.splice(e.inventory!.indexOf(it), 1);
            this.drawBag(); if (!e.god) this.drawShop(e);
        };
        w.append(c, t); return w;
    }
    private sell(i: number, quiet = false) {
        const { game: g } = this, p = g.player, it = p.inventory[i]; if (!it || this.mode !== 'shop') return;
        const got = this.sellPrice(it); p.inventory[i] = null; if (!g.rich) g.gold += got;
        if (this.source && !this.source.god) this.source.inventory!.push({ ...it, soldFor: got } as Item);
        if (quiet) return; g.log(`Sold ${it.name} for ${got} gold.`); audio.play('coin'); this.refresh();
    }

    openLoot(e: Entity) { this.begin(e, 'loot', e.isCorpse ? 'Remains' : e.isSpecial ? 'Vault treasure' : 'Dungeon cache'); this.drawLoot(e); }
    private drawLoot(e: Entity) {
        const { game: g } = this, b = $('int-body'); b.innerHTML = '';
        const take = (it: Item) => {
            if (it.id === 'gold_pile') g.addGold(it.value); else if (!g.player.addItem(it)) { g.log('Inventory full!'); this.toast('Your pack is full'); audio.play('deny'); return false; }
            e.inventory!.splice(e.inventory!.indexOf(it), 1); if (it.id !== 'gold_pile') { g.log(`Took ${it.name}.`); audio.play('pickup'); } return true;
        };
        const done = () => { this.hideTooltip(); this.after(); if (!e.inventory!.length) { if (e.isCorpse) e.dead = true; this.close('interaction-panel'); } else this.drawLoot(e); };
        if (!e.inventory!.length) { b.append(el('p', 'hint', 'Empty.')); return; }
        const grid = el('div', 'merchant-grid');
        for (const it of e.inventory!) { const w = el('div', 'ware'); w.append(this.cell(it, '', 'Click to take'), el('div', '', `<b class="r-${it.rarity}">${esc(it.name)}</b><span>${this.statLine(it) || (it.id === 'gold_pile' ? 'Gold' : TYPE_NAME[it.type])}</span>`)); w.onclick = () => { take(it); done(); }; grid.append(w); }
        const all = button(this.touch.active ? 'Take all' : `Take all (${keyLabel(g.keyBinds.interact)})`, () => { for (const it of [...e.inventory!]) if (!take(it)) break; done(); }, 'btn big'); all.id = 'take-all'; b.append(grid, all);
    }

    openRecruit(e: Entity) {
        const t = COMPANION_TEMPLATES.find(c => c.role === e.role), b = this.begin(e, 'recruit', e.name), say = el('p', 'speech');
        say.textContent = e.story; const row = el('div', 'col'); b.append(el('p', 'role', `${esc(e.icon || '')} ${esc(e.role)} · ${e.maxHp} health`), say, row);
        t?.dialogueOptions.forEach(o => row.append(button(o.label, () => { say.textContent = o.response; audio.play('ui'); }, 'btn')));
        row.append(button('🏮 There is a town under the stars. Go there.', () => { this.close('interaction-panel'); sendHome(this.game, e); }, 'btn'));
        row.append(button('Join me.', () => { if (this.game.recruit(e)) this.close('interaction-panel'); else say.textContent = '“You already travel with three. There is no room for me.”'; }, 'btn big'), button('Not now.', () => this.close('interaction-panel'), 'btn'));
    }
    openChoice(e: Entity, title: string, text: string, options: { label: string; run: () => void }[]) {
        const b = this.begin(e, 'choice', title.replace(/✨/g, '').trim()), col = el('div', 'col'); b.append(el('p', 'speech', esc(text)), col);
        options.forEach(o => col.append(button(o.label, () => { this.close('interaction-panel'); o.run(); }, 'btn')));
    }
    /** Lets the interact key confirm the open loot window. */
    confirmLoot() { if (this.mode !== 'loot') return false; const b = document.getElementById('take-all'); if (b) b.click(); else this.close('interaction-panel'); return true; }

    // ── Skills ─────────────────────────────────────────────────────────────
    private drawSkills() {
        const { game: g } = this, p = g.player, body = $('skill-body'); body.innerHTML = ''; body.className = this.tab; this.hideTooltip();
        $('skill-title').textContent = `${p.name}'s skills`; $('skill-points-display').textContent = String(g.skillPoints);
        document.querySelectorAll<HTMLElement>('#skill-tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
        if (this.tab !== 'book') this.picked = null; $('game-view').classList.toggle('assigning', this.tab === 'book');
        if (this.tab === 'quest') { const q = el('div', 'quest-box'); this.drawQuest(q, false, () => 0); body.append(q); this.drawErrands(body); return; }
        if (this.tab === 'book') { this.drawBook(body); return; }
        const kind = this.tab, tree = kind === 'melee' ? MELEE_SKILL_TREE : SPELL_SKILL_TREE, rows = kind === 'melee' ? 4 : 3, CW = 165, RH = kind === 'melee' ? 98 : 124;
        const X = (n: { x: number }) => (n.x - 0.5) * CW, Y = (n: { y: number }) => (n.y - 0.5) * RH;
        const box = el('div', 'tree'); box.style.cssText = `width:${CW * 4}px;height:${RH * rows}px`;
        let lines = '';
        for (const n of Object.values(tree)) for (const r of n.requires) { const a = tree[r].gridPos, b = n.gridPos, on = p.unlockedSkills.has(r); lines += `<path d="M${X(a)} ${Y(a)} C ${X(a)} ${Y(a) + 50}, ${X(b)} ${Y(b) - 50}, ${X(b)} ${Y(b)}" class="${on ? 'on' : ''}"/>`; }
        box.innerHTML = `<svg width="${CW * 4}" height="${RH * rows}">${lines}</svg>`;
        for (const n of Object.values(tree)) {
            const has = p.unlockedSkills.has(n.id) || (kind === 'spell' && p.learnedSpells.has(n.id)), ok = n.requires.every(r => p.unlockedSkills.has(r)), can = !has && ok && g.skillPoints >= n.cost;
            const d = el('button', `node ${has ? 'has' : can ? 'can' : 'locked'}`, `<span>${n.icon}</span><b>${esc(n.name)}</b><small>${has ? 'Learned' : ok ? `${n.cost} point${n.cost > 1 ? 's' : ''}` : 'Locked'}</small>`);
            d.style.left = `${X(n.gridPos)}px`; d.style.top = `${Y(n.gridPos)}px`;
            const why = has ? '' : !ok ? `<p class="tt-diff down">Needs ${n.requires.filter(r => !p.unlockedSkills.has(r)).map(r => tree[r].name).join(', ')}</p>` : g.skillPoints < n.cost ? '<p class="tt-diff down">Not enough skill points</p>' : '<p class="tt-diff up">Click to learn</p>';
            d.onmouseenter = e => this.tip(this.abilityHtml(kind, n.id, why), e); d.onmouseleave = () => this.hideTooltip();
            d.onclick = () => { if (!has && p.unlockSkill(n.id, kind, g)) { this.toast(`${n.icon} ${n.name} learned`); this.drawSkills(); } }; box.append(d);
        }
        body.append(box);
    }
    /** Everything people in Lanternrest have asked you for, and who is ahead of you. */
    private drawErrands(body: HTMLElement) {
        const g = this.game, list = active(g), ask = waiting(g), r = g.rival && !g.shut ? rivalById(g.rival.id) : null; if (g.custom) return;
        if (r && (bondOf(g, r.id).met || g.rival!.race)) { const c = g.rival!.race; body.append(el('h4', '', 'Also in here'), el('div', 'quest-box', `<b>${r.icon} ${esc(r.full)}</b><p>${c ? `Racing you to floor ${c.target} for ${c.stake} gold. Now on floor ${Math.floor(c.at)}.` : esc(r.tag)}</p>`)); }
        body.append(el('h4', '', 'For Lanternrest')); if (g.shut) { body.append(el('p', 'hint', g.brief ? 'It is a short night. Their requests will wait for a longer one.' : 'The daily dungeon is closed to everybody else. Their requests will wait.')); return; } if (!list.length) body.append(el('p', 'hint', ask.length ? `${ask[0].name} the ${ask[0].trade} has something to ask you. Look for the ! in Lanternrest.` : 'Nobody is waiting for anything. People you send home will have things to ask.'));
        for (const f of list) { const a = askOf(f)!, t = taleOf(f.trade)!, have = a.goal === 'parts' ? g.parts[a.id!] || 0 : a.goal === 'gold' ? g.gold : f.n || 0, d = el('div', 'quest-box errand', `<h4>${esc(a.title)}</h4><p><b>${esc(f.name)}, ${esc(f.trade)}.</b> ${esc(errandLine(f))}</p><div class="bar quest"><i style="width:${Math.min(1, have / a.target) * 100}%"></i><span>${Math.min(have, a.target).toLocaleString()} / ${a.target}</span></div><small>Part ${(f.story || 0) + 1} of ${t.steps.length}${errandReady(g, f) ? '. Ready: go and see them' : ''}</small>`); body.append(d); }
        const done = people(g).filter(taleDone); if (done.length) { body.append(el('h4', '', 'What they gave you')); for (const f of done) body.append(el('p', 'gift', `<b>${esc(f.name)}, ${esc(f.trade)}.</b> ${esc(taleOf(f.trade)!.gives)}`)); }
    }
    private drawBook(body: HTMLElement) {
        const p = this.game.player, wait = screens.ripeRow(this, this.game, p); if (wait) body.append(wait); body.append(el('p', 'hint', this.picked ? 'Now click a slot on the bar below, or press its key.' : 'Pick a spell or ability, then a slot on the bar below. Right-click a slot to clear it.'));
        const add = (title: string, kind: 'spell' | 'melee', ids: string[]) => {
            const g = el('div', 'book-grid'); body.append(el('h4', '', title), g);
            for (const id of ids) {
                if (!(kind === 'spell' ? SPELL_DB : MELEE_ABILITY_DB)[id]) continue; const a = shown(p, kind, id);
                const on = kind === 'spell' ? p.hotbar.includes(id) : Object.values(p.meleeSlots).includes(id), b = el('button', `spell ${on ? 'on' : ''} ${this.picked?.id === id ? 'selected' : ''}`, `<span>${a.icon}</span>${esc(a.name)}`); b.style.setProperty('--c', a.color);
                b.onmouseenter = e => this.tip(this.abilityHtml(kind, id), e); b.onmouseleave = () => this.hideTooltip(); b.onclick = () => { this.picked = this.picked?.id === id ? null : { kind, id }; this.drawSkills(); }; g.append(b);
            }
            if (!g.children.length) g.append(el('p', 'hint', 'None yet. Learn them with skill points or from spellbooks.'));
        };
        add('Spells', 'spell', [...p.learnedSpells]); add('Melee abilities', 'melee', [...p.unlockedSkills].filter(id => id !== 'basic_attack' && MELEE_SKILL_TREE[id]));
    }
    private assign(i: number) {
        const { picked } = this, p = this.game.player; if (!picked) return;
        if (picked.kind === 'melee' !== i < 4) { this.toast(picked.kind === 'melee' ? 'Abilities go in the left four slots' : 'Spells go in the right eight slots'); audio.play('deny'); return; }
        // If it is already on the bar, the two slots trade places.
        if (i < 4) { const k = `melee${i + 1}`, old = Object.keys(p.meleeSlots).find(s => p.meleeSlots[s] === picked.id); if (old) p.meleeSlots[old] = p.meleeSlots[k]; p.meleeSlots[k] = picked.id; }
        else { const n = i - 4, old = p.hotbar.indexOf(picked.id); if (old >= 0) p.hotbar[old] = p.hotbar[n]; p.hotbar[n] = picked.id; }
        this.picked = null; audio.play('equip'); this.drawSkills();
    }
    /** With a spell picked in the spellbook, pressing a slot key puts it there. */
    tryBindKey(code: string) {
        if (!this.picked) return false;
        const k = this.game.keyBinds, i = [...Array(12).keys()].find(n => k[n < 4 ? `melee${n + 1}` : `spell${n - 3}`] === code);
        if (i === undefined) return false; this.assign(i); return true;
    }

    // ── The end ────────────────────────────────────────────────────────────
    private end(title: string, text: string, cls: string, actions: HTMLElement[]) {
        const { run: r, hero, currentDepth } = this.game; this.closeAll(); document.querySelectorAll('#end-screen > .rate-row').forEach(r => r.remove()); $('end-title').textContent = title; $('end-text').textContent = text; $('end-screen').className = cls;
        $('end-stats').innerHTML = ([['Floor', currentDepth], ['Level', hero.level], ['Kills', r.kills], ['Guardians', r.bosses], ['Gold found', r.gold.toLocaleString()], ['Embers', `🔥 ${r.embers}`], ['Time', this.clock(r.time)]] as const).map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join('');
        $('end-actions').replaceChildren(...actions); $('end-screen').hidden = false;
    }
    showDeath() {
        if (this.game.custom) { this.end('YOU HAVE PERISHED', `“${this.game.custom.name}” wins this time.`, 'death', this.floorButtons()); return; }
        const short = this.game.brief, s = this.game.isSandbox || this.game.daily ? null : loadSave(short ? 'brief' : 'saga'), a: HTMLElement[] = [];
        if (s) a.push(button(`RETURN TO FLOOR ${s.currentDepth}`, () => reboot(short ? 'brief-load' : 'load'), 'menu-btn primary'));
        if (this.game.daily) a.push(button('LEADERBOARD', () => board.open(), 'menu-btn primary'));
        if (!this.game.daily) a.push(button(short ? 'ANOTHER SHORT NIGHT' : 'RESTART ODYSSEY', () => reboot(short ? 'brief' : 'new'), 'menu-btn')); a.push(button('LEAVE', () => reboot('home'), 'menu-btn quiet')); this.end('YOU HAVE PERISHED', s ? 'The dark is patient. Your last safe moment still stands.' : 'The dark is patient.', 'death', a); const q = verdictRow(this.game, false); if (q) $('end-actions').before(q);
    }
    private floorButtons() { return [button('PLAY AGAIN', () => reboot('floor'), 'menu-btn primary'), this.game.hung ? button('BACK TO THE GALLERY', () => reboot('gallery'), 'menu-btn') : button('TO THE DRAWING TABLE', () => reboot('editor'), 'menu-btn'), button('LEAVE', () => reboot('home'), 'menu-btn quiet')]; }
    /** The end of a floor somebody drew. Remembers your best time if it is on your shelf. */
    showFloorDone() {
        const g = this.game, f = g.custom!; if (!$('end-screen').hidden) return; g.setPause('victory', true); audio.play('victory'); const s = loadShelf(), code = encode(f), m = s.mine.find(o => o.code === code), t = Math.round(g.run.time), best = m?.best; if (m && (!best || t < best)) { m.best = t; saveShelf(s); }
        this.end('YOU MADE IT OUT', `“${f.name}” by ${f.author}.${best ? t < best ? ' Your best time yet!' : ` Your best is ${this.clock(best)}.` : ''}`, 'victory', this.floorButtons()); if (g.hung) { noteFinish(g.hung, g.run.time); const r = ratingRow(g.hung); if (r) $('end-actions').before(r); }
    }
    /** Out, and it is not even late. */
    showBrief(medal: number, best: boolean) {
        this.game.setPause('victory', true); const t = mmss(this.game.run.time);
        this.end('OUT BEFORE THE KETTLE BOILED', `${BRIEF_MEDALS[medal]} ${t}${best ? ', your best yet' : `. Your best is ${mmss(profile.brief.best)}`}. Six floors, three guardians, and the night is still young.`, 'victory', [button('ANOTHER SHORT NIGHT', () => reboot('brief'), 'menu-btn primary'), button('LEAVE', () => reboot('home'), 'menu-btn quiet')]); const q = verdictRow(this.game, true); if (q) $('end-actions').before(q);
    }
    showVictory() {
        this.game.setPause('victory', true); const door = this.game.level.entities.some(e => e.type === 'last-door');
        this.end('THE DUNGEON IS BROKEN', door ? 'The last guardian has fallen. Where it stood there is a small door that was not there before, and somebody behind it is crying.' : 'The last guardian has fallen, but the stairs keep going down...', 'victory', [button(door ? 'GO AND LOOK' : 'DESCEND FURTHER', () => { $('end-screen').hidden = true; this.game.setPause('victory', false); }, 'menu-btn primary'), button('SAVE & REST', () => { this.game.save(); reboot('home'); }, 'menu-btn quiet')]); const q = verdictRow(this.game, true); if (q) $('end-actions').before(q);
    }
}
