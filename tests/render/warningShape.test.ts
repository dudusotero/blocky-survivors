import { describe, expect, it } from 'vitest';
import { TURN } from '../../src/core/trig';
import type { Warning } from '../../src/core/types';
import { pathPoints } from '../../src/core/areas';
import {
  BURN_FLICKER_TICKS,
  BURN_STEADY_ALPHA,
  burnAlpha,
  pathMiddle,
  warningCentre,
  warningContour,
  warningFill,
  warningFraction,
} from '../../src/render/warningShape';

/** Warnings as drawn (specs/019-bosses-anvil research.md R17). */

const slam: Warning = {
  boss: 1,
  attack: 'slam',
  shape: 'circle',
  x: 100,
  y: -50,
  radius: 64,
  angle: null,
  length: null,
  halfWidth: null,
  side: null,
  points: null,
  start: 1000,
  land: 1066,
};

const charge: Warning = {
  ...slam,
  attack: 'charge',
  shape: 'lane',
  radius: null,
  angle: TURN / 8,
  length: 300,
  halfWidth: 30,
};

describe('warning fill', () => {
  it('reaches the edge exactly at the land tick and half at start + 33', () => {
    expect(warningFraction(slam, 1000)).toBe(0);
    expect(warningFraction(slam, 1033)).toBe(0.5);
    expect(warningFraction(slam, 1066)).toBe(1);
    expect(warningFraction(slam, 1100)).toBe(1);
    expect(warningFill(slam, 1033)).toEqual({ kind: 'circle', x: 100, y: -50, radius: 32 });
    expect(warningFill(slam, 1066)).toEqual({ kind: 'circle', x: 100, y: -50, radius: 64 });
  });

  it('grows a lane from the boss: half its length at start + 33, all of it at land', () => {
    const half = warningFill(charge, 1033);
    const full = warningFill(charge, 1066);
    if (half.kind !== 'lane' || full.kind !== 'lane') throw new Error('lane expected');
    const along = (p: { x: number; y: number }) => (p.x - 100 + (p.y + 50)) / Math.SQRT2;
    expect(along(half.corners[1])).toBeCloseTo(150, 9);
    expect(along(full.corners[1])).toBeCloseTo(300, 9);
    expect(along(full.corners[0])).toBeCloseTo(0, 9);
  });
});

describe('warning contour', () => {
  it('puts every dash of a circle on the circle', () => {
    const dashes = warningContour(slam);
    expect(dashes.length).toBeGreaterThan(10);
    for (const d of dashes) {
      expect(Math.hypot(d.x1 - 100, d.y1 + 50)).toBeCloseTo(64, 9);
      expect(Math.hypot(d.x2 - 100, d.y2 + 50)).toBeCloseTo(64, 9);
    }
  });

  it("puts every dash of a lane on one of the lane's edges", () => {
    const dashes = warningContour(charge);
    expect(dashes.length).toBeGreaterThan(20);
    const across = (x: number, y: number) => (-(x - 100) + (y + 50)) / Math.SQRT2;
    const along = (x: number, y: number) => (x - 100 + (y + 50)) / Math.SQRT2;
    const onEdge = (x: number, y: number) =>
      Math.abs(Math.abs(across(x, y)) - 30) < 1e-9 ||
      Math.abs(along(x, y)) < 1e-9 ||
      Math.abs(along(x, y) - 300) < 1e-9;
    for (const d of dashes) {
      expect(onEdge(d.x1, d.y1)).toBe(true);
      expect(onEdge(d.x2, d.y2)).toBe(true);
      expect(Math.abs(across(d.x1, d.y1))).toBeLessThanOrEqual(30 + 1e-9);
      expect(along(d.x2, d.y2)).toBeLessThanOrEqual(300 + 1e-9);
    }
  });

  it("centres a lane's light on its midpoint", () => {
    const centre = warningCentre(charge);
    expect(centre.x).toBeCloseTo(100 + 150 / Math.SQRT2, 9);
    expect(centre.y).toBeCloseTo(-50 + 150 / Math.SQRT2, 9);
    expect(warningCentre(slam)).toEqual({ x: 100, y: -50 });
  });
});

/** Streak's path as drawn (specs/024-bosses-streak-glyph research.md R12). */
describe('path warning', () => {
  // From (0, 0) at angle 0: lane 1 to (200, 0), lane 2 down to (200, 160), lane 3 to (360, 160).
  const path: Warning = {
    ...slam,
    attack: 'path',
    shape: 'path',
    x: 0,
    y: 0,
    radius: null,
    angle: 0,
    length: 200,
    halfWidth: 24,
    side: 1,
    points: pathPoints(0, 0, 0, 200, 1),
    start: 1000,
    land: 1060,
  };
  /** Whether (x, y) lies on an edge of one of the three 48-wide lanes. */
  const onLaneEdge = (x: number, y: number): boolean => {
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    const within = (v: number, lo: number, hi: number) => v >= lo - 1e-9 && v <= hi + 1e-9;
    const lane1 =
      (near(Math.abs(y), 24) && within(x, 0, 200)) ||
      ((near(x, 0) || near(x, 200)) && within(y, -24, 24));
    const lane2 =
      (near(Math.abs(x - 200), 24) && within(y, 0, 160)) ||
      ((near(y, 0) || near(y, 160)) && within(x, 176, 224));
    const lane3 =
      (near(Math.abs(y - 160), 24) && within(x, 200, 360)) ||
      ((near(x, 200) || near(x, 360)) && within(y, 136, 184));
    return lane1 || lane2 || lane3;
  };

  it('shows lane 2 from start + 6 and lane 3 from start + 12, every dash on a lane edge', () => {
    const beyondLane1 = (tick: number) =>
      warningContour(path, tick).filter((d) => d.x1 > 200 + 1e-9 || d.x2 > 200 + 1e-9).length;
    expect(beyondLane1(1005)).toBe(0);
    expect(beyondLane1(1006)).toBeGreaterThan(0);
    const lane3 = (tick: number) =>
      warningContour(path, tick).filter((d) => d.y1 > 160 + 1e-9 || d.y2 > 160 + 1e-9).length;
    expect(lane3(1011)).toBe(0);
    expect(lane3(1012)).toBeGreaterThan(0);
    const all = warningContour(path);
    expect(all.length).toBeGreaterThan(60);
    for (const d of all) {
      expect(onLaneEdge(d.x1, d.y1), `${d.x1}, ${d.y1}`).toBe(true);
      expect(onLaneEdge(d.x2, d.y2), `${d.x2}, ${d.y2}`).toBe(true);
    }
  });

  it('fills half the polyline (260 of 520) at start + 30 and all of it at land', () => {
    const half = warningFill(path, 1030);
    if (half.kind !== 'path') throw new Error('a path fill');
    // 200 along lane 1 and 60 down lane 2.
    expect(half.parts).toHaveLength(2);
    expect(half.parts[1]![1].y).toBeCloseTo(60, 9);
    expect(half.parts[1]![1].x).toBeCloseTo(176, 9);
    const full = warningFill(path, 1060);
    if (full.kind !== 'path') throw new Error('a path fill');
    expect(full.parts).toHaveLength(3);
    expect(full.parts[2]![1].x).toBeCloseTo(360, 9);
  });

  it('lights the middle of the path, and a burn flickers between 0.55 and 0.75 every 12 ticks', () => {
    expect(warningCentre(path)).toEqual(pathMiddle(path));
    expect(pathMiddle(path).x).toBeCloseTo(200, 9);
    expect(pathMiddle(path).y).toBeCloseTo(60, 9);
    expect([0, 11, 12, 23, 24].map((tick) => burnAlpha(tick))).toEqual([
      0.55, 0.55, 0.75, 0.75, 0.55,
    ]);
    // At most 3 flashes a second (WCAG 2.3.1): a light-dark cycle of 2 steps takes at least 20 ticks.
    expect(2 * BURN_FLICKER_TICKS).toBeGreaterThanOrEqual(20);
  });

  it('draws a burn at a steady alpha under Reduce effects', () => {
    const alphas = Array.from({ length: 48 }, (_, tick) => burnAlpha(tick, true));
    expect(new Set(alphas)).toEqual(new Set([BURN_STEADY_ALPHA]));
  });
});
