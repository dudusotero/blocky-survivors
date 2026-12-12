# Implementation Plan: Harder runs

**Branch**: `dudusotero/172-plan` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/030-harder-runs/spec.md` (GitHub issue #172), building on specs 004, 008, 019, 021, 022, 024 and 029

## Summary

From 10:00 alone, and sooner with friends, new regular enemies have more health and every enemy deals more contact damage, both rising each minute. In the core this is one table, three small functions and two products; the state gains no field. The balance lab learns to play rooms of two to four bots and prints the new measures. The co-op numbers are then tuned on that lab: two heroes only if SC-004 misses, three and four heroes by a time-boxed search for a gentler set, which the owner asked for on 2026-12-12.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (best times are kept as they are)

**Testing**: Vitest for the rules and the lab; `pnpm balance` for SC-001 to SC-004; Web QA per [quickstart.md](./quickstart.md) part C, once

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab runs in Node

**Project Type**: static single-page browser game with a dev-only balance lab

**Performance Goals**: today's frame rate with 100 regular enemies; the growth costs one count of the living heroes per tick

**Constraints**: deterministic core, whole-number arithmetic, no random draw; a solo run identical to today's until 10:00; recorded hashes unchanged

**Scale/Scope**: 1 table, 3 functions, 2 places that use them; 1 lab option, 1 room run, 1 column, 2 report lines

No open question: [research.md](./research.md) settles what the spec left to the build.

## Key Decisions

1. **One table** (R1): `GROWTH_BY_LIVING` in `src/core/balance.ts` holds the start and g of 1 to 4 living heroes and nothing else does. Every tuning in this feature changes that table only.
2. **Where the living are counted** (R2): once at the start of the spawn step and once at the start of the contact damage step.
3. **Boss attacks and burning paths keep their numbers** (R3): 20 and 2 per tick against regular enemies, 120 and 2 per tick against heroes. Tougher enemies can survive them once the growth has started, which changes a sentence of specs 019 and 024. Do not scale the attacks.
4. **The room bot is pinned** (R4): each player's pick seed and the place where a reviving bot stops are fixed in [contracts/lab-cli.md](./contracts/lab-cli.md), so the rooms report has one right value.
5. **Rooms are a separate function** (R5): the solo run of the lab is not touched, so its rows cannot move.
6. **Two heroes** (R6): a tuning step on the finished rooms mode, within FR-007. With the pinned bot the starting numbers pass in a prototype; g = 2 is the first lever if they do not.
7. **Three and four heroes** (R7): a search of at most 45 minutes for a gentler set, in a task of its own (T020). The starting numbers stay if it finds none. The prototype already has a set that passes: a start at 4:30 for both, with g 2 for three heroes and 5 for four.

## Spec review notes (PR #216, review 6310655771)

| Note | Outcome |
|---|---|
| Two Orbits are the likely miss of SC-004; g = 2 for two heroes is the fix | Applied to FR-007 and planned as T019. Checked with a prototype: the pair's median is 8.67 with the pinned bot and 8.48 when the reviving bot walks on to the centre, against 9.32 alone, so it passes but moves with small changes of the bot; g = 2 gives 6.62, 6.64 and 7.16 |
| Boss attacks no longer defeat every regular enemy they hit | Applied as a bullet of "Changes to earlier specs"; confirmed in `landAttack` and `stepBurns`; decision 3 above |
| How short co-op becomes | A question for the owner, answered on 2026-12-12: three and four heroes should last longer. FR-007 now allows the search |
| When the living are counted; "MUST deal" | Applied to FR-001 |
| "No test holds a recorded state hash" is wrong | Applied to FR-008. `tests/core/skills.test.ts` records hashes too, of runs of one minute, so the conclusion stands |
| A bot that falls while it holds an offer does not occur | The edge case is removed and gets no test: no tick passes while an offer is open. FR-005's rule stays |
| Saved best times | One line in Assumptions: they are kept |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Numbers only: no menu, setting, text, dependency or state field |
| II. Original content | PASS | Own balance numbers, found with the project's lab |
| III. Deterministic core | PASS | Pure functions of tick and living heroes in `src/core/`, whole numbers, no draw; any number of players |
| IV. Spec-driven factory | PASS | Issue #172, spec merged (PR #216), owner decision recorded on the issue; three slice PRs |
| V. Proof of Done | PASS | Unit tests; lab reports in the PRs; Web QA for the two slices that change play |
| VI. Proportionate rigor | PASS | The tests of SC-005 and one per lab rule; nothing for cases that do not occur |
| VII. Desktop and touch | PASS | No input or layout change; the limit of 100 enemies stays; Web QA at both sizes |

Post-design re-check (after data-model, contracts and quickstart): PASS.

## High-risk areas touched

- **Determinism** (`src/core/`): a float changed before the start would change every hash. Both multipliers are exactly 1 there, and the recorded hashes of `tests/core/bench.test.ts` and `tests/core/skills.test.ts` must pass untouched.
- **Co-op**: both pages compute the growth from the same tick and health, so nothing new travels. Nothing in `src/net/` or `relay/` changes.

## Project Structure

### Documentation (this feature)

```text
specs/030-harder-runs/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1: the growth table and the lab's types
├── quickstart.md        # Phase 1
├── contracts/lab-cli.md # --players, the new lines, the bot in a room
├── checklists/requirements.md
└── tasks.md             # Phase 2
```

### Source Code (repository root)

```text
src/core/
├── balance.ts       # GROWTH_BY_LIVING
├── growth.ts        # NEW: growthMinute, healthGrowth, contactGrowth
├── spawn.ts         # health of a new enemy
└── combat.ts        # contact damage
lab/
├── main.ts          # --players, jobs, which report
├── worker.ts        # solo run or room
├── bot.ts           # player id, pick seed, reviving, down
├── play.ts          # roomOne
└── report.ts        # column, Band at 10:00, Difficulty, rooms report
tests/core/growth.test.ts, tests/lab/rooms.test.ts   # NEW
tests/lab/report.test.ts, tests/lab/play.test.ts     # extended
README.md, CLAUDE.md                                 # last slice
```

**Structure Decision**: single project; the existing folders hold every change.

## Later (not built, not tested)

The spec's Later list.

## Complexity Tracking

Nothing to justify.

## Slicing proposal

Three PRs; the first carries this feature's documents. Task ids from [tasks.md](./tasks.md).

| Slice | Tasks | Needs | Parallel | Risk | `ui` |
|---|---|---|---|---|---|
| 1. Lab: new measures and rooms | T001 to T010 (10) | main | with 2 | normal: dev only, nothing in the game changes | no |
| 2. The growth | T011 to T017 (7) | T011 to T015: main; T016, T017 and the merge: 1 | T011 to T015 with 1 | high: core rules and determinism | yes |
| 3. Co-op tuning and documents | T018 to T024 (7) | 1 and 2 | no | high: co-op numbers in the core, though only as data | yes |

**What a player sees on main after each slice**: 1, the same game; 2, harder long runs with the solo numbers final and the co-op numbers at their starting values; 3, the final co-op numbers and the README. Hold a release between slices 2 and 3.

**Conflicts**: slices 1 and 2 share no file except the checkboxes of tasks.md.
