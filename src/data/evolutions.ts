import { MELEE_ABILITY_DB } from './skills';
import { SPELL_DB } from './spells';
import type { Spell } from './types';

/** What an ability can grow into once you have used it enough. Everything here is plain numbers the casting code understands. */
export interface Evolution {
    id: string; name: string; icon: string; desc: string; color?: string;
    /** Multipliers on damage and recharge time. */
    dmg?: number; cd?: number;
    /** Behaves like another spell, keeping its own damage. */
    as?: string;
    /** Extra bolts fired beside the first, or the whole thing repeated after a moment at reduced strength. */
    twin?: number; echo?: number;
    /** Casts another spell along with it, at a share of its damage. */
    also?: string; alsoK?: number;
    /** A second effect on everything it hits. */
    effect?: Spell['effect'];
    pierce?: boolean; size?: number; range?: number;
    /** On use: share of health healed, seconds of haste or shield, or a ward against the next hit. */
    heal?: number; haste?: number; shield?: number; ward?: boolean; power?: number;
    /** Hand-made behaviour. */
    special?: 'phoenix' | 'stars' | 'clone' | 'raise' | 'storm' | 'pull' | 'nova';
}
type Pair = [Evolution, Evolution];
const E = (id: string, icon: string, name: string, desc: string, o: Partial<Evolution>): Evolution => ({ id, icon, name, desc, ...o });

const MADE: Record<string, Pair> = {
    fireball: [
        E('meteor', '☄️', 'Meteor Heart', 'It no longer flies. It falls. A meteor lands where you point and leaves a burning crater.', { as: 'meteor_fall', dmg: 2.3, cd: 1.35, color: '#ff6a2a' }),
        E('phoenix', '🐦‍🔥', 'Phoenix Flight', 'The fire opens its wings: a phoenix sweeps through everything in its way and nothing stops it.', { special: 'phoenix', dmg: 1.35, color: '#ff9a3a' })],
    ignite: [
        E('wildfire', '🌿', 'Wildfire', 'Three sparks instead of one.', { twin: 2 }),
        E('blueflame', '💙', 'Blue Flame', 'Burns blue, passes through foes, and hits much harder.', { pierce: true, dmg: 1.8, color: '#5aa8ff' })],
    inferno: [
        E('sun', '🌞', 'Small Sun', 'The blaze drags everything towards its heart.', { also: 'gravity_well', alsoK: 0.3, dmg: 1.2 }),
        E('ashcloud', '🌋', 'Living Ash', 'Burns twice, once now and once from what is left.', { echo: 1, cd: 0.85 })],
    frostbolt: [
        E('icicle', '🧊', 'Glacier Spear', 'A spear of old ice that passes through everyone and shatters the frozen.', { pierce: true, dmg: 1.6, effect: 'shatter' }),
        E('snowqueen', '👑', 'Queen’s Courtesy', 'Five bolts in a fan.', { twin: 4, dmg: 0.8 })],
    ice_nova: [
        E('winterheart', '💠', 'Heart of Winter', 'A second nova follows the first.', { echo: 1 }),
        E('icearmor', '🛡️', 'Ice Mantle', 'The cold that leaves you comes back as armor and a ward.', { shield: 60, ward: true })],
    blizzard: [
        E('whiteout', '🌨️', 'Whiteout', 'Half again as strong, and those inside cannot see you.', { dmg: 1.5, effect: 'blind' }),
        E('starsnow', '🌟', 'Snow of Stars', 'Stars fall between the flakes.', { special: 'stars', dmg: 1.1 })],
    arcane_missiles: [
        E('constellation', '✨', 'Constellation', 'Three missiles, each with its own idea of where to go.', { twin: 2, dmg: 0.85 }),
        E('comet', '💫', 'Comet Lance', 'Missiles pass through foes and hit twice as hard.', { pierce: true, dmg: 2 })],
    magic_missile: [
        E('swarm', '🐝', 'Missile Swarm', 'Three seekers at once.', { twin: 2, dmg: 0.9 }),
        E('seeker', '🎯', 'Old Faithful', 'One missile. Two and a half times the damage.', { dmg: 2.5 })],
    blink: [
        E('mirrorstep', '🪞', 'Mirror Step', 'Something that looks like you stays behind and keeps fighting.', { special: 'clone', cd: 0.9 }),
        E('thunderstep', '⚡', 'Thunder Step', 'You arrive as lightning.', { special: 'storm', cd: 0.85 })],
    arcane_power: [
        E('ascension', '🌠', 'Ascension', 'Lasts six seconds longer and quickens your step.', { power: 6, haste: 8 }),
        E('overflow', '🌊', 'Overflow', 'Power spills out of you as falling stars.', { special: 'stars', cd: 0.75 })],
    shadow_bolt: [
        E('eclipse', '🌑', 'Eclipse', 'A slow black sun that passes through everyone and curses them.', { pierce: true, size: 40, dmg: 1.5, effect: 'curse' }),
        E('ravens', '🐦‍⬛', 'Unkindness', 'Four ravens instead of one bolt.', { twin: 3, dmg: 0.75 })],
    vampiric_touch: [
        E('bloodmoon', '🌕', 'Blood Moon', 'Every cast also mends 8% of your health.', { heal: 0.08, dmg: 1.4 }),
        E('batswarm', '🦇', 'Swarm of Thirst', 'Splits into five hungry shapes.', { twin: 4, dmg: 0.7 })],
    death_coil: [
        E('gravecall', '💀', 'Grave Call', 'Whatever is buried nearby gets up to help.', { special: 'raise', dmg: 1.2 }),
        E('lastbreath', '🌬️', 'Last Breath', 'Recharges in half the time.', { cd: 0.5, dmg: 1.1 })],
    chain_lightning: [
        E('stormking', '👑', 'Storm King', 'A cloud follows you and strikes for a while.', { special: 'storm', dmg: 1.2 }),
        E('forked', '⚡', 'Forked Tongue', 'Three chains at once.', { twin: 2, dmg: 0.8 })],
    meteor_fall: [
        E('twinfall', '☄️', 'Twin Stars', 'A second meteor, right behind the first.', { echo: 1 }),
        E('worldend', '🌍', 'End of a Small World', 'Nearly double damage, and it drags everyone to the middle first.', { special: 'pull', dmg: 1.8, cd: 1.15 })],
    frost_nova: [
        E('snowflake', '❄️', 'Perfect Snowflake', 'Fires twice, turned a little the second time.', { echo: 1 }),
        E('coldsnap', '🥶', 'Cold Snap', 'Roots everyone to the floor.', { effect: 'root', dmg: 1.3 })],
    heal: [
        E('spring', '⛲', 'Hidden Spring', 'Also wards you against the next hit.', { ward: true, cd: 0.8 }),
        E('sunrise', '🌅', 'Sunrise', 'Heals a further quarter of your health and hastens you.', { heal: 0.25, haste: 5 })],
    holy_wrath: [
        E('cathedral', '⛪', 'Cathedral of Light', 'Twice the damage.', { dmg: 2 }),
        E('mercy', '🕊️', 'Mercy', 'Mends a fifth of your health with every cast.', { heal: 0.2, cd: 0.8 })],
    // ── Blades ──
    quick_strike: [
        E('hundred', '💨', 'Hundred Hands', 'The flurry comes twice.', { echo: 1 }),
        E('serpentfang', '🐍', 'Serpent Fang', 'Every cut is poisoned.', { effect: 'poison', dmg: 1.3 })],
    rend: [
        E('redribbon', '🎀', 'Red Ribbon', 'Hits half again as hard and mends you a little.', { dmg: 1.5, heal: 0.05 }),
        E('tear', '🌌', 'Tear the Curtain', 'You cut the air itself. It pulls.', { special: 'pull', dmg: 1.2 })],
    bloodbath: [
        E('feast', '🍇', 'The Feast', 'Reaches twice as far.', { range: 1.8 }),
        E('oath', '🩸', 'Blood Oath', 'Heals a further 15% of your health and raises a ward.', { heal: 0.15, ward: true })],
    heavy_slam: [
        E('titanfall', '🏔️', 'Titanfall', 'Everything lands harder and further away.', { dmg: 1.6, range: 1.3 }),
        E('faultline', '🌋', 'Fault Line', 'Splits the ground in a line in front of you.', { also: 'earthquake', alsoK: 0.6 })],
    earthshaker: [
        E('aftershock', '🫨', 'Aftershock', 'The ground remembers. It shakes again.', { echo: 1 }),
        E('stonegarden', '🗿', 'Stone Garden', 'Stone rises around you too.', { shield: 80, dmg: 1.3 })],
    shockwave: [
        E('tsunami', '🌊', 'Tsunami', 'Double damage. Everyone leaves.', { dmg: 2.2 }),
        E('undertow', '🌀', 'Undertow', 'Pulls everyone in before it throws them out.', { special: 'pull', dmg: 1.3 })],
    sweep: [
        E('crescent', '🌙', 'Crescent Moon', 'The arc leaves the blade and keeps going.', { special: 'nova', dmg: 1.2 }),
        E('reaping', '🌾', 'Reaping', 'Heals you and hits harder.', { heal: 0.05, dmg: 1.45 })],
    war_cry: [
        E('hymn', '🎺', 'Battle Hymn', 'Also mends a fifth of your health and quickens you.', { heal: 0.2, haste: 6 }),
        E('unbreakable', '🗿', 'Unbreakable Roar', 'Also wraps you in armor and wards you against the next hit.', { shield: 60, ward: true })],
    whirlwind: [
        E('hurricane', '🌪️', 'Hurricane', 'Spins twice and reaches further.', { echo: 1, range: 1.25 }),
        E('leafdance', '🍃', 'Leaf Dance', 'Leaves you quick on your feet, and sooner ready.', { haste: 4, cd: 0.7 })],
    bladestorm: [
        E('steelrain', '⭐', 'Rain of Steel', 'Stars fall while you spin.', { special: 'stars' }),
        E('unbroken', '♾️', 'Unbroken', 'Recharges in half the time and wards you.', { cd: 0.5, ward: true })],
    shield_bash: [
        E('ramparts', '🏰', 'Moving Rampart', 'Leaves you wrapped in armor.', { shield: 60, dmg: 1.4 }),
        E('bellringer', '🔔', 'Bell Ringer', 'The bang rolls outwards and stuns a crowd.', { also: 'thunder_clap', alsoK: 0.7 })],
    parry: [
        E('stillwater', '💧', 'Still Water', 'Heals 10% of your health and comes back sooner.', { heal: 0.1, cd: 0.6 }),
        E('mirrorguard', '🪞', 'Mirror Guard', 'A twin steps out to answer for you.', { special: 'clone' })],
    fortress: [
        E('castle', '🏯', 'Castle in the Sky', 'Heals a third of your health behind the walls.', { heal: 0.33 }),
        E('siege', '💥', 'Siege Engine', 'The walls explode outwards.', { special: 'nova', cd: 0.75 })],
};

/** For everything without a hand-made pair: two honest upgrades, named after the element. */
const ELEMENT: Record<string, [string, string, string]> = {
    burn: ['Hellfire', 'Everburning', '🔥'], slow: ['Winterborn', 'Endless Frost', '❄️'], chain: ['Stormborn', 'Forked', '⚡'], fear: ['Nightmare', 'Whispered', '🌑'], curse: ['Hexbound', 'Lingering', '🕸️'], lifesteal: ['Thirsting', 'Crimson', '🩸'],
    poison: ['Widow’s', 'Creeping', '🐍'], purify: ['Radiant', 'Sainted', '🌟'], blind: ['Blazing', 'Dazzling', '🌞'], root: ['Deeprooted', 'Gripping', '🌿'], shatter: ['Diamond', 'Splintering', '💎'], knockback: ['Tempest', 'Howling', '🌬️'], petrify: ['Gorgon’s', 'Marble', '🗿'], weaken: ['Withering', 'Fading', '🥀'], enchant: ['Beloved', 'Charming', '💞'],
    regen: ['Everspring', 'Generous', '🌱'], haste: ['Windborn', 'Restless', '🍃'], shield: ['Ironclad', 'Unbroken', '🛡️'],
};
function plain(kind: 'spell' | 'melee', id: string): Pair {
    const s = kind === 'spell' ? SPELL_DB[id] : null, name = (s || MELEE_ABILITY_DB[id]).name, [a, b, icon] = ELEMENT[s?.effect || ''] || ['Greater', 'Echoing', '✨'];
    if (!s) return [E('mighty', '💪', `Mighty ${name}`, 'Hits 60% harder.', { dmg: 1.6 }), E('restless', '⏩', `Restless ${name}`, 'Recharges in half the time.', { cd: 0.5 })];
    if (s.type === 'buff') return [E('deep', icon, `${a} ${name}`, 'Also mends 15% of your health and quickens you.', { heal: 0.15, haste: 4 }), E('swift', '⏩', `${b} ${name}`, 'Ready again much sooner, and wards you against the next hit.', { cd: 0.65, ward: true })];
    if (s.type === 'utility' || !s.damage) return [E('swift', '⏩', `Restless ${name}`, 'Ready again in half the time.', { cd: 0.5 }), E('guarded', '🛡️', `Guarded ${name}`, 'Wards you against the next hit and wraps you in armor.', { ward: true, shield: 40 })];
    if (s.type === 'projectile') return [E('greater', icon, `${a} ${name}`, 'Passes through foes and hits 50% harder.', { pierce: true, dmg: 1.5 }), E('split', '🔱', `${b} ${name}`, 'Splits into three.', { twin: 2, dmg: 0.85 })];
    return [E('greater', icon, `${a} ${name}`, 'Hits 60% harder.', { dmg: 1.6 }), E('echo', '🔁', `${b} ${name}`, 'Happens twice, the second time at half strength.', { echo: 1 })];
}
const cache: Record<string, Pair> = {};
export type AbilityKind = 'spell' | 'melee';
export const evolutionsOf = (kind: AbilityKind, id: string): Pair => cache[`${kind}:${id}`] ||= MADE[id] || plain(kind, id);
export const evolutionOf = (kind: AbilityKind, id: string, pick?: string) => pick ? evolutionsOf(kind, id).find(e => e.id === pick) || null : null;
/** Uses needed before it can change. Slow spells ask for fewer. */
export const masteryNeed = (kind: AbilityKind, id: string) => { const cd = (kind === 'spell' ? SPELL_DB[id] : MELEE_ABILITY_DB[id]).cooldown; return Math.max(12, Math.min(90, Math.round(170 / (cd + 1.4)))); };
/** Every ability a player can actually have on their bar. */
export const EVOLVING = [...Object.keys(SPELL_DB).map(id => ['spell', id] as const), ...Object.keys(MELEE_ABILITY_DB).filter(i => i !== 'basic_attack').map(id => ['melee', id] as const)];
