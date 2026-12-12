import { describe, expect, it } from 'vitest';
import { createHoldClocks, HOLD_MS } from '../../src/net/holdClock';

// The 30 s clock of an open room's run (specs/033-open-rooms data-model.md "Hold clock", FR-006).

describe('hold clocks', () => {
  it('runs for a player who holds the run and stands still for the others', () => {
    const clocks = createHoldClocks(2);
    clocks.advance(5000, 7, [true, false]);
    clocks.advance(15_000, 7, [true, false]);
    expect([clocks.elapsed(0), clocks.elapsed(1)]).toEqual([10_000, 0]);
    // Nobody else is connected for 8 s: the clock keeps what it has.
    clocks.advance(23_000, 7, [false, false]);
    clocks.advance(42_999, 7, [true, false]);
    expect(clocks.expired(0)).toBe(false);
    clocks.advance(43_000, 7, [true, false]);
    expect([clocks.expired(0), clocks.expired(1)]).toEqual([true, false]);
  });

  it('gives two choices in a row 30 s together, and begins again at a new tick', () => {
    const clocks = createHoldClocks(1);
    clocks.advance(0, 7, [true]);
    clocks.advance(20_000, 7, [true]);
    // The first choice is applied by a decision step: the same tick, the next offer already there.
    clocks.advance(20_100, 7, [true]);
    clocks.advance(HOLD_MS, 7, [true]);
    expect(clocks.expired(0)).toBe(true);
    clocks.advance(HOLD_MS + 16, 8, [true]);
    expect(clocks.elapsed(0)).toBe(0);
  });

  it('goes on through the last steps before a pause, but not from a hold before it', () => {
    const clocks = createHoldClocks(2);
    clocks.advance(0, 7, [true, false], [0]);
    clocks.advance(20_000, 7, [true, true], [0, 1]);
    clocks.advance(20_016, 8, [true, true], [0, 1]);
    expect([clocks.elapsed(0), clocks.elapsed(1)]).toEqual([20_016, 16 + 20_000]);
    // A tick between two pauses: the second one is a new hold.
    clocks.advance(20_032, 9, [false, true], [1]);
    clocks.advance(20_048, 10, [true, true], [0, 1]);
    expect(clocks.elapsed(0)).toBe(0);
  });

  it('begins again for one player alone when their page has got its run back', () => {
    const clocks = createHoldClocks(2);
    clocks.advance(0, 7, [true, true]);
    clocks.advance(25_000, 7, [true, true]);
    clocks.restart(1);
    expect([clocks.elapsed(0), clocks.elapsed(1)]).toEqual([25_000, 0]);
  });

  it('counts down the last 10 s in whole seconds, rounded up and never below 0', () => {
    const clocks = createHoldClocks(1);
    const at = (now: number): number | null => {
      clocks.advance(now, 7, [true]);
      return clocks.secondsLeft(0);
    };
    expect([0, 19_999, 20_000, 20_001, 29_999, 30_000, 45_000].map(at)).toEqual([
      null,
      null,
      10,
      10,
      1,
      0,
      0,
    ]);
    clocks.advance(45_000, 7, [false]);
    expect(clocks.secondsLeft(0)).toBeNull();
  });
});
