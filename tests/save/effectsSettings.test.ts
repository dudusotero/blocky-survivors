import { describe, expect, it } from 'vitest';
import {
  createEffectsSettingsStore,
  DEFAULT_EFFECTS_SETTINGS,
  EFFECTS_SETTINGS_KEY,
  parseEffectsSettings,
} from '../../src/save/effectsSettings';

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

describe('parseEffectsSettings (SC-006)', () => {
  it('defaults to effects not reduced', () => {
    expect(DEFAULT_EFFECTS_SETTINGS).toEqual({ reduce: false });
  });

  it('reads a valid entry', () => {
    expect(parseEffectsSettings('{"reduce":true}')).toEqual({ reduce: true });
    expect(parseEffectsSettings('{"reduce":false}')).toEqual({ reduce: false });
  });

  it('gives the default for a missing entry or field, a wrong type, unreadable JSON or a non-object', () => {
    for (const raw of [
      null,
      '{}',
      '{"reduce":1}',
      '{"reduce":"true"}',
      '{bad',
      '[]',
      'null',
      '7',
    ]) {
      expect(parseEffectsSettings(raw)).toEqual(DEFAULT_EFFECTS_SETTINGS);
    }
  });
});

describe('createEffectsSettingsStore (US3 AS1, SC-006)', () => {
  it('saves only the setting and reads it back after a reload', () => {
    const storage = memoryStorage();
    createEffectsSettingsStore(storage).write({ reduce: true });
    expect(JSON.parse(storage.items.get(EFFECTS_SETTINGS_KEY)!)).toEqual({ reduce: true });
    expect([...storage.items.keys()]).toEqual([EFFECTS_SETTINGS_KEY]);
    // A new store over the same storage, as after a page reload.
    expect(createEffectsSettingsStore(storage).read()).toEqual({ reduce: true });
  });

  it('keeps the last written setting in memory when storage throws, never throwing', () => {
    const store = createEffectsSettingsStore(throwingStorage());
    expect(store.read()).toEqual(DEFAULT_EFFECTS_SETTINGS);
    store.write({ reduce: true });
    expect(store.read()).toEqual({ reduce: true });
    const none = createEffectsSettingsStore(null);
    none.write({ reduce: true });
    expect(none.read()).toEqual({ reduce: true });
  });
});
