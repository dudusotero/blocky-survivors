import { describe, expect, it } from 'vitest';
import { REVIVE_TICKS } from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import { createRun } from '../../src/core/run';
import { playerTagMarks, REVIVE_RING, reviveRingMarks } from '../../src/render/coopMarks';

// specs/022-coop-revive-four research.md R13: the revive ring and the player tags.

describe('co-op marks', () => {
  it('draws one ring per down, not away player, swept by its progress', () => {
    const state = createRun({
      seed: 7,
      heroes: ['dash', 'orbit', 'brick'],
      invulnerable: false,
      down: [1, 2],
    });
    state.players[1]!.revive = REVIVE_TICKS / 2;
    state.players[2]!.away = true;
    expect(reviveRingMarks(state)).toEqual([{ player: 1, share: 0.5 }]);
    state.phase = 'over';
    expect(reviveRingMarks(state)).toEqual([]);
  });

  it('draws no ring and no tag alone', () => {
    const state = createRun({ seed: 7, heroes: ['dash'], invulnerable: false });
    state.players[0]!.health = 0;
    expect(reviveRingMarks(state)).toEqual([]);
    expect(playerTagMarks(state, 0)).toEqual([]);
  });

  it('tags every other player above its hero', () => {
    const state = createRun({
      seed: 7,
      heroes: ['dash', 'orbit', 'brick', 'dash'],
      invulnerable: false,
    });
    const tags = playerTagMarks(state, 2);
    expect(tags.map((t) => [t.player, t.text])).toEqual([
      [0, 'P1'],
      [1, 'P2'],
      [3, 'P4'],
    ]);
    expect(tags[1]!.above).toBeGreaterThan(HERO_STATS.orbit.half);
    // Clear of a ring around the same hero.
    expect(tags[0]!.above).toBeGreaterThan(REVIVE_RING.radius + REVIVE_RING.width / 2);
  });
});
