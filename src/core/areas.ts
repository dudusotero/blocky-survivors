import { turnCosSin } from './trig';
import type { Point, Warning } from './types';

/**
 * Hit tests of boss warning areas (specs/019-bosses-anvil research.md R6): whether an axis-aligned
 * body square (centre (px, py), half side `half`) overlaps a circle or a lane, with `+ − × /`,
 * `Math.abs` and `Math.max` only. Every comparison is strict, as `overlaps` in `combat.ts` is, so a
 * square exactly touching the edge is outside.
 */

/** Whether the square overlaps the circle of centre (cx, cy) and `radius`: its closest point lies inside. */
export function overlapsCircle(
  cx: number,
  cy: number,
  radius: number,
  px: number,
  py: number,
  half: number,
): boolean {
  const qx = Math.max(Math.abs(px - cx) - half, 0);
  const qy = Math.max(Math.abs(py - cy) - half, 0);
  return qx * qx + qy * qy < radius * radius;
}

/**
 * Whether the square overlaps the lane starting at (x, y) along the integer `angle` (turn units),
 * `length` long and `halfWidth` wide on each side: separating axis tests on the two world axes and
 * the lane's two axes.
 */
export function overlapsLane(
  x: number,
  y: number,
  angle: number,
  length: number,
  halfWidth: number,
  px: number,
  py: number,
  half: number,
): boolean {
  const { cos, sin } = turnCosSin(angle);
  const halfLength = length / 2;
  const dx = px - (x + cos * halfLength);
  const dy = py - (y + sin * halfLength);
  const ac = Math.abs(cos);
  const as = Math.abs(sin);
  const reach = half * (ac + as);
  return (
    Math.abs(dx) < half + halfLength * ac + halfWidth * as &&
    Math.abs(dy) < half + halfLength * as + halfWidth * ac &&
    Math.abs(dx * cos + dy * sin) < halfLength + reach &&
    Math.abs(dy * cos - dx * sin) < halfWidth + reach
  );
}

/** Whether the square overlaps the area of `warning` (its circle or its lane). */
export function overlapsWarning(warning: Warning, px: number, py: number, half: number): boolean {
  if (warning.shape === 'circle') {
    return overlapsCircle(warning.x, warning.y, warning.radius ?? 0, px, py, half);
  }
  return overlapsLane(
    warning.x,
    warning.y,
    warning.angle ?? 0,
    warning.length ?? 0,
    warning.halfWidth ?? 0,
    px,
    py,
    half,
  );
}

/** A lane's far end: its start plus `length` along its angle (a circle's centre for a circle). */
export function laneEnd(warning: Warning): Point {
  if (warning.shape === 'circle') return { x: warning.x, y: warning.y };
  const { cos, sin } = turnCosSin(warning.angle ?? 0);
  const length = warning.length ?? 0;
  return { x: warning.x + cos * length, y: warning.y + sin * length };
}
