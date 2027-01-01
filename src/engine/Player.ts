import type { AffixStat, Item } from '../data/types';
import { CLASSES, FAMILIARS, PERKS } from '../data/classes';
import { boonById, LEGENDS, setNeed, setOf, SETS, type Power, type StatBag } from '../data/powers';
import { STORIES } from '../data/stories';
import { HAZARD } from '../data/world';
import { EQUIP_TYPES, ITEM_POOL, weaponClass, type EquipSlot } from '../data/items';
import { MELEE_SKILL_TREE, SPELL_SKILL_TREE } from '../data/skills';
import { SPELL_DB } from '../data/spells';
import { ROLE_COMBAT } from '../data/companions';
import type { Game } from './Game';
import { dismount, farShore, hasPerk, soar, takeOff } from './glide';
import { STEEDS } from '../data/steeds';
import { audio } from './Audio';
import { rules } from './rules';
import { angleDiff, clamp, isoX } from './iso';
import { castEvolved, strikeEvolved } from './evolve';
import { useCrafted } from './craft';
import { strikeWalls } from './puzzles';
import { FINALES } from '../data/finales';
import { castUltimate, onDash, onShot, onSwing, tickPowers } from './powers';

/** Total experience needed to reach a level. Each level asks for a little more than the last. */
export const xpAt = (level: number) => 600 * (level - 1) + 150 * level * (level - 1);
export type Stats = Record<AffixStat, number>;
const NO_STATS = (): Stats => ({ crit: 0, lifesteal: 0, hp: 0, speed: 0, spell: 0, thorns: 0, regen: 0, gold: 0, damage: 0, armor: 0, cdr: 0 });

/** What somebody wants to do this frame, wherever it came from: keyboard, touch, or a gamepad. */
export interface Controls { dir: { x: number; y: number } | null; aim: { x: number; y: number }; dash: boolean; attack: boolean; spells: boolean[]; melee: boolean[]; ultimate: boolean; }

const SAVED = ['x', 'y', 'hp', 'baseMaxHp', 'xp', 'level', 'color', 'name', 'role', 'icon', 'story', 'baseDamage', 'equipment', 'inventory', 'hotbar', 'meleeSlots', 'downed', 'isHero', 'classId', 'boons', 'perks', 'familiar', 'bond', 'chapter', 'storyN', 'ult', 'usedWind', 'relics', 'mastery', 'evolved', 'ascended'] as const;

/** A playable character: the hero, or a rescued companion you can swap to. */
export class Player {
    x: number; y: number; hp = 100; baseMaxHp = 100; xp = 0; level = 1; color: string;
    readonly type = 'player';
    name = 'The Traveler'; role = ''; icon = ''; story = ''; isHero = false;
    /** Damage a companion deals on top of their weapon. */
    baseDamage = 0;
    downed = false; dead = false;
    equipment: Record<EquipSlot, Item | null> = { helmet: null, chestplate: null, leggings: null, boots: null, weapon: null };
    inventory: (Item | null)[] = Array(20).fill(null);
    hotbar: (string | null)[] = Array(8).fill(null);
    learnedSpells = new Set<string>(); unlockedSkills = new Set<string>(['basic_attack']);
    meleeSlots: Record<string, string | null> = { melee1: null, melee2: null, melee3: null, melee4: null };
    cooldowns: Record<string, number> = {}; meleeCooldowns: Record<string, number> = {};
    stats: Stats = NO_STATS();
    /** Where this character's special rules come from. */
    classId = 'wanderer'; boons: Record<string, number> = {}; perks: Record<string, number> = {}; familiar: string | null = null; relics: StatBag[] = [];
    powers = new Set<Power>(); setCount: Record<string, number> = {}; fullSets: string[] = [];
    /** Friendship with a companion, 0 to 3, and progress in the current chapter of their story. */
    bond = 0; chapter = 0;
    /** Progress in the current chapter. */
    storyN = 0; say = ''; sayTimer = 0; safe: { x: number; y: number } | null = null;
    order: 'follow' | 'hold' = 'follow'; holdAt = { x: 0, y: 0 };
    /** Ultimate charge, 0 to 100. */
    ult = 0; usedWind = false; ward = false; avatarTimer = 0; wingsTimer = 0;
    /** Counters and cooldowns used by powers. Not saved. */
    proc: Record<string, number> = {};
    /** Current velocity, which only matters on ice. */
    vx = 0; vy = 0;
    /** How often each ability was used, and what it grew into. */
    mastery: Record<string, number> = {}; evolved: Record<string, string> = {};
    /** Their last fight is won: they are more than they were. */
    ascended = false;

    // Timers, all in seconds.
    manaShieldTimer = 0; portalCooldown = 0; hasteTimer = 0; etherealTimer = 0; fortressTimer = 0; parryTimer = 0; warCryTimer = 0; powerTimer = 0; stormTimer = 0;
    rootTimer = 0; slowTimer = 0; burnTimer = 0; burnDamage = 0; poisonTimer = 0; poisonDamage = 0; weakenTimer = 0; blindTimer = 0; fearTimer = 0;
    regenTimer = 0; regenRate = 0; dashTimer = 0; dashCd = 0; dashAngle = 0; stormTick = 0; bladeTimer = 0; bladeTick = 0; invuln = 0;
    armorBuffs: { amount: number; time: number }[] = [];

    // Animation and attack state.
    swingTime = 0; swingMax = 0.3; swingAngle = 0; swingDir = 1; combo = 0; comboTimer = 0; aim = 0; face = 1; walk = 0; moving = false; flash = 0; dotTick = 0; hazardCd = 0;
    aiCd = 0; aiSpellCd = 2;

    constructor(x: number, y: number, color = '#f39c12') { this.x = x; this.y = y; this.color = color; }

    static hero(x: number, y: number, color: string, name: string, classId = 'wanderer', perks: Record<string, number> = {}, familiar: string | null = null) {
        const p = new Player(x, y, color), c = CLASSES[classId] || CLASSES.wanderer;
        p.classId = c.id; p.perks = { ...perks }; p.familiar = familiar; p.baseMaxHp = c.hp;
        p.isHero = true; p.name = name;
        p.equipment.weapon = { ...ITEM_POOL['start_dagger'] };
        for (const [slot, it] of Object.entries(c.gear)) p.equipment[slot as EquipSlot] = { ...it! };
        c.spells.forEach((s, i) => { p.learnedSpells.add(s); p.hotbar[i] = s; if (SPELL_SKILL_TREE[s]) p.unlockedSkills.add(s); });
        if (c.skill) { p.unlockedSkills.add(c.skill); p.meleeSlots.melee1 = c.skill; }
        for (let i = 0; i <= (perks.herbs || 0); i++) p.inventory[i] = { ...ITEM_POOL['health_potion'] };
        p.recalc(); p.hp = p.maxHp;
        return p;
    }
    static companion(npc: any, level: number) {
        const p = new Player(npc.x, npc.y, npc.color);
        Object.assign(p, { name: npc.name, role: npc.role, icon: npc.icon, story: npc.story, baseDamage: npc.damage, baseMaxHp: npc.maxHp + (level - 1) * 15, level });
        p.xp = xpAt(level);
        p.equipment = { ...p.equipment, ...npc.equipment };
        (npc.inventory || []).forEach((it: Item, i: number) => p.inventory[i] = it);
        const spell = ROLE_COMBAT[p.role]?.spell;
        for (const s of ['magic_missile', ...(spell ? [spell, 'frostbolt'] : [])]) { p.learnedSpells.add(s); p.hotbar[p.hotbar.indexOf(null)] = s; }
        p.recalc(); p.hp = p.maxHp;
        return p;
    }

    // ── Stats ──────────────────────────────────────────────────────────────
    get maxHp() { return this.baseMaxHp + this.stats.hp; }
    get ac() { return 10 + EQUIP_TYPES.reduce((n, t) => n + (t !== 'weapon' ? this.equipment[t]?.value || 0 : 0), 0) + this.armorBuffs.reduce((n, b) => n + b.amount, 0) + this.stats.armor + (this.avatarTimer > 0 ? 60 : 0); }
    /** Share of incoming damage that armor absorbs, up to 75%. */
    get mitigation() { const a = Math.max(0, this.ac - 10); return Math.min(0.75, a / (a + 80)); }
    get weaponDamage() {
        const c = weaponClass(this.equipment.weapon);
        return ((this.equipment.weapon?.value || 6) + this.level * 3 + this.baseDamage * 0.35) * c.mult;
    }
    get critChance() { return 0.05 + this.stats.crit / 100; }
    get xpProgress() { return clamp((this.xp - xpAt(this.level)) / (xpAt(this.level + 1) - xpAt(this.level)), 0, 1); }
    displayColor(t = performance.now()) { return this.color === 'rainbow' ? `hsl(${(t / 15) % 360}, 95%, 62%)` : this.color; }

    /** Lunch, and whoever trots along behind you. Worked out again each time, so never saved. */
    extras: StatBag[] = [];
    recalc() {
        this.stats = NO_STATS();
        this.powers = new Set(); this.setCount = {}; this.fullSets = [];
        const add = (b?: StatBag, k = 1) => { for (const s in b) this.stats[s as AffixStat] += b[s as AffixStat]! * k; }, give = (w?: Power) => { if (w) this.powers.add(w); };
        for (const t of EQUIP_TYPES) {
            const it = this.equipment[t]; if (!it) continue;
            for (const a of it.affixes || []) this.stats[a.stat] += a.value;
            if (it.legend) give(LEGENDS[it.legend]?.power);
            const s = setOf(it.name); if (s) this.setCount[s] = (this.setCount[s] || 0) + 1;
        }
        for (const s in this.setCount) { if (this.setCount[s] >= 2) add(SETS[s].two); if (this.setCount[s] >= setNeed(s)) { give(SETS[s].full); this.fullSets.push(s); } }
        const story = STORIES[this.role];
        if (story) { add(story.reward, this.bond); if (this.bond >= 3) give(story.power); if (this.ascended) add(FINALES[this.role]?.gift); }
        else { const c = CLASSES[this.classId] || CLASSES.wanderer; add(c.stats); give(c.power); }
        for (const id in this.boons) { const b = boonById[id]; if (!b) continue; add(b.stats, this.boons[id]); give(b.power); }
        for (const id in this.perks) { const k = PERKS[id]; if (!k || !this.perks[id]) continue; add(k.stats, this.perks[id]); give(k.power); }
        if (this.familiar) add(FAMILIARS[this.familiar]?.stats);
        this.relics.forEach(r => add(r)); this.extras.forEach(r => add(r));
        this.hp = Math.min(this.hp, this.maxHp);
    }
    has(p: Power) { return this.powers.has(p); }
    charge(n: number) { this.ult = Math.min(100, this.ult + n * rules.ult); }
    /** Turns a listed cooldown into the real one. */
    cooled(s: number) { return s * (1 - Math.min(0.5, this.stats.cdr / 100)); }
    heal(n: number, game?: Game) {
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + n * rules.heal);
        const got = Math.round(this.hp - before);
        if (game && got > 0) game.fx.text(this.x, this.y, `+${got}`, '#7dff9a', 17);
    }

    // ── Items and skills ───────────────────────────────────────────────────
    addItem(it: Item) { const i = this.inventory.indexOf(null); if (i === -1) return false; this.inventory[i] = it; return true; }

    useItem(idx: number, game: Game) {
        const it = this.inventory[idx]; if (!it) return;
        if (it.id === 'gold_pile') { game.addGold(it.value); this.inventory[idx] = null; }
        else if (it.crafted && it.type === 'potion') { if (useCrafted(game, this, it.id)) this.inventory[idx] = null; else audio.play('deny'); }
        else if (it.type === 'potion') {
            if (it.id === 'health_potion') { if (this.hp >= this.maxHp) { game.log('You are already at full health.'); audio.play('deny'); return; } this.heal(Math.max(it.value, this.maxHp * 0.4), game); }
            else { Object.keys(this.cooldowns).forEach(k => this.cooldowns[k] = Math.max(0, this.cooldowns[k] - it.value)); game.log('Arcane energy floods back. Cooldowns refreshed!'); }
            game.fx.burst('heal_burst', this.x, this.y, it.id === 'health_potion' ? '#ff5a6e' : '#5aa8ff', 0.7);
            audio.play('potion');
            this.inventory[idx] = null;
        }
        else if (it.type === 'spellbook') {
            const id = it.id.replace('spellbook_', ''), s = SPELL_DB[id];
            if (id === 'fireball' && this.level < 3) { game.log('You must be Level 3 to learn Fireball.'); audio.play('deny'); return; }
            if (this.learnedSpells.has(id)) { game.log(`You already know ${s.name}.`); audio.play('deny'); return; }
            this.learnSpell(id);
            game.log(`Learned ${s.name}!`); game.toast(`${s.icon} ${s.name} learned`); audio.play('holy');
            this.inventory[idx] = null;
        }
        else if (it.type === 'key') game.log(`This is the ${it.name}. Use it near a locked vault door to unlock it.`);
        else {
            const slot = it.type as EquipSlot, old = this.equipment[slot];
            this.equipment[slot] = it; this.inventory[idx] = old; const full = this.fullSets.length;
            this.recalc(); audio.play('equip'); if (it.legend) game.foundLegend(it);
            if (this.fullSets.length > full) { const s = SETS[this.fullSets[this.fullSets.length - 1]]; game.ui.toast(s.name, 'big', 'The set is complete'); audio.play('ult'); game.fx.burst('level', this.x, this.y, '#ffd75a', 1.2); game.fx.spray(this.x, this.y, '#ffe9a0', 40, 300); }
        }
        game.ui.hideTooltip();
    }
    /** Drinks the first potion of a kind, if there is one. */
    quaff(id: string, game: Game) {
        const i = this.inventory.findIndex(it => it?.id === id);
        if (i === -1) { game.log(id === 'health_potion' ? 'No healing potions left!' : 'No mana elixirs left!'); audio.play('deny'); return; }
        this.useItem(i, game);
    }
    unequip(slot: EquipSlot) {
        const it = this.equipment[slot];
        if (it && this.addItem(it)) { this.equipment[slot] = null; this.recalc(); audio.play('equip'); return true; }
        return false;
    }
    learnSpell(id: string) {
        this.learnedSpells.add(id);
        const empty = this.hotbar.indexOf(null);
        if (empty !== -1 && !this.hotbar.includes(id)) this.hotbar[empty] = id;
    }
    unlockSkill(id: string, tree: 'melee' | 'spell', game: Game) {
        const node = (tree === 'melee' ? MELEE_SKILL_TREE : SPELL_SKILL_TREE)[id];
        if (!node || this.unlockedSkills.has(id)) return false;
        if (!node.requires.every(r => this.unlockedSkills.has(r))) { game.log('Prerequisites not met!'); audio.play('deny'); return false; }
        if (game.skillPoints < node.cost) { game.log('Not enough skill points!'); audio.play('deny'); return false; }
        game.skillPoints -= node.cost;
        this.unlockedSkills.add(id);
        if (node.type === 'spell') this.learnSpell(id);
        else { const a = Object.keys(this.meleeSlots).find(k => this.meleeSlots[k] === null); if (a) this.meleeSlots[a] = id; }
        game.log(`Unlocked Skill: ${node.name}!`); audio.play('quest');
        return true;
    }

    // ── Update ─────────────────────────────────────────────────────────────
    /** Timers and status effects. Runs for every party member, controlled or not. */
    tick(dt: number, game: Game) {
        for (const k of ['manaShieldTimer', 'portalCooldown', 'hasteTimer', 'etherealTimer', 'fortressTimer', 'parryTimer', 'warCryTimer', 'powerTimer', 'stormTimer', 'rootTimer', 'slowTimer', 'burnTimer', 'poisonTimer', 'weakenTimer', 'blindTimer', 'fearTimer', 'regenTimer', 'dashTimer', 'dashCd', 'swingTime', 'comboTimer', 'flash', 'invuln', 'aiCd', 'aiSpellCd', 'bladeTimer', 'avatarTimer', 'wingsTimer', 'hazardCd', 'sayTimer'] as const)
            if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
        for (const cds of [this.cooldowns, this.meleeCooldowns]) for (const k in cds) cds[k] = this.manaShieldTimer > 0 && cds === this.cooldowns ? Math.min(cds[k] - dt, 0.18) : Math.max(0, cds[k] - dt);
        this.armorBuffs = this.armorBuffs.filter(b => (b.time -= dt) > 0);
        if (this.comboTimer <= 0) this.combo = 0;
        if (this.downed) return;

        tickPowers(game, this, dt);
        if (this.stats.regen) this.hp = Math.min(this.maxHp, this.hp + this.stats.regen * dt);
        if (this.regenTimer > 0) this.hp = Math.min(this.maxHp, this.hp + this.regenRate * dt);
        this.dotTick -= dt;
        if (this.dotTick <= 0) {
            this.dotTick = 0.5;
            const dot = (this.burnTimer > 0 ? this.burnDamage : 0) + (this.poisonTimer > 0 ? this.poisonDamage : 0);
            if (dot) game.damageFriend(this, null, dot * 0.5, { dot: true, color: this.burnTimer > 0 ? '#ff9a4a' : '#9be86a' });
        }
        if (this.stormTimer > 0 && (this.stormTick -= dt) <= 0) {
            this.stormTick = 0.6;
            for (const e of game.foes.filter(f => Math.hypot(f.x - this.x, f.y - this.y) < 210).slice(0, 3)) { game.fx.burst('zap', this.x, this.y, '#ffe95a', 0.18, { angle: Math.atan2(e.y - this.y, e.x - this.x), r: Math.hypot(e.x - this.x, e.y - this.y) }); game.damageEnemy(e, 14 + this.level * 4, { spell: true, by: this, color: '#ffe95a' }); }
        }
        if (this.bladeTimer > 0) {
            this.swingAngle += dt * 16; this.swingTime = 0.12; this.swingMax = 0.3;
            if ((this.bladeTick -= dt) <= 0) {
                this.bladeTick = 0.15; audio.play('swing', 0.7);
                game.foes.forEach(e => { if (Math.hypot(this.x - e.x, this.y - e.y) < 200 + game.radius(e)) game.damageEnemy(e, 14 + this.weaponDamage * 0.4, { melee: true, by: this }); });
            }
        }
    }

    speed(base = 400, game?: Game) {
        let s = base * (1 + this.stats.speed / 100) * (this.isHero ? CLASSES[this.classId]?.speed || 1 : 1) * rules.speed;
        if (this.mounted) s *= STEEDS[this.mounted]?.speed || 1;
        if (this.hasteTimer > 0) s *= 1.45;
        if (this.etherealTimer > 0) s *= 1.25;
        if (this.slowTimer > 0) s *= 0.5;
        const w = game?.level.weather; if (w === 'wind') s *= 1.12; else if (w === 'snow') s *= 0.95;
        if (this.rootTimer > 0) s = 0;
        return s;
    }

    /** Acts on what whoever is holding the controls asked for. */
    /** In the air, and on whose back. `z` is how high, for drawing. */
    air = 0; airMax = 0; z = 0; crossed = false; launch: { x: number; y: number } | null = null; drift: { x: number; y: number } | null = null; mounted: string | null = null;
    control(dt: number, game: Game, c: Controls) {
        if (this.air > 0) { const a = c.dir ? Math.atan2(c.dir.y, c.dir.x) : 0; this.aim = c.dir ? a : this.aim; soar(game, this, dt, c.dir ? { x: Math.cos(a), y: Math.sin(a) } : null); return; }
        if (this.mounted && (c.attack || c.ultimate || c.spells.some(Boolean) || c.melee.some(Boolean))) dismount(game, this);
        if (this.mounted && c.dir && farShore(game, this, Math.atan2(c.dir.y, c.dir.x))) { takeOff(game); return; }
        const { level } = game, m = c.aim;
        this.aim = Math.atan2(m.y - this.y, m.x - this.x);
        this.face = isoX(m.x - this.x, m.y - this.y) >= 0 ? 1 : -1;
        this.moving = !!c.dir;
        let dir = c.dir ? Math.atan2(c.dir.y, c.dir.x) : 0;
        if (this.fearTimer > 0) { dir += Math.sin(game.time * 7) * 1.6; }

        if (c.dash && this.dashCd <= 0 && this.rootTimer <= 0) {
            this.dashCd = this.cooled(1.1) * (level.weather === 'leaves' ? 0.75 : 1); this.dashTimer = 0.17; this.invuln = Math.max(this.invuln, 0.26);
            this.dashAngle = this.moving ? dir : this.aim;
            audio.play('dash'); onDash(game, this);
            if (level.weather === 'leaves') { this.invuln = Math.max(this.invuln, 0.42); for (const c of ['#ff9a4a', '#e2622f', '#ffd36a']) game.fx.spray(this.x, this.y, c, 7, 190, { grav: 40, glow: false }); }
        }
        const s = this.speed(400, game), tx = this.moving ? Math.cos(dir) * s : 0, ty = this.moving ? Math.sin(dir) * s : 0;
        if (level.hazardAt(this.x, this.y) === HAZARD.ice && !this.has('hazardWalker') && !hasPerk(this, 'sure')) { const k = 1 - Math.exp(-dt * 2.1); this.vx += (tx * 1.15 - this.vx) * k; this.vy += (ty * 1.15 - this.vy) * k; } else { this.vx = tx; this.vy = ty; }
        if (this.dashTimer > 0) {
            level.move(this, Math.cos(this.dashAngle) * 1250 * dt, Math.sin(this.dashAngle) * 1250 * dt);
            game.fx.burst('ghost', this.x, this.y, this.displayColor(), 0.22);
        } else if (Math.abs(this.vx) + Math.abs(this.vy) > 8) {
            level.walk(this, this.vx * dt, this.vy * dt); if (this.moving) this.walk += dt * s * 0.034;
        }

        c.spells.forEach((on, i) => { if (on) this.castSlot(i, game, m); });
        c.melee.forEach((on, i) => { if (on) this.useMelee(`melee${i + 1}`, game, m); });
        if (c.ultimate && this.ult >= 100) castUltimate(game, this, m);
        if (c.attack && this.swingTime <= 0 && this.bladeTimer <= 0) this.attack(this.aim, game);
    }

    castSlot(i: number, game: Game, at = game.input.mousePosWorld) {
        const id = this.hotbar[i];
        if (!id || !SPELL_DB[id] || (this.cooldowns[id] || 0) > 0) return;
        const cd = castEvolved(game, this, id, at);
        if (cd === null) return;
        const again = this.has('overload') && Math.random() < 0.2;
        if (again) { game.fx.text(this.x, this.y, 'OVERLOAD', '#8fd0ff', 15, 90); game.fx.spray(this.x, this.y, '#8fd0ff', 10); }
        this.cooldowns[id] = again || this.manaShieldTimer > 0 ? Math.min(cd, 0.18) : this.cooled(cd); game.trackQuest('spell', id);
    }
    useMelee(slot: string, game: Game, at = game.input.mousePosWorld) {
        const id = this.meleeSlots[slot];
        if (!id || (this.meleeCooldowns[id] || 0) > 0) return;
        this.meleeCooldowns[id] = this.cooled(strikeEvolved(game, this, id, at));
    }

    /** A normal weapon attack. Every third swing in a row lands as a heavy finisher. */
    attack(angle: number, game: Game) {
        const c = weaponClass(this.equipment.weapon), dmg = this.weaponDamage;
        this.swingAngle = angle; this.swingDir *= -1;
        this.face = isoX(Math.cos(angle), Math.sin(angle)) >= 0 ? 1 : -1;
        if (c.kind === 'bow' || c.kind === 'staff') {
            this.swingTime = this.swingMax = c.speed;
            const col = c.kind === 'bow' ? '#ffd98a' : '#7fd0ff';
            const shoot = (a: number, k = 1) => game.shoot(this.x, this.y, a, c.kind === 'bow' ? 'arrow' : 'staff_bolt', this, dmg * k, col, c.kind === 'bow' ? 'dart' : 'orb', undefined, { melee: true, speed: c.kind === 'bow' ? 1000 : 720 });
            shoot(angle); onShot(game, this, angle, shoot);
            audio.play(c.kind === 'bow' ? 'bow' : 'cast', 0.7);
            return;
        }
        this.combo = (this.combo + 1) % 3; this.comboTimer = c.speed + 0.5;
        const finisher = this.combo === 0;
        this.swingTime = this.swingMax = c.speed * (finisher ? 1.25 : 1);
        audio.play('swing');
        const arc = c.arc * (finisher ? 1.35 : 1), range = c.range * (finisher ? 1.1 : 1);
        let hits = 0; strikeWalls(game, this.x + Math.cos(angle) * range * 0.6, this.y + Math.sin(angle) * range * 0.6, 30);
        game.targets().forEach(e => {
            if (!this.inArc(e, angle, range + game.radius(e) * 0.6, arc) || !game.level.lineOfSight(this.x, this.y, e.x, e.y)) return;
            game.damageEnemy(e, dmg * (finisher ? 1.6 : 1), { melee: true, by: this, knock: c.knock * (finisher ? 2 : 1) });
            hits++;
        });
        if (hits && (finisher || c.kind === 'hammer')) game.fx.kick(5);
        onSwing(game, this, angle, finisher);
    }
    inArc(e: { x: number; y: number }, angle: number, range: number, arc: number) {
        const d = Math.hypot(e.x - this.x, e.y - this.y);
        return d < range && (d < 34 || angleDiff(Math.atan2(e.y - this.y, e.x - this.x), angle) < arc);
    }

    gainXp(n: number, game: Game) {
        this.xp += Math.round(n * (this.has('scholar') ? 1.25 : 1));
        while (this.xp >= xpAt(this.level + 1)) {
            this.level++; this.baseMaxHp += 20; this.hp = this.downed ? 0 : this.maxHp;
            if (!this.isHero) continue;
            game.skillPoints++;
            game.fx.burst('level', this.x, this.y, '#ffd75a', 1.1);
            game.log(`Level ${this.level}! You gained a Skill Point!`); if (!game.custom || game.run.time > 1) { game.toast(`Level ${this.level}`, 'big'); audio.play('level'); }
            if (this.level === 3 && !this.learnedSpells.has('fireball')) {
                if (this.addItem({ ...ITEM_POOL['spellbook_fireball'] })) game.log('Level 3 achievement: A Fireball spellbook!');
                else { this.learnSpell('fireball'); game.log('Level 3 achievement: you learned Fireball!'); }
            }
        }
    }

    serialize() {
        const o: any = {};
        for (const k of SAVED) o[k] = this[k];
        return { ...o, learnedSpells: [...this.learnedSpells], unlockedSkills: [...this.unlockedSkills] };
    }
    static deserialize(s: any) {
        const p = new Player(s.x, s.y, s.color);
        for (const k of SAVED) if (s[k] !== undefined) (p as any)[k] = s[k];
        p.learnedSpells = new Set(s.learnedSpells); p.unlockedSkills = new Set(s.unlockedSkills);
        const hp = p.hp; p.hp = 1e9; p.recalc(); p.hp = Math.min(hp, p.maxHp);
        return p;
    }
}
