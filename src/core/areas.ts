import { STREAK_PATH_END_LENGTH, STREAK_PATH_TURN_LENGTH } from './balance';
import { TURN, turnCosSin } from './trig';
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

/** One lane of a path: its start, integer angle (turn units) and length. */
export interface PathLane {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  readonly length: number;
}

/** The angle of a path's second lane: `side × TURN / 4` turned from the first (mod `TURN`). */
function turnedAngle(angle: number, side: 1 | -1): number {
  return (((angle + side * (TURN / 4)) % TURN) + TURN) % TURN;
}

/**
 * The four points of a Streak path (specs/024-bosses-streak-glyph research.md R5): P0 = (x, y);
 * lane 1 runs `length` along `angle` to P1, lane 2 `STREAK_PATH_TURN_LENGTH` along
 * `angle + side × TURN / 4` to P2 (side +1 is the screen right of lane 1, y growing downward),
 * lane 3 `STREAK_PATH_END_LENGTH` along `angle` again to P3.
 */
export function pathPoints(
  x: number,
  y: number,
  angle: number,
  length: number,
  side: 1 | -1,
): Point[] {
  const first = turnCosSin(angle);
  const turned = turnCosSin(turnedAngle(angle, side));
  const p1 = { x: x + first.cos * length, y: y + first.sin * length };
  const p2 = {
    x: p1.x + turned.cos * STREAK_PATH_TURN_LENGTH,
    y: p1.y + turned.sin * STREAK_PATH_TURN_LENGTH,
  };
  const p3 = {
    x: p2.x + first.cos * STREAK_PATH_END_LENGTH,
    y: p2.y + first.sin * STREAK_PATH_END_LENGTH,
  };
  return [{ x, y }, p1, p2, p3];
}

/** A path area: a path warning or a burning path (the fields both hold). */
export interface PathArea {
  readonly angle: number | null;
  readonly side: 1 | -1 | null;
  readonly length: number | null;
  readonly points: readonly Point[] | null;
}

/** The three lanes of a path area, from Streak's end (research.md R5). */
export function pathLanes(area: PathArea): PathLane[] {
  const points = area.points ?? [];
  const angle = area.angle ?? 0;
  const turned = turnedAngle(angle, area.side ?? 1);
  const p0 = points[0] ?? { x: 0, y: 0 };
  const p1 = points[1] ?? p0;
  const p2 = points[2] ?? p1;
  return [
    { x: p0.x, y: p0.y, angle, length: area.length ?? 0 },
    { x: p1.x, y: p1.y, angle: turned, length: STREAK_PATH_TURN_LENGTH },
    { x: p2.x, y: p2.y, angle, length: STREAK_PATH_END_LENGTH },
  ];
}

/** Whether the square overlaps any of the path's three lanes of `halfWidth` (research.md R5). */
export function overlapsPath(
  area: PathArea,
  halfWidth: number,
  px: number,
  py: number,
  half: number,
): boolean {
  return pathLanes(area).some((lane) =>
    overlapsLane(lane.x, lane.y, lane.angle, lane.length, halfWidth, px, py, half),
  );
}

/** Whether the square overlaps the area of `warning` (its circle, its lane or its path). */
export function overlapsWarning(warning: Warning, px: number, py: number, half: number): boolean {
  if (warning.shape === 'circle') {
    return overlapsCircle(warning.x, warning.y, warning.radius ?? 0, px, py, half);
  }
  if (warning.shape === 'path') {
    return overlapsPath(warning, warning.halfWidth ?? 0, px, py, half);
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

/**
 * A lane's far end: its start plus `length` along its angle (a circle's centre for a circle, a
 * path's last point for a path).
 */
export function laneEnd(warning: Warning): Point {
  if (warning.shape === 'circle') return { x: warning.x, y: warning.y };
  if (warning.shape === 'path') {
    const last = warning.points?.[warning.points.length - 1];
    if (last !== undefined) return { x: last.x, y: last.y };
  }
  const { cos, sin } = turnCosSin(warning.angle ?? 0);
  const length = warning.length ?? 0;
  return { x: warning.x + cos * length, y: warning.y + sin * length };
}
