import { describe, expect, it } from 'vitest';
import type { SoundPlayer } from '../../src/audio/player';
import { createSound } from '../../src/audio/sound';
import { createSoundSettingsStore, SOUND_SETTINGS_KEY } from '../../src/save/soundSettings';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

function fakePlayer(ready = true): SoundPlayer & { levels: number[] } {
  const levels: number[] = [];
  return {
    ready,
    levels,
    unlock() {},
    now: () => 0,
    setLevel: (l) => void levels.push(l),
    start: () => true,
    stopAll() {},
  };
}

describe('sound service (research.md R9)', () => {
  it('clamps the volume to a whole step 0..10 before saving it', () => {
    const storage = memoryStorage();
    const sound = createSound(fakePlayer(), createSoundSettingsStore(storage));
    sound.setVolume(99);
    expect(storage.getItem(SOUND_SETTINGS_KEY)).toBe('{"volume":10,"muted":false}');
    sound.setVolume(-3);
    expect(sound.settings().volume).toBe(0);
    sound.setVolume(4.6);
    expect(sound.settings().volume).toBe(5);
    sound.setVolume(Number.NaN);
    expect(sound.settings().volume).toBe(5);
  });

  it('applies the saved level at start and plays nothing while muted, keeping the volume', () => {
    const storage = memoryStorage();
    storage.setItem(SOUND_SETTINGS_KEY, '{"volume":5,"muted":true}');
    const player = fakePlayer();
    const sound = createSound(player, createSoundSettingsStore(storage));
    expect(player.levels).toEqual([0]);
    sound.playEvents([{ kind: 'fire', player: 0, enemy: null, count: 1 }]);
    sound.setVolume(6);
    sound.play('sound.start');
    expect(Object.values(sound.started()).every((n) => n === 0)).toBe(true);
    sound.toggleMute();
    expect(sound.settings()).toEqual({ volume: 6, muted: false });
    expect(sound.level()).toBeCloseTo(0.36);
  });

  it('counts a sound only when the player started it (no audio before the first gesture)', () => {
    const sound = createSound(fakePlayer(false), createSoundSettingsStore(null));
    sound.playEvents([{ kind: 'gem', player: 0, enemy: null, count: 1 }]);
    sound.play('sound.start');
    expect(sound.started()['sound.gem'] + sound.started()['sound.start']).toBe(0);
  });
});
