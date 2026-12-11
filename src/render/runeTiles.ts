import { STRIKE_TICKS } from '../core/balance';
import type { Point } from '../core/types';

/**
 * Glyph's four rune tiles as drawn (specs/024-bosses-streak-glyph research.md R12), as a pure view
 * rule over run time: they orbit Glyph at `RUNE_ORBIT_RADIUS`, one turn every `RUNE_ORBIT_TICKS`,
 * while not thrown; during a Runes warning each flies from its orbit place to its circle's centre by
 * the warning's fraction, and during the strike back to its orbit place. No Phaser here: unit-tested
 * in tests/render/runeTiles.test.ts.
 */

/** Tiles circling Glyph. */
export const RUNE_COUNT = 4;
/** Orbit radius in world units. */
export const RUNE_ORBIT_RADIUS = 44;
/** Run ticks of one orbit turn (4 s). */
export const RUNE_ORBIT_TICKS = 240;

/** A Runes attack as the view remembers it: its circles' centres and its start and land ticks. */
export interface RuneThrow {
  readonly start: number;
  readonly land: number;
  readonly centres: readonly Point[];
}

/** Tile `i`'s orbit place around `glyph` at run time `at`. */
function orbit(glyph: Point, at: number, i: number): Point {
  const turn = 2 * Math.PI * (at / RUNE_ORBIT_TICKS + i / RUNE_COUNT);
  return {
    x: glyph.x + RUNE_ORBIT_RADIUS * Math.cos(turn),
    y: glyph.y + RUNE_ORBIT_RADIUS * Math.sin(turn),
  };
}

function lerp(a: Point, b: Point, share: number): Point {
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
}

/**
 * The four tiles' positions around `glyph` (the point they orbit) at run time `at` (a run tick,
 * possibly between ticks), given the last Runes attack `thrown` (null when none).
 */
export function runeTiles(glyph: Point, at: number, thrown: RuneThrow | null): Point[] {
  return Array.from({ length: RUNE_COUNT }, (_, i) => {
    const home = orbit(glyph, at, i);
    const centre = thrown?.centres[i];
    if (thrown === null || centre === undefined || at < thrown.start) return home;
    if (at <= thrown.land) {
      const span = thrown.land - thrown.start;
      return lerp(home, centre, span <= 0 ? 1 : (at - thrown.start) / span);
    }
    const back = (at - thrown.land) / STRIKE_TICKS;
    return back >= 1 ? home : lerp(centre, home, back);
  });
}
