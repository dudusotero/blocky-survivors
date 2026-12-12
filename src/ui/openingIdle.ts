/**
 * The idle count of the title screen after an opening (specs/028-opening-first research.md R6,
 * specs/032-opening-sound research.md R7): the opening is due again after `IDLE_MS` of frame time
 * without input there, and stays due until it may replay (`Sound.mayReplay`). The title screen of a
 * page load counts nothing.
 */

/** Milliseconds without input on that title screen before the opening is due again. */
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
