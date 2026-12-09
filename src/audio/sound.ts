import { SOUND_KEYS, type SoundKey } from '../assets/manifest';
import type { GameEvent } from '../core/types';
import {
  outputLevel,
  VOLUME_STEPS,
  type SoundSettings,
  type SoundSettingsStore,
} from '../save/soundSettings';
import type { SoundPlayer } from './player';
import { clearVoices, createVoices, selectSounds } from './select';

/** The game's sound, shared by the scenes and the debug API (research.md R9). */
export interface Sound {
  settings(): SoundSettings;
  /** Clamps to a whole step 0..10, saves, applies the level and plays `sound.sample` unless silent. */
  setVolume(step: number): void;
  /** Flips mute, keeping the volume; saves and applies the level. */
  toggleMute(): void;
  /** Output level applied to every sound: 0 while muted or at step 0. */
  level(): number;
  /** Plays the sounds of one step's events, at most `voiceLimit(key)` of one key at once; nothing while silent. */
  playEvents(events: readonly GameEvent[]): void;
  /** Plays one sound directly (run start, volume sample); nothing while silent. */
  play(key: SoundKey): void;
  /** Stops every sound still playing. */
  stopAll(): void;
  /** Sounds actually started since the page loaded, per key (all ten keys). */
  started(): Readonly<Record<SoundKey, number>>;
}

/** A whole volume step in 0..VOLUME_STEPS; a value that is not a number keeps `current`. */
function clampVolume(step: number, current: number): number {
  if (Number.isNaN(step)) return current;
  return Math.min(VOLUME_STEPS, Math.max(0, Math.round(step)));
}

export function createSound(player: SoundPlayer, store: SoundSettingsStore): Sound {
  let settings = store.read();
  const voices = createVoices();
  const counts = {} as Record<SoundKey, number>;
  for (const key of SOUND_KEYS) counts[key] = 0;

  const level = (): number => outputLevel(settings);
  const startKey = (key: SoundKey): void => {
    if (player.start(key)) counts[key] += 1;
  };
  const apply = (next: SoundSettings): void => {
    settings = { volume: next.volume, muted: next.muted };
    store.write(settings);
    player.setLevel(level());
  };

  player.setLevel(level());

  return {
    settings: () => ({ ...settings }),
    setVolume(step: number): void {
      apply({ volume: clampVolume(step, settings.volume), muted: settings.muted });
      if (level() > 0 && player.ready) startKey('sound.sample');
    },
    toggleMute(): void {
      apply({ volume: settings.volume, muted: !settings.muted });
    },
    level,
    playEvents(events: readonly GameEvent[]): void {
      if (level() === 0 || !player.ready || events.length === 0) return;
      for (const key of selectSounds(events, voices, player.now())) startKey(key);
    },
    play(key: SoundKey): void {
      if (level() === 0 || !player.ready) return;
      startKey(key);
    },
    stopAll(): void {
      player.stopAll();
      clearVoices(voices);
    },
    started: () => ({ ...counts }),
  };
}
