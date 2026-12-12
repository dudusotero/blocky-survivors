import { SOUND_KEYS, type SoundKey } from '../assets/manifest';
import type { GameEvent } from '../core/types';
import {
  outputLevel,
  VOLUME_STEPS,
  type SoundSettings,
  type SoundSettingsStore,
} from '../save/soundSettings';
import type { SoundPlayer, ThemeState } from './player';
import { clearVoices, createVoices, selectSounds } from './select';
import type { ThemeLoader } from './theme';

/**
 * Whether an opening can start with its music: `ready` now, not yet (`waiting`), or there is nothing
 * to wait for (`silent`; specs/032-opening-sound research.md R4).
 */
export type ThemeReadiness = 'ready' | 'waiting' | 'silent';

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
  /** Stops every sound still playing, the opening theme included. */
  stopAll(): void;
  /** Fetches the opening theme from `url`, once per page load, when the title screen shows. */
  loadTheme(url: string): void;
  /**
   * Starts the opening theme; its start time on the audio clock, or null (nothing plays) at output
   * level 0, without an audio context or before the theme is decoded (specs/025-title-opening
   * data-model.md `Opening status.music`). `onEnded` is called once when that theme stops.
   */
  startTheme(onEnded: () => void): number | null;
  /**
   * `silent` at output level 0, without audio support, without a theme or after its download or
   * decoding failed; `ready` once it is decoded and the audio context runs; `waiting` otherwise.
   */
  themeReadiness(): ThemeReadiness;
  /**
   * Whether the opening may play again by itself: while the audio context runs, whatever the volume
   * or mute, or in a browser without audio support (specs/032-opening-sound FR-005).
   */
  mayReplay(): boolean;
  /** Fades the theme to silence over `seconds` and stops it; 0 stops it at once. */
  fadeTheme(seconds: number): void;
  themeState(): ThemeState;
  /** The audio clock in seconds, 0 without a context. */
  now(): number;
  /** True while the audio context runs, so `now()` advances. */
  running(): boolean;
  /** Sounds actually started since the page loaded, per key (all 11 keys). */
  started(): Readonly<Record<SoundKey, number>>;
}

/** A whole volume step in 0..VOLUME_STEPS; a value that is not a number keeps `current`. */
function clampVolume(step: number, current: number): number {
  if (Number.isNaN(step)) return current;
  return Math.min(VOLUME_STEPS, Math.max(0, Math.round(step)));
}

export function createSound(
  player: SoundPlayer,
  store: SoundSettingsStore,
  theme: ThemeLoader | null = null,
): Sound {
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
    loadTheme(url: string): void {
      theme?.load(url);
    },
    startTheme(onEnded: () => void): number | null {
      if (theme === null || !player.ready) return null;
      theme.prepare();
      const buffer = theme.buffer();
      if (level() === 0 || buffer === null) return null;
      return player.startTheme(buffer, onEnded);
    },
    themeReadiness(): ThemeReadiness {
      if (level() === 0 || !player.usable()) return 'silent';
      if (theme === null || theme.state() === 'failed') return 'silent';
      return theme.state() === 'decoded' && player.running() ? 'ready' : 'waiting';
    },
    mayReplay: () => player.running() || !player.usable(),
    fadeTheme(seconds: number): void {
      player.fadeTheme(seconds);
    },
    themeState: () => player.themeState(),
    now: () => player.now(),
    running: () => player.running(),
    started: () => ({ ...counts }),
  };
}
