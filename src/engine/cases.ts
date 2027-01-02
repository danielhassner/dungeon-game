import { AXES, CASES, makeMystery, traitOf, type Axis, type Mystery } from '../data/cases';
import { furnitureById } from '../data/home';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { TILE } from './iso';
import { FLOOR, type Level } from './Level';
import { profile, saveProfile } from './profile';
import { teach, thing, type Mini } from './things';
import { people, ready } from './town';

/** Lantern evenings in Lanternrest, when the night market stops by and something always goes missing. */
export const CASE_FOLK = 3; const MID = 26.5 * TILE;
export interface Evening extends Mini { m: Mystery; found: Partial<Record<Axis, string>>; told: boolean[]; out: boolean[]; wit: { hat: Entity; coat: Entity }; tries: number; prints: { x: number; y: number; a: number }[]; done: boolean; over: number; }
export const evening = (g: Game) => g.mini?.kind === 'case' ? g.mini as Evening : null;
const lent = { solved: 0, wrong: 0, seen: [] as string[], last: 0 }; export const ledger = (g: Game) => g.isSandbox ? lent : profile.cases;
export const placeWatch = (l: Level) => { const s = l.freeSpot(MID - 2.7 * TILE, MID + 2.9 * TILE); l.entities.push(thing(s.x, s.y, 'watch', { use: 'watch', name: 'Sergeant Pell, the Night Watch', tall: 74 })); };
const tell = (g: Game, t: string, s = '') => { g.ui.toast(t, '', s); audio.play('ui'); };
function askWatch(g: Game, e: Entity) {
    const m = evening(g); if (m) { g.ui.openNotebook(e); return; } const k = ledger(g), n = people(g).length, no = g.mini ? 'Not in the middle of this' : n < CASE_FOLK ? `It is a quiet beat. There are ${n} of you. Come back when there are ${CASE_FOLK}` : !g.isSandbox && !ready(g, 'case') ? 'Nothing to report. Another evening, after the next guardian falls' : '';
    g.ui.openChoice(e, 'THE NIGHT WATCH', `“Sergeant Pell. Night Watch. Well, I am the Night Watch. It is mostly me and the lantern.”\n“The market is stopping by this evening. Six visitors. And something has gone missing, because it always does. Nobody here is wicked. I only want to know who, and then I want to know why.”${k.solved ? `\nClosed so far: ${k.solved}${k.seen.length < CASES.length ? `, and ${CASES.length - k.seen.length} kinds of trouble you have not met` : '. You have met every kind of trouble there is'}.` : ''}`, no ? [{ label: no, run: () => audio.play('deny') }] : [{ label: '🔍 Take the case', run: () => beginEvening(g) }, { label: 'Not tonight', run: () => 0 }]);
}
export function beginEvening(g: Game) {
    const l = g.level, p = g.player; if (!g.town || g.mini || !l.entities.some(e => e.type === 'folk')) return; tidyEvening(g, true); p.mounted = null; const k = ledger(g), m = makeMystery((k.solved * 31 + k.wrong * 17 + g.run.bosses * 7 + profile.stats.runs * 101) % 99991, k.seen), home = l.flood(Math.floor(p.x / TILE), Math.floor(p.y / TILE), undefined, false, true), busy = () => l.entities.filter(e => e.type !== 'folk' && !e.dead);
    const free = (x: number, y: number, gap = 76) => { let best = { x: MID, y: MID + 4 * TILE }, far = 1e9; for (let b = 12; b < 42; b++) for (let a = 12; a < 42; a++) { if (l.tiles[b]?.[a] !== FLOOR || !(home[b * l.width + a] >= 0)) continue; const X = (a + 0.5) * TILE, Y = (b + 0.5) * TILE, d = Math.hypot(X - x, Y - y); if (d < far && !busy().some(e => Math.hypot(e.x - X, e.y - Y) < gap)) { far = d; best = { x: X, y: Y }; } } return best; };
    const at = free(MID + m.case.at[0] * TILE, MID + m.case.at[1] * TILE), scene = thing(at.x, at.y, 'case-scene', { use: 'clue', axis: 'step', icon: m.case.icon, id: m.case.id, name: m.case.spot, evening: true, mark: '?', markCol: '#8fe4ff', tall: 84 }); l.entities.push(scene); const b0 = Math.atan2(at.y - MID, at.x - MID) + 2.1, dq = free(MID + Math.cos(b0) * 6.4 * TILE, MID + Math.sin(b0) * 6.4 * TILE), drop = thing(dq.x, dq.y, 'case-drop', { use: 'clue', axis: 'carry', evening: true, hid: true, tall: 40 }); l.entities.push(drop);
    m.who.forEach((v, i) => { const a = i / 6 * 6.283 + 0.5, s = free(MID + Math.cos(a) * 4.9 * TILE, MID + Math.sin(a) * 4.9 * TILE, 104); l.entities.push(thing(s.x, s.y, 'visitor', { use: 'visitor', who: i, v, evening: true, name: v.name, seed: i * 1.9, tall: 84, mark: '?', markCol: '#ffd98a' })); });
    const wits = l.entities.filter(e => e.type === 'folk' && !e.rival && !e.role && e.who >= 0).sort((a, b) => (a.who * 7 + k.solved * 3) % 11 - (b.who * 7 + k.solved * 3) % 11), any = l.entities.filter(e => e.type === 'folk'), hat = wits[0] || any[0], coat = wits[1] || any[1] || hat;
    const flow = l.flood(Math.floor(drop.x / TILE), Math.floor(drop.y / TILE), undefined, false, true), prints: Evening['prints'] = []; { let x = scene.x, y = scene.y; for (let i = 0; i < 90 && Math.hypot(drop.x - x, drop.y - y) > 40; i++) { const a = l.downhill(flow, x, y) ?? Math.atan2(drop.y - y, drop.x - x); x += Math.cos(a) * 27; y += Math.sin(a) * 27; const s = i % 2 ? 7 : -7; prints.push({ x: x + Math.cos(a + 1.57) * s, y: y + Math.sin(a + 1.57) * s, a }); } }
    const e: Evening = { kind: 'case', song: 'lamplit', halt: 'Call it a night', m, found: {}, told: m.who.map(() => false), out: m.who.map(() => false), wit: { hat, coat }, tries: 0, prints, done: false, over: 0, t: 0, update, stop: q => { g.ui.closeAll(); q.mini = null; tidyEvening(q); q.updateMood(); tell(q, 'The notebook closes', 'It will still be missing when you get back'); }, line: q => lineOf(q), more: { label: '📓 Notebook', run: (q: Game) => q.ui.openNotebook({ x: q.player.x, y: q.player.y, type: 'relic', dead: false }) } };
    g.mini = e; l.evening = true; audio.play('wish'); g.updateMood(); g.ui.toast(m.case.name, 'big', `Somebody has taken ${m.case.what}`); g.fx.after(3.2, () => { if (g.mini === e) g.ui.toast('🔍 Look at the scene first', '', 'Then ask whoever has a !'); });
}
function lineOf(g: Game) { const m = evening(g)!, n = Object.keys(m.found).length, talk = m.told.filter(Boolean).length; return m.done ? `${m.m.case.icon} Case closed` : `${m.m.case.icon} ${m.m.case.name}<small>${n} of 4 clues · ${talk} of 6 stories</small>`; }
function update(g: Game, dt: number) {
    const m = evening(g)!, l = g.level; if (!g.town) { g.mini = null; return; } m.t += dt; l.night = Math.min(0.72, (l.night || 0) + dt * 0.3); if (m.done && (m.over -= dt) <= 0) { g.mini = null; g.updateMood(); }
}
/** Morning. Called every frame in town, and does nothing unless an evening has been left lying about. */
export function tidyEvening(g: Game, now = false) { const l = g.level; if (!l.evening || evening(g)) return; l.night = now ? 0 : Math.max(0, (l.night || 0) - 0.006); if (l.night > 0) return; l.evening = false; l.entities = l.entities.filter(e => !e.evening); }
function learn(g: Game, a: Axis, t: string, aloud = false) { const m = evening(g)!; if (m.found[a]) return; m.found[a] = t; audio.play('quest'); g.ui.toast(`📓 ${m.m.blur.length > 1 && a === 'coat' ? m.m.blur.map(c => traitOf('coat', c).name).join(' or ') : traitOf(a, m.m.who[m.m.guilty].traits[a]).name}`, '', aloud ? t : 'Written down'); }
/** True if this neighbor had something to say about it. */
export function witness(g: Game, e: Entity): boolean {
    const m = evening(g); if (!m || m.done) return false; const a: Axis | null = e === m.wit.hat && !m.found.hat ? 'hat' : e === m.wit.coat && !m.found.coat ? 'coat' : null; if (!a) return false;
    const t = a === 'coat' && m.m.blur.length > 1 ? `“It was dark, and I had my other glasses on. It was ${traitOf('coat', m.m.blur[0]).name}, or else it was ${traitOf('coat', m.m.blur[1]).name}. I would not swear to which.”` : traitOf(a, m.m.who[m.m.guilty].traits[a]).said; e.say = t; e.sayTimer = 7; learn(g, a, t); return true;
}
export const witnessMark = (g: Game, e: Entity) => { const m = evening(g); return !!m && !m.done && (e === m.wit.hat && !m.found.hat || e === m.wit.coat && !m.found.coat); };
teach({
    watch: { label: g => evening(g) ? 'Look at the notebook' : 'Talk to the night watch', run: askWatch },
    clue: { label: (g, e) => { const m = evening(g); return !m || m.done || e.hid || m.found[e.axis as Axis] ? '' : e.axis === 'step' ? 'Look closely' : 'Pick it up'; }, run: (g, e) => { const m = evening(g); if (!m) return; const a = e.axis as Axis, t = traitOf(a, m.m.who[m.m.guilty].traits[a]); e.mark = undefined; learn(g, a, t.said, true); if (a === 'step') { const d = g.level.entities.find(o => o.look === 'case-drop' && o.evening); if (d) { d.hid = false; d.name = 'Something on the ground'; d.mark = '?'; d.markCol = '#8fe4ff'; } m.shown = g.time; } } },
    visitor: { label: (g, e) => evening(g) ? `Talk to ${e.name}` : '', run: (g, e) => {
        const m = evening(g); if (!m) return; const i = e.who as number, v = m.m.who[i]; if (m.done) { e.say = i === m.m.guilty ? '“Thank you for asking why.”' : '“Lovely evening. Nothing missing at all.”'; e.sayTimer = 4; return; } e.mark = undefined; audio.play('ui');
        const ask = () => g.ui.openChoice(e, v.name.toUpperCase(), `${v.name} ${v.bio}.\n${m.told[i] ? v.says : v.hello}`, [...(m.told[i] ? [] : [{ label: '🕯️ Where were you at nine?', run: () => { m.told[i] = true; audio.play('pickup', 0.5); ask(); } }]), { label: '📓 Look at the notebook', run: () => g.ui.openNotebook(e) }, { label: 'Good evening to you', run: () => 0 }]); ask();
    } },
});
export const enough = (m: Evening) => Object.keys(m.found).length >= 2;
/** You say a name out loud. */
export function accuse(g: Game, at: Entity, i: number) {
    const m = evening(g); if (!m || m.done) return; const v = m.m.who[i], c = m.m.case, k = ledger(g); m.tries++;
    if (i !== m.m.guilty && m.tries < 2) { m.out[i] = true; audio.play('deny'); const x = AXES.find(a => m.found[a] && (a === 'coat' ? !m.m.blur.includes(v.traits.coat) : v.traits[a] !== m.m.who[m.m.guilty].traits[a])), o = v.withWho >= 0 ? m.m.who[v.withWho] : null; g.ui.openChoice(at, 'NOT QUITE', `“It was not me,” says ${v.name}, and is rather nice about it.\n${x ? `Sergeant Pell points at the page. “${({ hat: 'Look at the hat', coat: 'Look at the coat', carry: 'Look at what they carry', step: 'Look at the boots' })[x]}.”` : o ? `${o.name} speaks up. “They were with me.”` : '“Nobody was with me. I did say so.”'}\nYou have one more go.`, [{ label: '📓 Back to the notebook', run: () => g.ui.openNotebook(at) }]); return; }
    const right = i === m.m.guilty, s = m.m.who[m.m.guilty], who = g.level.entities.find(e => e.look === 'visitor' && e.evening && e.who === m.m.guilty); audio.play(right ? 'victory' : 'quest'); if (who) { g.fx.burst('ring', who.x, who.y, '#ffd98a', 0.8, { r: 150 }); who.sorry = true; }
    const end = (kind: 'tell' | 'help') => finish(g, m, right, kind);
    g.ui.openChoice(at, c.name.toUpperCase(), `${right ? `Everybody looks at ${s.name}.` : `“It was not ${v.name},” says a small voice. It is ${s.name}. “I cannot let you do that. It was me.”`}\n${s.sorry}\n${c.why}`, [{ label: '🏮 Tell everyone, kindly', run: () => end('tell') }, { label: '🤫 Help them put it back before anybody looks', run: () => end('help') }]); void k;
}
function finish(g: Game, m: Evening, right: boolean, kind: 'tell' | 'help') {
    if (m.done) return; const c = m.m.case, k = ledger(g), s = m.m.who[m.m.guilty], first = !k.solved && right; m.done = true; m.over = 9; m.more = undefined; m.stop = undefined; if (!g.isSandbox) g.townUsed.case = g.run.bosses; if (right) k.solved++; else k.wrong++; const fresh = !k.seen.includes(c.id); if (fresh) k.seen.push(c.id); k.last = Date.now();
    const gold = Math.round((right ? 60 : 25) * (1 + g.currentDepth * 0.25) * (kind === 'tell' ? 1.5 : 0.5)), xp = Math.round((right ? 26 : 10) * (1 + g.currentDepth * 0.5)); g.gold += gold; g.roster.forEach(c => c.gainXp(xp, g)); g.gainEmbers((right ? 4 : 1) + (kind === 'help' ? 2 : 0) + (right && m.tries === 1 ? 2 : 0));
    g.ui.toast('Case closed', 'big', c.back); g.log(`${c.name}: it was ${s.name}. ${c.back}`); g.fx.after(3.6, () => g.ui.toast(kind === 'tell' ? '🏮 Nobody is cross' : '🤫 Nobody will ever know', '', `${gold} gold${kind === 'help' ? `, and ${s.name} owes you one` : ', from a hat that was passed round'}`)); for (let i = 0; i < 10; i++) g.fx.after(i * 0.16, () => g.fx.spray(g.player.x + Math.cos(i * 2.4) * 120, g.player.y + Math.sin(i * 2.4) * 120, ['#ffd98a', '#ff9ac6', '#8fe4ff'][i % 3], 12, 190));
    for (const e of g.level.entities) { if (e.type === 'folk' && Math.random() < 0.4) { e.say = ['“So THAT is where it went.”', '“Well, I never.”', '“I had my suspicions. They were wrong.”', '“Put the kettle on, somebody.”'][Math.floor(Math.random() * 4)]; e.sayTimer = 3 + Math.random() * 3; } if (e.evening) { e.mark = undefined; if (e.look === 'case-scene') e.mended = g.time; } }
    if (g.isSandbox) return; const gifts = [first ? 'corkboard' : '', fresh && k.seen.length === CASES.length ? 'magnifier' : ''].filter(Boolean); gifts.forEach((id, i) => { profile.home.own[id] = (profile.home.own[id] || 0) + 1; const f = furnitureById(id); g.fx.after(6.6 + i * 3, () => g.ui.toast(`${f.icon} ${f.name}`, '', 'For your house')); }); saveProfile(); g.save();
}
