import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { TARGET_HALF } from '../../src/core/balance';
import { ENEMY_KINDS, ENEMY_STATS } from '../../src/core/enemies';
import { createRun, stepRun } from '../../src/core/run';
import { walkToGems } from './scripts';

describe('balance pins without input (SC-001, SC-003)', () => {
  it('brings a Cube into view by 10 s, a kill by 30 s and game over before 3 min', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
    let firstInView = -1;
    let firstKill = -1;
    while (state.phase === 'running' && state.tick < 10800) {
      // No movement; a level-up takes the first offered upgrade.
      stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
      const inView = state.enemies.some(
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

describe('enemy sizes', () => {
  it('draws each kind at twice its collision half', () => {
    for (const kind of ENEMY_KINDS) {
      expect(VISUALS[`enemy.${kind}`].size, kind).toBe(2 * ENEMY_STATS[kind].half);
    }
  });
});

describe('levels (SC-002)', () => {
  it('reaches level 2 within the first minute when walking to the gems', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
    while (state.players[0]!.level < 2 && state.tick < 3600 && state.phase === 'running') {
      stepRun(state, walkToGems(state));
    }
    expect(state.players[0]!.level).toBe(2);
    expect(state.tick).toBeLessThan(3600);
  });
});
