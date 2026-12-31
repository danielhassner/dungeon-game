import { audio } from './Audio';
import type { Entity } from './entity';
import type { Game } from './Game';
import { pick } from './iso';
import { strikeWalls } from './puzzles';

export interface ShotOptions { speed?: number; pierce?: boolean; life?: number; spell?: boolean; melee?: boolean; size?: number; /** Fired by a power, so it cannot set off more powers. */ proc?: boolean; /** Flies through walls. */ ghost?: boolean; /** A second effect on whatever it hits. */ also?: string; }

export class Projectile {
    vx: number; vy: number; dead = false; attachedTo: Entity | null = null; timer = 1; life: number; hostile: boolean; age = 0;
    private seen = new Set<unknown>();
    constructor(public x: number, public y: number, public angle: number, public type: string, public owner: any, public damage: number, public color = '#fff', public shape = 'circle', public effect?: string, public opt: ShotOptions = {}) {
        const spd = opt.speed ?? 800;
        this.vx = Math.cos(angle) * spd; this.vy = Math.sin(angle) * spd;
        this.life = opt.life ?? 2.2;
        this.hostile = owner?.type === 'enemy';
    }
    private get explosive() { return this.type === 'fireball' || this.type === 'living_bomb'; }

    update(dt: number, game: Game) {
        this.age += dt; this.life -= dt;
        if (this.attachedTo) {
            this.x = this.attachedTo.x; this.y = this.attachedTo.y; this.timer -= dt;
            if (this.timer <= 0 || this.attachedTo.dead) { this.explode(game); this.dead = true; }
            return;
        }
        if (this.life <= 0) { this.dead = true; return; }
        if (this.type === 'magic_missile' || this.type === 'arcane_missiles') this.home(dt, game);

        this.x += this.vx * dt; this.y += this.vy * dt;
        if (this.type === 'phoenix' && !this.hostile && Math.random() < dt * 22) game.fx.spray(this.x, this.y, Math.random() < 0.5 ? '#ffb13a' : '#ff5a1f', 3, 120, { vz: 60, grav: -20 });
        if (!this.opt.ghost && game.level.isWall(this.x, this.y)) {
            if (!this.hostile && this.damage > 0) strikeWalls(game, this.x, this.y, 12);
            if (this.explosive) this.explode(game); else game.fx.spray(this.x - this.vx * dt, this.y - this.vy * dt, this.color, 5, 110);
            this.dead = true; return;
        }

        if (this.hostile) {
            for (const f of game.friends) if (Math.hypot(this.x - f.x, this.y - f.y) < 30) {
                game.damageFriend(f, this.owner, this.damage, { effect: this.effect, kx: this.vx, ky: this.vy, projectile: true });
                game.fx.spray(this.x, this.y, this.color, 8); this.dead = true; return;
            }
            return;
        }
        for (const e of game.targets()) {
            if (this.seen.has(e) || Math.hypot(this.x - e.x, this.y - e.y) > (this.opt.size || 22) + game.radius(e)) continue;
            this.seen.add(e);
            if (this.type === 'fireball') { this.explode(game); this.dead = true; return; }
            if (this.type === 'living_bomb') { if (e.type === 'barrel') { this.explode(game); this.dead = true; } else { this.attachedTo = e; game.log('Bomb attached!'); } return; }
            this.strike(e, game);
            if (!this.opt.pierce) { this.dead = true; return; }
        }
    }

    private home(dt: number, game: Game) {
        let best: Entity | null = null, min = 400;
        for (const e of game.foes) { const d = Math.hypot(this.x - e.x, this.y - e.y); if (d < min && !e.disguised && game.level.lineOfSight(this.x, this.y, e.x, e.y)) { min = d; best = e; } }
        if (!best) return;
        const cur = Math.atan2(this.vy, this.vx), want = Math.atan2(best.y - this.y, best.x - this.x);
        const next = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 6), spd = Math.hypot(this.vx, this.vy);
        this.vx = Math.cos(next) * spd; this.vy = Math.sin(next) * spd;
    }

    private strike(e: Entity, game: Game) {
        const { fx } = game; let dmg = this.damage;
        if (this.effect === 'shatter' && (e.slowTimer > 0 || e.rootTimer > 0 || e.petrifiedTimer > 0)) { dmg *= 2; fx.text(e.x, e.y, 'SHATTER', '#bfe8ff', 15, 84); }
        if (this.type === 'death_coil' && e.hp! < e.maxHp! * 0.35) { dmg *= 4; fx.text(e.x, e.y, 'EXECUTE', '#ff5a5a', 15, 84); }
        if (this.effect === 'purify') { e.frenzy = 0; if (['Skeleton', 'Zombie', 'Ghoul', 'Wraith', 'Ice Wraith', 'Banshee', 'Phantasm', 'Lich'].includes(e.enemyType!)) dmg *= 1.5; }
        fx.spray(this.x, this.y, this.color, 9);
        if (this.effect === 'enchant') { game.enchant(e); return; }
        if (dmg > 0) game.damageEnemy(e, dmg, { spell: this.opt.spell, melee: this.opt.melee, proc: this.opt.proc, quiet: this.opt.proc, ranged: true, by: this.owner, color: this.opt.spell ? this.color : undefined, knock: this.effect === 'knockback' ? 170 : 12, angle: Math.atan2(this.vy, this.vx) });
        if (this.effect === 'lifesteal') this.owner.heal?.(dmg * 0.3, game);
        if (this.effect === 'chain') {
            const next = game.foes.find(o => o !== e && !this.seen.has(o) && Math.hypot(e.x - o.x, e.y - o.y) < 300);
            if (next && dmg > 15) {
                const p = game.shoot(e.x, e.y, Math.atan2(next.y - e.y, next.x - e.x), this.type, this.owner, this.damage * 0.7, this.color, this.shape, 'chain', { ...this.opt });
                p.seen = new Set(this.seen); audio.play('lightning', 0.6);
            }
        }
        if (this.type === 'blood_boil') game.foes.forEach(o => { if (o !== e && Math.hypot(e.x - o.x, e.y - o.y) < 180) game.applyEffect(o, 'burn', dmg); });
        if (this.type === 'midas_touch') { e.midasTimer = 12; fx.text(e.x, e.y, 'MIDAS', '#ffd75a', 15, 84); return; }
        game.applyEffect(e, this.type === 'prismatic_ray' ? pick(['slow', 'burn', 'fear', 'root', 'poison', 'blind', 'weaken']) : this.effect, dmg);
        if (this.opt.also) game.applyEffect(e, this.opt.also, dmg);
    }

    explode(game: Game) {
        const { fx } = game, r = this.type === 'living_bomb' ? 220 : 190;
        fx.burst('explosion', this.x, this.y, this.color, 0.5, { r }); fx.spray(this.x, this.y, '#ffc36a', 24, 330); fx.kick(10); audio.play('boom', 0.85);
        strikeWalls(game, this.x, this.y, r * 0.6);
        game.targets().forEach(e => {
            const d = Math.hypot(this.x - e.x, this.y - e.y); if (d > r) return;
            const dmg = this.damage * (1 - d / r * 0.5);
            game.damageEnemy(e, dmg, { spell: true, by: this.owner, color: this.color, knock: 60, angle: Math.atan2(e.y - this.y, e.x - this.x) });
            game.applyEffect(e, 'burn', dmg);
        });
    }
}
