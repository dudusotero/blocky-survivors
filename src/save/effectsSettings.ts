/** Local storage entry of the effects settings as JSON, for example `{"reduce":false}`. */
export const EFFECTS_SETTINGS_KEY = 'blocky-survivors.effects';

export interface EffectsSettings {
  /** Reduce effects: no flashes or shakes and fewer particles (specs/017-power-glow FR-005). */
  readonly reduce: boolean;
}

export const DEFAULT_EFFECTS_SETTINGS: EffectsSettings = Object.freeze({ reduce: false });

/**
 * Effects settings from the stored text: a missing or wrong-typed `reduce`, unreadable JSON or a
 * non-object gives the default (`reduce: false`).
 */
export function parseEffectsSettings(raw: string | null): EffectsSettings {
  if (raw === null) return DEFAULT_EFFECTS_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_EFFECTS_SETTINGS;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return DEFAULT_EFFECTS_SETTINGS;
  }
  const { reduce } = data as Record<string, unknown>;
  return { reduce: typeof reduce === 'boolean' ? reduce : DEFAULT_EFFECTS_SETTINGS.reduce };
}

/** Reads and writes the effects settings; never throws. */
export interface EffectsSettingsStore {
  read(): EffectsSettings;
  write(settings: EffectsSettings): void;
}

/**
 * An effects settings store over `storage` (null when the browser offers none) with an in-memory
 * copy: when storage is blocked, full or throws, the copy keeps the settings until the page is
 * reloaded. Storage errors are swallowed without logging.
 */
export function createEffectsSettingsStore(storage: Storage | null): EffectsSettingsStore {
  let copy: EffectsSettings = DEFAULT_EFFECTS_SETTINGS;
  /** The last write did not reach storage: storage no longer holds the newest settings. */
  let behind = false;
  return {
    read(): EffectsSettings {
      if (storage !== null && !behind) {
        try {
          copy = parseEffectsSettings(storage.getItem(EFFECTS_SETTINGS_KEY));
        } catch {
          // Unreadable storage: keep the copy.
        }
      }
      return { ...copy };
    },
    write(settings: EffectsSettings): void {
      copy = { reduce: settings.reduce };
      behind = true;
      if (storage === null) return;
      try {
        storage.setItem(EFFECTS_SETTINGS_KEY, JSON.stringify(copy));
        behind = false;
      } catch {
        // Blocked or full storage: the copy lasts until reload.
      }
    },
  };
}
