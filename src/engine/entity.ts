import type { Item } from '../data/types';

/** Anything that lives on a floor. Kept as one loose shape so it can be saved as plain JSON. */
export interface Entity {
    /** Would rather have you than your friends. */ hunts?: boolean;
    x: number; y: number;
    type: 'enemy' | 'enchanted_ally' | 'mirror_image' | 'recruitable_npc' | 'npc' | 'chest' | 'item_drop' | 'stairs-up' | 'stairs-down' | 'barrel' | 'shrine' | 'fountain' | 'spikes' | 'well' | 'rift' | 'rift-home' | 'relic'
        | 'rune' | 'mural' | 'lens' | 'mirror' | 'crystal' | 'face' | 'waystone' | 'building' | 'house' | 'folk' | 'statue' | 'lantern'
        | 'updraft' | 'wild' | 'champion' | 'keepsake' | 'last-door' | 'lamp' | 'deco' | 'prize' | 'sign'
        | 'jetty' | 'skipper' | 'windpost' | 'gate' | 'beacon' | 'lever' | 'hoard' | 'furniture' | 'way-out' | 'glim' | 'thing' | 'trap';
    dead: boolean;
    hp?: number; maxHp?: number;
    enemyType?: string; baseColor?: string; elite?: string; boss?: number; size?: number;
    inventory?: Item[]; item?: Item; isCorpse?: boolean; isSpecial?: boolean; used?: boolean; explosive?: boolean;
    [key: string]: any;
}

/** Status effects shared by monsters and heroes. */
export const STATUS_KEYS = ['burnTimer', 'slowTimer', 'fearTimer', 'weakenTimer', 'rootTimer', 'petrifiedTimer', 'blindTimer', 'cursedTimer', 'poisonTimer', 'midasTimer'] as const;
