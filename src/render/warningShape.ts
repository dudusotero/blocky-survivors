import { pathLanes, type PathArea } from '../core/areas';
import { STREAK_SEGMENT_STAGGER } from '../core/balance';
import { turnCosSin } from '../core/trig';
import type { Point, Warning } from '../core/types';

/**
 * The shape of a boss attack warning as drawn (specs/019-bosses-anvil research.md R17), as pure
 * view rules: a dashed contour exactly on the locked area and a fill growing inside it (from the
 * centre of a circle, from the boss along a lane or along Streak's path) that reaches the edge
 * exactly at the land tick (specs/024-bosses-streak-glyph research.md R12 for the path).
 * No Phaser here: unit-tested in tests/render/warningShape.test.ts.
 */

/** Length of one dash of the contour and of the gap after it, in world units. */
export const WARNING_DASH = 10;
export const WARNING_GAP = 6;
/** Run ticks of one pulse of the contour and fill alpha. */
export const WARNING_PULSE_TICKS = 20;

/** One straight dash of a contour. */
export interface Segment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** Four corners of a rectangle part of a lane. */
export type Quad = readonly [Point, Point, Point, Point];

/**
 * The fill at one moment: a circle of the grown radius, the lane's grown part as 4 corners, or the
 * grown parts of a path's lanes.
 */
export type WarningFill =
  | { readonly kind: 'circle'; readonly x: number; readonly y: number; readonly radius: number }
  | { readonly kind: 'lane'; readonly corners: Quad }
  | { readonly kind: 'path'; readonly parts: readonly Quad[] };

/** Share of the warning time gone at `tick` (a run tick, possibly between ticks), from 0 to 1. */
export function warningFraction(warning: Warning, tick: number): number {
  const span = warning.land - warning.start;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (tick - warning.start) / span));
}

/** The four corners of the lane part of half width `w` from (x, y) along `angle` for `length`. */
function corners(x: number, y: number, angle: number, length: number, w: number): Quad {
  const { cos, sin } = turnCosSin(angle);
  const ex = x + cos * length;
  const ey = y + sin * length;
  // v = (−sin, cos) points across the lane.
  return [
    { x: x - sin * w, y: y + cos * w },
    { x: ex - sin * w, y: ey + cos * w },
    { x: ex + sin * w, y: ey - cos * w },
    { x: x + sin * w, y: y - cos * w },
  ];
}

/** The four corners of the lane part from its start to `share` of its length. */
function laneCorners(warning: Warning, share: number): Quad {
  return corners(
    warning.x,
    warning.y,
    warning.angle ?? 0,
    (warning.length ?? 0) * share,
    warning.halfWidth ?? 0,
  );
}

/**
 * The four corners of a lane warning's whole length at half width `w` (Glyph's beam core and halo,
 * specs/024-bosses-streak-glyph research.md R12).
 */
export function beamQuad(warning: Warning, w: number): Quad {
  return corners(warning.x, warning.y, warning.angle ?? 0, warning.length ?? 0, w);
}

/** The total length of a path area's three lanes. */
export function pathLength(area: PathArea): number {
  return pathLanes(area).reduce((sum, lane) => sum + lane.length, 0);
}

/**
 * The parts of a path area's lanes of half width `w` from its start (P0) to `distance` along them,
 * one per lane reached: the whole path when `distance` is its length (a burning path).
 */
export function pathQuads(area: PathArea, w: number, distance: number): Quad[] {
  const out: Quad[] = [];
  let left = distance;
  for (const lane of pathLanes(area)) {
    if (left <= 0) break;
    out.push(corners(lane.x, lane.y, lane.angle, Math.min(lane.length, left), w));
    left -= lane.length;
  }
  return out;
}

/** The point halfway along a path area's lanes. */
export function pathMiddle(area: PathArea): Point {
  let left = pathLength(area) / 2;
  for (const lane of pathLanes(area)) {
    if (left <= lane.length) {
      const { cos, sin } = turnCosSin(lane.angle);
      return { x: lane.x + cos * left, y: lane.y + sin * left };
    }
    left -= lane.length;
  }
  return { x: area.points?.[0]?.x ?? 0, y: area.points?.[0]?.y ?? 0 };
}

/** The fill at `tick`. */
export function warningFill(warning: Warning, tick: number): WarningFill {
  const share = warningFraction(warning, tick);
  if (warning.shape === 'circle') {
    return { kind: 'circle', x: warning.x, y: warning.y, radius: (warning.radius ?? 0) * share };
  }
  if (warning.shape === 'path') {
    const w = warning.halfWidth ?? 0;
    return { kind: 'path', parts: pathQuads(warning, w, pathLength(warning) * share) };
  }
  return { kind: 'lane', corners: laneCorners(warning, share) };
}

/** Dashes along the straight edge from `a` to `b`, appended to `out`. */
function dashLine(a: Point, b: Point, out: Segment[]): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length <= 0) return;
  const ux = dx / length;
  const uy = dy / length;
  for (let at = 0; at < length; at += WARNING_DASH + WARNING_GAP) {
    const end = Math.min(length, at + WARNING_DASH);
    out.push({ x1: a.x + ux * at, y1: a.y + uy * at, x2: a.x + ux * end, y2: a.y + uy * end });
  }
}

/**
 * The dashed contour of the whole locked area: dashes of `WARNING_DASH` with gaps of `WARNING_GAP`
 * around a circle (each dash a chord between two points of the circle) or along the 4 edges of a
 * lane; a path's lane i (from 0) shows its edges from `start + STREAK_SEGMENT_STAGGER × i` on, at
 * run time `tick` (all of them when omitted).
 */
export function warningContour(warning: Warning, tick = Infinity): Segment[] {
  const out: Segment[] = [];
  if (warning.shape === 'circle') {
    const r = warning.radius ?? 0;
    const count = Math.max(4, Math.floor((2 * Math.PI * r) / (WARNING_DASH + WARNING_GAP)));
    const step = (2 * Math.PI) / count;
    const dash = step * (WARNING_DASH / (WARNING_DASH + WARNING_GAP));
    for (let i = 0; i < count; i++) {
      const a = i * step;
      out.push({
        x1: warning.x + Math.cos(a) * r,
        y1: warning.y + Math.sin(a) * r,
        x2: warning.x + Math.cos(a + dash) * r,
        y2: warning.y + Math.sin(a + dash) * r,
      });
    }
    return out;
  }
  if (warning.shape === 'path') {
    const w = warning.halfWidth ?? 0;
    pathLanes(warning).forEach((lane, i) => {
      if (tick < warning.start + STREAK_SEGMENT_STAGGER * i) return;
      const quad = corners(lane.x, lane.y, lane.angle, lane.length, w);
      for (let j = 0; j < 4; j++) dashLine(quad[j]!, quad[(j + 1) % 4]!, out);
    });
    return out;
  }
  const quad = laneCorners(warning, 1);
  for (let i = 0; i < 4; i++) dashLine(quad[i]!, quad[(i + 1) % 4]!, out);
  return out;
}

/** The centre of the area: a circle's centre, a lane's midpoint, halfway along a path. */
export function warningCentre(warning: Warning): Point {
  if (warning.shape === 'circle') return { x: warning.x, y: warning.y };
  if (warning.shape === 'path') return pathMiddle(warning);
  const { cos, sin } = turnCosSin(warning.angle ?? 0);
  const half = (warning.length ?? 0) / 2;
  return { x: warning.x + cos * half, y: warning.y + sin * half };
}

/** The pulsing alpha factor at `tick`, from 0.6 to 1 every `WARNING_PULSE_TICKS`. */
export function warningPulse(tick: number): number {
  const phase = (tick % WARNING_PULSE_TICKS) / WARNING_PULSE_TICKS;
  return 0.8 + 0.2 * Math.cos(phase * 2 * Math.PI);
}

/**
 * Run ticks of one flicker step of a burning path: 12, so one light-dark cycle takes 24 ticks
 * (2.5 cycles a second), under the 3 flashes a second of WCAG 2.3.1.
 */
export const BURN_FLICKER_TICKS = 12;

/** A burning path's fill alpha under Reduce effects: steady, between the two flicker steps. */
export const BURN_STEADY_ALPHA = 0.65;

/**
 * A burning path's fill alpha at run tick `tick`: 0.55 and 0.75 by turns every
 * `BURN_FLICKER_TICKS` ticks, or a steady `BURN_STEADY_ALPHA` under Reduce effects.
 */
export function burnAlpha(tick: number, reduce = false): number {
  if (reduce) return BURN_STEADY_ALPHA;
  return Math.floor(tick / BURN_FLICKER_TICKS) % 2 === 0 ? 0.55 : 0.75;
}
