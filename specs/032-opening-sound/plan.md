# Implementation Plan: Opening with sound

**Branch**: `dudusotero/213-s1-opening-sound` (slice 1) | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/032-opening-sound/spec.md` (GitHub issue #213), building on `specs/028-opening-first/` and `specs/025-title-opening/`

## Summary

The page opens on the title screen instead of the opening. The first input that the browser accepts starts the opening, which waits for its music, 5 s at the most; the next input shows the select. The scene `opening` keeps its drawing, layout, links and clock. What changes is its sequence of phases, which moves to a small pure module (`src/ui/titleFlow.ts`), and two questions it asks the sound service: can the opening start now, and may it replay. No file in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2.1, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (nothing new is saved)

**Testing**: Vitest for the pure rules (phases, prompts, wait, readiness of the music, snapshot fields, prompts in the layout); Web QA with the measuring script of [quickstart.md](./quickstart.md)

**Target Platform**: current Chrome, Edge, Firefox and Safari on desktop, Chrome on Android, Safari on iOS

**Project Type**: static single-page browser game

**Performance Goals**: no new work per frame beyond one comparison on the title screen

**Constraints**: browsers allow sound only inside an accepted input; the music's download never delays the title screen

**Scale/Scope**: one scene, one new pure module, small additions to the sound adapter and the debug API

## Design decisions

Details and alternatives in [research.md](./research.md), states in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Five phases in a pure function** (R1): `toStart`, `starting`, `playing`, `toPlay`, `left`. `nextPhase(phase, event)` holds every rule about which input does what; `OpeningScene` translates Phaser events into its events and draws the result.
2. **The browser's report decides** (R2): `pageActivated()` reads `navigator.userActivation.hasBeenActive` inside the input event; no list of keys anywhere. Without that report every input is accepted.
3. **Sound is asked for only inside an input** (R3): the four listeners of `src/main.ts` stay the only callers of `unlock()`. The scene only reads whether the sound runs.
4. **The wait is one question per frame** (R4): `sound.themeReadiness()` is `ready`, `waiting` or `silent`. The opening starts on any answer but `waiting`, or 5 s after the input.
5. **A press starts on its release, everything else acts on the press** (R5): the scene remembers the pointer of the last press on the `toStart` screen; its release starts, a cancelled touch does not. The guards of spec 028 (no auto-repeat, no input older than the phase, one act per event) stay.
6. **The skip goes straight to the select** (R6): the theme fades while the select is shown, and M cannot mute in the frame between them.
7. **The replay needs sound that runs** (R7), unless the browser has no audio support.
8. **Prompts** (R8): three texts in `src/ui/text.ts`, drawn by `holdPose(layout, prompt)` in today's place; `openingLayout` does not change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Opens on the title screen; three inputs to a run, as today; v1.0.3 covers an animation skipped to the step after the title screen; no new option, menu or dependency. |
| II. Original content | PASS | No new art or sound. |
| III. Deterministic core | PASS | `src/core/` is untouched and no run exists before a hero is picked; the new rules are pure view code with unit tests. |
| IV. Spec-driven factory | PASS | Issue #213, spec merged in #222; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the changed logic; slice 2 has the label `ui` and gets Web QA at desktop and phone sizes. |
| VI. Proportionate rigor | PASS | Each acceptance scenario once; nothing from the spec's Later list. |
| VII. Desktop and touch | PASS | Keyboard, mouse and touch, with the prompts checked at 1280×720, 390×844 and 844×390. |

Post-design re-check: PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/032-opening-sound/
├── spec.md              # with the wording notes of the review of #222
├── plan.md              # this file
├── research.md
├── data-model.md
├── quickstart.md        # Web QA, with the measuring script
├── contracts/
│   └── debug-api.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── ui/
│   ├── titleFlow.ts            # new (slice 1): phases, prompt, when the start stops waiting
│   ├── text.ts                 # two more prompts (slice 1)
│   ├── firstScreen.ts          # comments (slice 2)
│   └── openingIdle.ts          # comments (slice 2)
├── input/activation.ts         # new (slice 1): pageActivated
├── audio/player.ts             # usable() (slice 1)
├── audio/sound.ts              # themeReadiness(), mayReplay() (slice 1)
├── render/opening/poses.ts     # holdPose takes the prompt (slice 1)
├── debug/api.ts                # titleScreen.promptText, sound.running (slice 1)
├── scenes/OpeningScene.ts      # promptText (slice 1); the new flow (slice 2)
└── main.ts                     # comments (slice 2); its listeners stay as they are
tests/
├── ui/titleFlow.test.ts        # new
├── input/activation.test.ts    # new
├── audio/sound.test.ts, ui/openingLayout.test.ts, render/openingPoses.test.ts, debug/api.test.ts
README.md, CLAUDE.md            # slice 2
```

**Structure Decision**: single project, view code only, in the existing folders. `CHANGELOG.md` is written per release, not per feature, so no task touches it.

## Later (not built, not tested)

As spec.md's Later list.

## Complexity Tracking

Nothing to justify.
