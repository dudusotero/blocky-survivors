# Implementation Plan: Pause screen on very small screens

**Branch**: `dudusotero/037-pause-small-screens` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/037-pause-small-screens/spec.md` (GitHub issue #99), with the six non-blocking notes of the PR #250 review

## Summary

`pauseLayout` and `giveUpLayout` (`src/ui/pauseLayout.ts`) keep their layout of `main` wherever it already meets the rules of this spec, and otherwise fall back, in order, to two variants of the same layout that treat the hero art more loosely. The reference is the existing call with `art = null`, the layout without the art. A fallback is taken only when `main`'s layout breaks FR-001 to FR-004 compared with that reference: first `reach` (the left half of the side-by-side frame reaches into the art as far as its two buttons need, and the list moves under the art only when the rows actually drawn would cross it), then `cross` (also the centred buttons stay where the layout without the art puts them, over the art). The confirmation gets the same `reach` left half when `main`'s heading or hint crosses the hero square and the layout without the art keeps them clear. Everything is pure layout in `src/ui/`; no scene, text, run rule or debug field changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: none touched, none new

**Storage**: none

**Testing**: Vitest on the pure layout (`tests/ui/pauseLayout.test.ts`): the spec's sweep (SC-001, SC-002 and the floor of the review's first note), the user-story sizes (SC-003, one test per acceptance scenario) and `main`'s values at the SC-004 sizes, recorded from `main` at b8e8291 before the change in `tests/ui/pauseLayout.main.json`. Web QA plays SC-005 and SC-006 ([quickstart.md](./quickstart.md))

**Target Platform**: every browser the game supports; the layout is the same pure function on all of them

**Project Type**: static browser game

**Performance Goals**: the layout runs once per resize or pause; a fallback costs at most three more calls of the same function (the reference, `reach`, `cross`), well under a millisecond

**Constraints**: FR-006: identical layout wherever `main` already shows the whole list with the hint clear (by construction: `main`'s layout is returned first whenever it meets the rules); `src/core/` untouched; no new text or font size

**Scale/Scope**: about 130 changed lines in `src/ui/pauseLayout.ts`; tests and a JSON fixture of `main`'s values; one pull request (slice 1/1)

No open question: [research.md](./research.md) has the decisions, [data-model.md](./data-model.md) the layout modes and the checks. No contract: no interface outside the module changes (the debug API's `pause` fields keep their shape).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.* Constitution 1.1.0.

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, dependency or setting; the fallback reuses the existing layout function with one mode parameter |
| II. Original content | PASS | None added |
| III. Deterministic core | PASS | `src/core/` unchanged; no rule depends on screen size; layout stays in `src/ui/` |
| IV. Spec-driven factory | PASS | Issue #99, spec merged (PR #250) |
| V. Proof of Done | PASS | SC-001 to SC-004 automated; label `ui`, Web QA plays SC-005 and SC-006 on the production build |
| VI. Proportionate rigor | PASS | One test per acceptance scenario, the sweep the SCs name, the recorded `main` values; no other cases |
| VII. Desktop and touch | PASS | Buttons keep at least 112 × 56 px; text sizes unchanged; portrait and landscape covered by the sweep |

Post-design re-check: PASS, nothing changed.

## Review notes of PR #250 and where they go

| Note | Where it goes |
|---|---|
| No SC tests the "only" in FR-005's button rule | The sweep test adds the floor the review suggests, stated without `main`'s code: in every layout whose buttons cross the hero art, the layout without the art shows the whole list with those same buttons, so keeping them clear would cut a list FR-003 requires whole; and the count stays at most the 3,296 centred-frame layouts the review counted. FR-001's allowance for the left half ranks above it (FR-005's order, [research.md](./research.md) R1); in the sweep the left half's buttons never cross the art, so the floor holds with no exception |
| The 204 mixes subsets (spec.md line 24) | Spec wording fix rides along: 178 + 26 as the review suggests |
| 3,322 = 3,296 + 26 (spec.md line 25) | Spec wording fix rides along, with heights 368 to 420 |
| PR #130's buttons-under-the-art fallback yields too | Spec wording fix rides along in "Changes to earlier specs"; R1 |
| The reference is `pauseLayout(…, art = null)` / `giveUpLayout(…, art = null)` | Named in the spec's Terms (wording fix) and used as such by the code and the tests (R1) |
| Later: the hint over the hero square both with and without the art | Later line added to the spec (wording fix) |

## Project Structure

### Documentation (this feature)

```text
specs/037-pause-small-screens/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/ui/pauseLayout.ts             # pauseLayout and giveUpLayout: main first, then reach, then cross
tests/ui/pauseLayout.test.ts      # sweep (SC-001, SC-002, floor), stories (SC-003), main's values (SC-004)
tests/ui/pauseLayout.main.json    # main's layouts at the SC-004 sizes, recorded before the change
```

**Structure Decision**: the fix lives entirely in the pure layout module; `GameScene` and `GiveUpPanel` already pass the hero square and art and draw what the layout returns.

## Complexity Tracking

None.
