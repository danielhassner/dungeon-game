import { JOBS, SKIPPER, type Job, type JobGoal } from '../data/isles';
import { furnitureById } from '../data/home';
import { ISLETS } from '../data/steeds';
import { audio } from './Audio';
import type { Entity } from './entity';
import { charted, kinds, mapPiece } from './fishing';
import type { Game } from './Game';
import { TILE } from './iso';
import { profile, saveProfile } from './profile';

/** Captain Merrow and the list. One thing at a time, from top to bottom, across as many runs as it takes. */
export const jobNow = (): Job | null => JOBS[profile.sky.job] || null;
export function jobDone(j: Job) {
    const s = profile.sky; if (!s.told) return false;
    switch (j.goal) { case 'kinds': return kinds() >= j.n; case 'ruins': return s.ruins.length >= j.n; case 'race': return (s.medals[j.id!] || 0) >= 1; case 'silver': return (s.medals[j.id!] || 0) >= 2; default: return s.n >= j.n; }
}
export const jobCount = (j: Job) => j.goal === 'kinds' ? kinds() : j.goal === 'ruins' ? profile.sky.ruins.length : Math.min(j.n, jobDone(j) ? j.n : profile.sky.n);
/** Something happened that might be on the list. */
export function hear(g: Game, what: JobGoal) {
    const j = jobNow(), s = profile.sky; if (!j || !s.told || g.isSandbox) return; const was = s.n >= j.n; if (j.goal === what && (what === 'catch' || what === 'below' || what === 'carry') && !was) { s.n++; saveProfile(); }
    if (j.goal === what || what === 'race' && j.goal === 'silver') if (jobDone(j) && !(was && s.n >= j.n)) { g.ui.toast('Captain Merrow will want to hear this', '', j.title); audio.play('quest'); }
}
export const skipperMark = () => { const j = jobNow(); return !j ? '' : !profile.sky.told ? '!' : jobDone(j) ? '?' : '…'; };
export function askSkipper(g: Game, e: Entity) {
    const s = profile.sky, j = jobNow(), title = SKIPPER.name.toUpperCase(), bye = { label: 'Back to the fish', run: () => 0 };
    if (g.isSandbox) { g.ui.openChoice(e, title, '“The list is for people who are really here. You can fish, though. Everybody can fish.”', [bye]); return; }
    if (!j) { g.ui.openChoice(e, title, kinds() >= 17 ? '“Seventeen kinds. All of them. I have nothing left to tell you about the sky, so you will have to start telling me.”' : `“Sit down. They are biting.” (${kinds()} of 17 kinds of fish in your log.)`, [bye]); return; }
    if (!s.told) { const go = () => { s.told = true; s.n = 0; saveProfile(); audio.play('quest'); g.ui.toast(j.title, '', j.line); if (j.goal === 'carry') startCarry(g, j); else if (jobDone(j)) g.ui.hint('You have already done it. Tell them!'); }; g.ui.openChoice(e, title, `${s.job ? '' : `${SKIPPER.hello} `}${j.ask}`, [{ label: j.goal === 'carry' ? '🏃 Take it and go' : 'I will do it', run: go }, { label: 'In a while', run: () => 0 }]); return; }
    if (jobDone(j)) { g.ui.openChoice(e, title, j.done, [{ label: `Thank you, Captain (+${j.embers} embers)`, run: () => pay(g, j) }]); return; }
    g.ui.openChoice(e, title, j.goal === 'carry' ? g.carry ? '“What are you talking to me for? Run!”' : '“It went off, did it? They do that. There is more where that came from. Ready?”' : `“${j.line}. ${j.n > 1 ? `You are at ${jobCount(j)} of ${j.n}. ` : ''}No hurry. The sky is not going anywhere.”${j.goal === 'ruins' && charted() <= s.ruins.length ? ' (You need more pieces of the map. Keep fishing, and fly the courses at the Wind Post.)' : ''}`, j.goal === 'carry' && !g.carry ? [{ label: '🏃 Take it and go', run: () => startCarry(g, j) }, bye] : [bye]);
}
function pay(g: Game, j: Job) {
    const s = profile.sky; s.job++; s.n = 0; s.told = false; g.gainEmbers(j.embers); if (j.gift) { profile.home.own[j.gift] = (profile.home.own[j.gift] || 0) + 1; const f = furnitureById(j.gift); g.fx.after(0.8, () => g.ui.toast(`${f.icon} ${f.name}`, '', 'For your house in Lanternrest')); } for (let i = 0; i < (j.map || 0); i++) mapPiece(g, 'The captain had it all along');
    saveProfile(); audio.play('victory'); g.fx.burst('level', g.player.x, g.player.y, '#7fc4ff', 1.1); g.ui.toast(s.job >= JOBS.length ? 'The list is finished' : j.title, 'big', s.job >= JOBS.length ? 'There is a second stool on the jetty. It has your name on it, spelled wrong' : `${JOBS.length - s.job} left on the list`);
}

// ── Carrying something that does not keep ──────────────────────────────────
export interface Carry { left: number; max: number; stops: string[]; name: string; icon: string; }
export function startCarry(g: Game, j: Job) { g.carry = { left: j.secs!, max: j.secs!, stops: [...j.stops!], name: j.id || (j.stops!.length > 1 ? 'Soup' : 'Moonlight'), icon: j.stops!.length > 1 ? '🍲' : '🫙' }; audio.play('quest'); g.ui.toast(`${g.carry.icon} ${g.carry.name}`, 'big', `To ${j.stops!.map(s => ISLETS.find(i => i.id === s)!.name).join(', ')}`); }
export function updateCarry(g: Game, c: Carry, dt: number) {
    if (!g.town || g.trial) { g.carry = null; return; } const p = g.player; if ((c.left -= dt) <= 0) { g.carry = null; audio.play('deny'); g.ui.toast(c.stops.length > 1 || c.icon === '🍲' ? 'It went cold' : 'The light went out', '', 'Captain Merrow has more'); return; }
    if (p.air > 0) return; const e = g.level.entities.find(o => o.type === 'prize' && c.stops.includes(o.id) && Math.hypot(o.x - p.x, o.y - p.y) < 2.6 * TILE); if (!e) return;
    c.stops = c.stops.filter(s => s !== e.id); g.fx.burst('level', e.x, e.y, '#ffe9a0', 1); g.fx.spray(e.x, e.y, '#ffe9a0', 24, 220); audio.play('pickup'); if (c.stops.length) { g.fx.text(e.x, e.y, `${c.icon} Delivered. ${c.stops.length} to go`, '#ffe9a0', 17, 110); return; } g.carry = null; hear(g, 'carry'); g.ui.toast('Delivered', 'big', `With ${c.left.toFixed(1)} seconds to spare`);
}
/** One line for the corner of the screen while something in the sky is being timed. */
export function skyLine(g: Game): string {
    const s = (n: number) => n.toFixed(1); if (g.race) { const r = g.race; return r.phase === 'count' ? 'Get ready' : `🏁 ${s(r.t)} s · ring ${r.next} of ${r.rings.length}<small>🥇 ${s(r.par[0])} &nbsp; 🥈 ${s(r.par[1])}${r.best ? ` &nbsp; best ${s(r.best)}` : ''}</small>`; }
    if (g.carry) { const c = g.carry; return `${c.icon} ${s(c.left)} s<small>${c.stops.map(k => ISLETS.find(i => i.id === k)!.name).join(' · ')}</small>`; } return '';
}
