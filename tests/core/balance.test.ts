import { describe, expect, it } from 'vitest';
import { TARGET_HALF } from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';

describe('balance pins without input (SC-001, SC-003)', () => {
  it('brings a Cube into view by 10 s, a kill by 30 s and game over before 3 min', () => {
    const state = createRun({ seed: 12345, playerCount: 1, invulnerable: false });
    let firstInView = -1;
    let firstKill = -1;
    while (state.phase === 'running' && state.tick < 10800) {
      stepRun(state, []);
      const inView = state.cubes.some(
        (c) => Math.abs(c.x) <= TARGET_HALF && Math.abs(c.y) <= TARGET_HALF,
      );
      if (firstInView < 0 && inView) firstInView = state.tick;
      if (firstKill < 0 && state.kills > 0) firstKill = state.tick;
    }
    expect(firstInView).toBeGreaterThan(0);
    expect(firstInView).toBeLessThanOrEqual(600);
    expect(firstKill).toBeGreaterThan(0);
    expect(firstKill).toBeLessThanOrEqual(1800);
    expect(state.phase).toBe('over');
    expect(state.tick).toBeLessThan(10800);
  });
});
