import { describe, expect, it } from 'vitest';
import { PARTS } from '../src/data/crafting';
import { ENDINGS, PAGES } from '../src/data/endings';
import { CLASSES } from '../src/data/classes';
import { lineLength, read, SCALES, songOfBoss, SONGS } from '../src/data/music';
import { TALES } from '../src/data/requests';
import { RIVALS } from '../src/data/rivals';
import { ISLETS, STEEDS } from '../src/data/steeds';
import { FOLK_TRADES } from '../src/data/town';
import { BIOME_DB, BOSSES, ENEMY_DB, WILDS } from '../src/data/world';
import { blankFloor, decode, encode, fromLevel, LIMITS, problems, tidy, toLevel, type Floor } from '../src/engine/floorcode';
import { TILE } from '../src/engine/iso';
import { AIR, CRACKED, DOOR, FLOOR, Level, WALL } from '../src/engine/Level';
import { profile } from '../src/engine/profile';
import { seeded } from '../src/engine/rng';
import { buildTown } from '../src/engine/town';

const at = (l: Level, e: { x: number; y: number }) => Math.floor(e.y / TILE) * l.width + Math.floor(e.x / TILE);
const walk = (l: Level, x = l.spawnX, y = l.spawnY) => l.flood(Math.floor(x / TILE), Math.floor(y / TILE));
/** As far as anybody can glide with no help at all, and a little less. */
const GLIDE = 1.7 * 430 * 0.95;

describe('islands in the sky', () => {
    it('can always be reached from ground you can walk on, and left again', () => {
        let seen = 0;
        for (let n = 0; n < 160; n++) {
            const l = seeded(`sky${n}`, () => new Level(2 + n % 13)), ground = walk(l), up = l.entities.filter(e => e.type === 'updraft'), sky = l.entities.filter(e => e.sky); if (!sky.length) { expect(up).toHaveLength(0); continue; } seen++;
            const there = up.find(e => !e.sky)!, back = up.find(e => e.sky)!; expect(ground[at(l, there)], 'the way up').toBeGreaterThanOrEqual(0); expect(ground[at(l, back)], 'the island is an island').toBe(-1);
            const isle = walk(l, back.x, back.y); for (const e of sky) expect(isle[at(l, e)], `${e.type} on the island`).toBeGreaterThanOrEqual(0);
            for (const e of up) { expect(Math.hypot(e.toX - e.x, e.toY - e.y), 'too far to glide').toBeLessThan(GLIDE); expect(l.isWall(e.toX, e.toY)).toBe(false); expect(l.isAir(e.toX, e.toY)).toBe(false); }
            expect(isle[at(l, { x: there.toX, y: there.toY })], 'lands on the island').toBeGreaterThanOrEqual(0); expect(ground[at(l, { x: back.toX, y: back.toY })], 'lands back home').toBeGreaterThanOrEqual(0);
            // Nothing solid in the way of the wind.
            for (const e of up) for (let k = 0; k <= 1; k += 0.02) expect(l.stops(e.x + (e.toX - e.x) * k, e.y + (e.toY - e.y) * k), 'rock in the flight path').toBe(false);
        }
        expect(seen).toBeGreaterThan(40);
    });
    it('puts every island around Lanternrest within reach', () => {
        const l = seeded('isles', () => buildTown(4, [], [], { mounts: Object.keys(STEEDS), gate: true })), up = l.entities.filter(e => e.type === 'updraft'), ground = walk(l); expect(up).toHaveLength((ISLETS.length + 2) * 2); expect(l.entities.filter(e => e.type === 'prize').map(e => e.id).sort()).toEqual(ISLETS.map(i => i.id).sort());
        for (const e of up) { expect(Math.hypot(e.toX - e.x, e.toY - e.y), e.name).toBeLessThan(GLIDE); const a = ground[at(l, e)] >= 0, b = ground[at(l, { x: e.toX, y: e.toY })] >= 0; expect(a, e.name).not.toBe(b); expect(l.isAir(e.toX, e.toY) || l.isWall(e.toX, e.toY), e.name).toBe(false); }
    });
});

describe('requests', () => {
    it('gives every trade a three-part story that can be finished', () => {
        expect(Object.keys(TALES).sort()).toEqual([...FOLK_TRADES].sort()); const finds = new Set<string>();
        for (const [trade, t] of Object.entries(TALES)) { expect(t.steps, trade).toHaveLength(3); for (const s of t.steps) {
            expect(s.target, s.title).toBeGreaterThan(0); if (s.goal === 'parts') expect(PARTS[s.id!], s.title).toBeDefined(); if (s.goal === 'slay') for (const m of s.id!.split('|')) expect(ENEMY_DB[m], `${s.title}: ${m}`).toBeDefined();
            if (s.goal === 'count') expect(profile.stats, s.title).toHaveProperty(s.id!); if (s.goal === 'depth') expect(s.target).toBeLessThanOrEqual(12); if (s.goal === 'find') { expect(finds.has(s.id!), s.id).toBe(false); finds.add(s.id!); }
        } } expect(new Set(Object.values(TALES).map(t => t.gift)).size).toBe(FOLK_TRADES.length);
    });
    it('only asks for monsters that live somewhere', () => { const live = new Set(Object.values(BIOME_DB).flatMap(b => b.enemyPool)); for (const t of Object.values(TALES)) for (const s of t.steps) if (s.goal === 'slay') expect(s.id!.split('|').some(m => live.has(m)), s.title).toBe(true); });
});

describe('rivals and endings', () => {
    it('gives every rival a class, a duel and something to say', () => { for (const r of RIVALS) { expect(CLASSES[r.classId], r.id).toBeDefined(); expect(BOSSES[r.boss].look).toBe(`rival:${r.id}`); for (const v of Object.values(r)) expect(v === '' || Array.isArray(v) && !v.length, r.id).toBe(false); } });
    it('has pages, a song and room for names in every ending', () => { for (const e of Object.values(ENDINGS)) { expect(PAGES[e.id].length, e.id).toBeGreaterThan(2); expect(SONGS[e.song], e.id).toBeDefined(); } expect(PAGES.dawn.some(p => p.text.includes('#'))).toBe(true); });
});

describe('music', () => {
    it('has a song for every land and every guardian, and no two alike', () => {
        for (const b of WILDS) expect(SONGS[b], b).toBeDefined(); BOSSES.forEach((_, i) => expect(SONGS[songOfBoss(i)], `guardian ${i}`).toBeDefined()); const all = Object.values(SONGS); expect(new Set(all.map(s => s.name)).size).toBe(all.length); const own = all.filter(s => s.kind !== 'story'); expect(new Set(own.map(s => s.a)).size).toBe(own.length); // Lanternrest's tune comes back in two of the endings, on purpose.
    });
    it('writes every line exactly four bars long, in reach of the players', () => {
        for (const s of Object.values(SONGS)) for (const l of [s.a, s.b]) { expect(lineLength(l), `${s.id}: ${l}`).toBe(s.beats * 8); for (const n of read(l)) { const midi = s.root + 12 * (Math.floor(n.step / 7) + 1) + SCALES[s.scale][((n.step % 7) + 7) % 7]; expect(midi, s.id).toBeGreaterThan(44); expect(midi, s.id).toBeLessThan(97); } }
    });
    it('starts most bars on a note of the chord underneath', () => {
        for (const s of Object.values(SONGS)) { let fit = 0, all = 0; for (const [l, ch] of [[s.a, s.chords], [s.b, s.turn]] as const) for (const n of read(l)) { const bar = s.beats * 2; if (n.at % bar) continue; all++; if ([0, 2, 4, 6].includes((((n.step - (ch[Math.floor(n.at / bar)] - 1)) % 7) + 7) % 7)) fit++; } expect(fit / all, s.id).toBeGreaterThanOrEqual(0.74); }
    });
});

describe('floors people draw', () => {
    const real = (n: number): Floor => { for (let i = 0; ; i++) { const f = fromLevel(seeded(`draw${n}:${i}`, () => new Level(1 + n % 14, {}, false, 42)), `Floor ${n}`); if (f) return tidy(f); } };
    it('come back from a code exactly as they were', () => {
        for (let n = 0; n < 25; n++) { const f = real(n), code = encode(f), g = decode(code)!; expect(g, code.slice(0, 40)).not.toBeNull(); expect(g).toEqual(f); expect(encode(g)).toBe(code); expect(code.length).toBeLessThan(LIMITS.code); expect(decode(`https://example.com/play#floor=${code}`)).toEqual(f); }
        const f = blankFloor(24); f.name = 'Käse & “Brötchen” 🧀'; f.things.push({ kind: 'sign', x: 10, y: 9, text: 'Achtung, baby' }, { kind: 'monster', x: 11, y: 11, who: 'Ogre', elite: true }, { kind: 'guardian', x: 12, y: 12, who: '4' }); expect(decode(encode(f))).toEqual(f);
    });
    it('throws away anything that is not a whole, honest floor', () => {
        const code = encode(real(3)); for (const bad of ['', 'LR1', 'hello', null, undefined, 42, {}, 'LR1' + 'A'.repeat(99), 'LR1' + 'A'.repeat(90000), code.slice(0, -1), code.slice(0, 60), code + 'AA', code.replace('LR1', 'LR2'), '<script>alert(1)</script>']) expect(decode(bad), String(bad).slice(0, 30)).toBeNull();
        // Change any one character and it no longer adds up. Whatever still opens has to be a proper floor.
        let caught = 0; for (let i = 3; i < 403; i++) { const c = code[i] === 'A' ? 'B' : 'A', g = decode(code.slice(0, i) + c + code.slice(i + 1)); if (!g) caught++; } expect(caught).toBe(400);
    });
    it('survives a forged checksum without hanging or letting nonsense in', () => {
        const forge = (b: number[]) => { let h = 0x811c9dc5; for (const x of b) { h ^= x; h = Math.imul(h, 0x01000193); } const c = (h ^ h >>> 16) & 0xffff; return 'LR1' + btoa(String.fromCharCode(...b, c >> 8, c & 255)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
        const honest = [...atob(encode(blankFloor(20)).slice(3).replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)).slice(0, -2); expect(decode(forge(honest))).not.toBeNull(); let opened = 0; const began = Date.now(), r = seeded('forge', () => Array.from({ length: 6000 }, () => Math.random()));
        for (let n = 0; n < 3000; n++) { const b = [...honest]; for (let k = 0; k < 1 + n % 3; k++) b[Math.floor((r[(n + k * 7) % 6000]) * b.length)] = (n * 31 + k * 97) % 256; const f = decode(forge(b)); if (!f) continue; opened++; expect(f.size).toBeGreaterThanOrEqual(LIMITS.min); expect(f.size).toBeLessThanOrEqual(LIMITS.max); expect(f.tiles).toHaveLength(f.size ** 2); expect(f.lands.every(l => BIOME_DB[l])).toBe(true); expect(f.things.length).toBeLessThanOrEqual(LIMITS.things); expect(f.name).not.toMatch(/[<>\p{C}]/u); for (const t of f.things) { expect(f.tiles[t.y * f.size + t.x]).toBe(FLOOR); if (t.kind === 'monster') expect(ENEMY_DB[t.who!]).toBeDefined(); } if (!problems(f).length) toLevel(f); }
        expect(opened).toBeGreaterThan(0); expect(Date.now() - began).toBeLessThan(8000);
    });
    it('keeps markup and hidden characters out of names and signs', () => { const f = blankFloor(20); f.name = '<img src=x onerror=alert(1)>\u202e\u0007evil'; f.things.push({ kind: 'sign', x: 9, y: 9, text: '<b>\u200bhi</b>' + 'x'.repeat(500) }); const g = decode(encode(f))!; expect(g.name).not.toMatch(/[<>\u202e\u0007]/); const s = g.things.find(t => t.kind === 'sign')!.text!; expect(s).not.toMatch(/[<>\u200b]/); expect(s.length).toBeLessThanOrEqual(LIMITS.text); });
    it('says what is wrong before anybody gets stuck', () => {
        const f = blankFloor(24), n = f.size, wall = (x: number, t: number) => { for (let y = 1; y < n - 1; y++) if (f.tiles[y * n + x] !== WALL || t !== WALL) f.tiles[y * n + x] = t; }; expect(problems(f)).toEqual([]); const mid = 12; wall(mid, WALL); expect(problems(f)[0]).toMatch(/reached/); f.tiles[12 * n + mid] = DOOR; expect(problems(f)[0]).toMatch(/key/); f.things.push({ kind: 'key', x: 9, y: 11 }); expect(problems(f)).toEqual([]); f.tiles[12 * n + mid] = CRACKED; expect(problems(f)).toEqual([]);
        expect(problems({ ...f, things: f.things.filter(t => t.kind !== 'start') }).length).toBeGreaterThan(0); expect(problems({ ...f, things: f.things.filter(t => t.kind !== 'stairs') }).length).toBeGreaterThan(0); f.tiles[12 * n + mid] = AIR; expect(Array.isArray(problems(f))).toBe(true);
    });
    it('turns into a real floor with everything where you put it', () => { for (let n = 0; n < 14; n++) { const f = real(n); if (problems(f).length) continue; const l = toLevel(f); expect(l.width).toBe(f.size); for (const e of l.entities) expect(l.isWall(e.x, e.y), e.type).toBe(false); expect(walk(l)[at(l, l.entities.find(e => e.type === 'stairs-down')!)]).toBeGreaterThanOrEqual(0); } });
});
