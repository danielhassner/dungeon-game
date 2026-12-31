import { rand } from './iso';

/** Small physical spark. z is height above the floor. */
export interface Spark { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; color: string; grav: number; glow: boolean; }
/** Larger scripted effect such as a shockwave, cone or crater. */
export interface Burst { x: number; y: number; life: number; max: number; type: string; color: string; angle?: number; r?: number; runeChar?: string; }
export interface FloatText { x: number; y: number; z: number; vx: number; life: number; max: number; text: string; color: string; size: number; value?: number; key?: unknown; }
/** A marked danger zone that goes off after a short delay, giving you time to move. */
export interface Telegraph { x: number; y: number; r: number; life: number; max: number; color: string; angle?: number; len?: number; fire: () => void; }

export class Fx {
    sparks: Spark[] = []; bursts: Burst[] = []; texts: FloatText[] = []; telegraphs: Telegraph[] = [];
    shake = 0; shakeEnabled = true;
    private tasks: { t: number; fn: () => void }[] = [];

    /** Like setTimeout, but it pauses with the game and is dropped when you change floors. */
    after(seconds: number, fn: () => void) { this.tasks.push({ t: seconds, fn }); }
    clear() { this.sparks = []; this.bursts = []; this.texts = []; this.telegraphs = []; this.tasks = []; }

    burst(type: string, x: number, y: number, color: string, life = 0.5, extra: Partial<Burst> = {}) { this.bursts.push({ x, y, life, max: life, type, color, ...extra }); }
    spray(x: number, y: number, color: string, n = 8, speed = 160, o: Partial<Spark> = {}) {
        if (this.sparks.length > 700) return;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, s = speed * rand(0.3, 1), life = rand(0.3, 0.75);
            this.sparks.push({ x, y, z: 24, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rand(40, 200), life, max: life, size: rand(1.5, 4), color, grav: 520, glow: true, ...o });
        }
    }
    text(x: number, y: number, text: string, color = '#fff', size = 18, z = 62) {
        if (this.texts.length > 80) this.texts.shift();
        // Numbers scatter sideways so a flurry of hits stays readable.
        const j = /^-?\d/.test(text) ? rand(-22, 22) : 0;
        this.texts.push({ x: x + j, y: y - j, z: z + (j ? rand(-8, 14) : 0), vx: rand(-22, 22), life: 0.95, max: 0.95, text, color, size });
    }
    /** Damage numbers. Quick hits on the same target add up in one growing number instead of piling on top of each other. */
    number(key: unknown, x: number, y: number, value: number, color: string, size: number, z: number, crit = false) {
        const t = this.texts.find(o => o.key === key && o.max - o.life < 0.45 && o.value! >= 0);
        if (t) { t.value! += value; t.text = `${Math.round(t.value!)}${crit || t.text.endsWith('!') ? '!' : ''}`; if (crit || value > t.value! * 0.5) t.color = color; t.size = Math.min(34, Math.max(t.size, size) + 0.8); t.life = Math.max(t.life, t.max * 0.86); return; }
        const crowd = this.texts.filter(o => o.value !== undefined && Math.hypot(o.x - x, o.y - y) < 60).length;
        this.text(x, y, `${Math.round(value)}${crit ? '!' : ''}`, color, crowd > 4 && !crit ? size * 0.8 : size, z + Math.min(4, crowd) * 13);
        Object.assign(this.texts[this.texts.length - 1], { value, key });
    }
    kick(power: number) { if (this.shakeEnabled) this.shake = Math.min(26, Math.max(this.shake, power)); }
    warn(t: Omit<Telegraph, 'max'>) { this.telegraphs.push({ ...t, max: t.life }); }

    update(dt: number) {
        this.shake = Math.max(0, this.shake - dt * 45);
        for (const s of this.sparks) {
            s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz -= s.grav * dt;
            if (s.z < 0) { s.z = 0; s.vz *= -0.35; s.vx *= 0.6; s.vy *= 0.6; }
        }
        for (const t of this.texts) { t.life -= dt; t.z += 58 * dt * (t.life / t.max + 0.25); t.x += t.vx * dt; t.y -= t.vx * dt; }
        for (const b of this.bursts) b.life -= dt;
        const due = this.telegraphs.filter(t => (t.life -= dt) <= 0);
        this.telegraphs = this.telegraphs.filter(t => t.life > 0);
        due.forEach(t => t.fire());
        const ready = this.tasks.filter(t => (t.t -= dt) <= 0);
        this.tasks = this.tasks.filter(t => t.t > 0);
        ready.forEach(t => t.fn());
        this.sparks = this.sparks.filter(s => s.life > 0);
        this.texts = this.texts.filter(t => t.life > 0);
        this.bursts = this.bursts.filter(b => b.life > 0);
    }
}
