import { describe, expect, it } from 'vitest';
import {
  laneEnd,
  overlapsCircle,
  overlapsLane,
  overlapsPath,
  overlapsWarning,
  pathLanes,
  pathPoints,
} from '../../src/core/areas';
import { TURN, turnCosSin } from '../../src/core/trig';
import type { Warning } from '../../src/core/types';

/** Hit tests of warning areas (specs/019-bosses-anvil research.md R6, SC-002). */

describe('overlapsCircle', () => {
  it('hits a square overlapping by one unit and misses one exactly touching', () => {
    // Circle at (0, 0), radius 64; square of half 20 to the right.
    expect(overlapsCircle(0, 0, 64, 83, 0, 20)).toBe(true);
    expect(overlapsCircle(0, 0, 64, 84, 0, 20)).toBe(false);
    // Corner of the square towards the centre: (60, 0) away on both axes from the corner (x−20, y−20).
    const d = 64 / Math.SQRT2;
    expect(overlapsCircle(0, 0, 64, d + 19, d + 19, 20)).toBe(true);
    expect(overlapsCircle(0, 0, 64, d + 21, d + 21, 20)).toBe(false);
  });

  it('hits a square whose centre is inside the circle', () => {
    expect(overlapsCircle(10, -5, 64, 10, -5, 12)).toBe(true);
  });
});

describe('overlapsLane', () => {
  // A lane from (0, 0), 240 long and half width 30.
  it('at angle 0: hits one unit inside every edge and misses exactly touching', () => {
    const lane = (x: number, y: number) => overlapsLane(0, 0, 0, 240, 30, x, y, 20);
    expect(lane(120, 49)).toBe(true);
    expect(lane(120, 50)).toBe(false);
    expect(lane(120, -49)).toBe(true);
    expect(lane(120, -50)).toBe(false);
    expect(lane(259, 0)).toBe(true);
    expect(lane(260, 0)).toBe(false);
    expect(lane(-19, 0)).toBe(true);
    expect(lane(-20, 0)).toBe(false);
  });

  it('at 630 (45°): misses a square touching the long edge at a corner, hits it one unit closer', () => {
    // Centre M = (120/√2, 120/√2); the across axis v = (−1/√2, 1/√2). The square's reach along v is
    // 20 × (1/√2 + 1/√2) = 20√2, so it touches the edge at |d·v| = 30 + 20√2.
    const m = 120 / Math.SQRT2;
    const reach = 30 + 20 * Math.SQRT2;
    const at = (offset: number) => [m - offset / Math.SQRT2, m + offset / Math.SQRT2] as const;
    const [hx, hy] = at(reach - 1);
    const [mx, my] = at(reach + 0.001);
    expect(overlapsLane(0, 0, TURN / 8, 240, 30, hx, hy, 20)).toBe(true);
    expect(overlapsLane(0, 0, TURN / 8, 240, 30, mx, my, 20)).toBe(false);
  });

  it('at 1000: hits and misses against hand-computed corners', () => {
    const { cos, sin } = turnCosSin(1000);
    // A point 100 along the lane and 30 + 20(|cos| + |sin|) − 1 across it: inside.
    const across = (k: number) => 30 + 20 * (Math.abs(cos) + Math.abs(sin)) + k;
    const point = (along: number, off: number) =>
      [along * cos - off * sin, along * sin + off * cos] as const;
    const [ix, iy] = point(100, across(-1));
    expect(overlapsLane(0, 0, 1000, 240, 30, ix, iy, 20)).toBe(true);
    // Beyond the far corner along both lane axes: outside.
    const [ox, oy] = point(240 + 20 * (Math.abs(cos) + Math.abs(sin)) + 1, 0);
    expect(overlapsLane(0, 0, 1000, 240, 30, ox, oy, 20)).toBe(false);
    // Far to the side: outside.
    const [sx, sy] = point(100, -across(1));
    expect(overlapsLane(0, 0, 1000, 240, 30, sx, sy, 20)).toBe(false);
  });
});

describe('overlapsWarning and laneEnd', () => {
  const lane: Warning = {
    boss: 1,
    attack: 'charge',
    shape: 'lane',
    x: 10,
    y: 20,
    radius: null,
    angle: TURN / 4,
    length: 300,
    halfWidth: 30,
    side: null,
    points: null,
    start: 0,
    land: 66,
  };
  const circle: Warning = {
    ...lane,
    attack: 'slam',
    shape: 'circle',
    radius: 64,
    angle: null,
    length: null,
    halfWidth: null,
  };

  it('tests the shape of the warning', () => {
    expect(overlapsWarning(lane, 10, 300, 12)).toBe(true);
    expect(overlapsWarning(lane, 100, 20, 12)).toBe(false);
    expect(overlapsWarning(circle, 10, 90, 12)).toBe(true);
    expect(overlapsWarning(circle, 10, 300, 12)).toBe(false);
  });

  it("gives a lane's far end and a circle's centre", () => {
    expect(laneEnd(lane)).toEqual({ x: 10, y: 320 });
    expect(laneEnd(circle)).toEqual({ x: 10, y: 20 });
  });
});

/** Streak's path (specs/024-bosses-streak-glyph research.md R5, SC-002). */
describe('pathPoints', () => {
  const near = (points: { x: number; y: number }[], expected: [number, number][]) => {
    expect(points).toHaveLength(expected.length);
    points.forEach((point, i) => {
      expect(point.x, `P${i}.x`).toBeCloseTo(expected[i]![0], 3);
      expect(point.y, `P${i}.y`).toBeCloseTo(expected[i]![1], 3);
    });
  };

  it('turns to the screen right for side +1 and to the left for side −1 at angle 0', () => {
    near(pathPoints(0, 0, 0, 200, 1), [
      [0, 0],
      [200, 0],
      [200, 160],
      [360, 160],
    ]);
    near(pathPoints(0, 0, 0, 200, -1), [
      [0, 0],
      [200, 0],
      [200, -160],
      [360, -160],
    ]);
  });

  it('follows angles 630 (45°) and 1000 against hand-computed points', () => {
    near(pathPoints(10, -10, 630, 100, 1), [
      [10, -10],
      [80.711, 60.711],
      [-32.426, 173.848],
      [80.711, 286.985],
    ]);
    near(pathPoints(0, 0, 1000, 100, -1), [
      [0, 0],
      [31.849, 94.793],
      [183.517, 43.835],
      [234.475, 195.503],
    ]);
  });
});

describe('overlapsPath', () => {
  // Path from (0, 0) at angle 0, lane 1 200 long, side +1, half width 24; hero squares of half 20.
  const area = { angle: 0, side: 1 as const, length: 200, points: pathPoints(0, 0, 0, 200, 1) };
  const hit = (x: number, y: number, half = 20) => overlapsPath(area, 24, x, y, half);

  it('has three lanes from P0, P1 and P2', () => {
    expect(pathLanes(area)).toEqual([
      { x: 0, y: 0, angle: 0, length: 200 },
      { x: 200, y: 0, angle: TURN / 4, length: 160 },
      { x: 200, y: 160, angle: 0, length: 160 },
    ]);
  });

  it('hits a square overlapping each lane by one unit and misses one just touching', () => {
    expect([hit(100, 43), hit(100, 44)]).toEqual([true, false]);
    expect([hit(243, 80), hit(244, 80)]).toEqual([true, false]);
    expect([hit(300, 203), hit(300, 204)]).toEqual([true, false]);
  });

  it('leaves the outer corner of each turn outside', () => {
    expect(hit(212, -12, 1)).toBe(false);
    expect(hit(188, 172, 1)).toBe(false);
  });

  it('is the path case of overlapsWarning', () => {
    const warning: Warning = {
      boss: 1,
      attack: 'path',
      shape: 'path',
      x: 0,
      y: 0,
      radius: null,
      angle: 0,
      length: 200,
      halfWidth: 24,
      side: 1,
      points: area.points,
      start: 0,
      land: 60,
    };
    expect([overlapsWarning(warning, 243, 80, 20), overlapsWarning(warning, 244, 80, 20)]).toEqual([
      true,
      false,
    ]);
  });
});
