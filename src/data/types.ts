export type AffixStat = 'crit' | 'lifesteal' | 'hp' | 'speed' | 'spell' | 'thorns' | 'regen' | 'gold' | 'damage' | 'armor' | 'cdr';
export interface Affix { stat: AffixStat; value: number; label: string; }

export interface Item {
    id: string; name: string; type: 'weapon' | 'helmet' | 'chestplate' | 'leggings' | 'boots' | 'potion' | 'spellbook' | 'key';
    value: number; price: number; icon: string; image: string; desc: string; rarity: 'iron' | 'steel' | 'mithril' | 'dragon';
    /** Bonus stats rolled when the item drops as loot. */
    affixes?: Affix[];
    /** Key into LEGENDS: a named power on top of everything else. */
    legend?: string;
    /** Times the merchant has improved it. */
    temper?: number;
    /** Only made at a workbench: never found, never sold. */
    crafted?: boolean;
}

export interface Spell {
    id: string; name: string; icon: string; image: string; desc: string; type: 'projectile' | 'aoe' | 'buff' | 'utility';
    cooldown: number; damage: number; color: string; projectileShape?: 'circle' | 'star' | 'bolt' | 'wave' | 'pulse' | 'boulder' | 'dart' | 'beam' | 'orb';
    aoeType?: 'circle' | 'cloud' | 'cone' | 'line' | 'rain'; effect?: 'slow' | 'burn' | 'lifesteal' | 'chain' | 'fear' | 'weaken' | 'regen' | 'haste' | 'shield' | 'root' | 'poison' | 'blind' | 'shatter' | 'knockback' | 'curse' | 'purify' | 'enchant' | 'petrify'; mana?: number;
}

export interface MeleeAbility {
    id: string; name: string; icon: string; desc: string;
    cooldown: number; damage: number; color: string; range: number;
    effect?: string;
}

export interface SkillNode {
    id: string; name: string; desc: string; icon: string;
    type: 'melee' | 'spell'; cost: number; requires: string[];
    gridPos: { x: number, y: number };
}

export interface Quest {
    id: string; name: string; desc: string; type: 'kill' | 'depth' | 'gold' | 'loot' | 'spell' | 'melee' | 'boss';
    target: number; progress: number; reward: number; // skill points
    targetId?: string; // e.g., 'skeleton' or 'fireball'
    completed: boolean;
}
