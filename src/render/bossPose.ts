import { STRIKE_TICKS } from '../core/balance';
import type { Boss } from '../core/types';

/**
 * A boss's pose cues as drawn (specs/019-bosses-anvil research.md R17): view-only offsets of its
 * image, never its body. Before a Charge it shakes (±1 px every 2 ticks) and its eyes glow; before
 * a Slam it rises up to `SLAM_RISE` px over the warning and drops back at the impact, a little
 * below its rest for `SLAM_DROP_TICKS`. Other warned moves keep the rest pose. Pure, so it holds
 * whenever the run holds.
 */

/** Highest rise before a Slam, in world units. */
export const SLAM_RISE = 6;
/** How far below its rest the boss lands at a Slam's impact, and for how many ticks. */
export const SLAM_DROP = 2;
export const SLAM_DROP_TICKS = 4;

export interface BossPose {
  /** Offset of the image in world units (y down). */
  readonly dx: number;
  readonly dy: number;
  /** The eyes glow (before a Charge). */
  readonly eyes: boolean;
}

const REST: BossPose = { dx: 0, dy: 0, eyes: false };

/**
 * The pose of `boss` at run time `at` (the tick plus the frame's share of the next), given the
 * time span `[start, land]` of its live warning (null when it has none).
 */
export function bossPose(
  boss: Pick<Boss, 'attack' | 'phase' | 'phaseEnd'>,
  at: number,
  warning: { readonly start: number; readonly land: number } | null,
): BossPose {
  if (boss.phase === 'warn' && warning !== null) {
    if (boss.attack === 'charge') {
      return { dx: Math.floor(at / 2) % 2 === 0 ? -1 : 1, dy: 0, eyes: true };
    }
    if (boss.attack === 'slam') {
      const span = warning.land - warning.start;
      const share = span <= 0 ? 1 : Math.min(1, Math.max(0, (at - warning.start) / span));
      return { dx: 0, dy: -SLAM_RISE * share, eyes: false };
    }
    return REST;
  }
  if (boss.phase === 'strike' && boss.attack === 'slam') {
    // The strike started at the land tick and lasts `STRIKE_TICKS`.
    const land = boss.phaseEnd - STRIKE_TICKS;
    if (at >= land && at - land < SLAM_DROP_TICKS) return { dx: 0, dy: SLAM_DROP, eyes: false };
  }
  return REST;
}
