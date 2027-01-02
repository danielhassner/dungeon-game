import { isoX, isoY } from '../engine/iso';
import type { Game } from '../engine/Game';
import type { Table } from '../engine/kitchen';
import { begin, ell, plate, poly, shine, type Light } from './things';

/** What the games, the shifts, the climbs and the voyages draw on top of the ordinary world. */
type C = CanvasRenderingContext2D; export type Seen = (x: number, y: number, m?: number) => boolean;
export interface MiniArt { /** Behind everything, with only the sky further away. */ back?: (c: C, g: Game, t: number) => void; /** On the floor, before anything stands on it. */ under?: (c: C, g: Game, t: number, seen: Seen, lights: Light[]) => void; /** Over everything. */ over?: (c: C, g: Game, t: number, seen: Seen) => void; /** Goes over the finished picture, in screen pixels. */ paint?: (c: C, g: Game, w: number, h: number, t: number) => void; }
const ART: Record<string, MiniArt> = {
    cafe: {
        over: (c, g, t) => {
            const m = g.mini!, p = g.player; begin(c);
            for (const q of m.tables as Table[]) {
                if (!q.who || !q.dish) continue; const x = isoX(q.who.x, q.who.y), y = isoY(q.who.x, q.who.y) - 98, k = q.left / q.max, want = m.hand?.id === q.dish.id, b = Math.sin(t * 4 + q.x) * 2; c.save(); c.translate(x, y + b + (k < 0.3 ? Math.sin(t * 30) * 1.6 : 0)); if (want) shine(c, 0, 0, 54, '#ffe27a', 0.9); poly(c, [-7, 20, 1, 20, -3, 31], '#fff8ea'); ell(c, 0, 0, 23, 23, '#fff8ea', true); c.lineWidth = 4.4; c.strokeStyle = k > 0.5 ? '#5fc06a' : k > 0.25 ? '#ffb13a' : '#e8433f'; c.beginPath(); c.arc(0, 0, 19.5, -1.571, -1.571 + 6.283 * k); c.stroke(); c.font = '22px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#000'; c.fillText(q.dish.icon, 0, 8); c.restore();
            }
            if (m.hand) { const x = isoX(p.x, p.y), y = isoY(p.x, p.y) - 92 + Math.sin(t * 5) * 1.5; begin(c); shine(c, x, y, 38, m.hand.color, 0.7); plate(c, m.hand.icon, x, y, 1.1); }
        },
    },
};
export const addMiniArt = (a: Record<string, MiniArt>) => { Object.assign(ART, a); };
export const backMini = (c: C, g: Game, t: number) => ART[g.mini!.kind]?.back?.(c, g, t);
export const underMini = (c: C, g: Game, t: number, seen: Seen, lights: Light[]) => ART[g.mini!.kind]?.under?.(c, g, t, seen, lights);
export const overMini = (c: C, g: Game, t: number, seen: Seen) => ART[g.mini!.kind]?.over?.(c, g, t, seen);
/** The same picture, painted by somebody else. */
export const paintLike = (who: string, c: C, g: Game, w: number, h: number, t: number) => ART[who]?.paint?.(c, g, w, h, t);
export const paintOver = (c: C, g: Game, w: number, h: number, t: number) => ART[g.mini!.kind]?.paint?.(c, g, w, h, t);
