# Implementation Plan: Open rooms: small cases with swipes, dead links and Leave

**Branch**: `dudusotero/236-open-room-cases` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/034-open-room-cases/spec.md` (GitHub issue #236), repairing screens of specs 033 and 021

## Summary

Five small repairs on two screens. On the co-op menu: a press that moves joins nothing, the code of a refused link leaves the field, and Enter says "Room not found" once when the highlighted room has gone. In an open room's run: Options opened in the frame in which the 30 s end closes again, and a player who has used up their 30 s can leave while somebody else still chooses. The rules go into the existing pure modules, the scenes call them.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: none

**Testing**: Vitest on the pure modules and on two room services over the in-memory relay (`tests/net/harness.ts`); one try per case in the browser ([quickstart.md](./quickstart.md))

**Target Platform**: as spec 001; keyboard and touch, 1280×720, 390×844 and 844×390

**Project Type**: static browser game with a relay

**Performance Goals**: as today; a few comparisons per frame and per pointer move

**Constraints**: the relay, its protocol, `src/core/`, the run state and its hash do not change; no new screen, setting or dependency

**Scale/Scope**: 5 cases, 1 button, 1 new value of `snapshot().pause.screen`; about 250 changed lines outside tests and documents, one pull request

No open question: [research.md](./research.md) has the decisions. There is no `data-model.md`: the only new state is the menu's selection, which R2 describes.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.* Constitution 1.0.4.

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Repairs of existing screens; no screen, setting or dependency |
| II. Original content | PASS | Existing texts and shapes |
| III. Deterministic core | PASS | `src/core/` unchanged; leaving uses the existing command |
| IV. Spec-driven factory | PASS | Issue #236, spec merged (PR #240); the two sentences added to it come from the notes of its review |
| V. Proof of Done | PASS | A unit test per rule; Web QA plays each case (label `ui`) |
| VI. Proportionate rigor | PASS | 6 requirements, 5 criteria; each case tried once, no test for hypothetical timing |
| VII. Desktop and touch | PASS | Leave has a 160 × 56 px button and the Q key; the swipe rule holds for finger and mouse |

Post-design re-check (after research, contract and quickstart): PASS.

## High-risk areas touched

- **Keyboard and touch input** on the co-op menu and during a run: the branches of `GameScene.onKeyDown` and `onPointerDown` before and after the new one keep their order.
- **The end of a hold** (`GameScene.endHold`), which runs outside the frame loop and is repeated until the hold is over.

## Project Structure

### Documentation (this feature)

```text
specs/034-open-room-cases/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── contracts/debug-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/ui/openListInput.ts      # the press, the selection with its lost room, Enter, the refused link
src/ui/offerLayout.ts        # place of Leave under the waiting line
src/ui/giveUpInput.ts        # the screen's one key
src/scenes/RoomScene.ts      # uses the menu rules
src/scenes/GameScene.ts      # Options at the end of the 30 s, Leave while waiting
src/scenes/OfferPanel.ts     # draws Leave and its hint on the waiting screen
src/debug/api.ts             # waitingForChoice
tests/ui/{openListInput,offerLayout,giveUpInput}.test.ts
tests/net/scenarios034.test.ts, tests/debug/api.test.ts
README.md, CLAUDE.md
```

**Structure Decision**: single project; existing folders. `src/net/`, `src/core/`, `relay/`, `lab/` and the workflows stay untouched.

## Complexity Tracking

Nothing to justify.
