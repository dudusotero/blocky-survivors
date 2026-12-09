import { describe, expect, it } from 'vitest';
import { PULSE_INTERVAL } from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';
import { PULSE_FLASH_TICKS, pulseFlashShown } from '../../src/render/visuals';

describe('Pulse flash (US1 scenario 2)', () => {
  it('shows for PULSE_FLASH_TICKS ticks after each pulse and never before the first', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: true });
    const shown: number[] = [];
    for (let i = 0; i < 3 * PULSE_INTERVAL; i++) {
      if (pulseFlashShown(state.players[0]!.cooldown, state.tick)) shown.push(state.tick);
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
    }
    const expected: number[] = [];
    for (const pulse of [PULSE_INTERVAL, 2 * PULSE_INTERVAL]) {
      for (let t = 0; t < PULSE_FLASH_TICKS; t++) expected.push(pulse + t);
    }
    expect(shown).toEqual(expected);
    expect(PULSE_FLASH_TICKS).toBeLessThan(PULSE_INTERVAL);
  });
});
