import { affordable, forgePattern, PARTS, partOf, type Recipe } from '../data/crafting';
import { ITEM_POOL, makeLegendary } from '../data/items';
import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import type { Player } from './Player';
import { strikeWalls } from './puzzles';
import { rules } from './rules';

/** Monster parts, what the workbench makes of them, and what those things do when used. */
export function salvage(g: Game, e: Entity) {
    if (e.summoned || e.isSmall) return; const boss = e.boss !== undefined, give = (id: string, n: number) => { g.parts[id] = (g.parts[id] || 0) + n; const p = PARTS[id]; g.fx.text(e.x + 18, e.y - 18, `${p.icon} +${n}`, p.color, 15, 112); };
    if (boss) { give('heart', 1); const all = Object.keys(PARTS).filter(k => k !== 'heart'); give(all[Math.floor(Math.random() * all.length)], 2); return; }
    let n = 0; for (let k = (e.elite ? 1 : 0.24) * rules.parts; k > 0; k--) if (Math.random() < k) n++; if (n) give(partOf(e.enemyType!), n);
}
export function craft(g: Game, r: Recipe): boolean {
    const p = g.player; if (!g.isSandbox && !affordable(r, g.parts)) { audio.play('deny'); return false; }
    if (r.special === 'legend') {
        const w = p.equipment.weapon; if (!w || w.legend) { g.ui.toast(w ? 'That weapon already has a story' : 'Hold a weapon first'); audio.play('deny'); return false; }
        const made = makeLegendary(w, g.currentDepth); made.temper = w.temper; p.equipment.weapon = made; p.recalc(); g.foundLegend(made); g.ui.toast(made.name, 'big', 'Your weapon remembers who it is');
    } else {
        const items = r.pattern ? [forgePattern(r.pattern, g.currentDepth)] : Array.from({ length: r.count || 1 }, () => ({ ...ITEM_POOL[r.gives!] }));
        if (p.inventory.filter(i => !i).length < items.length) { g.ui.toast('Your pack is full'); audio.play('deny'); return false; }
        items.forEach(i => p.addItem(i)); g.ui.toast(`${r.icon} ${r.name}`, '', r.pattern ? 'Made to fit' : items.length > 1 ? `${items.length} of them` : 'Fresh from the bench');
    }
    if (!g.isSandbox) for (const k in r.needs) g.parts[k] -= r.needs[k];
    audio.play('equip'); audio.play('level', 0.5); g.count('crafts'); return true;
}

/** Uses something made at the bench. Returns false if it should stay in the pack. */
export function useCrafted(g: Game, p: Player, id: string): boolean {
    const { fx } = g, at = g.input.mousePosWorld, d = Math.hypot(at.x - p.x, at.y - p.y), k = Math.min(1, 480 / Math.max(1, d)), x = p.x + (at.x - p.x) * k, y = p.y + (at.y - p.y) * k, power = 90 + p.weaponDamage * 2.2 + g.currentDepth * 30;
    switch (id) {
        case 'firebomb': case 'frostflask': {
            const hot = id === 'firebomb', col = hot ? '#ff8a3a' : '#a5e4ff'; fx.burst('toss', p.x, p.y, col, 0.4, { angle: Math.atan2(y - p.y, x - p.x), r: Math.hypot(x - p.x, y - p.y) }); audio.play('swing');
            fx.after(0.4, () => {
                fx.burst('explosion', x, y, col, 0.6, { r: 210 }); if (hot) fx.burst('fire_crater', x, y, col, 2.5); else fx.burst('shockwave', x, y, '#dff3ff', 0.5, { r: 210 }); fx.spray(x, y, col, 34, 360); fx.kick(13); audio.play(hot ? 'boom' : 'ice'); if (hot) strikeWalls(g, x, y, 130);
                g.targets().forEach(e => { if (Math.hypot(e.x - x, e.y - y) > 190) return; g.damageEnemy(e, hot ? power : power * 0.5, { by: p, proc: true, color: col, knock: hot ? 80 : 0 }); if (hot) g.applyEffect(e, 'burn', power); else { g.applyEffect(e, 'slow', 0, 5); g.applyEffect(e, 'root', 0, 3); } });
            }); return true;
        }
        case 'stoneskin': p.armorBuffs.push({ amount: 60, time: 45 }); fx.burst('shield_burst', p.x, p.y, '#c9b8a0', 0.8); audio.play('equip'); return true;
        case 'dragontea': p.powerTimer = Math.max(p.powerTimer, 15); p.charge(50); fx.burst('level', p.x, p.y, '#ff9a5a', 1); fx.spray(p.x, p.y, '#ffb35a', 24, 220); audio.play('fire'); return true;
        case 'lanternmoth': {
            const l = g.level; if (l.town || l.trial) { g.log('The moth looks around, and decides it is happy here.'); return false; }
            for (let ty = 1; ty < l.height - 1; ty++) for (let tx = 1; tx < l.width - 1; tx++) if (l.tiles[ty][tx] !== 1) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) l.fog[ty + b][tx + a] ||= 1;
            fx.burst('ult', p.x, p.y, '#e0b8ff', 1); audio.play('wish'); g.ui.toast('The moth draws you a map', '', 'Hidden rooms and all'); return true;
        }
        case 'phoenix_feather': g.log('It is warm. Keep it in your pack: it knows when it is needed.'); return false;
    }
    return false;
}
/** Burns a feather instead of a hero. */
export function burnFeather(g: Game, p: Player) {
    const who = [p, ...g.roster].find(c => c.inventory.some(i => i?.id === 'phoenix_feather')); if (!who) return false;
    who.inventory[who.inventory.findIndex(i => i?.id === 'phoenix_feather')] = null; p.hp = p.maxHp * 0.7; p.invuln = 2.5; p.wingsTimer = 6; g.fx.burst('phoenix', p.x, p.y, '#ff9a2a', 1.3); g.fx.burst('heal_burst', p.x, p.y, '#ffe0a0', 1); g.fx.spray(p.x, p.y, '#ffc36a', 50, 400); g.fx.kick(16); audio.play('ult'); g.ui.toast('The feather burns', 'big', 'You do not'); return true;
}
