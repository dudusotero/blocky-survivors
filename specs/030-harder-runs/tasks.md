---

description: "Task list for harder runs"
---

# Tasks: Harder runs

**Input**: Design documents from `specs/030-harder-runs/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/lab-cli.md](./contracts/lab-cli.md), [quickstart.md](./quickstart.md)

**Tests**: those of SC-005 and one per lab rule (constitution VI). The acceptance scenarios about medians are checked by the lab reports, not by CI.

**Organization**: phases follow the slices of plan.md "Slicing proposal", and each task names the stories it serves. Slice 1 = Phase 2 (T001–T010), slice 2 = Phase 3 (T011–T017), slice 3 = Phase 4 (T018–T024).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user stories of spec.md (US1 to US3); none when a task serves all of them

---

## Phase 1: Setup

No setup: no new dependency, folder or configuration. The first slice PR also carries this feature's documents (`specs/030-harder-runs/`).

---

## Phase 2: The lab measures it (slice 1, risk normal, not `ui`)

**Goal**: `pnpm balance` prints the new measures and plays rooms. No file under `src/` changes.

**Independent Test**: the default report equals main's except for the new column, and `pnpm balance --cap 20 --players 2` prints a `Rooms` line.

- [x] T001 Save the reports of `pnpm balance` and `pnpm balance --cap 20` on main before any change, outside the repo, as the "before" of this feature's PRs
- [x] T002 [US2] Add `early` and `bandShare` (data-model.md `HeroSummary.early`, `HeroSummary.bandShare`) to `summarize`, the column `Ended before 3:00` to the per-hero table, and let `bandChecks` read `bandShare`, with the line's start for caps over 10 minutes (contracts/lab-cli.md "Solo report"), in `lab/report.ts` (depends on T001)
- [x] T003 [US1] Add the `Difficulty` line and its printing condition (contracts/lab-cli.md "Solo report"; FR-006) to `lab/report.ts` (depends on T002)
- [x] T004 [US3] Add `--players` to `parseOptions`, `LabOptions` and `Job`, and the room jobs to `jobList`, in `lab/main.ts` and `lab/report.ts` (data-model.md `LabOptions.players`, `Job.players`; FR-005) (depends on T003)
- [x] T005 [P] [US3] Let the bot of `lab/bot.ts` play any player: an optional player id, 0 by default, for `createBot` and `wantsSkill`, the pick seed of each id, and the rules for reviving and for a down bot exactly as contracts/lab-cli.md "The standard bot in a room" pins them (FR-005, research R4) (depends on T001)
- [x] T006 [US3] Add `RoomRow` and `roomOne` (data-model.md `RoomRow.players`, `RoomRow.ticks`, `RoomRow.capped`, `RoomRow.level`, `RoomRow.revives`) to `lab/play.ts`, without touching `runOne`, and let `lab/worker.ts` play a room for a job with 2 or more players (research R5) (depends on T004, T005)
- [x] T007 [US3] Add the rooms report and the `Rooms` line to `lab/report.ts` and choose the report by `players` in `buildReport` of `lab/main.ts`, running no bench for rooms (contracts/lab-cli.md "Rooms report"; FR-006) (depends on T006)
- [x] T008 Extend `tests/lab/report.test.ts` and the option tests of `tests/lab/play.test.ts`: the new column; a Band at a 20 minute cap reading the runs that reached 10:00; `Difficulty` passing, failing on each of its three limits, and absent with another cap; `Rooms` passing with a room median equal to the solo one and failing above it; `--players` 0, 5 and `x` refused (depends on T003, T007)
- [x] T009 [US3] Create `tests/lab/rooms.test.ts`: one two-player room report on seed 1 with a 5 minute cap is the same twice (SC-005); a bot with no enemy near walks to a down friend before a closer gem and stands still within `REVIVE_RADIUS`; a down bot sends neither a move nor a skill; player id 0 takes the same cards as the solo bot (depends on T007)
- [x] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm that `pnpm balance` equals T001's report except for the new column, that `pnpm balance --cap 20 --players 2` is the same with `--threads 1` and by default (with `--heroes dash --seeds 1-4` to keep it short), and that `git diff --stat origin/main -- src` is empty; paste that two-player report in the PR (depends on T008, T009)

**Checkpoint**: the lab can judge every target; the game is unchanged.

---

## Phase 3: User Stories 1 and 2 — Long runs get harder, the opening stays (P1) (slice 2, risk high, `ui`) 🎯 MVP

**Goal**: the growth is in the core, with the solo numbers final and the co-op numbers at their starting values.

**Independent Test**: quickstart.md A, the first command of B, and C.

T011 to T015 need only main and can be built while slice 1 is in review. T016 needs slice 1.

- [x] T011 [US1] Add `GROWTH_BY_LIVING` with its four rows (data-model.md `GROWTH_BY_LIVING.startTick`, `GROWTH_BY_LIVING.healthFactor`) to `src/core/balance.ts` and create `src/core/growth.ts` with `growthMinute`, `healthGrowth` and `contactGrowth` (data-model.md "Computed values"; FR-001, FR-004)
- [x] T012 [P] [US1] Create `tests/core/growth.test.ts`: for 1 to 4 living heroes, with the start and g read from the table, both multipliers one tick before the start (1 and 1), at it (1 + 2g and 2) and one minute later (1 + 6g and 3), and both rising every minute from the start to 60:00 (US1 AS3); the solo row pinned to 10:00 and 1 (FR-002), and the rules between rows of data-model.md. No literal of rows 2 to 4, so that tuning needs no test edit (SC-005) (depends on T011)
- [x] T013 [P] [US1] Multiply a new regular enemy's health by `healthGrowth` in `spawnEnemies` of `src/core/spawn.ts`, with the `living` list the step already makes, and update its comment (research R2; FR-003) (depends on T011)
- [x] T014 [P] [US1] Multiply contact damage by `contactGrowth`, before the contact factor, in `applyContactDamage` of `src/core/combat.ts`, with the living heroes counted once before the loop, and update its comment; leave `src/core/bosses.ts` as it is (research R2, R3; FR-001) (depends on T011)
- [x] T015 [US1] Test the rules in `tests/core/growth.test.ts`: an enemy spawned after the start has its grown health and keeps it, also when a hero falls; a Cube and a boss's body deal their grown contact damage; in a room one fall changes the next tick's damage to that of those who stand; and for one and for four players, a run moved to 9:50 and stepped past 12:00, with every hero set back to full health before each step so that nobody falls, gives the same state hash twice, with at most `ENEMY_CAP` regular enemies at every tick (SC-005, FR-003, FR-004). The recorded hashes of `tests/core/bench.test.ts` and `tests/core/skills.test.ts` pass without an edit (FR-002) (depends on T012, T013, T014)
- [x] T016 [US2] With slice 1 merged into the branch, run `pnpm balance --cap 20` and check SC-001 to SC-003: `Difficulty`, `Band`, `Spread` and `Boss targets` PASS, with the solo table of quickstart.md B. Other numbers with no other change to `src/core/` or the solo bot since a5ca5b8 mean a mistake in the code: find it, do not tune. Only if another merged change moved them, tune row 1 as FR-007 says (depends on T010, T015)
- [x] T017 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; paste T001's and T016's reports (per-hero table, lines and damage bench) in the PR; run quickstart.md C step 1 once as a smoke check. Web QA plays part C (SC-006) on the PR (depends on T016)

**Checkpoint**: a strong solo run meets its end; rooms are harder too, with numbers still to tune.

---

## Phase 4: User Story 3 — Friends make it a bigger fight (P1) (slice 3, risk high, `ui`)

**Goal**: the final co-op numbers, and the README tells the player.

**Independent Test**: quickstart.md B, all four commands.

- [x] T018 [US3] On merged main, save the reports of `pnpm balance --cap 20` with `--players 2`, `3` and `4`, outside the repo: the starting point of T019 and T020
- [x] T019 [US3] Two living heroes (SC-004, FR-007): if T018's `--players 2` report says PASS, change nothing. If not, tune row 2 of `GROWTH_BY_LIVING` in `src/core/balance.ts` in the order of research R6 and stop at the first value that passes for all three heroes (depends on T018)
- [x] T020 [US3] Three and four living heroes, the owner's decision of 2026-12-12 (FR-007): search at most 45 minutes, by the method of research R7, for gentler rows 3 and 4 of `GROWTH_BY_LIVING` in `src/core/balance.ts`. Start with the set R7 found in the prototype. Judge row 3 by `--players 3` and then row 4 by `--players 4`: keep a new row only if its report says PASS and its medians are longer, as R7 defines, and otherwise keep that row's starting value. Change nothing else, in particular not row 1. List every set tried with its medians in the PR (depends on T019)
- [x] T021 [US3] If T019 or T020 changed a number, update the table of data-model.md "`GROWTH_BY_LIVING`" and its status column (the spec keeps its starting values). Run the four commands of quickstart.md B on the final numbers: all PASS, and the solo table equal to T016's (SC-001 to SC-004) (depends on T020)
- [x] T022 [P] Update `README.md` (FR-008): the paragraph on enemies says that from ten minutes on they take more hits and hurt more every minute, and sooner with friends; the boss paragraph no longer says the burning path defeats every enemy that wanders in, only that it hurts them; the Roadmap moves Harder runs from Next to Done and renumbers Next
- [x] T023 [P] Update `CLAUDE.md`: `growth.ts` and its table in Architecture, rooms in the `lab/` entry, and `specs/030-harder-runs/contracts/lab-cli.md` with `--players` in the `pnpm balance` row
- [x] T024 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; paste the solo report from before the feature (T001) and after (T021), and the rooms reports of T018 and T021, in the PR (FR-007). Web QA does the smoke check only, with one two-player room started and played for a minute (depends on T021, T022, T023)

**Checkpoint**: feature complete.

---

## Dependencies & Execution Order

- Slice 1 (T001 to T010) needs main. T001 comes before any change.
- Slice 2: T011 to T015 need main only and share no file with slice 1, so two workers can build slice 1 and T011 to T015 at once. T016 and T017 need slice 1 merged.
- Slice 3 (T018 to T024) needs both merged. T019 comes before T020, because rooms of three and four also play with row 2 once heroes fall; T020 never changes rooms of two.

### Parallel examples

- In slice 1: T005 beside T002 to T004.
- In slice 2: T012, T013 and T014 after T011.
- In slice 3: T022 and T023 during the lab runs of T020.

## Implementation Strategy

Slice 1 gives the tool that judges the rest. Slice 2 is the MVP: it answers the complaint of the issue. Slice 3 settles co-op and tells the player. Each slice leaves main playable; a release waits for slice 3.
