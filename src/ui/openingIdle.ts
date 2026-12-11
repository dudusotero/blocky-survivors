/**
 * The title screen's idle count (specs/028-opening-first research.md R6, data-model.md `Idle count`):
 * the opening is due again after `IDLE_MS` of frame time without input on the title screen.
 */

/** Milliseconds without input on the title screen before the opening plays again. */
export const IDLE_MS = 15000;

export interface Idle {
  elapsedMs: number;
}

export function createIdle(): Idle {
  return { elapsedMs: 0 };
}

/** Counts from 0 again (an input, the title screen shown, the page visible again). */
export function restartIdle(idle: Idle): void {
  idle.elapsedMs = 0;
}

/** Adds one frame's time and returns whether the opening is due. */
export function advanceIdle(idle: Idle, deltaMs: number): boolean {
  idle.elapsedMs += deltaMs;
  return idle.elapsedMs >= IDLE_MS;
}
