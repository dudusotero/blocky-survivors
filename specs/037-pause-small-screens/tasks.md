---
description: "Tasks for specs/037-pause-small-screens, slice 1/1"
---

# Tasks: Pause screen on very small screens

**Input**: Design documents from `specs/037-pause-small-screens/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [quickstart.md](./quickstart.md))

**Tests**: one test per acceptance scenario and the pure layout tests the success criteria name (constitution VI), all in `tests/ui/pauseLayout.test.ts`.

**Organization**: one slice. Both stories change the same function in `src/ui/pauseLayout.ts`, so the shared modes come first and each story adds its own checks.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies)
- **[Story]**: the user story the task belongs to

## Phase 1: Setup

- [x] T001 Record `main`'s layouts at the SC-004 sizes (1280×720, 390×844, 844×390, 667×375, 375×667, 375×548, 360×640; every hero; pause with 1 + 0 and 6 + 6, and the confirmation) with `main`'s code at b8e8291, before any change, into `tests/ui/pauseLayout.main.json` (research.md R4)

## Phase 2: Foundational

- [x] T002 Split `pauseLayout` into the private `arrangePause` with the `ArtMode` parameter (`clear`, `reach`, `cross`, data-model.md "Art modes") and the public wrapper that returns `main`'s (`clear`) layout first and falls back as data-model.md "The check a layout passes" says, the reference being the call with `art = null` (research.md R1), in `src/ui/pauseLayout.ts`
- [x] T003 Add `leftHalfEnd` (the left half reaching into the art as far as two 112 px buttons need, never past the middle, research.md R2) and use it in `sideBySide` for `reach` and `cross`, in `src/ui/pauseLayout.ts`

**Checkpoint**: `clear` gives `main`'s layout unchanged; the existing tests pass.

## Phase 3: User Story 1 - The pause hint stays off the hero on a short landscape phone (Priority: P1) 🎯 MVP

**Goal**: at 568×320 with Brick the pause hint and the confirmation's heading and hint keep off the hero square.

**Independent Test**: the three acceptance scenarios of US1 as pure layout tests.

- [x] T004 [US1] In `giveUpLayout`, keep `main`'s layout unless its heading or hint crosses the hero square while `giveUpLayout(…, null)` keeps them clear; then lay the confirmation out with the `reach` left half and the `tight` hint (research.md R3), in `src/ui/pauseLayout.ts`
- [x] T005 [US1] Tests for US1 scenarios 1 to 3 at 568×320 with Brick in `tests/ui/pauseLayout.test.ts`
- [x] T006 [US1] Sweep test of SC-001 (pause hint, and the confirmation with the solo texts and the co-op rejoining texts) in `tests/ui/pauseLayout.test.ts`

## Phase 4: User Story 2 - The whole build list shows on small screens (Priority: P2)

**Goal**: the list keeps the rows the layout without the art shows.

**Independent Test**: the three acceptance scenarios of US2 as pure layout tests.

- [x] T007 [US2] In the side-by-side frame's cut path, test the list block actually drawn (one column when the pair is wider than the right half) against the art in `reach` and `cross` (research.md R2); in `cross`, leave the centred buttons where the layout without the art puts them (data-model.md "Art modes"), in `src/ui/pauseLayout.ts`
- [x] T008 [US2] Tests for US2 scenarios 1 to 3 (568×320 Dash and Orbit, 640×280 every hero, 480×400 and 412×416 Brick) in `tests/ui/pauseLayout.test.ts`
- [x] T009 [US2] Sweep tests of SC-002 (no cut list, no shorter list, no list box over the art) and of the FR-005 button floor of the plan's review notes, in `tests/ui/pauseLayout.test.ts`

## Phase 5: Polish & Cross-Cutting Concerns

- [x] T010 SC-004 test comparing every recorded value of `tests/ui/pauseLayout.main.json` value for value, and remove the 568×320 entry of `CUT_SIZES`, which the spec makes whole, in `tests/ui/pauseLayout.test.ts`
- [x] T011 [P] Spec wording fixes from the PR #250 review (reference named in Terms, the 204 and 3,322 subsets, PR #130's fallback, the Later line) in `specs/037-pause-small-screens/spec.md`
- [x] T012 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; [quickstart.md](./quickstart.md) is the guide Web QA follows for SC-005 and SC-006 on the PR

## Dependencies & Execution Order

- T001 before T002 (the values are `main`'s).
- T002 and T003 before every story task.
- US1 (T004 to T006) and US2 (T007 to T009) touch the same function; do them in order.
- T010 after T002 to T009; T011 any time; T012 last.

## Parallel Example

```text
T011 (spec wording) can run beside any code task; the code and tests share two files, so the rest runs in order.
```

## Implementation Strategy

One slice, one pull request: T001 to T012 in order. US1 alone is a usable MVP (the #50 overlap gone at 568×320), but both stories ship together.
