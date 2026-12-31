import { SPELL_DB } from '../data/spells';
import type { Game } from './Game';
import { TILE, pick } from './iso';

const CROSS = [[0, 0], [0, -1], [0, 1], [0, 2], [1, 0], [-1, 0]];
const CHAOS = ['burn', 'slow', 'fear', 'root', 'poison', 'weaken'];

/** A lingering area on the ground. Hostile ones hurt the party, friendly ones hurt monsters. */
export class FieldEffect {
    timer = 0; max: number; hostile: boolean;
    constructor(public x: number, public y: number, public radius: number, public life: number, public type: string, public color: string, public damage: number, public owner: any) {
        this.max = life; this.hostile = owner?.type === 'enemy';
    }
    get cross() { return this.type === 'crucifixion' ? CROSS.map(([dx, dy]) => [Math.floor(this.x / TILE) + dx, Math.floor(this.y / TILE) + dy]) : null; }

    update(dt: number, game: Game) {
        this.life -= dt; this.timer -= dt;
        const pull = this.type === 'gravity_well' || this.type === 'black_hole';
        if (pull) game.foes.forEach(e => { const d = Math.hypot(this.x - e.x, this.y - e.y); if (d < this.radius * 1.3 && d > 12 && e.boss === undefined) game.level.move(e, (this.x - e.x) / d * 95 * dt, (this.y - e.y) / d * 95 * dt); });
        if (this.timer > 0) return;
        this.timer = 0.5;
        if (this.hostile) {
            game.friends.forEach(f => { if (Math.hypot(this.x - f.x, this.y - f.y) < this.radius) game.damageFriend(f, this.owner, this.damage, { color: this.color, effect: this.type === 'poison_cloud' ? 'poison' : undefined }); });
            return;
        }
        const effect = this.type === 'chaos_nova' ? pick(CHAOS) : SPELL_DB[this.type]?.effect, cross = this.cross;
        game.targets().forEach(e => {
            const inside = cross ? cross.some(([x, y]) => x === Math.floor(e.x / TILE) && y === Math.floor(e.y / TILE)) : Math.hypot(this.x - e.x, this.y - e.y) < this.radius + game.radius(e) * 0.4;
            if (!inside) return;
            if (this.damage > 0) game.damageEnemy(e, this.damage, { spell: true, by: this.owner, color: this.color, quiet: true, proc: this.type === 'storm_trail' || this.radius <= 110 });
            game.applyEffect(e, cross ? 'root' : effect, this.damage * 2, cross ? 0.7 : 1.5);
        });
    }
}
