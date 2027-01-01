import { read, SCALES, SONGS, type Kit, type Note, type Song, type Voice } from '../data/music';

/**
 * A small orchestra. It reads a Song a moment ahead of time, and has five groups of players who come and go with
 * the danger: pads and melody when it is calm, bass and drums when it is not.
 */
type Group = 'lead' | 'pad' | 'arp' | 'bass' | 'drum';
interface Deck { song: Song; out: GainNode; groups: Record<Group, GainNode>; a: Note[]; b: Note[]; /** Next sixteenth to write, and when it sounds. */ step: number; at: number; ends: number; }
const MIX: Record<Group, number>[] = [
    { lead: 0.9, pad: 1, arp: 0.6, bass: 0.35, drum: 0 }, { lead: 1, pad: 0.75, arp: 0.9, bass: 1, drum: 0.9 }, { lead: 1, pad: 0.85, arp: 0.9, bass: 1, drum: 1 }, { lead: 1.1, pad: 1, arp: 1, bass: 1.1, drum: 1.15 },
];
/** k kick, t tom, s snare, h hat, c clink, x both kick and snare. Sixteenths. */
const KITS: Record<Kit, [string, string]> = {
    none: ['k...............', 'k...........'], soft: ['k..h..h.t..h..h.', 'k..h..h..h..'], taiko: ['k..k..t.k..kt.t.', 'k..t..k..t.t'], march: ['k..ss.s.k.s.ssss', 'k..ss.k..ss.'], clock: ['k.c.h.c.t.c.h.cc', 'k.c.h.c.h.c.'],
    chase: ['k.h.s.hkk.h.s.hh', 'k.h.s.h.s.hh'], waltz: ['k...h...h...h...', 'k...h...h...'], storm: ['k.hks.hkk.kks.tt', 'k.hks.hks.tt'], jig: ['k.hhs.hhk.hhs.hh', 'k.hhs.hhs.hh'],
};
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Conductor {
    /** 0 calm, 1 a fight, 2 a guardian, 3 a guardian who has had enough. */
    intensity = 0;
    private deck: Deck | null = null; private old: Deck[] = []; private hall: GainNode; private noise: AudioBuffer; private rand: () => number;
    constructor(private c: BaseAudioContext, private out: AudioNode, rand: () => number = Math.random) {
        this.rand = rand; const n = c.sampleRate; this.noise = c.createBuffer(1, n, n); const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = rand() * 2 - 1;
        // A stone hall, made of noise that fades away.
        const len = Math.floor(n * 2.6), ir = c.createBuffer(2, len, n); for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += (rand() * 2 - 1 - lp) * (0.75 - k * 0.6); x[i] = lp * (1 - k) ** 2.6 * 0.5; } }
        const hall = c.createConvolver(); hall.buffer = ir; this.hall = c.createGain(); this.hall.gain.value = 0.5; this.hall.connect(hall); hall.connect(out);
    }
    get playing() { return this.deck?.song.id || null; }
    /** Fades into another song. */
    play(id: string | null, fade = 2.2) {
        if (id === this.playing) return; const t = this.c.currentTime;
        if (this.deck) { const g = this.deck.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); this.deck.ends = t + fade + 4; this.old.push(this.deck); this.deck = null; }
        const song = id ? SONGS[id] : null; if (!song) return;
        const out = this.c.createGain(), groups = {} as Deck['groups'], wet = this.c.createGain(); wet.gain.value = 0.55; out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + fade * 0.7); out.connect(this.out); wet.connect(this.hall); out.connect(wet);
        for (const k of ['lead', 'pad', 'arp', 'bass', 'drum'] as Group[]) { const g = groups[k] = this.c.createGain(); g.gain.value = MIX[this.level(song)][k]; g.connect(out); }
        this.deck = { song, out, groups, a: read(song.a), b: read(song.b), step: 0, at: t + (this.old.length ? fade * 0.35 : 0.12), ends: Infinity };
    }
    private level(s: Song) { return s.kind === 'guardian' ? Math.max(2, this.intensity) : s.kind === 'story' ? 1 : Math.min(1, this.intensity); }
    /** Writes everything that should sound before `until`. */
    write(until: number) {
        const now = this.c.currentTime; this.old = this.old.filter(d => { if (now < d.ends) return true; d.out.disconnect(); return false; });
        const d = this.deck; if (!d) return; const m = MIX[this.level(d.song)]; for (const k in m) { const g = d.groups[k as Group].gain; if (Math.abs(g.value - m[k as Group]) > 0.01) g.setTargetAtTime(m[k as Group], now, 0.6); }
        // After a pause or a hidden tab, pick up where the music is now instead of catching up all at once.
        if (d.at < now - 0.3) d.at = now + 0.05;
        while (d.at < until) { this.sixteenth(d, d.step, d.at); d.at += 15 / d.song.bpm / (this.intensity >= 3 && d.song.kind === 'guardian' ? 1.07 : 1); d.step++; }
    }
    private sixteenth(d: Deck, step: number, t: number) {
        const { song: s, groups: g } = d, perBar = s.beats * 4, bar = Math.floor(step / perBar), inBar = step % perBar, phrase = Math.floor(bar / 4), inLine = step % (perBar * 4), eighth = 15 / s.bpm * 2;
        // Eight phrases: a, a, b, a, a breath, then the second player's turn.
        const form = ['a', 'a', 'b', 'a', '.', 'A', 'B', 'a'][phrase % 8], turn = form.toLowerCase() === 'b', chord = (turn ? s.turn : s.chords)[bar % 4] - 1, scale = SCALES[s.scale], level = this.level(s), loud = s.kind === 'guardian' ? 1 : 0.86;
        const note = (stepUp: number, oct = 0) => { const o = Math.floor(stepUp / 7); return hz(s.root + 12 * (o + oct) + scale[((stepUp % 7) + 7) % 7]); }, human = () => (this.rand() - 0.5) * 0.012;
        if (form !== '.' || s.kind === 'guardian') {
            const line = turn ? d.b : d.a, who = form === 'A' || form === 'B' ? s.second : s.lead;
            for (const n of line) if (n.at * 2 === inLine) { const f = note(n.step, 1), v = 0.2 * loud * (inBar === 0 ? 1.1 : 0.92 + this.rand() * 0.1); this.voice(who, t + Math.max(0, human()), f, n.len * eighth, v, g.lead); if (level >= 3) this.voice(s.second, t, note(n.step, 2), n.len * eighth, v * 0.4, g.lead); else if (phrase % 8 === 3 || phrase % 8 === 7) this.voice(s.second, t + 0.01, note(n.step, n.step > 7 ? 0 : 1), n.len * eighth, v * 0.45, g.lead); }
        }
        if (inBar === 0) { const len = perBar * eighth / 2 * 1.08; [0, 2, 4].forEach((k, i) => { let st = chord + k; while (st > 6) st -= 7; this.voice(s.pad, t, note(st, i === 2 && st < 3 ? 1 : 0), len, 0.075 * loud, g.pad, true); }); }
        if (s.arp && inBar % 2 === 0 && (level > 0 || phrase % 2 === 1 || form === '.')) { const k = [0, 2, 4, 7, 9, 7, 4, 2][(inBar / 2) % 8]; this.voice(s.arp, t + Math.max(0, human()), note(chord + k, 1), eighth * 1.6, 0.05 * loud, g.arp); }
        // The bass walks when there is somewhere to be.
        const low = (k: number, len: number, v: number) => { let st = chord + k; while (st > 4) st -= 7; this.bass(t, note(st, -1), len, v * loud, g.bass); };
        if (level === 0 ? inBar === 0 : s.beats === 3 ? inBar % 4 === 0 : inBar % 4 === 0 || (level > 1 && inBar % 2 === 0)) low(inBar === 0 ? 0 : inBar === perBar - 4 ? 4 : inBar % 8 === 4 && level < 2 ? 4 : 0, level === 0 ? perBar * eighth / 2.2 : eighth * 0.9, inBar === 0 ? 0.34 : 0.24);
        const kit = KITS[s.kit][s.beats === 3 ? 1 : 0], fill = bar % 4 === 3 && inBar >= perBar - 4 && s.kit !== 'none' && s.kit !== 'waltz' && level > 0; if (level > 0) this.hit(fill ? 't' : kit[inBar], t, (inBar === 0 ? 1 : 0.8) * loud, g.drum);
        if (s.shimmer && inBar % 4 === 2 && this.rand() < s.shimmer * 0.3) this.voice('glass', t, note(chord + [0, 2, 4, 7][Math.floor(this.rand() * 4)], 3), 1.8, 0.022, g.pad);
    }

    // ── The players ────────────────────────────────────────────────────────
    private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, detune = 0) { const o = this.c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; o.connect(to); o.start(t); o.stop(end); return o; }
    private voice(v: Voice, t: number, f: number, len: number, vol: number, to: AudioNode, held = false) {
        const c = this.c, g = c.createGain(), e = g.gain; let end = t + len; e.setValueAtTime(0.0001, t);
        const swell = (a: number, r: number, k = 1) => { const top = Math.min(a, len * 0.5); e.linearRampToValueAtTime(vol * k, t + top); e.setTargetAtTime(vol * k * 0.78, t + top, 0.3); e.setTargetAtTime(0.0001, t + Math.max(top, len - 0.03), r / 3); end = t + len + r * 1.6; };
        const ring = (r: number, k = 1) => { e.linearRampToValueAtTime(vol * k, t + 0.004); e.exponentialRampToValueAtTime(0.0001, t + r); end = t + r + 0.02; };
        const low = (hzTop: number, q = 0.7) => { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = Math.min(12000, hzTop); l.Q.value = q; l.connect(g); return l; };
        const vibrato = (o: OscillatorNode, rate: number, depth: number, after: number) => { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = rate; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(depth, t + after); l.connect(a).connect(o.detune); l.start(t); l.stop(end); };
        switch (v) {
            case 'flute': { swell(0.06, 0.18, 1.15); const o = this.osc('sine', f, t, end, g), o2 = c.createGain(); o2.gain.value = 0.16; o2.connect(g); this.osc('triangle', f * 2, t, end, o2); vibrato(o, 5.2, 9, 0.35); const n = c.createBufferSource(), b = c.createBiquadFilter(), q = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = 'bandpass'; b.frequency.value = f * 2; b.Q.value = 3; q.gain.value = 0.07; n.connect(b).connect(q).connect(g); n.start(t, this.rand()); n.stop(end); break; }
            case 'bell': ring(2.6); [[1, 1], [2.76, 0.32], [5.4, 0.12]].forEach(([m, k]) => { const a = c.createGain(); a.gain.value = k; a.connect(g); this.osc('sine', f * m, t, end, a); }); break;
            case 'musicbox': ring(1.5, 1.05); this.osc('sine', f * 2, t, end, g); { const a = c.createGain(); a.gain.setValueAtTime(0.3, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.3); a.connect(g); this.osc('triangle', f * 6, t, t + 0.32, a); } break;
            case 'glass': ring(3, 0.9); this.osc('sine', f, t, end, g); { const a = c.createGain(); a.gain.value = 0.35; a.connect(g); this.osc('sine', f * 2.01, t, end, a); } break;
            case 'harp': ring(1.1, 1.1); this.osc('triangle', f, t, end, low(f * 5)); break;
            case 'piano': ring(Math.max(1.2, len * 1.3), 1.25); { const l = low(f * 7); l.frequency.setTargetAtTime(f * 2, t, 0.4); this.osc('triangle', f, t, end, l, 2); this.osc('sine', f * 2, t, end, l, -3); } break;
            case 'harpsichord': ring(0.75, 0.62); { const l = low(5200); this.osc('sawtooth', f, t, end, l); this.osc('square', f * 2, t, end, l, 4); } break;
            case 'mallet': ring(0.5, 1.25); this.osc('sine', f, t, end, g); { const a = c.createGain(); a.gain.setValueAtTime(0.5, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.09); a.connect(g); this.osc('sine', f * 4, t, t + 0.1, a); } break;
            case 'strings': swell(held ? 0.5 : 0.09, held ? 0.9 : 0.25, 0.62); { const l = low(Math.min(3200, f * (held ? 3.2 : 5.5))); for (const x of held ? [-9, 8] : [-7, 6, 0]) { const o = this.osc('sawtooth', f, t, end, l, x); if (!held && !x) vibrato(o, 5.6, 11, 0.25); } } break;
            case 'cello': swell(0.07, 0.3, 0.85); { const l = low(Math.min(1900, f * 5), 1.2); const o = this.osc('sawtooth', f / 2, t, end, l, -3); this.osc('sawtooth', f / 2, t, end, l, 5); vibrato(o, 5, 10, 0.3); } break;
            case 'fiddle': swell(0.03, 0.12, 0.6); { const l = low(Math.min(5200, f * 6), 1.4); const o = this.osc('sawtooth', f, t, end, l); vibrato(o, 6.2, 14, 0.18); } break;
            case 'brass': swell(0.04, 0.16, 0.7); { const l = low(f * 1.5, 1); l.frequency.setValueAtTime(f * 1.2, t); l.frequency.linearRampToValueAtTime(Math.min(4200, f * 6), t + 0.07); l.frequency.setTargetAtTime(f * 3, t + 0.08, 0.2); this.osc('sawtooth', f, t, end, l, -5); this.osc('sawtooth', f, t, end, l, 6); } break;
            case 'organ': swell(0.03, 0.2, 0.5); [[0.5, 0.5], [1, 1], [2, 0.5], [3, 0.25], [4, 0.2]].forEach(([m, k]) => { const a = c.createGain(); a.gain.value = k; a.connect(g); this.osc('sine', f * m, t, end, a); }); break;
            case 'reed': swell(0.03, 0.12, 0.55); { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = Math.min(1500, f * 3); b.Q.value = 1.1; b.connect(g); this.osc('square', f / 2, t, end, b); this.osc('sawtooth', f / 2, t, end, b, 4); } break;
            case 'choir': swell(held ? 0.6 : 0.14, held ? 1 : 0.35, 1.5); { // Two vowels' worth of throat.
                for (const [top, k] of [[620, 1], [1150, 0.6], [2700, 0.16]]) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = 'bandpass'; b.frequency.value = top; b.Q.value = 4.5; a.gain.value = k; b.connect(a).connect(g); for (const x of [-11, 9]) { const o = this.osc('sawtooth', f, t, end, b, x); if (k === 1 && x > 0) vibrato(o, 4.7, 12, 0.5); } } } break;
        }
        g.connect(to);
    }
    private bass(t: number, f: number, len: number, vol: number, to: AudioNode) {
        while (f < 41) f *= 2; const c = this.c, g = c.createGain(), l = c.createBiquadFilter(), end = t + len + 0.25; l.type = 'lowpass'; l.frequency.setValueAtTime(f * 7, t); l.frequency.setTargetAtTime(f * 2.4, t, 0.12);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.setTargetAtTime(vol * 0.6, t + 0.02, 0.2); g.gain.setTargetAtTime(0.0001, t + len, 0.06); this.osc('triangle', f, t, end, l); this.osc('sawtooth', f, t, end, l, 5); l.connect(g).connect(to);
    }
    private hit(k: string, t: number, v: number, to: AudioNode) {
        const c = this.c; if (!k || k === '.') return;
        const thump = (f0: number, f1: number, dur: number, vol: number) => { const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(to); const o = this.osc('sine', f0, t, t + dur, g); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6); };
        const snap = (f: number, dur: number, vol: number, type: BiquadFilterType, q = 0.8) => { const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(b).connect(g).connect(to); n.start(t, this.rand() * 0.8, dur + 0.02); };
        if (k === 'k') { thump(125, 42, 0.34, 0.5 * v); snap(1800, 0.02, 0.06 * v, 'bandpass'); } else if (k === 't') { thump(190, 80, 0.3, 0.34 * v); snap(700, 0.06, 0.06 * v, 'bandpass'); } else if (k === 's') { snap(2300, 0.15, 0.2 * v, 'bandpass'); thump(210, 150, 0.09, 0.14 * v); } else if (k === 'h') snap(8200, 0.05, 0.05 * v, 'highpass'); else if (k === 'c') snap(4300, 0.09, 0.1 * v, 'bandpass', 14);
    }
}
