import type { AffixStat, Item } from '../data/types';
import { EQUIP_TYPES, ITEM_POOL, weaponClass, type EquipSlot } from '../data/items';
import { MELEE_SKILL_TREE, SPELL_SKILL_TREE } from '../data/skills';
import { SPELL_DB } from '../data/spells';
import { ROLE_COMBAT } from '../data/companions';
import type { Game } from './Game';
import { audio } from './Audio';
import { angleDiff, clamp, isoX } from './iso';
import { castSpell } from './spellcasting';
import { useMeleeAbility } from './melee';

/** Total experience needed to reach a level. Each level asks for a little more than the last. */
export const xpAt = (level: number) => 600 * (level - 1) + 150 * level * (level - 1);
export type Stats = Record<AffixStat, number>;
const NO_STATS = (): Stats => ({ crit: 0, lifesteal: 0, hp: 0, speed: 0, spell: 0, thorns: 0, regen: 0, gold: 0 });

const SAVED = ['x', 'y', 'hp', 'baseMaxHp', 'xp', 'level', 'color', 'name', 'role', 'icon', 'story', 'baseDamage', 'equipment', 'inventory', 'hotbar', 'meleeSlots', 'downed', 'isHero'] as const;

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

    // Timers, all in seconds.
    manaShieldTimer = 0; portalCooldown = 0; hasteTimer = 0; etherealTimer = 0; fortressTimer = 0; parryTimer = 0; warCryTimer = 0; powerTimer = 0; stormTimer = 0;
    rootTimer = 0; slowTimer = 0; burnTimer = 0; burnDamage = 0; poisonTimer = 0; poisonDamage = 0; weakenTimer = 0; blindTimer = 0; fearTimer = 0;
    regenTimer = 0; regenRate = 0; dashTimer = 0; dashCd = 0; dashAngle = 0; stormTick = 0; bladeTimer = 0; bladeTick = 0; invuln = 0;
    armorBuffs: { amount: number; time: number }[] = [];

    // Animation and attack state.
    swingTime = 0; swingMax = 0.3; swingAngle = 0; swingDir = 1; combo = 0; comboTimer = 0; aim = 0; face = 1; walk = 0; moving = false; flash = 0; dotTick = 0;
    aiCd = 0; aiSpellCd = 2;

    constructor(x: number, y: number, color = '#f39c12') { this.x = x; this.y = y; this.color = color; }

    static hero(x: number, y: number, color: string, name: string) {
        const p = new Player(x, y, color);
        p.isHero = true; p.name = name;
        p.equipment.weapon = { ...ITEM_POOL['start_dagger'] };
        p.learnedSpells = new Set(['magic_missile', 'ignite']);
        p.unlockedSkills.add('ignite');
        p.hotbar[0] = 'magic_missile'; p.hotbar[1] = 'ignite';
        p.inventory[0] = { ...ITEM_POOL['health_potion'] };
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
    get ac() { return 10 + EQUIP_TYPES.reduce((n, t) => n + (t !== 'weapon' ? this.equipment[t]?.value || 0 : 0), 0) + this.armorBuffs.reduce((n, b) => n + b.amount, 0); }
    /** Share of incoming damage that armor absorbs, up to 75%. */
    get mitigation() { const a = Math.max(0, this.ac - 10); return Math.min(0.75, a / (a + 80)); }
    get weaponDamage() {
        const c = weaponClass(this.equipment.weapon);
        return ((this.equipment.weapon?.value || 6) + this.level * 3 + this.baseDamage * 0.35) * c.mult;
    }
    get critChance() { return 0.05 + this.stats.crit / 100; }
    get xpProgress() { return clamp((this.xp - xpAt(this.level)) / (xpAt(this.level + 1) - xpAt(this.level)), 0, 1); }
    displayColor(t = performance.now()) { return this.color === 'rainbow' ? `hsl(${(t / 15) % 360}, 95%, 62%)` : this.color; }

    recalc() {
        this.stats = NO_STATS();
        for (const t of EQUIP_TYPES) for (const a of this.equipment[t]?.affixes || []) this.stats[a.stat] += a.value;
        this.hp = Math.min(this.hp, this.maxHp);
    }
    heal(n: number, game?: Game) {
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + n);
        const got = Math.round(this.hp - before);
        if (game && got > 0) game.fx.text(this.x, this.y, `+${got}`, '#7dff9a', 17);
    }

    // ── Items and skills ───────────────────────────────────────────────────
    addItem(it: Item) { const i = this.inventory.indexOf(null); if (i === -1) return false; this.inventory[i] = it; return true; }

    useItem(idx: number, game: Game) {
        const it = this.inventory[idx]; if (!it) return;
        if (it.id === 'gold_pile') { game.addGold(it.value); this.inventory[idx] = null; }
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
            this.equipment[slot] = it; this.inventory[idx] = old;
            this.recalc(); audio.play('equip');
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
        for (const k of ['manaShieldTimer', 'portalCooldown', 'hasteTimer', 'etherealTimer', 'fortressTimer', 'parryTimer', 'warCryTimer', 'powerTimer', 'stormTimer', 'rootTimer', 'slowTimer', 'burnTimer', 'poisonTimer', 'weakenTimer', 'blindTimer', 'fearTimer', 'regenTimer', 'dashTimer', 'dashCd', 'swingTime', 'comboTimer', 'flash', 'invuln', 'aiCd', 'aiSpellCd', 'bladeTimer'] as const)
            if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
        for (const cds of [this.cooldowns, this.meleeCooldowns]) for (const k in cds) cds[k] = this.manaShieldTimer > 0 && cds === this.cooldowns ? Math.min(cds[k] - dt, 0.18) : Math.max(0, cds[k] - dt);
        this.armorBuffs = this.armorBuffs.filter(b => (b.time -= dt) > 0);
        if (this.comboTimer <= 0) this.combo = 0;
        if (this.downed) return;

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

    speed(base = 400) {
        let s = base * (1 + this.stats.speed / 100);
        if (this.hasteTimer > 0) s *= 1.45;
        if (this.etherealTimer > 0) s *= 1.25;
        if (this.slowTimer > 0) s *= 0.5;
        if (this.rootTimer > 0) s = 0;
        return s;
    }

    /** Input for whichever character you are controlling. */
    control(dt: number, game: Game) {
        const { input, level } = game, k = game.keyBinds, m = input.mousePosWorld;
        this.aim = Math.atan2(m.y - this.y, m.x - this.x);
        this.face = isoX(m.x - this.x, m.y - this.y) >= 0 ? 1 : -1;

        let dx = 0, dy = 0;
        if (input.isDown(k.moveUp)) { dx--; dy--; }
        if (input.isDown(k.moveDown)) { dx++; dy++; }
        if (input.isDown(k.moveLeft)) { dx--; dy++; }
        if (input.isDown(k.moveRight)) { dx++; dy--; }
        if (input.stick) { dx = input.stick.x; dy = input.stick.y; }
        this.moving = dx !== 0 || dy !== 0;
        let dir = Math.atan2(dy, dx);
        if (this.fearTimer > 0) { dir += Math.sin(game.time * 7) * 1.6; }

        if (input.isDown(k.dash) && this.dashCd <= 0 && this.rootTimer <= 0) {
            this.dashCd = 1.1; this.dashTimer = 0.17; this.invuln = Math.max(this.invuln, 0.26);
            this.dashAngle = this.moving ? dir : this.aim;
            audio.play('dash');
        }
        if (this.dashTimer > 0) {
            level.move(this, Math.cos(this.dashAngle) * 1250 * dt, Math.sin(this.dashAngle) * 1250 * dt);
            game.fx.burst('ghost', this.x, this.y, this.displayColor(), 0.22);
        } else if (this.moving) {
            const s = this.speed();
            if (s > 0) { level.walk(this, Math.cos(dir) * s * dt, Math.sin(dir) * s * dt); this.walk += dt * s * 0.034; }
        }

        for (let i = 0; i < 8; i++) if (input.isDown(k[`spell${i + 1}`])) this.castSlot(i, game);
        for (const a of ['melee1', 'melee2', 'melee3', 'melee4']) if (input.isDown(k[a])) this.useMelee(a, game);

        const l = input.consumeClick() || input.mouse.left, r = input.consumeClick(true);
        if (r) game.interactAt(m.x, m.y);
        if (l && this.swingTime <= 0 && this.bladeTimer <= 0) this.attack(this.aim, game);
    }

    castSlot(i: number, game: Game) {
        const id = this.hotbar[i];
        if (!id || !SPELL_DB[id] || (this.cooldowns[id] || 0) > 0) return;
        const cd = castSpell(game, this, id, game.input.mousePosWorld);
        if (cd !== null) { this.cooldowns[id] = this.manaShieldTimer > 0 ? Math.min(cd, 0.18) : cd; game.trackQuest('spell', id); }
    }
    useMelee(slot: string, game: Game) {
        const id = this.meleeSlots[slot];
        if (!id || (this.meleeCooldowns[id] || 0) > 0) return;
        useMeleeAbility(game, this, id, game.input.mousePosWorld);
    }

    /** A normal weapon attack. Every third swing in a row lands as a heavy finisher. */
    attack(angle: number, game: Game) {
        const c = weaponClass(this.equipment.weapon), dmg = this.weaponDamage;
        this.swingAngle = angle; this.swingDir *= -1;
        this.face = isoX(Math.cos(angle), Math.sin(angle)) >= 0 ? 1 : -1;
        if (c.kind === 'bow' || c.kind === 'staff') {
            this.swingTime = this.swingMax = c.speed;
            const col = c.kind === 'bow' ? '#ffd98a' : '#7fd0ff';
            game.shoot(this.x, this.y, angle, c.kind === 'bow' ? 'arrow' : 'staff_bolt', this, dmg, col, c.kind === 'bow' ? 'dart' : 'orb', undefined, { melee: true, speed: c.kind === 'bow' ? 1000 : 720 });
            audio.play(c.kind === 'bow' ? 'bow' : 'cast', 0.7);
            return;
        }
        this.combo = (this.combo + 1) % 3; this.comboTimer = c.speed + 0.5;
        const finisher = this.combo === 0;
        this.swingTime = this.swingMax = c.speed * (finisher ? 1.25 : 1);
        audio.play('swing');
        const arc = c.arc * (finisher ? 1.35 : 1), range = c.range * (finisher ? 1.1 : 1);
        let hits = 0;
        game.targets().forEach(e => {
            if (!this.inArc(e, angle, range + game.radius(e) * 0.6, arc) || !game.level.lineOfSight(this.x, this.y, e.x, e.y)) return;
            game.damageEnemy(e, dmg * (finisher ? 1.6 : 1), { melee: true, by: this, knock: c.knock * (finisher ? 2 : 1) });
            hits++;
        });
        if (hits && (finisher || c.kind === 'hammer')) game.fx.kick(5);
    }
    inArc(e: { x: number; y: number }, angle: number, range: number, arc: number) {
        const d = Math.hypot(e.x - this.x, e.y - this.y);
        return d < range && (d < 34 || angleDiff(Math.atan2(e.y - this.y, e.x - this.x), angle) < arc);
    }

    gainXp(n: number, game: Game) {
        this.xp += n;
        while (this.xp >= xpAt(this.level + 1)) {
            this.level++; this.baseMaxHp += 20; this.hp = this.downed ? 0 : this.maxHp;
            if (!this.isHero) continue;
            game.skillPoints++;
            game.fx.burst('level', this.x, this.y, '#ffd75a', 1.1);
            game.log(`Level ${this.level}! You gained a Skill Point!`); game.toast(`Level ${this.level}`, 'big'); audio.play('level');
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
