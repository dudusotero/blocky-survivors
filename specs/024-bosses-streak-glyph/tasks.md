---
description: "Task list for bosses (part 2): Streak and Glyph, then the three return stronger"
---

# Tasks: Bosses (part 2): Streak and Glyph, then the three return stronger

**Input**: Design documents from `specs/024-bosses-streak-glyph/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): schedule, rounds, health, pauses, movement and determinism (SC-001); areas, warning times, fairness, walk-out, hit rule, burns and dash (SC-002); the lab report (SC-006). Rendering, sound and frame rate are checked once by Web QA per [quickstart.md](./quickstart.md) B. No tests for cases under the plan's "Later".

**Player-visible tasks** are marked **(visible)**: their slice carries the `ui` label and Web QA.

**Risk**: tasks that touch the game loop or timing, collision, input, the determinism of `src/core`, co-op netcode or save data are marked **Risk: high** (this repo's rule); unmarked tasks are view, text, lab or docs work. No task touches save data or input.

**Organization**: four slices, one PR each, in dependency order; the plan docs ride with slice 1's PR. Slice 1 = Phases 1 and 2 (15 tasks), slice 2 = Phase 3 (8 tasks), slice 3 = Phases 4 and 5 (6 tasks), slice 4 = Phases 6 and 7 (8 tasks). Every slice keeps CI green; CI's lab tests stop at minute 5, before the 6:00 Streak, so the full lab's band may read FAIL between slices 1 and 4 and is restored in slice 4.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 Streak, US2 Glyph, US3 the three return stronger, US4 the lab measures all three)

---

## Phase 1: Foundational — kinds, rounds, moves and landing (blocking; slice 1)

**Goal**: the run state holds three boss kinds with a round and a move counter, a path warning shape and burns; health and pauses go by round; landing hits once per attack; the test flag reaches any kind and round, also in co-op rooms. Only Anvil arrives yet (`BOSS_ORDER` gets Streak in T008).

- [x] T001 Types and constants in src/core/types.ts, src/core/balance.ts and src/core/enemies.ts per data-model.md: data-model.md Kinds (`BossKind` with `streak` and `glyph`, `BossAttack`, `BossMove`, `WarningShape`, the `burnHit` event kind), Boss (Boss.kind with three kinds, Boss.round, Boss.attack as a `BossMove`, Boss.attacks, Boss.phaseEnd, Boss.rushTo, Boss.dash), Warning (Warning.attack, Warning.shape, Warning.x, Warning.y, Warning.angle, Warning.length, Warning.halfWidth, Warning.side, Warning.points), Burn (Burn.boss, Burn.angle, Burn.side, Burn.length, Burn.halfWidth, Burn.points, Burn.end), BossSchedule (BossSchedule.round), RunConfig (RunConfig.firstBoss replacing `firstBossDue`), RunState (RunState.burns), GameEvent (GameEvent.enemy carrying the boss kind); data-model.md "Constants" with `BOSS_BASE_HEALTH` and `BOSS_HEALTH_GROWTH` replacing `ANVIL_BASE_HEALTH` and `ANVIL_HEALTH_GROWTH`; `ENEMY_STATS` rows `streak` and `glyph`, `BOSS_KINDS` in order; initialise `burns: []` and the new fields in `createRun` (src/core/run.ts); fix every `Record<BossKind, …>` or `kind === 'anvil'` caller in src/render, src/scenes, src/debug, src/net and lab (Streak and Glyph map to `boss.streak` and `boss.glyph` keys added as placeholders in src/assets/manifest.ts until T013 and T020); no behaviour change — Risk: high (determinism of src/core)
- [x] T002 [P] Path geometry per research.md R5 in src/core/areas.ts: `pathPoints(x, y, angle, length, side)` and `pathLanes(area)` (three lanes: start, angle, length), `overlapsPath` (any lane by `overlapsLane`), `'path'` in `overlapsWarning`; tests in tests/core/areas.test.ts: points for angles 0, 630 and 1000 and both sides against hand-computed values, a square overlapping each lane by one unit and one just touching, the outer corner of a turn outside — Risk: high (collision)
- [x] T003 Order, round, health and pause per research.md R1 and R2 in src/core/bosses.ts: `BOSS_ORDER` (`['anvil', 'anvil', 'anvil']` until T008 and T019), `roundOf(n)`, `bossHealth(kind, round, living)`, `attackPause(round)`, `firstBoss(config)` honouring RunConfig.firstBoss (kind and round for n = 1 only), `scheduled(n)` setting BossSchedule.kind and BossSchedule.round, arrival copying them to Boss.kind and Boss.round; tests in tests/core/bosses.test.ts (US3 scenario 1, SC-001): health base × (1 + 1.5 (r − 1)) × living for rounds 1 to 3 and two heroes, the 12:00 Anvil 225 with one hero, pauses 120, 100, 80, 60, 60 for rounds 1 to 5, `firstBoss` with kind `glyph` round 2 leaves boss 2 Streak round 1 at 21600 — Risk: high (game loop, determinism)
- [x] T004 Moves and landing per research.md R3 and R4 in src/core/bosses.ts: `moveAt(kind, round, attacks)` (round 1 only in this task: Anvil alternates Charge, Slam; Streak `'path'`; Glyph Runes, Beam), Boss.attacks incremented after each strike; landing groups the boss's landing warnings by Warning.attack and hits each hero and each regular enemy at most once per attack (through `defeatEnemy` with the boss's target as credit); one `attackWarn` per move start and one `attackImpact` per landing, both with `enemy` = the boss kind; spec 019's tests in tests/core/attacks.test.ts and tests/core/bosses.test.ts still pass — Risk: high (game loop, collision)
- [x] T005 Re-pin `PINNED` in tests/core/bench.test.ts and any pinned hash in tests/core/determinism.test.ts with a comment naming the new state fields (research.md R16); confirm every other existing test passes unchanged
- [x] T006 [P] Test mode and co-op setup per research.md R11 and contracts/debug-api.md: `?boss=<kind>[:<round>]` in src/debug/flags.ts (only with `?debug=1`, round `^[1-9]$`, other values ignored) into RunConfig.firstBoss through the scenes' run config; `firstBossKind` and `firstBossRound` in `RunSetup` with validation in src/net/protocol.ts and sent by src/scenes/RoomScene.ts; `'burns'` in `decodeState`'s array keys in src/net/stateCodec.ts; tests in tests/debug/flags.test.ts (`streak`, `glyph:2`, `anvil:9`, `glyph:0`, `glyph:10`, `boss:2` and no `debug` ignored), tests/net/protocol.test.ts (round trip; an unknown kind or round 10 refused) and the state codec test (burns kept) — Risk: high (co-op netcode)
- [x] T007 [P] Snapshot per contracts/debug-api.md in src/debug/api.ts: `bosses[i].round`, `attack` as a move, `attacks`, `warnings[i].side` and `points`, `run.burns`, `bossNext.round`; tests in tests/debug/api.test.ts (shapes, null fields of the other shapes)

**Checkpoint**: `pnpm test` passes; runs are as before except the hash.

---

## Phase 2: User Story 1 — Streak marks a path and dashes (P1; slice 1)

**Goal**: the 6:00 boss is Streak: it circles its target, locks a zigzag path, hits once at the land tick, dashes along it and leaves it burning; it is drawn rotated with its path and burn; the lab's bot leaves burning paths.

**Independent Test**: tests/core/bosses.test.ts, tests/core/attacks.test.ts; quickstart.md B1 (without sounds).

- [x] T008 [US1] Streak's walk and body per research.md R6 in src/core/bosses.ts and src/core/collision.ts: `BOSS_ORDER` becomes `['anvil', 'streak', 'anvil']` with Streak's movement (toward beyond 200, away inside 160, clockwise along `(−r.y, r.x) / d` inside the band, 2.4 per tick), its target the nearest living hero chosen each walking tick as Anvil's, standing during `warn`; `pushOutOfHeroes` skips a boss in `strike` with move `'charge'`, `'charge+slam'` or `'path'`; tests in tests/core/bosses.test.ts (SC-001): one walking step from 300, 180 and 100 units moves it toward, clockwise and away; it is not moved by a Slab or Pulse; a hero touching it loses 2 × share per tick — Risk: high (game loop, collision)
- [x] T009 [US1] Streak's path warning per research.md R5 in src/core/bosses.ts: the warning of shape `'path'` locked at its start per data-model.md Warning (Warning.x and Warning.y at P0, Warning.angle and Warning.length of lane 1, Warning.points from `pathPoints`, Warning.side +1 when Boss.attacks is even, −1 when odd, Warning.halfWidth 24, `land = start + STREAK_WARN_TICKS`) under spec 019's start conditions — Risk: high (game loop, determinism)
- [x] T010 [US1] Land, dash and burns per research.md R6 and R7 in src/core/bosses.ts and src/core/run.ts: the hit at `land`; `strike` of `STREAK_DASH_TICKS` per data-model.md Boss (Boss.phaseEnd = land + 30, Boss.dash set to the path's points, cleared at the strike's end) and the centre at distance `L × k / 30` along the polyline on tick `land + k`; a Burn pushed at `land` (Burn.end = land + 150); `stepBurns` at step 6b of data-model.md "Step order" (expired burns removed; each living hero overlapping loses `BURN_DAMAGE × contactFactor`, records `hurt` and `burnHit`, nothing when invulnerable, falls through `dropFallenTiles`; each regular enemy overlapping loses `BURN_ENEMY_DAMAGE` and, defeated, goes through `defeatEnemy` with the boss's target as credit, dropping its gem and counting the kill); `defeatBoss` removes the boss's burns — Risk: high (game loop, timing, collision)
- [x] T011 [US1] Tests in tests/core/attacks.test.ts and tests/core/bosses.test.ts (US1 scenarios 1 to 3, SC-002 Path parts): the path geometry and side alternation; `fairWarnTicks(24) = 45 ≤ 60`; the walk-out of research.md R10 for the Path at rounds 1 to 5 (12 bearings, distances 160, 260, 400, both sides, from each segment's midpoint, 24 directions); a hero overlapping a lane by one unit at `land` loses 120 (Brick 75) once even when it overlaps two lanes, one just outside none; on the burn 2 × share per tick until `end` and nothing after; a Cube on the burn is defeated within 3 ticks, drops a gem and counts as a kill; Streak at P3 at `land + 30`; the next land at least 150 ticks after; a Streak defeated while its path burns removes the path and the burn; the same seed, heroes and commands give the same hash twice over a run with a Streak fight (`?boss=streak` config) — Risk: high (timing, collision, determinism)
- [x] T012 [P] [US1] Standard bot per research.md R14 and contracts/lab-cli.md in lab/bot.ts: a path warning escapes by its nearest overlapped lane, then burning paths sideways out of the overlapped lane, before the other rules; tests in tests/lab/play.test.ts (with a hand-placed path warning and a burn over the hero the move points out of them); run `tests/lab/kills-*.test.ts`, `bosses-*.test.ts`, `targets.test.ts`, `levels-*.test.ts` and `fusions.test.ts` and keep them green; run the full `pnpm balance` and put the report in the slice 1 PR as informative (research.md R15)
- [x] T013 [P] [US1] (visible) Streak's sprite per research.md R12: `frameHeight` and `rotate` in `SpriteVisual` and the `boss.streak` entry (still `streak`, 96×64, anchor (48, 32), no shadow, no walk or idle) in src/assets/manifest.ts; src/render/characterView.ts and src/render/visuals.ts draw it at the body's centre rotated toward its movement (toward lane 1 during `warn`), keeping the last angle when still, never flipped; `drawn().characters[i].angle` in src/debug/api.ts; tests in tests/assets/manifest.test.ts (frame `streak` exists with that size in bosses.json) and tests/render/characterView.test.ts (angle from movement and from a warning, `flipX` always false)
- [x] T014 [US1] (visible) Path and burn drawn per research.md R12: `'path'` in src/render/warningShape.ts (segment contours appearing at `start + 6i`, fill along the polyline reaching P3 at `land`); src/scenes/BossLayer.ts draws path warnings and burns (three `DANGER_RED` rectangles flickering, one danger light per burn); tests in tests/render/warningShape.test.ts (no segment 2 contour before `start + 6`, fill length half the polyline at `start + 30`, contour points on the lanes' edges)
- [x] T015 [P] [US1] (visible) Names in src/ui/text.ts (`bossName` "STREAK" and "GLYPH", banners "BOSS · STREAK" and "BOSS · GLYPH"); tests in tests/ui/text.test.ts and tests/ui/bossHudLayout.test.ts (SC-004: the bar with "STREAK" and with "GLYPH" inside the screen and clear of the timer and pause rectangles at 1280×720, 390×844, 844×390 and 640×280)

**Checkpoint (slice 1 PR)**: quickstart A1 to A4, B1 without sounds.

---

## Phase 3: User Story 2 — Glyph's runes and beam (P1; slice 2)

**Goal**: the 9:00 boss is Glyph: it keeps its distance, never hurts by touch, throws four runes and fires a beam; it is drawn floating with its rune tiles, beam and eye glow.

**Independent Test**: tests/core/bosses.test.ts, tests/core/attacks.test.ts, tests/render/runeTiles.test.ts; quickstart.md B2 (without sounds).

- [x] T016 [US2] Glyph's float and body per research.md R8 in src/core/bosses.ts and src/core/collision.ts: away inside 200, toward beyond 260, still between, 1.2 per tick, standing in `warn` and `strike`; contact damage 0 through `ENEMY_STATS`; `pushOutOfHeroes` always skips Glyph — Risk: high (game loop, collision)
- [x] T017 [US2] Runes and Beam per research.md R9 in src/core/bosses.ts: four circle warnings (radius 56: one on the target, three at 150 along θ + 840, θ + 2520, θ + 4200) and one lane (half width 24, length `max(240, 2d)`), both `WARN_TICKS`, strike `STRIKE_TICKS`, alternating from Runes in round 1 via `moveAt` — Risk: high (game loop, determinism)
- [x] T018 [US2] Tests in tests/core/attacks.test.ts and tests/core/bosses.test.ts (US2 scenarios 1 to 3, SC-001 and SC-002 Glyph parts): areas of Runes and Beam; `fairWarnTicks` 61 and 45 ≤ 66; the walk-out of research.md R10 for each Runes circle and the Beam at rounds 1 to 5; a hero inside one circle (or two) loses 120 once, outside none; a hero overlapping Glyph loses nothing and records no `hurt`; Glyph moves away inside 200, toward beyond 260 and stands between — Risk: high (collision, timing)
- [x] T019 [US2] `BOSS_ORDER` becomes `['anvil', 'streak', 'glyph']` in src/core/bosses.ts; tests in tests/core/bosses.test.ts (US3 scenario 1, SC-001): kinds Anvil, Streak, Glyph, Anvil at ticks 10800, 21600, 32400, 43200 with rounds 1, 1, 1, 2; the same seed, heroes and commands give the same hash twice over a run with a Streak and a Glyph fight — Risk: high (determinism)
- [x] T020 [P] [US2] (visible) Glyph's sprites per research.md R12: `boss.glyph` (still `glyph`, 72×96, anchor (37.5, 91), shadow 40) and `boss.glyphRune` (still `glyph-rune`, 21×21) in src/assets/manifest.ts; the view-only bob in src/render/characterView.ts, never flipped; tests in tests/assets/manifest.test.ts (frames exist with those sizes)
- [x] T021 [US2] (visible) Rune tiles per research.md R12: pure src/render/runeTiles.ts (orbit at radius 44 while not thrown, flight to the Runes centres by the warning fraction, return during the strike); drawn by src/scenes/BossLayer.ts; `drawn().runes` in src/debug/api.ts; tests in tests/render/runeTiles.test.ts (4 positions while walking, at the circle centres at `land`, back at Glyph at the strike's end)
- [x] T022 [US2] (visible) Beam and eye glow per research.md R12 in src/scenes/BossLayer.ts: the beam (white core, `GLYPH_VIOLET` halo) along the lane during the Beam strike; a violet eye light from the light pool during the Beam warning; `GLYPH_VIOLET` and `STREAK_ORANGE` tokens in src/assets/manifest.ts checked outside the red band in tests/assets/manifest.test.ts
- [x] T023 [US2] Run the full `pnpm balance` and put the report in the slice 2 PR as informative (research.md R15); if a hero's 6:00 Streak or 9:00 Glyph is never defeated in any run, say so in the PR and tell the Coordinator early

**Checkpoint (slice 2 PR)**: quickstart A1 to A4, B2 without sounds.

---

## Phase 4: User Story 3 — the three return stronger (P2; slice 3)

**Goal**: from round 2 Anvil and Glyph attack in pairs whose union keeps a safe spot.

**Independent Test**: tests/core/attacks.test.ts; quickstart.md B3 (pairs).

- [x] T024 [US3] Pairs per research.md R3 in src/core/bosses.ts: `moveAt` cycles A, B, A+B from round 2 for Anvil and Glyph; a pair pushes both attacks' warnings with one `start` and one `land` (66 ticks); after `'charge+slam'` Anvil rushes along the lane (data-model.md Boss.rushTo set from the pair's lane); one `attackWarn` and one `attackImpact` per pair — Risk: high (game loop, timing)
- [x] T025 [US3] Tests in tests/core/attacks.test.ts (US3 scenarios 2 and 3, SC-002 pairs): the third attack of a round 2 Anvil and Glyph holds both areas with the same `start` and `land`; the walk-out of research.md R10 for Charge+Slam and Runes+Beam at rounds 2 to 5 from every area's centre; Brick in both areas of a pair loses 75 per attack (150), in one 75; round 1 never pairs; Streak never pairs — Risk: high (collision, timing)
- [x] T026 [P] [US3] (visible) Pairs drawn in src/scenes/BossLayer.ts and src/scenes/GameScene.ts: both warnings with one danger light per attack (within spec 017's 12 lights), Anvil's Charge and Slam pose cues together, Glyph's runes flying while the eye glows

**Checkpoint**: tests pass; pairs visible with `?boss=anvil:2` and `?boss=glyph:2`.

---

## Phase 5: User Stories 1 and 2 — sounds and effects by kind (slice 3)

**Goal**: each boss sounds and strikes its own way; Streak leaves afterimages.

**Independent Test**: tests/audio/select.test.ts, tests/render/effects/*.test.ts, tests/assets/manifest.test.ts; quickstart.md B1, B2 sound checks.

- [x] T027 [P] [US1] (visible) Sounds per research.md R13: `sound.streakWarn`, `sound.streakImpact`, `sound.glyphWarn`, `sound.glyphImpact` in src/assets/manifest.ts and their synthesis in src/audio/player.ts; src/audio/select.ts picks the warn and impact sound by `event.enemy` (Anvil keeps its two), `burnHit` silent; tests in tests/audio/select.test.ts (each kind starts its keys; a pair one warn and one impact; 18 keys counted in `snapshot().sound`)
- [x] T028 [P] [US1] (visible) Afterimages per research.md R12: on a path's land the effects engine starts one trail following Streak in `STREAK_ORANGE` and counts `streakDash` in src/render/effects/service.ts, src/render/effects/engine.ts and src/render/effects/moments.ts; src/scenes/BossLayer.ts draws up to 4 fading copies of Streak's sprite during the dash; tests in tests/render/effects/moments.test.ts (one trail and `streakDash` + 1 per dash, within the trail cap; none when the boss dies before `land`)
- [x] T029 [P] [US2] (visible) Impacts by kind per research.md R13 in src/render/effects/moments.ts: a burst at each area's centre (four for Runes, three segment midpoints for a path, both areas of a pair) with one flash and one shake per landing, none under Reduce effects; tests in tests/render/effects/moments.test.ts

**Checkpoint (slice 3 PR)**: quickstart A1 to A3, B1 and B2 sound checks, B3.

---

## Phase 6: User Story 4 — the lab measures all three; tuning (P3; slice 4)

**Goal**: the Bosses table shows the three round 1 fights per hero; Streak's and Glyph's base health give 20 to 60 s fights with spec 019's (a) and spec 008's band and spread holding.

**Independent Test**: tests/lab/report.test.ts; `pnpm balance`; quickstart.md A5, B4.

- [x] T030 [US4] Lab measures per research.md R15 in lab/play.ts: `RunRow.bossTimes` per kind for the bosses of cycles 1 to 3 (`undefined` when the hero did not live at arrival or the cap ended the fight before 60 s; `null` when undefeated after 60 s or the hero fell), `cut` counts, `burnDamage` from `burnHit`; spec 019's fields kept for the Anvil bench estimate
- [x] T031 [US4] Bosses table and `Boss targets` line ((a) and (c)) per contracts/lab-cli.md in lab/report.ts and lab/main.ts; tests in tests/lab/report.test.ts on fixed rows (a cut fight left out and counted, `>60` and `–` printed, (c) failing on one hero's Glyph)
- [x] T032 [US4] Run the full `pnpm balance` before tuning and save the per-hero table, Bosses table, band, spread and damage bench for the PR description
- [x] T033 [US4] Tune per research.md R15: sweep `BOSS_BASE_HEALTH.streak` and `.glyph` in src/core/balance.ts in the full lab (not the bench), reading Band, Spread and Boss targets on each run; pick values with all PASS, preferring lower health; put the sweep table in the PR; if no values make (a), (b) and (c) hold, stop and escalate to the Coordinator with the report (FR-008); update literals in tests/core/bosses.test.ts — Risk: high (balance numbers of the game loop)
- [x] T034 [US4] Run the full `pnpm balance` after tuning; confirm the `Boss targets`, band and spread lines read PASS and `tests/lab/*.test.ts` and tests/core/balance.test.ts pass (SC-006)
- [x] T035 Web QA frame measure per quickstart.md B4 (SC-005, the review's route to the 6:00 Streak's first warning); if it fails, look for unbounded work in src/scenes/BossLayer.ts and src/render/effects and re-run

**Checkpoint**: quickstart A5, B4; the PR pastes before and after tables.

---

## Phase 7: Docs (slice 4)

- [x] T036 [P] (visible) Update README.md: Streak and Glyph with their attacks, burning paths, the return rounds and pairs in "How to play", the Roadmap moving #83 from Next to Done (FR-008)
- [x] T037 [P] Update CLAUDE.md: the 024 contracts in the contract lists, `?boss=<kind>[:<round>]` with `streak` and `glyph`, the new snapshot fields (`round`, `attacks`, moves, path `points` and `side`, `burns`, `drawn().runes`, `angle`), 18 sound keys and `streakDash`

**Checkpoint (slice 4 PR)**: README and CLAUDE.md current.

---

## Dependencies & Execution Order

- Phase 1 blocks everything (T001 → T003 → T004; T002, T006, T007 after T001; T005 after T004).
- Phase 2 needs Phase 1: T008 → T009 → T010 → T011; T012 after T010; T013 to T015 after T001 (T014 after T002).
- Phase 3 (slice 2) needs slice 1: T016 → T017 → T018; T019 after T017; T020 to T022 after T016; T023 last.
- Phases 4 and 5 (slice 3) need slices 1 and 2 (pairs use Glyph's Runes and Beam): T024 → T025; T026 after T024; T027 to T029 independent of T024.
- Phases 6 and 7 (slice 4) need slices 1 to 3: T030 → T031 → T032 → T033 → T034 → T035; T036, T037 in parallel.

### High-risk tasks

T001 to T004, T006, T008 to T011, T016 to T019, T024, T025, T033 (game loop, timing, collision, determinism of `src/core`, co-op netcode in T006, balance numbers in T033). Slices 1 to 3 are high-risk PRs; slice 4 is medium.

### Parallel examples

- Slice 1: T002, T006, T007 in parallel after T001; T013, T015 in parallel with T008 to T011; T012 after T010.
- Slice 2: T020 in parallel with T017 to T019; T021, T022 after T020.
- Slice 3: T026, T027, T028, T029 in parallel once T024 lands.
- Slice 4: T036, T037 in parallel with T030 to T035.

## Implementation Strategy

MVP is slice 1: the return schedule's machinery and a playable Streak fight. Slice 2 adds Glyph and completes the round 1 order, slice 3 the pairs and each boss's own sound and impact, slice 4 the lab, the tuning with the band restored and the docs. Each slice is a PR with green CI; the boss tuning comes last so it measures the final fights.
