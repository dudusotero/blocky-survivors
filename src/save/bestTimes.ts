import { HERO_KINDS } from '../core/heroes';
import type { HeroKind } from '../core/types';

/** Best time of each hero played, in whole seconds survived. */
export type BestTimes = Partial<Record<HeroKind, number>>;

/**
 * Local storage entry of the best times as JSON, for example `{"dash":125}`; the game's other entries
 * are the sound settings, `blocky-survivors.sound` (`src/save/soundSettings.ts`), and the effects
 * settings, `blocky-survivors.effects` (`src/save/effectsSettings.ts`).
 */
export const BEST_TIMES_KEY = 'blocky-survivors.best';

function isHeroKind(key: string): key is HeroKind {
  return (HERO_KINDS as readonly string[]).includes(key);
}

/**
 * Best times from the stored text: keeps only entries with a hero key and a non-negative whole
 * number of seconds; anything unreadable (missing, not JSON, not an object, a bad entry) counts as no
 * best for that hero.
 */
export function parseBestTimes(raw: string | null): BestTimes {
  if (raw === null) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
  const best: BestTimes = {};
  for (const [key, value] of Object.entries(data)) {
    if (isHeroKind(key) && Number.isSafeInteger(value) && (value as number) >= 0) {
      best[key] = value as number;
    }
  }
  return best;
}

/**
 * Records a run of `seconds` with `hero`: a new best when the hero has none yet or this run lasted
 * longer (an equal time is not); the other heroes' bests are kept.
 */
export function recordRun(
  best: BestTimes,
  hero: HeroKind,
  seconds: number,
): { best: BestTimes; isNew: boolean } {
  const saved = best[hero];
  if (saved !== undefined && seconds <= saved) return { best, isNew: false };
  return { best: { ...best, [hero]: seconds }, isNew: true };
}

/** Reads and writes the best times; never throws. */
export interface BestTimeStore {
  read(): BestTimes;
  write(best: BestTimes): void;
}

/**
 * A best-time store over `storage` (null when the browser offers none) with an in-memory copy:
 * when storage is blocked, full or throws, the copy keeps the best times until the page is reloaded.
 * Storage errors are swallowed without logging.
 */
export function createBestTimeStore(storage: Storage | null): BestTimeStore {
  let copy: BestTimes = {};
  /** The last write did not reach storage: storage no longer holds the newest bests. */
  let behind = false;
  return {
    read(): BestTimes {
      if (storage !== null && !behind) {
        try {
          copy = parseBestTimes(storage.getItem(BEST_TIMES_KEY));
        } catch {
          // Unreadable storage: keep the copy.
        }
      }
      return { ...copy };
    },
    write(best: BestTimes): void {
      copy = { ...best };
      behind = true;
      if (storage === null) return;
      try {
        storage.setItem(BEST_TIMES_KEY, JSON.stringify(copy));
        behind = false;
      } catch {
        // Blocked or full storage: the copy lasts until reload.
      }
    },
  };
}

/** The browser's local storage, or null where reading it throws (some blocked-storage settings). */
export function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
