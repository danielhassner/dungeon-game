import { COMPANION_NAMES, COMPANION_TEMPLATES } from '../data/companions';
import { getRandomLoot, getRandomSpellbook, goldPile, ITEM_POOL } from '../data/items';
import { QUEST_POOL } from '../data/quests';
import type { Item, Quest } from '../data/types';
import { BOSSES, ENEMY_DB, FINAL_DEPTH, floorDmg } from '../data/world';
import { UI } from '../ui/UI';
import { updateCompanion, updateEnemy, updateSummon } from './ai';
import { audio } from './Audio';
import { loadBinds, saveBinds } from './binds';
import type { Entity } from './entity';
import type { FieldEffect } from './FieldEffect';
import { Fx } from './Fx';
import { InputHandler, isTyping } from './Input';
import { clamp, isoX, isoY, pick, TILE, unIso } from './iso';
import { DOOR, Level, OPEN_DOOR, starterGear } from './Level';
import { Player } from './Player';
import type { Portal } from './Portal';
import { Projectile, type ShotOptions } from './Projectile';
import { Renderer } from './Renderer';
import { loadRecords, loadSettings, SAVE_VERSION, saveRecords, writeSave } from './save';

export interface GameOptions { sandbox?: boolean; color?: string; name?: string; save?: any; }
export interface HitOptions {
    spell?: boolean; melee?: boolean; ranged?: boolean; dot?: boolean; quiet?: boolean;
    by?: any; color?: string; knock?: number; angle?: number;
}
const INTERACTIVE = ['npc', 'recruitable_npc', 'chest', 'stairs-down', 'stairs-up', 'shrine', 'fountain'];

export class Game {
    readonly ctx: CanvasRenderingContext2D;
    readonly input: InputHandler; readonly fx = new Fx(); readonly ui: UI; readonly renderer: Renderer;
    keyBinds = loadBinds();

    level!: Level; levels = new Map<number, Level>(); currentDepth = 1;
    /** The character you are controlling right now. */
    player: Player; hero: Player; party: Player[] = [];
    gold = 50; skillPoints = 0; quest: Quest | null = null;
    isSandbox: boolean;

    projectiles: Projectile[] = []; fields: FieldEffect[] = []; portals: Portal[] = [];
    portalMark: { x: number; y: number } | null = null;
    /** Rebuilt every frame: everyone on your side, every living monster, and everything you can hit. */
    friends: any[] = []; foes: Entity[] = []; private hittable: Entity[] = [];

    cam = { x: 0, y: 0 }; zoom = 1; userZoom = 1; width = 0; height = 0;
    time = 0; hitstop = 0; isGameOver = false; won = false;
    run = { kills: 0, gold: 0, time: 0, bosses: 0 };
    messageLog: string[] = [];
    usedNames = new Set<string>();
    /** The game is paused while anything is in here (menus, the map, the space bar...). */
    private pauses = new Set<string>();
    /** What the interact key would use right now. */
    prompt: { x: number; y: number; label: string; run: () => void } | null = null;
    private lastTime = 0; private saveTimer = 0;

    constructor(readonly canvas: HTMLCanvasElement, opts: GameOptions = {}) {
        this.ctx = canvas.getContext('2d')!;
        this.input = new InputHandler(canvas);
        this.fx.shakeEnabled = loadSettings().shake;
        this.isSandbox = opts.save ? opts.save.sandbox : !!opts.sandbox;
        (window as any).game = this;
        this.renderer = new Renderer(this);
        this.ui = new UI(this);
        this.resize();
        window.addEventListener('resize', () => this.resize());

        if (opts.save) {
            const s = opts.save;
            this.hero = Player.deserialize(s.hero); this.party = s.party.map(Player.deserialize);
            this.player = [this.hero, ...this.party][s.controlled] || this.hero;
            this.gold = s.gold; this.skillPoints = s.skillPoints; this.quest = s.quest; this.run = s.run; this.won = s.won;
            this.usedNames = new Set(s.usedNames); this.currentDepth = s.currentDepth;
            for (const l of s.levels) this.levels.set(l.depth, Level.deserialize(l));
            this.level = this.levels.get(this.currentDepth)!;
            this.log('Your saga continues...');
        } else {
            this.hero = this.player = Player.hero(0, 0, opts.color || '#f39c12', opts.name || 'The Traveler');
            this.log('You descend into the dark...');
            this.enterLevel(1, true);
            this.generateQuest(); this.save();
            if (this.isSandbox) {
                this.gold = 999999; this.skillPoints = 99;
                this.log('SANDBOX MODE ACTIVE: Infinite items, free shopping, and 99 SP!');
            }
        }
        this.cam = { x: this.player.x, y: this.player.y };
        this.refreshLists();
        this.level.updateFog(this.player.x, this.player.y);
        this.bindKeys();
        window.addEventListener('pagehide', () => { if (this.isSafe()) this.save(); });
    }

    // ── Setup ──────────────────────────────────────────────────────────────
    private resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.width = window.innerWidth; this.height = window.innerHeight;
        this.canvas.width = Math.round(this.width * dpr); this.canvas.height = Math.round(this.height * dpr);
        this.setZoom(this.userZoom);
        this.renderer.resize(dpr);
    }
    setZoom(z: number) { this.userZoom = clamp(z, 0.7, 1.6); this.zoom = clamp(Math.min(this.width / 1280, this.height / 720), 0.75, 1.7) * this.userZoom; }

    private bindKeys() {
        this.canvas.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.userZoom * (e.deltaY > 0 ? 0.93 : 1.07)); }, { passive: false });
        window.addEventListener('keydown', e => {
            if (isTyping(e) || this.ui.isRebinding) return;
            const k = this.keyBinds;
            if (e.code === 'Escape') { e.preventDefault(); if (!this.ui.closeAll()) this.ui.toggleMenu(); return; }
            if (Object.values(k).includes(e.code)) e.preventDefault();
            if (e.repeat || this.isGameOver) return;
            if (e.code === k.inventory) this.ui.toggleInventory();
            else if (e.code === k.map) this.ui.toggleMap();
            else if (e.code === k.skills) this.ui.toggleSkills();
            else if (e.code === k.pause) this.setPause('manual', !this.pauses.has('manual'));
            else if (this.ui.tryBindKey(e.code)) return;
            else if (this.isPaused) return;
            else if (e.code === k.interact) { if (!this.ui.confirmLoot()) this.prompt?.run(); }
            else if (e.code === k.heal) this.player.quaff('health_potion', this);
            else if (e.code === k.mana) this.player.quaff('mana_potion', this);
            else if (e.code === k.swap) this.cycleCharacter();
        });
    }
    setKeyBind(action: string, code: string) { this.keyBinds[action] = code; saveBinds(this.keyBinds); }

    get isPaused() { return this.pauses.size > 0; }
    get manualPause() { return this.pauses.size === 1 && this.pauses.has('manual'); }
    setPause(reason: string, on: boolean) {
        if (on) this.pauses.add(reason); else this.pauses.delete(reason);
        this.input.consumeClick(); this.input.consumeClick(true); this.input.mouse.left = false;
    }

    start() { this.lastTime = performance.now(); audio.startMusic(); requestAnimationFrame(t => this.loop(t)); }
    private loop(t: number) {
        requestAnimationFrame(n => this.loop(n));
        const dt = Math.min((t - this.lastTime) / 1000, 0.05); this.lastTime = t;
        if (!this.isPaused && !this.isGameOver) this.update(dt);
        this.renderer.draw(dt);
        this.ui.update(dt);
    }

    // ── World queries ──────────────────────────────────────────────────────
    radius(e: { size?: number; type?: string; isSmall?: boolean }) { return e.type === 'barrel' ? 20 : 25 * (e.size || 1) * (e.isSmall ? 0.65 : 1); }
    targets() { return this.hittable; }
    get roster() { return [this.hero, ...this.party]; }
    get boss() { return this.foes.find(e => e.boss !== undefined && e.awake) || null; }
    isSafe() { return !this.isGameOver && !this.foes.some(e => e.awake && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 800); }
    private refreshLists() {
        const es = this.level.entities;
        this.foes = es.filter(e => e.type === 'enemy' && !e.dead);
        this.hittable = [...this.foes, ...es.filter(e => e.type === 'barrel' && !e.dead)];
        this.friends = [this.player, ...this.roster.filter(p => p !== this.player && !p.downed), ...es.filter(e => (e.type === 'enchanted_ally' || e.type === 'mirror_image') && !e.dead)].filter(f => !f.downed);
    }
    screenToWorld(mx: number, my: number) { return unIso((mx - this.width / 2) / this.zoom + isoX(this.cam.x, this.cam.y), (my - this.height / 2) / this.zoom + isoY(this.cam.x, this.cam.y)); }

    // ── Main update ────────────────────────────────────────────────────────
    update(dt: number) {
        this.run.time += dt;
        if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.12; }
        this.time += dt;
        const { player: p, level, input } = this;
        this.refreshLists();
        input.mousePosWorld = this.ui.touch.active ? this.ui.touch.target() : this.screenToWorld(input.mouse.x, input.mouse.y);

        this.roster.forEach(c => c.tick(dt, this));
        if (this.isGameOver) return;
        if (!this.player.downed) this.player.control(dt, this);
        if (this.level !== level) return; // Took the stairs.
        level.updateFog(this.player.x, this.player.y, this.player.blindTimer > 0 ? 3 : 11);
        level.updateFlow(this.player.x, this.player.y);
        this.roster.filter(c => c !== this.player).forEach((c, i) => updateCompanion(c, dt, this, i));

        for (const e of [...level.entities]) {
            if (e.dead) continue;
            if (e.type === 'enemy') { if (Math.hypot(e.x - p.x, e.y - p.y) < 1500) updateEnemy(e, dt, this); }
            else if (e.type === 'enchanted_ally' || e.type === 'mirror_image') updateSummon(e, dt, this);
            else if (e.type === 'item_drop') this.updateDrop(e, dt);
            else if (e.type === 'spikes') this.updateSpikes(e, dt);
            if (this.isGameOver) return;
        }
        this.separate();
        for (const list of [this.portals, this.fields, this.projectiles] as { update: (...a: any[]) => void }[][]) list.forEach(o => list === (this.portals as any) ? (o as Portal).update(dt, this.player, this) : o.update(dt, this));
        this.portals = this.portals.filter(o => o.life > 0);
        this.fields = this.fields.filter(o => o.life > 0);
        this.projectiles = this.projectiles.filter(o => !o.dead);
        this.fx.update(dt);
        level.entities = level.entities.filter(e => !e.dead);

        this.updatePrompt();
        this.ui.checkDistance();
        const lead = 0.09, m = input.mousePosWorld, f = 1 - Math.exp(-dt * 9);
        this.cam.x += (this.player.x + clamp((m.x - this.player.x) * lead, -45, 45) - this.cam.x) * f;
        this.cam.y += (this.player.y + clamp((m.y - this.player.y) * lead, -45, 45) - this.cam.y) * f;

        const danger = this.foes.some(e => e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 620);
        audio.intensity = this.boss ? 2 : danger ? 1 : 0;
        if ((this.saveTimer += dt) > 15 && this.isSafe()) { this.saveTimer = 0; this.save(); }
    }

    /** Keeps monsters from stacking on top of each other. */
    private separate() {
        const near = this.foes.filter(e => e.awake && !e.disguised);
        for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
            const a = near[i], b = near[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = (this.radius(a) + this.radius(b)) * 0.85;
            if (d >= min) continue;
            const push = (min - d) * 0.25, wa = a.boss !== undefined ? 0 : 1, wb = b.boss !== undefined ? 0 : 1;
            if (wa) this.level.move(a, -dx / d * push, -dy / d * push, 15);
            if (wb) this.level.move(b, dx / d * push, dy / d * push, 15);
        }
    }
    private updateDrop(e: Entity, dt: number) {
        const p = this.player, d = Math.hypot(p.x - e.x, p.y - e.y), gold = e.item!.id === 'gold_pile';
        e.age = (e.age || 0) + dt;
        if (e.age < 0.35) return;
        if (gold && d < 190) { const s = Math.min(1, 620 * dt / Math.max(d, 1)); e.x += (p.x - e.x) * s; e.y += (p.y - e.y) * s; }
        if (d > 46) { e.full = false; return; }
        if (gold) { this.addGold(e.item!.value); e.dead = true; }
        else if (p.addItem(e.item!)) { e.dead = true; this.log(`Picked up: ${e.item!.name}`); audio.play('pickup'); this.fx.spray(e.x, e.y, '#f9ca24', 8); }
        else if (!e.full) { e.full = true; this.log('Inventory full!'); }
    }
    private updateSpikes(e: Entity, dt: number) {
        const before = e.phase; e.phase = (e.phase + dt) % 3;
        e.up = e.phase > 2.2;
        if (!(before <= 2.2 && e.phase > 2.2)) return;
        const hit = (o: any) => Math.abs(o.x - e.x) < 38 && Math.abs(o.y - e.y) < 38;
        this.friends.filter(hit).forEach(f => this.damageFriend(f, null, 6 + floorDmg(this.currentDepth) * 0.9, {}));
        this.foes.filter(f => hit(f) && f.boss === undefined).forEach(f => this.damageEnemy(f, 30 + this.currentDepth * 12, { color: '#cfd6e0' }));
    }

    // ── Damage: every hit in the game goes through these two functions ──────
    damageEnemy(e: Entity, dmg: number, o: HitOptions = {}) {
        if (e.dead || !(dmg > 0)) return;
        if (e.type === 'barrel') { this.breakBarrel(e); return; }
        if (e.type !== 'enemy' && !o.dot) return;
        if (e.disguised) this.wakeMimic(e); else if (!e.awake) this.wake(e);
        const by = o.by instanceof Player ? o.by : null;
        let crit = false;
        if (by && !o.dot) {
            if (o.spell) { dmg *= 1 + by.stats.spell / 100; if (by.powerTimer > 0) dmg *= 2; }
            if (o.melee && by.warCryTimer > 0) dmg *= 1.5;
            if (by.weakenTimer > 0) dmg *= 0.7;
            if (Math.random() < by.critChance) { crit = true; dmg *= 1.8; }
        }
        if (e.cursedTimer > 0) dmg *= 1.5;
        dmg = Math.max(1, dmg * (o.dot ? 1 : 0.92 + Math.random() * 0.16));
        e.hp! -= dmg;
        if (!o.dot) { e.flash = 0.12; e.hurtAt = this.time; }
        this.fx.text(e.x, e.y, `${Math.round(dmg)}${crit ? '!' : ''}`, crit ? '#ffd23f' : o.color || '#fff', crit ? 28 : o.quiet ? 14 : 19, 50 + this.radius(e));
        if (!o.quiet) {
            const a = o.angle ?? (o.by ? Math.atan2(e.y - o.by.y, e.x - o.by.x) : Math.random() * 6.28);
            this.fx.spray(e.x, e.y, this.bloodColor(e), crit ? 12 : 6, 170);
            if (o.knock && e.boss === undefined && !(e.petrifiedTimer > 0)) this.level.move(e, Math.cos(a) * o.knock / (e.size || 1), Math.sin(a) * o.knock / (e.size || 1), 15);
            audio.play(crit ? 'crit' : 'hit', o.spell ? 0.5 : 0.9);
            if (crit && by === this.player) { this.fx.kick(5); this.hitstop = Math.max(this.hitstop, 0.05); }
        }
        if (by && o.melee && !o.dot && by.stats.lifesteal) by.heal(dmg * by.stats.lifesteal / 100);
        if (e.hp! <= 0) this.kill(e, !!o.melee);
    }

    applyEffect(e: Entity, effect: string | undefined, dmg: number, time?: number) {
        if (!effect || e.dead || e.type === 'barrel') return;
        const boss = e.boss !== undefined;
        // Guardians shrug off hard control, but it still slows them down.
        if (boss && ['root', 'petrify', 'fear', 'blind', 'enchant'].includes(effect)) { e.slowTimer = Math.max(e.slowTimer || 0, 1); return; }
        const set = (k: string, v: number) => e[k] = Math.max(e[k] || 0, v);
        switch (effect) {
            case 'slow': set('slowTimer', time ?? 4); break;
            case 'burn': set('burnTimer', time ?? 4); e.burnDamage = Math.max(e.burnTimer > 0 ? e.burnDamage || 0 : 0, dmg * 0.2, 4); break;
            case 'poison': set('poisonTimer', time ?? 5); e.bleeding = false; e.poisonDamage = Math.min((e.poisonDamage || 0) + Math.max(4, dmg * 0.18), 20 + this.player.level * 12); break;
            case 'bleed': set('poisonTimer', time ?? 6); e.bleeding = true; e.poisonDamage = Math.max(e.poisonDamage || 0, dmg * 0.25, 10); break;
            case 'fear': set('fearTimer', time ?? 3); break;
            case 'root': set('rootTimer', time ?? 2.5); break;
            case 'weaken': set('weakenTimer', time ?? 5); break;
            case 'blind': set('blindTimer', time ?? 3); break;
            case 'curse': set('cursedTimer', time ?? 5); break;
            case 'petrify': set('petrifiedTimer', time ?? 5); break;
        }
    }

    damageFriend(f: any, source: any, dmg: number, o: { effect?: string; kx?: number; ky?: number; knock?: number; dot?: boolean; color?: string; projectile?: boolean } = {}) {
        if (!f || f.dead || f.downed || this.isGameOver || !(dmg > 0)) return;
        if (source?.weakenTimer > 0) dmg *= 0.6;
        if (!(f instanceof Player)) {
            f.hp -= dmg; f.flash = 0.12; this.fx.text(f.x, f.y, `${Math.round(dmg)}`, '#ff9a9a', 14);
            if (f.hp <= 0) { f.dead = true; this.fx.spray(f.x, f.y, '#c9b8ff', 16); }
            return;
        }
        if (!o.dot) {
            if (f.etherealTimer > 0 || f.fortressTimer > 0) { this.fx.text(f.x, f.y, 'IMMUNE', '#dfe9ff', 15); return; }
            if (f.invuln > 0) { this.fx.text(f.x, f.y, 'DODGE', '#aef3ff', 15); return; }
            if (f.parryTimer > 0) {
                this.fx.burst('shield_burst', f.x, f.y, '#f1c40f', 0.4); audio.play('parry'); this.fx.kick(7); this.hitstop = 0.09;
                this.fx.text(f.x, f.y, 'PARRY!', '#ffe27a', 24);
                if (source?.type === 'enemy') { this.damageEnemy(source, dmg * 3 + f.weaponDamage, { melee: true, by: f, knock: 80 }); this.applyEffect(source, 'petrify', 0, 1.2); }
                return;
            }
            dmg *= 1 - f.mitigation;
        }
        dmg = Math.max(1, dmg);
        f.hp -= dmg;
        this.fx.text(f.x, f.y, `-${Math.round(dmg)}`, o.color || '#ff6b6b', f === this.player ? 21 : 15);
        if (!o.dot) {
            f.flash = 0.15; this.fx.spray(f.x, f.y, '#d43a3a', 8, 150);
            if (o.knock && (o.kx || o.ky)) { const l = Math.hypot(o.kx!, o.ky!) || 1; this.level.move(f, o.kx! / l * o.knock, o.ky! / l * o.knock); }
            if (f === this.player) { this.fx.kick(Math.min(14, 3 + dmg / f.maxHp * 50)); audio.play('hurt'); this.ui.hurt(dmg / f.maxHp); }
            if (f.stats.thorns && source?.type === 'enemy' && !o.projectile) this.damageEnemy(source, f.stats.thorns, { color: '#ffb0d0', quiet: true });
            switch (o.effect) {
                case 'root': f.rootTimer = 1.6; break;
                case 'slow': f.slowTimer = 2.5; break;
                case 'burn': f.burnTimer = 3; f.burnDamage = 3 + this.currentDepth * 1.5; break;
                case 'poison': f.poisonTimer = 4; f.poisonDamage = 2.5 + this.currentDepth; break;
                case 'weaken': f.weakenTimer = 4; break;
                case 'blind': f.blindTimer = 3; break;
                case 'fear': f.fearTimer = 1.6; break;
                case 'knockback': if (o.kx || o.ky) { const l = Math.hypot(o.kx!, o.ky!) || 1; this.level.move(f, o.kx! / l * 120, o.ky! / l * 120); } break;
            }
        }
        if (f.hp <= 0) this.fall(f);
    }

    /** A party member drops to zero health. The run only ends once everybody is down. */
    private fall(f: Player) {
        f.hp = 0; f.downed = true;
        for (const k of ['burnTimer', 'poisonTimer', 'slowTimer', 'rootTimer', 'fearTimer', 'blindTimer', 'weakenTimer', 'bladeTimer', 'swingTime'] as const) f[k] = 0;
        this.fx.spray(f.x, f.y, '#d43a3a', 30, 260); this.fx.kick(18);
        this.log(`${f.name} has fallen!`);
        const standing = this.roster.filter(c => !c.downed);
        if (!standing.length) { this.gameOver(); return; }
        this.ui.toast(`${f.name} has fallen! Revive them.`);
        if (f === this.player) this.controlCharacter(standing.reduce((a, b) => Math.hypot(a.x - f.x, a.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
    }
    private gameOver() {
        this.isGameOver = true; audio.play('death'); audio.intensity = 0;
        this.log('You have been eviscerated...');
        this.updateRecords(); this.ui.showDeath();
    }
    private updateRecords() {
        if (this.isSandbox) return;
        const r = loadRecords();
        saveRecords({ depth: Math.max(r.depth, this.currentDepth), kills: Math.max(r.kills, this.run.kills), victories: r.victories });
    }

    // ── Monsters ───────────────────────────────────────────────────────────
    private bloodColor(e: Entity) { return ({ Slime: '#2ecc71', Skeleton: '#e8e2d0', 'Animated Tome': '#e8dcc0', 'Scrap Drone': '#ffb060', 'Clockwork Soldier': '#ffb060', 'Fire Elemental': '#ff9a3a', 'Frost Golem': '#bfe6ff', 'Gold Golem': '#ffd75a' } as Record<string, string>)[e.enemyType!] || (e.boss !== undefined ? e.baseColor! : '#c0392b'); }
    wake(e: Entity) {
        if (e.awake) return;
        e.awake = true;
        if (e.boss !== undefined) {
            const b = BOSSES[e.boss];
            audio.play('roar'); this.fx.kick(16); this.log(`${b.name}, ${b.title}: ${b.intro}`); this.ui.toast(`${b.name}, ${b.title}`, 'boss');
            return;
        }
        // The rest of the pack hears it.
        this.foes.forEach(o => { if (!o.awake && !o.disguised && o.boss === undefined && Math.hypot(o.x - e.x, o.y - e.y) < 230) o.awake = true; });
    }
    wakeMimic(e: Entity) {
        if (!e.disguised) return;
        e.disguised = false; e.awake = true; e.attackCd = 0.35;
        this.fx.spray(e.x, e.y, '#e67e22', 18); this.fx.kick(8); audio.play('roar', 0.5);
        this.fx.text(e.x, e.y, 'MIMIC!', '#ff7a3a', 24, 80);
    }
    summon(by: Entity, eType: string, n: number) {
        for (let i = 0; i < n; i++) {
            const a = i / n * Math.PI * 2 + Math.random(), s = this.level.freeSpot(by.x + Math.cos(a) * 110, by.y + Math.sin(a) * 110);
            const m = this.level.makeEnemy(s.x, s.y, eType);
            Object.assign(m, { hp: m.hp! * 0.5, maxHp: m.maxHp! * 0.5, awake: true, summoned: true, disguised: false });
            this.level.entities.push(m); this.fx.spray(s.x, s.y, '#b98bff', 16);
        }
    }
    enchant(e: Entity) {
        if (e.boss !== undefined) { this.fx.text(e.x, e.y, 'RESISTED', '#fff', 16); return; }
        this.level.entities.forEach(o => { if (o.type === 'enchanted_ally') o.dead = true; });
        Object.assign(e, { type: 'enchanted_ally', disguised: false, windup: 0, charge: 0, hp: Math.max(e.hp!, e.maxHp! * 0.6), attackCd: 0.5 });
        if (e.carriesKey) { e.carriesKey = false; this.drop(e.x, e.y, { ...ITEM_POOL['vault_key'] }); }
        this.fx.burst('heal_burst', e.x, e.y, '#e056fd', 0.8); audio.play('holy');
        this.log(`${e.enemyType} is now fighting for you!`);
    }

    kill(e: Entity, melee: boolean) {
        if (e.dead) return;
        e.dead = true; e.hp = 0;
        const { level, fx } = this, boss = e.boss !== undefined, def = ENEMY_DB[e.enemyType!] || ENEMY_DB['Skeleton'], d = this.currentDepth;
        this.run.kills++;
        fx.spray(e.x, e.y, this.bloodColor(e), boss ? 60 : 20, boss ? 420 : 230);
        fx.burst('soul', e.x, e.y, e.baseColor || '#fff', 0.7);
        level.decals.push({ x: e.x, y: e.y, r: 20 * (e.size || 1), color: this.bloodColor(e), rot: Math.random() * 6 });
        if (level.decals.length > 90) level.decals.shift();
        audio.play('kill'); this.hitstop = Math.max(this.hitstop, boss ? 0.35 : 0.035);
        this.log(`${e.elite ? e.elite[0].toUpperCase() + e.elite.slice(1) + ' ' : ''}${e.enemyType} vanquished.`);
        this.trackQuest('kill', (def.quest || e.enemyType!).toLowerCase());
        if (melee) this.trackQuest('melee');

        const xp = Math.round((e.summoned || e.isSmall ? 30 : 110) * (def.xp || 1) * (e.elite ? 2 : 1) * (boss ? 10 : 1) * (1 + d * 0.05));
        this.roster.forEach(c => c.gainXp(xp, this));
        fx.text(e.x, e.y, `+${xp} XP`, '#9fc6ff', 13, 95);

        if (e.enemyType === 'Slime' && !e.isSmall) for (const s of [-1, 1]) {
            const m = level.makeEnemy(e.x, e.y, 'Slime'); level.move(m, s * 30, -s * 30);
            Object.assign(m, { isSmall: true, awake: true, hp: e.maxHp! / 3, maxHp: e.maxHp! / 3 }); level.entities.push(m);
        }
        if (e.enemyType === 'Zombie' && !e.risen && Math.random() < 0.4) {
            this.log('The zombie twitches... it may rise again!');
            fx.after(4.5, () => {
                const m = level.makeEnemy(e.x, e.y, 'Zombie'); Object.assign(m, { hp: e.maxHp! * 0.4, maxHp: e.maxHp, risen: true, awake: true });
                level.entities.push(m); fx.spray(e.x, e.y, '#7bed9f', 20); this.log('A zombie has reanimated!'); audio.play('dark', 0.6);
            });
        }
        if (e.elite === 'volatile') fx.warn({ x: e.x, y: e.y, r: 130, life: 0.9, color: '#ffa132', fire: () => { fx.burst('explosion', e.x, e.y, '#ffa132', 0.5, { r: 150 }); fx.kick(9); audio.play('boom'); this.friends.forEach(f => { if (Math.hypot(f.x - e.x, f.y - e.y) < 130) this.damageFriend(f, null, floorDmg(d) * 2, {}); }); } });

        // Spoils
        if (!e.summoned) {
            let g = (8 + Math.random() * 16) * (1 + d * 0.2) * Math.sqrt(def.gold || 1) * (e.elite ? 2.5 : 1) * (boss ? 14 : 1) * (e.isSmall ? 0.4 : 1);
            if (e.midasTimer > 0) g *= 4;
            const piles = boss ? 7 : e.midasTimer > 0 ? 3 : 1;
            for (let i = 0; i < piles; i++) this.drop(e.x, e.y, goldPile(Math.max(1, Math.round(g / piles))), 26 + i * 14);
            const loot: Item[] = [];
            if (boss) loot.push(...getRandomLoot(d + 2, 1100 + d * 130, 3, false, 1), getRandomSpellbook());
            else if (e.elite) loot.push(...getRandomLoot(d, 350 + d * 80, 1, false, 1));
            else if (!e.isSmall && Math.random() < 0.24) loot.push(...getRandomLoot(d, 170 + d * 60, 1));
            if (!e.isSmall && Math.random() < (boss ? 1 : 0.12)) loot.push({ ...ITEM_POOL['health_potion'] });
            if (e.carriesKey) { this.drop(e.x, e.y, { ...ITEM_POOL['vault_key'] }, 40); this.log('The enemy carried a gleaming key!'); }
            if (loot.length) level.entities.push({ x: e.x, y: e.y, type: 'chest', isCorpse: true, isSpecial: boss, inventory: loot, dead: false });
        }
        if (boss) this.bossDefeated(e);
    }
    private bossDefeated(e: Entity) {
        this.level.bossAlive = false; this.run.bosses++; this.skillPoints += 2;
        this.fx.kick(26); audio.play('victory'); this.trackQuest('boss');
        this.level.entities.forEach(o => { if (o.type === 'enemy' && o.summoned) this.fx.after(Math.random(), () => this.kill(o, false)); });
        this.log(`${e.enemyType} is slain! The way down opens. (+2 Skill Points)`);
        this.ui.toast(`${e.enemyType} is slain`, 'boss');
        if (this.currentDepth === FINAL_DEPTH && !this.won) {
            this.won = true;
            if (!this.isSandbox) { const r = loadRecords(); saveRecords({ ...r, victories: r.victories + 1 }); }
            this.fx.after(2.5, () => this.ui.showVictory());
        }
    }
    private breakBarrel(e: Entity) {
        if (e.dead) return;
        e.dead = true; const { fx } = this;
        if (e.explosive) {
            fx.warn({ x: e.x, y: e.y, r: 140, life: 0.3, color: '#ff7a3a', fire: () => {
                fx.burst('explosion', e.x, e.y, '#ff8a3a', 0.5, { r: 170 }); fx.spray(e.x, e.y, '#ffb35a', 26, 340); fx.kick(12); audio.play('boom');
                this.targets().forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 150) { this.damageEnemy(o, 60 + this.currentDepth * 28, { color: '#ffb35a', by: e, knock: 90 }); this.applyEffect(o, 'burn', 60); } });
                this.friends.forEach(f => { if (Math.hypot(f.x - e.x, f.y - e.y) < 120) this.damageFriend(f, e, floorDmg(this.currentDepth) * 1.6, { kx: f.x - e.x, ky: f.y - e.y, knock: 90 }); });
            } });
            return;
        }
        fx.spray(e.x, e.y, '#a9753f', 14, 210, { glow: false }); audio.play('break');
        const r = Math.random();
        if (r < 0.42) this.drop(e.x, e.y, goldPile(Math.round((4 + Math.random() * 12) * (1 + this.currentDepth * 0.25))));
        else if (r < 0.52) this.drop(e.x, e.y, { ...ITEM_POOL['health_potion'] });
    }
    drop(x: number, y: number, item: Item, spread = 20) {
        const a = Math.random() * Math.PI * 2, e: Entity = { x, y, type: 'item_drop', item, dead: false };
        this.level.move(e, Math.cos(a) * spread, Math.sin(a) * spread, 10);
        this.level.entities.push(e);
    }
    shoot(x: number, y: number, angle: number, type: string, owner: any, dmg: number, color: string, shape = 'circle', effect?: string, opt: ShotOptions = {}) {
        const p = new Projectile(x, y, angle, type, owner, dmg, color, shape, effect, opt);
        this.projectiles.push(p); return p;
    }

    // ── Interaction ────────────────────────────────────────────────────────
    private updatePrompt() {
        const p = this.player; this.prompt = null; let best = 118;
        const offer = (x: number, y: number, label: string, run: () => void, bias = 0) => { const d = Math.hypot(p.x - x, p.y - y) + bias; if (d < best) { best = d; this.prompt = { x, y, label, run }; } };
        for (const c of this.roster) if (c.downed) offer(c.x, c.y, `Revive ${c.name}`, () => this.revive(c), -40);
        for (const e of this.level.entities) {
            if (e.dead || e.used || (e.type === 'stairs-down' && this.boss) || Math.abs(e.x - p.x) > 130 || Math.abs(e.y - p.y) > 130 || !INTERACTIVE.includes(e.type)) continue;
            offer(e.x, e.y, this.promptLabel(e), () => this.interact(e), e.isCorpse ? 10 : 0);
        }
        const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
        for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (this.level.inBounds(x, y) && this.level.tiles[y][x] === DOOR) offer((x + 0.5) * TILE, (y + 0.5) * TILE, 'Unlock vault', () => this.unlock(x, y));
    }
    private promptLabel(e: Entity) {
        switch (e.type) {
            case 'npc': return 'Talk';
            case 'recruitable_npc': return `Speak with ${e.name}`;
            case 'stairs-down': return this.level.bossAlive ? 'Sealed by the guardian' : `Descend to floor ${this.currentDepth + 1}`;
            case 'stairs-up': return `Climb to floor ${this.currentDepth - 1}`;
            case 'shrine': return 'Pray at the shrine';
            case 'fountain': return 'Drink from the fountain';
            default: return e.isCorpse ? 'Loot remains' : e.isSpecial ? 'Open vault chest' : 'Open chest';
        }
    }
    /** Right-click: use whatever is under the cursor, if it is close enough. */
    interactAt(x: number, y: number) {
        const p = this.player, tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
        if (this.level.inBounds(tx, ty) && this.level.tiles[ty][tx] === DOOR && Math.hypot(p.x - x, p.y - y) < 170) { this.unlock(tx, ty); return; }
        const c = this.roster.find(r => r.downed && Math.hypot(r.x - x, r.y - y) < 60);
        if (c && Math.hypot(p.x - c.x, p.y - c.y) < 170) { this.revive(c); return; }
        let best: Entity | null = null, min = 75;
        for (const e of this.level.entities) { if (e.dead || !(INTERACTIVE.includes(e.type) || e.disguised)) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < min) { min = d; best = e; } }
        if (best && Math.hypot(p.x - best.x, p.y - best.y) < 180) this.interact(best);
    }
    private unlock(tx: number, ty: number) {
        const owner = this.roster.find(c => c.inventory.some(it => it?.type === 'key'));
        if (!owner) { this.log('This door is locked. You need a key.'); audio.play('deny'); return; }
        owner.inventory[owner.inventory.findIndex(it => it?.type === 'key')] = null;
        this.level.tiles[ty][tx] = OPEN_DOOR; this.level.invalidate();
        this.log('Door unlocked!'); this.ui.toast('Vault opened'); audio.play('door'); this.fx.kick(5);
        this.fx.spray((tx + 0.5) * TILE, (ty + 0.5) * TILE, '#ffd75a', 24);
    }
    private revive(c: Player) {
        c.downed = false; c.hp = c.maxHp * 0.4; c.invuln = 1;
        this.fx.burst('heal_burst', c.x, c.y, '#ffe9a0', 0.9); audio.play('heal'); this.log(`${c.name} is back on their feet!`);
    }
    interact(e: Entity) {
        if (e.dead || e.used) return;
        if (e.disguised) { this.wakeMimic(e); return; }
        switch (e.type) {
            case 'stairs-down': if (this.level.bossAlive) { this.log('The stairs are sealed while the guardian lives.'); audio.play('deny'); } else this.enterLevel(this.currentDepth + 1, true); break;
            case 'stairs-up': this.enterLevel(this.currentDepth - 1, false); break;
            case 'fountain':
                e.used = true; this.roster.forEach(c => { if (c.downed) this.revive(c); c.heal(c.maxHp, this); c.burnTimer = c.poisonTimer = 0; });
                this.fx.burst('heal_burst', e.x, e.y, '#7fe3ff', 1); audio.play('heal'); this.log('Cool water washes your wounds away.'); break;
            case 'shrine': this.openShrine(e); break;
            case 'chest':
                if (!e.opened) { e.opened = true; if (!e.isCorpse) { audio.play('door', 0.6); this.fx.spray(e.x, e.y, '#ffd75a', 16); this.trackQuest('loot'); } }
                this.ui.openLoot(e); break;
            case 'npc': this.ui.openMerchant(e); break;
            case 'recruitable_npc': this.ui.openRecruit(e); break;
        }
    }
    private openShrine(e: Entity) {
        const p = this.player, done = (msg: string) => { e.used = true; this.log(msg); this.ui.toast(msg); audio.play('holy'); this.fx.burst('level', p.x, p.y, '#ffe9a0', 1); };
        const boons = [
            { label: '❤️ Vitality: +25 maximum health', run: () => { p.baseMaxHp += 25; p.heal(p.maxHp, this); done('The shrine makes you hardier'); } },
            { label: '🌟 Insight: +1 skill point', run: () => { this.skillPoints++; done('Insight floods your mind'); } },
            { label: '💰 Fortune: a purse of gold', run: () => { const g = 120 + this.currentDepth * 60; this.gold += g; this.run.gold += g; done(`The shrine grants ${g} gold`); } },
            { label: '⚔️ Relic: a powerful item', run: () => { const it = getRandomLoot(this.currentDepth + 2, 600 + this.currentDepth * 110, 1, false, 1)[0]; this.drop(p.x, p.y, it, 40); done(`The shrine offers ${it.name}`); } },
            { label: '🩸 Blood pact: lose half your health, gain 2 skill points', run: () => { p.hp = Math.max(1, p.hp / 2); this.skillPoints += 2; this.fx.spray(p.x, p.y, '#d43a3a', 24); done('The pact is sealed in blood'); } },
        ];
        const offer = boons.sort(() => Math.random() - 0.5).slice(0, 3);
        this.ui.openChoice(e, '✨ AN ANCIENT SHRINE ✨', 'Whispers rise from the stone. It will grant a single boon.', offer);
    }

    // ── Party ──────────────────────────────────────────────────────────────
    private rollCompanion() {
        const names = COMPANION_NAMES.filter(n => !this.usedNames.has(n)); if (!names.length) return null;
        const name = pick(names), t = pick(COMPANION_TEMPLATES), gear = starterGear(t.role);
        this.usedNames.add(name);
        return { type: 'recruitable_npc', name, role: t.role, icon: t.icon, story: t.story, hp: t.hp, maxHp: t.hp, damage: t.damage, color: t.color, dead: false, ...gear };
    }
    recruit(e: Entity) {
        if (this.party.length >= 3) { this.log('Your party is full! (Max 3)'); audio.play('deny'); return false; }
        const c = Player.companion(e, Math.max(1, this.hero.level));
        this.party.push(c); e.dead = true;
        this.fx.burst('heal_burst', c.x, c.y, c.color, 0.9); audio.play('quest');
        this.log(`${c.name} joined your party!`); this.ui.toast(`${c.name} joins you`);
        return true;
    }
    controlCharacter(c: Player) {
        if (c === this.player || this.isGameOver) return;
        if (c.downed) { this.log(`${c.name} is down. Reach them to help.`); audio.play('deny'); return; }
        this.player = c; this.fx.burst('shield_burst', c.x, c.y, c.displayColor(), 0.5); audio.play('ui');
        this.log(`You now control ${c.name}.`); this.ui.refresh();
    }
    private cycleCharacter() {
        const up = this.roster.filter(c => !c.downed);
        if (up.length > 1) this.controlCharacter(up[(up.indexOf(this.player) + 1) % up.length]);
    }

    // ── Floors ─────────────────────────────────────────────────────────────
    enterLevel(d: number, down: boolean) {
        if (d < 1) return;
        this.currentDepth = d;
        if (!this.levels.has(d)) this.levels.set(d, new Level(d, { sandbox: this.isSandbox, companion: () => this.rollCompanion() }));
        const level = this.level = this.levels.get(d)!;
        if (this.isSandbox && d === 1) level.spawnGodMerchant();
        this.projectiles = []; this.fields = []; this.portals = []; this.portalMark = null; this.fx.clear();
        const from = level.entities.find(e => e.type === (down ? 'stairs-up' : 'stairs-down'));
        const at = level.freeSpot(from ? from.x + 70 : level.spawnX, from ? from.y + 40 : level.spawnY);
        this.roster.forEach((c, i) => {
            if (c.downed) { c.downed = false; c.hp = c.maxHp * 0.3; }
            const s = c === this.player ? at : level.freeSpot(at.x + Math.cos(i * 2) * 46, at.y + Math.sin(i * 2) * 46);
            c.x = s.x; c.y = s.y; c.invuln = 1.2;
        });
        level.invalidate(); level.updateFog(at.x, at.y); level.updateFlow(at.x, at.y);
        this.cam = { x: at.x, y: at.y };
        this.trackQuest('depth', undefined, d);
        this.refreshLists();
        const biome = level.biomeAt(at.x, at.y).name;
        this.log(`Floor ${d}: ${biome}`); this.ui.toast(`Floor ${d}`, 'big', biome);
        if (level.bossAlive) this.log('Something vast stirs on this floor...');
        audio.play('stairs'); this.updateRecords(); this.save();
    }

    // ── Gold and quests ────────────────────────────────────────────────────
    addGold(n: number) {
        n = Math.round(n * (1 + this.player.stats.gold / 100));
        this.gold += n; this.run.gold += n; this.trackQuest('gold', undefined, n);
        this.fx.text(this.player.x, this.player.y, `+${n} gold`, '#ffd75a', 15); audio.play('coin');
    }
    generateQuest() {
        // Only offer hunts for monsters that can actually be found.
        const here = new Set(this.level.entities.filter(e => e.type === 'enemy' && e.boss === undefined).map(e => (ENEMY_DB[e.enemyType!]?.quest || e.enemyType!).toLowerCase()));
        const pool = QUEST_POOL.filter(q => q.id !== this.quest?.id && (q.type !== 'kill' || here.has(q.targetId!)) && (q.type !== 'boss' || this.currentDepth > 1));
        const t = pick(pool), scale = 1 + Math.floor(this.currentDepth / 3);
        const target = t.type === 'depth' ? this.currentDepth + 2 : t.type === 'boss' ? 1 : t.target * scale;
        this.quest = { ...t, target, progress: t.type === 'depth' ? this.currentDepth : 0, completed: false, reward: t.type === 'depth' || t.type === 'boss' ? t.reward : t.reward * Math.min(scale, 3), desc: t.desc.replace('#', String(target)) };
        this.log(`New Quest: ${this.quest.name}`);
    }
    trackQuest(type: Quest['type'], targetId?: string, amount = 1) {
        const q = this.quest;
        if (!q || q.completed || q.type !== type || (q.targetId && q.targetId !== targetId)) return;
        q.progress = Math.min(q.target, type === 'depth' ? Math.max(q.progress, amount) : q.progress + amount);
        if (q.progress < q.target) return;
        q.completed = true; audio.play('quest');
        this.log(`Quest Complete: ${q.name}! Visit a merchant for your reward.`); this.ui.toast(`Quest complete: ${q.name}`);
    }
    claimQuest() {
        if (!this.quest?.completed) return;
        this.skillPoints += this.quest.reward; this.log(`Claimed ${this.quest.reward} Skill Points!`); audio.play('level');
        this.generateQuest();
    }
    get rerollCost() { return 100 * this.currentDepth; }
    rerollQuest() {
        if (this.gold < this.rerollCost) { this.log('Not enough gold to reroll quest!'); audio.play('deny'); return; }
        this.gold -= this.rerollCost; this.generateQuest(); audio.play('coin');
    }

    // ── Messages and saving ────────────────────────────────────────────────
    log(m: string) { this.messageLog.push(m); if (this.messageLog.length > 40) this.messageLog.shift(); this.ui.logDirty = true; }
    toast(m: string, kind = '') { this.ui.toast(m, kind); }
    serialize() {
        return {
            version: SAVE_VERSION, savedAt: Date.now(), sandbox: this.isSandbox, currentDepth: this.currentDepth, gold: this.gold, skillPoints: this.skillPoints, quest: this.quest,
            hero: this.hero.serialize(), party: this.party.map(p => p.serialize()), controlled: this.roster.indexOf(this.player),
            run: this.run, won: this.won, usedNames: [...this.usedNames], levels: [...this.levels.values()].map(l => l.serialize())
        };
    }
    /** Sandbox runs never touch the saved adventure. */
    save() { if (this.isGameOver || this.isSandbox || !this.quest) return false; const ok = writeSave(this.serialize()); if (!ok) this.log('Could not save: browser storage is full or blocked.'); return ok; }
}
