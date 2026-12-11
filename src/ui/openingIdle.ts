/**
 * The select's idle count (specs/025-title-opening research.md R4, data-model.md `Idle count`): the
 * opening is due after `IDLE_MS` of frame time without input on the select.
 */

/** Milliseconds without input on the select before the opening starts. */
export const IDLE_MS = 15000;

export interface Idle {
  elapsedMs: number;
}

export function createIdle(): Idle {
  return { elapsedMs: 0 };
}

/** Counts from 0 again (an input, the select shown or resumed, the page visible again). */
export function restartIdle(idle: Idle): void {
  idle.elapsedMs = 0;
}

/** Adds one frame's time and returns whether the opening is due. */
export function advanceIdle(idle: Idle, deltaMs: number): boolean {
  idle.elapsedMs += deltaMs;
  return idle.elapsedMs >= IDLE_MS;
}
