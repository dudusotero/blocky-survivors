# Implementation Plan: Sound effects and an options screen with volume and mute

**Branch**: `005-sound-plan` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-sound/spec.md` (GitHub issue #14), building on `specs/001-core-loop/` to `specs/004-waves/`

## Summary

The core records each step's game events (weapon fired, enemy hit or defeated, hero hurt, gem collected, level-up, upgrade chosen, game over) in `RunState.events` as a short aggregated list, and `stepRun` says whether it replaced them. Outside the core, a small audio layer (`src/audio/`) turns events into original synthesized sounds described as data in the asset manifest, through one Web Audio context unlocked by page-level gesture listeners; a pure rule limits each sound key to 4 at once. Volume (11 steps) and mute live in a new saved entry `blocky-survivors.sound` next to the best times. A new Options scene opens from the character select and the pause screen (O key or button); the pause screen gains a quick mute, and M toggles mute everywhere. Test mode's snapshot reports the events, the settings, the applied output level and per-key start counts.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8; the browser's Web Audio API; no new dependencies (Phaser's own sound manager is turned off, research.md R4)

**Storage**: browser `localStorage`, a second entry `blocky-survivors.sound` (`{"volume":6,"muted":false}`) beside spec 004's `blocky-survivors.best`; adapter outside the core with an in-memory fallback

**Testing**: Vitest unit tests for `src/core/` (events), `src/audio/select.ts`, `src/save/soundSettings.ts`, `src/ui/optionsLayout.ts` and the debug API; Web QA plays the production build with Playwright following [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS; portrait and landscape)

**Project Type**: static single-page browser game

**Performance Goals**: steady 60 fps on a mid-range phone with 100 enemies and sound on (SC-006); per step at most ~20 event entries and at most 4 live sounds per key (40 oscillators at the very most)

**Constraints**: deterministic core (events are plain data, no new math, no audio or settings imports, lint-enforced); audio only after a user gesture; no recorded or third-party audio; nothing sent over the network

**Scale/Scope**: 8 event kinds, 10 sound keys, 1 new scene, 2 new pause-screen buttons and 1 select button, 1 storage entry; about 7 new source files and changes in about 12 existing ones

## Key Decisions

Details and alternatives in [research.md](./research.md); fields and step order in [data-model.md](./data-model.md); interfaces in [contracts/](./contracts/).

1. **Events** (R1): `GameEvent = { kind, player, enemy, count }`, aggregated per (kind, player, enemy kind) in a step, recorded by `recordEvent` at one place per moment; part of the hash.
2. **Replacement** (R2): a tick clears and refills the list; a decision step clears it only when it applies a choice; `stepRun` returns `true` when it replaced the list, and the game scene plays the events after every such call inside its per-frame loop.
3. **Sounds** (R3): ten `SynthSound` descriptors in `SOUNDS` (manifest), each one oscillator with a short envelope, all under 0.5 s.
4. **Audio adapter** (R4, R5): one lazily created `AudioContext` in `src/audio/player.ts`, unlocked and resumed by `window` listeners on `pointerup`, `touchend`, `click` and `keydown`; silent and error-free without Web Audio; Phaser `audio.noAudio`.
5. **Voice limit** (R6): pure `selectSounds(events, voices, now)`, `VOICE_LIMIT = 4` per key, dropped never delayed.
6. **Settings** (R7, R8): volume 0..10, default 6, level `(v/10)²`, 0 when muted; `src/save/soundSettings.ts` mirrors `bestTimes.ts`; saved-data notes in `bestTimes.ts` and CLAUDE.md updated.
7. **Sound service** (R9): one `Sound` object made in `main.ts`, shared by the scenes and the debug API; pause and page hidden call `stopAll()`; `step(ticks)` plays nothing; `sound.start` on a run start outside test mode.
8. **Options** (R10): `OptionsScene` over a paused select or game scene, keys stopped from propagating and the scene underneath ignoring keys older than the close; layout by a pure helper tested at 1280×720, 390×844, 844×390 and 640×280.
9. **Pause screen and keys** (R11): Options and quick-mute buttons under the hint (act on pointer up; elsewhere still resumes on pointer down); O opens Options on the select and the pause screen; M is page-level.
10. **Test mode** (R12): `snapshot().sound` and `snapshot().run.events`.

### Spec review notes (PR #34)

Mapped in research.md, "Spec review notes (PR #34)": observability (R7, R9, R12), events around decision steps (R2), keys under Options (R10), iOS unlock (R5), saved-data docs (R8, tasks T016).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One new screen the issue asks for (Options), reachable in one key or tap; no new dependency, no new URL flag; one storage entry. |
| II. Original content | PASS | Sounds synthesized from original parameters (research.md R3), referenced by sound keys in `src/assets/manifest.ts`; no audio files; all text original and in `src/ui/text.ts`. |
| III. Deterministic core | PASS | Events are plain data in the run state, recorded with no new math and decided only by seed and commands; the core imports no audio or save module (new lint patterns, R13); audio and storage are thin adapters; snapshot extended. |
| IV. Spec-driven factory | PASS | Issue #14, spec merged (#34); plan, tasks and slices follow. |
| V. Proof of Done | PASS | Unit tests per rule and unit-testable scenario; `ui` slices carry Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One test per rule and scenario; sound checked through snapshot counts, never by listening; no tests for two-tab or cross-device settings (Later). |
| VII. Desktop and touch | PASS | Options and pause buttons work by keyboard and touch, thumb-sized, laid out by a helper tested at four sizes including short landscape; per-frame audio work bounded by the voice limit. |
| Technical constraints (saved data) | PASS | Only the volume step and mute added to local storage; nothing personal, nothing sent. |

Post-design re-check (after data-model and contracts): PASS, nothing to add to Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/005-sound/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: Web QA and local validation
├── contracts/
│   ├── core-api.md      # core, audio, save, layout and scene interfaces, strings
│   └── debug-api.md     # snapshot sound and events
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── types.ts         # changed: GameEventKind, GameEvent, RunState.events
│   ├── events.ts        # new: recordEvent
│   ├── run.ts           # changed: events cleared per step, gameOver, stepRun returns boolean
│   ├── combat.ts        # changed: fire, hit, defeat, hurt events; defeatEnemy(…, player)
│   ├── weapons.ts       # changed: Pulse fire, hit, defeat; Satellites hit, defeat
│   ├── gems.ts          # changed: gem, levelUp events
│   └── offers.ts        # changed: upgrade event, clears events before the first applied choice
├── assets/manifest.ts   # extended: SynthSound, SOUNDS, SoundKey
├── audio/               # new: select.ts (pure), player.ts (Web Audio), sound.ts (service)
├── save/
│   ├── soundSettings.ts # new
│   └── bestTimes.ts     # comment: no longer the only entry
├── ui/
│   ├── optionsLayout.ts # new
│   └── text.ts          # extended
├── scenes/
│   ├── OptionsScene.ts  # new
│   ├── TitleScene.ts    # changed: Options button, O key, key guard after Options
│   └── GameScene.ts     # changed: plays events, start sound, stopAll on pause/hidden, pause buttons, O key, key guard
├── debug/api.ts         # extended: sound, events
└── main.ts              # changed: Sound service, unlock listeners, M key, noAudio, OptionsScene

eslint.config.js         # core may not import audio or save
CLAUDE.md                # saved data and snapshot notes

tests/
├── core/events.test.ts      # new; offers, determinism updated
├── audio/select.test.ts     # new
├── save/soundSettings.test.ts # new
├── ui/optionsLayout.test.ts # new; text.test.ts extended
└── debug/api.test.ts        # extended
```

**Structure Decision**: same single static web project; audio gets its own adapter folder (`src/audio/`), with the testable rule in a pure file apart from the Web Audio code, like `src/save/` for storage.

## Complexity Tracking

No violations to justify.
