import { witnessMark } from './cases';
import * as kitchen from './kitchen';
import * as pets from './pets';
import { tieRope } from './giant';
import { deliver, postman } from './letters';
import { openWriting } from '../ui/Letters';
import { COMPANION_NAMES, COMPANION_TEMPLATES } from '../data/companions';
import { getRandomLoot, getRandomSpellbook, goldPile, ITEM_POOL, legendaryDrop, lootMood } from '../data/items';
import { QUEST_POOL } from '../data/quests';
import type { Item, Quest } from '../data/types';
import { ACHIEVEMENTS } from '../data/achievements';
import { CLASSES, TWISTS, type Difficulty } from '../data/classes';
import { briefMedal } from './brief';
import { BOSSES, ENEMY_DB, FINAL_DEPTH, floorDmg, pace, setPace } from '../data/world';
import { PATH_KINDS, pathsTo, type Path } from '../data/paths';
import { seasonOf, WEATHERS } from '../data/weather';
import { submit } from '../net/board';
import { scoreOf } from '../net/score';
import { UI } from '../ui/UI';
import { PadMenu } from '../ui/PadMenu';
import { updateChampion, updateCompanion, updateEnemy, updateSummon } from './ai';
import { audio } from './Audio';
import { loadBinds, saveBinds } from './binds';
import { salvage } from './craft';
import { ripe } from './evolve';
import { askRiddle, openCrack, readMural, touchRune, turnMirror } from './puzzles';
import { newSky, updateSky, wet } from './sky';
import * as glide from './glide';
import type { Folk, House } from './profile';
import * as errands from './errands';
import * as rivals from './rivals';
import * as ending from './ending';
import { gearFor, toLevel, type Floor } from './floorcode';
import { LAST_BOSS } from '../data/endings';
import { SONGS, songOfBoss } from '../data/music';
import { rivalById } from '../data/rivals';
import { STEEDS } from '../data/steeds';
import * as haven from './town';
import { thingLabel, useThing, type Mini } from './things';
import type { Entity } from './entity';
import { castLine, stopFishing, updateFishing, type Fishing } from './fishing';
import { guestLine, leaveHome, USES, useFurniture } from './home';
import { catchFall, endLesson, startLesson, STEPS, updateLesson, type Lesson } from './lesson';
import { endRace, openCourses, type Race } from './races';
import { bellSaves, lightBeacon, openGate, pullLever, takeHoard, wakeOutside } from './ruins';
import { askSkipper, updateCarry, type Carry } from './skipper';
import { nextTip } from '../data/tips';
import { furnitureById } from '../data/home';
import { SKIPPER } from '../data/isles';
import type { FieldEffect } from './FieldEffect';
import { deedKill, endTurn, guarded, planLine, updateDepths, type Turn } from './depths';
import { PLANS } from '../data/depths';
import * as journey from './journey';
import { BTN, Pads } from './Pads';
import { onHit, onKill, onLethal, react, scaleHit } from './powers';
import { type Kitchen, type Nest, profile, saveProfile, type DailyInfo } from './profile';
import { newSeed, rnd, seeded } from './rng';
import { applyRules, difficultyOf, rules } from './rules';
import { Fx } from './Fx';
import { InputHandler, isTyping } from './Input';
import { clamp, isoX, isoY, pick, TILE, unIso } from './iso';
import { CRACKED, DOOR, Level, OPEN_DOOR, starterGear } from './Level';
import { Player, type Controls } from './Player';
import type { Portal } from './Portal';
import { Projectile, type ShotOptions } from './Projectile';
import { Renderer } from './Renderer';
import { clearSave, loadRecords, loadSettings, SAVE_VERSION, saveRecords, writeSave, type Slot } from './save';

export interface GameOptions { sandbox?: boolean; color?: string; name?: string; save?: any; classId?: string; difficulty?: string; familiar?: string | null; daily?: DailyInfo; /** Six small floors, for when there is somewhere to be. */ brief?: boolean; seed?: string; /** Which picture in the gallery this is. */ hung?: string; /** A floor somebody drew in the editor. */ custom?: Floor; /** Start on the first stair, with Glim. */ lesson?: boolean; }
export interface HitOptions {
    spell?: boolean; melee?: boolean; ranged?: boolean; dot?: boolean; quiet?: boolean; /** Dealt by a power, which cannot set off more powers. */ proc?: boolean;
    by?: any; color?: string; knock?: number; angle?: number;
}
const INTERACTIVE = ['npc', 'recruitable_npc', 'chest', 'stairs-down', 'stairs-up', 'shrine', 'fountain', 'well', 'rift', 'rift-home', 'relic', 'rune', 'mural', 'mirror', 'face', 'waystone', 'building', 'folk', 'statue', 'updraft', 'wild', 'champion', 'keepsake', 'last-door', 'prize', 'sign', 'jetty', 'skipper', 'windpost', 'gate', 'beacon', 'lever', 'hoard', 'furniture', 'way-out', 'thing'];

export class Game {
    readonly ctx: CanvasRenderingContext2D;
    readonly input: InputHandler; readonly fx = new Fx(); readonly ui: UI; readonly renderer: Renderer;
    keyBinds = loadBinds();

    level!: Level; levels = new Map<number, Level>(); currentDepth = 1;
    /** The character you are controlling right now. */
    player: Player; hero: Player; party: Player[] = [];
    gold = 50; skillPoints = 0; quest: Quest | null = null;
    isSandbox: boolean; /** Set while playing a floor from the editor. Nothing that happens there is remembered. */ readonly custom: Floor | null; /** Where in the gallery it hangs, if that is where it came from. */ readonly hung: string | null;
    /** Free shopping. */
/** The floor itself, when a guardian has turned it over. */ turn: Turn | null = null; /** Ways to wherever somebody is walking their rounds. */ beats = new Map<number, Int16Array>();
    get rich() { return this.isSandbox && !this.custom; }

    projectiles: Projectile[] = []; fields: FieldEffect[] = []; portals: Portal[] = [];
    portalMark: { x: number; y: number } | null = null;
    /** Rebuilt every frame: everyone on your side, every living monster, and everything you can hit. */
    friends: any[] = []; foes: Entity[] = []; private hittable: Entity[] = [];

    cam = { x: 0, y: 0 }; zoom = 1; userZoom = 1; private baseZoom = 1; width = 0; height = 0;
    time = 0; hitstop = 0; isGameOver = false; won = false;
    run = { kills: 0, gold: 0, time: 0, bosses: 0, embers: 0, /** Whether the Quiet Bell has rung. */ bell: 0 };
    /** How this run was set up. */
    difficulty: Difficulty; twists: string[] = []; daily: DailyInfo | null = null; seed: string; slot: Slot = 'saga'; /** The fifteen-minute adventure. */ brief = false;
    /** Closed to everybody from home: no town, no rivals, no giants. */ get shut() { return !!this.daily || !!this.custom || this.brief; }
    /** Boons waiting to be chosen, rerolls left, and the deepest floor that has already paid out. */
    pendingBoons = 0; rerolls = 0; deepest = 0;
    /** Set while you are in Lanternrest: where the dungeon is waiting. */
    town: { home: Level; x: number; y: number } | null = null; townLevel: Level | null = null; townKey = ''; /** Which guardian each town gift was last claimed after. */ townUsed: Record<string, number> = {};
    /** Monster parts. The daily dungeon has its own pouch, so everyone starts it empty. */
    private pouch: Record<string, number> = {}; get parts() { return this.daily || this.isSandbox ? this.pouch : profile.parts; }
    /** The other adventurer in this run, whether the last door has been opened, and what the sandbox lends you. */
    rival: rivals.RivalRun | null = null; ended = false; lentMount = 'fox'; lentFolk: Folk[] | null = null; private mood = 'crypt';
    /** Whatever you are in the middle of up there. */
    fishing: Fishing | null = null; race: Race | null = null; carry: Carry | null = null; lesson: Lesson | null = null;
    /** Indoors: the door you came in by, the song you chose, the piece in your hands, and the house the sandbox lends you. */
    homeDoor: { x: number; y: number } | null = null; homeSong: string | null = null; ghost: { id: string; tx: number; ty: number; w: number; h: number; flip: boolean; flat: boolean; ok: boolean } | null = null; lentHouse: House | null = null; lentKitchen: Kitchen | null = null; lentNest: Nest | null = null;
    /** What everybody had for lunch, and who is trotting along behind you. */
    meal: string | null = null; buddy: pets.Buddy | null = null;
    private advice = loadSettings().tips; private adviceWait = 6; setAdvice(on: boolean) { this.advice = on; }
    /** Abilities you asked to decide about later. */
    evoLater = new Set<string>(); readonly sky = newSky();
    trial: journey.Trial | null = null; /** A game, a shift, a voyage or a climb: anything with rules of its own. */ mini: Mini | null = null; pet: journey.Pet | null = null;
    /** Player two, when a friend has picked up a second controller. */
    second: Player | null = null; readonly pads = new Pads(); private menuPad: PadMenu; usingPad = false;
    /** The monster your companions were told to bring down first. */
    focus: Entity | null = null;
    slowmo = 0; inFight = false; private slow = 0; private banter = 30; private starfall = 4; photo = false;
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
        this.custom = opts.custom || null; this.hung = opts.hung || null; this.isSandbox = opts.save ? opts.save.sandbox : !!opts.sandbox || !!opts.custom; audio.onSong = id => { if (!profile.songs.includes(id)) profile.songs.push(id); };
        this.daily = opts.save ? opts.save.daily || null : opts.daily || null; if (this.daily) { this.slot = 'daily'; this.twists = this.daily.twists; }
        this.brief = opts.save ? !!opts.save.brief : !!opts.brief; setPace(this.brief); lootMood.haste = pace.loot; if (this.brief) this.slot = 'brief';
        this.difficulty = difficultyOf(this.daily ? 'normal' : opts.save ? opts.save.difficulty : opts.difficulty);
        this.seed = this.daily?.seed || opts.save?.seed || opts.seed || newSeed();
        (window as any).game = this;
        this.renderer = new Renderer(this);
        this.ui = new UI(this); this.menuPad = new PadMenu();
        this.resize();
        window.addEventListener('resize', () => this.resize());

        if (opts.save) {
            const s = opts.save;
            this.hero = Player.deserialize(s.hero); this.party = s.party.map(Player.deserialize);
            this.player = [this.hero, ...this.party][s.controlled] || this.hero;
            this.gold = s.gold; this.skillPoints = s.skillPoints; this.quest = s.quest; this.run = { ...this.run, ...s.run }; this.won = s.won;
            this.pendingBoons = s.pendingBoons || 0; this.rerolls = s.rerolls || 0; this.deepest = s.deepest || s.currentDepth; this.time = this.run.time;
            this.usedNames = new Set(s.usedNames); this.currentDepth = s.currentDepth;
            for (const l of s.levels) this.levels.set(l.depth, Level.deserialize(l));
            this.pouch = s.pouch || {}; this.townUsed = s.townUsed || {}; this.meal = s.meal || null; if (!this.shut) this.levels.forEach(haven.placeWaystone);
            this.rival = s.rival || rivals.pickRival(this); this.ended = !!s.ended; const end = this.levels.get(FINAL_DEPTH); if (end) ending.placeDoor(this, end);
            this.level = this.levels.get(this.currentDepth)!; this.floorRules();
            this.log('Your saga continues...');
        } else {
            this.hero = this.player = Player.hero(0, 0, opts.color || '#f39c12', opts.name || 'The Traveler', this.daily?.classId || opts.classId, this.daily ? {} : profile.perks, this.daily ? null : opts.familiar);
            if (!this.daily) { this.gold += 75 * (profile.perks.purse || 0); this.skillPoints += profile.perks.insight || 0; }
            this.rerolls = 1 + (this.daily ? 0 : profile.perks.foresight || 0); this.count('runs'); if (this.brief) { profile.brief.runs++; this.pendingBoons++; this.skillPoints += 2; this.hero.addItem({ ...ITEM_POOL['health_potion'] }); }
            this.log(`${CLASSES[this.hero.classId].icon} ${CLASSES[this.hero.classId].name}. ${CLASSES[this.hero.classId].story}`); this.log('You descend into the dark...');
            this.rival = rivals.pickRival(this); errands.startGifts(this); if (!this.isSandbox) profile.nest.pets.forEach(p => { p.fed = p.played = -1; });
            const taught = !!opts.lesson && !this.isSandbox && !this.daily; if (this.custom) this.enterCustom(this.custom); else if (taught) startLesson(this); else this.enterLevel(1, true);
            if (!this.custom && !taught) this.generateQuest(); this.save();
            if (this.rich) {
                this.gold = 999999; this.skillPoints = 99;
                this.log('SANDBOX MODE ACTIVE: Infinite items, free shopping, and 99 SP!');
            }
        }
        this.cam = { x: this.player.x, y: this.player.y };
        postman(this); this.refreshLists(); this.updateMood(); this.pet = journey.newPet(this.hero); this.buddy = pets.newBuddy(this); kitchen.reseason(this);
        this.level.updateFog(this.player.x, this.player.y);
        // Once somebody lives in Lanternrest, that is where you wake up.
        if (opts.save?.town) { [this.player.x, this.player.y] = opts.save.town; haven.visitTown(this, true); } else if (!opts.save && !this.shut && !this.isSandbox && !this.lesson && profile.folk.length) haven.visitTown(this);
        this.bindKeys();
        window.addEventListener('pagehide', () => { if (this.isSafe()) this.save(); });
    }

    // ── Setup ──────────────────────────────────────────────────────────────
    private resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, this.crisp);
        this.width = window.innerWidth; this.height = window.innerHeight;
        this.canvas.width = Math.round(this.width * dpr); this.canvas.height = Math.round(this.height * dpr);
        this.setZoom(this.userZoom);
        this.renderer.resize(dpr);
    }
    setZoom(z: number) { this.userZoom = clamp(z, 0.7, 1.6); this.zoom = this.baseZoom = clamp(Math.min(this.width / 1280, this.height / 720), 0.75, 1.7) * this.userZoom; }

    private bindKeys() {
        this.canvas.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.userZoom * (e.deltaY > 0 ? 0.93 : 1.07)); }, { passive: false });
        window.addEventListener('keydown', e => {
            if (isTyping(e) || this.ui.isRebinding) return;
            const k = this.keyBinds;
            if (this.photo) { e.preventDefault(); if (e.code === 'Escape' || e.code === k.photo) this.togglePhoto(); else if (e.code === 'Enter' && !e.repeat) this.ui.savePhoto(); return; }
            if (e.code === 'Escape') { e.preventDefault(); if (this.ui.choosing) return; if (!this.ui.closeAll() && !(this.mini?.kind !== 'case' && this.stopSky())) this.ui.toggleMenu(); return; }
            if (Object.values(k).includes(e.code)) e.preventDefault();
            if (e.repeat || this.isGameOver || this.ui.choosing) return;
            if (e.code === k.inventory) this.ui.toggleInventory();
            else if (e.code === k.map) { if (this.level.indoors) this.ui.home.open(this); else this.ui.toggleMap(); }
            else if (e.code === k.skills) this.ui.toggleSkills();
            else if (e.code === k.party) this.ui.toggleParty();
            else if (e.code === k.chronicle) this.ui.toggleChronicle();
            else if (e.code === k.letter && !this.isPaused) openWriting(this);
            else if (e.code === k.photo) this.togglePhoto();
            else if (e.code === k.pause) this.setPause('manual', !this.pauses.has('manual'));
            else if (this.ui.tryBindKey(e.code)) return;
            else if (this.isPaused) return;
            else if (e.code === k.interact) { if (!this.ui.confirmLoot()) this.prompt?.run(); }
            else if (e.code === k.heal) this.player.quaff('health_potion', this);
            else if (e.code === k.mana) this.player.quaff('mana_potion', this);
            else if (e.code === k.swap) this.cycleCharacter();
            else if (e.code === k.hold) this.toggleHold();
            else if (e.code === k.focus) this.callFocus();
            else if (e.code === k.mount) glide.rideKey(this);
        });
    }
    /** Gives up on whatever is going on in the sky. */
    stopSky() { if (this.mini?.stop) { this.mini.stop(this); audio.play('ui'); return true; } if (this.race) { endRace(this); audio.play('ui'); return true; } if (this.fishing) { stopFishing(this); return true; } return false; }
    setKeyBind(action: string, code: string) { this.keyBinds[action] = code; saveBinds(this.keyBinds); }

    get isPaused() { return this.pauses.size > 0; }
    get manualPause() { return this.pauses.size === 1 && this.pauses.has('manual'); }
    setPause(reason: string, on: boolean) {
        if (on) this.pauses.add(reason); else this.pauses.delete(reason);
        this.input.consumeClick(); this.input.consumeClick(true); this.input.mouse.left = false;
    }

    /** If the machine struggles for a while, first draw fewer pixels, then drop the sky and mist. */
    private crisp = 2; private frames = 0; private spent = 0;
    private easeOff(dt: number) {
        if (this.isPaused || document.hidden) return; this.frames++; this.spent += dt; if (this.spent < 6) return;
        const fps = this.frames / this.spent; this.frames = this.spent = 0; if (fps > 26) return;
        if (this.crisp > 1 && window.devicePixelRatio > 1) { this.crisp = 1; this.resize(); }
        else if (this.renderer.fancy) { this.renderer.fancy = false; this.log('Sky and mist are off to keep things smooth. You can turn them back on in Settings.'); }
    }
    start() { this.lastTime = performance.now(); audio.startMusic(); requestAnimationFrame(t => this.loop(t)); }
    private loop(t: number) {
        requestAnimationFrame(n => this.loop(n));
        const dt = Math.max(0, Math.min((t - this.lastTime) / 1000, 0.05)); this.lastTime = t;
        this.readPads(dt); this.easeOff(dt);
        if (!this.isPaused && !this.isGameOver) this.update(dt); else if (this.photo) this.panPhoto(dt);
        this.renderer.draw(dt);
        this.ui.update(dt);
    }

    // ── World queries ──────────────────────────────────────────────────────
    radius(e: { size?: number; type?: string; isSmall?: boolean }) { return e.type === 'barrel' ? 20 : 25 * (e.size || 1) * (e.isSmall ? 0.65 : 1); }
    targets() { return this.hittable; }
    get roster() { return [this.hero, ...this.party]; }
    get boss() { return this.foes.find(e => e.boss !== undefined && e.awake) || null; }
    get allTwists() { return this.level?.omen && !this.twists.includes(this.level.omen) ? [...this.twists, this.level.omen] : this.twists; }
    /** One plain monster hit on this floor, before armor. */
    get floorHit() { return floorDmg(this.currentDepth) * rules.dmg; }
    /** You, and a friend if one has joined. */
    get humans() { return this.second && this.second !== this.player ? [this.player, this.second] : [this.player]; }
    isSafe() { return !this.isGameOver && !this.trial && !this.race && !this.mini && !(this.player.air > 0) && !this.foes.some(e => e.awake && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 800); }
    refreshLists() {
        const es = this.level.entities;
        this.foes = es.filter(e => e.type === 'enemy' && !e.dead);
        this.hittable = [...this.foes.filter(e => !e.under), ...es.filter(e => e.type === 'barrel' && !e.dead)];
        // In a duel, everyone else stays out of it.
        const duel = this.trial?.duel && !this.trial.done;
        this.friends = [this.player, ...this.roster.filter(p => p !== this.player && !p.downed && !duel), ...es.filter(e => (e.type === 'enchanted_ally' || e.type === 'mirror_image' || e.type === 'champion' && e.fighting && !e.down) && !e.dead)].filter(f => !f.downed);
    }
    screenToWorld(mx: number, my: number) { return unIso((mx - this.width / 2) / this.zoom + isoX(this.cam.x, this.cam.y), (my - this.height / 2) / this.zoom + isoY(this.cam.x, this.cam.y)); }

    // ── Main update ────────────────────────────────────────────────────────
    update(dt: number) {
        this.run.time += dt;
        if (this.hitstop > 0) { this.hitstop -= dt; dt *= 0.12; }
        if (this.slowmo > 0) { this.slowmo -= dt; dt *= 0.35; }
        this.time += dt;
        const { player: p, level, input } = this;
        this.refreshLists();
        input.mousePosWorld = this.ui.touch.active ? this.ui.touch.target() : this.screenToWorld(input.mouse.x, input.mouse.y);

        this.roster.forEach(c => c.tick(dt, this));
        if (this.isGameOver) return;
        const ctl = this.playerControls(); if (this.mini?.drive) this.mini.drive(this, dt, ctl); else if (this.fishing) updateFishing(this, this.fishing, dt, ctl); else if (!this.player.downed) this.player.control(dt, this, ctl);
        if (this.second && !this.second.downed && this.pads.second && !this.mini?.unseen) this.second.control(dt, this, this.pads.second.controls(this.second, this));
        if (this.level !== level) return; // Took the stairs.
        level.updateFog(this.player.x, this.player.y, this.player.blindTimer > 0 ? 3 : (level.weather === 'fog' ? 7 : 11) + errands.keenEyes(this) + (glide.hasPerk(this.player, 'light') ? 2 : 0), this.second && !this.second.downed ? this.second : undefined);
        if (!level.isAir(this.player.x, this.player.y)) level.updateFlow(this.player.x, this.player.y);
        if (!this.mini?.unseen && (!this.trial?.duel || this.trial.done)) this.roster.filter(c => c !== this.player && c !== this.second).forEach((c, i) => updateCompanion(c, dt, this, i));

        for (const e of [...level.entities]) {
            if (e.dead) continue;
            if (e.type === 'enemy') { if (Math.hypot(e.x - p.x, e.y - p.y) < 1500) updateEnemy(e, dt, this); }
            else if (e.type === 'enchanted_ally' || e.type === 'mirror_image') updateSummon(e, dt, this);
            else if (e.type === 'champion') { updateChampion(e, dt, this); rivals.checkTrouble(this, e); }
            else if (e.type === 'item_drop') this.updateDrop(e, dt);
            else if (e.type === 'spikes') this.updateSpikes(e, dt);
            if (this.isGameOver) return;
        }
        this.separate(); updateDepths(this, dt); journey.updateHazards(this); updateSky(this, this.sky, dt); if (this.town && !this.trial) haven.updateTown(this, dt);
        if (this.pet) journey.updatePet(this, this.pet, dt); if (this.level.indoors) pets.updateCritters(this, dt); else if (this.buddy && !this.mini?.alone) pets.updateBuddy(this, this.buddy, dt);
        if (this.carry) updateCarry(this, this.carry, dt); if (this.lesson) updateLesson(this, this.lesson, dt); else if (this.trial && !this.mini) journey.updateTrial(this, this.trial, dt); if (this.mini) this.mini.update(this, dt); if (this.level !== level) return; rivals.updateRace(this, dt);
        for (const list of [this.portals, this.fields, this.projectiles] as { update: (...a: any[]) => void }[][]) list.forEach(o => list === (this.portals as any) ? (o as Portal).update(dt, this.player, this) : o.update(dt, this));
        this.portals = this.portals.filter(o => o.life > 0);
        this.fields = this.fields.filter(o => o.life > 0);
        this.projectiles = this.projectiles.filter(o => !o.dead);
        this.fx.update(dt);
        level.entities = level.entities.filter(e => !e.dead);

        this.updatePrompt();
        this.ui.checkDistance();
        const lead = 0.09, m = input.mousePosWorld, f = 1 - Math.exp(-dt * 9);
        // With two players the camera sits between them and backs off as they spread out.
        const two = this.second && !this.second.downed && !this.player.downed ? this.second : null, cx = two ? (two.x + this.player.x) / 2 : this.player.x, cy = two ? (two.y + this.player.y) / 2 : this.player.y, apart = two ? Math.hypot(two.x - this.player.x, two.y - this.player.y) : 0;
        if (two && apart > 820) { const s = level.freeSpot(this.player.x + 40, this.player.y + 40); two.x = s.x; two.y = s.y; this.fx.spray(s.x, s.y, two.displayColor(), 20); audio.play('dash'); }
        const z = this.baseZoom * (1 - clamp((apart - 320) / 1500, 0, 0.3)) * (this.mini?.zoom || 1), look = this.mini?.look as { x: number; y: number } | undefined; this.zoom += (z - this.zoom) * f * 0.4;
        if (look) { this.cam.x += (look.x - this.cam.x) * f * 0.35; this.cam.y += (look.y - this.cam.y) * f * 0.35; return; }
        this.cam.x += (cx + (two ? 0 : clamp((m.x - this.player.x) * lead, -45, 45)) - this.cam.x) * f;
        this.cam.y += (cy + (two ? 0 : clamp((m.y - this.player.y) * lead, -45, 45)) - this.cam.y) * f;

        const danger = this.foes.some(e => e.awake && Math.hypot(e.x - p.x, e.y - p.y) < 620);
        const b = this.boss; audio.intensity = b ? b.hp! < b.maxHp! * 0.35 ? 3 : 2 : danger ? 1 : 0; this.inFight = danger || !!b; this.pickSong(); if (b && p.mounted) glide.dismount(this, p);
        if (this.focus?.dead) this.focus = null;
        if (this.allTwists.includes('starry') && this.inFight && (this.starfall -= dt) <= 0) { this.starfall = 1.6 + Math.random() * 2; journey.skyfall(this); }
        if (!this.inFight && (this.banter -= dt) <= 0) { this.banter = 38 + Math.random() * 40; journey.speak(this, 'banter'); }
        if ((this.slow += dt) > 1) { this.slow = 0; this.checkAchievements(); this.advise(); }
        if (this.pendingBoons > 0 && !this.inFight && !this.isPaused && !this.player.downed) { this.pendingBoons--; this.ui.openBoons(); }
        else if (!this.inFight && !this.isPaused) for (const h of this.humans) { const id = !h.downed && ripe(h).find(i => !this.evoLater.has(i)); if (id) { this.ui.openEvolution(h, id); break; } }
        if ((this.saveTimer += dt) > 15 && this.isSafe()) { this.saveTimer = 0; this.save(); }
    }

    /** Says something useful, if there is something useful to say and nobody is busy. */
    private advise() {
        if (--this.adviceWait > 0 || !this.advice || this.isSandbox || this.trial || this.race || this.mini || this.fishing || this.carry || this.ui.anyWindow || this.boss) return; const t = nextTip(this); if (!t) return; this.adviceWait = 14; profile.tips.push(t.id); this.ui.hint(t.text(this)); }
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
        // Helpers give each other, and you, a little room.
        const pals = this.level.entities.filter(e => e.type === 'champion' && e.fighting && !e.down && !e.dead), all: { x: number; y: number }[] = [...pals, this.player, ...this.party];
        for (const a of pals) for (const b of all) { if (a === b) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d < 46) { const k = (46 - d) * 0.12, r = d > 1 ? 0 : Math.random() * 6.3; this.level.move(a, (d > 1 ? dx / d : Math.cos(r)) * k, (d > 1 ? dy / d : Math.sin(r)) * k, 15); } }
    }
    private updateDrop(e: Entity, dt: number) {
        const gold = e.item!.id === 'gold_pile', p = this.humans.filter(h => !h.downed).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0] || this.player, d = Math.hypot(p.x - e.x, p.y - e.y);
        e.age = (e.age || 0) + dt;
        if (e.age < 0.35) return;
        const reach = gold ? (p.has('magnet') || this.pet?.id === 'wisp' || glide.hasPerk(p, 'magnet') ? 620 : 190) : p.has('magnet') && p.inventory.includes(null) ? 420 : 0;
        if (d < reach) { const s = Math.min(1, 620 * dt / Math.max(d, 1)); e.x += (p.x - e.x) * s; e.y += (p.y - e.y) * s; }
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
        this.friends.filter(hit).forEach(f => this.damageFriend(f, null, 6 + this.floorHit * 0.9, {}));
        this.foes.filter(f => hit(f) && f.boss === undefined).forEach(f => this.damageEnemy(f, 30 + this.currentDepth * 12, { color: '#cfd6e0' }));
    }

    // ── Damage: every hit in the game goes through these two functions ──────
    damageEnemy(e: Entity, dmg: number, o: HitOptions = {}) {
        if (o.by && o.by !== this.player && o.by !== this.second && this.party.includes(o.by as Player)) dmg *= 1.9; // they used to be little more than somebody else to hit
        if (e.dead || !(dmg > 0)) return;
        if (e.type === 'barrel') { this.breakBarrel(e); return; }
        if (e.type !== 'enemy' && !o.dot) return;
        // Out of the fog, unseen: the first blow counts double.
        if (!e.awake && !e.disguised && e.boss === undefined && this.level.weather === 'fog' && o.by instanceof Player && !o.dot) { dmg *= 2; this.fx.text(e.x, e.y, 'AMBUSH', '#dfe6f2', 16, 96); }
        if (e.asleep && !e.awake && !o.dot) { dmg *= 2; this.fx.text(e.x, e.y, 'SNEAK ATTACK', '#cfe0ff', 16, 96); } e.asleep = false;
        if (!o.dot && !o.proc && guarded(this, e, o.by)) { dmg *= 0.22; this.fx.text(e.x, e.y, 'BLOCKED', '#cfd8e8', 14, 84); this.fx.spray(e.x, e.y, '#fff1c0', 5, 160); audio.play('parry', 0.3); }
        if (e.disguised) this.wakeMimic(e); else if (!e.awake) this.wake(e);
        const by = o.by instanceof Player ? o.by : null;
        let crit = false;
        if (by && !o.dot) {
            if (o.spell) { dmg *= 1 + by.stats.spell / 100; if (by.powerTimer > 0) dmg *= 2; }
            if (o.melee && by.warCryTimer > 0) dmg *= 1.5;
            if (by.weakenTimer > 0) dmg *= 0.7;
            dmg = scaleHit(this, by, e, dmg);
            if (Math.random() < by.critChance) { crit = true; dmg *= 1.8; }
        }
        if (e.boss === LAST_BOSS) dmg *= ending.lampBonus(this.trial);
        if (e.cursedTimer > 0) dmg *= 1.5;
        if (this.allTwists.includes('glass')) dmg *= 1.6;
        dmg = Math.max(1, dmg * (o.dot ? 1 : 0.92 + Math.random() * 0.16));
        e.hp! -= dmg;
        if (!o.dot) { e.flash = 0.12; e.hurtAt = this.time; }
        this.fx.number(e, e.x, e.y, dmg, crit ? '#ffd23f' : o.color || '#fff', crit ? 28 : o.quiet ? 14 : 19, 50 + this.radius(e), crit);
        if (!o.quiet) {
            const a = o.angle ?? (o.by ? Math.atan2(e.y - o.by.y, e.x - o.by.x) : Math.random() * 6.28);
            this.fx.spray(e.x, e.y, this.bloodColor(e), crit ? 12 : 6, 170);
            if (o.knock && e.boss === undefined && !(e.petrifiedTimer > 0)) this.level.move(e, Math.cos(a) * o.knock / (e.size || 1), Math.sin(a) * o.knock / (e.size || 1), 15);
            audio.play(crit ? 'crit' : 'hit', o.spell ? 0.5 : 0.9);
            if (crit && by === this.player) { this.fx.kick(5); this.hitstop = Math.max(this.hitstop, 0.05); }
        }
        if (by && o.melee && !o.dot && by.stats.lifesteal) by.heal(dmg * by.stats.lifesteal / 100);
        if (by && !o.dot) onHit(this, by, e, dmg, crit, o);
        if (e.hp! <= 0) this.kill(e, !!o.melee, by);
    }

    applyEffect(e: Entity, effect: string | undefined, dmg: number, time?: number) {
        if (!effect || e.dead || e.type === 'barrel') return;
        const boss = e.boss !== undefined;
        // Guardians shrug off hard control, but it still slows them down.
        if (boss && ['root', 'petrify', 'fear', 'blind', 'enchant'].includes(effect)) { e.slowTimer = Math.max(e.slowTimer || 0, 1); return; }
        react(this, e, effect, dmg); if (e.dead) return;
        const set = (k: string, v: number) => e[k] = Math.max(e[k] || 0, v);
        switch (effect) {
            case 'slow': set('slowTimer', (time ?? 4) * (this.level.weather === 'snow' ? 1.6 : this.level.weather === 'heat' ? 0.5 : 1)); break;
            case 'burn': set('burnTimer', (time ?? 4) * (wet(this.level.weather) ? 0.5 : 1)); e.burnDamage = Math.max(e.burnTimer > 0 ? e.burnDamage || 0 : 0, dmg * 0.2, 4); break;
            case 'poison': set('poisonTimer', time ?? 5); e.bleeding = false; e.poisonDamage = Math.min((e.poisonDamage || 0) + Math.max(4, dmg * 0.18), 20 + this.player.level * 12); break;
            case 'bleed': set('poisonTimer', time ?? 6); e.bleeding = true; e.poisonDamage = Math.max(e.poisonDamage || 0, dmg * 0.25, 10); break;
            case 'fear': set('fearTimer', time ?? 3); break;
            case 'root': set('rootTimer', time ?? 2.5); break;
            case 'weaken': set('weakenTimer', time ?? 5); break;
            case 'blind': set('blindTimer', time ?? 3); break;
            case 'curse': set('cursedTimer', time ?? 5); break;
            case 'chain': set('shockTimer', 3); break;
            case 'petrify': set('petrifiedTimer', time ?? 5); break;
        }
    }

    damageFriend(f: any, source: any, dmg: number, o: { effect?: string; kx?: number; ky?: number; knock?: number; dot?: boolean; color?: string; projectile?: boolean } = {}) {
        if (!f || f.dead || f.downed || f.down || this.isGameOver || !(dmg > 0) || (f.air > 0 && !o.dot)) return;
        if (source?.weakenTimer > 0) dmg *= 0.6;
        if (this.allTwists.includes('glass') && !o.dot) dmg *= 1.6;
        if (!(f instanceof Player)) {
            f.hp -= dmg; f.flash = 0.12; this.fx.text(f.x, f.y, `${Math.round(dmg)}`, '#ff9a9a', 14);
            if (f.hp <= 0 && f.type === 'champion') { f.hp = 0; f.down = true; f.rest = undefined; this.fx.spray(f.x, f.y, f.color, 20); if (f.rival) this.log(rivalById(f.rival)!.down); return; }
            if (f.hp <= 0) { f.dead = true; this.fx.spray(f.x, f.y, '#c9b8ff', 16); }
            return;
        }
        if (!o.dot) {
            if (f.etherealTimer > 0 || f.fortressTimer > 0) { this.fx.text(f.x, f.y, 'IMMUNE', '#dfe9ff', 15); return; }
            if (f.invuln > 0) {
                // Rolling through a blow at the last moment slows the world for a heartbeat.
                if (f.dashCd > 0.75 && !(f.proc.dodge > this.time)) { f.proc.dodge = this.time + 0.6; this.count('dodges'); f.charge(6); this.slowmo = 0.22; this.fx.text(f.x, f.y, 'PERFECT DODGE', '#aef3ff', 18, 84); this.fx.burst('ring', f.x, f.y, '#aef3ff', 0.35, { r: 70 }); audio.play('star', 0.5); }
                else if (!(f.proc.dodge > this.time)) this.fx.text(f.x, f.y, 'DODGE', '#aef3ff', 15); return;
            }
            if (f.ward) { f.ward = false; this.fx.burst('shield_burst', f.x, f.y, '#ffe9a0', 0.5); this.fx.text(f.x, f.y, 'WARDED', '#ffe9a0', 16); audio.play('parry', 0.6); return; }
            if (f.parryTimer > 0) {
                this.fx.burst('shield_burst', f.x, f.y, '#f1c40f', 0.4); audio.play('parry'); this.fx.kick(7); this.hitstop = 0.09; this.count('parries'); f.charge(12);
                this.fx.text(f.x, f.y, 'PARRY!', '#ffe27a', 24);
                if (source?.type === 'enemy') { this.damageEnemy(source, dmg * 3 + f.weaponDamage, { melee: true, by: f, knock: 80 }); this.applyEffect(source, 'petrify', 0, 1.2); }
                return;
            }
            dmg *= 1 - f.mitigation;
        }
        if (this.lesson) dmg *= 0.4;
        dmg = Math.max(1, dmg);
        f.hp -= dmg;
        this.fx.text(f.x, f.y, `-${Math.round(dmg)}`, o.color || '#ff6b6b', f === this.player ? 21 : 15);
        if (!o.dot) {
            if (f.mounted) glide.dismount(this, f);
            f.flash = 0.15; this.fx.spray(f.x, f.y, '#d43a3a', 8, 150);
            f.charge(dmg / f.maxHp * 22);
            if (o.knock && (o.kx || o.ky) && !f.has('titanblood')) { const l = Math.hypot(o.kx!, o.ky!) || 1; this.level.move(f, o.kx! / l * o.knock, o.ky! / l * o.knock); }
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
        if (f.hp <= 0) { if (!onLethal(this, f)) this.fall(f); } else if (f === this.player && f.hp < f.maxHp * 0.25 && !(f.proc.cry > this.time)) { f.proc.cry = this.time + 30; journey.speak(this, 'low'); }
    }

    /** A party member drops to zero health. The run only ends once everybody is down. */
    private fall(f: Player) {
        if (this.lesson) { catchFall(this, this.lesson); return; } if (this.trial?.duel && f === this.player) { rivals.duelOver(this, false); return; } if (f === this.player && bellSaves(this)) return;
        f.hp = 0; f.downed = true;
        for (const k of ['burnTimer', 'poisonTimer', 'slowTimer', 'rootTimer', 'fearTimer', 'blindTimer', 'weakenTimer', 'bladeTimer', 'swingTime'] as const) f[k] = 0;
        this.fx.spray(f.x, f.y, '#d43a3a', 30, 260); this.fx.kick(18);
        this.log(`${f.name} has fallen!`);
        const standing = this.roster.filter(c => !c.downed);
        if (!standing.length) { this.gameOver(); return; }
        this.ui.toast(`${f.name} has fallen! Revive them.`);
        const free = standing.filter(c => c !== this.second);
        if (f === this.player && free.length) this.controlCharacter(free.reduce((a, b) => Math.hypot(a.x - f.x, a.y - f.y) < Math.hypot(b.x - f.x, b.y - f.y) ? a : b));
    }
    private gameOver() {
        // It never wanted anybody to die down here. It puts you back outside its door.
        if (this.trial?.last) { const t = this.trial; this.trial = null; this.roster.forEach(c => { c.downed = false; c.hp = c.maxHp * 0.5; }); this.moveTo(t.home, t.x, t.y); audio.play('portal'); this.ui.toast('You wake up outside the door', 'big', 'Somebody has put a blanket over you'); return; }
        if (this.mini?.lose) { this.mini.lose(this); return; }
        if (this.trial?.ruin) { wakeOutside(this, this.trial); return; }
        this.isGameOver = true; audio.play('death'); audio.intensity = 0;
        this.log('You have been eviscerated...');
        this.updateRecords(); if (this.daily) clearSave('daily'); saveProfile(); this.ui.showDeath();
    }
    private updateRecords() {
        if (this.isSandbox) return;
        if (!this.brief) profile.stats.deepest = Math.max(profile.stats.deepest, this.currentDepth);
        if (this.daily) {
            const b = profile.daily[this.daily.date], now = { floor: this.deepest || 1, kills: this.run.kills, bosses: this.run.bosses, time: Math.round(this.run.time), classId: this.hero.classId };
            if (!b || scoreOf(now) > scoreOf({ ...b, bosses: b.bosses || 0, time: b.time ?? 3600 })) { profile.daily[this.daily.date] = now; void submit(this.daily.date); }
        }
        saveProfile();
        const r = loadRecords();
        if (!this.brief) saveRecords({ depth: Math.max(r.depth, this.currentDepth), kills: Math.max(r.kills, this.run.kills), victories: r.victories });
    }

    // ── Monsters ───────────────────────────────────────────────────────────
    private bloodColor(e: Entity) { return ({ Slime: '#2ecc71', Skeleton: '#e8e2d0', 'Animated Tome': '#e8dcc0', 'Scrap Drone': '#ffb060', 'Clockwork Soldier': '#ffb060', 'Fire Elemental': '#ff9a3a', 'Frost Golem': '#bfe6ff', 'Gold Golem': '#ffd75a', Thornling: '#8fd06a', 'Dream Moth': '#f0c8ff', 'Star Jelly': '#bfeaff', 'Astral Sentinel': '#a9b8ff', 'Treasure Imp': '#ffd75a' } as Record<string, string>)[e.enemyType!] || (e.boss !== undefined ? e.baseColor! : '#c0392b'); }
    wake(e: Entity) {
        if (e.awake) return;
        e.awake = true; e.asleep = false;
        if (e.boss !== undefined) {
            const b = BOSSES[e.boss];
            audio.play('roar'); this.fx.kick(16); this.log(`${b.name}, ${b.title}: ${b.intro}`); this.ui.toast(`${b.name}, ${b.title}`, 'boss');
            return;
        }
        // The rest of the pack hears it.
        this.foes.forEach(o => { if (!o.awake && !o.disguised && o.boss === undefined && Math.hypot(o.x - e.x, o.y - e.y) < 230) { o.awake = true; o.asleep = false; } });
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

    kill(e: Entity, melee: boolean, by: Player | null = null) {
        if (e.dead) return;
        if (e.boss !== undefined && this.trial?.duel) { e.dead = true; rivals.duelOver(this, true, e.x, e.y); return; }
        if (e.boss === LAST_BOSS && this.trial?.last) { ending.yieldLast(this, e); return; }
        if (this.lesson) { e.dead = true; e.hp = 0; this.fx.spray(e.x, e.y, this.bloodColor(e), 20, 230); this.fx.burst('soul', e.x, e.y, e.baseColor || '#fff', 0.7); audio.play('kill'); this.hitstop = Math.max(this.hitstop, 0.035); return; }
        e.dead = true; e.hp = 0; errands.news(this, 'slay', e.enemyType);
        const { level, fx } = this, boss = e.boss !== undefined, def = ENEMY_DB[e.enemyType!] || ENEMY_DB['Skeleton'], d = this.currentDepth;
        this.run.kills++; this.count('kills'); if (!this.isSandbox) profile.bestiary[e.enemyType!] = (profile.bestiary[e.enemyType!] || 0) + 1;
        journey.storyEvent(this, 'kills'); if (e.elite) this.gainEmbers(1); salvage(this, e);
        fx.spray(e.x, e.y, this.bloodColor(e), boss ? 60 : 20, boss ? 420 : 230);
        fx.burst('soul', e.x, e.y, e.baseColor || '#fff', 0.7);
        level.decals.push({ x: e.x, y: e.y, r: 20 * (e.size || 1), color: this.bloodColor(e), rot: Math.random() * 6 });
        if (level.decals.length > 90) level.decals.shift();
        audio.play('kill'); this.hitstop = Math.max(this.hitstop, boss ? 0.35 : 0.035);
        this.log(`${e.elite ? e.elite[0].toUpperCase() + e.elite.slice(1) + ' ' : ''}${e.enemyType} vanquished.`);
        this.trackQuest('kill', (def.quest || e.enemyType!).toLowerCase());
        if (melee) this.trackQuest('melee');

        const xp = Math.round((e.summoned || e.isSmall ? 30 : 110) * (def.xp || 1) * (e.elite ? 2 : 1) * (boss ? 10 : 1) * (1 + d * 0.05) * rules.xp * pace.xp);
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
        if (e.elite === 'volatile' || (this.allTwists.includes('volatile') && !boss && !e.isSmall)) fx.warn({ x: e.x, y: e.y, r: 130, life: 0.9, color: '#ffa132', fire: () => { fx.burst('explosion', e.x, e.y, '#ffa132', 0.5, { r: 150 }); fx.kick(9); audio.play('boom'); this.friends.forEach(f => { if (Math.hypot(f.x - e.x, f.y - e.y) < 130) this.damageFriend(f, null, this.floorHit * 2, {}); }); } });
        onKill(this, by || this.player, e); if (e.deed || e.named) deedKill(this, e);

        // Spoils
        if (!e.summoned) {
            let g = (8 + Math.random() * 16) * (1 + d * 0.2) * Math.sqrt(def.gold || 1) * (e.elite ? 2.5 : 1) * (boss ? 14 : 1) * (e.isSmall ? 0.4 : 1);
            if (e.midasTimer > 0) g *= 4;
            if (this.allTwists.includes('gilded')) g *= 2;
            const piles = boss ? 7 : e.midasTimer > 0 ? 3 : 1;
            for (let i = 0; i < piles; i++) this.drop(e.x, e.y, goldPile(Math.max(1, Math.round(g / piles))), 26 + i * 14);
            const loot: Item[] = [];
            journey.setLootMood(this);
            if (e.enemyType === 'Treasure Imp') { loot.push(...journey.impSpoils(this)); this.ui.toast('Got it!', '', 'The imp drops everything it ever stole'); }
            if (boss && !this.trial && Math.random() < 0.55 + (this.hero.has('fortune') ? 0.25 : 0)) loot.push(legendaryDrop(d));
            if (boss) loot.push(...getRandomLoot(d + 2, 1100 + d * 130, 3, false, 1), getRandomSpellbook());
            else if (e.named && e.prose) loot.push(legendaryDrop(d), ...getRandomLoot(d + 1, 900 + d * 110, 2, false, 1)); else if (e.elite || e.named) loot.push(...getRandomLoot(d, 350 + d * 80, 1, false, 1));
            else if (!e.isSmall && Math.random() < 0.24 * rules.loot) loot.push(...getRandomLoot(d, 170 + d * 60, 1));
            if (!e.isSmall && Math.random() < (boss ? 1 : 0.12)) loot.push({ ...ITEM_POOL['health_potion'] });
            if (e.carriesKey) { this.drop(e.x, e.y, { ...ITEM_POOL['vault_key'] }, 40); this.log('The enemy carried a gleaming key!'); }
            if (loot.length) level.entities.push({ x: e.x, y: e.y, type: 'chest', isCorpse: true, isSpecial: boss, inventory: loot, dead: false });
        }
        if (boss) this.bossDefeated(e);
    }
    private bossDefeated(e: Entity) {
        this.level.bossAlive = false; this.run.bosses++; this.skillPoints += 2; this.count('bosses'); this.slowmo = 0.9; this.gainEmbers(6 + this.currentDepth); this.fx.burst('ult', e.x, e.y, e.baseColor!, 1.6);
        journey.storyEvent(this, 'boss'); journey.speak(this, 'boss'); if (!this.trial) this.pendingBoons++; kitchen.digest(this);
        this.fx.kick(26); audio.play('victory'); this.trackQuest('boss');
        this.level.entities.forEach(o => { if (o.type === 'enemy' && o.summoned) this.fx.after(Math.random(), () => this.kill(o, false)); });
        this.log(`${e.enemyType} is slain! The way down opens. (+2 Skill Points)`);
        this.ui.toast(`${e.enemyType} is slain`, 'boss');
        if (this.custom && !this.trial && !this.level.entities.some(o => o.type === 'stairs-down')) this.fx.after(2.2, () => this.ui.showFloorDone());
        if (this.currentDepth === FINAL_DEPTH && !this.won && !this.trial && !this.custom) {
            if (this.brief) { this.won = true; const m = briefMedal(this.run.time), b = profile.brief; b.wins++; const first = !b.best || this.run.time < b.best; if (first) b.best = this.run.time; this.gainEmbers(20 + m * 8); clearSave('brief'); saveProfile(); this.fx.after(2.6, () => this.ui.showBrief(m, first)); return; }
            this.won = true; this.count('wins'); this.gainEmbers(40);
            if (!this.isSandbox) { const r = loadRecords(); saveRecords({ ...r, victories: r.victories + 1 }); }
            this.fx.after(1.6, () => { if (ending.placeDoor(this, this.level, e.x, e.y)) { audio.play('door'); this.fx.kick(8); } });
            this.fx.after(2.8, () => this.ui.showVictory());
        }
    }
    private breakBarrel(e: Entity) {
        if (e.dead) return;
        e.dead = true; const { fx } = this;
        if (e.explosive) {
            fx.warn({ x: e.x, y: e.y, r: 140, life: 0.3, color: '#ff7a3a', fire: () => {
                fx.burst('explosion', e.x, e.y, '#ff8a3a', 0.5, { r: 170 }); fx.spray(e.x, e.y, '#ffb35a', 26, 340); fx.kick(12); audio.play('boom');
                this.targets().forEach(o => { if (Math.hypot(o.x - e.x, o.y - e.y) < 150) { this.damageEnemy(o, 60 + this.currentDepth * 28, { color: '#ffb35a', by: e, knock: 90 }); this.applyEffect(o, 'burn', 60); } });
                this.friends.forEach(f => { if (Math.hypot(f.x - e.x, f.y - e.y) < 120) this.damageFriend(f, e, this.floorHit * 1.6, { kx: f.x - e.x, ky: f.y - e.y, knock: 90 }); });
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
        if (type === 'arrow' && this.level.weather === 'wind') opt = { ...opt, speed: (opt.speed ?? 800) * 1.3 };
        const p = new Projectile(x, y, angle, type, owner, dmg, color, shape, effect, opt);
        this.projectiles.push(p); return p;
    }

    // ── Interaction ────────────────────────────────────────────────────────
    private updatePrompt() {
        const p = this.player; this.prompt = null; let best = 118; if (this.fishing || this.race || this.mini?.quiet) return;
        // Player two can only lend a hand up; everything else would interrupt player one.
        if (this.second && !this.second.downed && this.pads.second?.hit(BTN.a) && !this.pads.second.down(BTN.rb) && !this.pads.second.down(BTN.lb) && !this.pads.second.down(BTN.lt)) { const s = this.second, c = this.roster.find(r => r.downed && Math.hypot(r.x - s.x, r.y - s.y) < 118); if (c) this.revive(c); }
        const offer = (x: number, y: number, label: string, run: () => void, bias = 0) => { const d = Math.hypot(p.x - x, p.y - y) + bias; if (d < best) { best = d; this.prompt = { x, y, label, run }; } };
        for (const c of this.roster) if (c.downed) offer(c.x, c.y, `Revive ${c.name}`, () => this.revive(c), -40);
        for (const e of this.level.entities) {
            if (e.dead || e.used || (e.type === 'stairs-down' && this.boss) || Math.abs(e.x - p.x) > 130 || Math.abs(e.y - p.y) > 130 || !INTERACTIVE.includes(e.type) || (e.type === 'champion' && (this.trial?.last || e.ally && this.inFight) && !e.down)) continue;
            const say = this.promptLabel(e); if (say) offer(e.x, e.y, say, () => this.interact(e), e.isCorpse ? 10 : this.mini?.kind === 'case' ? e.evening || witnessMark(this, e) ? -70 : 30 : 0);
        }
        for (const c of this.level.cracks) if (this.level.fog[c.y][c.x]) offer((c.x + 0.5) * TILE, (c.y + 0.5) * TILE, 'Push the cracked wall', () => openCrack(this, c.x, c.y));
        const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
        for (let y = ty - 2; y <= ty + 2; y++) for (let x = tx - 2; x <= tx + 2; x++) if (this.level.inBounds(x, y) && this.level.tiles[y][x] === DOOR) offer((x + 0.5) * TILE, (y + 0.5) * TILE, 'Unlock vault', () => this.unlock(x, y));
    }
    private promptLabel(e: Entity) {
        switch (e.type) {
            case 'npc': return 'Talk';
            case 'recruitable_npc': return `Speak with ${e.name}`;
            case 'stairs-down': return this.lesson ? this.lesson.step >= STEPS.length - 1 ? 'Go down into the dungeon' : '' : this.custom ? this.level.bossAlive ? 'Sealed by the guardian' : 'Finish the floor' : this.level.bossAlive ? 'Sealed by the guardian' : `Descend to floor ${this.currentDepth + 1}`;
            case 'stairs-up': return `Climb to floor ${this.currentDepth - 1}`;
            case 'shrine': return 'Pray at the shrine';
            case 'fountain': return 'Drink from the fountain';
            case 'well': return `Make a wish (${journey.wishCost(this)} gold)`;
            case 'rift': return e.secret ? 'Look into the rift' : 'Enter the rift';
            case 'rift-home': return 'Go home';
            case 'relic': return `Pick up: ${e.name}`;
            case 'rune': return e.lit ? 'It is already singing' : 'Touch the rune';
            case 'mural': return e.text ? 'Read the stone' : 'Look at the mural';
            case 'mirror': return 'Turn the mirror';
            case 'face': return 'Answer the stone face';
            case 'waystone': return this.town ? `Return to floor ${this.currentDepth}` : 'Rest in Lanternrest';
            case 'building': return e.name;
            case 'folk': return e.lost ? `Help ${e.name}` : `Talk to ${e.name}`;
            case 'statue': return 'Read the plaque';
            case 'updraft': return e.asleep ? 'The wind here is asleep' : e.name ? `Glide to ${e.name}` : e.sky ? 'Glide back' : 'Ride the wind across';
            case 'wild': return e.tame ? `Ride ${STEEDS[e.id].name}` : `Go closer to the ${STEEDS[e.id].kind}`;
            case 'champion': return e.down ? `Help ${e.name} up` : `Talk to ${e.name}`;
            case 'keepsake': return `Pick up the ${e.name}`;
            case 'last-door': return 'The last door';
            case 'prize': return haven.ready(this, `isle:${e.id}`) ? `Look around ${e.name}` : 'Nothing new yet';
            case 'sign': return 'Read the sign';
            case 'jetty': return this.inFight ? '' : 'Fish';
            case 'skipper': return `Talk to ${SKIPPER.name}`;
            case 'windpost': return 'Race';
            case 'gate': return 'Lay down the map';
            case 'beacon': return e.lit !== undefined ? '' : 'Light the lamp';
            case 'lever': return 'Turn the floor over';
            case 'hoard': return e.id === 'mill' ? 'Say that work is over' : `Take ${e.name}`;
            case 'way-out': return 'Go outside';
            case 'thing': return thingLabel(this, e);
            case 'furniture': { const u = furnitureById(e.id)?.use; return u ? USES[u] : ''; }
            default: return e.isCorpse ? 'Loot remains' : e.isSpecial ? 'Open vault chest' : 'Open chest';
        }
    }
    /** Right-click: use whatever is under the cursor, if it is close enough. */
    interactAt(x: number, y: number) {
        const p = this.player, tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
        if (this.level.inBounds(tx, ty) && this.level.tiles[ty][tx] === DOOR && Math.hypot(p.x - x, p.y - y) < 170) { this.unlock(tx, ty); return; }
        if (this.level.inBounds(tx, ty) && this.level.tiles[ty][tx] === CRACKED && Math.hypot(p.x - x, p.y - y) < 170) { openCrack(this, tx, ty); return; }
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
    revive(c: Player) {
        c.downed = false; c.hp = c.maxHp * 0.4; c.invuln = 1;
        c.say = pick(['“I saw a very bright garden.”', '“Five more minutes...”', '“I owe you one.”']); c.sayTimer = 3.5;
        this.fx.burst('heal_burst', c.x, c.y, '#ffe9a0', 0.9); audio.play('heal'); this.log(`${c.name} is back on their feet!`);
    }
    interact(e: Entity) {
        if (e.dead || e.used) return;
        if (e.disguised) { this.wakeMimic(e); return; }
        switch (e.type) {
            case 'stairs-down': if (this.lesson) { if (this.lesson.step >= STEPS.length - 1) endLesson(this); } else if (this.level.bossAlive) { this.log('The stairs are sealed while the guardian lives.'); audio.play('deny'); } else if (this.custom) this.ui.showFloorDone(); else this.descend(); break;
            case 'stairs-up': this.enterLevel(this.currentDepth - 1, false); break;
            case 'fountain':
                e.used = true; this.roster.forEach(c => { if (c.downed) this.revive(c); c.heal(c.maxHp, this); c.burnTimer = c.poisonTimer = 0; });
                this.fx.burst('heal_burst', e.x, e.y, '#7fe3ff', 1); audio.play('heal'); this.log('Cool water washes your wounds away.'); break;
            case 'shrine': this.openShrine(e); break;
            case 'well': { const m = journey.makeWish(this, e); this.log(m); this.ui.toast(m); break; }
            case 'rift': this.ui.openChoice(e, 'A TEAR IN THE WORLD', e.secret ? 'The rift is warm, and it is looking back at you. Whatever is in there has been dreaming about this moment.' : 'Cold light and distant music. Three waves wait on the other side, then a gift. You cannot leave until it is over.', [{ label: '🌀 Step through', run: () => journey.openRift(this, e) }, { label: 'Not today', run: () => 0 }]); break;
            case 'rift-home': journey.leaveRift(this); break;
            case 'rune': touchRune(this, e); break;
            case 'mural': if (e.text) this.ui.openChoice(e, 'A STONE WITH WRITING ON IT', e.text, [{ label: 'Walk on', run: () => 0 }]); else readMural(this, e); break;
            case 'mirror': turnMirror(this, e); break;
            case 'face': askRiddle(this, e); break;
            case 'waystone': if (this.town) haven.leaveTown(this); else if (this.isSafe()) haven.visitTown(this); else { this.log('Not with monsters this close.'); audio.play('deny'); } break;
            case 'building': haven.useBuilding(this, e); break;
            case 'statue': this.ui.openStatue(e); break;
            case 'folk': if (e.lost) this.ui.openLost(e); else if (e.guest) { e.say = guestLine(this); e.sayTimer = 4.4; audio.play('ui'); } else haven.chat(this, e); break;
            case 'jetty': castLine(this, e); break;
            case 'skipper': askSkipper(this, e); break;
            case 'windpost': openCourses(this, e); break;
            case 'gate': openGate(this, e); break;
            case 'beacon': lightBeacon(this, e); break;
            case 'lever': pullLever(this, e); break;
            case 'hoard': takeHoard(this, e); break;
            case 'way-out': leaveHome(this); break;
            case 'thing': useThing(this, e); break;
            case 'furniture': useFurniture(this, e); break;
            case 'updraft': if (e.asleep) { audio.play('deny'); this.fx.text(e.x, e.y, 'Something here has to be lit first', '#b9c4e8', 15, 70); } else if (e.toX === undefined) glide.takeOff(this, 2.4); else glide.takeOff(this, Math.max(2.4, Math.hypot(e.toX - this.player.x, e.toY - this.player.y) / 560 * 1.7), { x: e.toX, y: e.toY }); break;
            case 'wild': if (e.tame) { glide.chooseMount(this, e.id); this.ui.toast(`${STEEDS[e.id].icon} ${STEEDS[e.id].name} will carry you`); audio.play('pickup'); } else glide.meetWild(this, e); break;
            case 'champion': rivals.meet(this, e); break;
            case 'keepsake': errands.takeKeepsake(this, e); break;
            case 'last-door': ending.askDoor(this, e); break;
            case 'prize': if (!haven.ready(this, `isle:${e.id}`)) { audio.play('deny'); this.ui.toast('Nothing new yet', '', 'After the next guardian falls'); } else glide.takePrize(this, e, () => { this.townUsed[`isle:${e.id}`] = this.run.bosses; }); break;
            case 'sign': this.ui.openChoice(e, 'A SIGN', e.text || '(The paint has run.)', [{ label: 'Walk on', run: () => 0 }]); break;
            case 'relic': e.dead = true; audio.play('boon'); this.fx.burst('level', e.x, e.y, '#ffe9a0', 1); this.log(`Found: ${e.name}`); journey.storyEvent(this, 'relic', e.role); break;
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
        // Prefer someone the party does not have yet. Rolled on their own seed, so who you travel with never changes the floor around them.
        const have = new Set(this.party.map(c => c.role)), fresh = COMPANION_TEMPLATES.filter(t => !have.has(t.role));
        const [name, t, gear] = seeded(`friend:${rnd()}`, () => { const n = pick(names), who = pick(fresh.length ? fresh : COMPANION_TEMPLATES); return [n, who, starterGear(who.role)] as const; });
        this.usedNames.add(name);
        return { type: 'recruitable_npc', name, role: t.role, icon: t.icon, story: t.story, hp: t.hp, maxHp: t.hp, damage: t.damage, color: t.color, dead: false, ...gear };
    }
    recruit(e: Entity) {
        if (this.party.length >= 3) { this.log('Your party is full! (Max 3)'); audio.play('deny'); return false; }
        const c = Player.companion(e, Math.max(1, this.hero.level));
        this.party.push(c); kitchen.reseason(this); journey.placeRelics(this); e.dead = true;
        this.fx.burst('heal_burst', c.x, c.y, c.color, 0.9); audio.play('quest');
        this.log(`${c.name} joined your party!`); this.ui.toast(`${c.name} joins you`);
        return true;
    }
    controlCharacter(c: Player) {
        if (c === this.player || this.isGameOver || this.player.air > 0 || (this.trial?.duel && !this.trial.done && !this.player.downed)) return; glide.dismount(this, this.player);
        if (c.downed) { this.log(`${c.name} is down. Reach them to help.`); audio.play('deny'); return; }
        if (c === this.second) { this.log(`${c.name} is in good hands already.`); audio.play('deny'); return; }
        this.player = c; this.fx.burst('shield_burst', c.x, c.y, c.displayColor(), 0.5); audio.play('ui');
        this.log(`You now control ${c.name}.`); this.ui.refresh();
    }
    private cycleCharacter() {
        const up = this.roster.filter(c => !c.downed && c !== this.second);
        if (up.length > 1) this.controlCharacter(up[(up.indexOf(this.player) + 1) % up.length]);
    }

    // ── Floors ─────────────────────────────────────────────────────────────
    /** Down the stairs. The first time, you choose which stairs. */
    descend() {
        const d = this.currentDepth + 1; if (this.levels.has(d)) { this.enterLevel(d, true); return; }
        this.ui.openPaths(d, pathsTo(this.seed, d), p => this.enterLevel(d, true, p));
    }
    /** Puts the season, the sky and the chosen path of the current floor into effect. */
    floorRules(d = this.currentDepth, l: { path: Path | null; weather: string; town?: boolean } | null = this.level, omen = l === this.level ? this.level?.omen : null) {
        applyRules(this.difficulty, omen && !this.twists.includes(omen) ? [...this.twists, omen] : this.twists, this.town || !l ? [] : [seasonOf(d).mods, WEATHERS[l.weather]?.mods, l.path ? PATH_KINDS[l.path.kind]?.mods : undefined]);
    }
    enterLevel(d: number, down: boolean, path: Path | null = null) {
        if (d < 1 || this.custom) return; const fresh = !this.levels.has(d);
        this.currentDepth = d; this.town = null; endTurn(this); this.beats.clear();
        if (!this.levels.has(d)) {
            // Everyone who plays the same seed walks the same halls, so nothing personal may leak in here.
            journey.setLootMood(this); if (this.daily) { lootMood.sets = []; lootMood.legend = 0; }
            const way = path || pathsTo(this.seed, d)[0];
            this.levels.set(d, seeded(`${this.seed}:${d}:${way.kind}:${way.biome}`, () => { const omen = this.isSandbox ? null : journey.rollOmen(d); this.floorRules(d, { path: way, weather: way.weather }, omen); const l = new Level(d, { sandbox: this.isSandbox, companion: () => this.rollCompanion(), path: way }); l.omen = omen; return l; }));
            if (!this.daily) { const l = this.levels.get(d)!; haven.newFaces(this, l); pets.layEgg(this, l); kitchen.sow(this, l); if (!this.brief) { haven.placeWaystone(l); rivals.placeRival(this, l); errands.placeKeepsake(this, l); tieRope(this, l); } }
            deliver(this, this.levels.get(d)!);
            // The dungeon notices when you bring friends.
            const n = this.party.length; if (n) for (const e of this.levels.get(d)!.entities) if (e.type === 'enemy') { const k = 1 + n * (e.boss !== undefined ? 0.24 : 0.3); e.hp = Math.round(e.hp! * k); e.maxHp = Math.round(e.maxHp! * k); }
        }
        const level = this.level = this.levels.get(d)!;
        if (this.isSandbox && d === 1) { level.spawnGodMerchant(); ending.placeDoor(this, level); }
        this.floorRules();
        const from = level.entities.find(e => e.type === (down ? 'stairs-up' : 'stairs-down'));
        const at = level.freeSpot(from ? from.x + 70 : level.spawnX, from ? from.y + 40 : level.spawnY);
        this.moveTo(level, at.x, at.y);
        if (d > this.deepest) { if (d > 1) { this.pendingBoons++; this.gainEmbers(2 + Math.floor(d / 2)); journey.storyEvent(this, 'floors'); } this.deepest = d; }
        journey.placeRelics(this);
        if (fresh) pets.warmEggs(this); this.trackQuest('depth', undefined, d); errands.news(this, 'depth', undefined, d); errands.floorGifts(this, fresh); rivals.endRace(this); if (fresh) rivals.friendArrives(this); if (fresh && level.hint) this.fx.after(2.4, () => this.ui.toast('Keep an eye out', '', level.hint!));
        this.refreshLists();
        const biome = level.biomeAt(at.x, at.y).name;
        this.log(`Floor ${d}: ${biome}`); const sky = WEATHERS[level.weather], turn = down && d % 3 === 1 && d > 1; this.ui.toast(`Floor ${d}`, 'big', level.path ? `${level.path.name}${level.plan && level.plan !== 'halls' ? ` · ${PLANS[level.plan as 'nave'].name}` : ''} · ${sky.icon} ${sky.name}` : biome); this.log(`${seasonOf(d).icon} ${seasonOf(d).name}. ${sky.name}: ${sky.desc}`); if (turn) this.fx.after(1.4, () => this.ui.toast(`${seasonOf(d).icon} ${seasonOf(d).name} has come`, '', seasonOf(d).desc));
        if (level.omen) { const t = TWISTS[level.omen]; this.log(`An omen hangs over this floor. ${t.name}: ${t.desc}`); this.fx.after(1.6, () => this.ui.toast(journey.twistName(t.id), '', t.desc)); }
        if (fresh && planLine(level)) this.log(planLine(level));
        if (level.bossAlive) this.log('Something vast stirs on this floor...');
        audio.play('stairs'); this.updateRecords(); this.save();
    }

    /** A floor out of the editor, with a hero who is strong enough for it. */
    private enterCustom(f: Floor) {
        this.currentDepth = f.depth; const l = toLevel(f), h = this.hero; this.levels.set(f.depth, l); this.level = l; this.gold = 100 + f.depth * 90;
        while (h.level < 1 + Math.round(f.depth * 1.4)) h.gainXp(h.level * 120, this);
        for (const slot of ['weapon', 'helmet', 'chestplate', 'leggings', 'boots'] as const) { const it = gearFor(slot, f.depth); if (it && (f.depth > 1 || !h.equipment[slot])) h.equipment[slot] = it; } h.recalc(); h.hp = h.maxHp; for (let i = 0; i < 2; i++) { h.addItem({ ...ITEM_POOL['health_potion'] }); h.addItem({ ...ITEM_POOL['mana_potion'] }); }
        this.floorRules(); this.moveTo(l, l.spawnX, l.spawnY); this.deepest = f.depth; this.messageLog = []; this.log(`${f.name}, by ${f.author}.`); this.ui.toast(f.name, 'big', `A floor by ${f.author}`);
    }

    /** Puts everyone somewhere, on this floor or another, and clears whatever was in the air. */
    moveTo(level: Level, x: number, y: number) {
        this.level = level; this.focus = null; this.fishing = null; this.race = null; this.mini = null; this.ghost = null;
        this.projectiles = []; this.fields = []; this.portals = []; this.portalMark = null; this.fx.clear();
        this.roster.forEach((c, i) => {
            if (c.downed) { c.downed = false; c.hp = c.maxHp * 0.3; }
            const s = level.freeSpot(c === this.player ? x : x + Math.cos(i * 2) * 46, c === this.player ? y : y + Math.sin(i * 2) * 46);
            c.air = c.z = 0; if (this.trial || level.indoors) c.mounted = null;
            c.x = s.x; c.y = s.y; c.invuln = 1.2; c.order = 'follow'; c.safe = null; c.vx = c.vy = 0;
        });
        const p = this.player; level.invalidate(); level.updateFog(p.x, p.y); level.updateFlow(p.x, p.y);
        this.cam = { x: p.x, y: p.y }; if (this.pet) { this.pet.x = p.x - 40; this.pet.y = p.y - 40; } if (this.buddy) { this.buddy.x = p.x + 38; this.buddy.y = p.y + 30; }
        this.refreshLists(); this.updateMood();
    }
    updateMood() { this.mood = this.level.biomeMap[Math.floor(this.player.y / TILE)]?.[Math.floor(this.player.x / TILE)] || 'crypt'; this.pickSong(); }
    /** A guardian's own song while it is awake, and otherwise the song of the land. */
    private pickSong() {
        const t = this.trial, b = this.boss; if (t?.last) { if (!t.done) audio.setTheme(b ? 'last' : null, 1.2); return; }
        audio.setTheme(this.mini?.song && SONGS[this.mini.song] ? this.mini.song : b ? songOfBoss(b.boss!) : t?.duel && !t.done ? 'rival' : this.level.indoors && this.homeSong && SONGS[this.homeSong] ? this.homeSong : t?.lesson ? 'haven' : this.town && !t ? this.level.dawn ? 'dawn' : 'haven' : SONGS[this.mood] ? this.mood : 'crypt', b ? 0.9 : 2.4);
    }

    // ── Orders ─────────────────────────────────────────────────────────────
    toggleHold() {
        const c = this.party.filter(o => o !== this.player && o !== this.second); if (this.player !== this.hero) c.push(this.hero); if (!c.length) { this.log('There is nobody to give orders to.'); return; }
        const hold = c.some(o => o.order !== 'hold'); c.forEach(o => { o.order = hold ? 'hold' : 'follow'; o.holdAt = { x: o.x, y: o.y }; });
        this.fx.text(this.player.x, this.player.y, hold ? 'Hold here!' : 'With me!', '#cfeaff', 18, 90); audio.play('ui'); this.log(hold ? 'Your companions hold their ground.' : 'Your companions follow you.');
    }
    callFocus() {
        const m = this.input.mousePosWorld; let best: Entity | null = null, min = 190;
        for (const e of this.foes) { if (e.disguised || this.level.fogAt(e.x, e.y) !== 2) continue; const d = Math.hypot(e.x - m.x, e.y - m.y); if (d < min) { min = d; best = e; } }
        this.focus = best === this.focus ? null : best; audio.play('ui'); if (this.focus) { this.fx.text(this.focus.x, this.focus.y, 'Focus!', '#ffb36a', 18, 90); if (!this.focus.awake) this.wake(this.focus); }
    }

    // ── Controls ───────────────────────────────────────────────────────────
    private playerControls(): Controls {
        const { input: i, keyBinds: k } = this, down = (a: string) => i.isDown(k[a]), dx = +(down('moveRight') || i.isDown('ArrowRight')) - +(down('moveLeft') || i.isDown('ArrowLeft')), dy = +(down('moveDown') || i.isDown('ArrowDown')) - +(down('moveUp') || i.isDown('ArrowUp'));
        if (i.consumeClick(true)) this.interactAt(i.mousePosWorld.x, i.mousePosWorld.y);
        const keys: Controls = {
            dir: i.stick || (dx || dy ? { x: dx + dy, y: dy - dx } : null), aim: i.mousePosWorld, dash: down('dash'), attack: i.mouse.left || i.consumeClick(), ultimate: down('ultimate'),
            spells: [1, 2, 3, 4, 5, 6, 7, 8].map(n => down(`spell${n}`)), melee: [1, 2, 3, 4].map(n => down(`melee${n}`)),
        };
        const pad = this.pads.first, c = pad ? pad.controls(this.player, this) : null, out = Pads.merge(keys, c, this.usingPad);
        if (this.usingPad) i.mousePosWorld = out.aim; return out;
    }
    /** Nudges a thumbstick onto the monster it is roughly pointing at. */
    assist(p: Player, at: { x: number; y: number }, auto: boolean) {
        const want = Math.atan2(at.y - p.y, at.x - p.x); let best = null as Entity | null, min = Infinity;
        for (const e of this.foes) {
            const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > 560 || e.disguised || !this.level.lineOfSight(p.x, p.y, e.x, e.y)) continue;
            const off = Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - p.y, e.x - p.x) - want), Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - want))); if (!auto && off > 0.4) continue;
            const s = auto ? d * (1 + off * 0.35) : off * 400 + d * 0.2; if (s < min) { min = s; best = e; }
        }
        return best ? { x: best.x, y: best.y } : at;
    }
    private readPads(dt: number) {
        const { pads: q } = this; if (!q.poll()) { if (this.second && !q.second) this.leaveSecond(); return; }
        if (q.first?.used) this.usingPad = true; else if (this.input.keys.size || this.input.mouse.moved) this.usingPad = false; this.input.mouse.moved = false;
        for (const p of q.all.values()) if (p.hit(BTN.view)) { if (p === q.second) { q.second = null; this.leaveSecond(); } else if (!this.second) { q.second = p; if (q.first === p) q.first = null; this.joinSecond(); } }
        if (this.second && !q.second) this.leaveSecond();
        const p = q.first; if (!p) return;
        if (this.ui.anyWindow || this.isGameOver) { this.menuPad.update(p, dt, () => { if (!this.ui.choosing) this.ui.closeAll(); }); return; }
        this.menuPad.clear();
        if (p.hit(BTN.menu)) { this.ui.toggleMenu(); return; } if (this.isPaused) return;
        if (p.down(BTN.lb) || p.down(BTN.rb) || p.down(BTN.lt)) return;
        if (p.hit(BTN.a)) this.prompt?.run(); if (p.hit(BTN.up)) this.player.quaff('health_potion', this); if (p.hit(BTN.down)) this.player.quaff('mana_potion', this); if (p.hit(BTN.left)) this.toggleHold(); if (p.hit(BTN.right)) this.callFocus(); if (p.hit(BTN.l3)) this.cycleCharacter(); if (p.hit(BTN.r3)) glide.rideKey(this);
    }
    /** A friend sits down. They take over a companion, or bring a twin soul if you travel alone. */
    joinSecond() {
        const near = this.roster.filter(c => c !== this.player && !c.downed).sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y))[0];
        if (near) this.second = near;
        else {
            if (this.party.length >= 3) { this.pads.second = null; return; }
            const id = pick(['warrior', 'mage', 'rogue'].filter(c => c !== this.hero.classId)), s = this.level.freeSpot(this.player.x + 50, this.player.y + 50), c = Player.hero(s.x, s.y, CLASSES[id].color, 'Twin Soul', id);
            c.isHero = false; c.role = 'Twin Soul'; while (c.level < this.hero.level) c.gainXp(500, this); c.hp = c.maxHp; this.party.push(c); this.second = c;
        }
        this.fx.burst('level', this.second.x, this.second.y, this.second.displayColor(), 1); audio.play('boon'); this.ui.toast('Player two has entered', 'big', `Playing ${this.second.name}`);
    }
    leaveSecond() { if (!this.second) return; this.ui.toast('Player two has left'); this.second = null; }

    // ── Photo mode ─────────────────────────────────────────────────────────
    togglePhoto() { this.photo = !this.photo; this.setPause('photo', this.photo); document.body.classList.toggle('photo', this.photo); if (!this.photo) this.setZoom(1); }
    private panPhoto(dt: number) { const { input: i, keyBinds: k } = this, dx = +i.isDown(k.moveRight) - +i.isDown(k.moveLeft), dy = +i.isDown(k.moveDown) - +i.isDown(k.moveUp); if (!dx && !dy) return; const v = unIso(dx * 420 * dt, dy * 420 * dt); if (Math.hypot(this.cam.x + v.x - this.player.x, this.cam.y + v.y - this.player.y) < 700) { this.cam.x += v.x; this.cam.y += v.y; } }

    // ── What outlives the run ──────────────────────────────────────────────
    count(k: keyof typeof profile.stats) { errands.news(this, 'count', k); if (!this.isSandbox) profile.stats[k]++; }
    gainEmbers(n: number) { if (this.isSandbox) return; n = Math.max(1, Math.round(n * this.difficulty.embers)); profile.embers += n; this.run.embers += n; }
    checkAchievements() {
        if (this.isSandbox) return;
        for (const a of ACHIEVEMENTS) if (!profile.achievements.includes(a.id) && a.done(profile, this)) { profile.achievements.push(a.id); profile.embers += a.embers; this.run.embers += a.embers; saveProfile(); this.ui.toast(`${a.icon} ${a.name}`, 'ach', `${a.desc} +${a.embers} embers`); audio.play('boon', 0.7); }
    }
    foundLegend(it: Item) { journey.speak(this, 'legend'); if (this.isSandbox || !it.legend || profile.legends.includes(it.legend)) return; profile.legends.push(it.legend); }
    dropGold(x: number, y: number, n: number) { this.drop(x, y, goldPile(Math.max(1, Math.round(n)))); }

    // ── Gold and quests ────────────────────────────────────────────────────
    addGold(n: number) {
        n = Math.round(n * (1 + this.player.stats.gold / 100) * rules.gold);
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
            difficulty: this.difficulty.id, daily: this.daily, brief: this.brief, seed: this.seed, pendingBoons: this.pendingBoons, rerolls: this.rerolls, deepest: this.deepest,
            rival: this.rival, ended: this.ended, pouch: this.pouch, townUsed: this.townUsed, meal: this.meal, town: this.town ? [this.town.x, this.town.y] : null,
            hero: this.hero.serialize(), party: this.party.map(p => p.serialize()), controlled: this.roster.indexOf(this.player),
            run: this.run, won: this.won, usedNames: [...this.usedNames], levels: [...this.levels.values()].map(l => l.serialize())
        };
    }
    /** Sandbox runs never touch the saved adventure. */
    save() { if (this.isGameOver || this.player.air > 0 || this.isSandbox || !this.quest || this.trial || this.brief && this.won) return false; saveProfile(); const ok = writeSave(this.serialize(), this.slot); if (!ok) this.log('Could not save: browser storage is full or blocked.'); return ok; }
}
