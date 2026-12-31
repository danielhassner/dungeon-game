import { WEATHERS } from '../data/weather';
import { floorHp } from '../data/world';
import { audio } from './Audio';
import type { Game } from './Game';

/** Weather that does something on its own: lightning, coals, gusts, and gentle things. */
export interface Sky { t: number; gust: number; gustA: number; flash: number; }
export const newSky = (): Sky => ({ t: 3, gust: 0, gustA: 0, flash: 0 });
export const wet = (id: string) => id === 'rain' || id === 'storm';

export function updateSky(g: Game, s: Sky, dt: number) {
    const { level, player: p } = g; s.flash = Math.max(0, s.flash - dt * 3); if (!WEATHERS[level.weather] || level.town) return;
    const spot = () => { const near = g.foes.filter(e => e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 560), e = near[Math.floor(Math.random() * near.length)], a = Math.random() * 6.28, r = e && Math.random() < 0.6 ? Math.random() * 70 : 60 + Math.random() * 420, c = e && r < 70 ? e : p; return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; };
    switch (level.weather) {
        case 'petals': g.roster.forEach(c => { if (!c.downed && c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.007 * dt); }); break;
        case 'storm': case 'rain':
            g.foes.forEach(e => { if (e.awake) e.wetTimer = 1; });
            if (level.weather === 'storm' && (s.t -= dt) <= 0) {
                s.t = (g.inFight ? 2 : 3.4) + Math.random() * 2.2; const { x, y } = spot(); if (level.isWall(x, y)) return;
                g.fx.warn({ x, y, r: 82, life: 0.95, color: '#c9b8ff', fire: () => {
                    s.flash = 1; g.fx.burst('bolt', x, y, '#e4dcff', 0.35); g.fx.burst('explosion', x, y, '#c9b8ff', 0.4, { r: 105 }); g.fx.kick(9); audio.play('lightning'); audio.play('boom', 0.5);
                    g.foes.forEach(e => { if (Math.hypot(e.x - x, e.y - y) < 95) { g.damageEnemy(e, floorHp(g.currentDepth) * 0.45, { color: '#d8ccff', proc: true, by: p }); g.applyEffect(e, 'chain', 0); } });
                    g.friends.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 80) g.damageFriend(f, null, g.floorHit * 1.4, { color: '#d8ccff' }); });
                } });
            } break;
        case 'embers':
            if ((s.t -= dt) <= 0) {
                s.t = (g.inFight ? 1.1 : 2) + Math.random() * 1.1; const { x, y } = spot(); if (level.isWall(x, y)) return;
                g.fx.warn({ x, y, r: 60, life: 1, color: '#ff8a3a', fire: () => {
                    g.fx.burst('explosion', x, y, '#ff7a2a', 0.35, { r: 78 }); g.fx.spray(x, y, '#ffb35a', 10, 190); audio.play('fire', 0.4);
                    g.foes.forEach(e => { if (Math.hypot(e.x - x, e.y - y) < 72) { g.damageEnemy(e, floorHp(g.currentDepth) * 0.18, { color: '#ff9a4a', proc: true, by: p, quiet: true }); g.applyEffect(e, 'burn', floorHp(g.currentDepth) * 0.2); } });
                    g.friends.forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 60) g.damageFriend(f, null, g.floorHit * 0.7, { color: '#ff9a4a', effect: 'burn' }); });
                } });
            } break;
        case 'wind':
            if (s.gust > 0) { s.gust -= dt; const k = Math.sin(Math.min(1, s.gust) * Math.PI) * 190 * dt, dx = Math.cos(s.gustA) * k, dy = Math.sin(s.gustA) * k; for (const o of [...g.roster, ...g.foes]) if ((o as any).boss === undefined && !(o as any).disguised && Math.hypot(o.x - p.x, o.y - p.y) < 900) level.move(o, dx, dy); }
            else if ((s.t -= dt) <= 0) { s.t = 6 + Math.random() * 5; s.gust = 1; s.gustA = Math.random() * 6.28; audio.play('dash', 0.5); } break;
    }
}
