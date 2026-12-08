# Contract: core, audio, save and layout interfaces — changes

Names are final; bodies follow [data-model.md](../data-model.md) and [research.md](../research.md).

## `src/core`

```ts
// types.ts
export type GameEventKind = 'fire' | 'hit' | 'defeat' | 'hurt' | 'gem' | 'levelUp' | 'upgrade' | 'gameOver';
export interface GameEvent { readonly kind: GameEventKind; readonly player: number; readonly enemy: EnemyKind | null; count: number; }
// RunState.events: GameEvent[]

// events.ts (new)
export function recordEvent(state: RunState, kind: GameEventKind, player: number, enemy?: EnemyKind | null, count?: number): void;

// run.ts
export function stepRun(state: RunState, commands: readonly InputCommand[]): boolean; // true when state.events was replaced

// combat.ts
export function defeatEnemy(state: RunState, index: number, player: number): void; // gains `player`
```

## `src/assets/manifest.ts`

```ts
export interface SynthSound { readonly kind: 'synth'; readonly wave: 'sine' | 'square' | 'triangle' | 'sawtooth'; readonly notes: readonly number[]; readonly glide: boolean; readonly duration: number; readonly gain: number; }
export type SoundAsset = SynthSound;
export const SOUNDS: { readonly 'sound.fire': SoundAsset; /* … ten keys, research.md R3 */ };
export type SoundKey = keyof typeof SOUNDS;
```

## `src/save/soundSettings.ts` (new)

```ts
export const SOUND_SETTINGS_KEY = 'blocky-survivors.sound';
export const VOLUME_STEPS = 10;
export interface SoundSettings { readonly volume: number; readonly muted: boolean; }
export const DEFAULT_SOUND_SETTINGS: SoundSettings; // { volume: 6, muted: false }
export function parseSoundSettings(raw: string | null): SoundSettings;
export function outputLevel(settings: SoundSettings): number;
export interface SoundSettingsStore { read(): SoundSettings; write(settings: SoundSettings): void; } // never throw
export function createSoundSettingsStore(storage: Storage | null): SoundSettingsStore;
```

`browserStorage()` stays in `src/save/bestTimes.ts` and is reused.

## `src/audio` (new; never imported by `src/core`, lint)

```ts
// select.ts (pure)
export const VOICE_LIMIT = 4;
export const EVENT_SOUNDS: Readonly<Record<GameEventKind, SoundKey>>;
export interface Voices { /* end times per key */ }
export function createVoices(): Voices;
export function clearVoices(voices: Voices): void;
export function selectSounds(events: readonly GameEvent[], voices: Voices, now: number): SoundKey[];

// player.ts (Web Audio)
export interface SoundPlayer {
  unlock(): void;                 // create the context on first call; resume it when not running
  readonly ready: boolean;        // a context exists
  now(): number;                  // context.currentTime, 0 without a context
  setLevel(level: number): void;  // master gain, 15 ms ramp
  start(key: SoundKey): boolean;  // true when a source was started
  stopAll(): void;
}
export function createSoundPlayer(): SoundPlayer; // silent, never throwing, without Web Audio

// sound.ts
export interface Sound {
  settings(): SoundSettings;
  setVolume(step: number): void;  // clamps, saves, applies the level, plays sound.sample unless muted or 0
  toggleMute(): void;             // saves, applies the level
  level(): number;
  playEvents(events: readonly GameEvent[]): void;
  play(key: SoundKey): void;      // sound.start
  stopAll(): void;
  started(): Readonly<Record<SoundKey, number>>;
}
export function createSound(player: SoundPlayer, store: SoundSettingsStore): Sound;
```

## `src/ui`

```ts
// optionsLayout.ts (new, pure)
export interface ButtonRect { x: number; y: number; width: number; height: number; }
export function optionsLayout(width: number, height: number): {
  title: { x: number; y: number; size: number };
  volume: { label: ButtonRect; minus: ButtonRect; bar: ButtonRect; plus: ButtonRect };
  mute: ButtonRect;
  back: ButtonRect;
};
export function pauseButtons(width: number, height: number, top: number): { options: ButtonRect; mute: ButtonRect };
export function selectOptionsButton(width: number, height: number, top: number): ButtonRect;

// text.ts — added to TEXT
options: 'Options', volume: 'Volume', mute: 'Mute', back: 'Back', soundOn: 'Sound: On', soundOff: 'Sound: Off',
on: 'On', off: 'Off',
optionsHint: 'Up/Down to pick, Left/Right for volume, Enter to toggle, Esc to go back',
// resumeHint gains "· O options · M mute"; selectHint gains "· O options"
```

## `src/scenes`

- `OptionsScene` (key `options`), constructor `(sound: Sound)`, start data `{ from: 'title' | 'game' }`.
- `TitleScene` and `GameScene` constructors gain the `Sound`; both ignore key events older than the last Options close (`Phaser.Scenes.Events.RESUME` data `closedAt`).
