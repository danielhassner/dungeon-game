import { stow } from './kitchen';
import { biting, JUNK, PIECES, RUINS, type Fish } from '../data/isles';
import { BIOME_DB } from '../data/world';
import { seasonOf } from '../data/weather';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { clamp, pick } from './iso';
import { BTN } from './Pads';
import type { Controls } from './Player';
import { profile, saveProfile } from './profile';
import { hear } from './skipper';

/** Fishing in the sky. Wait for the bite, then keep the light on the fish until it gives up. */
export interface Fishing {
    jetty: Entity; /** Where the float is. */ x: number; y: number; phase: 'cast' | 'wait' | 'bite' | 'reel'; t: number; held: boolean;
    fish: Fish | null; size: number; /** Where the fish and your light are on the line, 0 to 1, and how far it is already yours. */ pos: number; goal: number; turn: number; zone: number; vel: number; half: number; got: number; in: boolean;
}
export const kinds = () => Object.keys(profile.sky.fish).length;
/** How many ruins the map pieces so far have given away. */
export const charted = () => Math.min(RUINS.length, Math.floor(profile.sky.map / PIECES));
export const landAt = (g: Game) => { const b = g.level.biomeAt(g.player.x, g.player.y); return Object.keys(BIOME_DB).find(k => BIOME_DB[k] === b) || 'crypt'; };

export function castLine(g: Game, e: Entity) {
    const p = g.player; if (g.inFight) { g.log('Not with company.'); audio.play('deny'); return; } if (p.mounted) p.mounted = null; if (p.air > 0) return;
    const d = 150 + Math.random() * 60; g.fishing = { jetty: e, x: e.x + Math.cos(e.a) * d, y: e.y + Math.sin(e.a) * d, phase: 'cast', t: 0.5, held: true, fish: null, size: 0, pos: 0.3, goal: 0.5, turn: 0, zone: 0.25, vel: 0, half: 0.16, got: 0.34, in: true }; p.moving = false; p.face = Math.cos(e.a) - Math.sin(e.a) >= 0 ? 1 : -1; audio.play('dash', 0.5);
}
export function stopFishing(g: Game, why = '') { if (!g.fishing) return; g.fishing = null; if (why) g.fx.text(g.player.x, g.player.y, why, '#dff2ff', 15, 100); }
/** Mouse, key, touch button or controller: anything you could reasonably hold down. */
const holding = (g: Game) => g.input.mouse.left || g.input.isDown(g.keyBinds.interact) || g.input.isDown(g.keyBinds.dash) || !!g.pads.first && [BTN.a, BTN.x, BTN.rt].some(b => g.pads.first!.down(b));
export function updateFishing(g: Game, f: Fishing, dt: number, c: Controls) {
    const p = g.player, now = holding(g) || c.attack, tap = now && !f.held; f.held = now; f.t -= dt; g.input.consumeClick(); p.moving = false; p.swingTime = 0;
    if (p.flash > 0 || p.downed || g.inFight) { stopFishing(g, 'It got away'); return; }
    if (c.dir && f.phase !== 'reel') { stopFishing(g); return; }
    switch (f.phase) {
        case 'cast': if (f.t <= 0) { f.phase = 'wait'; f.t = 1.4 + Math.random() * 3.4; g.fx.burst('ring', f.x, f.y, '#dff2ff', 0.5, { r: 40 }); audio.play('coin', 0.3); } break;
        case 'wait': if (tap && f.t > 0.25) { stopFishing(g, 'You reel it in'); audio.play('ui'); } else if (f.t <= 0) { f.phase = 'bite'; f.t = 1.05; audio.play('star'); g.fx.burst('shockwave', f.x, f.y, '#fff1b0', 0.4, { r: 55 }); g.fx.spray(f.x, f.y, '#dff2ff', 10, 130); } break;
        case 'bite': if (tap) hook(g, f); else if (f.t <= 0) { f.phase = 'wait'; f.t = 1.2 + Math.random() * 2.6; g.fx.text(f.x, f.y, 'Too slow', '#b9c4d8', 14, 60); } break;
        case 'reel': {
            const q = f.fish!; f.vel += (now ? 3.1 : -2.7) * dt; f.vel *= Math.exp(-dt * 1.3); f.zone += f.vel * dt; if (f.zone < f.half) { f.zone = f.half; f.vel = Math.abs(f.vel) * 0.3; } if (f.zone > 1 - f.half) { f.zone = 1 - f.half; f.vel = -Math.abs(f.vel) * 0.3; }
            if ((f.turn -= dt) <= 0) { f.turn = (0.55 + Math.random() * 1.3) * (1.35 - q.pull * 0.13); f.goal = clamp(f.pos + (Math.random() - 0.5) * (0.5 + q.pull * 0.17), 0.05, 0.95); } const s = (0.2 + q.pull * 0.13) * dt; f.pos += clamp(f.goal - f.pos, -s, s);
            f.in = Math.abs(f.pos - f.zone) < f.half; f.got += f.in ? dt * (0.4 - q.pull * 0.022) : -dt * (0.13 + q.pull * 0.028); if (f.in && Math.random() < dt * 9) g.fx.spray(f.x, f.y, '#bfe8ff', 2, 110); if (f.got >= 1) landed(g, f); else if (f.got <= 0) { stopFishing(g, 'It got away'); audio.play('deny'); } break;
        }
    }
}
function hook(g: Game, f: Fishing) {
    const sky = profile.sky; audio.play('pickup'); const list = biting({ town: !!g.town, land: landAt(g), season: seasonOf(g.currentDepth).id, weather: g.level.weather, kinds: kinds() });
    if (Math.random() < 0.05 && kinds()) { f.fish = null; stopFishing(g); g.dropGold(g.player.x, g.player.y, 6 + g.currentDepth * 4); g.ui.toast('That is not a fish', '', pick(JUNK)); return; }
    // A kind you have never met is twice as likely, so the last page of the log does not take a year.
    const w = (q: Fish) => q.often * (sky.fish[q.id] ? 1 : 2); let r = Math.random() * list.reduce((s, q) => s + w(q), 0); let q = list[0]; for (const o of list) { q = o; if ((r -= w(o)) <= 0) break; }
    const big = Math.pow(Math.random(), 1.6); f.fish = q; f.size = Math.round(q.size[0] + (q.size[1] - q.size[0]) * big); f.phase = 'reel'; f.half = 0.175 - q.pull * 0.011 + Math.min(0.03, kinds() * 0.003); f.zone = f.half + 0.05; f.turn = 0.5; f.goal = f.pos = 0.22;
}
function landed(g: Game, f: Fishing) {
    const q = f.fish!, sky = profile.sky, p = g.player, had = sky.fish[q.id], first = !had, record = !!had && f.size > had.best; g.fishing = null; audio.play(first ? 'boon' : 'level'); g.fx.burst('level', p.x, p.y, q.fin, 1); g.fx.spray(f.x, f.y, '#dff2ff', 26, 260);
    if (!g.isSandbox) { sky.fish[q.id] = { n: (had?.n || 0) + 1, best: Math.max(had?.best || 0, f.size) }; g.count('fish'); bottle(g); saveProfile(); hear(g, 'catch'); if (!g.town) hear(g, 'below'); if (first) { hear(g, 'kinds'); g.gainEmbers(2 + q.pull); } }
    const gold = Math.round(q.gold * (1 + g.currentDepth * 0.16) * (0.7 + f.size / q.size[1] * 0.6)), eat = EATS[q.eat], e: Entity = { x: p.x, y: p.y, type: 'relic', dead: false };
    g.ui.openCatch(e, q, `${f.size < 100 || q.id === 'fog' ? `${f.size} cm` : `${(f.size / 100).toFixed(2)} m`}`, first ? 'A new kind!' : record ? 'Your biggest yet!' : '', [
        { label: `🪙 Sell it (${gold} gold)`, run: () => { g.addGold(gold); } }, { label: `🍲 ${eat.label}`, run: () => { eat.run(g); audio.play('potion'); } },
        { label: '🍳 Keep it for the kitchen', run: () => { stow(g, `fish:${q.id}`); g.fx.text(p.x, p.y, '🐟 For the larder', '#bfe8ff', 16, 80); audio.play('pickup'); } }, { label: '🌊 Let it go (+1 ember)', run: () => { g.gainEmbers(1); g.fx.spray(f.x, f.y, q.color, 18, 180); audio.play('wish'); } },
    ]);
}
const EATS: Record<Fish['eat'], { label: string; run: (g: Game) => void }> = {
    heal: { label: 'Cook it for everyone (heals 60%)', run: g => g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp * 0.6, g); }) }, haste: { label: 'Cook it for everyone (fast for 90 seconds)', run: g => g.roster.forEach(c => { c.hasteTimer = Math.max(c.hasteTimer, 90); }) },
    ult: { label: 'Cook it for everyone (ultimates ready)', run: g => g.roster.forEach(c => { c.ult = 100; }) }, power: { label: 'Cook it for everyone (stronger spells for 45 seconds)', run: g => g.roster.forEach(c => { c.powerTimer = Math.max(c.powerTimer, 45); }) }, ward: { label: 'Cook it for everyone (the next hit does nothing)', run: g => g.roster.forEach(c => { c.ward = true; }) },
};
/** Bottles come up with the fish now and then, and never more than four catches apart while there is still something to find. */
function bottle(g: Game) { const s = profile.sky; if (s.map >= PIECES * RUINS.length) return; s.dry++; if (s.dry < 4 && Math.random() > 0.2) return; s.dry = 0; g.fx.after(0.4, () => mapPiece(g, 'There was a bottle on the line')); }
export function mapPiece(g: Game, how: string) {
    const s = profile.sky; if (g.isSandbox || s.map >= PIECES * RUINS.length) return; const before = charted(); s.map++; saveProfile(); g.townKey = '';
    if (charted() > before) { const r = RUINS[charted() - 1]; g.ui.toast('The map is whole', 'big', `${r.name} is just off the far side of Lanternrest, behind the houses`); g.log(`The pieces fit. ${r.name}. Look for a new island when you come home.`); audio.play('quest'); if (g.town && !g.trial) g.ui.hint('The island will be there the next time you come home.'); }
    else { g.ui.toast('A piece of a map', '', `${how}. ${s.map % PIECES} of ${PIECES}`); audio.play('quest'); }
}
export { placeJetty } from './jetty';
