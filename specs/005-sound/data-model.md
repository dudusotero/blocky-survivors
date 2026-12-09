# Data Model: Sound effects and an options screen with volume and mute

Extends the data models of specs 001 to 004; everything there still holds unless changed here. Decisions and rationale are in [research.md](./research.md).

## Run state (core, `src/core/types.ts`)

```ts
export type GameEventKind =
  | 'fire' | 'hit' | 'defeat' | 'hurt' | 'gem' | 'levelUp' | 'upgrade' | 'gameOver';

export interface GameEvent {
  readonly kind: GameEventKind;
  /** Player id the event concerns; -1 for gameOver (the whole run). */
  readonly player: number;
  /** Enemy kind for hit and defeat; null otherwise. */
  readonly enemy: EnemyKind | null;
  /** Occurrences in this step, ≥ 1. */
  count: number;
}

export interface RunState {
  // ... all fields of specs 001 to 004
  /** Game events of the last step that changed the run (research.md R1, R2). */
  events: GameEvent[];
}
```

- `createRun` starts with `events: []`.
- One entry per distinct `(kind, player, enemy)` in a step, in order of first occurrence; `recordEvent` increments `count` of a matching entry or appends one. The list therefore has at most 8 × players × 3 entries.
- Part of `hashState` (the whole state is hashed), so a run's hash values differ from spec 004's for the same seed and inputs; no test pins a hash value.
- No rule reads `events`.

### Step order (changes to spec 004's tick order)

`stepRun(state, commands): boolean`

1. **Decision step** (some player has an offer): for each player with an offer and a valid choice, in id order, apply it as before; before the first applied choice, clear `events`; record `upgrade` for that player. Return `true` if at least one choice was applied, else `false` (state unchanged).
2. **Run over**: return `false` (state unchanged).
3. **Tick**: clear `events`, then the steps of spec 004 in their order, recording:
   - move players, spawn, move enemies, recycle: no events;
   - `updateBolts`: per Bolt hit, `hit` (owner, enemy kind) if the enemy survives, else `defeat` (owner, enemy kind) via `defeatEnemy(state, index, player)`;
   - `fireWeapons`: Bolt shot made → `fire` (player); Pulse fires → `fire` (player), then per enemy in reach `hit` or `defeat`; Satellites per enemy touched → `hit` or `defeat` (player);
   - `applyContactDamage`: a living hero whose health went down → `hurt` (player), once per tick;
   - `applyRegeneration`: no event;
   - `updateGems`: each gem collected → `gem` (player); each level gained in `gainXp` → `levelUp` (player);
   - tick += 1; phase turns `over` in this tick → `gameOver` (player −1);
   - draw offers: no event (the `levelUp` was recorded when the level rose).
   Return `true`.

## Sound keys (`src/assets/manifest.ts`)

```ts
export interface SynthSound {
  readonly kind: 'synth';
  readonly wave: 'sine' | 'square' | 'triangle' | 'sawtooth';
  /** Note frequencies in Hz: steps of equal length, or one linear glide through them. */
  readonly notes: readonly number[];
  readonly glide: boolean;
  /** Seconds, well under 0.5. */
  readonly duration: number;
  /** Peak gain before the master output level, 0..1. */
  readonly gain: number;
}
/** Later: `SynthSound | RecordedSound`. */
export type SoundAsset = SynthSound;
export const SOUNDS: Record<SoundKey, SoundAsset>; // the ten entries of research.md R3
export type SoundKey =
  | 'sound.fire' | 'sound.hit' | 'sound.defeat' | 'sound.hurt' | 'sound.gem'
  | 'sound.levelUp' | 'sound.upgrade' | 'sound.start' | 'sound.gameOver' | 'sound.sample';
```

## Sound settings (`src/save/soundSettings.ts`, outside the run state)

| Field | Type | Range | Default |
|---|---|---|---|
| `volume` | integer step | 0..`VOLUME_STEPS` (10) | 6 |
| `muted` | boolean | — | false |

- Stored as JSON in `localStorage['blocky-survivors.sound']`, e.g. `{"volume":6,"muted":false}`; written on every change; read once at page load.
- Parsing: each field independently; a missing, wrong-typed or out-of-range field takes its default; unreadable JSON or a non-object gives both defaults.
- Storage blocked or throwing: an in-memory copy keeps the settings until reload; nothing is logged.
- Output level: `outputLevel({ volume, muted }) = muted || volume === 0 ? 0 : (volume / 10)²`.
- Transitions: `setVolume(step)` clamps to 0..10 and keeps `muted`; `toggleMute()` flips `muted` and keeps `volume`.

Saved data after this feature: `blocky-survivors.best` (spec 004) and `blocky-survivors.sound`; nothing else.

## Voices (`src/audio/select.ts`, view side, pure)

- `Voices.endTimes`: per sound key (all ten keys), the end times (seconds, audio clock) of sounds still playing or recently started.
- `selectSounds(events, voices, now)`: for each event in order and each of its `count` occurrences, key `EVENT_SOUNDS[kind]`; drop end times ≤ `now`; start it only if fewer than `voiceLimit(key)` remain (`VOICE_LIMIT`, 4, for every key except `sound.hurt`, which plays one at a time so a hero hurt every tick does not become a buzz), recording `now + SOUNDS[key].duration`. Returns the keys started, in order.
- `clearVoices(voices)` on `stopAll()`.

## SoundService state (`src/audio/sound.ts`, view side)

| Field | Meaning |
|---|---|
| `SoundService.settings` | current `SoundSettings`, from the store |
| `SoundService.started` | count per `SoundKey` of sources actually started since page load (all ten keys, 0 at first) |
| `SoundService.voices` | `Voices` tracker |

A source starts (and its count rises) only if: the audio context exists, the output level is > 0, and the key was selected (for events) or played directly (`sound.start`, `sound.sample`).

## OptionsScreen (view, `src/scenes/OptionsScene.ts`)

| State | Meaning |
|---|---|
| `OptionsScreen.from` | `'title'` or `'game'`, the scene paused under Options |
| `OptionsScreen.highlight` | 0 volume, 1 mute, 2 Back; starts at 0 |
| `OptionsScreen.press` | the pointer and button pressed, acted on when lifted over the same button |

Transitions: open (O, or the Options button) → `scene.pause(from)`, `scene.launch('options', { from })`; Back or Escape → `scene.stop('options')`, `scene.resume(from, { closedAt })`; `closedAt` is `performance.now()` at the close (the clock of `KeyboardEvent.timeStamp`); the resumed scene ignores key events with `timeStamp < closedAt`.

## Tests by rule

| Rule | Test |
|---|---|
| Each event kind recorded at its moment, with player and enemy kind | tests/core/events.test.ts |
| Events replaced per tick, by a decision step with a valid choice only; invalid choice leaves state and hash unchanged; `stepRun` return value | tests/core/events.test.ts, tests/core/offers.test.ts |
| Same seed and commands → same events and hash per tick | tests/core/determinism.test.ts |
| Voice limit: 50 defeats in one tick start ≤ 4; a stream of ticks never has > 4 of one key alive (SC-004, US3-1); a hurt every tick never has > 1 hurt sound alive | tests/audio/select.test.ts |
| Settings parse, defaults, clamp, store with throwing storage, stored text holds only the two fields (SC-005) | tests/save/soundSettings.test.ts |
| `outputLevel` 0 muted or at step 0, strictly rising per step | tests/save/soundSettings.test.ts |
| Options and pause-button layout fits at 1280×720, 390×844, 844×390, 640×280 | tests/ui/optionsLayout.test.ts |
| Snapshot `sound` and `events` fields | tests/debug/api.test.ts |
