import { describe, expect, it } from 'vitest';
import type { SoundPlayer, ThemeState } from '../../src/audio/player';
import type { ThemeLoader, ThemeState as ThemeLoaderState } from '../../src/audio/theme';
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

function fakePlayer(
  ready = true,
  running = ready,
  usable = true,
): SoundPlayer & { levels: number[]; themes: number; theme: ThemeState; stops: number } {
  const levels: number[] = [];
  const player = {
    ready,
    levels,
    themes: 0,
    theme: 'off' as ThemeState,
    stops: 0,
    unlock() {},
    now: () => 0,
    running: () => running,
    usable: () => usable,
    setLevel: (l: number) => void levels.push(l),
    start: () => true,
    stopAll() {
      player.stops += 1;
      player.theme = 'off';
    },
    decode: () => null,
    startTheme() {
      player.themes += 1;
      player.theme = 'playing' as ThemeState;
      return 4;
    },
    fadeTheme(seconds: number) {
      player.theme = seconds > 0 ? 'fading' : 'off';
    },
    themeState: () => player.theme,
  };
  return player;
}

/** A theme loader that has already decoded (or never will), or in the given state. */
function fakeTheme(
  decoded: boolean,
  state: ThemeLoaderState = decoded ? 'decoded' : 'fetched',
): ThemeLoader & { prepared: number; urls: string[] } {
  const theme = {
    prepared: 0,
    urls: [] as string[],
    state: () => state,
    load: (url: string) => void theme.urls.push(url),
    prepare: () => void (theme.prepared += 1),
    buffer: () => (decoded ? ({ duration: 29.124 } as AudioBuffer) : null),
  };
  return theme;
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

  it('starts the opening theme only when it can be heard (specs/025-title-opening FR-005)', () => {
    const storage = memoryStorage();
    const player = fakePlayer();
    const theme = fakeTheme(true);
    const sound = createSound(player, createSoundSettingsStore(storage), theme);
    sound.loadTheme('theme.mp3');
    expect(theme.urls).toEqual(['theme.mp3']);
    expect(sound.startTheme(() => undefined)).toBe(4);
    expect(sound.themeState()).toBe('playing');
    sound.fadeTheme(0.5);
    expect(sound.themeState()).toBe('fading');
    // Muted, then at volume 0: silent, nothing started.
    sound.toggleMute();
    expect(sound.startTheme(() => undefined)).toBeNull();
    sound.toggleMute();
    sound.setVolume(0);
    expect(sound.startTheme(() => undefined)).toBeNull();
    expect(player.themes).toBe(1);
  });

  it('plays no theme before the first input or before it is decoded', () => {
    const early = fakePlayer(false);
    const before = createSound(early, createSoundSettingsStore(null), fakeTheme(true));
    expect(before.startTheme(() => undefined)).toBeNull();
    const notDecoded = fakePlayer();
    const theme = fakeTheme(false);
    const loading = createSound(notDecoded, createSoundSettingsStore(null), theme);
    expect(loading.startTheme(() => undefined)).toBeNull();
    // The opening start also asks for the decode, in case the first input came before the fetch.
    expect(theme.prepared).toBe(1);
    expect(early.themes + notDecoded.themes).toBe(0);
  });

  it('says whether an opening can start with its music (specs/032-opening-sound FR-003, FR-006)', () => {
    const readiness = (player: SoundPlayer, theme: ThemeLoader | null): string =>
      createSound(player, createSoundSettingsStore(null), theme).themeReadiness();
    expect(readiness(fakePlayer(), fakeTheme(true))).toBe('ready');
    expect(readiness(fakePlayer(true, false), fakeTheme(true))).toBe('waiting');
    expect(readiness(fakePlayer(), fakeTheme(false))).toBe('waiting');
    expect(readiness(fakePlayer(false), fakeTheme(false, 'fetching'))).toBe('waiting');
    expect(readiness(fakePlayer(), fakeTheme(false, 'failed'))).toBe('silent');
    expect(readiness(fakePlayer(), null)).toBe('silent');
    expect(readiness(fakePlayer(false, false, false), fakeTheme(false))).toBe('silent');
    const sound = createSound(fakePlayer(), createSoundSettingsStore(null), fakeTheme(true));
    sound.toggleMute();
    expect(sound.themeReadiness()).toBe('silent');
    sound.toggleMute();
    sound.setVolume(0);
    expect(sound.themeReadiness()).toBe('silent');
  });

  it('lets the opening replay while the sound runs or without audio support (specs/032-opening-sound FR-005)', () => {
    const mayReplay = (player: SoundPlayer): boolean =>
      createSound(player, createSoundSettingsStore(null), fakeTheme(true)).mayReplay();
    expect(mayReplay(fakePlayer())).toBe(true);
    expect(mayReplay(fakePlayer(true, false))).toBe(false);
    expect(mayReplay(fakePlayer(false, false, false))).toBe(true);
    // Whatever the volume or mute.
    for (const running of [true, false]) {
      const sound = createSound(
        fakePlayer(true, running),
        createSoundSettingsStore(null),
        fakeTheme(true),
      );
      sound.toggleMute();
      expect(sound.mayReplay()).toBe(running);
    }
  });

  it('stopAll also stops the theme (a hidden page is silent)', () => {
    const player = fakePlayer();
    const sound = createSound(player, createSoundSettingsStore(null), fakeTheme(true));
    sound.startTheme(() => undefined);
    sound.stopAll();
    expect(player.stops).toBe(1);
    expect(sound.themeState()).toBe('off');
  });
});
