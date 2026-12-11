import { describe, expect, it } from 'vitest';
import { laneEnd, overlapsCircle, overlapsLane, overlapsWarning } from '../../src/core/areas';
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
