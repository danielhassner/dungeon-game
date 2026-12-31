/** Every sound is synthesised with WebAudio, so there are no audio files to download. */
export type Sfx = 'swing' | 'hit' | 'crit' | 'hurt' | 'kill' | 'coin' | 'pickup' | 'equip' | 'potion' | 'cast' | 'fire' | 'ice' | 'lightning' | 'dark' | 'holy' | 'poison' | 'boom'
    | 'door' | 'stairs' | 'level' | 'quest' | 'ui' | 'deny' | 'dash' | 'bow' | 'roar' | 'break' | 'parry' | 'death' | 'victory' | 'heal' | 'ult' | 'star' | 'react' | 'boon' | 'portal' | 'wish';

export interface AudioSettings { master: number; music: number; sfx: number; }

const SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor

class AudioEngine {
    settings: AudioSettings = { master: 0.7, music: 0.5, sfx: 0.8 };
    private ctx: AudioContext | null = null;
    private master!: GainNode; private music!: GainNode; private sfx!: GainNode; private echo!: GainNode;
    private noise!: AudioBuffer;
    private last = new Map<string, number>();
    private timer = 0;
    private step = 0;
    /** 0 = calm exploring, 1 = fighting, 2 = boss. */
    intensity = 0;
    /** Each kind of place has its own scale and root, so floors sound different too. */
    private mood = { scale: SCALE, root: 0, shimmer: 0 };
    setMood(biome: string) {
        const m = ({ haven: [[0, 2, 4, 5, 7, 9, 11], 5, 0.9], garden: [[0, 2, 4, 6, 7, 9, 11], 3, 1], astral: [[0, 2, 4, 6, 7, 9, 11], -2, 1], frozen: [[0, 2, 3, 5, 7, 9, 10], 2, 0.7], golden: [[0, 2, 4, 5, 7, 9, 11], 0, 0.6], magma: [[0, 1, 3, 5, 7, 8, 10], -3, 0], void: [[0, 1, 4, 5, 7, 8, 11], -4, 0.5], prison: [[0, 1, 3, 5, 6, 8, 10], -2, 0], sewers: [[0, 1, 3, 5, 6, 8, 10], 1, 0.1], ruins: [[0, 2, 3, 5, 7, 9, 10], 0, 0.4], library: [[0, 2, 3, 5, 7, 8, 11], 1, 0.4], spectral: [[0, 2, 3, 6, 7, 8, 11], 3, 0.8] } as unknown as Record<string, [number[], number, number]>)[biome] || [SCALE, 0, 0.2];
        this.mood = { scale: m[0], root: m[1], shimmer: m[2] };
    }
    private drone: OscillatorNode[] = [];

    /** Browsers only allow sound after a click or key press, so this is called from one. */
    unlock() {
        if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
        try { this.ctx = new AudioContext(); } catch { return; }
        const c = this.ctx;
        this.master = c.createGain(); this.music = c.createGain(); this.sfx = c.createGain(); this.echo = c.createGain();
        const comp = c.createDynamicsCompressor();
        this.master.connect(comp).connect(c.destination);
        this.music.connect(this.master); this.sfx.connect(this.master);
        const delay = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter();
        delay.delayTime.value = 0.31; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 1800;
        this.echo.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(this.master);
        this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.applySettings();
    }
    applySettings() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime, s = this.settings;
        this.master.gain.setTargetAtTime(s.master, t, 0.05);
        this.music.gain.setTargetAtTime(s.music * 0.5, t, 0.05);
        this.sfx.gain.setTargetAtTime(s.sfx * 0.6, t, 0.05);
        this.echo.gain.setTargetAtTime(0.35 * s.sfx, t, 0.05);
    }

    private tone(f0: number, f1: number, dur: number, vol = 0.3, type: OscillatorType = 'sine', delay = 0, wet = 0) {
        const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.sfx); if (wet) g.connect(this.echo);
        o.start(t); o.stop(t + dur + 0.02);
    }
    private hiss(dur: number, vol = 0.3, f0 = 2000, f1 = 400, type: BiquadFilterType = 'bandpass', delay = 0, q = 1) {
        const c = this.ctx!, t = c.currentTime + delay, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        n.buffer = this.noise; n.loop = true; f.type = type; f.Q.value = q;
        f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        n.connect(f).connect(g).connect(this.sfx);
        n.start(t, Math.random()); n.stop(t + dur + 0.02);
    }

    play(name: Sfx, vol = 1) {
        if (!this.ctx || this.settings.sfx === 0) return;
        // Stop a crowd of identical hits in one frame from turning into a roar.
        const now = this.ctx.currentTime;
        if (now - (this.last.get(name) ?? -1) < 0.045) return;
        this.last.set(name, now);
        const r = 0.92 + Math.random() * 0.16, v = vol;
        switch (name) {
            case 'swing': this.hiss(0.16, 0.22 * v, 900 * r, 2600 * r); break;
            case 'hit': this.hiss(0.09, 0.4 * v, 1400 * r, 300); this.tone(190 * r, 70, 0.11, 0.35 * v, 'triangle'); break;
            case 'crit': this.hiss(0.14, 0.5 * v, 3000 * r, 400); this.tone(320 * r, 60, 0.2, 0.45 * v, 'square'); break;
            case 'hurt': this.tone(150 * r, 60, 0.22, 0.45 * v, 'sawtooth'); this.hiss(0.12, 0.25 * v, 500, 150); break;
            case 'kill': this.tone(240 * r, 40, 0.35, 0.35 * v, 'sawtooth', 0, 1); this.hiss(0.25, 0.25 * v, 800, 100); break;
            case 'coin': this.tone(1320 * r, 1320 * r, 0.07, 0.16 * v, 'square'); this.tone(1760 * r, 1760 * r, 0.16, 0.16 * v, 'square', 0.06); break;
            case 'pickup': this.tone(520, 780, 0.12, 0.25 * v, 'triangle'); this.tone(780, 1040, 0.16, 0.2 * v, 'triangle', 0.08); break;
            case 'equip': this.hiss(0.1, 0.35 * v, 4200, 1800, 'bandpass', 0, 6); this.tone(700 * r, 420, 0.13, 0.18 * v, 'square'); break;
            case 'potion': for (let i = 0; i < 4; i++) this.tone(300 + i * 90, 480 + i * 110, 0.1, 0.22 * v, 'sine', i * 0.07); break;
            case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.4, 0.16 * v, 'sine', i * 0.07, 1)); break;
            case 'cast': this.tone(480 * r, 900 * r, 0.18, 0.22 * v, 'triangle', 0, 1); break;
            case 'fire': this.hiss(0.35, 0.4 * v, 600 * r, 1600, 'lowpass'); this.tone(170 * r, 80, 0.3, 0.25 * v, 'sawtooth'); break;
            case 'ice': this.tone(1900 * r, 900, 0.2, 0.16 * v, 'triangle', 0, 1); this.tone(2500 * r, 1400, 0.14, 0.12 * v, 'sine', 0.04, 1); this.hiss(0.12, 0.15 * v, 6000, 3000, 'highpass'); break;
            case 'lightning': this.hiss(0.22, 0.5 * v, 5200 * r, 700, 'highpass'); this.tone(900 * r, 90, 0.16, 0.28 * v, 'sawtooth'); break;
            case 'dark': this.tone(210 * r, 60, 0.42, 0.32 * v, 'sawtooth', 0, 1); this.tone(218 * r, 66, 0.42, 0.22 * v, 'square'); break;
            case 'holy': [659, 988, 1319].forEach((f, i) => this.tone(f, f, 0.45, 0.14 * v, 'sine', i * 0.03, 1)); break;
            case 'poison': for (let i = 0; i < 3; i++) this.tone(260 * r, 120 + i * 50, 0.12, 0.2 * v, 'sine', i * 0.05); this.hiss(0.2, 0.14 * v, 900, 300); break;
            case 'boom': this.tone(120 * r, 30, 0.55, 0.7 * v, 'sine'); this.hiss(0.5, 0.55 * v, 900, 60, 'lowpass'); break;
            case 'door': this.hiss(0.5, 0.3 * v, 260, 90, 'lowpass'); this.tone(90, 60, 0.5, 0.35 * v, 'sawtooth'); break;
            case 'stairs': [330, 294, 247, 196].forEach((f, i) => this.tone(f, f, 0.35, 0.2 * v, 'triangle', i * 0.12, 1)); break;
            case 'level': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.45, 0.22 * v, 'triangle', i * 0.09, 1)); break;
            case 'quest': [523, 784, 1047].forEach((f, i) => this.tone(f, f, 0.5, 0.2 * v, 'triangle', i * 0.13, 1)); break;
            case 'ui': this.tone(640, 520, 0.05, 0.14 * v, 'triangle'); break;
            case 'deny': this.tone(170, 130, 0.14, 0.22 * v, 'square'); break;
            case 'dash': this.hiss(0.22, 0.35 * v, 500, 3200); break;
            case 'bow': this.tone(420 * r, 140, 0.12, 0.25 * v, 'triangle'); this.hiss(0.12, 0.2 * v, 3500, 1500); break;
            case 'roar': this.tone(95, 45, 1.3, 0.6 * v, 'sawtooth', 0, 1); this.tone(101, 40, 1.3, 0.5 * v, 'square'); this.hiss(1.1, 0.4 * v, 500, 120, 'lowpass'); break;
            case 'break': this.hiss(0.16, 0.45 * v, 1800 * r, 500); this.tone(230 * r, 120, 0.09, 0.3 * v, 'square'); break;
            case 'parry': this.tone(1500, 2300, 0.18, 0.28 * v, 'square', 0, 1); this.hiss(0.08, 0.4 * v, 6000, 4000, 'highpass'); break;
            case 'death': [220, 208, 175, 131].forEach((f, i) => this.tone(f, f * 0.97, 0.9, 0.3 * v, 'sawtooth', i * 0.35, 1)); break;
            case 'ult': this.tone(90, 420, 0.5, 0.4 * v, 'sawtooth', 0, 1); [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.8, 0.16 * v, 'triangle', 0.12 + i * 0.05, 1)); this.hiss(0.7, 0.35 * v, 300, 5000); break;
            case 'star': this.tone(2600 * r, 700, 0.3, 0.16 * v, 'sine', 0, 1); this.tone(1560 * r, 1560 * r, 0.35, 0.1 * v, 'triangle', 0.05, 1); this.hiss(0.2, 0.2 * v, 3000, 400); break;
            case 'react': this.hiss(0.35, 0.45 * v, 400, 4500); this.tone(110 * r, 45, 0.4, 0.5 * v, 'sine'); this.tone(880 * r, 1760, 0.2, 0.14 * v, 'square', 0, 1); break;
            case 'boon': [440, 554, 659, 880, 1109].forEach((f, i) => this.tone(f, f, 0.9, 0.15 * v, 'sine', i * 0.08, 1)); break;
            case 'portal': this.tone(120, 900, 0.7, 0.25 * v, 'sine', 0, 1); this.tone(126, 960, 0.7, 0.2 * v, 'triangle', 0.03, 1); this.hiss(0.6, 0.2 * v, 500, 3500); break;
            case 'wish': [988, 1319, 1568].forEach((f, i) => this.tone(f, f * 1.01, 0.6, 0.13 * v, 'sine', i * 0.1, 1)); break;
            case 'victory': [392, 494, 587, 784, 988, 1175].forEach((f, i) => this.tone(f, f, 0.9, 0.24 * v, 'triangle', i * 0.16, 1)); break;
        }
    }

    /** Slow generative score: a drone, a wandering minor melody, and a pulse when danger is near. */
    startMusic() {
        if (!this.ctx || this.timer) return;
        const c = this.ctx;
        for (const [f, v] of [[55, 0.22], [82.4, 0.09], [110.3, 0.06]] as const) {
            const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter();
            o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 190; g.gain.value = v;
            o.connect(l).connect(g).connect(this.music); o.start(); this.drone.push(o);
        }
        this.timer = window.setInterval(() => this.tick(), 250);
    }
    private note(freq: number, dur: number, vol: number, type: OscillatorType) {
        const c = this.ctx!, t = c.currentTime + 0.02, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter();
        o.type = type; o.frequency.value = freq; l.type = 'lowpass'; l.frequency.value = 1300;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(l).connect(g).connect(this.music); g.connect(this.echo);
        o.start(t); o.stop(t + dur + 0.05);
    }
    private tick() {
        if (!this.ctx || this.ctx.state !== 'running' || this.settings.music === 0) return;
        const s = this.step++, roots = [0, 0, -4, -2], root = roots[(s >> 5) % 4];
        const hz = (deg: number, oct: number) => 110 * 2 ** (oct + (this.mood.scale[((deg % 7) + 7) % 7] + root + this.mood.root) / 12);
        if (this.mood.shimmer && Math.random() < this.mood.shimmer * 0.16) this.note(hz([0, 2, 4, 6][Math.floor(Math.random() * 4)], 3), 3.4, 0.05, 'sine');
        if (s % 32 === 0) this.note(hz(0, -1), 7, 0.4, 'triangle');
        if (s % 4 === 0 && Math.random() < 0.42) this.note(hz(Math.floor(Math.random() * 7), 1 + (Math.random() < 0.3 ? 1 : 0)), 2.6, 0.13, 'triangle');
        if (this.intensity > 0) {
            if (s % 4 === 0) this.note(hz(0, -1), 0.3, 0.5, 'square');
            if (s % 8 === 6) this.note(hz(s % 16 === 6 ? 4 : 2, 0), 0.35, 0.16, 'sawtooth');
        }
        if (this.intensity > 1) {
            if (s % 2 === 0) this.note(hz([0, 2, 4, 5][(s >> 1) % 4], 1), 0.24, 0.12, 'sawtooth');
            if (s % 4 === 2) this.note(hz(0, -1), 0.2, 0.36, 'square');
        }
    }
}
export const audio = new AudioEngine();
