import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BOSSES, bossFor, isBossDepth, pace, setPace } from '../src/data/world';
import { BRIEF_TIMES, briefLine, briefMedal } from '../src/engine/brief';
import { Level } from '../src/engine/Level';
import { seeded } from '../src/engine/rng';

describe('a short night', () => {
    beforeAll(() => setPace(true)); afterAll(() => setPace(false));
    it('has a guardian on every second floor, and the last one is Xul’thaen', () => { expect([1, 2, 3, 4, 5, 6].map(isBossDepth)).toEqual([false, true, false, true, false, true]); expect(bossFor(6)).toBe(BOSSES[3]); expect(new Set([2, 4, 6].map(d => bossFor(d).name)).size).toBe(3); });
    it('has smaller floors, and a friend waiting on the first', () => { for (let n = 0; n < 40; n++) for (let d = 1; d <= 6; d++) { const l = seeded(`b${n}:${d}`, () => new Level(d, { companion: () => ({ name: 'A' }) })), f = l.flood(Math.floor(l.spawnX / 64), Math.floor(l.spawnY / 64)), s = l.entities.find(e => e.type === 'stairs-down')!; expect(l.width).toBeLessThan(44); expect(f[Math.floor(s.y / 64) * l.width + Math.floor(s.x / 64)]).toBeGreaterThan(0); if (isBossDepth(d)) expect(l.bossAlive).toBe(true); } });
    it('gives medals for going home early', () => { expect([BRIEF_TIMES[0], BRIEF_TIMES[1], BRIEF_TIMES[2], BRIEF_TIMES[2] + 1].map(briefMedal)).toEqual([3, 2, 1, 0]); expect(briefLine(61, 2, 6)).toContain('1:01'); });
});
it('goes back to the long way down afterwards', () => { expect(pace.brief).toBe(false); expect(isBossDepth(3)).toBe(true); expect(isBossDepth(2)).toBe(false); });
