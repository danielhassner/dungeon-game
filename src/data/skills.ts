import type { MeleeAbility, SkillNode } from './types';

export const MELEE_ABILITY_DB: Record<string, MeleeAbility> = {
    'basic_attack': { id: 'basic_attack', name: 'Basic Training', icon: '⚔️', desc: 'Core combat conditioning.', cooldown: 0.1, damage: 0, color: '#fff', range: 0 },
    'quick_strike': { id: 'quick_strike', name: 'Quick Strike', icon: '⚡', desc: 'A rapid flurry of light blows.', cooldown: 3, damage: 35, color: '#f5f6fa', range: 130 },
    'rend': { id: 'rend', name: 'Rend', icon: '🩸', desc: 'A cruel slash that causes persistent bleeding.', cooldown: 6, damage: 40, color: '#c0392b', range: 120 },
    'bloodbath': { id: 'bloodbath', name: 'Bloodbath', icon: '🍷', desc: 'Heal from the blood of your enemies.', cooldown: 15, damage: 0, color: '#c0392b', range: 200 },
    'heavy_slam': { id: 'heavy_slam', name: 'Heavy Slam', icon: '🔨', desc: 'Smash the ground with incredible force.', cooldown: 8, damage: 90, color: '#8d6e63', range: 150 },
    'earthshaker': { id: 'earthshaker', name: 'Earthshaker', icon: '🌋', desc: 'Stun all nearby enemies with a massive stomp.', cooldown: 12, damage: 60, color: '#7f8c8d', range: 250 },
    'shockwave': { id: 'shockwave', name: 'Shockwave', icon: '🌊', desc: 'Release a powerful ring of force pushing foes back.', cooldown: 18, damage: 45, color: '#dcdde1', range: 350 },
    'sweep': { id: 'sweep', name: 'Sweeping Strike', icon: '🧹', desc: 'A wide arc that hits all foes in front of you.', cooldown: 4, damage: 50, color: '#d1d8e0', range: 180 },
    'whirlwind': { id: 'whirlwind', name: 'Whirlwind', icon: '🌪️', desc: 'Spin in a deadly circle, damaging all adjacent enemies.', cooldown: 7, damage: 60, color: '#f5f6fa', range: 160 },
    'bladestorm': { id: 'bladestorm', name: 'Bladestorm', icon: '🌀', desc: 'An unstoppable torrent of steel.', cooldown: 25, damage: 120, color: '#fff', range: 200 },
    'shield_bash': { id: 'shield_bash', name: 'Shield Bash', icon: '🛡️', desc: 'Daze and knock back enemies with your shield.', cooldown: 5, damage: 30, color: '#95afc0', range: 120 },
    'parry': { id: 'parry', name: 'Parry', icon: '🤺', desc: 'Adopt a defensive stance to counter upcoming attacks.', cooldown: 10, damage: 0, color: '#f1c40f', range: 100 },
    'fortress': { id: 'fortress', name: 'Fortress', icon: '🏰', desc: 'Become an immovable object, immune to damage.', cooldown: 40, damage: 0, color: '#95afc0', range: 0 },
    // Legacy support
    'dash_strike': { id: 'dash_strike', name: 'Dash Strike', icon: '💨', desc: 'Dash forward, damaging enemies in your path.', cooldown: 4, damage: 45, color: '#f5f6fa', range: 300 },
    'ground_stomp': { id: 'ground_stomp', name: 'Ground Stomp', icon: '🦶', desc: 'Stomp the ground, stunning nearby enemies.', cooldown: 6, damage: 30, color: '#8d6e63', range: 200, effect: 'petrify' },
    'bleed_slash': { id: 'bleed_slash', name: 'Bleed Slash', icon: '🩸', desc: 'A heavy strike that causes enemies to bleed.', cooldown: 5, damage: 60, color: '#c0392b', range: 120, effect: 'poison' },
    'leap_strike': { id: 'leap_strike', name: 'Leaping Strike', icon: '🦘', desc: 'Jump to a location and deal AOE damage on landing.', cooldown: 10, damage: 70, color: '#f39c12', range: 400 },
    'execute': { id: 'execute', name: 'Execute', icon: '❌', desc: 'Deal massive damage to enemies below 30% health.', cooldown: 12, damage: 150, color: '#e84118', range: 120 },
    'war_cry': { id: 'war_cry', name: 'War Cry', icon: '🗣️', desc: 'Buff yourself with +50% damage and fear nearby enemies.', cooldown: 15, damage: 0, color: '#e67e22', range: 250, effect: 'fear' },
    'hamstring': { id: 'hamstring', name: 'Hamstring', icon: '⛓️', desc: 'Slash their legs, slowing them by 60%.', cooldown: 5, damage: 40, color: '#2f3640', range: 120, effect: 'slow' },
    'cleave': { id: 'cleave', name: 'Cleave', icon: '🪓', desc: 'A wide frontal arc that hits multiple enemies.', cooldown: 4, damage: 45, color: '#d1d8e0', range: 160 }
};

export const MELEE_SKILL_TREE: Record<string, SkillNode> = {
    'basic_attack': { id: 'basic_attack', name: 'Basic Attack', desc: 'Core combat training. Center root.', icon: '⚔️', type: 'melee', cost: 0, requires: [], gridPos: { x: 2.5, y: 1 } },
    
    // Speed/Bleed Path
    'quick_strike': { id: 'quick_strike', name: 'Quick Strike', desc: 'Faster attack speed.', icon: '⚡', type: 'melee', cost: 1, requires: ['basic_attack'], gridPos: { x: 1, y: 2 } },
    'rend': { id: 'rend', name: 'Rend', desc: 'Apply bleed on hit.', icon: '🩸', type: 'melee', cost: 2, requires: ['quick_strike'], gridPos: { x: 1, y: 3 } },
    'bloodbath': { id: 'bloodbath', name: 'Bloodbath', desc: 'Bleeds heal you.', icon: '🍷', type: 'melee', cost: 3, requires: ['rend'], gridPos: { x: 1, y: 4 } },
    
    // Slam/AoE Path
    'heavy_slam': { id: 'heavy_slam', name: 'Heavy Slam', desc: 'High damage smash.', icon: '🔨', type: 'melee', cost: 1, requires: ['basic_attack'], gridPos: { x: 2, y: 2 } },
    'earthshaker': { id: 'earthshaker', name: 'Earthshaker', desc: 'Stun enemies.', icon: '🌋', type: 'melee', cost: 2, requires: ['heavy_slam'], gridPos: { x: 2, y: 3 } },
    'shockwave': { id: 'shockwave', name: 'Shockwave', desc: 'Full screen knockback.', icon: '🌊', type: 'melee', cost: 3, requires: ['earthshaker'], gridPos: { x: 2, y: 4 } },
    
    // Spin/Cleave Path
    'sweep': { id: 'sweep', name: 'Sweeping Strike', desc: 'Hit multiple foes.', icon: '🧹', type: 'melee', cost: 1, requires: ['basic_attack'], gridPos: { x: 3, y: 2 } },
    'whirlwind': { id: 'whirlwind', name: 'Whirlwind', desc: 'Spinning attack.', icon: '🌪️', type: 'melee', cost: 2, requires: ['sweep'], gridPos: { x: 3, y: 3 } },
    'bladestorm': { id: 'bladestorm', name: 'Bladestorm', desc: 'Continuous spin.', icon: '🌀', type: 'melee', cost: 3, requires: ['whirlwind'], gridPos: { x: 3, y: 4 } },
    
    // Shield/Counter Path
    'shield_bash': { id: 'shield_bash', name: 'Shield Bash', desc: 'Defensive smash.', icon: '🛡️', type: 'melee', cost: 1, requires: ['basic_attack'], gridPos: { x: 4, y: 2 } },
    'parry': { id: 'parry', name: 'Parry', desc: 'Counter-attack.', icon: '🤺', type: 'melee', cost: 2, requires: ['shield_bash'], gridPos: { x: 4, y: 3 } },
    'fortress': { id: 'fortress', name: 'Fortress', desc: 'Immune to damage briefly.', icon: '🏰', type: 'melee', cost: 3, requires: ['parry'], gridPos: { x: 4, y: 4 } }
};

export const SPELL_SKILL_TREE: Record<string, SkillNode> = {
    // Fire School
    'ignite': { id: 'ignite', name: 'Ignite', desc: 'Burns targets. Exclusively in Skill Tree.', icon: '🔥', type: 'spell', cost: 1, requires: [], gridPos: { x: 1, y: 1 } },
    'fireball': { id: 'fireball', name: 'Fireball', desc: 'Explosive blast.', icon: '☄️', type: 'spell', cost: 2, requires: ['ignite'], gridPos: { x: 1, y: 2 } },
    'inferno': { id: 'inferno', name: 'Inferno', desc: 'World of fire.', icon: '🌋', type: 'spell', cost: 3, requires: ['fireball'], gridPos: { x: 1, y: 3 } },
    
    // Ice School
    'frostbolt': { id: 'frostbolt', name: 'Frostbolt', desc: 'Slows targets. Exclusively in Skill Tree.', icon: '❄️', type: 'spell', cost: 1, requires: [], gridPos: { x: 2, y: 1 } },
    'ice_nova': { id: 'ice_nova', name: 'Ice Nova', desc: 'AoE freeze.', icon: '🧊', type: 'spell', cost: 2, requires: ['frostbolt'], gridPos: { x: 2, y: 2 } },
    'blizzard': { id: 'blizzard', name: 'Blizzard', desc: 'Continuous ice storm.', icon: '🌨️', type: 'spell', cost: 3, requires: ['ice_nova'], gridPos: { x: 2, y: 3 } },
    
    // Arcane School
    'arcane_missiles': { id: 'arcane_missiles', name: 'Arcane Missiles', desc: 'Seeking bolts. Exclusively in Skill Tree.', icon: '✨', type: 'spell', cost: 1, requires: [], gridPos: { x: 3, y: 1 } },
    'blink': { id: 'blink', name: 'Blink', desc: 'Short teleport.', icon: '🌀', type: 'spell', cost: 2, requires: ['arcane_missiles'], gridPos: { x: 3, y: 2 } },
    'arcane_power': { id: 'arcane_power', name: 'Arcane Power', desc: 'Double damage.', icon: '🔮', type: 'spell', cost: 3, requires: ['blink'], gridPos: { x: 3, y: 3 } },
    
    // Dark School
    'shadow_bolt': { id: 'shadow_bolt', name: 'Shadow Bolt', desc: 'Dark energy. Exclusively in Skill Tree.', icon: '🖤', type: 'spell', cost: 1, requires: [], gridPos: { x: 4, y: 1 } },
    'vampiric_touch': { id: 'vampiric_touch', name: 'Vampiric Touch', desc: 'Life steal.', icon: '🧛', type: 'spell', cost: 2, requires: ['shadow_bolt'], gridPos: { x: 4, y: 2 } },
    'death_coil': { id: 'death_coil', name: 'Death Coil', desc: 'Execute damaged foes.', icon: '💀', type: 'spell', cost: 3, requires: ['vampiric_touch'], gridPos: { x: 4, y: 3 } }
};
