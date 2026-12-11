import { describe, expect, it } from 'vitest';
import { STRIKE_TICKS } from '../../src/core/balance';
import { RUNE_ORBIT_RADIUS, runeTiles } from '../../src/render/runeTiles';

/** Glyph's rune tiles (specs/024-bosses-streak-glyph research.md R12, FR-004, FR-005). */

const GLYPH = { x: 100, y: 50 };
const THROWN = {
  start: 1000,
  land: 1066,
  centres: [
    { x: 330, y: 50 },
    { x: 405, y: 180 },
    { x: 180, y: 50 },
    { x: 405, y: -80 },
  ],
};

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

describe('rune tiles (T021)', () => {
  it('orbits four tiles at radius 44 around Glyph while not thrown', () => {
    for (const thrown of [null, THROWN]) {
      const tiles = runeTiles(GLYPH, 900, thrown);
      expect(tiles).toHaveLength(4);
      for (const tile of tiles) expect(distance(tile, GLYPH)).toBeCloseTo(RUNE_ORBIT_RADIUS, 9);
    }
  });

  it('reaches the circle centres at the land tick and is back around Glyph at the strike end', () => {
    expect(runeTiles(GLYPH, THROWN.land, THROWN)).toEqual(THROWN.centres);
    const midway = runeTiles(GLYPH, (THROWN.start + THROWN.land) / 2, THROWN);
    for (const tile of midway) expect(distance(tile, GLYPH)).toBeGreaterThan(RUNE_ORBIT_RADIUS);
    for (const tile of runeTiles(GLYPH, THROWN.land + STRIKE_TICKS, THROWN)) {
      expect(distance(tile, GLYPH)).toBeCloseTo(RUNE_ORBIT_RADIUS, 9);
    }
  });
});
