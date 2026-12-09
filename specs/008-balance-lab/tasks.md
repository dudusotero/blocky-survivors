---
description: "Task list for the balance lab, and Brick and Orbit as strong as Dash"
---

# Tasks: Balance lab, and Brick and Orbit as strong as Dash

**Input**: Design documents from `specs/008-balance-lab/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): Pulse rhythm and damage, a Cube reaching Brick (SC-002); satellite gap and pressed enemies (SC-003); sound limits (SC-005); bench, report maths, same report twice, determinism (SC-006); CI balance tests (FR-008). Rendering, sound in play and the cross-browser hash are verified once by Web QA following [quickstart.md](./quickstart.md) B. No tests for cases under Later.

**Organization**: three slices, one PR each, in dependency order. Each phase below is one slice.

| Slice | Phase | Tasks | Visible to the player | Web QA | Depends on |
|---|---|---|---|---|---|
| 1. Balance lab | 1 | T001–T013 | No (tooling, a core helper) | No | – |
| 2. Brick's constant Pulse | 2 | T014–T027 | Yes, label `ui` | Yes | Slice 1 |
| 3. Orbit's far satellites | 3 | T028–T037 | Yes, label `ui` | Yes | Slices 1 and 2 |

Slice 3 depends on slice 2 only because both edit `src/core/balance.ts`, `src/core/weapons.ts`, `src/core/upgrades.ts`, `src/debug/api.ts` and the lab tests; it needs no Pulse code.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 Brick, US2 Orbit, US3 equal strength, US4 lab, US5 sound)

---

## Phase 1: Slice 1 — Balance lab (US4, P2; foundational for US3) — tooling, no Web QA

**Goal**: `pnpm balance` prints the deterministic report of [contracts/lab-cli.md](./contracts/lab-cli.md) for today's game; this is the "before" report.

**Independent Test**: quickstart.md A1, A2, A4 and A5 (slice 1 line).

- [x] T001 Add the script `"balance": "node lab/cli.mjs"` to package.json; add `lab` to `include` in tsconfig.json; in eslint.config.js give `lab/**/*.{ts,mjs}` Node globals (like `tests/**/*.ts`); confirm `src/` cannot import `lab/` (add `'**/lab', '**/lab/**'` to the `no-restricted-imports` patterns for `src/**/*.ts`) (plan decision 1, research.md R1)
- [x] T002 Add `BENCH_DUMMY_HEALTH` (1e9) and `BENCH_RADIUS` (100) to src/core/balance.ts and create src/core/bench.ts with `createBench(config)` per data-model.md Bench (`BenchConfig.hero`, `BenchConfig.levels`, `BenchConfig.dummies`): `createRun({ seed: 0, heroes: [hero], invulnerable: true })`, levels applied, `nextSpawnTick = Number.MAX_SAFE_INTEGER`, Cubes placed with `turnCosSin(i × TURN / dummies)` and ids from `nextId` (research.md R4)
- [x] T003 [P] Unit tests in tests/core/bench.test.ts (new): a bench stepped 1800 ticks spawns nothing and never draws from the run generator (the `rng` state is unchanged), the hero's health never drops, dummies start on the circle of 100 and are never defeated; `createRun` for every hero still gives the same `hashState` as before (pin the current values)
- [x] T004 [P] Create lab/bot.ts: `createBot(hero, seed, pick)` returning `next(state): InputCommand` with gap 5, delay 2, flee, gem and stand rules and the separate pick generator `createRng((seed ^ 0x5bd1e995) >>> 0)`; pick policies `random`, `first` and a named upgrade kind (research.md R2, contracts/lab-cli.md `--pick`)
- [x] T005 [P] Create lab/play.ts: `runOne(hero, seed, capMinutes, pick): RunRow` per data-model.md Lab (`RunRow.ticks`, `RunRow.capped`, `RunRow.level`, `RunRow.kills5`, `RunRow.damage5`, `RunRow.ticks5`): `createRun({ seed, heroes: [hero], invulnerable: false })`, steps with the bot until game over or the cap, counts damage dealt from the state between steps (data-model.md Lab, damage dealt) and snapshots kills and damage at tick 18000
- [x] T006 [P] Create lab/report.ts (pure): `median`, `mean`, per-hero aggregation, band check (data-model.md Lab, band) and `renderReport(options, rows, benchRows)` producing exactly the Markdown of contracts/lab-cli.md (no time, path or thread count)
- [x] T007 [P] Create lab/bench.ts: `benchRows(): BenchRow[]` per data-model.md Lab (`BenchRow.weapon`, `BenchRow.upgraded`, `BenchRow.dummies`, `BenchRow.dps`) for each weapon held by its own hero, bare and with its own upgrades at 5, against 1, 5 and 30 dummies, 1800 ticks with empty commands, health removed per second
- [x] T008 Create lab/main.ts (option parsing and validation per contracts/lab-cli.md, job list in report order, report assembly), lab/worker.ts (plays one job, posts its `RunRow`) and lab/cli.mjs (loads `lab/main.ts` and workers through Vite's `runnerImport`, `worker_threads` pool of `--threads`, results reordered by job index, prints the report, exit 1 with a message on invalid options) (research.md R1)
- [x] T009 [P] Unit tests in tests/lab/report.test.ts (new): median of odd and even counts, kill and damage measures for a run that dies before minute 5 and one that passes it, band PASS and FAIL lines (±20 points, 0.80–1.20, Dash 25–65%), and the rendered Markdown for a small fixed set of rows
- [x] T010 [P] Unit tests in tests/lab/play.test.ts (new): `runOne('dash', 3, 5, 'random')` twice gives identical rows; the damage counter equals the health removed on a hand-built step; `renderReport` of two identical runs over seeds 1–2 to minute 5 is identical (SC-006 "same report twice")
- [x] T011 Document the lab in CLAUDE.md: `pnpm balance` in the Commands table, a `lab/` line in Architecture (dev only, never imported by `src/`, loaded with Vite's `runnerImport`), and in docs or the PR template note that a PR changing balance numbers pastes the lab's before and after tables (FR-008)
- [x] T012 Run `pnpm balance`; check Dash caps 5 to 13 of 20 (11 expected, research.md R2) and save the report as the "before" tables for the slice PRs; run `pnpm build` and check `dist/` contains no `balance lab` text (quickstart.md A1, A4, A5)
- [ ] T013 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; open the slice PR (no `ui` label) with the plan docs, the spec wording fixes and the before report in the description

**Checkpoint**: `pnpm balance` works and is deterministic; the game is unchanged (no hash change).

---

## Phase 2: Slice 2 — Brick's constant Pulse (US1 P1, US5 P2, US3 for Brick) — player-visible, Web QA

**Goal**: Brick's Pulse is a constant area pulsing every 15 ticks, with its own sound, a rate-limited hit sound, the tuned numbers and a CI check that keeps Brick in the kill band.

**Independent Test**: quickstart.md A3, A5 (Brick line) and B1, B3.

- [x] T014 [US1] In src/core/balance.ts replace `PULSE_COOLDOWN` with `PULSE_INTERVAL` and set the Pulse constants of data-model.md Constants (`PULSE_INTERVAL`, `PULSE_HALF`, `PULSE_SIZE_STEP`, `PULSE_DAMAGE`, `PULSE_DAMAGE_STEP`, `PULSE_PUSH`, `PULSE_PUSH_STEPS`); update their doc comments (research.md R5)
- [x] T015 [US1] Add `'pulse'` to `GameEventKind` in src/core/types.ts; in src/core/run.ts give a Pulse hero `cooldown = PULSE_INTERVAL`; rewrite `firePulse` in src/core/weapons.ts per data-model.md Pulse and `Player.cooldown` (fires every 15 ticks whether or not an enemy is inside, records `pulse` once when it hits anything, no `fire` or `hit`, push 8 in one step with one collision pass)
- [x] T016 [P] [US1] Unit tests in tests/core/pulse.test.ts (replace the shockwave tests): first pulse on tick 15 and then every 15 ticks; an enemy held inside loses 0.21 four times per second, damage below 1 (US1 scenario 1, SC-002); an enemy walking in between two pulses is hit on the next pulse only once; a Cube walking at a standing Brick reaches Brick's body (SC-002); one `pulse` event and no `fire` or `hit` per pulse that hits, none when nothing is inside; Wide and Heavy Pulse levels give half 60 + 7 × level and damage 0.21 + 0.02 × level
- [x] T017 [US5] Add `sound.pulse` (short soft original synthesized sound, about 80 ms) to src/assets/manifest.ts and `EVENT_SOUNDS.pulse` to src/audio/select.ts; add `lastStart`, `KEY_MIN_GAPS = { 'sound.hit': 0.1 }`, `minGap(key)` and the gap check to `selectSounds` per data-model.md Audio (research.md R7); reset `lastStart` in `clearVoices`
- [x] T018 [P] [US5] Unit tests in tests/audio/select.test.ts: 50 `hit` events every tick for 5 seconds (`now = tick / 60`) start at most 10 hit sounds in any 60 consecutive ticks with at least 0.1 s between starts (US5 scenario 2, SC-005); a step whose events are one `pulse` (from a pulse that hit 30 enemies) starts exactly one `sound.pulse` and no `sound.hit` (US5 scenario 1); update the "all keys" tests to 11 keys
- [x] T019 [US1] In src/assets/manifest.ts restyle `effect.pulse` and add `effect.pulseFlash` per data-model.md View; in src/render/visuals.ts replace `pulseWaveSide`/`drawPulse` with an always-shown area sized `2 × pulseHalf(player)` and a flash shown for `PULSE_FLASH_TICKS = 6` ticks after each pulse; wire the flash objects in src/scenes/GameScene.ts; update tests/render/pulse.test.ts (US1 scenario 2)
- [x] T020 [P] [US1] In src/ui/text.ts change Brick's weapon line to describe the area (for example "Pulse: hurts every enemy around you") and Heavy Pulse's description to drop the "1 more damage" number (for example "Pulse hits harder."); update tests/ui/text.test.ts; confirm tests/ui/selectLayout.test.ts still passes with the new line
- [x] T021 [US1] Add `weaponSummary(player)` to src/core/upgrades.ts (Bolt and Pulse variants of contracts/debug-api.md `WeaponSummary`) and expose `weapon` per player and `sound.minGap` in src/debug/api.ts; tests in tests/debug/api.test.ts
- [x] T022 [P] [US3] CI bench floors in tests/lab/bench.test.ts (new): Pulse bare against one dummy ≥ 0.8 per second (SC-002, compared with a 1e-9 tolerance); Bolt bare against one dummy ≥ its floor constant (80% of the value measured now, rounded down to 0.05) (research.md R11)
- [x] T023 [P] [US3] CI kill band: tests/lab/kills.ts (shared helper: median kill measure of a hero on seeds 2, 3, 5, 7, 9, 10 to minute 5 with `lab/play.ts` and `lab/report.ts`), tests/lab/kills-brick.test.ts (computes Dash's and Brick's medians; asserts every Dash run on the six seeds reaches minute 5, then Brick / Dash in 0.80–1.20); 120 s timeout per file (FR-008, research.md R11)
- [x] T024 [US1] Update any Brick hash pins in tests/core/determinism.test.ts and tests/core/*.test.ts to the new values, keeping every Dash pin unchanged (FR-004: Dash's play and hash do not change)
- [x] T025 [US3] Run `pnpm balance`; check Brick is inside the band (cap share within 20 points of Dash, kill ratio 0.80–1.20) and Dash's rows are byte-identical to slice 1's report; if not, re-tune only Pulse's numbers per research.md R9 (half side first), or escalate to the Coordinator with the report (spec Assumptions)
- [x] T026 Update CLAUDE.md (snapshot line: weapon summary and `sound.minGap`, 11 sound keys, contract `specs/008-balance-lab/contracts/debug-api.md`); run lint, typecheck, test and build; open the slice PR with label `ui` and the before and after tables and bench in the description
- [x] T027 Web QA on the production build: quickstart.md B1 and B3 at 1280×720 and 390×844 (screenshots, console, frame rate, sound counts)

**Checkpoint**: Brick plays with the constant area, the sounds are capped, the CI checks pass for Brick.

---

## Phase 3: Slice 3 — Orbit's far satellites with tethers (US2 P1, US3 for Orbit) — player-visible, Web QA

**Goal**: the satellites circle on a ring of 60 with tethers that hit, tuned so Orbit is inside the band; the full lab's band passes.

**Independent Test**: quickstart.md A3, A5 (slice 3 line) and B2, B3, B4.

- [x] T028 [US2] Set the Satellites constants of data-model.md Constants in src/core/balance.ts (`SATELLITE_RING`, `SATELLITE_DAMAGE`, `SATELLITE_SPEED`, `SATELLITE_SPEED_STEP`, `SATELLITE_REHIT`) and rewrite their doc comments for the ring of 60 and the tethers (research.md R6)
- [x] T029 [US2] In src/core/weapons.ts add `segmentHitsSquare` and `satelliteGap` and extend `fireSatellites` so an enemy is touched by a satellite square or a tether, once per tick, sharing the re-hit memory (data-model.md Satellites and tethers)
- [x] T030 [P] [US2] Unit tests in tests/core/satellites.test.ts: for every count 2 to 7 and every angle of a full turn the gap is at least 12 (US2 scenario 1, SC-003); a Cube, a Chip and a Slab pressed against Orbit's body are each hit within one turn (US2 scenario 2, SC-003); an enemy touched by a satellite and a tether in the same tick is hit once; `segmentHitsSquare` crossing, touching-corner and missing cases
- [x] T031 [US2] Add `weapon.tether` to src/assets/manifest.ts per data-model.md View; draw one tether per satellite from Orbit's centre in src/render/visuals.ts (scaled to the distance, rotated in the view) and src/scenes/GameScene.ts (under the satellites, interpolated like them); test the tether transform in tests/render/ if it is a pure helper
- [x] T032 [US2] Add the Satellites variant to `weaponSummary` in src/core/upgrades.ts (count, ring, `satelliteGap`, positions; contracts/debug-api.md) and test it in tests/debug/api.test.ts
- [x] T033 [P] [US3] Add the Satellites floor to tests/lab/bench.test.ts (80% of the measured bare single-dummy value, rounded down to 0.05) and tests/lab/kills-orbit.test.ts (same shape as kills-brick: Orbit / Dash in 0.80–1.20 on the CI seeds)
- [x] T034 [P] [US3] In tests/core/determinism.test.ts check that the same seed, heroes and commands give the same hash for a Brick run and an Orbit run stepped 10800 ticks, and update Orbit hash pins (Dash pins unchanged) (SC-006)
- [x] T035 [US3] Run `pnpm balance`; the band line reads `Result: PASS` and Dash's rows are byte-identical to slice 1's report (US3 scenario 1, SC-001); if Orbit is outside, re-tune only the Satellites' numbers in the order of research.md R10, or escalate to the Coordinator with the report
- [ ] T036 Run lint, typecheck, test and build; open the slice PR with label `ui` and the before and after tables and bench (the full after report) in the description
- [ ] T037 Web QA on the production build: quickstart.md B2, B3 and B4 (screenshots at 1280×720 and 390×844, console, frame rate, sound counts, Brick and Orbit hashes equal in Chromium and WebKit)

**Checkpoint**: all five user stories done; the full lab's band passes.

---

## Dependencies & Execution Order

- Slice 1 (T001–T013) first: it gives the "before" report and the lab every later task measures with. T001 before T008; T002 before T003 and T007; T004–T007 in parallel; T008 after T004–T007; T009–T010 after T005–T006.
- Slice 2 (T014–T027) after slice 1 merges. T014 → T015 → T016/T019/T021/T024; T017 → T018; T022 and T023 after T015; T025 after everything else in the slice; T027 after the PR is open.
- Slice 3 (T028–T037) after slice 2 merges. T028 → T029 → T030/T031/T032/T034; T033 after T029; T035 after T029–T034; T037 after the PR is open.

### Parallel examples

- Slice 1: T004 (bot), T005 (play), T006 (report), T007 (bench) in different files at once, with T003 (core bench tests).
- Slice 2: T016 (pulse tests), T018 (sound tests), T020 (text), T022 and T023 (CI tests) once T015 and T017 land.
- Slice 3: T030 (satellite tests), T033 (CI tests), T034 (determinism) once T029 lands.

## Implementation Strategy

MVP is slice 1 plus slice 2: the lab exists and Brick, the owner's first complaint, is fixed and checked. Slice 3 completes Orbit and the full band. Each slice keeps `main` releasable: slice 1 changes nothing a player sees, slice 2 leaves Orbit as today, and Dash never changes.
