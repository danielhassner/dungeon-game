import { stalk } from './siege';
import { bite, BOSSES, ELITES, ENEMY_DB, floorDmg } from '../data/world';
import { ROLE_COMBAT } from '../data/companions';
import { SPELL_DB } from '../data/spells';
import { audio } from './Audio';
import type { Entity } from './entity';
import { FieldEffect } from './FieldEffect';
import type { Game } from './Game';
import type { Player } from './Player';
import { isoX, pick, TILE } from './iso';
import { rules } from './rules';
import { grudge, guardianTurn, newAbility, patrol, quirks } from './depths';
import { castUltimate } from './powers';
import { weaponClass } from '../data/items';

const to = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.atan2(b.y - a.y, b.x - a.x);
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** Walks towards a point, taking corridors when a wall is in the way. */
function chase(e: any, t: { x: number; y: number }, spd: number, dt: number, game: Game, viaPlayer: boolean) {
    const direct = game.level.lineOfSight(e.x, e.y, t.x, t.y);
    let a = to(e, t);
    // Nobody walks into a pool on purpose if there is a way around it.
    const wet = direct && [40, 80].some(d => { const x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d; return game.level.harmful(Math.floor(x / TILE), Math.floor(y / TILE)) || game.level.isAir(x, y); });
    if ((!direct || wet) && viaPlayer) { const f = game.level.flowDir(e.x, e.y); if (f !== null) a = f; }
    step(e, a, spd, dt, game);
}
function step(e: any, a: number, spd: number, dt: number, game: Game) {
    if (spd === 0) return;
    game.level.move(e, Math.cos(a) * spd * dt, Math.sin(a) * spd * dt, 15);
    e.walk = (e.walk || 0) + Math.abs(spd) * dt * 0.05; e.moving = true;
    const sx = isoX(Math.cos(a), Math.sin(a)); if (Math.abs(sx) > 0.15) e.face = sx > 0 ? 1 : -1;
}

/** Damage over time and countdowns shared by every monster. */
function tickStatus(e: Entity, dt: number, game: Game) {
    for (const k of ['burnTimer', 'slowTimer', 'fearTimer', 'weakenTimer', 'rootTimer', 'petrifiedTimer', 'blindTimer', 'cursedTimer', 'poisonTimer', 'midasTimer', 'frenzy', 'flash', 'attackCd', 'swing', 'shockTimer', 'wetTimer']) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt);
    e.dotTick = (e.dotTick ?? 0.5) - dt;
    if (e.dotTick <= 0) {
        e.dotTick = 0.5;
        const burn = e.burnTimer > 0 ? e.burnDamage || 5 : 0, poison = e.poisonTimer > 0 ? e.poisonDamage || 5 : 0;
        if (burn + poison > 0) game.damageEnemy(e, (burn + poison) * 0.5, { dot: true, quiet: true, color: burn >= poison ? '#ff9a4a' : e.bleeding ? '#ff5a6a' : '#9be86a' });
    }
}

export function updateEnemy(e: Entity, dt: number, game: Game) {
    tickStatus(e, dt, game);
    if (e.dead) return;
    e.moving = false;
    if (e.petrifiedTimer > 0) { e.windup = 0; return; }
    const { level } = game; if (e.shade && stalk(game, e, dt)) return;

    // Nearest member of the party (or summon). Vanguards draw attention to themselves.
    let target: any = null, td = Infinity;
    e.hunts ??= level.depth > 3 && e.boss === undefined && Math.random() < 0.35; // some of them walk straight past your friends to get to you
    for (const f of game.friends) { const d = gap(e, f) * (ROLE_COMBAT[f.role]?.taunt ? 0.55 : 1) * (e.hunts && f === game.player ? 0.4 : 1); if (d < td) { td = d; target = f; } }
    if (!target) return;
    td = gap(e, target);

    if (e.yielded) return;
    if (e.disguised) { if (td < 105) game.wakeMimic(e); return; }
    if (!e.awake) {
        if (td < (e.boss !== undefined ? 460 : e.asleep ? 150 : e.named ? 380 : 470) && level.lineOfSight(e.x, e.y, target.x, target.y)) game.wake(e);
        else if (e.asleep) return; else if (e.beat) { if (e.rest > 0) e.rest -= dt; else { const a = patrol(game, e); if (a !== null) step(e, a, 74, dt, game); } return; } else { if (Math.random() < dt * 0.4) e.wander = Math.random() * Math.PI * 2; if (e.wander !== undefined && Math.sin(game.time + e.x) > 0.55 && e.boss === undefined) step(e, e.wander, 40, dt, game); return; }
    }
    if (e.boss !== undefined) { updateBoss(e, target, td, dt, game); return; }
    if (e.enemyType === 'Treasure Imp') { flee(e, target, td, dt, game); return; }

    const def = ENEMY_DB[e.enemyType!] || ENEMY_DB['Skeleton'], el = e.elite ? ELITES[e.elite] : null;
    const dmg = floorDmg(level.depth) * bite(level.depth) * rules.dmg * def.dmg * (el?.dmg || 1) * (e.isSmall ? 0.6 : 1) * (e.might || 1) * grudge(game);
    let spd = def.spd * rules.speed * rules.foeSpeed * (el?.spd || 1) * (e.frenzy > 0 ? 1.7 : 1) * (e.slowTimer > 0 ? 0.45 : 1) * (e.haste || 1);
    if (e.rootTimer > 0) spd = 0;
    const sight = level.lineOfSight(e.x, e.y, target.x, target.y), a = to(e, target);
    const reach = 44 + game.radius(e) * 0.7;

    if (quirks(game, e, target, td, dt, dmg)) return;

    // Scripted charge: runs in a line and rams whatever it meets.
    if (e.charge > 0) {
        e.charge -= dt;
        const moved = level.move(e, Math.cos(e.chargeA) * 620 * dt, Math.sin(e.chargeA) * 620 * dt, 15); e.moving = true;
        for (const f of game.friends) if (gap(e, f) < reach + 6 && !e.rammed) { e.rammed = true; game.damageFriend(f, e, dmg * 1.5, { kx: Math.cos(e.chargeA), ky: Math.sin(e.chargeA), knock: 110 }); }
        if (!moved) e.charge = 0;
        return;
    }
    // Melee swing in progress.
    if (e.windup > 0) {
        e.windup -= dt;
        if (e.windup <= 0) {
            e.swing = 0.22; e.attackCd = (el?.name === 'Frenzied' ? 0.6 : 0.95) + Math.random() * 0.35;
            if (gap(e, target) < reach + 24) {
                game.damageFriend(target, e, dmg * (e.frenzy > 0 ? 1.4 : 1), { kx: Math.cos(a), ky: Math.sin(a), knock: def.size > 1.3 ? 60 : 12, effect: e.enemyType === 'Plague Rat' ? 'poison' : undefined });
                if (e.elite === 'vampiric') { e.hp = Math.min(e.maxHp!, e.hp! + dmg * 1.5); game.fx.text(e.x, e.y, '+', '#ff6a9a', 18); }
            }
        }
        return;
    }

    if (e.fearTimer > 0) { step(e, a + Math.PI, Math.abs(spd) * 1.1, dt, game); return; }
    if (e.blindTimer > 0) { e.blindA = (e.blindA || a) + (Math.random() - 0.5) * dt * 18; step(e, e.blindA, spd * 0.6, dt, game); return; }

    if (def.keep && sight) {
        // Ranged monsters hold their distance and circle.
        if (td < def.keep * 0.65) step(e, a + Math.PI, spd, dt, game);
        else if (td > def.keep * 1.25) chase(e, target, spd, dt, game, true);
        else step(e, a + Math.PI / 2 * (e.strafe ??= Math.random() < 0.5 ? 1 : -1), spd * 0.45, dt, game);
        e.face = isoX(Math.cos(a), Math.sin(a)) > 0 ? 1 : -1;
    } else if (td > reach) chase(e, target, spd, dt, game, target === game.player || !sight);

    if (td < reach + 8 && e.attackCd <= 0) { e.windup = def.size > 1.3 ? 0.5 : 0.34; e.windupMax = e.windup; e.face = isoX(Math.cos(a), Math.sin(a)) > 0 ? 1 : -1; return; }

    e.abilityCd = (e.abilityCd ?? 2) - dt;
    if (e.abilityCd <= 0 && td < 430 && sight) { useAbility(e, target, td, a, dmg, game); if (e.named) e.abilityCd *= 0.55; }
}

/** The imp never fights. It runs, sheds gold, and leaves for good after a while. */
function flee(e: Entity, t: any, td: number, dt: number, game: Game) {
    e.escape = (e.escape ?? 16) - dt; e.abilityCd -= dt;
    if (e.escape <= 0) { e.dead = true; game.fx.burst('implode', e.x, e.y, '#ff9a4a', 0.6, { r: 120 }); game.fx.spray(e.x, e.y, '#ffd75a', 20); game.log('The treasure imp slips through its portal, cackling.'); audio.play('portal'); return; }
    if (e.escape < 3 && !e.opening) { e.opening = true; game.fx.text(e.x, e.y, 'It is opening a portal!', '#ffb36a', 16, 80); }
    const spd = e.rootTimer > 0 ? 0 : 330 * (e.slowTimer > 0 ? 0.5 : 1);
    if (td < 520) {
        // Try the way out, then fan to the sides until something is open.
        const away = to(t, e) + Math.sin(game.time * 2 + e.x) * 0.5; let a = away;
        for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5]) if (!game.level.blocked(e.x + Math.cos(away + o) * 70, e.y + Math.sin(away + o) * 70, 16)) { a = away + o; break; }
        step(e, a, spd, dt, game);
    }
    if (e.abilityCd <= 0) { e.abilityCd = 1.1; game.dropGold(e.x, e.y, 6 + game.currentDepth * 3); }
}

function slam(e: Entity, r: number, delay: number, color: string, game: Game, onHit: (f: any) => void) {
    e.windup = 0; e.rootTimer = Math.max(e.rootTimer || 0, delay);
    game.fx.warn({ x: e.x, y: e.y, r, life: delay, color, fire: () => {
        if (e.dead) return;
        e.swing = 0.25;
        game.fx.burst('shockwave', e.x, e.y, color, 0.4, { r }); game.fx.spray(e.x, e.y, color, 16, 240); game.fx.kick(8); audio.play('boom', 0.7);
        game.friends.forEach(f => { if (gap(e, f) < r) onHit(f); });
    } });
}

function useAbility(e: Entity, t: any, td: number, a: number, dmg: number, game: Game) {
    const { fx, level } = game;
    const shoot = (type: string, d: number, color: string, shape: string, effect?: string, speed = 420, off = 0) => game.shoot(e.x, e.y, a + off, type, e, d, color, shape, effect, { speed });
    if (newAbility(e, t, dmg, game)) return;
    e.swing = 0.2;
    switch (e.enemyType) {
        case 'Ogre': case 'Magma Ogre':
            if (Math.random() < 0.6) {
                slam(e, 150, 0.75, e.baseColor!, game, f => game.damageFriend(f, e, dmg * 1.6, { kx: f.x - e.x, ky: f.y - e.y, knock: 90 }));
                if (e.enemyType === 'Magma Ogre') fx.after(0.8, () => { if (!e.dead) game.fields.push(new FieldEffect(e.x, e.y, 100, 3, 'fire_cloud', '#e67e22', dmg * 0.35, e)); });
                e.abilityCd = 5;
            } else { e.frenzy = 2.5; e.abilityCd = 6; fx.text(e.x, e.y, 'RAGE!', '#ff5a4a', 18, 90); audio.play('roar', 0.4); }
            break;
        case 'Lich':
            if (Math.random() < 0.7) { for (const o of [-0.22, 0, 0.22]) shoot('shadowbolt', dmg, '#b06bff', 'orb', undefined, 380, o); audio.play('dark', 0.6); e.abilityCd = 2.6; }
            else { game.summon(e, 'Skeleton', 1); game.log('Lich Summons!'); e.abilityCd = 9; }
            break;
        case 'Cultist': shoot('dark_missile', dmg, '#7a7fff', 'pulse', 'weaken', 400); audio.play('dark', 0.4); e.abilityCd = 2 + Math.random(); break;
        case 'Ice Wraith': shoot('ice_spike', dmg, '#9fd0ff', 'dart', 'slow', 520); audio.play('ice', 0.5); e.abilityCd = 2.6; break;
        case 'Giant Spider': shoot('web', dmg * 0.4, '#ecf0f1', 'orb', 'root', 460); e.abilityCd = 5.5; break;
        case 'Hydromancer': shoot('water_blast', dmg * 1.1, '#4fc0ff', 'wave', 'knockback', 440); audio.play('ice', 0.4); e.abilityCd = 3; break;
        case 'Animated Tome': shoot('arcane_page', dmg, '#a8a2ff', 'pulse', undefined, 430); audio.play('cast', 0.3); e.abilityCd = 1.5; break;
        case 'Void Reaver': case 'Shadow Guard': {
            const s = level.freeSpot(t.x + Math.cos(a) * 62, t.y + Math.sin(a) * 62);
            fx.spray(e.x, e.y, '#9a5cff', 14); e.x = s.x; e.y = s.y; fx.spray(e.x, e.y, '#9a5cff', 14);
            e.attackCd = 0.25; e.abilityCd = 5 + Math.random() * 2; audio.play('dash', 0.5);
            if (e.enemyType === 'Void Reaver') game.log('Void Warp!'); break;
        }
        case 'Chain Fiend': {
            fx.burst('chain', e.x, e.y, '#b8b8c0', 0.35, { angle: a, r: td }); audio.play('equip');
            const d = Math.max(0, td - 70);
            if (t.dashTimer > 0 || t.fortressTimer > 0) { game.log('You slip the chain!'); }
            else { level.move(t, -Math.cos(a) * d, -Math.sin(a) * d); game.log('Chain Pull!'); e.attackCd = 0.45; }
            e.abilityCd = 6.5; break;
        }
        case 'Banshee':
            slam(e, 190, 0.7, '#dff5ff', game, f => { game.damageFriend(f, e, dmg * 0.9, { effect: 'fear' }); }); game.log('Banshee Scream!'); e.abilityCd = 7; break;
        case 'Fire Elemental':
            game.fields.push(new FieldEffect(e.x, e.y, 62, 4, 'fire_cloud', '#e67e22', dmg * 0.35, e));
            if (td > 130) { shoot('ember', dmg * 0.8, '#ff9a3a', 'circle', 'burn', 400); audio.play('fire', 0.4); }
            e.abilityCd = 2.6; break;
        case 'Frost Golem': case 'Gold Golem': case 'Earth Golem':
            if (td > 200) { e.abilityCd = 0.6; break; }
            slam(e, 165, 0.9, e.baseColor!, game, f => game.damageFriend(f, e, dmg * 1.6, { kx: f.x - e.x, ky: f.y - e.y, knock: 80, effect: e.enemyType === 'Frost Golem' ? 'slow' : undefined })); e.abilityCd = 5; break;
        case 'Clockwork Soldier': {
            if (td < 110) { e.abilityCd = 0.5; break; }
            const len = Math.min(td + 130, 420); e.rootTimer = Math.max(e.rootTimer || 0, 0.6);
            fx.warn({ x: e.x, y: e.y, r: 34, len, angle: a, life: 0.6, color: '#ffb067', fire: () => { if (e.dead || e.petrifiedTimer > 0) return; e.charge = len / 620; e.chargeA = a; e.rammed = false; audio.play('dash'); } });
            e.abilityCd = 5; break;
        }
        case 'Scrap Drone':
            if (td < 90) { fx.warn({ x: e.x, y: e.y, r: 110, life: 0.45, color: '#ff7a3a', fire: () => {
                if (e.dead) return;
                fx.burst('explosion', e.x, e.y, '#f39c12', 0.5, { r: 130 }); fx.kick(9); audio.play('boom', 0.8);
                game.friends.forEach(f => { if (gap(e, f) < 110) game.damageFriend(f, e, dmg * 3.2, { kx: f.x - e.x, ky: f.y - e.y, knock: 80 }); });
                game.log('Drone Explosion!'); game.kill(e, false);
            } }); e.rootTimer = 0.5; e.abilityCd = 9; }
            else { e.frenzy = 0.4; e.abilityCd = 0.3; }
            break;
        case 'Wraith': case 'Phantasm':
            if (td < 110 && e.enemyType === 'Wraith') { game.damageFriend(t, e, dmg * 0.9); e.hp = Math.min(e.maxHp!, e.hp! + dmg * 2); fx.burst('drain', t.x, t.y, '#c98aff', 0.4, { angle: a + Math.PI, r: td }); game.log('Soul Drain!'); e.abilityCd = 4; }
            else { const s = level.freeSpot(t.x + (Math.random() - 0.5) * 240, t.y + (Math.random() - 0.5) * 240); fx.spray(e.x, e.y, '#cfe8ff', 10); e.x = s.x; e.y = s.y; fx.spray(e.x, e.y, '#cfe8ff', 10); e.abilityCd = 4 + Math.random() * 2; }
            break;
        case 'Thornling': { const { x, y } = t; fx.warn({ x, y, r: 80, life: 0.75, color: '#8fe07a', fire: () => { if (e.dead) return; fx.burst('brambles', x, y, '#6fbf5a', 0.8); audio.play('break'); game.friends.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 80) game.damageFriend(f, e, dmg * 0.9, { effect: 'root' }); }); } }); e.abilityCd = 4.5; break; }
        case 'Dream Moth': for (const o of [-0.3, 0, 0.3]) shoot('dust', dmg * 0.7, '#ffb3f0', 'petal', o ? undefined : 'fear', 330, o); audio.play('cast', 0.4); e.abilityCd = 3; break;
        case 'Star Jelly': fx.burst('zap', e.x, e.y, '#bfeaff', 0.25, { angle: a, r: td }); game.damageFriend(t, e, dmg * 0.8, { effect: 'slow', projectile: true }); audio.play('lightning', 0.5); e.abilityCd = 3.4; break;
        case 'Astral Sentinel': fx.warn({ x: t.x, y: t.y, r: 100, life: 0.9, color: '#9fb4ff', fire: ((x: number, y: number) => () => { if (e.dead) return; fx.burst('starfall', x, y, '#bfd0ff', 0.2); fx.burst('explosion', x, y, '#9fb4ff', 0.5, { r: 120 }); fx.kick(6); audio.play('star'); game.friends.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 100) game.damageFriend(f, e, dmg * 1.4, {}); }); })(t.x, t.y) }); e.abilityCd = 4; break;
        case 'Ghoul': case 'Mimic': e.frenzy = 3; e.abilityCd = 8; fx.text(e.x, e.y, 'FRENZY!', '#ff5a4a', 16, 80); break;
        default: e.abilityCd = 3;
    }
}

// ── Guardians ──────────────────────────────────────────────────────────────
function updateBoss(e: Entity, t: any, td: number, dt: number, game: Game) {
    const b = BOSSES[e.boss!], { fx, level } = game, rage = e.hp! < e.maxHp! * 0.4;
    if (e.gaze > 0) { gaze(e, t, dt, game); return; }
    const again = Math.floor((level.depth / 3 - 1) / 4), dmg = floorDmg(level.depth) * rules.dmg * b.dmg * (1 + again * 0.3);
    const a = to(e, t), reach = 50 + game.radius(e);
    if (rage && !e.raged) { e.raged = true; fx.kick(20); audio.play('roar'); fx.burst('shockwave', e.x, e.y, '#ff3b3b', 0.7, { r: 320 }); game.toast(`${b.name} is enraged!`); }
    guardianTurn(game, e, dt);
    if (e.charge > 0) {
        e.charge -= dt; e.moving = true;
        const moved = level.move(e, Math.cos(e.chargeA) * 760 * dt, Math.sin(e.chargeA) * 760 * dt, 24);
        game.friends.forEach(f => { if (!e.rammed && gap(e, f) < reach + 8) { e.rammed = true; game.damageFriend(f, e, dmg * 1.5, { kx: Math.cos(e.chargeA), ky: Math.sin(e.chargeA), knock: 160 }); } });
        if (!moved) { e.charge = 0; e.rootTimer = 1.1; fx.kick(14); audio.play('boom'); }
        return;
    }
    if (e.windup > 0) {
        e.windup -= dt;
        if (e.windup <= 0) { e.swing = 0.25; e.attackCd = rage ? 0.7 : 1.1; if (gap(e, t) < reach + 30) game.damageFriend(t, e, dmg, { kx: Math.cos(a), ky: Math.sin(a), knock: 70 }); }
        return;
    }
    const spd = e.rootTimer > 0 ? 0 : b.spd * (rage ? 1.25 : 1) * (e.slowTimer > 0 ? 0.7 : 1);
    if (td > reach) chase(e, t, spd, dt, game, true);
    else if (e.attackCd <= 0) { e.windup = e.windupMax = 0.45; return; }

    e.abilityCd -= dt;
    if (e.abilityCd > 0) return;
    e.abilityCd = (rage ? 2.3 : 3.4) + Math.random();
    e.swing = 0.25;
    let atk = pick(b.attacks); if (atk === e.lastAtk) atk = pick(b.attacks); e.lastAtk = atk;
    const orb = (ang: number, speed = 300) => game.shoot(e.x, e.y, ang, 'boss_orb', e, dmg * 0.75, b.color, 'orb', b.look === 'golem' ? 'burn' : undefined, { speed, life: 3.4 });
    switch (atk) {
        case 'slam': for (let i = 0; i < (rage ? 3 : 1); i++) fx.after(i * 0.55, () => { if (!e.dead) slam(e, 170 + i * 75, 0.8, b.color, game, f => game.damageFriend(f, e, dmg * 1.5, { kx: f.x - e.x, ky: f.y - e.y, knock: 110 })); }); break;
        case 'nova': { const n = rage ? 22 : 15; for (let i = 0; i < n; i++) orb(i / n * Math.PI * 2); if (rage) fx.after(0.5, () => { if (!e.dead) for (let i = 0; i < n; i++) orb((i + 0.5) / n * Math.PI * 2); }); audio.play('dark'); break; }
        case 'spiral': e.rootTimer = 1.6; for (let i = 0; i < (rage ? 40 : 26); i++) fx.after(i * 0.055, () => { if (!e.dead) { orb(a + i * 0.42, 280); if (rage) orb(a + i * 0.42 + Math.PI, 280); } }); audio.play('dark'); break;
        case 'charge': { const len = 520; e.rootTimer = 0.75; fx.warn({ x: e.x, y: e.y, r: 52, len, angle: a, life: 0.75, color: b.color, fire: () => { if (e.dead) return; e.rootTimer = 0; e.charge = len / 760; e.chargeA = a; e.rammed = false; audio.play('dash'); } }); break; }
        case 'summon': if (game.foes.length > 9) { e.abilityCd = 0.5; break; } game.summon(e, b.minion, rage ? 4 : 3); audio.play('roar', 0.5); game.log(`${b.name} calls for aid!`); break;
        case 'rain': for (let i = 0; i < (rage ? 14 : 9); i++) fx.after(i * 0.16, () => {
            if (e.dead) return;
            const near = i % 3 === 0 ? 0 : 200, x = t.x + (Math.random() - 0.5) * near * 2, y = t.y + (Math.random() - 0.5) * near * 2;
            if (level.isWall(x, y)) return;
            fx.warn({ x, y, r: 72, life: 0.8, color: b.color, fire: () => { fx.burst('explosion', x, y, b.color, 0.4, { r: 95 }); fx.spray(x, y, b.color, 10, 220); audio.play('boom', 0.5); game.friends.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 72) game.damageFriend(f, e, dmg, {}); }); } });
        }); break;
        case 'breath': {
            // A cone of starfire that sweeps across the room.
            const from = a - 0.55, dir = Math.random() < 0.5 ? 1 : -1; e.rootTimer = 2.1; audio.play('roar', 0.6);
            fx.warn({ x: e.x, y: e.y, r: 60, len: 480, angle: a, life: 0.7, color: b.color, fire: () => { for (let i = 0; i < (rage ? 34 : 24); i++) fx.after(i * 0.045, () => { if (!e.dead) { const q = dir > 0 ? from + i * 0.046 : a + 0.55 - i * 0.046; game.shoot(e.x, e.y, q + (Math.random() - 0.5) * 0.12, 'starfire', e, dmg * 0.5, i % 2 ? '#9fd0ff' : '#e0a8ff', 'pulse', 'burn', { speed: 520, life: 1.1 }); } }); audio.play('fire'); } });
            break;
        }
        case 'gaze': e.gaze = rage ? 3 : 2.2; e.gazeA = a - 0.7; e.gazeHit = 0; audio.play('dark'); break;
        case 'blink': { const s = level.freeSpot(t.x + (Math.random() - 0.5) * 360, t.y + (Math.random() - 0.5) * 360, 24); fx.spray(e.x, e.y, b.color, 26); e.x = s.x; e.y = s.y; fx.spray(e.x, e.y, b.color, 26); audio.play('dash'); const back = to(e, t); for (const o of [-0.35, 0, 0.35]) orb(back + o, 400); e.abilityCd = 1.2; break; }
    }
}

/** A slow beam that follows you. Dodge through it, or keep a pillar in between. */
function gaze(e: Entity, t: any, dt: number, game: Game) {
    e.gaze -= dt; e.gazeHit -= dt; const want = to(e, t), d = Math.atan2(Math.sin(want - e.gazeA), Math.cos(want - e.gazeA)); e.gazeA += Math.sign(d) * Math.min(Math.abs(d), dt * 0.75);
    let r = 0; while (r < 900 && !game.level.isWall(e.x + Math.cos(e.gazeA) * r, e.y + Math.sin(e.gazeA) * r)) r += 16; e.gazeR = r;
    if (Math.random() < dt * 30) game.fx.spray(e.x + Math.cos(e.gazeA) * r, e.y + Math.sin(e.gazeA) * r, '#ff9ae6', 2, 160);
    if (e.gazeHit > 0) return; e.gazeHit = 0.22;
    for (const f of game.friends) { const dx = f.x - e.x, dy = f.y - e.y, along = dx * Math.cos(e.gazeA) + dy * Math.sin(e.gazeA), off = Math.abs(-dx * Math.sin(e.gazeA) + dy * Math.cos(e.gazeA)); if (along > 0 && along < r && off < 30) game.damageFriend(f, e, floorDmg(game.level.depth) * rules.dmg * 0.4, { color: '#ff9ae6' }); }
}

// ── Allies ─────────────────────────────────────────────────────────────────
/** Enchanted monsters and mirror images. */
export function updateSummon(e: Entity, dt: number, game: Game) {
    if (e.type === 'enchanted_ally') tickStatus(e, dt, game);
    if (e.dead) return;
    e.moving = false;
    if (e.lifeTimer !== undefined && (e.lifeTimer -= dt) <= 0) { e.dead = true; game.fx.spray(e.x, e.y, '#a29bfe', 16); if (!e.shade) game.log(e.type === 'mirror_image' ? 'Mirror Image fades...' : e.thrall ? 'A risen skeleton falls back to dust.' : `${e.enemyType} slips from your control.`); return; }
    const def = ENEMY_DB[e.enemyType || ''], spd = e.type === 'mirror_image' ? 300 : (def?.spd || 170) * 1.15;
    const foe = nearestFoe(e, 560, game);
    e.attackCd = Math.max(0, (e.attackCd || 0) - dt); e.swing = Math.max(0, (e.swing || 0) - dt);
    if (foe) {
        const d = gap(e, foe), reach = 48 + game.radius(foe) * 0.7, a = to(e, foe);
        if (def?.keep) {
            if (d > def.keep) chase(e, foe, spd, dt, game, false);
            else if (e.attackCd <= 0) { e.attackCd = 1.4; e.swing = 0.2; game.shoot(e.x, e.y, a, 'ally_bolt', e, floorDmg(game.level.depth) * 2.2, '#9dffb0', 'orb', undefined, { speed: 600 }); }
        } else if (d > reach) chase(e, foe, spd, dt, game, false);
        else if (e.attackCd <= 0) { e.attackCd = 0.7; e.swing = 0.2; game.damageEnemy(foe, e.damage || floorDmg(game.level.depth) * 2.4 * (def?.dmg || 1), { by: e, color: '#9dffb0', knock: 10 }); }
    } else follow(e, spd, 90, dt, game);
}

function nearestFoe(e: { x: number; y: number }, range: number, game: Game) {
    const f0 = game.focus; if (f0 && !f0.dead && gap(e, f0) < range * 1.6 && game.level.lineOfSight(e.x, e.y, f0.x, f0.y)) return f0;
    let best: Entity | null = null, min = range;
    for (const f of game.foes) { if (f.disguised || !f.awake) continue; const d = gap(e, f); if (d < min && game.level.lineOfSight(e.x, e.y, f.x, f.y)) { min = d; best = f; } }
    return best;
}
function follow(e: any, spd: number, near: number, dt: number, game: Game) {
    const d = gap(e, game.player);
    if (d > 900) { const s = game.level.freeSpot(game.player.x + 40, game.player.y + 40); e.x = s.x; e.y = s.y; game.fx.spray(e.x, e.y, '#fff', 10); }
    else if (d > near) chase(e, game.player, Math.max(spd, d > 260 ? 390 : spd), dt, game, true);
}

/** Party members you are not controlling, including the hero when you have swapped to a friend. */
export function updateCompanion(p: Player, dt: number, game: Game, index: number) {
    p.moving = false;
    if (p.downed) return;
    const c = ROLE_COMBAT[p.role] || { style: 'melee', reach: 95, rate: 0.7, speed: 330 };
    const w = weaponClass(p.equipment.weapon), ranged = c.style !== 'melee' || w.kind === 'bow' || w.kind === 'staff';
    const reach = ranged ? Math.max(c.reach, 360) : Math.max(60, w.range * 0.8), spd = p.speed(c.speed, game) * (game.player.mounted ? 1.6 : 1);
    // Drink a potion before things get desperate.
    if (p.hp < p.maxHp * 0.3) { const i = p.inventory.findIndex(it => it?.id === 'health_potion'); if (i >= 0) { p.useItem(i, game); game.log(`${p.name} drinks a potion.`); } }

    const hold = p.order === 'hold';
    if (hold && gap(p, p.holdAt) > 700) p.order = 'follow';
    const leash = gap(p, hold ? p.holdAt : game.player), foe = leash < (hold ? 260 : 620) ? nearestFoe(p, hold ? Math.max(300, reach) : 540, game) : null;
    if (!foe && hold) { p.combo = 0; if (gap(p, p.holdAt) > 24) chase(p, p.holdAt, spd, dt, game, false); return; }
    if (!foe) { p.combo = 0; follow(p, spd, 85 + index * 34, dt, game); return; }
    const d = gap(p, foe) - game.radius(foe) * 0.6, a = to(p, foe);
    // Out of danger zones first. They have been doing this for a while.
    const zone = game.fx.telegraphs.find(w => w.angle === undefined && w.life < 0.7 && Math.hypot(w.x - p.x, w.y - p.y) < w.r + 14);
    if (zone) { step(p, to(zone, p), spd * 1.1, dt, game); return; }
    if (p.ult >= 100 && (foe.boss !== undefined || game.foes.filter(f => f.awake && gap(p, f) < 420).length > 3)) castUltimate(game, p, foe);
    if (d > reach) chase(p, foe, spd, dt, game, false);
    else if (ranged && d < 150) step(p, a + Math.PI, spd * 0.8, dt, game);
    p.face = isoX(Math.cos(a), Math.sin(a)) >= 0 ? 1 : -1;
    if (d > reach || p.aiCd > 0) return;
    p.aiCd = c.rate + Math.random() * 0.2;
    if (c.style === 'caster' && p.aiSpellCd <= 0) {
        const s = SPELL_DB[pick(['fireball', 'frostbolt', 'ignite'])];
        p.aiSpellCd = 4; p.swingTime = p.swingMax = 0.3; p.swingAngle = a; audio.play(s.effect === 'slow' ? 'ice' : 'fire', 0.5);
        game.shoot(p.x, p.y, a, s.id, p, s.damage * 0.7 + p.level * 5, s.color, s.projectileShape, s.effect, { spell: true, speed: 600 });
    } else if (c.style === 'caster' && w.kind !== 'staff') game.shoot(p.x, p.y, a, 'staff_bolt', p, p.weaponDamage, '#7fd0ff', 'orb', undefined, { speed: 700 });
    else p.attack(a, game);
}

/** Rivals, friends and everyone who turns up at the last door. They fight until they have to sit down. */
export function updateChampion(e: Entity, dt: number, game: Game) {
    e.moving = false; for (const k of ['attackCd', 'swing', 'sayTimer', 'flash']) if (e[k] > 0) e[k] -= dt;
    if (e.down) { if (e.rises && (e.rest = (e.rest ?? 9) - dt) <= 0) { e.down = false; e.rest = undefined; e.hp = e.maxHp! * 0.7; game.fx.burst('heal_burst', e.x, e.y, '#ffe9a0', 0.8); } return; }
    const p = game.player, near = gap(e, p); e.fighting = !e.calm && (!!e.ally || near < 760); if (!e.fighting) { e.face = (p.x - p.y) - (e.x - e.y) > 0 ? 1 : -1; return; }
    const foe = nearestFoe(e, e.ally ? 620 : 420, game);
    if (!foe) { if (e.ally) { if (near > 120) chase(e, p, near > 300 ? 400 : 290, dt, game, true); } else e.face = (p.x - p.y) - (e.x - e.y) > 0 ? 1 : -1; if (e.hp! < e.maxHp!) e.hp = Math.min(e.maxHp!, e.hp! + e.maxHp! * 0.03 * dt); return; }
    const d = gap(e, foe) - game.radius(foe) * 0.6, a = to(e, foe), far = e.style === 'ranged', reach = far ? 400 : 82, dmg = floorDmg(game.level.depth) * 3; e.face = isoX(Math.cos(a), Math.sin(a)) >= 0 ? 1 : -1;
    const zone = game.fx.telegraphs.find(w => w.angle === undefined && w.life < 0.7 && Math.hypot(w.x - e.x, w.y - e.y) < w.r + 14); if (zone) { step(e, to(zone, e), 330, dt, game); return; }
    if (d > reach) chase(e, foe, 290, dt, game, false); else if (far && d < 160) step(e, a + Math.PI, 240, dt, game);
    if (d > reach || e.attackCd > 0) return; e.attackCd = far ? 1 : 0.75; e.swing = 0.22; e.aim = a;
    if (far) { audio.play('bow', 0.4); game.shoot(e.x, e.y, a, 'ally_bolt', e, dmg * 1.1, e.color, 'orb', undefined, { speed: 760 }); } else { audio.play('swing', 0.5); game.damageEnemy(foe, dmg, { by: e, color: e.color, knock: 18 }); }
}
