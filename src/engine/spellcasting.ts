import { SPELL_DB } from '../data/spells';
import type { Spell } from '../data/types';
import { audio, type Sfx } from './Audio';
import type { Entity } from './entity';
import { FieldEffect } from './FieldEffect';
import type { Game } from './Game';
import type { Player } from './Player';
import { Portal } from './Portal';
import { angleDiff } from './iso';
import { strikeWalls } from './puzzles';

const EFFECT_SFX: Record<string, Sfx> = { burn: 'fire', slow: 'ice', chain: 'lightning', root: 'lightning', shatter: 'ice', fear: 'dark', curse: 'dark', lifesteal: 'dark', poison: 'poison', purify: 'holy', regen: 'heal', blind: 'holy', knockback: 'dash', petrify: 'break', weaken: 'dark' };
export const spellSound = (s: Spell): Sfx => EFFECT_SFX[s.effect || ''] || 'cast';

/** Changes an evolution makes to the way a spell flies. */
export interface CastMod { pierce?: boolean; size?: number; twin?: number; extra?: Spell['effect']; }
/**
 * Casts a spell and returns its cooldown in seconds,
 * or null if nothing should go on cooldown yet.
 */
export function castSpell(game: Game, p: Player, id: string, at: { x: number; y: number }, form?: Spell, mod: CastMod = {}): number | null {
    const s = form || SPELL_DB[id], { fx, level } = game;
    const a = Math.atan2(at.y - p.y, at.x - p.x);
    // Area spells grow with level just like bolts do.
    const power = s.damage * (1 + (p.level - 1) * 0.1);
    const foesIn = (x: number, y: number, r: number, fn: (e: Entity) => void) => game.targets().forEach(e => { if (Math.hypot(x - e.x, y - e.y) < r + game.radius(e) * 0.5) fn(e); });
    const hit = (e: Entity, dmg: number, extra = {}) => { game.damageEnemy(e, dmg, { spell: true, by: p, color: s.color, ...extra }); if (mod.extra) game.applyEffect(e, mod.extra, dmg); };
    // Ground-targeted spells cannot be dropped through walls.
    const aim = () => { let x = p.x, y = p.y; const d = Math.min(Math.hypot(at.x - p.x, at.y - p.y), 620), n = Math.ceil(d / 14); for (let i = 1; i <= n; i++) { const nx = p.x + Math.cos(a) * d * i / n, ny = p.y + Math.sin(a) * d * i / n; if (level.isWall(nx, ny)) break; x = nx; y = ny; } return { x, y }; };
    p.swingAngle = a; p.swingTime = Math.max(p.swingTime, 0.16); p.swingMax = 0.3;
    audio.play(spellSound(s));

    if (s.type === 'projectile') {
        for (let i = 0; i <= (mod.twin || 0); i++) game.shoot(p.x, p.y, a + (i ? Math.ceil(i / 2) * (i % 2 ? 0.16 : -0.16) : 0), s.id, p, s.damage + (s.damage > 0 ? p.level * 5 : 0), s.color, s.projectileShape, s.effect, { spell: true, pierce: s.id === 'prismatic_ray' || mod.pierce, size: mod.size, also: mod.extra, speed: s.id === 'fireball' || s.id === 'living_bomb' ? 550 : 800 });
        if (p.has('echo') && s.damage > 0 && s.id !== 'living_bomb') for (const o of [-0.2, 0.2]) fx.after(0.12, () => game.shoot(p.x, p.y, a + o, s.id, p, (s.damage + p.level * 5) * 0.4, s.color, s.projectileShape, s.effect, { spell: true, proc: true, speed: 760 }));
        return s.cooldown;
    }

    if (s.type === 'aoe') {
        if (s.aoeType === 'cloud') {
            const t = aim();
            game.fields.push(new FieldEffect(t.x, t.y, 180, 5, s.id, s.color, power / 5, p));
        } else if (s.aoeType === 'cone') {
            fx.burst('cone', p.x, p.y, s.color, 0.4, { angle: a }); fx.kick(5);
            for (let i = 0; i < 26; i++) { const b = a + (Math.random() - 0.5) * 1.1, v = 260 + Math.random() * 420; fx.sparks.push({ x: p.x, y: p.y, z: 20, vx: Math.cos(b) * v, vy: Math.sin(b) * v, vz: 40, life: 0.5, max: 0.5, size: 4, color: s.color, grav: 60, glow: true }); }
            game.targets().forEach(e => {
                if (Math.hypot(p.x - e.x, p.y - e.y) > 310 || angleDiff(Math.atan2(e.y - p.y, e.x - p.x), a) > 0.65) return;
                hit(e, power, { knock: s.effect === 'knockback' ? 260 : 20 }); game.applyEffect(e, s.effect, power);
            });
        } else if (s.aoeType === 'line') {
            fx.burst('line_fissure', p.x, p.y, s.color, 0.6, { angle: a }); for (let i = 60; i <= 420; i += 60) strikeWalls(game, p.x + Math.cos(a) * i, p.y + Math.sin(a) * i, 20); fx.kick(8); audio.play('boom', 0.5);
            game.targets().forEach(e => {
                const dx = e.x - p.x, dy = e.y - p.y, along = dx * Math.cos(a) + dy * Math.sin(a), off = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
                if (along < 0 || along > 420 || off > 60 + game.radius(e) * 0.5) return;
                hit(e, power, { knock: s.effect === 'knockback' ? 160 : 0 }); game.applyEffect(e, s.effect, power, 3);
            });
        } else if (s.aoeType === 'rain') {
            const t = aim(), n = 12;
            fx.burst('ring', t.x, t.y, s.color, n * 0.2, { r: 190 });
            for (let i = 0; i < n; i++) fx.after(i * 0.2, () => {
                const r = Math.sqrt(Math.random()) * 170, b = Math.random() * Math.PI * 2, x = t.x + Math.cos(b) * r, y = t.y + Math.sin(b) * r;
                fx.burst('fall', x, y, s.color, 0.28);
                fx.after(0.26, () => {
                    fx.burst('explosion', x, y, s.color, 0.35, { r: 90 }); fx.spray(x, y, s.color, 8, 200); audio.play(spellSound(s), 0.5);
                    foesIn(x, y, 95, e => { hit(e, power / 5); game.applyEffect(e, s.effect, power * 0.4, 3); });
                });
            });
        } else if (s.id === 'frost_nova') {
            for (let i = 0; i < 12; i++) game.shoot(p.x, p.y, i * Math.PI / 6, 'ice_burst', p, power, s.color, 'dart', s.effect, { spell: true, life: 0.5 });
            fx.burst('shockwave', p.x, p.y, '#dff3ff', 0.5, { r: 220 });
        } else if (s.id === 'meteor_fall') {
            const t = aim();
            fx.burst('ring', t.x, t.y, s.color, 0.7, { r: 200 }); fx.burst('meteor', t.x, t.y, s.color, 0.7);
            fx.after(0.7, () => {
                fx.burst('explosion', t.x, t.y, s.color, 0.6, { r: 230 }); fx.burst('fire_crater', t.x, t.y, s.color, 2.5); fx.spray(t.x, t.y, '#ffb35a', 34, 420); fx.kick(18); audio.play('boom');
                strikeWalls(game, t.x, t.y, 150); foesIn(t.x, t.y, 200, e => { hit(e, power, { knock: 90 }); game.applyEffect(e, 'burn', power); });
            });
        } else {
            fx.burst('shockwave', p.x, p.y, s.color, 0.5, { r: 280 });
            foesIn(p.x, p.y, 280, e => { hit(e, power); game.applyEffect(e, s.effect, power); if (s.id === 'ice_nova') game.applyEffect(e, 'root', 0, 1.2); });
        }
        game.log(`Casting ${s.name}`);
        return s.cooldown;
    }

    switch (s.id) {
        case 'arcane_shield':
            p.manaShieldTimer = 10; fx.burst('shield_burst', p.x, p.y, '#3498db', 0.8);
            game.log('MANA SHIELD ACTIVE: Cooldowns reset for 10 seconds!'); break;
        case 'chrono_warp':
            p.hasteTimer = 6; p.manaShieldTimer = 6; fx.burst('chrono_burst', p.x, p.y, '#3498db', 0.8);
            game.foes.forEach(e => { if (Math.hypot(e.x - p.x, e.y - p.y) < 500) game.applyEffect(e, 'slow', 0, 5); });
            game.log('TIME BENDS TO YOUR WILL!'); break;
        case 'ethereal_form':
            p.etherealTimer = 5; fx.burst('ethereal_burst', p.x, p.y, '#d1d8e0', 1.1); game.log('ETHEREAL FORM! You phase through reality!'); break;
        case 'arcane_power':
            p.powerTimer = 8; fx.burst('shield_burst', p.x, p.y, s.color, 0.9); game.log('ARCANE POWER! Your spells deal double damage!'); break;
        case 'electric_shield':
            p.stormTimer = 10; p.armorBuffs.push({ amount: s.damage, time: 10 }); fx.burst('shield_burst', p.x, p.y, s.color, 0.8); audio.play('lightning'); game.log('STATIC CHARGE ACTIVE!'); break;
        case 'soul_harvest': {
            let n = 0;
            foesIn(p.x, p.y, 250, e => { n++; fx.burst('drain', e.x, e.y, '#ff4b5c', 0.5, { angle: Math.atan2(p.y - e.y, p.x - e.x), r: Math.hypot(p.x - e.x, p.y - e.y) }); hit(e, power); });
            if (n) { p.heal(n * 15, game); game.log(`Harvested ${n} souls!`); }
            fx.burst('shockwave', p.x, p.y, s.color, 0.5, { r: 250 }); break;
        }
        case 'nova_blast':
            p.armorBuffs.push({ amount: 15, time: 4 }); fx.burst('shockwave', p.x, p.y, '#fdcb6e', 0.45, { r: 250 }); fx.kick(6); audio.play('boom', 0.5);
            foesIn(p.x, p.y, 250, e => hit(e, power, { knock: 200 })); break;
        case 'bless': p.regenTimer = 12; p.regenRate = s.damage; fx.burst('heal_burst', p.x, p.y, s.color, 0.8); game.log('A blessing mends your wounds over time.'); break;
        case 'nature_touch': p.regenTimer = 3; p.regenRate = power / 3; fx.burst('heal_burst', p.x, p.y, s.color, 0.8); break;
        case 'blink': {
            let x = p.x, y = p.y; const d = Math.min(s.damage, Math.hypot(at.x - p.x, at.y - p.y));
            for (let i = 14; i <= d; i += 14) { const nx = p.x + Math.cos(a) * i, ny = p.y + Math.sin(a) * i; if (!level.blocked(nx, ny, 16)) { x = nx; y = ny; } }
            fx.spray(p.x, p.y, s.color, 14); p.x = x; p.y = y; p.invuln = Math.max(p.invuln, 0.3); fx.spray(x, y, s.color, 14); fx.burst('explosion', x, y, s.color, 0.3, { r: 60 }); break;
        }
        case 'shadow_step': {
            const t = level.freeSpot(at.x, at.y);
            fx.burst('explosion', t.x, t.y, '#6b4d9a', 0.6, { r: 60 });
            if (!game.portalMark) { game.portalMark = t; game.log('First portal marked. Cast again to place the second.'); p.cooldowns[id] = 0.35; return null; }
            game.portals.push(new Portal(game.portalMark.x, game.portalMark.y, t.x, t.y, '#8b5cf6'), new Portal(t.x, t.y, game.portalMark.x, game.portalMark.y, '#8b5cf6'));
            game.portalMark = null; game.log('Shadow Portals active!'); break;
        }
        case 'holy_wrath': { const t = aim(); game.fields.push(new FieldEffect(t.x, t.y, 64, 5, 'crucifixion', '#f1c40f', power / 6, p)); audio.play('holy'); game.log('CRUCIFIXION!'); break; }
        case 'abyssal_pull': {
            const t = aim(); fx.burst('implode', t.x, t.y, '#8a5cff', 0.6, { r: 350 }); audio.play('dark');
            foesIn(t.x, t.y, 350, e => { const d = Math.hypot(t.x - e.x, t.y - e.y); if (e.boss === undefined) level.move(e, (t.x - e.x) * Math.min(1, 220 / d), (t.y - e.y) * Math.min(1, 220 / d)); hit(e, power); game.applyEffect(e, 'root', 0, 0.8); });
            game.log('THE ABYSS PULLS!'); break;
        }
        case 'mirror_image': {
            level.entities.forEach(e => { if (e.type === 'mirror_image') e.dead = true; });
            const t = level.freeSpot(p.x + 40, p.y - 40), hp = p.maxHp * 0.5;
            level.entities.push({ x: t.x, y: t.y, type: 'mirror_image', hp, maxHp: hp, dead: false, color: p.color, damage: 15 + p.level * 4, lifeTimer: 15 });
            fx.spray(t.x, t.y, '#a29bfe', 14); game.log('Mirror Image summoned!'); break;
        }
        default:
            if (s.effect === 'regen') { p.heal(power, game); fx.burst('heal_burst', p.x, p.y, s.color, 0.8); }
            else if (s.effect === 'haste') { p.hasteTimer = 8; fx.burst('haste_burst', p.x, p.y, '#81ecec', 0.6); game.log('HASTE! You move with supernatural speed!'); }
            else if (s.effect === 'shield') { p.armorBuffs.push({ amount: s.damage * 2, time: 10 }); fx.burst('shield_burst', p.x, p.y, s.color, 0.8); audio.play('equip'); game.log('Armor hardened!'); }
    }
    return s.cooldown;
}
