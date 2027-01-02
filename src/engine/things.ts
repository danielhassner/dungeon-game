import type { Entity } from './entity';
import type { Game } from './Game';
import type { Controls } from './Player';

/** Small things that stand about and do one thing each. They are saved by name, so what they do is looked up here. */
export interface ThingUse { label: (g: Game, e: Entity) => string; run: (g: Game, e: Entity) => void; }
const USES: Record<string, ThingUse> = {};
export const teach = (uses: Record<string, ThingUse>) => { Object.assign(USES, uses); };
export const thingLabel = (g: Game, e: Entity) => (e.use && USES[e.use]?.label(g, e)) || '';
export const useThing = (g: Game, e: Entity) => { if (e.use) USES[e.use]?.run(g, e); };
/** look: how it is drawn. use: what happens when you press the key. mark: how it shows on the map. */
export const thing = (x: number, y: number, look: string, o: Partial<Entity> = {}): Entity => ({ x, y, type: 'thing', look, dead: false, ...o });

/** Anything with rules of its own: a festival game, an evening in the café, a voyage, a climb. One at a time. */
export interface Mini {
    kind: string; update: (g: Game, dt: number) => void;
    /** The line in the corner, and what happens when you give up or everybody falls. */
    line?: (g: Game) => string; stop?: (g: Game) => void; lose?: (g: Game) => void;
    /** Takes the controls away from your hero. */
    drive?: (g: Game, dt: number, c: Controls) => void;
    /** No prompts while it lasts. */ quiet?: boolean; /** What the stop button says. */ halt?: string; /** A second button beside it. */ more?: { label: string; run: (g: Game) => void }; /** A song of its own. */ song?: string; /** How the whole picture is painted. */ style?: string;
    [key: string]: any;
}
