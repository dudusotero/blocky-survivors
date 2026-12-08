import { TICKS_PER_SECOND } from '../core/balance';

/** Real time per core tick, in milliseconds. */
export const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Frame times longer than this (a stall, a hidden tab) count as this long. */
export const MAX_FRAME_MS = 250;
/** Most core ticks run in one frame; past it the game slows down instead of spiralling. */
export const MAX_TICKS_PER_FRAME = 5;

export interface FixedStep {
  /** Leftover real time to carry into the next frame, in milliseconds (always below `TICK_MS`). */
  readonly accumulator: number;
  /** Core ticks to run this frame, 0..`MAX_TICKS_PER_FRAME`. */
  readonly ticks: number;
  /** How far the frame is between the last tick and the next, in [0, 1), for drawing. */
  readonly alpha: number;
}

/**
 * One frame of the fixed-timestep loop: adds the frame time `deltaMs` (clamped to
 * [0, `MAX_FRAME_MS`]) to `accumulator` and says how many whole ticks to run. When the tick limit
 * is reached, the whole ticks left over are dropped and only the fraction of a tick is kept.
 */
export function advanceFixedStep(accumulator: number, deltaMs: number): FixedStep {
  let acc = accumulator + Math.min(Math.max(deltaMs, 0), MAX_FRAME_MS);
  let ticks = 0;
  while (acc >= TICK_MS && ticks < MAX_TICKS_PER_FRAME) {
    acc -= TICK_MS;
    ticks += 1;
  }
  if (acc >= TICK_MS) acc %= TICK_MS;
  return { accumulator: acc, ticks, alpha: acc / TICK_MS };
}
