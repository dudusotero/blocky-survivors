# Implementation Plan: Hero select cards fit short landscape screens

**Branch**: `007-select-short-landscape-plan` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/007-select-short-landscape/spec.md` (GitHub issue #32), building on `specs/003-heroes/` and `specs/005-sound/`

## Summary

The character select stops borrowing the level-up offer's card layout and gets its own pure layout function, `selectLayout(width, height, measure)` in `src/ui/selectLayout.ts`. It first builds the **regular** layout, which is today's rules moved unchanged out of `TitleScene`, and keeps it in portrait and wherever it fits. On a landscape screen where it does not fit, it builds a **compact** layout: the Options button (140 × 44) stays in the top-right corner with the title beside it, the three cards sit side by side under them with tighter padding and a reserved 57 px box for the spinning hero square, and the hint sits under the cards. Card text and hint step down from 14 to 13 to 12 px until every card's content fits. Text is measured through a `measure` function: the scene backs it with a hidden Phaser text object, and unit tests use a calibrated and a wide text model. The test-mode snapshot gains `select`, the drawn layout and the highlighted hero while scene `title` is on top. The level-up offer, pause screen, Options and results screens do not change.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for `src/ui/selectLayout.ts` (one per acceptance outcome: fit grid for SC-001/SC-004, v0.6.0 pin for SC-003, short portrait for feature #14) and for the debug API's new field. Input, rotation and screenshots are checked by Web QA on the production build following [quickstart.md](./quickstart.md) (Phaser is never loaded in tests).

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS; portrait and landscape)

**Project Type**: static single-page browser game

**Performance Goals**: layout runs only on scene start and on resize; at most 3 text steps × a few measurements, negligible

**Constraints**: the layout is a view rule outside `src/core/` (constitution III); text ≥ 12 px and touch targets ≥ 44 × 44 px (FR-002); same rectangles at 1280×720 and 390×844 as v0.6.0 (FR-003); no player-facing string added or changed

**Scale/Scope**: 1 new UI module and its test, `TitleScene.ts`, `src/debug/api.ts`, `src/main.ts`, `tests/debug/api.test.ts`, CLAUDE.md's snapshot line; no core, render, audio or save changes

## Key Decisions

Details and alternatives are in [research.md](./research.md), the layout data in [data-model.md](./data-model.md) and the test-mode field in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Own layout module** (R1): `src/ui/selectLayout.ts`; `offerCards` stays as it is for the level-up offer.
2. **Regular first, compact when it does not fit** (R2): portrait always uses the regular layout (unchanged; short portrait is under Later). In landscape, the regular layout is kept when `selectFits` holds: everything inside the screen, title, hint, Options and cards apart, each card's content inside its card. Otherwise the compact layout is used. The same predicate is used by the tests.
3. **Compact layout** (R3): Options 140 × 44 at the top-right corner (16 px margins); title in the band left of it, centred in `selectTitleSpan` and shrinking from 28 px (min 16); cards with 16 px side margins, 12 px gaps, width `min(280, floor((width − 56) / 3))`, height `min(140, free)`; 8 px card padding; text steps 14/13/12 px (names +4 bold, hint same as card lines).
4. **Hero square sweep box** (R4): a card's hero square is measured by the 57 × 57 box (`ceil(40 × √2)`) the largest square sweeps while spinning, centred on the square. Containment (FR-001) and the FR-005 content rectangle use this box.
5. **Text as drawn** (R5): `measure(text, size, bold, wrapWidth?)`. The scene measures with a hidden Phaser text object. Tests use a calibrated model (0.5 em per character, 0.55 em bold, line height 1.25 em) and a wide model (0.6 / 0.66 em, line height 1.3 em, about 25 % wider than Segoe UI), and the fit grid must pass with both.
6. **Test-mode field** (R6): `snapshot().select`, `null` unless scene `title` is on top; built by `TitleScene` after each layout and highlight change from the drawn objects. `createDebugApi` and `installDebugApi` take an optional getter (default `() => null`).
7. **Resize** (R7): unchanged mechanism; the existing `RESIZE` listener calls the new layout and refreshes the field, and still clears a pending press.

### Spec review notes (PR #49)

The Code Reviewer's six inline notes on [PR #49](https://github.com/dudusotero/blocky-survivors/pull/49#pullrequestreview-6253779348), each checked against the code:

1. **Pause screen overlap at 640×280 is not tracked** (spec line 23, Q5 and the Later bullet): confirmed in the owner's comment on #32. It is out of scope for this feature and now tracked by issue #50 (`later`). Q5 and the Later bullet in spec.md now name it with a link to #50 (wording fix).
2. **Spinning hero squares vs card containment and the FR-005 content rectangle** (spec line 80): confirmed (`TitleScene.ts`, tween `angle: 360`, `repeat: -1`; Brick's 40 px square covers about 57 px at 45°). Handled by decision 4. The square's footprint is the box it sweeps (side × √2, centred), both for "card fully contains its hero square" and for the content rectangle. The snapshot is therefore the same at every frame (contracts/debug-api.md). The compact layout reserves the box; the regular layout's 14 px padding already holds it.
3. **Text fit depends on the device font** (spec line 107): confirmed (`TitleScene.ts` lays out from measured text; tests have no canvas). Handled by decision 5. The layout takes a `measure` function, so the game follows the text as drawn. The unit tests check the SC-004 grid with both a calibrated and a wide (conservative, upper-bound) character-width model. The spec's Assumption now says the layout depends only on the screen size and the text as drawn (wording fix).
4. **SC-003 "equals v0.6.0" needs a tolerance** (spec line 96): confirmed (the Options y comes from the measured hint height, and the spinning squares rule out a pixel match). SC-003 now reads: the same card rectangles and title, hint and Options positions as v0.6.0 in Web QA's Chromium, within 1 px, with screenshots compared by eye (wording fix). The unit test pins 1280×720 and 390×844 with the calibrated model, as `tests/ui/optionsLayout.test.ts` already does. quickstart.md scenario 4 lists the values.
5. **Wording: "only short landscape screens change"** (spec line 74): the edge case now says that at 1280×720 and 390×844 the select looks as it does today, matching Q4 and FR-003 (wording fix).
6. **Wording: the 44 × 44 floor is this spec's choice** (spec line 21): Q3 now says the floor is chosen by this spec to meet constitution VII's "large enough for a thumb", which sets no number (wording fix). Today's 56 px cards and buttons stay on tall screens; only the compact Options button uses 44.

The review's minor points are also covered. Word wrapping of the weapon and passive lines is allowed (Assumption wording). The page-scroll check is kept, but the fit is judged by the rectangles. The text steps keep 13 to 14 px wherever they fit (research.md R8).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, setting, string, flag or dependency; one UI module. |
| II. Original content | PASS | Layout numbers are original; no assets change; hero sizes stay in the manifest. |
| III. Deterministic core | PASS | No core change; the layout is a pure view function in `src/ui/`, never imported by the core, and no rule depends on screen size. |
| IV. Spec-driven factory | PASS | Issue #32; spec merged (#49); plan, tasks and slices follow. |
| V. Proof of Done | PASS | Unit tests for the layout and the debug field; the `ui` slice carries Web QA per quickstart.md at desktop and phone sizes. |
| VI. Proportionate rigor | PASS | One unit test per acceptance outcome (fit grid, v0.6.0 pin, short portrait, debug field); QA once per scenario; the pause screen (#50) and smaller screens stay under Later. |
| VII. Desktop and touch | PASS | Keyboard and touch paths unchanged; landscape now fits; text ≥ 12 px and targets ≥ 44 × 44 px. |

Post-design re-check (after data-model and contracts): PASS, nothing to add to Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/007-select-short-landscape/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (Web QA guide)
├── contracts/
│   └── debug-api.md     # Phase 1: snapshot().select
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── ui/selectLayout.ts        # NEW: selectLayout, selectFits, Measure, sweep box (regular + compact)
├── scenes/TitleScene.ts      # applies selectLayout with a Phaser-backed measure; publishes the select snapshot
├── debug/api.ts              # snapshot().select (optional getter)
└── main.ts                   # passes the select getter to installDebugApi

tests/
├── ui/selectLayout.test.ts   # NEW: fit grid (SC-001/SC-004), v0.6.0 pin (SC-003), short portrait (#14)
└── debug/api.test.ts         # select field present on title, null otherwise
```

**Structure Decision**: single project as in earlier features; the layout joins the other pure layout helpers in `src/ui/` (`offerLayout.ts`, `optionsLayout.ts`, `resultsLayout.ts`). `selectOptionsButton` and `selectTitleSpan` in `optionsLayout.ts` stay and are reused by the regular and compact layouts, so their existing tests still apply.

## Verification

- Unit: `tests/ui/selectLayout.test.ts`. Every landscape size at widths 568, 640, 844 and 1280 and every whole height from 250 to 720 px (below the width) fits under `selectFits` with both text models. Text is ≥ 12 px, targets are ≥ 44 × 44, and the cards are ordered Dash, Brick, Orbit at one y. 1280×720 and 390×844 are regular and equal the v0.6.0 values. At 375×548 the layout is regular, the Options button is in the corner and the title is left of it. `tests/debug/api.test.ts` covers the new field.
- Web QA (production build, [quickstart.md](./quickstart.md)): short landscape 640×250, 568×320 and 640×280 (Options in the top-right corner, title beside it), plus 667×375 and 844×390 with touch. The keyboard is used at 640×250 and 568×320. Rotation runs 390×844 → 844×390 → 640×250 → 390×844. The no-regression check covers 1280×720 (keyboard) and 390×844 (touch) against the v0.6.0 values and build, and 375×548 short portrait (feature #14's title centring beside the corner Options button).
- Not checked here: the pause screen at 640×280 (#50) and screens under Later.

## Complexity Tracking

None.
