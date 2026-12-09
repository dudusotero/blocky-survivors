# Research: Sound effects and an options screen with volume and mute

Decisions for `specs/005-sound/spec.md`. Fields and rules are in [data-model.md](./data-model.md); interfaces in [contracts/](./contracts/).

## R1. Game events in the core

**Decision**: `RunState.events: GameEvent[]`, rebuilt by each step that changes the run. A `GameEvent` is `{ kind, player, enemy, count }`: one entry per distinct (kind, player, enemy kind) in the step, in order of first occurrence, with `count` the number of occurrences. Kinds: `fire`, `hit`, `defeat`, `hurt`, `gem`, `levelUp`, `upgrade`, `gameOver`. `player` is the player id (`-1` for `gameOver`, which concerns the whole run); `enemy` is the enemy kind for `hit` and `defeat`, otherwise `null`. A small helper `recordEvent(state, kind, player, enemy, count = 1)` in `src/core/events.ts` adds to the matching entry or appends one.

Where each event is recorded (one place per moment):

| Event | Recorded in | When |
|---|---|---|
| `fire` | `fireBolt` (combat.ts), `firePulse` (weapons.ts) | a shot is made (one per shot, not per Bolt: spec assumption); a Pulse fires, enemies near or not |
| `hit` | `updateBolts`, `firePulse`, `fireSatellites` | an enemy takes damage and survives |
| `defeat` | `defeatEnemy` (combat.ts), which gains the `player` argument | an enemy reaches 0 health (a defeating hit records only `defeat`) |
| `hurt` | `applyContactDamage` | a living hero's health went down this tick |
| `gem` | `updateGems` | a gem is collected |
| `levelUp` | `gainXp` (gems.ts) | each level gained (`count` = levels gained this tick) |
| `upgrade` | `applyChoices` (offers.ts) | a valid choice is applied |
| `gameOver` | `stepRun` | the phase turns `over` in this tick |

**Rationale**: aggregation keeps the list tiny and bounded independently of the entity caps (at most 8 kinds × players × 3 enemy kinds entries, about 20 for one player), so hashing and copying it each step costs nothing; the sound rule only needs "how many of this kind". The list is plain data, decided by seed and commands only, read by no rule (spec clarification: part of the hash).

**Alternatives**: one entry per occurrence (up to hundreds of objects per tick with a crowd under Pulse; no benefit for sound); per-kind counters without player or enemy (loses what FR-002 asks the events to carry).

## R2. When events are replaced, and how the adapter knows

**Decision**: `stepRun` returns `boolean`: `true` when this call replaced `state.events` (a tick ran, or a decision step applied at least one valid choice), `false` otherwise (run over, or a decision step without a valid choice; the state and its hash stay unchanged, as `tests/core/offers.test.ts` pins). A tick clears the events at its start; a decision step clears them just before recording its first `upgrade` event. The scene plays `state.events` right after each call that returned `true`, inside the per-frame loop, so up to `MAX_TICKS_PER_FRAME` ticks in one frame each have their sounds and an offer shown for many frames plays its `levelUp` once.

**Rationale**: no extra field in the state (no "events tick" counter), and the scene cannot replay stale events.

**Alternatives**: reading events once per frame (drops the sounds of all but the last tick of a frame); an event sequence number in the state (works, but adds state for the view's sake).

## R3. Sound keys and synthesis (original content, constitution II)

**Decision**: `SOUNDS` in `src/assets/manifest.ts`, one key per moment plus the volume sample, each a `SynthSound` descriptor (plain data): oscillator wave, a list of note frequencies (played as steps, or as one glide when `glide` is true), total duration and peak gain. The Web Audio adapter builds one `OscillatorNode` with a `GainNode` envelope (5 ms attack, exponential decay to the end) per sound. No audio files, no noise buffers.

| Key | Moment | Wave | Notes (Hz) | Glide | Duration (s) | Gain |
|---|---|---|---|---|---|---|
| `sound.fire` | weapon fired | triangle | 660, 440 | yes | 0.07 | 0.18 |
| `sound.hit` | enemy hit | square | 300, 220 | yes | 0.04 | 0.08 |
| `sound.defeat` | enemy defeated | triangle | 520, 1040 | yes | 0.09 | 0.18 |
| `sound.hurt` | hero hurt | sawtooth | 160, 90 | yes | 0.12 | 0.2 |
| `sound.gem` | gem collected | sine | 1320, 1760 | yes | 0.05 | 0.14 |
| `sound.levelUp` | level-up | square | 523, 659, 784 | no | 0.24 | 0.14 |
| `sound.upgrade` | upgrade chosen | triangle | 784, 1175 | no | 0.15 | 0.2 |
| `sound.start` | run start | triangle | 392, 523, 784 | no | 0.24 | 0.2 |
| `sound.gameOver` | game over | triangle | 392, 330, 196 | no | 0.4 | 0.22 |
| `sound.sample` | volume sample | sine | 880 | no | 0.1 | 0.2 |

Event kind → key: `fire`→`sound.fire`, `hit`→`sound.hit`, `defeat`→`sound.defeat`, `hurt`→`sound.hurt`, `gem`→`sound.gem`, `levelUp`→`sound.levelUp`, `upgrade`→`sound.upgrade`, `gameOver`→`sound.gameOver` (`EVENT_SOUNDS` in `src/audio/select.ts`). `sound.start` is played by the scene when a run starts outside test mode; `sound.sample` by Options.

**Rationale**: every sound is well under half a second, soft (gains ≤ 0.22 before the master level) and distinct by wave, pitch direction and length; the descriptors are original numbers, and an entry can later become a recorded sound without changing game code (FR-001).

**Alternatives**: Phaser's sound manager (needs loaded audio files; synthesis would bypass it anyway); a synth library such as ZzFX (a dependency for ten tiny sounds, constitution I).

## R4. One audio context, owned by the adapter; Phaser audio off

**Decision**: `src/audio/player.ts` (`createSoundPlayer()`) owns the only `AudioContext`, created lazily inside the first user gesture, with one master `GainNode` at the output level. Phaser's own sound manager is disabled with `audio: { noAudio: true }` in the game config (`src/main.ts`), so the page never holds a second context and Phaser's unlock code does not interfere. If `AudioContext` (or `webkitAudioContext`) is missing or its constructor throws, the player stays silent: `play` does nothing, no error is thrown or logged (FR-004).

**Rationale**: one context, one place for the autoplay rules; Phaser's manager adds nothing for synthesized sounds.

## R5. Autoplay: unlocking on gestures (FR-004)

**Decision**: `main.ts` adds page-level listeners on `window` (capture phase, passive): `pointerup`, `touchend`, `click` and `keydown`. Each calls `player.unlock()`, which creates the context on the first call and calls `resume()` whenever its state is not `running` (covers iOS suspending it after an app switch). No listener for `pointerdown`/`touchstart` (iOS does not accept them). Before the first unlock no context exists, so nothing starts and no count rises (SC-002).

Phaser processes its input in its own game step, after the DOM event; the unlock runs in the DOM event itself, so by the time the select's pointer-up starts a run, the context exists and the run-start sound plays (it is scheduled even if `resume()` is still settling).

**Alternatives**: unlocking inside scene handlers (runs outside the browser's gesture on iOS); a "tap to enable sound" prompt (extra screen, constitution I).

## R6. Limit of sounds of one kind (FR-003)

**Decision**: a pure module `src/audio/select.ts` (no Web Audio, unit-tested): `VOICE_LIMIT = 4` sounds of one key at once. `createVoices()` returns a tracker of end times per key; `selectSounds(events, voices, now)` walks the events in order, and for each occurrence (`count` times) starts its key only while fewer than `VOICE_LIMIT` voices of that key have an end time after `now`; a started voice records `now + SOUNDS[key].duration`. It returns the keys to start, in order. Dropped occurrences are never queued. The player calls it with `context.currentTime`; `stopAll()` clears the tracker. Muted or silent: nothing is selected (events dropped, FR-006).

**Rationale**: the clarification counts sounds still playing; time passed as an argument keeps the rule pure and testable with a stream of ticks (SC-004).

## R7. Volume, mute and output level (FR-005, FR-006)

**Decision**: `VOLUME_STEPS = 10`, volume step an integer 0..10, default 6, mute default off. `outputLevel(settings) = muted || volume === 0 ? 0 : (volume / 10)²` (0.01 at step 1, 0.36 at the default, 1 at full): strictly rising per step and closer to how loudness is heard. The master gain follows the level with a 15 ms `setTargetAtTime`, so a change also applies to sounds already playing. Changing the volume while muted keeps mute on and plays no sample.

## R8. Saved sound settings (FR-007)

**Decision**: `src/save/soundSettings.ts`, mirroring `bestTimes.ts`: `SOUND_SETTINGS_KEY = 'blocky-survivors.sound'`, JSON `{"volume":6,"muted":false}`; `parseSoundSettings(raw)` takes each field separately (volume: an integer 0..10, muted: a boolean) and uses the default for anything missing or unreadable; `createSoundSettingsStore(storage)` with an in-memory copy, every storage access in `try/catch` without logging; written on every change. The same `browserStorage()` helper is reused. The saved-data notes are updated: the `BEST_TIMES_KEY` comment in `src/save/bestTimes.ts` ("The game's only local storage entry") and the CLAUDE.md "Best times" bullet, which becomes "Saved data" naming both entries (PR #34 review pointer).

## R9. Sound service shared by the scenes

**Decision**: `src/audio/sound.ts` `createSound(player, store)` returns one `Sound` object created in `main.ts` and passed to the three scenes' constructors and to the debug API: `settings()`, `setVolume(step)`, `toggleMute()`, `level()`, `playEvents(events)`, `play(key)` (run start, sample), `stopAll()`, `started()` (count per key since page load). It keeps the counts: a count rises only when the player actually starts a source (context exists, not muted, level > 0, selected). It is the only module that imports both the player and the settings store; `src/core` imports neither (lint, SC-006).

Silence rules (FR-004): the game scene calls `playEvents` only for steps run by its own update loop while running, never from `step(ticks)` (test mode); `pause()` and the page's `HIDDEN` event call `stopAll()`, which stops every playing source. The scene plays `sound.start` in `startRun()` unless in test mode (spec assumption). Options opened from the pause screen plays only the sample.

## R10. Options screen as a scene over the select or the pause screen

**Decision**: a new scene `OptionsScene` (key `options`), launched with `{ from: 'title' | 'game' }`. Opening it pauses the scene underneath (`scene.pause(from)`), so that scene runs no input or update; the run itself is already paused. Options lists three rows, highlight on volume first: **Volume** with `−` and `+` buttons and the step shown as a bar of 10 cells, **Mute** (a toggle showing On/Off), **Back**. Keys: Up/Down or W/S move the highlight; Left/Right or A/D change the volume from any row, so a player never needs to move the highlight first; Enter/Space toggle mute on the Mute row or go back on Back (and do nothing on the volume row); Escape goes back; M toggles mute (page-level, R11); every key Options handles calls `event.stopPropagation()`. Touch: a tap on `−`/`+`, Mute or Back acts on pointer up over the same button (the pattern of the select's cards). Back stops Options and resumes the scene underneath with the close time; that scene ignores key events with a `timeStamp` earlier than that time (the select already ignores keys older than its creation; the game scene adds the same guard), so Escape or Enter never also resumes the run or starts one (FR-005, SC-003).

Layout: a pure helper `src/ui/optionsLayout.ts` `optionsLayout(width, height)` gives the title, three rows and their buttons, each button at least 56 px tall, centred in a column `min(420, width − 32)` wide, with smaller gaps and a smaller title when the height is short, so 640×280 still fits title + three rows (3 × 56 + 2 × 8 + title 32 + margins 32 = 248). Unit-tested at 1280×720, 390×844, 844×390 and 640×280.

**Alternatives**: an overlay inside GameScene and TitleScene each (two copies of the same screen); a DOM overlay (a second UI system).

## R11. Pause screen additions, M and O keys

**Decision**: under the pause screen's hint, a row of two thumb-sized buttons, **Options** and the quick mute (label "Sound: On" / "Sound: Off"), laid out by `pauseButtons(width, height)` in `src/ui/optionsLayout.ts` (side by side when wide enough, else stacked; tested at the four sizes). On the pause screen a pointer down on either button records a press instead of resuming; lifting it over the same button acts (open Options, or toggle mute) and the run stays paused; a pointer down anywhere else resumes, as today. The hint becomes "Press P, Esc, Enter or Space, or tap to resume · O options · M mute". On the select, an **Options** button sits under the hint (also from `optionsLayout.ts`), and O opens Options without moving the hero highlight; the select hint gains "O options".

M is handled once, page-level, in `main.ts` (`keydown`, not `repeat`, `KeyM`): `sound.toggleMute()`, on every screen; the pause screen's label and Options read the settings every frame, so they follow. O is handled by TitleScene and by GameScene only on the pause screen (not on an offer or the results screen).

## R12. Test mode snapshot (FR-008, SC-003)

**Decision**: `DebugSnapshot.sound = { volume, muted, level, started }` (always present, also before a run) and `RunSnapshot.events` (a frozen copy of `state.events`). `started` has all ten keys, zero when never started. See [contracts/debug-api.md](./contracts/debug-api.md). `step(ticks)` plays nothing (R9), so `started` never rises through it.

## R13. Lint: core never imports audio or settings (SC-006)

**Decision**: add `**/audio`, `**/audio/**`, `**/save` and `**/save/**` to the `no-restricted-imports` patterns for `src/core/**` in `eslint.config.js`.

## Spec review notes (PR #34)

| Note | Where it is handled |
|---|---|
| SC-003 observable (BLOCKING, fixed in the spec) | R7 output level, R9 counts only for started sources, R12 snapshot fields |
| Events around decision steps | R2 (`stepRun` returns whether events were replaced) |
| Keys reaching the screen under Options | R10 (`scene.pause`, `stopPropagation`, close-time guard) |
| iOS audio unlock on the pause screen | R5 (page-level unlock on pointer up, touch end, click and key down) |
| Saved-data docs (`src/save/bestTimes.ts:7`, CLAUDE.md) | R8; tasks.md T016 |
