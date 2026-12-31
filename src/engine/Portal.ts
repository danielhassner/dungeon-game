import type { Game } from './Game';
import type { Player } from './Player';
import { audio } from './Audio';

export class Portal {
    life = 12;
    constructor(public x: number, public y: number, public tx: number, public ty: number, public color: string) {}
    update(dt: number, player: Player, game: Game) {
        this.life -= dt;
        if (player.portalCooldown > 0 || Math.hypot(player.x - this.x, player.y - this.y) > 40) return;
        const s = game.level.freeSpot(this.tx, this.ty);
        player.x = s.x; player.y = s.y; player.portalCooldown = 0.8;
        game.fx.spray(s.x, s.y, this.color, 16); audio.play('dash');
        game.log('Teleported through shadow portal!');
    }
}
