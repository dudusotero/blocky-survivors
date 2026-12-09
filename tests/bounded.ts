/**
 * Calls `step` until `done()` holds and returns how many calls it took. Fails the test with a clear
 * message after `max` calls instead of looping forever: a synchronous loop blocks the event loop, so
 * Vitest's per-test timeout can never stop it, only this bound can.
 */
export function stepUntil(
  done: () => boolean,
  step: () => void,
  max: number,
  what: string,
): number {
  let calls = 0;
  while (!done()) {
    if (calls >= max) throw new Error(`${what}: not reached after ${max} steps`);
    step();
    calls += 1;
  }
  return calls;
}
