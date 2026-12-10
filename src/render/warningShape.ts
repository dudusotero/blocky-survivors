import { turnCosSin } from '../core/trig';
import type { Point, Warning } from '../core/types';

/**
 * The shape of a boss attack warning as drawn (specs/019-bosses-anvil research.md R17), as pure
 * view rules: a dashed contour exactly on the locked area and a fill growing inside it (from the
 * centre of a circle, from the boss along a lane) that reaches the edge exactly at the land tick.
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

/** The fill at one moment: a circle of the grown radius, or the lane's grown part as 4 corners. */
export type WarningFill =
  | { readonly kind: 'circle'; readonly x: number; readonly y: number; readonly radius: number }
  | { readonly kind: 'lane'; readonly corners: readonly [Point, Point, Point, Point] };

/** Share of the warning time gone at `tick` (a run tick, possibly between ticks), from 0 to 1. */
export function warningFraction(warning: Warning, tick: number): number {
  const span = warning.land - warning.start;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (tick - warning.start) / span));
}

/** The four corners of the lane part from its start to `share` of its length. */
function laneCorners(warning: Warning, share: number): [Point, Point, Point, Point] {
  const { cos, sin } = turnCosSin(warning.angle ?? 0);
  const length = (warning.length ?? 0) * share;
  const w = warning.halfWidth ?? 0;
  const ex = warning.x + cos * length;
  const ey = warning.y + sin * length;
  // v = (−sin, cos) points across the lane.
  return [
    { x: warning.x - sin * w, y: warning.y + cos * w },
    { x: ex - sin * w, y: ey + cos * w },
    { x: ex + sin * w, y: ey - cos * w },
    { x: warning.x + sin * w, y: warning.y - cos * w },
  ];
}

/** The fill at `tick`. */
export function warningFill(warning: Warning, tick: number): WarningFill {
  const share = warningFraction(warning, tick);
  if (warning.shape === 'circle') {
    return { kind: 'circle', x: warning.x, y: warning.y, radius: (warning.radius ?? 0) * share };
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
 * lane.
 */
export function warningContour(warning: Warning): Segment[] {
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
  const corners = laneCorners(warning, 1);
  for (let i = 0; i < 4; i++) dashLine(corners[i]!, corners[(i + 1) % 4]!, out);
  return out;
}

/** The centre of the area: a circle's centre, a lane's midpoint. */
export function warningCentre(warning: Warning): Point {
  if (warning.shape === 'circle') return { x: warning.x, y: warning.y };
  const { cos, sin } = turnCosSin(warning.angle ?? 0);
  const half = (warning.length ?? 0) / 2;
  return { x: warning.x + cos * half, y: warning.y + sin * half };
}

/** The pulsing alpha factor at `tick`, from 0.6 to 1 every `WARNING_PULSE_TICKS`. */
export function warningPulse(tick: number): number {
  const phase = (tick % WARNING_PULSE_TICKS) / WARNING_PULSE_TICKS;
  return 0.8 + 0.2 * Math.cos(phase * 2 * Math.PI);
}
