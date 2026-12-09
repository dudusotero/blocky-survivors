---
description: "Task list for the hero select fitting short landscape screens"
---

# Tasks: Hero select cards fit short landscape screens

**Input**: Design documents from `specs/007-select-short-landscape/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the pure layout and the debug field, one per acceptance outcome (constitution VI): the fit grid (SC-001 and SC-004), the v0.6.0 pin (SC-003), short portrait (feature #14) and the snapshot field (FR-005). Input, rotation and screenshots need a browser and are verified once by Web QA following [quickstart.md](./quickstart.md). No tests for screens under Later.

**Organization**: one slice (one PR, label `ui`). Phase 1 builds the pure layout with its tests; Phase 2 wires it into the select and test mode (User Story 1). User Stories 2 and 3 need no code of their own (the keyboard path and the resize listener are unchanged) and are verified in Phase 3.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US3)

---

## Phase 1: Foundational (pure select layout)

**Purpose**: the select's layout is a pure, tested function of the screen size and the text measure; nothing uses it yet, so the game is unchanged.

- [x] T001 Create src/ui/selectLayout.ts with the `Measure` type, `HERO_SWEEP` (`Math.ceil(HERO_BOX × Math.SQRT2)` = 57, where `HERO_BOX` is the largest hero side from `VISUALS`), `selectFits(layout, width, height)` and `selectLayout(width, height, measure)` returning `SelectLayout` (data-model.md `SelectLayout`). The regular layout moves today's rules out of src/scenes/TitleScene.ts unchanged: `offerCards`, card padding 14, hero box 40, name 20 bold at (x + 52, y + 20) with origin (0, 0.5), weapon and passive 14 px with gaps 6 and 3, hint 16 px at the last card's bottom + 16 wrapped to width − 32, `selectOptionsButton`, title `round(max(28, min(48, width × 0.06)))` with its bottom 16 above the first card and the shrink beside a corner button via `selectTitleSpan` (min 16). Each card's `content` is the union of its sweep box (research.md R4) and its three text rectangles. Portrait keeps regular; landscape uses regular when `selectFits` holds, else compact (research.md R2).
- [x] T002 Add the compact layout to src/ui/selectLayout.ts per research.md R3: Options 140 × 44 at (width − 156, 16); title bold from 28 px shrinking by 2 to the span left of the button (min 16), centred on the button's middle; cards with 16 px side margins, 12 px gaps, width `min(280, floor((width − 56) / 3))`, height `min(free, max(140, content need))` (grows above 140 only when the text needs it, never past the free height; research.md R3); card padding 8; hero centred in the 57 px sweep box at the top left; name right of the box, centred on it; weapon 4 px under the box, passive 3 px under the weapon; text steps `s` = 14, 13, 12 (names `s + 4` bold, hint `s`), picking the largest step whose cards' content fits; hint centred under the cards with a 6 px gap and the block of cards and hint centred between y = 68 and height − 8.
- [x] T003 [P] Unit tests in tests/ui/selectLayout.test.ts (new) with two word-wrapping text models (research.md R5: calibrated 0.5 em / 0.55 em bold / line 1.25 em; wide 0.6 / 0.66 / 1.3 em): (a) SC-001/SC-004: for each model and every landscape size with width in {568, 640, 844, 1280} and every whole height from 250 to 720 px below the width (one looped test per model, as SC-004 asks for every height), `selectFits` holds, every text size ≥ 12 px, each card and the Options button ≥ 44 × 44, and the cards are Dash, Brick, Orbit left to right at one y; at 640×250, 568×320 and 640×280 the Options button is in the top-right corner and the title lies left of it; (b) SC-003: with the calibrated model, 1280×720 and 390×844 are `regular` and give the v0.6.0 values of quickstart.md scenario 4 (cards, hint top, Options from the hint bottom, title bottom, size and centre); (c) feature #14: at 375×548 the layout is `regular`, fits, the Options button is in the corner and the title is inside `selectTitleSpan`.

**Checkpoint**: `pnpm test` passes the new tests; the game is unchanged.

---

## Phase 2: User Story 1 — choose a hero on a phone in landscape (P1) 🎯 MVP

**Goal**: the select draws `selectLayout` at every size and test mode reports it.

**Independent Test**: quickstart.md scenario 1 at 640×250, 568×320, 640×280, 667×375 and 844×390 with touch.

- [x] T004 [US1] In src/scenes/TitleScene.ts replace the body of `layout()` with a call to `selectLayout(width, height, measure)` and apply its positions, font sizes and wrap widths to the title, hint, Options button and label, card backs, hero squares, names, weapon and passive lines. `measure` sets a hidden scratch Phaser text object (same font family) to the text, size, weight and wrap width and returns its `width` and `height`. Keep the `RESIZE` listener, clearing pending presses, highlight, input and the spin tween as they are; drop the now unused local constants.
- [x] T005 [US1] In src/scenes/TitleScene.ts publish the select snapshot (contracts/debug-api.md `SelectSnapshot`) after each layout and each highlight change: screen size, highlighted hero, title and hint rectangles from the text objects' bounds, Options and card rectangles from the layout, and each card's `content` from the layout's sweep box joined with the drawn name, weapon and passive bounds; clear it on shutdown. Expose it to the debug API through a getter.
- [x] T006 [US1] Add `select: SelectSnapshot | null` to `DebugSnapshot` in src/debug/api.ts per contracts/debug-api.md, read from a new optional getter parameter of `createDebugApi` and `installDebugApi` (default `() => null`) and returned frozen only when the top scene is `title`, otherwise `null`; pass the title scene's getter from src/main.ts.
- [x] T007 [P] [US1] Extend tests/debug/api.test.ts: with a getter returning a layout and the top scene `title`, `snapshot().select` equals it and is frozen; with the top scene `options` or `game`, or no getter, it is `null`.

**Checkpoint**: the select fits on short landscape screens in the dev build; `snapshot().select` is reported.

---

## Phase 3: User Stories 2 and 3, polish and verification

**Goal**: keyboard (US2) and rotation (US3) keep working on the new layout, nothing regresses, and the evidence is collected.

- [x] T008 Update the snapshot line of CLAUDE.md ("Debug and test mode") to mention the select layout field and list `specs/007-select-short-landscape/contracts/debug-api.md`.
- [x] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; fix any failure.
- [ ] T010 [US2] Web QA: quickstart.md scenario 2 (keyboard at 640×250 and 568×320: highlight moves Dash → Brick → Orbit and back, Enter starts the highlighted hero, O opens Options).
- [ ] T011 [US3] Web QA: quickstart.md scenario 3 (390×844 → 844×390 → 640×250 → 390×844 without reloading keeps the highlight and scene `title` and fits; resize while Options is open).
- [ ] T012 Web QA: quickstart.md scenarios 1, 4 and 5 (US1 at all short landscape sizes, the v0.6.0 values at 1280×720 and 390×844 within 1 px, 375×548 short portrait, screenshots compared by eye with the v0.6.0 build, console clean), with screenshots and console output attached to the PR.

---

## Dependencies & Execution Order

- T001 → T002 → T003 (T003 can be written alongside T001/T002 but passes only after both).
- T004 needs T001–T002; T005 needs T004; T006 needs T005's getter; T007 needs T006.
- T008 can run any time after T006; T009 after T001–T008; T010–T012 after T009, on the production build.

### Parallel opportunities

- T003 (tests/ui) with T004 (scene) once T002 is done.
- T007 (tests/debug) with T008 (CLAUDE.md).

## Implementation Strategy

One slice, one PR with label `ui`: Phase 1, then Phase 2 (MVP: the select fits on short landscape screens), then Phase 3 with Web QA evidence at desktop and phone sizes. User Stories 2 and 3 have no code tasks because the keyboard handling and the resize listener are unchanged; they are verified by T010 and T011.

## Slices

| Slice | Tasks | Label | Note |
|---|---|---|---|
| 1 (only) | T001–T012 | `ui` | The select's layout changes on short landscape screens, which a player sees, so Web QA is required. No slice is without `ui`; splitting off the pure layout (T001–T003) would give a tiny non-`ui` PR that changes nothing in play, not worth a separate round. |
