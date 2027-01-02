import { describe, expect, it } from 'vitest';
import { isBossDepth } from '../src/data/world';
import { TILE } from '../src/engine/iso';
import { CRACKED, DOOR, FLOOR, Level, OPEN_DOOR } from '../src/engine/Level';

const FLOORS = Array.from({ length: 13 }, (_, i) => i + 1);
const reachable = (l: Level, f: Int16Array, e: { x: number; y: number }) => f[Math.floor(e.y / TILE) * l.width + Math.floor(e.x / TILE)] >= 0;

describe('level generation', () => {
    it.each(FLOORS)('floor %i can always be finished', depth => {
        for (let n = 0; n < 25; n++) {
            const l = new Level(depth), of = (t: string) => l.entities.filter(e => e.type === t);
            const walk = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE));
            expect(of('stairs-down')).toHaveLength(1); expect(of('stairs-up')).toHaveLength(depth > 1 ? 1 : 0); expect(of('npc').length).toBeGreaterThan(0);
            for (const e of l.entities) {
                expect(l.isWall(e.x, e.y), `${e.type} inside a wall`).toBe(e.use === 'landmark'); // those are the wall
                if (!e.hidden && !e.sky && ['stairs-down', 'npc', 'enemy', 'shrine', 'fountain'].includes(e.type)) expect(reachable(l, walk, e), `${e.type} cannot be reached`).toBe(true);
            }
            expect(of('enemy').length).toBeGreaterThan(4);
            expect(l.entities.filter(e => e.boss !== undefined).length).toBe(isBossDepth(depth) ? 1 : 0); expect(l.bossAlive).toBe(isBossDepth(depth));
            // Hidden rooms really are sealed, and really do open.
            const hidden = l.entities.filter(e => e.hidden); expect(l.cracks.length > 0).toBe(hidden.length > 0); hidden.forEach(e => expect(reachable(l, walk, e), `hidden ${e.type} lies open`).toBe(false));
            l.cracks.forEach(c => { expect(l.tiles[c.y][c.x]).toBe(CRACKED); l.tiles[c.y][c.x] = FLOOR; }); const inside = l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE)); hidden.forEach(e => expect(reachable(l, inside, e), `hidden ${e.type} stays sealed`).toBe(true));
            const doors = l.tiles.flat().filter(t => t === DOOR).length;
            expect(doors).toBe(l.hasVault ? 1 : 0);
            if (l.hasVault) {
                const chest = l.entities.find(e => e.isSpecial && !e.hidden)!; expect(reachable(l, walk, chest), 'vault must be sealed').toBe(false);
                const key = l.entities.find(e => e.carriesKey || e.item?.type === 'key')!; expect(key, 'vault without a key').toBeDefined(); expect(reachable(l, walk, key)).toBe(true);
                for (const row of l.tiles) row.forEach((t, x) => { if (t === DOOR) row[x] = OPEN_DOOR; });
                expect(reachable(l, l.flood(Math.floor(l.spawnX / TILE), Math.floor(l.spawnY / TILE)), chest), "an open vault leads nowhere").toBe(true);
            }
        }
    });
    it('never lets anything be shoved into a wall or off the map', () => {
        const l = new Level(5), e = { x: l.spawnX, y: l.spawnY };
        for (let i = 0; i < 4000; i++) { const a = Math.random() * 7, d = Math.random() * 900; l[i % 2 ? 'move' : 'walk'](e, Math.cos(a) * d, Math.sin(a) * d); expect(l.isWall(e.x, e.y)).toBe(false); }
    });
    it('survives being saved and loaded', () => {
        for (let d = 1; d <= 6; d++) {
            const a = new Level(d); a.updateFog(a.spawnX, a.spawnY); a.pins.push({ x: 5, y: 6 });
            const b = Level.deserialize(JSON.parse(JSON.stringify(a.serialize())));
            expect(b.tiles).toEqual(a.tiles); expect(b.biomeMap).toEqual(a.biomeMap); expect(b.weather).toBe(a.weather); expect(b.path).toEqual(a.path); expect(b.cracks).toEqual(a.cracks); expect(b.pins).toEqual(a.pins); expect(b.bossAlive).toBe(a.bossAlive); expect(b.entities.length).toBe(a.entities.length);
            expect(b.entities.map(e => [e.type, e.hp, e.carriesKey, e.inventory?.length])).toEqual(a.entities.map(e => [e.type, e.hp, e.carriesKey, e.inventory?.length]));
        }
    });
});
