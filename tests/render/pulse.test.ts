import { describe, expect, it } from 'vitest';
import { PULSE_MIN_TICKS } from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';
import { pulseTicks } from '../../src/core/stats';
import { PULSE_FLASH_TICKS, pulseFlashShown } from '../../src/render/visuals';

describe('Pulse flash (US1 scenario 2)', () => {
  it('shows for PULSE_FLASH_TICKS ticks after each pulse and never before the first', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: true });
    const player = state.players[0]!;
    const slot = player.build.weapons[0]!;
    const interval = pulseTicks(player, slot);
    expect(interval).toBe(15);
    const shown: number[] = [];
    for (let i = 0; i < 3 * interval; i++) {
      if (pulseFlashShown(slot.timer, pulseTicks(player, slot), state.tick)) shown.push(state.tick);
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
    }
    const expected: number[] = [];
    for (const pulse of [interval, 2 * interval]) {
      for (let t = 0; t < PULSE_FLASH_TICKS; t++) expected.push(pulse + t);
    }
    expect(shown).toEqual(expected);
  });

  it('stays shorter than the shortest interval between pulses (research.md R8)', () => {
    expect(PULSE_FLASH_TICKS).toBeLessThan(PULSE_MIN_TICKS);
  });

  it('follows the interval it is given', () => {
    // A 7-tick Pulse whose timer was just reset at tick 7 shows; one tick before the reset it does not.
    expect(pulseFlashShown(7, 7, 7)).toBe(true);
    expect(pulseFlashShown(2, 7, 12)).toBe(true);
    expect(pulseFlashShown(1, 7, 13)).toBe(false);
    expect(pulseFlashShown(7, 15, 7)).toBe(false);
  });
});
