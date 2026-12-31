import { evolutionOf, evolutionsOf, masteryNeed, type AbilityKind, type Evolution } from '../data/evolutions';
import { MELEE_ABILITY_DB } from '../data/skills';
import { SPELL_DB } from '../data/spells';
import type { Spell } from '../data/types';
import { audio } from './Audio';
import type { Game } from './Game';
import { useMeleeAbility } from './melee';
import type { Player } from './Player';
import { raise, star } from './powers';
import { castSpell } from './spellcasting';

/** Uses an ability in whatever shape it has grown into, and keeps count of how often. */
type Point = { x: number; y: number };
const near = (g: Game, x: number, y: number, r: number) => g.foes.filter(e => !e.dead && !e.disguised && Math.hypot(e.x - x, e.y - y) < r);

/** How the sky changes a spell: storms feed lightning, heat feeds fire, the aurora feeds everything. */
export function skyPower(g: Game, s: Pick<Spell, 'id' | 'effect'>) {
    const w = g.level.weather; if (w === 'aurora') return 1.2;
    if (w === 'heat' && s.effect === 'burn') return 1.5;
    return (w === 'rain' || w === 'storm') && (s.effect === 'chain' || /thunder|storm|lightning/.test(s.id)) ? 1.4 : 1;
}

export function castEvolved(g: Game, p: Player, id: string, at: Point): number | null {
    const base = SPELL_DB[id], evo = evolutionOf('spell', id, p.evolved[id]), sky = skyPower(g, base), deals = base.type === 'projectile' || base.type === 'aoe';
    const as = evo?.as ? SPELL_DB[evo.as] : null, form: Spell = { ...base, damage: base.damage * (evo?.dmg || 1) * (deals ? sky : 1), color: evo?.color || base.color, ...(as && { id: as.id, type: as.type, aoeType: as.aoeType }) };
    if (evo?.special === 'phoenix') {
        const a = Math.atan2(at.y - p.y, at.x - p.x); p.swingAngle = a; p.swingTime = Math.max(p.swingTime, 0.16); audio.play('fire');
        g.shoot(p.x, p.y, a, 'phoenix', p, form.damage + p.level * 5, form.color, 'phoenix', 'burn', { spell: true, speed: 520, life: 1.25, pierce: true, size: 58 });
    } else {
        const mod = { pierce: evo?.pierce, size: evo?.size, twin: evo?.twin, extra: evo?.effect }, cd = castSpell(g, p, id, at, form, mod); if (cd === null) return null;
        for (let i = 1; i <= (evo?.echo || 0); i++) g.fx.after(i * 0.42, () => { if (!p.downed) castSpell(g, p, id, at, { ...form, damage: form.damage * 0.5 }, mod); });
    }
    if (evo) after(g, p, evo, at, base.damage || 60);
    practise(g, p, 'spell', id);
    return base.cooldown * (evo?.cd || 1);
}

export function strikeEvolved(g: Game, p: Player, id: string, at: Point): number {
    const base = MELEE_ABILITY_DB[id], evo = evolutionOf('melee', id, p.evolved[id]), mod = { k: evo?.dmg || 1, range: evo?.range || 1, extra: evo?.effect };
    if (evo?.special === 'pull') after(g, p, evo, p, 0);
    useMeleeAbility(g, p, id, at, mod);
    for (let i = 1; i <= (evo?.echo || 0); i++) g.fx.after(i * 0.45, () => { if (!p.downed) useMeleeAbility(g, p, id, at, { ...mod, k: mod.k * 0.5 }); });
    if (evo && evo.special !== 'pull') after(g, p, evo, at, base.damage + p.weaponDamage * 0.6);
    practise(g, p, 'melee', id);
    return base.cooldown * (evo?.cd || 1);
}

/** The side effects an evolution brings along. */
function after(g: Game, p: Player, e: Evolution, at: Point, dmg: number) {
    const { fx } = g, hit = dmg + p.level * 4, col = p.displayColor();
    if (e.heal) p.heal(p.maxHp * e.heal, g);
    if (e.haste) p.hasteTimer = Math.max(p.hasteTimer, e.haste);
    if (e.power) p.powerTimer += e.power;
    if (e.ward) p.ward = true;
    if (e.shield) { p.armorBuffs.push({ amount: e.shield, time: 6 }); fx.burst('shield_burst', p.x, p.y, '#cfe6ff', 0.6); }
    if (e.also) fx.after(0.14, () => { const s = SPELL_DB[e.also!]; castSpell(g, p, s.id, at, { ...s, damage: s.damage * (e.alsoK || 0.5) }); });
    switch (e.special) {
        case 'stars': { const t = near(g, at.x, at.y, 330); for (let i = 0; i < 6; i++) fx.after(0.2 + i * 0.16, () => { const o = t[i % Math.max(1, t.length)], a = Math.random() * 6.28, r = Math.random() * 190; star(g, p, (o && !o.dead ? o.x : at.x) + Math.cos(a) * r * (o ? 0.25 : 1), (o && !o.dead ? o.y : at.y) + Math.sin(a) * r * (o ? 0.25 : 1), hit * 0.45); }); break; }
        case 'clone': { const hp = p.maxHp * 0.45, s = g.level.freeSpot(p.x - 30, p.y + 30); g.level.entities.push({ x: s.x, y: s.y, type: 'mirror_image', hp, maxHp: hp, dead: false, damage: p.weaponDamage * 0.7, lifeTimer: 7, shade: true }); fx.spray(s.x, s.y, col, 14); break; }
        case 'raise': raise(g, at.x, at.y, 18); break;
        case 'storm': p.stormTimer = Math.max(p.stormTimer, 5); break;
        case 'pull': fx.burst('implode', at.x, at.y, '#b48aff', 0.5, { r: 300 }); near(g, at.x, at.y, 320).forEach(o => { if (o.boss !== undefined) return; const d = Math.hypot(at.x - o.x, at.y - o.y) || 1, k = Math.min(1, 210 / d) * Math.max(0, 1 - 50 / d); g.level.move(o, (at.x - o.x) * k, (at.y - o.y) * k); }); break;
        case 'nova': fx.burst('shockwave', p.x, p.y, '#fff0c0', 0.5, { r: 240 }); near(g, p.x, p.y, 240).forEach(o => g.damageEnemy(o, hit * 0.6, { by: p, proc: true, knock: 90, color: '#fff0c0' })); break;
    }
}

// ── Practice makes something else ──────────────────────────────────────────
export function practise(g: Game, p: Player, kind: AbilityKind, id: string) {
    if (p.evolved[id]) return; const n = p.mastery[id] = (p.mastery[id] || 0) + 1; if (n !== masteryNeed(kind, id)) return;
    const name = kind === 'spell' ? SPELL_DB[id].name : MELEE_ABILITY_DB[id].name;
    if (!g.humans.includes(p)) { evolve(g, p, kind, id, evolutionsOf(kind, id)[Math.random() < 0.5 ? 0 : 1].id); return; }
    audio.play('wish'); g.log(`${name} is ready to become something else.`); g.ui.toast(`${name} wants to change`, '', 'You will choose what it becomes once things are quiet');
}
export const kindOf = (id: string): AbilityKind => SPELL_DB[id] ? 'spell' : 'melee';
/** Abilities that are ripe but have not been decided on. */
export const ripe = (p: Player) => Object.keys(p.mastery).filter(id => !p.evolved[id] && (SPELL_DB[id] || MELEE_ABILITY_DB[id]) && p.mastery[id] >= masteryNeed(kindOf(id), id));
export function evolve(g: Game, p: Player, kind: AbilityKind, id: string, pick: string) {
    const e = evolutionOf(kind, id, pick); if (!e) return; p.evolved[id] = pick; g.evoLater.delete(id); g.count('evolutions');
    g.fx.burst('level', p.x, p.y, e.color || '#ffd9ff', 1.2); g.fx.spray(p.x, p.y, '#ffe6ff', 34, 280); audio.play('ult', 0.7); g.log(`${(SPELL_DB[id] || MELEE_ABILITY_DB[id]).name} became ${e.name}.`); g.ui.toast(`${e.icon} ${e.name}`, 'big', e.desc);
}
/** Name, icon and words for an ability the way this character knows it. */
export function shown(p: Player, kind: AbilityKind, id: string) {
    const b = kind === 'spell' ? SPELL_DB[id] : MELEE_ABILITY_DB[id], e = evolutionOf(kind, id, p.evolved[id]);
    return { name: e?.name || b.name, icon: e?.icon || b.icon, desc: e?.desc || b.desc, color: e?.color || b.color, cooldown: b.cooldown * (e?.cd || 1), damage: Math.round(b.damage * (e?.dmg || 1)), evo: e, base: b };
}
