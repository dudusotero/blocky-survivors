import { describe, expect, it } from 'vitest';
import { TURN } from '../../src/core/trig';
import type { Warning } from '../../src/core/types';
import {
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
