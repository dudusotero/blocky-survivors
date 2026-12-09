import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { TARGET_HALF } from '../../src/core/balance';
import { ENEMY_KINDS, ENEMY_STATS } from '../../src/core/enemies';
import { HERO_KINDS } from '../../src/core/heroes';
import { createRun, stepRun } from '../../src/core/run';
import { walkToGems } from './scripts';

describe('balance pins without input (SC-001, SC-003)', () => {
  it('brings a Cube into view by 10 s, a kill by 30 s and game over before 3 min', () => {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
    let firstInView = -1;
    let firstKill = -1;
    while (state.phase === 'running' && state.tick < 10800) {
      // No movement; a level-up takes the first offered card.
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

  it('ends the run of every hero without input before 3 min, Orbit before 5 min (spec 001 SC-003 with the wave schedule)', () => {
    for (const hero of HERO_KINDS) {
      // Orbit's far satellites and tethers (specs/008-balance-lab research.md R6) hold a crowd off
      // a hero standing still a little longer than the other weapons do.
      const limit = hero === 'orbit' ? 18000 : 10800;
      // Card 1, not card 0: card 0 is always a level card (specs/009-build-slots research.md R5), so
      // a hero standing still would stack its own weapon to level 8, whose crowd damage (FR-008 a)
      // holds a still hero alive; whether that is wanted is left to the tuning phase (Phase 7).
      const state = createRun({ seed: 12345, heroes: [hero], invulnerable: false });
      while (state.phase === 'running' && state.tick < limit) {
        stepRun(state, [{ moveX: 0, moveY: 0, choice: 1 }]);
      }
      expect(state.phase, hero).toBe('over');
      expect(state.tick, hero).toBeLessThan(limit);
    }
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
