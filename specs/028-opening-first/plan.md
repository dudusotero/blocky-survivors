# Implementation Plan: Opening first, then a title screen that waits for a key

**Branch**: `028-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/028-opening-first/spec.md` (GitHub issue #191), building on `specs/025-title-opening/`, `specs/003-heroes/`, `specs/007-select-short-landscape/`, `specs/005-sound/` and `specs/021-online-coop/`

## Summary

The page starts on the opening scene instead of the select. A pure rule (`firstScreen`) picks the first scene from the URL flags: the opening in normal play and with `?debug=1&opening=1`, the select with `?debug=1` alone or for a room link, which goes on to the friend menu as today. The opening scene gains a second phase, the title screen: the logo shot's last frame, held. A skip, the natural end and a hidden page all lead there; 15 s without input plays the opening again; a key, tap or click starts the select. The atlases load through a helper both scenes share, the theme is fetched once the first opening has started, and the select loses its idle count and everything it knew about the opening. The title screen then gets the version and two GitHub links along the bottom edge, placed by the opening's own layout helper, opened on the release of a press so phone browsers allow the new tab. No file in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2.1, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (nothing new is saved; FR-008)

**Testing**: Vitest unit tests for the first-screen rule, the held pose, the footer layout, the link press and release and the snapshot field; Web QA per [quickstart.md](./quickstart.md) for every acceptance scenario, once each

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: as spec 025; the title screen draws one fixed pose, so its work per frame is below the opening's

**Constraints**: view only; no file under `src/core/` changes; strings in `src/ui/text.ts`; no new art or audio; the select looks and works as today once shown

**Scale/Scope**: new `src/ui/{firstScreen,titleLinks}.ts`, `src/scenes/{atlases,TitleScreenView}.ts`; changes in `src/scenes/{OpeningScene,TitleScene}.ts`, `src/main.ts`, `src/render/opening/{poses,draw}.ts`, `src/ui/{openingLayout,openingIdle,text}.ts`, `src/debug/{api,flags}.ts`, tests, README.md, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **The title screen is a phase of the opening scene** (R1, R2): `playing` and `held`, sharing the drawing, the CRT look and the resize path; `holdPose(layout)` is the logo shot at 29.124 s.
2. **The first scene comes from a pure rule** (R3): `src/main.ts` puts the scene `firstScreen` names first in Phaser's list; a room link wins over `?opening=1`.
3. **What the opening needs moves ahead of it** (R4): `loadAtlases` in both scenes' `preload`; the theme fetched by the opening scene after its first frame; the select no longer does either for it.
4. **One input, one step** (R5): spec 025's guards (`event.repeat`, `event.timeStamp`, `pointer.event.timeStamp`, press and lift) hold at opening → title screen → select; M never mutes on either.
5. **The idle count moves** (R6) from the select to the title screen; the select can no longer start the opening.
6. **Links open on the release** (R7), synchronously in Phaser's `POINTER_UP`, checked by a unit test and by Web QA in a Chromium that really blocks popups.
7. **The footer sits beside the prompt where it fits, else below a prompt raised by a few px** (R8), decided by width, not orientation.
8. **Test mode** (R9): `snapshot().titleScreen`; `snapshot().opening` unchanged.

The seven notes of the spec review (PR #195) are traced to decisions and tasks at the end of [research.md](./research.md).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | v1.0.2 (PR #197) counts an attract animation that one input skips as the title screen's own; three inputs from load to a run; no new menu, option or dependency; the select loses code. |
| II. Original content | PASS | The held frame is the game's own opening; no new art, sound or third-party asset. |
| III. Deterministic core | PASS | No file in `src/core/` changes; no run exists before a hero is picked; the new rules are pure view helpers with unit tests. |
| IV. Spec-driven factory | PASS | Issue #191, spec merged (PR #195); no deploy change. |
| V. Proof of Done | PASS | Unit tests for the pure logic; both slices carry `ui` and get Web QA at desktop and phone sizes. |
| VI. Proportionate rigor | PASS | One check per acceptance scenario; the one extra check (popup blocker on) covers a failure every phone player would meet; nothing for hypothetical timing. |
| VII. Desktop and touch | PASS | Keys, clicks and taps; links at least 44×44 px; text at least 12 px; laid out at phone, tablet and desktop sizes in both orientations. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/028-opening-first/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0, with the spec review notes
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (Web QA)
├── contracts/
│   └── debug-api.md     # Phase 1 (test mode)
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── main.ts                     # first scene, M guard, titleScreen in the debug wiring
├── scenes/
│   ├── atlases.ts              # new: loadAtlases, shared by both scenes
│   ├── OpeningScene.ts         # phases playing and held, idle count, leaving, links
│   ├── TitleScreenView.ts      # new: draws the version and the links
│   └── TitleScene.ts           # loses the idle count, the launch and the theme fetch
├── render/opening/
│   ├── poses.ts                # holdPose
│   └── draw.ts                 # drawn bounds of a shot's texts
├── ui/
│   ├── firstScreen.ts          # new: which screen a page load starts on
│   ├── titleLinks.ts           # new: link list, press and release
│   ├── openingLayout.ts        # footer; the prompt's place above it
│   ├── openingIdle.ts          # comments only
│   └── text.ts                 # link texts
└── debug/{api,flags}.ts        # titleScreen; the flag's comment
tests/
├── ui/{firstScreen,titleLinks}.test.ts   # new
├── ui/openingLayout.test.ts              # footer
├── render/openingPoses.test.ts           # new: the held pose
└── debug/api.test.ts                     # titleScreen
```

**Structure Decision**: single project, view code only, in the existing folders.

## Later (not built, not tested)

As spec.md's Later list.

## Complexity Tracking

Nothing to justify.
