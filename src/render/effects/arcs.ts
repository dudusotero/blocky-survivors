import { tickHash } from './random';

/** Most a jagged arc's corner leaves the straight line, in world units (research.md R12). */
export const ARC_JITTER = 7;
/** Length of one straight piece of a jagged arc, about, in world units. */
export const ARC_PIECE = 18;
/** Most pieces one arc has, so a long link stays cheap to draw. */
export const ARC_MAX_PIECES = 10;

/** A point of the plane, writable so arcs can reuse their buffers. */
export interface ArcPoint {
  x: number;
  y: number;
}

/**
 * The corners of a jagged electric arc from `from` to `to` (specs/017-power-glow FR-002, research.md
 * R12): the ends stay put and every corner between them leaves the straight line sideways by up to
 * `ARC_JITTER`, by a hash of `(tick, index)`, so the arc re-jitters every run tick and holds still
 * while the run holds. `out` is reused when given (no allocation per frame).
 */
export function jaggedArc(
  from: ArcPoint,
  to: ArcPoint,
  tick: number,
  index: number,
  out: ArcPoint[] = [],
): ArcPoint[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const pieces = Math.min(ARC_MAX_PIECES, Math.max(2, Math.round(length / ARC_PIECE)));
  // The unit normal of the straight line (none for a zero-length link).
  const nx = length > 0 ? -dy / length : 0;
  const ny = length > 0 ? dx / length : 0;
  for (let k = 0; k <= pieces; k++) {
    const t = k / pieces;
    const off = k === 0 || k === pieces ? 0 : (tickHash(tick, index * 16 + k) * 2 - 1) * ARC_JITTER;
    const point = out[k] ?? { x: 0, y: 0 };
    point.x = from.x + dx * t + nx * off;
    point.y = from.y + dy * t + ny * off;
    out[k] = point;
  }
  out.length = pieces + 1;
  return out;
}
