import { describe, expect, it } from 'vitest';
import { advanceFixedStep, MAX_TICKS_PER_FRAME, TICK_MS } from '../../src/scenes/fixedStep';

describe('advanceFixedStep', () => {
  it('runs one tick per tick of frame time and carries the rest', () => {
    const step = advanceFixedStep(0, TICK_MS * 1.5);
    expect(step.ticks).toBe(1);
    expect(step.accumulator).toBeCloseTo(TICK_MS * 0.5, 9);
    expect(step.alpha).toBeCloseTo(0.5, 9);
  });

  it('runs no tick on a short frame and accumulates it', () => {
    const first = advanceFixedStep(0, TICK_MS * 0.6);
    expect(first.ticks).toBe(0);
    const second = advanceFixedStep(first.accumulator, TICK_MS * 0.6);
    expect(second.ticks).toBe(1);
    expect(second.alpha).toBeCloseTo(0.2, 9);
  });

  it('runs 60 ticks for one second of 60 fps frames', () => {
    let acc = 0;
    let ticks = 0;
    for (let i = 0; i < 60; i++) {
      const step = advanceFixedStep(acc, 1000 / 60);
      acc = step.accumulator;
      ticks += step.ticks;
    }
    expect(ticks).toBeGreaterThanOrEqual(59);
    expect(ticks).toBeLessThanOrEqual(60);
  });

  it('caps the ticks per frame and drops whole ticks left over after a long frame', () => {
    const step = advanceFixedStep(0, 10_000);
    expect(step.ticks).toBe(MAX_TICKS_PER_FRAME);
    expect(step.accumulator).toBeLessThan(TICK_MS);
    expect(step.alpha).toBeGreaterThanOrEqual(0);
    expect(step.alpha).toBeLessThan(1);
  });

  it('ignores negative frame times', () => {
    expect(advanceFixedStep(0, -50)).toEqual({ accumulator: 0, ticks: 0, alpha: 0 });
  });
});
