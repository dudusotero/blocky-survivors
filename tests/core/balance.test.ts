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

  it('ends the run of every hero without input before 3 min, Orbit before 5 min, taking card 0 at each level-up (spec 001 SC-003 with the wave schedule)', () => {
    for (const hero of HERO_KINDS) {
      // Orbit's far satellites and tethers (specs/008-balance-lab research.md R6) hold a crowd off
      // a hero standing still a little longer than the other weapons do.
      const limit = hero === 'orbit' ? 18000 : 10800;
      for (const seed of [1, 2, 3, 4, 12345]) {
        const state = createRun({ seed, heroes: [hero], invulnerable: false });
        while (state.phase === 'running' && state.tick < limit) {
          stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }]);
        }
        expect(state.phase, `${hero} seed ${seed}`).toBe('over');
        expect(state.tick, `${hero} seed ${seed}`).toBeLessThan(limit);
      }
    }
  }, 60_000);
});

describe('enemy sizes', () => {
  it('keeps the collision halves and draws each kind from its art frame (specs/013-pixel-art)', () => {
    const halves = Object.fromEntries(ENEMY_KINDS.map((kind) => [kind, ENEMY_STATS[kind].half]));
    expect(halves).toEqual({ cube: 12, chip: 10, slab: 22 });
    const frames = Object.fromEntries(
      ENEMY_KINDS.map((kind) => [kind, VISUALS[`enemy.${kind}`].frameSize]),
    );
    expect(frames).toEqual({ cube: 32, chip: 32, slab: 64 });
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
