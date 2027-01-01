import { FAMILIARS, TWISTS } from '../data/classes';
import { bagText, BOONS, boonById, SETS } from '../data/powers';
import { ITEM_POOL, getRandomLoot, legendaryDrop, lootMood } from '../data/items';
import { REACTIONS, STORIES, type Chapter } from '../data/stories';
import { BIOME_DB, ENEMY_DB, floorHp, HAZARD } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick, TILE } from './iso';
import { Level } from './Level';
import type { Player } from './Player';
import { star, zap } from './powers';
import { profile, saveProfile } from './profile';
import { FINALES } from '../data/finales';
import { rnd } from './rng';
import { rivalById } from '../data/rivals';
import { updateLast } from './ending';
import { hasPerk } from './glide';

/** The things that happen between fights: boons, rifts, wells, familiars, and the stories of your companions. */

// ── Boons ──────────────────────────────────────────────────────────────────
export function rollBoons(g: Game) {
    const p = g.hero, left = BOONS.filter(b => (p.boons[b.id] || 0) < b.max && !(b.power && p.has(b.power))), n = p.has('fourthCard') ? 4 : 3, out: typeof BOONS = [];
    const weight = (tier: number) => tier === 1 ? 6 : tier === 2 ? 3.4 : 1.2 + g.currentDepth * 0.16;
    while (out.length < n && left.length) {
        let r = Math.random() * left.reduce((s, b) => s + weight(b.tier), 0), i = 0; while (i < left.length - 1 && (r -= weight(left[i].tier)) > 0) i++;
        out.push(left.splice(i, 1)[0]);
    }
    return out;
}
export function takeBoon(g: Game, id: string) {
    const p = g.hero, b = boonById[id]; p.boons[id] = (p.boons[id] || 0) + (b.stats && g.twists.includes('blessed') ? 2 : 1);
    const before = p.maxHp; p.recalc(); if (p.maxHp > before) p.heal(p.maxHp - before);
    audio.play('boon'); g.fx.burst('level', p.x, p.y, '#ffe9a0', 1.1); g.fx.spray(p.x, p.y, '#ffe9a0', 26, 260); g.log(`${b.icon} ${b.name} is yours.`); g.updateMood();
}

// ── Rift trials ────────────────────────────────────────────────────────────
export interface Trial { /** What the corner of the screen calls it. */ name?: string; wave: number; waves: number; home: Level; x: number; y: number; secret: boolean; rest: number; done: boolean; /** Whose last battle this is. */ hero?: Player; half?: boolean; /** A duel with a rival, or what is behind the last door. */ duel?: string; last?: boolean; phase?: number; lamps?: number; /** Which of the places on the map this is, and which of its lamps you have lit. */ ruin?: string; lit?: number[]; /** Glim's first stair. */ lesson?: boolean; }
const REALMS = ['astral', 'garden', 'void', 'frozen', 'magma', 'golden'];

export function openRift(g: Game, e: Entity) {
    g.save(); e.used = true;
    const secret = !!e.secret, arena = Level.arena(g.currentDepth + 1, secret ? 'garden' : pick(REALMS));
    g.trial = { wave: 0, waves: 3, home: g.level, x: e.x, y: e.y, secret, rest: 1.6, done: false };
    e.dead = true; g.moveTo(arena, arena.spawnX, arena.spawnY); arena.fog.forEach(r => r.fill(2)); arena.vis.fill(1);
    audio.play('portal'); g.ui.toast(secret ? 'Something is looking at you' : 'Rift trial', 'big', secret ? 'Do not blink' : `${BIOME_DB[arena.biomeMap[14][14]].name} · survive three waves`);
}
/** The last page of a companion's story, in a place of its own. */
export const canFinish = (c: Player) => c.bond >= 3 && !c.ascended && !!FINALES[c.role];
export function openFinale(g: Game, c: Player) {
    if (!canFinish(c) || !g.isSafe()) return false; const f = FINALES[c.role]; g.save();
    const arena = Level.arena(g.currentDepth + 1, f.biome); g.trial = { wave: 0, waves: 1, home: g.level, x: g.player.x, y: g.player.y, secret: false, rest: 2.6, done: false, hero: c };
    g.moveTo(arena, arena.spawnX, arena.spawnY); arena.fog.forEach(r => r.fill(2)); arena.vis.fill(1); g.roster.forEach(o => { o.heal(o.maxHp); if (o.downed) g.revive(o); });
    audio.play('portal'); g.ui.toast(f.place, 'big', `${c.name}’s last page`); c.say = f.arrive; c.sayTimer = 4.2; return true;
}
export function updateTrial(g: Game, t: Trial, dt: number) {
    if (t.ruin) return; if (t.last) { updateLast(g, t, dt); return; } if (t.duel) { if (!t.done && !t.wave && (t.rest -= dt) <= 0) { t.wave = 1; g.level.spawnSecretBoss(rivalById(t.duel)!.boss, 1.9); } return; }
    if (t.hero && !t.half && g.foes[0] && g.foes[0].hp! < g.foes[0].maxHp! * 0.5) { t.half = true; const f = FINALES[t.hero.role]; if (t.hero.downed) g.revive(t.hero); t.hero.say = f.half; t.hero.sayTimer = 4.2; t.hero.ult = 100; t.hero.powerTimer = 10; t.hero.hasteTimer = 10; g.fx.burst('ult', t.hero.x, t.hero.y, f.color, 1.2); audio.play('ult'); g.ui.toast(t.hero.name, 'ult', 'remembers who they are'); }
    if (t.done || g.foes.length) return;
    if ((t.rest -= dt) > 0) return;
    if (t.secret || t.hero ? t.wave >= 1 : t.wave >= t.waves) { finish(g, t); return; }
    t.wave++; t.rest = 1.4;
    if (t.hero) { g.level.spawnSecretBoss(FINALES[t.hero.role].boss, 1.25); return; }
    if (t.secret) { g.level.spawnSecretBoss(); return; }
    const n = 3 + t.wave * 2 + Math.floor(g.currentDepth / 4), pool = [...BIOME_DB[g.level.biomeMap[14][14]].enemyPool, 'Skeleton', 'Star Jelly', 'Wraith'];
    g.ui.toast(`Wave ${t.wave} of ${t.waves}`);
    for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, s = g.level.freeSpot(g.level.spawnX + Math.cos(a) * 6.3 * TILE, g.level.spawnY + Math.sin(a) * 6.3 * TILE);
        const m = g.level.makeEnemy(s.x, s.y, pick(pool), t.wave === t.waves && i === 0 ? pick(['frenzied', 'armored', 'vampiric']) : undefined);
        Object.assign(m, { awake: true, disguised: false, hp: m.hp! * 0.7, maxHp: m.maxHp! * 0.7 }); g.level.entities.push(m); g.fx.burst('implode', s.x, s.y, '#b9a4ff', 0.5, { r: 70 });
    }
    audio.play('dark');
}
function finish(g: Game, t: Trial) {
    if (t.hero) {
        const c = t.hero, f = FINALES[c.role]; t.done = true; g.level.bossAlive = false; if (c.downed) g.revive(c); c.ascended = true; c.recalc(); c.heal(c.maxHp, g); c.wingsTimer = 14; c.say = ''; g.count('finales'); g.gainEmbers(20);
        if (!g.isSandbox && !profile.heroes.includes(c.role)) profile.heroes.push(c.role); audio.play('ult'); audio.play('victory');
        g.fx.burst('pillar', c.x, c.y, f.color, 1.6); g.fx.burst('level', c.x, c.y, f.color, 1.6); g.fx.spray(c.x, c.y, f.color, 70, 480); g.ui.toast(`${c.name}, ${f.title}`, 'big', bagText(f.gift)); g.log(`${c.name} is now ${f.title}.`);
        g.drop(g.level.spawnX, g.level.spawnY, legendaryDrop(g.currentDepth + 1), 60); g.level.entities.push({ x: g.level.spawnX, y: g.level.spawnY, type: 'rift-home', dead: false }); g.pendingBoons++; saveProfile();
        g.fx.after(1.6, () => { const at = { x: g.player.x, y: g.player.y, type: 'relic' as const, dead: false }; g.ui.openChoice(at, f.title.toUpperCase(), f.won, [{ label: 'Stay a moment', run: () => 0 }]); }); return;
    }
    t.done = true; g.level.bossAlive = false; g.count('rifts'); g.gainEmbers(t.secret ? 25 : 8); audio.play('victory'); g.ui.toast(t.secret ? 'The Eye is closed' : 'Trial complete', 'big', 'A gift, and the way home');
    const { spawnX: x, spawnY: y } = g.level; g.drop(x, y, legendaryDrop(g.currentDepth), 60); if (t.secret) g.drop(x, y, legendaryDrop(g.currentDepth + 2), 90);
    g.level.entities.push({ x, y, type: 'rift-home', dead: false }); g.pendingBoons++;
}
export function leaveRift(g: Game) {
    const t = g.trial; if (!t) return;
    // Anything left on the floor of the arena comes home with you.
    const loose = g.level.entities.filter(e => e.type === 'item_drop' && e.item);
    g.trial = null; g.moveTo(t.home, t.x, t.y); loose.forEach(e => g.drop(t.x, t.y, e.item!, 60)); audio.play('portal'); g.save();
}

// ── Wishing wells ──────────────────────────────────────────────────────────
export const wishCost = (g: Game) => 25 + g.currentDepth * 20;
export function makeWish(g: Game, e: Entity): string {
    const p = g.player, cost = wishCost(g); if (!g.rich) { if (g.gold < cost) { audio.play('deny'); return 'The well is patient. Your purse is empty.'; } g.gold -= cost; }
    e.uses--; if (e.uses <= 0) e.used = true; g.count('wishes'); audio.play('wish'); g.fx.spray(e.x, e.y, '#ffd75a', 20, 220);
    const r = Math.random() - (p.has('fortune') ? 0.03 : 0);
    if (r < 0.05) { const it = legendaryDrop(g.currentDepth); g.drop(e.x, e.y, it, 60); return `The water glows. ${it.name} rises out of it.`; }
    if (r < 0.15) { g.pendingBoons++; return 'Someone up there heard you. Choose a boon.'; }
    if (r < 0.35) { const it = getRandomLoot(g.currentDepth + 1, 400 + g.currentDepth * 110, 1, false, 1)[0]; g.drop(e.x, e.y, it, 60); return `The well gives up ${it.name}.`; }
    if (r < 0.55) { g.dropGold(e.x, e.y, cost * (2 + Math.random() * 2)); return 'The coins come back, and they brought friends.'; }
    if (r < 0.72) { g.roster.forEach(c => c.heal(c.maxHp * 0.5, g)); return 'Warm light washes over everyone.'; }
    if (r < 0.8) { p.ult = 100; return 'Your heart starts to hum. Your ultimate is ready.'; }
    if (r < 0.9) { g.level.entities.push({ ...g.level.makeEnemy(e.x, e.y + 70, 'Treasure Imp'), awake: true }); return 'A treasure imp climbs out, wearing your coin as a hat!'; }
    if (r < 0.95) { g.summon(e, 'Slime', 3); return 'The well burps.'; }
    return 'A ripple. Nothing more. It might have been a good wish anyway.';
}

// ── Hazards ────────────────────────────────────────────────────────────────
const FLYERS = ['Dream Moth', 'Star Jelly', 'Wraith', 'Ice Wraith', 'Banshee', 'Phantasm', 'Scrap Drone', 'Animated Tome', 'Void Reaver'];
const AT_HOME: Record<number, string[]> = { [HAZARD.lava]: ['Fire Elemental', 'Magma Ogre'], [HAZARD.poison]: ['Slime', 'Plague Rat', 'Hydromancer'], [HAZARD.rift]: ['Astral Sentinel'] };
export function updateHazards(g: Game) {
    const { level } = g;
    for (const c of g.roster) {
        if (c.downed) continue; const h = level.hazardAt(c.x, c.y);
        if (!h || h === HAZARD.ice) { c.safe = { x: c.x, y: c.y }; continue; }
        if (c.hazardCd > 0 || c.dashTimer > 0 || c.has('hazardWalker') || c.invuln > 0 || c.air > 0 || hasPerk(c, 'sure')) continue;
        // Companions keep their heads better than you do.
        const k = c === g.player || c === g.second ? 1 : 0.35; c.hazardCd = 0.5;
        if (h === HAZARD.lava) { g.damageFriend(c, null, c.maxHp * 0.05 * k, { dot: true, color: '#ff9a3a' }); c.burnTimer = 1.6; c.burnDamage = Math.max(3, g.currentDepth * 1.4) * k; audio.play('fire', 0.4); }
        else if (h === HAZARD.poison) { c.poisonTimer = Math.max(c.poisonTimer, 3); c.poisonDamage = (2 + g.currentDepth * 1.1) * k; c.slowTimer = Math.max(c.slowTimer, 0.6); g.fx.spray(c.x, c.y, '#a5e05a', 5, 90); }
        else { g.fx.burst('implode', c.x, c.y, '#b9a4ff', 0.5, { r: 80 }); const s = c.safe || { x: level.spawnX, y: level.spawnY }; c.x = s.x; c.y = s.y; c.invuln = 1; g.damageFriend(c, null, c.maxHp * 0.12 * k, { dot: true, color: '#b9a4ff' }); g.fx.text(c.x, c.y, 'You fell through the sky', '#cfc2ff', 15, 90); audio.play('portal', 0.5); }
    }
    for (const e of g.foes) {
        if (e.boss !== undefined || !e.awake || e.hazCd > g.time || FLYERS.includes(e.enemyType!)) continue;
        const h = level.hazardAt(e.x, e.y); if (!h || AT_HOME[h]?.includes(e.enemyType!)) continue; e.hazCd = g.time + 0.5;
        if (h === HAZARD.lava) { g.damageEnemy(e, e.maxHp! * 0.09, { quiet: true, proc: true, dot: true, color: '#ff9a3a' }); g.applyEffect(e, 'burn', e.maxHp! * 0.08); }
        else if (h === HAZARD.poison) { g.applyEffect(e, 'poison', e.maxHp! * 0.06); e.wetTimer = 3; }
        else if (h === HAZARD.ice) e.wetTimer = 1.5;
        else { g.fx.burst('implode', e.x, e.y, '#b9a4ff', 0.4, { r: 70 }); g.damageEnemy(e, e.maxHp! * 0.35, { quiet: true, proc: true, color: '#b9a4ff' }); const s = level.freeSpot(e.x + (Math.random() - 0.5) * 260, e.y + (Math.random() - 0.5) * 260); e.x = s.x; e.y = s.y; }
    }
}

// ── Familiars ──────────────────────────────────────────────────────────────
export interface Pet { id: string; x: number; y: number; z: number; cd: number; face: number; leap: number; }
export const newPet = (p: Player): Pet | null => p.familiar && FAMILIARS[p.familiar] ? { id: p.familiar, x: p.x - 40, y: p.y - 40, z: 40, cd: 1, face: 1, leap: 0 } : null;
export function updatePet(g: Game, f: Pet, dt: number) {
    const p = g.player, t = g.time, tx = p.x + Math.cos(t * 0.9) * 46 - 26, ty = p.y + Math.sin(t * 0.9) * 46 - 26, k = 1 - Math.exp(-dt * 4.5), dx = (tx - f.x) * k, dy = (ty - f.y) * k;
    f.x += dx; f.y += dy; f.z = (f.id === 'cat' ? 2 : 46) + Math.sin(t * 3) * (f.id === 'cat' ? 1 : 6); if (Math.abs(dx - dy) > 0.2) f.face = dx - dy > 0 ? 1 : -1;
    f.leap = Math.max(0, f.leap - dt); if ((f.cd -= dt) > 0) return; f.cd = 0.25;
    const near = (r: number) => g.foes.filter(e => e.awake && !e.disguised && Math.hypot(e.x - f.x, e.y - f.y) < r && g.level.lineOfSight(p.x, p.y, e.x, e.y)).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
    const dmg = 8 + floorHp(g.currentDepth) * 0.07;
    switch (f.id) {
        case 'drake': { const e = near(430); if (e) { g.shoot(f.x, f.y, Math.atan2(e.y - f.y, e.x - f.x), 'ember', p, dmg, '#ff8a3a', 'circle', 'burn', { speed: 560, proc: true }); f.cd = 1.3; } break; }
        case 'cat': { const e = near(260); if (e) { f.x = e.x; f.y = e.y; f.leap = 0.3; g.fx.burst('slash', e.x, e.y, '#c9a4ff', 0.2, { angle: Math.random() * 6, r: 60 }); g.damageEnemy(e, dmg * 1.5, { by: p, proc: true, quiet: true, color: '#c9a4ff' }); f.cd = 2; } else { const b = g.level.entities.find(o => o.type === 'barrel' && !o.dead && !o.explosive && Math.hypot(o.x - f.x, o.y - f.y) < 90); if (b && Math.random() < 0.2) { f.x = b.x; f.y = b.y; f.leap = 0.3; g.damageEnemy(b, 1); } } break; }
        case 'jelly': { const e = near(300); if (e) { g.damageEnemy(e, dmg, { by: p, proc: true, quiet: true, color: '#9fe8ff' }); zap(g, p, e, 2, dmg * 0.6); g.applyEffect(e, 'chain', dmg); f.cd = 2.2; } break; }
        case 'fairy': if (p.hp < p.maxHp * 0.4 && !p.downed) { p.heal(p.maxHp * 0.1, g); g.fx.burst('heal_burst', p.x, p.y, '#8dffc8', 0.7); audio.play('heal', 0.5); f.cd = 7; } break;
    }
}

// ── Companion stories ──────────────────────────────────────────────────────
export const chapterOf = (c: Player): Chapter | null => STORIES[c.role]?.chapters[c.chapter] || null;
export const chapterDone = (c: Player) => { const ch = chapterOf(c); return !!ch && c.storyN >= ch.target; };
export function storyEvent(g: Game, goal: Chapter['goal'], role?: string) {
    for (const c of g.party) {
        const ch = chapterOf(c); if (!ch || ch.goal !== goal || c.storyN >= ch.target || (role && c.role !== role)) continue;
        c.storyN++; if (c.storyN >= ch.target) { audio.play('quest'); g.ui.toast(`${c.name.split(' ')[0]} wants to talk`, '', ch.title); g.log(`${c.name} has something to tell you.`); }
    }
}
export function finishChapter(g: Game, c: Player) {
    if (!chapterDone(c)) return; c.chapter++; c.storyN = 0; c.bond = Math.min(3, c.bond + 1); c.recalc(); c.heal(c.maxHp, g); audio.play('boon');
    g.fx.burst('level', c.x, c.y, '#ffb3d9', 1.2); g.gainEmbers(3); placeRelics(g);
    if (c.bond >= 3) { g.ui.toast(`${c.name} is sworn to you`, 'big', 'One last page is left. Look at your fellowship'); audio.play('ult'); }
}
/** Puts whatever a companion is searching for somewhere far from the entrance. */
export function placeRelics(g: Game) {
    if (g.trial) return;
    for (const c of g.party) {
        const ch = chapterOf(c); if (!ch || ch.goal !== 'relic' || c.storyN >= ch.target || g.level.entities.some(e => e.type === 'relic' && e.role === c.role)) continue;
        const { level } = g, open = level.flood(Math.floor(g.player.x / TILE), Math.floor(g.player.y / TILE)), rooms = level.rooms.filter(r => open[r.cy * level.width + r.cx] > 12); if (!rooms.length) continue;
        const r = rooms[Math.floor(rnd() * rooms.length)], s = level.freeSpot((r.cx + 0.5) * TILE + (rnd() - 0.5) * 90, (r.cy + 0.5) * TILE + (rnd() - 0.5) * 90);
        level.entities.push({ x: s.x, y: s.y, type: 'relic', role: c.role, name: ch.relic!, dead: false }); g.log(`${c.name} looks up. “It is here. On this floor.”`);
    }
}
export function speak(g: Game, kind: keyof typeof REACTIONS | 'banter') {
    const who = g.party.filter(c => !c.downed && c !== g.player && c !== g.second); if (!who.length) return;
    const c = pick(who), lines = kind === 'banter' ? STORIES[c.role]?.banter : REACTIONS[kind]; if (!lines) return; c.say = pick(lines); c.sayTimer = 4.2;
}

// ── Omens: sometimes a floor has a mind of its own ─────────────────────────
const OMENS = ['giants', 'swarm', 'glass', 'gilded', 'quick', 'volatile', 'court', 'lightsout', 'starry'];
export const rollOmen = (d: number) => d >= 3 && d % 3 !== 0 && rnd() < 0.24 ? pick(OMENS) : null;
export function skyfall(g: Game) {
    const p = g.player, a = Math.random() * 6.28, r = 60 + Math.random() * 420, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (g.level.isWall(x, y)) return;
    g.fx.warn({ x, y, r: 85, life: 1, color: '#ffb3f0', fire: () => { star(g, p, x, y, floorHp(g.currentDepth) * 0.4, 95); g.fx.after(0.32, () => g.friends.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 85) g.damageFriend(f, null, g.floorHit * 1.3, { color: '#ffb3f0' }); })); } });
}
export const twistName = (id: string) => `${TWISTS[id].icon} ${TWISTS[id].name}`;

// ── Loot leanings ──────────────────────────────────────────────────────────
export function setLootMood(g: Game) { lootMood.sets = Object.keys(g.hero.setCount).filter(s => SETS[s]); lootMood.legend = (g.hero.has('fortune') ? 0.03 : 0) + (g.difficulty.loot - 1) * 0.03; }
export const impSpoils = (g: Game) => { const l = getRandomLoot(g.currentDepth + 1, 600 + g.currentDepth * 120, 2, false, 1); if (Math.random() < 0.35) l.push(legendaryDrop(g.currentDepth)); l.push({ ...ITEM_POOL['health_potion'] }); return l; };
export const discovered = () => Object.keys(ENEMY_DB).filter(k => profile.bestiary[k]).length;
