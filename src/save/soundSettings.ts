/** Local storage entry of the sound settings as JSON, for example `{"volume":6,"muted":false}`. */
export const SOUND_SETTINGS_KEY = 'blocky-survivors.sound';

/** Volume steps above silence: the volume is an integer from 0 (silent) to `VOLUME_STEPS` (full). */
export const VOLUME_STEPS = 10;

export interface SoundSettings {
  /** Volume step, 0..VOLUME_STEPS. */
  readonly volume: number;
  readonly muted: boolean;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = Object.freeze({ volume: 6, muted: false });

function isVolume(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= VOLUME_STEPS;
}

/**
 * Sound settings from the stored text, each field on its own: a missing, wrong-typed or
 * out-of-range field takes its default; unreadable JSON or a non-object gives both defaults.
 */
export function parseSoundSettings(raw: string | null): SoundSettings {
  if (raw === null) return DEFAULT_SOUND_SETTINGS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_SOUND_SETTINGS;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return DEFAULT_SOUND_SETTINGS;
  }
  const { volume, muted } = data as Record<string, unknown>;
  return {
    volume: isVolume(volume) ? volume : DEFAULT_SOUND_SETTINGS.volume,
    muted: typeof muted === 'boolean' ? muted : DEFAULT_SOUND_SETTINGS.muted,
  };
}

/** Output level applied to every sound: 0 when muted or at step 0, else (volume / 10)², rising per step. */
export function outputLevel(settings: SoundSettings): number {
  if (settings.muted || settings.volume === 0) return 0;
  const share = settings.volume / VOLUME_STEPS;
  return share * share;
}

/** Reads and writes the sound settings; never throws. */
export interface SoundSettingsStore {
  read(): SoundSettings;
  write(settings: SoundSettings): void;
}

/**
 * A sound settings store over `storage` (null when the browser offers none) with an in-memory copy:
 * when storage is blocked, full or throws, the copy keeps the settings until the page is reloaded.
 * Storage errors are swallowed without logging.
 */
export function createSoundSettingsStore(storage: Storage | null): SoundSettingsStore {
  let copy: SoundSettings = DEFAULT_SOUND_SETTINGS;
  /** The last write did not reach storage: storage no longer holds the newest settings. */
  let behind = false;
  return {
    read(): SoundSettings {
      if (storage !== null && !behind) {
        try {
          copy = parseSoundSettings(storage.getItem(SOUND_SETTINGS_KEY));
        } catch {
          // Unreadable storage: keep the copy.
        }
      }
      return { ...copy };
    },
    write(settings: SoundSettings): void {
      copy = { volume: settings.volume, muted: settings.muted };
      behind = true;
      if (storage === null) return;
      try {
        storage.setItem(SOUND_SETTINGS_KEY, JSON.stringify(copy));
        behind = false;
      } catch {
        // Blocked or full storage: the copy lasts until reload.
      }
    },
  };
}
