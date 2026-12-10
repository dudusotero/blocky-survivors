import { describe, expect, it } from 'vitest';
import { createRun, stepRun } from '../../src/core/run';
import { pulseTicks } from '../../src/core/stats';
import { pulseFired } from '../../src/render/effects/weapons';

describe('Pulse moments (specs/017-power-glow FR-002, research.md R6)', () => {
  it('fires on each pulse and never before the first', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: true });
    const player = state.players[0]!;
    const slot = player.build.weapons[0]!;
    const interval = pulseTicks(player, slot);
    expect(interval).toBe(15);
    const fired: number[] = [];
    for (let i = 0; i < 3 * interval; i++) {
      if (pulseFired(slot.timer, pulseTicks(player, slot), state.tick)) fired.push(state.tick);
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
    }
    expect(fired).toEqual([interval, 2 * interval]);
  });

  it('follows the interval it is given', () => {
    // A 7-tick Pulse whose timer was just reset at tick 7 fires; a later tick of the wait does not.
    expect(pulseFired(7, 7, 7)).toBe(true);
    expect(pulseFired(6, 7, 8)).toBe(false);
    expect(pulseFired(7, 15, 7)).toBe(false);
  });
});
