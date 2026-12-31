import { MELEE_ABILITY_DB } from '../data/skills';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import type { Player } from './Player';
import { strikeWalls } from './puzzles';

const RUNES = ['ᚱ', 'ᛏ', 'ᚢ', 'ᚨ', 'ᚲ', 'ᚷ'];

/** What an evolution does to a skill: stronger, wider, and with something extra on every hit. */
export interface MeleeMod { k: number; range: number; extra?: string; }
export function useMeleeAbility(game: Game, p: Player, id: string, m: { x: number; y: number }, mod: MeleeMod = { k: 1, range: 1 }) {
    const base = MELEE_ABILITY_DB[id]; if (!base || id === 'basic_attack') return; const a = { ...base, range: base.range * mod.range };
    const { fx, level } = game, angle = Math.atan2(m.y - p.y, m.x - p.x);
    p.meleeCooldowns[id] = a.cooldown;
    // Abilities scale with your weapon, so upgrading gear makes every skill better.
    const dmg = (a.damage + p.weaponDamage * 0.6) * mod.k;
    strikeWalls(game, p.x + Math.cos(angle) * 60, p.y + Math.sin(angle) * 60, 34);
    const swing = (t: number) => { p.swingTime = p.swingMax = t; p.swingAngle = angle; p.swingDir *= -1; audio.play('swing'); };
    const each = (test: (e: Entity) => boolean, fn: (e: Entity) => void) => { let n = 0; game.targets().forEach(e => { if (test(e)) { fn(e); n++; } }); return n; };
    const near = (r: number, x = p.x, y = p.y) => (e: Entity) => Math.hypot(x - e.x, y - e.y) < r + game.radius(e) * 0.5;
    const arc = (w: number) => (e: Entity) => p.inArc(e, angle, a.range + game.radius(e) * 0.6, w) && level.lineOfSight(p.x, p.y, e.x, e.y);
    const hit = (e: Entity, d = dmg, knock = 0) => { game.damageEnemy(e, d, { melee: true, by: p, color: a.color, knock }); if (mod.extra) game.applyEffect(e, mod.extra, d); };

    switch (id) {
        case 'quick_strike':
            for (let i = 0; i < 3; i++) fx.after(i * 0.1, () => { swing(0.1); each(arc(0.9), e => hit(e, dmg * 0.5)); }); break;
        case 'rend': case 'bleed_slash':
            swing(0.3); each(arc(0.9), e => { hit(e); game.applyEffect(e, 'bleed', dmg, 6); }); break;
        case 'bloodbath': {
            fx.burst('shockwave', p.x, p.y, '#c0392b', 0.5, { r: a.range }); audio.play('dark');
            const n = each(near(a.range), e => { const bleeding = (e.poisonTimer || 0) > 0; hit(e, 30 + p.weaponDamage * 0.5); fx.burst('drain', e.x, e.y, '#ff3b4e', 0.5, { angle: Math.atan2(p.y - e.y, p.x - e.x), r: Math.hypot(p.x - e.x, p.y - e.y) }); p.heal(bleeding ? 30 : 15, game); });
            game.log(n ? 'Bloodbath! Their blood mends you.' : 'Bloodbath... but there was no blood to take.'); break;
        }
        case 'heavy_slam': {
            swing(0.45); const x = p.x + Math.cos(angle) * 90, y = p.y + Math.sin(angle) * 90;
            fx.after(0.12, () => { fx.burst('shockwave', x, y, a.color, 0.45, { r: a.range }); fx.burst('star_fissure', x, y, '#3a2a20', 0.7); fx.spray(x, y, '#b09a80', 18, 260, { glow: false }); fx.kick(13); audio.play('boom'); each(near(a.range, x, y), e => hit(e, dmg * 1.2, 100)); }); break;
        }
        case 'earthshaker': case 'ground_stomp':
            fx.burst('star_fissure', p.x, p.y, a.color, 0.8); fx.burst('shockwave', p.x, p.y, a.color, 0.45, { r: a.range }); fx.kick(16); audio.play('boom');
            each(near(a.range), e => { hit(e); game.applyEffect(e, 'petrify', 0, id === 'earthshaker' ? 3 : 2); }); break;
        case 'shockwave':
            fx.burst('shockwave', p.x, p.y, a.color, 0.6, { r: a.range }); fx.kick(12); audio.play('boom', 0.8);
            each(near(a.range), e => hit(e, dmg, 340)); break;
        case 'sweep': case 'cleave':
            swing(0.32); fx.burst('slash', p.x, p.y, a.color, 0.25, { angle, r: a.range }); each(arc(1.3), e => hit(e, dmg, 30)); break;
        case 'whirlwind':
            swing(0.45); fx.burst('spin', p.x, p.y, a.color, 0.4, { r: a.range, angle }); each(near(a.range), e => hit(e, dmg, 40)); break;
        case 'bladestorm':
            p.bladeTimer = 2.5; game.log('Bladestorm unleashed!'); audio.play('roar', 0.4); break;
        case 'shield_bash':
            swing(0.2); fx.burst('shield_burst', p.x + Math.cos(angle) * 40, p.y + Math.sin(angle) * 40, a.color, 0.4); audio.play('parry', 0.6);
            each(arc(1.1), e => { hit(e, dmg, 240); game.applyEffect(e, 'petrify', 0, 0.8); }); fx.kick(6); break;
        case 'parry':
            p.parryTimer = 1.2; fx.burst('shield_burst', p.x, p.y, a.color, 0.6); audio.play('equip'); break;
        case 'fortress':
            p.fortressTimer = 4; fx.burst('shockwave', p.x, p.y, a.color, 0.6, { r: 130 }); audio.play('holy'); game.log('FORTRESS! Damage immunity active.'); break;
        case 'dash_strike': {
            let x = p.x, y = p.y;
            for (let i = 0; i < a.range; i += 12) { const nx = p.x + Math.cos(angle) * i, ny = p.y + Math.sin(angle) * i; if (level.blocked(nx, ny, 14)) break; x = nx; y = ny; }
            each(e => { const dx = e.x - p.x, dy = e.y - p.y, l = dx * Math.cos(angle) + dy * Math.sin(angle); return l > 0 && l < a.range && Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle)) < 55; }, e => hit(e));
            for (let i = 0; i < 6; i++) fx.burst('ghost', p.x + (x - p.x) * i / 6, p.y + (y - p.y) * i / 6, p.displayColor(), 0.15 + i * 0.05);
            p.x = x; p.y = y; audio.play('dash'); break;
        }
        case 'leap_strike': {
            const d = Math.min(a.range, Math.hypot(m.x - p.x, m.y - p.y)), x = p.x + Math.cos(angle) * d, y = p.y + Math.sin(angle) * d;
            if (!level.blocked(x, y, 14)) { p.x = x; p.y = y; }
            fx.burst('shockwave', p.x, p.y, a.color, 0.5, { r: 200 }); fx.kick(12); audio.play('boom'); each(near(200), e => hit(e, dmg, 70)); break;
        }
        case 'execute': swing(0.3); each(arc(0.7), e => hit(e, dmg * (e.hp! < e.maxHp! * 0.3 ? 4 : 1))); break;
        case 'war_cry':
            p.warCryTimer = 8; audio.play('roar', 0.6);
            for (let i = 0; i < 6; i++) fx.after(i * 0.1, () => fx.burst('rune_float', p.x + (Math.random() - 0.5) * 90, p.y + (Math.random() - 0.5) * 90, a.color, 1, { runeChar: RUNES[Math.floor(Math.random() * 6)] }));
            each(near(a.range), e => game.applyEffect(e, 'fear', 0, 3)); game.log('War Cry! Damage boosted!'); break;
        case 'hamstring': swing(0.3); each(arc(0.9), e => { hit(e); game.applyEffect(e, 'slow', 0, 4); }); break;
    }
}
