import { burnFeather } from './craft';
import { CLASSES } from '../data/classes';
import { STORIES } from '../data/stories';
import { floorHp } from '../data/world';
import { audio } from './Audio';
import type { Entity } from './entity';
import { FieldEffect } from './FieldEffect';
import type { Game, HitOptions } from './Game';
import type { Player } from './Player';

/** Everything classes, sets, legendary gear and boons can do. The game calls in here at a handful of moments. */
const near = (g: Game, x: number, y: number, r: number) => g.foes.filter(e => !e.dead && !e.disguised && Math.hypot(e.x - x, e.y - y) < r + g.radius(e) * 0.4);
/** Damage from a power never triggers another power, so nothing can loop forever. */
const proc = (p: Player, color: string, extra: HitOptions = {}): HitOptions => ({ by: p, color, proc: true, quiet: true, ...extra });

export function onSwing(g: Game, p: Player, angle: number, finisher: boolean) {
    if (p.avatarTimer > 0) {
        const x = p.x + Math.cos(angle) * 120, y = p.y + Math.sin(angle) * 120;
        g.fx.burst('shockwave', x, y, '#ffe08a', 0.45, { r: 190 }); g.fx.burst('star_fissure', x, y, '#8a6a2a', 0.6, { r: 110 }); g.fx.kick(8); audio.play('boom', 0.5);
        near(g, x, y, 190).forEach(e => g.damageEnemy(e, p.weaponDamage * 1.2, proc(p, '#ffe08a')));
    }
    if (p.has('fireWave') && finisher) { g.shoot(p.x, p.y, angle, 'dragonfire', p, p.weaponDamage * 1.1, '#ff7a2a', 'crescent', 'burn', { speed: 620, life: 0.75, pierce: true, size: 34, proc: true }); audio.play('fire', 0.5); }
}

export function onShot(g: Game, p: Player, angle: number, shoot: (a: number, k: number) => void) {
    p.proc.shots = (p.proc.shots || 0) + 1;
    if (p.has('volley') && p.proc.shots % 4 === 0) for (const o of [-0.3, -0.15, 0.15, 0.3]) shoot(angle + o, 0.7);
    onSwing(g, p, angle, p.proc.shots % 3 === 0);
}

/** Changes damage before it lands. */
export function scaleHit(g: Game, p: Player, e: Entity, dmg: number) {
    dmg *= 1 + p.stats.damage / 100;
    if (p.has('berserk')) dmg *= 1 + 0.6 * (1 - Math.max(0, p.hp / p.maxHp));
    if (p.has('titanblood')) dmg *= 1.15;
    if (p.has('midas') && !g.isSandbox) dmg *= 1 + Math.min(0.3, g.gold / 15000);
    if (p.has('ambush') && e.hp! >= e.maxHp!) { dmg *= 2; g.fx.text(e.x, e.y, 'AMBUSH', '#d6a8ff', 14, 84); }
    if (p.avatarTimer > 0) dmg *= 1.4;
    if (!p.isHero) { dmg *= 1 + p.bond * 0.1; if (g.hero.has('warlord')) dmg *= 1.4; }
    return dmg;
}

export function onHit(g: Game, p: Player, e: Entity, dmg: number, crit: boolean, o: HitOptions) {
    p.charge(dmg / floorHp(g.currentDepth) * 3.2 / (e.boss !== undefined ? 2.2 : 1));
    if (o.proc) return;
    p.proc.hits = (p.proc.hits || 0) + 1;
    if (p.has('chainHit') && p.proc.hits % 5 === 0) zap(g, p, e, 3, dmg * 0.6);
    if (p.has('gravity') && p.proc.hits % 6 === 0) { const f = new FieldEffect(e.x, e.y, 110, 1.6, 'gravity_well', '#8b5cff', p.weaponDamage * 0.35, p); g.fields.push(f); audio.play('dark', 0.5); }
    if (p.has('venom') && o.melee) g.applyEffect(e, 'poison', dmg);
    if (crit && p.has('starfall') && !(p.proc.star > 0)) { p.proc.star = 0.25; star(g, p, e.x, e.y, p.weaponDamage * 1.1); }
    if (p.has('executioner') && !e.dead && e.boss === undefined && e.hp! < e.maxHp! * 0.15) { g.fx.text(e.x, e.y, 'EXECUTE', '#ff5a5a', 17, 84); g.kill(e, !!o.melee, p); }
}
export function zap(g: Game, p: Player, from: { x: number; y: number }, n: number, dmg: number) {
    near(g, from.x, from.y, 320).filter(e => e !== from).slice(0, n).forEach(t => { g.fx.burst('zap', from.x, from.y, '#ffe95a', 0.2, { angle: Math.atan2(t.y - from.y, t.x - from.x), r: Math.hypot(t.x - from.x, t.y - from.y) }); g.damageEnemy(t, dmg, proc(p, '#ffe95a')); });
    audio.play('lightning', 0.5);
}
/** A star falls and bursts where it lands. */
export function star(g: Game, p: Player, x: number, y: number, dmg: number, r = 95) {
    g.fx.burst('starfall', x, y, '#ffb3f0', 0.34);
    g.fx.after(0.32, () => { g.fx.burst('explosion', x, y, '#ff9ae6', 0.45, { r }); g.fx.spray(x, y, '#ffe0fa', 10, 230); audio.play('star', 0.6); near(g, x, y, r).forEach(e => g.damageEnemy(e, dmg, proc(p, '#ffb3f0'))); });
}

export function onKill(g: Game, p: Player, e: Entity) {
    p.charge(e.boss !== undefined ? 60 : e.elite ? 14 : 6);
    if (p.has('reaper')) p.heal(p.maxHp * 0.04, g);
    if (p.has('deathBloom')) for (let i = 0; i < 9; i++) g.shoot(e.x, e.y, i * 0.698 + Math.random() * 0.3, 'petal', p, p.weaponDamage * 0.55, '#ff8ad0', 'petal', undefined, { speed: 430, life: 0.55, proc: true, pierce: true });
    if (p.has('raiseDead') && !e.summoned && !e.isSmall && e.boss === undefined && Math.random() < 0.3 && g.level.entities.filter(o => o.type === 'enchanted_ally' && !o.dead).length < 5) g.fx.after(0.7, () => raise(g, e.x, e.y, 20));
}
/** Calls up a skeleton that fights on your side for a while. */
export function raise(g: Game, x: number, y: number, life: number) {
    const s = g.level.freeSpot(x, y), hp = floorHp(g.currentDepth) * 0.9;
    g.level.entities.push({ x: s.x, y: s.y, type: 'enchanted_ally', enemyType: 'Skeleton', hp, maxHp: hp, dead: false, baseColor: '#8dffcf', size: 1, lifeTimer: life, attackCd: 0.4, thrall: true });
    g.fx.burst('rise', s.x, s.y, '#5fe0a8', 0.7); g.fx.spray(s.x, s.y, '#5fe0a8', 14); audio.play('dark', 0.5);
}

export function onDash(g: Game, p: Player) {
    if (p.has('frostDash')) { g.fx.burst('shockwave', p.x, p.y, '#bfeaff', 0.45, { r: 150 }); audio.play('ice', 0.5); near(g, p.x, p.y, 150).forEach(e => { g.damageEnemy(e, p.weaponDamage * 0.5, proc(p, '#bfeaff')); g.applyEffect(e, 'slow', 0, 3); }); }
    if (p.has('shadowClone') && !(p.proc.clone > 0)) { p.proc.clone = 3; const hp = p.maxHp * 0.4; g.level.entities.push({ x: p.x, y: p.y, type: 'mirror_image', hp, maxHp: hp, dead: false, damage: p.weaponDamage * 0.6, lifeTimer: 6, shade: true }); g.fx.spray(p.x, p.y, '#6b4d9a', 12); }
}

/** Called when a hit would take someone to zero. Returns true if they refuse. */
export function onLethal(g: Game, p: Player) {
    if (p.has('phoenix') && p.proc.phoenix !== g.currentDepth) {
        p.proc.phoenix = g.currentDepth; p.hp = p.maxHp * 0.6; p.invuln = 2.5; p.wingsTimer = 6;
        g.fx.burst('phoenix', p.x, p.y, '#ff9a2a', 1.3); g.fx.burst('explosion', p.x, p.y, '#ff7a2a', 0.8, { r: 330 }); g.fx.spray(p.x, p.y, '#ffc36a', 60, 460); g.fx.kick(20); audio.play('ult'); g.ui.toast('Reborn in flames', 'big');
        near(g, p.x, p.y, 300).forEach(e => { g.damageEnemy(e, p.weaponDamage * 4, proc(p, '#ff9a2a', { knock: 160 })); g.applyEffect(e, 'burn', p.weaponDamage * 2); });
        return true;
    }
    if (p.has('secondWind') && !p.usedWind) {
        p.usedWind = true; p.hp = p.maxHp * 0.5; p.invuln = 2; g.fx.burst('heal_burst', p.x, p.y, '#e8fbff', 1); g.fx.spray(p.x, p.y, '#ffffff', 40, 300); audio.play('holy'); g.ui.toast('Second wind', 'big'); return true;
    }
    return burnFeather(g, p);
}

export function tickPowers(g: Game, p: Player, dt: number) {
    const s = p.proc;
    for (const k of ['star', 'clone', 'step', 'orb'] as const) if (s[k] > 0) s[k] -= dt;
    if (p.has('bulwark') && !p.ward && (s.ward = (s.ward ?? 3) - dt) <= 0) { p.ward = true; s.ward = 10; if (p === g.player) audio.play('holy', 0.3); g.fx.burst('shield_burst', p.x, p.y, '#ffe9a0', 0.4); }
    if (p.has('stormstep') && p.moving && !(s.step > 0) && g.inFight) { s.step = 0.32; g.fields.push(new FieldEffect(p.x, p.y, 46, 1.5, 'storm_trail', '#ffe95a', p.weaponDamage * 0.3, p)); }
    if (p.has('orbitals') && !(s.orb > 0)) {
        s.orb = 0.12;
        for (const i of [0, 1]) { const a = g.time * 3.4 + i * Math.PI, x = p.x + Math.cos(a) * 86, y = p.y + Math.sin(a) * 86; for (const e of near(g, x, y, 34)) if (!(e.orbCd > g.time)) { e.orbCd = g.time + 0.45; g.damageEnemy(e, p.weaponDamage * 0.45, proc(p, '#bfe0ff')); } }
    }
}

// ── Elemental reactions: two different effects on one monster do something new ─
export function react(g: Game, e: Entity, effect: string, dmg: number) {
    if (e.reactAt > g.time || e.type === 'barrel') return;
    const boom = (name: string, color: string, r: number, k: number, then?: (o: Entity) => void) => {
        e.reactAt = g.time + 1.4; g.count('reactions'); g.fx.text(e.x, e.y, name, color, 19, 96); g.fx.burst('explosion', e.x, e.y, color, 0.5, { r }); g.fx.spray(e.x, e.y, color, 22, 280); g.fx.kick(6); audio.play('react');
        const d = Math.max(dmg, floorHp(g.currentDepth) * 0.12) * k; near(g, e.x, e.y, r).forEach(o => { g.damageEnemy(o, d, { by: g.player, color, proc: true, quiet: true }); if (!o.dead) then?.(o); });
    };
    if ((effect === 'burn' && e.slowTimer > 0) || (effect === 'slow' && e.burnTimer > 0)) { e.slowTimer = e.burnTimer = 0; boom('STEAM BURST', '#dff3ff', 150, 1.1, o => g.applyEffect(o, 'blind', 0, 1.2)); }
    else if ((effect === 'burn' && e.poisonTimer > 0 && !e.bleeding) || (effect === 'poison' && e.burnTimer > 0)) { e.poisonTimer = 0; boom('TOXIC BLAST', '#c8ff5a', 170, 1.3); }
    else if ((effect === 'chain' && (e.slowTimer > 0 || e.wetTimer > 0)) || (effect === 'slow' && e.shockTimer > 0)) boom('FROSTSHOCK', '#8fd8ff', 200, 0.9, o => g.applyEffect(o, 'root', 0, 1));
    else if (effect === 'chain' && e.burnTimer > 0) { e.burnTimer = 0; boom('OVERLOAD', '#ffb03a', 160, 1.2); }
    else if (effect === 'purify' && e.cursedTimer > 0) { e.cursedTimer = 0; boom('JUDGEMENT', '#fff2b0', 140, 1.6); }
}

// ── Ultimates ──────────────────────────────────────────────────────────────
const ULTS = ['avatar', 'starfall', 'thousandcuts', 'phoenixflight', 'judgement', 'army'];
export const ultimateOf = (p: Player) => {
    const id = STORIES[p.role]?.ultimate || (CLASSES[p.classId] || CLASSES.wanderer).ultimate.id;
    return Object.values(CLASSES).map(c => c.ultimate).find(u => u.id === id)!;
};
export function castUltimate(g: Game, p: Player, at: { x: number; y: number }) {
    let u = ultimateOf(p); if (p.ult < 100 || p.downed) return false;
    p.ult = 0; g.count('ultimates');
    if (u.id === 'wildcard') { const id = ULTS[Math.floor(Math.random() * ULTS.length)]; u = Object.values(CLASSES).map(c => c.ultimate).find(x => x.id === id)!; }
    const { fx, level } = g, dmg = p.weaponDamage + p.level * 5 + floorHp(g.currentDepth) * 0.14, hit = (e: Entity, k: number, color: string, extra: HitOptions = {}) => g.damageEnemy(e, dmg * k * (1 + p.stats.spell / 200), proc(p, color, extra));
    g.ui.toast(u.name, 'ult'); g.slowmo = 0.5; fx.kick(14); audio.play('ult'); fx.burst('ult', p.x, p.y, p.displayColor(), 0.9);
    switch (u.id) {
        case 'avatar': p.avatarTimer = 9; p.heal(p.maxHp * 0.3, g); near(g, p.x, p.y, 260).forEach(e => hit(e, 1.5, '#ffe08a', { knock: 180 })); fx.burst('shockwave', p.x, p.y, '#ffe08a', 0.7, { r: 280 }); break;
        case 'starfall': for (let i = 0; i < 30; i++) fx.after(0.25 + i * 0.09, () => { const t = near(g, p.x, p.y, 640), e = t[Math.floor(Math.random() * t.length)], a = Math.random() * 7, r = Math.random() * 380, x = e && i % 4 ? e.x + (Math.random() - 0.5) * 60 : p.x + Math.cos(a) * r, y = e && i % 4 ? e.y + (Math.random() - 0.5) * 60 : p.y + Math.sin(a) * r; if (!level.isWall(x, y)) star(g, p, x, y, dmg * 0.75, 110); }); break;
        case 'thousandcuts': {
            p.invuln = Math.max(p.invuln, 1.7); const home = { x: p.x, y: p.y };
            for (let i = 0; i < 14; i++) fx.after(i * 0.1, () => {
                const t = near(g, p.x, p.y, 460).filter(e => level.lineOfSight(p.x, p.y, e.x, e.y)), e = t.sort((a, b) => (a.cutAt || 0) - (b.cutAt || 0))[0]; if (!e) return; e.cutAt = g.time;
                const a = Math.random() * 6.28, s = level.freeSpot(e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60); for (let k = 0; k < 5; k++) fx.burst('ghost', p.x + (s.x - p.x) * k / 5, p.y + (s.y - p.y) * k / 5, '#a774ff', 0.2 + k * 0.05);
                p.x = s.x; p.y = s.y; fx.burst('slash', p.x, p.y, '#e0c2ff', 0.22, { angle: a + Math.PI, r: 130 }); audio.play('swing'); hit(e, 1.5, '#e0c2ff');
            });
            fx.after(1.5, () => { const s = level.freeSpot(home.x, home.y); if (Math.hypot(p.x - s.x, p.y - s.y) > 900) { p.x = s.x; p.y = s.y; } }); break;
        }
        case 'phoenixflight': { const a = Math.atan2(at.y - p.y, at.x - p.x); [0, 0.42, -0.42].forEach((o, i) => fx.after(i * 0.38, () => { g.shoot(p.x, p.y, a + o, 'phoenix', p, dmg * 2.6, '#ff8a2a', 'phoenix', 'burn', { speed: 520, life: 1.7, pierce: true, size: 78, proc: true, ghost: true }); audio.play('fire'); })); break; }
        case 'judgement':
            near(g, p.x, p.y, 760).forEach((e, i) => fx.after(0.2 + i * 0.07, () => { fx.burst('pillar', e.x, e.y, '#ffe9a0', 0.8); fx.after(0.12, () => { if (!e.dead) { hit(e, 3, '#ffe9a0'); g.applyEffect(e, 'blind', 0, 2); } audio.play('holy', 0.6); }); }));
            g.roster.forEach(c => { if (c.downed) g.revive(c); c.heal(c.maxHp * 0.5, g); fx.burst('heal_burst', c.x, c.y, '#ffe9a0', 1); }); break;
        case 'army': for (let i = 0; i < 6; i++) fx.after(i * 0.12, () => raise(g, p.x + Math.cos(i * 1.047) * 90, p.y + Math.sin(i * 1.047) * 90, 18)); break;
    }
    return true;
}
