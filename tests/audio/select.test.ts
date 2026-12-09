import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../../src/assets/manifest';
import {
  clearVoices,
  createVoices,
  selectSounds,
  VOICE_LIMIT,
  voiceLimit,
} from '../../src/audio/select';
import type { GameEvent } from '../../src/core/types';

const defeats = (count: number): GameEvent => ({ kind: 'defeat', player: 0, enemy: 'cube', count });

describe('voice limit (research.md R6, FR-003)', () => {
  it('starts at most 4 defeat sounds for 50 defeats in one tick (US3-1, SC-004)', () => {
    const started = selectSounds([defeats(50)], createVoices(), 0);
    expect(VOICE_LIMIT).toBe(4);
    expect(started).toEqual(Array(4).fill('sound.defeat'));
  });

  it('never has more than 4 defeat sounds alive over 120 ticks, and starts new ones as old ones end', () => {
    const voices = createVoices();
    const duration = SOUNDS['sound.defeat'].duration;
    const alive: number[] = [];
    let total = 0;
    for (let tick = 0; tick < 120; tick++) {
      const now = tick / 60;
      for (let i = alive.length - 1; i >= 0; i--) if (alive[i]! <= now) alive.splice(i, 1);
      const started = selectSounds([defeats(50)], voices, now);
      for (let i = 0; i < started.length; i++) alive.push(now + duration);
      total += started.length;
      expect(alive.length).toBeLessThanOrEqual(VOICE_LIMIT);
    }
    expect(total).toBeGreaterThan(VOICE_LIMIT * 10);
  });

  it('limits each key on its own', () => {
    const started = selectSounds(
      [defeats(4), { kind: 'hit', player: 0, enemy: 'slab', count: 4 }],
      createVoices(),
      0,
    );
    expect(started.filter((key) => key === 'sound.defeat')).toHaveLength(4);
    expect(started.filter((key) => key === 'sound.hit')).toHaveLength(4);
  });

  it('frees every key when the voices are cleared', () => {
    const voices = createVoices();
    selectSounds([defeats(4), { kind: 'gem', player: 0, enemy: null, count: 4 }], voices, 0);
    expect(selectSounds([defeats(1)], voices, 0)).toEqual([]);
    clearVoices(voices);
    expect(
      selectSounds([defeats(4), { kind: 'gem', player: 0, enemy: null, count: 4 }], voices, 0),
    ).toHaveLength(8);
  });

  it('plays the hurt sound one at a time for a hero hurt every tick', () => {
    const voices = createVoices();
    const hurt: GameEvent = { kind: 'hurt', player: 0, enemy: null, count: 1 };
    let total = 0;
    for (let tick = 0; tick < 60; tick++) {
      total += selectSounds([hurt], voices, tick / 60).length;
      expect(voices.endTimes['sound.hurt'].length).toBeLessThanOrEqual(1);
    }
    expect(voiceLimit('sound.hurt')).toBe(1);
    // One second of hurt ticks: about one sound per hurt-sound length, not 32.
    expect(total).toBeLessThanOrEqual(Math.ceil(1 / SOUNDS['sound.hurt'].duration));
    expect(total).toBeGreaterThan(1);
  });
});
