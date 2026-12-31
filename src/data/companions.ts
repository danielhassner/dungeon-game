import type { Item } from './types';

export interface CompanionTemplate {
    role: string; hp: number; damage: number; color: string; icon: string; story: string;
    dialogueOptions: { label: string; response: string }[];
}

export const COMPANION_NAMES: string[] = [
    'Garrick Stormshield',
    'Elora Moonshadow',
    'Thane Emberfall',
    'Lyssa Vale',
    'Maera Frostgarde',
    'Derran Windrider',
    'Sabra Nightbloom',
    'Roland Ashwood',
    'Mira Spellwynn',
    'Tobin Ironhand'
];

export const COMPANION_TEMPLATES: CompanionTemplate[] = [
    {
        role: 'Wounded Vanguard',
        hp: 190,
        damage: 24,
        color: '#bdc3c7',
        icon: '🛡️',
        story: '“The eastern ramparts collapsed while we were retreating. I was the last to fall back, and I can still fight if you’ll have me.”',
        dialogueOptions: [
            { label: 'How did this happen?', response: '“Shadows swarmed us when the bridge broke. I barely escaped with my shield, but the rest are gone.”' },
            { label: 'Can you still hold the line?', response: '“Yes. My armor is cracked, but I can still stand fast and keep foes away from you.”' }
        ]
    },
    {
        role: 'Runic Initiate',
        hp: 130,
        damage: 32,
        color: '#3498db',
        icon: '🪄',
        story: '“I was tracing a failed spell circle when something ancient reached through the stones. I fled into these halls to hide.”',
        dialogueOptions: [
            { label: 'What did you summon?', response: '“Not a creature, but a memory. The circle cracked and something cold followed me; I barely escaped its gaze.”' },
            { label: 'Can you cast for us?', response: '“I can still call flames and wards. I need a bodyguard while I focus.”' }
        ]
    },
    {
        role: 'Shadow Strider',
        hp: 150,
        damage: 28,
        color: '#2c3e50',
        icon: '🗡️',
        story: '“I cut through patrols beneath the catacombs, but the maze turned against me. I can move unseen if you let me.”',
        dialogueOptions: [
            { label: 'What do you know of these halls?', response: '“The walls shift, but the old servants still listen. I can find traps and hidden doors.”' },
            { label: 'Will you fight with us?', response: '“I prefer the shadows, but I will strike from them to protect you.”' }
        ]
    },
    {
        role: 'Forest Warden',
        hp: 170,
        damage: 20,
        color: '#27ae60',
        icon: '🏹',
        story: '“The forest guard sent me in to recover a lost relic, but the undergrowth of stone grew too dense. I can still shoot true.”',
        dialogueOptions: [
            { label: 'What did you lose?', response: '“A wardstone that binds the grove. I need help finding it and escaping this place.”' },
            { label: 'How good is your aim?', response: '“Sharp. One arrow can stop a charging brute before it reaches you.”' }
        ]
    },
    {
        role: 'Boneguard Squire',
        hp: 180,
        damage: 22,
        color: '#95a5a6',
        icon: '⚔️',
        story: '“My squad was torn apart by the dead. I limped away to this dead corridor, but I am not finished yet.”',
        dialogueOptions: [
            { label: 'Do you have a mission?', response: '“I swore to avenge them. If you are willing to fight, I will stand with you.”' },
            { label: 'What are your strengths?', response: '“I can take hits and keep pressure on the enemy while you strike from behind.”' }
        ]
    }
];

export const STARTER_GEAR: Record<string, { equipment: Record<string, Item | null>, inventory: Item[] }> = {
    'Wounded Vanguard': {
        equipment: {
            helmet: { id: 'vanguard_helm', name: 'Vanguard Helm', type: 'helmet', value: 4, price: 40, icon: '⛑️', image: '', desc: 'A battered helm that still guards the head.', rarity: 'iron' },
            chestplate: { id: 'vanguard_plate', name: 'Vanguard Plate', type: 'chestplate', value: 6, price: 60, icon: '🛡️', image: '', desc: 'A cracked breastplate with battle scars.', rarity: 'iron' },
            leggings: null,
            boots: { id: 'vanguard_boots', name: 'Vanguard Boots', type: 'boots', value: 3, price: 30, icon: '🥾', image: '', desc: 'Heavy boots that keep the wearer planted.', rarity: 'iron' },
            weapon: { id: 'rusted_sword', name: 'Rusted Sword', type: 'weapon', value: 18, price: 70, icon: '🗡️', image: '', desc: 'A dull blade that still cuts deep.', rarity: 'iron' }
        },
        inventory: [{ id: 'health_potion', name: 'Health Potion', type: 'potion', value: 40, price: 30, icon: '🧪', image: '', desc: 'Restores health when used.', rarity: 'steel' }]
    },
    'Runic Initiate': {
        equipment: {
            helmet: { id: 'initiate_cowl', name: 'Initiate Cowl', type: 'helmet', value: 2, price: 35, icon: '🧙', image: '', desc: 'A mystic cowl fit for a spellcaster.', rarity: 'iron' },
            chestplate: { id: 'runic_robe', name: 'Runic Robe', type: 'chestplate', value: 5, price: 65, icon: '🧥', image: '', desc: 'A robe inscribed with fading runes.', rarity: 'steel' },
            leggings: null,
            boots: { id: 'arcane_boots', name: 'Arcane Boots', type: 'boots', value: 2, price: 30, icon: '👢', image: '', desc: 'Boots that hum with latent power.', rarity: 'iron' },
            weapon: { id: 'runic_staff', name: 'Runic Staff', type: 'weapon', value: 22, price: 90, icon: '🪄', image: '', desc: 'A staff carved with glowing glyphs.', rarity: 'steel' }
        },
        inventory: [{ id: 'mana_potion', name: 'Mana Potion', type: 'potion', value: 30, price: 40, icon: '🔵', image: '', desc: 'Reduces spell cooldowns when used.', rarity: 'steel' }]
    },
    'Shadow Strider': {
        equipment: {
            helmet: { id: 'shadow_mask', name: 'Shadow Mask', type: 'helmet', value: 3, price: 45, icon: '🥷', image: '', desc: 'A mask that hides the wearer in the dark.', rarity: 'iron' },
            chestplate: { id: 'night_leather', name: 'Night Leather', type: 'chestplate', value: 4, price: 55, icon: '🧥', image: '', desc: 'Light armor made for silent movement.', rarity: 'steel' },
            leggings: { id: 'shadow_leggings', name: 'Shadow Leggings', type: 'leggings', value: 3, price: 40, icon: '🩳', image: '', desc: 'Leggings that blend with the shadows.', rarity: 'iron' },
            boots: { id: 'silent_boots', name: 'Silent Boots', type: 'boots', value: 3, price: 35, icon: '🥾', image: '', desc: 'Soft-soled boots for stealthy travel.', rarity: 'iron' },
            weapon: { id: 'shadow_dagger', name: 'Shadow Dagger', type: 'weapon', value: 20, price: 75, icon: '🗡️', image: '', desc: 'A wicked dagger that strikes from darkness.', rarity: 'iron' }
        },
        inventory: [{ id: 'health_potion', name: 'Health Potion', type: 'potion', value: 30, price: 30, icon: '🧪', image: '', desc: 'Restores health when used.', rarity: 'steel' }]
    },
    'Forest Warden': {
        equipment: {
            helmet: { id: 'warden_hood', name: 'Warden Hood', type: 'helmet', value: 3, price: 45, icon: '🥾', image: '', desc: 'A moss-lined hood from the woods.', rarity: 'iron' },
            chestplate: { id: 'warden_hide', name: 'Warden Hide', type: 'chestplate', value: 5, price: 60, icon: '🛡️', image: '', desc: 'Hide armor reinforced with bark.', rarity: 'steel' },
            leggings: { id: 'forest_leggings', name: 'Forest Leggings', type: 'leggings', value: 3, price: 40, icon: '🩳', image: '', desc: 'Flexible leggings for quick movement.', rarity: 'iron' },
            boots: { id: 'warden_boots', name: 'Warden Boots', type: 'boots', value: 3, price: 35, icon: '🥾', image: '', desc: 'Boots made for gliding through foliage.', rarity: 'iron' },
            weapon: { id: 'longbow', name: 'Longbow', type: 'weapon', value: 21, price: 85, icon: '🏹', image: '', desc: 'A bow that fires true across the darkness.', rarity: 'steel' }
        },
        inventory: [{ id: 'health_potion', name: 'Health Potion', type: 'potion', value: 35, price: 35, icon: '🧪', image: '', desc: 'Restores health when used.', rarity: 'steel' }]
    },
    'Boneguard Squire': {
        equipment: {
            helmet: { id: 'squire_helm', name: 'Squire Helm', type: 'helmet', value: 3, price: 45, icon: '🪖', image: '', desc: 'A sturdy helm fit for a veteran squire.', rarity: 'iron' },
            chestplate: { id: 'boneguard_plate', name: 'Boneguard Plate', type: 'chestplate', value: 6, price: 70, icon: '🛡️', image: '', desc: 'A heavy plate forged for battlefield service.', rarity: 'steel' },
            leggings: { id: 'squire_leggings', name: 'Squire Leggings', type: 'leggings', value: 3, price: 40, icon: '🩳', image: '', desc: 'Reinforced leggings for steady footing.', rarity: 'iron' },
            boots: { id: 'squire_boots', name: 'Squire Boots', type: 'boots', value: 3, price: 35, icon: '🥾', image: '', desc: 'Boots built to withstand long patrols.', rarity: 'iron' },
            weapon: { id: 'bone_spear', name: 'Bone Spear', type: 'weapon', value: 20, price: 80, icon: '⚔️', image: '', desc: 'A spear pulled from a fallen guard.', rarity: 'iron' }
        },
        inventory: [{ id: 'health_potion', name: 'Health Potion', type: 'potion', value: 40, price: 30, icon: '🧪', image: '', desc: 'Restores health when used.', rarity: 'steel' }]
    }
};

/** How each companion role fights when the AI is in control. */
export const ROLE_COMBAT: Record<string, { style: 'melee' | 'archer' | 'caster'; reach: number; rate: number; speed: number; taunt?: boolean; spell?: string }> = {
    'Wounded Vanguard': { style: 'melee', reach: 85, rate: 0.9, speed: 260, taunt: true },
    'Runic Initiate': { style: 'caster', reach: 380, rate: 1.4, speed: 250, spell: 'fireball' },
    'Shadow Strider': { style: 'melee', reach: 75, rate: 0.5, speed: 340 },
    'Forest Warden': { style: 'archer', reach: 460, rate: 0.95, speed: 280 },
    'Boneguard Squire': { style: 'melee', reach: 150, rate: 0.8, speed: 270 },
};
