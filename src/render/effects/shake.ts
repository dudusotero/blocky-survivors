/** Ticks a camera shake lasts (specs/017-power-glow research.md R11). */
export const SHAKE_TICKS = 6;
/** Largest offset of a shake, in world units. */
export const SHAKE_MAX = 3;

/** The offsets of one shake, tick by tick, falling to rest: whole world units, at most `SHAKE_MAX`. */
const PATTERN: readonly (readonly [number, number])[] = [
  [3, -2],
  [-2, 2],
  [2, -1],
  [-1, 1],
  [1, 0],
  [0, -1],
];

/**
 * How far the world camera is moved `age` run ticks after the newest shake started: a small whole
 * offset for `SHAKE_TICKS` ticks, none before or after. A pure function of the run tick, so it holds
 * while the run holds.
 */
export function shakeOffset(age: number): { x: number; y: number } {
  const step = Math.floor(age);
  const offset = step >= 0 && step < SHAKE_TICKS ? PATTERN[step] : undefined;
  return offset === undefined ? { x: 0, y: 0 } : { x: offset[0], y: offset[1] };
}
