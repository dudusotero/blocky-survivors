/**
 * View-only randomness for effects (specs/017-power-glow research.md R3, R12): spark directions and
 * jitter. Never used by the core, so it can never change a run; tests inject a fixed seed.
 */
export interface ViewRandom {
  /** A number in [0, 1). */
  next(): number;
}

/** A xorshift32 source; the same seed gives the same sequence. */
export function createViewRandom(seed: number): ViewRandom {
  // xorshift never leaves 0, so a zero seed takes a fixed non-zero one.
  let s = seed >>> 0 || 0x9e3779b9;
  return {
    next(): number {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 0x1_0000_0000;
    },
  };
}

/**
 * A number in [0, 1) from a run tick and an index: jitter that changes only when the run tick does,
 * so it holds still while the run holds (research.md R12).
 */
export function tickHash(tick: number, index: number): number {
  let h = Math.imul(tick | 0, 0x27d4eb2d) ^ Math.imul(index | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 0x1_0000_0000;
}
