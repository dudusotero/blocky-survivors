// How long each player of an open room's run has held it, by a pause or a pending choice
// (specs/033-open-rooms data-model.md "Hold clock", FR-006). One rule for all players: the own clock
// acts (src/net/coop.ts), the others only give the numbers on screen and say who drops first. Pure:
// time comes in as `now`, in milliseconds. Never part of the run state.

/** A player holds an open room's run at most this long at a time. */
export const HOLD_MS = 30000;
/** The last seconds of a hold show as a countdown. */
export const COUNTDOWN_S = 10;

export interface HoldClocks {
  /**
   * A new `tick` of the run sets every clock to 0; else the time since the last call is added for each
   * player with `holding[id]`, and the other clocks stand still.
   */
  advance(now: number, tick: number, holding: readonly boolean[]): void;
  /** The clock of `id` begins again: their page has got its run back. */
  restart(id: number): void;
  /** Milliseconds player `id` has held the run. */
  elapsed(id: number): number;
  /** Whether the hold of `id` has reached `HOLD_MS`. */
  expired(id: number): boolean;
  /** Whole seconds left, rounded up and never below 0, in the last `COUNTDOWN_S` of a hold; else null. */
  secondsLeft(id: number): number | null;
}

/** The clocks of `count` players, all at 0. */
export function createHoldClocks(count: number): HoldClocks {
  const held: number[] = Array.from({ length: count }, () => 0);
  let last: { now: number; tick: number } | null = null;
  let holds: readonly boolean[] = [];

  function elapsed(id: number): number {
    return held[id] ?? 0;
  }

  return {
    advance(now, tick, holding) {
      const passed = last === null ? 0 : now - last.now;
      if (last !== null && tick !== last.tick) held.fill(0);
      else holding.forEach((holds, id) => (held[id] = elapsed(id) + (holds ? passed : 0)));
      last = { now, tick };
      holds = holding;
    },
    restart(id) {
      held[id] = 0;
    },
    elapsed,
    expired: (id) => elapsed(id) >= HOLD_MS,
    secondsLeft(id) {
      if (holds[id] !== true) return null;
      const left = Math.max(0, Math.ceil((HOLD_MS - elapsed(id)) / 1000));
      return left <= COUNTDOWN_S ? left : null;
    },
  };
}
