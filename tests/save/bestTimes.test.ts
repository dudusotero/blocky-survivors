import { describe, expect, it } from 'vitest';
import {
  BEST_TIMES_KEY,
  createBestTimeStore,
  parseBestTimes,
  recordRun,
} from '../../src/save/bestTimes';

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
  return {
    length: 0,
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

describe('recordRun', () => {
  it('makes the first run with a hero a new best (US3-1)', () => {
    expect(recordRun({}, 'dash', 42)).toEqual({ best: { dash: 42 }, isNew: true });
  });

  it('takes a longer run and keeps the other heroes (US3-1, US3-2)', () => {
    expect(recordRun({ dash: 42, orbit: 61 }, 'dash', 43)).toEqual({
      best: { dash: 43, orbit: 61 },
      isNew: true,
    });
    expect(recordRun({ dash: 42 }, 'brick', 10)).toEqual({
      best: { dash: 42, brick: 10 },
      isNew: true,
    });
  });

  it('leaves the best unchanged after an equal or shorter run (US3-2)', () => {
    expect(recordRun({ dash: 42 }, 'dash', 42)).toEqual({ best: { dash: 42 }, isNew: false });
    expect(recordRun({ dash: 42 }, 'dash', 30)).toEqual({ best: { dash: 42 }, isNew: false });
  });
});

describe('parseBestTimes', () => {
  it('counts missing or damaged text as no best and keeps only valid hero entries', () => {
    expect(parseBestTimes(null)).toEqual({});
    expect(parseBestTimes('{bad')).toEqual({});
    expect(parseBestTimes('[]')).toEqual({});
    expect(parseBestTimes('{"dash":"x","zzz":3,"orbit":61}')).toEqual({ orbit: 61 });
  });
});

describe('createBestTimeStore', () => {
  it('stores only hero keys and whole seconds (SC-006)', () => {
    const storage = memoryStorage();
    const store = createBestTimeStore(storage);
    store.write(recordRun(store.read(), 'dash', 125).best);
    store.write(recordRun(store.read(), 'orbit', 61).best);
    expect([...storage.items.keys()]).toEqual([BEST_TIMES_KEY]);
    expect(JSON.parse(storage.items.get(BEST_TIMES_KEY)!)).toEqual({ dash: 125, orbit: 61 });
    expect(createBestTimeStore(storage).read()).toEqual({ dash: 125, orbit: 61 });
  });

  it('keeps the last written best when storage throws, and never throws (SC-006)', () => {
    for (const storage of [throwingStorage(), null]) {
      const store = createBestTimeStore(storage);
      expect(store.read()).toEqual({});
      store.write({ dash: 42 });
      expect(store.read()).toEqual({ dash: 42 });
    }
  });
});
