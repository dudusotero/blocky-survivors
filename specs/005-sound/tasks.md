---
description: "Task list for sound effects and an options screen with volume and mute"
---

# Tasks: Sound effects and an options screen with volume and mute

**Input**: Design documents from `specs/005-sound/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core game logic and pure helpers (constitution III and VI), one per rule and per unit-testable acceptance scenario (data-model.md "Tests by rule"); scenarios that need a browser are verified once by Web QA following [quickstart.md](./quickstart.md). No tests for hypothetical timing or ordering.

**Organization**: phases map onto slice PRs (see "Slices" at the end): **Phase 1 = slice 1** (events in the core, settings store; no audible change), **Phase 2 = slice 2** (US1 and US3: sounds in the run, voice limit, M key), **Phases 3–4 = slice 3** (US2: Options screen, pause-screen buttons, polish).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US3)

---

## Phase 1: Foundational (game events in the core, sound settings) — slice 1

**Purpose**: the core records each step's events (FR-002, FR-008) and the settings module exists (FR-007); nothing plays yet, the game looks and plays as in spec 004.

- [x] T001 Add `GameEventKind`, `GameEvent` and `RunState.events` to src/core/types.ts (data-model.md "Run state", `GameEvent.kind`, `GameEvent.player`, `GameEvent.enemy`, `GameEvent.count`); create src/core/events.ts with `recordEvent` (contracts/core-api.md); `createRun` in src/core/run.ts starts with `events: []`
- [x] T002 Record events in src/core/combat.ts per data-model.md "Step order": `fire` when `fireBolt` makes a shot (once per shot); in `updateBolts` `hit` (owner, enemy kind) when the enemy survives; `defeatEnemy(state, index, player)` records `defeat` (player, enemy kind); `applyContactDamage` records `hurt` once per tick for a living hero whose health went down
- [x] T003 Record events in src/core/weapons.ts: `firePulse` records `fire` each time it fires and `hit` or `defeat` per enemy in reach; `fireSatellites` records `hit` or `defeat` per enemy touched; pass the player to `defeatEnemy`
- [x] T004 Record `gem` per gem collected and `levelUp` per level gained in src/core/gems.ts (`updateGems`, `gainXp`); in src/core/offers.ts `applyChoices` clears `state.events` before its first applied choice and records `upgrade`, returning whether it applied one; in src/core/run.ts `stepRun` returns `boolean` (data-model.md "Step order"): clears `events` at the start of a tick, records `gameOver` (player −1) when the phase turns `over`, returns `false` for a run over or a decision step without a valid choice
- [x] T005 [P] Unit tests in tests/core/events.test.ts (new): each kind is recorded at its moment with player and enemy kind (a Bolt hit on a Slab, a Bolt kill of a Chip, a Pulse with no enemy near records `fire`, Satellites hitting a Cube, contact `hurt`, a gem collected crossing a level records `gem` and `levelUp`, the last hero dying records `gameOver`); one entry per (kind, player, enemy) with `count` (Pulse defeating 5 Cubes gives one `defeat` entry with count 5); a tick replaces the previous tick's events; a run with `invulnerable` records no `hurt` and no `gem`
- [x] T006 [P] Extend tests/core/offers.test.ts (a decision step with a valid choice replaces events with one `upgrade` and returns `true`; without a valid choice returns `false` and leaves events and hash unchanged) and tests/core/determinism.test.ts (same seed and commands give equal `events` after every tick; changing an event's `count` changes the hash)
- [x] T007 [P] Add `**/audio`, `**/audio/**`, `**/save` and `**/save/**` to the `src/core/**` `no-restricted-imports` patterns in eslint.config.js (research.md R13, SC-006)
- [x] T008 [P] Create src/save/soundSettings.ts per contracts/core-api.md and data-model.md "Sound settings" (`SoundSettings.volume` 0..10 default 6, `SoundSettings.muted` default false): `SOUND_SETTINGS_KEY`, `VOLUME_STEPS`, `DEFAULT_SOUND_SETTINGS`, `parseSoundSettings` (each field independently), `outputLevel`, `createSoundSettingsStore(storage)` with an in-memory copy and every storage access in `try/catch` without logging
- [x] T009 [P] Unit tests in tests/save/soundSettings.test.ts (new): `parseSoundSettings` of `null`, `'{bad'`, `'[]'`, `'{"volume":"x","muted":1}'`, `'{"volume":11}'`, `'{"volume":3}'` (keeps 3, muted default); a store over throwing storage returns the last written settings and never throws; the stored text holds only `volume` and `muted`; `outputLevel` is 0 when muted or at step 0 and strictly rises from step 1 to 10 (SC-003, SC-005)
- [x] T010 [P] Add `events` (frozen copy of `state.events`) to `RunSnapshot` in src/debug/api.ts per contracts/debug-api.md and extend tests/debug/api.test.ts

**Checkpoint (slice 1)**: CI green; lint rejects an audio or save import in `src/core`; the game plays exactly as in spec 004, with `snapshot().run.events` filled.

---

## Phase 2: User Story 1 — hear the run (P1) and User Story 3 — sound never piles up (P2) — slice 2

**Goal**: every moment of FR-001 plays its synthesized sound during a run, at most 4 of one kind at once, silent while paused or hidden, unlocked by the first gesture; M toggles mute and the setting is saved.

**Independent Test**: quickstart.md rows Smoke (without Options), US1-1, US1-2, SC-006 hash, SC-006 fps; unit test for US3-1.

- [ ] T011 [US1] Add `SynthSound`, `SoundAsset`, `SOUNDS` (the ten entries of research.md R3) and `SoundKey` to src/assets/manifest.ts (data-model.md "Sound keys": `SynthSound.wave` one of sine, square, triangle, sawtooth; `SynthSound.duration` under 0.5 s; `SynthSound.gain` 0..1)
- [ ] T012 [P] [US3] Create src/audio/select.ts per contracts/core-api.md and data-model.md "Voices" (`Voices.endTimes` per key): `VOICE_LIMIT` 4, `EVENT_SOUNDS`, `createVoices`, `clearVoices`, `selectSounds(events, voices, now)` (no Web Audio, no Phaser)
- [ ] T013 [P] [US3] Unit tests in tests/audio/select.test.ts (new): one `defeat` event with count 50 starts at most 4 `sound.defeat` (US3-1, SC-004); over 120 ticks of 1/60 s each with 50 defeats no more than 4 `sound.defeat` voices are ever alive, and new ones start again as earlier ones end; limits are per key (4 defeats and 4 hits in one tick start 8); `clearVoices` frees every key
- [ ] T014 [US1] Create src/audio/player.ts (research.md R4, R5): `createSoundPlayer()` with a lazily created `AudioContext` (or `webkitAudioContext`) and master gain; `unlock` creates or resumes it; `start(key)` builds one oscillator with the `SOUNDS[key]` notes, glide or steps, 5 ms attack and exponential decay over `duration`, and returns `true`; `setLevel` ramps the master gain in 15 ms; `stopAll` stops every live source; without Web Audio or on any thrown error it does nothing and returns `false`, never logging
- [ ] T015 [US1] Create src/audio/sound.ts (research.md R9, data-model.md "Sound service state"): `createSound(player, store)` with `settings`, `setVolume` (clamps, saves, applies the level, plays `sound.sample` unless the level is 0), `toggleMute`, `level`, `playEvents` (nothing when the level is 0; else `selectSounds` with `player.now()` and `player.start` for each key), `play`, `stopAll` (player and voices), `started` (data-model.md `SoundService.started`: all ten keys from 0; a count rises only when `player.start` returned `true`)
- [ ] T016 [P] [US1] Saved-data docs (research.md R8, PR #34 review): rewrite the `BEST_TIMES_KEY` comment in src/save/bestTimes.ts (no longer "the game's only local storage entry"; name `blocky-survivors.sound` as the other); in CLAUDE.md "Debug and test mode" turn the "Best times" bullet into "Saved data" (one best time per hero in `blocky-survivors.best` and the sound settings in `blocky-survivors.sound`, both falling back to memory) and add `specs/005-sound/contracts/debug-api.md` and the `sound` and `events` snapshot fields to the snapshot bullet
- [ ] T017 [US1] In src/main.ts: `audio: { noAudio: true }` in the game config; create the `Sound` with `createSoundPlayer()` and `createSoundSettingsStore(browserStorage())`, apply the saved level; add `window` listeners (capture, passive) for `pointerup`, `touchend`, `click` and `keydown` calling `player.unlock()`, and a `keydown` listener for M (not `repeat`) calling `toggleMute()`; call `stopAll()` on the game's `HIDDEN` event; pass the `Sound` to `TitleScene` and `GameScene` constructors and to `installDebugApi`
- [ ] T018 [US1] In src/scenes/GameScene.ts: after each `stepRun` that returns `true` in `update` and in `choose`, call `sound.playEvents(state.events)` (never in `step(ticks)`); play `sound.start` in `startRun` unless in test mode; call `sound.stopAll()` in `pause()`; TitleScene only stores the `Sound` for slice 3
- [ ] T019 [US1] Add `sound: { volume, muted, level, started }` to `DebugSnapshot` in src/debug/api.ts per contracts/debug-api.md (present before any run) and extend tests/debug/api.test.ts
- [ ] T020 [US1] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; Web QA per quickstart.md rows Smoke (without the Options part), US1-1, US1-2 (Chromium and WebKit), SC-006 hash and SC-006 fps

**Checkpoint (slice 2)**: runs sound on desktop and phone after the first gesture; pausing or hiding silences; M mutes and the choice survives a reload.

---

## Phase 3: User Story 2 — set the volume or mute (P1) — slice 3

**Goal**: an Options screen from the select and the pause screen, a quick mute on the pause screen, O to open Options.

**Independent Test**: quickstart.md rows US2-1 keyboard and touch, US2-2, SC-003 reload, SC-003 landscape, SC-005 storage.

- [ ] T021 [P] [US2] Add `options`, `volume`, `mute`, `back`, `soundOn`, `soundOff`, `on`, `off` and `optionsHint` to `TEXT` in src/ui/text.ts, and extend `resumeHint` with "O options · M mute" and `selectHint` with "O options" (contracts/core-api.md); extend tests/ui/text.test.ts
- [ ] T022 [P] [US2] Create src/ui/optionsLayout.ts with `optionsLayout(width, height)`, `pauseButtons(width, height, top)` and `selectOptionsButton(width, height, top)` per research.md R10 and R11 (column `min(420, width − 32)` wide, buttons at least 56 px tall, smaller gaps and title on short screens; pause buttons side by side when they fit, else stacked)
- [ ] T023 [P] [US2] Unit test in tests/ui/optionsLayout.test.ts (new): at 1280×720, 390×844, 844×390 and 640×280 the title, every row and button of Options, the two pause buttons below the pause hint and the select's Options button below its hint lie inside the screen with a 16 px margin, nothing overlaps, every button is at least 56 px tall
- [ ] T024 [US2] Create src/scenes/OptionsScene.ts (key `options`, research.md R10; data-model.md `OptionsScreen.from` `title` or `game`, `OptionsScreen.highlight` 0..2 starting at 0, `OptionsScreen.press`): title, volume row with − and + buttons and a 10-cell bar, Mute toggle showing On/Off, Back; highlight with Up/Down or W/S, volume with Left/Right or A/D from any row, Enter/Space toggle mute or go back, Escape goes back, `event.stopPropagation()` on every handled key, auto-repeat and keys older than the scene ignored; taps act on pointer up over the same button; redraws the settings every frame (M changes them from outside); laid out by `optionsLayout` on every resize; Back stops the scene and resumes `from` with `{ closedAt: performance.now() }`
- [ ] T025 [US2] In src/scenes/TitleScene.ts: an Options button below the hint (`selectOptionsButton`), O or a tap on it pauses the select and launches `options` with `{ from: 'title' }` without moving the hero highlight; on `RESUME` ignore key events with `timeStamp < closedAt` and clear any pointer press
- [ ] T026 [US2] In src/scenes/GameScene.ts: on the pause screen add Options and quick-mute buttons (`pauseButtons`, label `soundOn`/`soundOff` from the settings every frame); a pointer down on either records a press and does not resume, lifting it over the same button opens Options (`{ from: 'game' }`) or toggles mute, a pointer down elsewhere resumes as before; O on the pause screen (not on an offer or the results screen) opens Options; on `RESUME` ignore key events with `timeStamp < closedAt`; the run stays paused throughout
- [ ] T027 [US2] Register `OptionsScene` (with the `Sound`) in the scene list in src/main.ts; add M (mute) and O (Options) to README.md's controls

---

## Phase 4: Polish — slice 3

- [ ] T028 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and the quickstart.md Smoke row
- [ ] T029 Web QA per quickstart.md rows Smoke, US2-1 keyboard, US2-1 touch, US2-2, SC-003 reload, SC-003 landscape (844×390 and 640×280) and SC-005 storage

---

## Dependencies & Execution Order

- Phase 1 (slice 1) → Phase 2 (slice 2) → Phases 3–4 (slice 3).
- Phase 1: T001 first; T002, T003, T004 after T001 (T003 uses `defeatEnemy` from T002, so T002 before T003; T004 can run beside T002); T005, T006 after T004; T007, T008, T010 any time after T001 (T008 independent of T001); T009 after T008.
- Phase 2: T011 first; T012 after T011; T013 after T012; T014 after T011; T015 after T012 and T014; T016 any time; T017 after T015; T018 after T017; T019 after T015; T020 last.
- Phase 3: T021, T022 in parallel; T023 after T022; T024 after T021 and T022; T025 and T026 after T024 (different files, can run together); T027 after T024.
- Phase 4: T028 then T029.

## Parallel Examples

- Slice 1: T007, T008 (then T009) alongside T001–T004; then T005, T006, T010 together.
- Slice 2: T012 (then T013) beside T014; T016 any time; T019 beside T017–T018.
- Slice 3: T021 with T022 (then T023); T025 with T026 after T024.

## Implementation Strategy

Core first: slice 1 adds the events and the settings store with no audible change, fully unit-tested, and locks the core away from audio and storage by lint. Slice 2 makes the run audible (US1, the MVP) with the voice limit (US3) and the M key, so sound can already be muted. Slice 3 adds the Options screen and the pause-screen buttons (US2). Slices merge to `main` in order; no release is cut before slice 3.

## Slices

Each slice is one PR, in this order. Slice 1 also carries these design docs.

| Slice | Tasks | Count | Risk | Player-visible (`ui`) | Content | Parallel groups |
|---|---|---|---|---|---|---|
| 1. Game events in the core | T001–T010 | 10 | high (determinism of `src/core`: state shape and hash; save data module) | no: nothing plays or changes on screen; unit tests and CI only | `RunState.events`, `stepRun` return, lint patterns, sound settings store, snapshot `events` | {T007, T008→T009} beside T001–T004; {T005, T006, T010} after T004 |
| 2. Sounds in the run (US1, US3) | T011–T020 | 10 | high (game loop integration, input: page-level gesture and M listeners, save data written) | yes (`ui`): Web QA rows Smoke, US1-1, US1-2, SC-006 hash, SC-006 fps | manifest sounds, voice limit, Web Audio player, sound service, unlock, M key, snapshot `sound`, saved-data docs | {T012→T013} beside T014; T016 any time; T019 beside T017–T018 |
| 3. Options screen (US2) | T021–T029 | 9 | normal (UI scenes and their menus; no change to the core, the joystick or keyboard movement adapters, or the save format) | yes (`ui`): Web QA rows Smoke, US2-1 ×2, US2-2, SC-003 reload, SC-003 landscape (844×390 and 640×280), SC-005 storage | Options scene, pause-screen buttons, select button, O key, strings, layout helper, README | {T021, T022→T023}; then {T025, T026} after T024 |
