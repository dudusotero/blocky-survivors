import { describe, expect, it } from 'vitest';
import {
  createSoundSettingsStore,
  DEFAULT_SOUND_SETTINGS,
  outputLevel,
  parseSoundSettings,
  SOUND_SETTINGS_KEY,
  VOLUME_STEPS,
} from '../../src/save/soundSettings';

/** A Storage held in a Map, enough for the store. */
function memoryStorage(): Storage & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();
  return {
    items,
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

/** A Storage whose every access throws, as in a blocked private window. */
function throwingStorage(): Storage {
  const fail = (): never => {
    throw new Error('blocked');
  };
  return { length: 0, clear: fail, getItem: fail, key: fail, removeItem: fail, setItem: fail };
}

describe('parseSoundSettings', () => {
  it('defaults to volume 6, not muted', () => {
    expect(DEFAULT_SOUND_SETTINGS).toEqual({ volume: 6, muted: false });
  });

  it('gives the defaults for missing, unreadable or non-object text', () => {
    for (const raw of [null, '{bad', '[]']) {
      expect(parseSoundSettings(raw)).toEqual(DEFAULT_SOUND_SETTINGS);
    }
  });

  it('takes each field on its own, defaulting wrong-typed or out-of-range ones', () => {
    expect(parseSoundSettings('{"volume":"x","muted":1}')).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(parseSoundSettings('{"volume":11}')).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(parseSoundSettings('{"volume":3}')).toEqual({ volume: 3, muted: false });
    expect(parseSoundSettings('{"volume":0,"muted":true}')).toEqual({ volume: 0, muted: true });
  });
});

describe('outputLevel (SC-003)', () => {
  it('is 0 when muted or at step 0', () => {
    expect(outputLevel({ volume: 0, muted: false })).toBe(0);
    expect(outputLevel({ volume: 10, muted: true })).toBe(0);
  });

  it('rises strictly from step 1 to full', () => {
    let previous = 0;
    for (let volume = 1; volume <= VOLUME_STEPS; volume++) {
      const level = outputLevel({ volume, muted: false });
      expect(level).toBeGreaterThan(previous);
      previous = level;
    }
    expect(previous).toBe(1);
  });
});

describe('createSoundSettingsStore (SC-005)', () => {
  it('saves only the volume and mute and reads them back', () => {
    const storage = memoryStorage();
    createSoundSettingsStore(storage).write({ volume: 4, muted: true });
    expect(JSON.parse(storage.items.get(SOUND_SETTINGS_KEY)!)).toEqual({ volume: 4, muted: true });
    expect([...storage.items.keys()]).toEqual([SOUND_SETTINGS_KEY]);
    expect(createSoundSettingsStore(storage).read()).toEqual({ volume: 4, muted: true });
  });

  it('keeps the last written settings in memory when storage throws, never throwing', () => {
    const store = createSoundSettingsStore(throwingStorage());
    expect(store.read()).toEqual(DEFAULT_SOUND_SETTINGS);
    store.write({ volume: 2, muted: false });
    expect(store.read()).toEqual({ volume: 2, muted: false });
    const none = createSoundSettingsStore(null);
    none.write({ volume: 9, muted: true });
    expect(none.read()).toEqual({ volume: 9, muted: true });
  });
});
