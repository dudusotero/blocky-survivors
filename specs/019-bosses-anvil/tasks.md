---
description: "Task list for bosses (part 1): the boss system and Anvil"
---

# Tasks: Bosses (part 1): the boss system and Anvil

**Input**: Design documents from `specs/019-bosses-anvil/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): the schedule, arrival, health, pause, half spawn rate, Pulse and determinism (SC-001), both attacks, fairness, hit rule and the red band (SC-002), the chest offer (SC-003), the boss HUD layout (SC-005), the CI check of FR-007 (a) (SC-006). Rendering, sound and frame rate are checked once by Web QA per [quickstart.md](./quickstart.md) B. No tests for cases under the plan's "Later".

**Player-visible tasks** are marked **(visible)**: their slice carries the `ui` label and Web QA.

**Risk**: tasks that touch the game loop or timing, collision, input, the determinism of `src/core` or save data are marked **Risk: high** (this repo's rule); unmarked tasks are view, text, lab or docs work.

**Organization**: four slices, one PR each, in dependency order; the plan docs ride with slice 1's PR. Slice 1 (Phases 1 and 2) builds the boss core, Anvil on screen and the bot's dodge (the boss reaches CI's lab runs at 3:00); slice 2 (Phase 3) the warning language and boss HUD; slice 3 (Phase 4) the chest and results; slice 4 (Phases 5 and 6) the balance, frame rate and docs. Every slice keeps CI green.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 Anvil arrives and must be dodged, US2 defeat Anvil and open its chest, US3 the lab measures the fight)

---

## Phase 1: Foundational — boss data, geometry and enemy pipeline (blocking; slice 1)

**Goal**: the run state can hold a boss, its warnings, the schedule and chests; areas can be hit-tested; the enemy pipeline treats a boss as research.md R1, R3, R7 say. No boss arrives yet.

- [x] T001 Add data-model.md Kinds (`RegularKind`, `BossKind`, `EnemyKind`, `BossAttack`, `BossPhase`, `BossSide`, `OfferSource`) and the new entities to src/core/types.ts: data-model.md Boss (Boss.id, Boss.kind, Boss.cycle, Boss.maxHealth, Boss.target, Boss.attack, Boss.phase, Boss.phaseEnd, Boss.rushTo), Warning (Warning.boss, Warning.attack, Warning.shape, Warning.x, Warning.y, Warning.radius, Warning.angle, Warning.length, Warning.halfWidth, Warning.start, Warning.land), BossSchedule (BossSchedule.kind, BossSchedule.cycle, BossSchedule.due, BossSchedule.alarm, BossSchedule.arrive, BossSchedule.side, BossSchedule.offset), Chest (Chest.id, Chest.x, Chest.y); RunConfig.firstBossDue, RunState.bosses/warnings/bossNext/chests/bossesDefeated, Player.chestsOwed and Player.offerSource, the six new GameEventKind values; initialise them in `createRun` (src/core/run.ts) with `bossNext.due = config.firstBossDue ?? BOSS_INTERVAL_TICKS`; add data-model.md "Constants" to src/core/balance.ts; type `ENEMY_KINDS` as `RegularKind[]`, `Wave.weights` as `Record<RegularKind, number>` (src/core/waves.ts), add the `anvil` row to `ENEMY_STATS` and `BOSS_KINDS`, `isBoss` to src/core/enemies.ts; fix every `Record<EnemyKind, …>` caller in src/scenes, src/render, src/debug and lab to the regular kinds; no behaviour change (research.md R1, R4) — Risk: high (determinism of src/core)
- [x] T002 [P] `turnAngle(dx, dy)` in src/core/trig.ts per research.md R10; tests in tests/core/trig.test.ts (axes and diagonals exact, every `turnCosSin(a)` × 100 maps back to `a`, (0, 0) gives 0) — Risk: high (determinism of src/core)
- [x] T003 [P] Create src/core/areas.ts per research.md R6: `overlapsCircle`, `overlapsLane` (strict, separating axes with `turnCosSin`), `overlapsWarning(warning, x, y, half)` and `laneEnd(warning)`; tests in tests/core/areas.test.ts: a square overlapping by one unit and one just touching, for a circle and for lanes at angles 0, 630 (45°) and 1000, against hand-computed corners — Risk: high (collision)
- [x] T004 Enemy pipeline per research.md R3, R7, R12: `spawnEnemies` counts regular enemies against `ENEMY_CAP` and schedules `interval × BOSS_SPAWN_INTERVAL_FACTOR` while `state.bosses` is not empty (src/core/spawn.ts); `moveEnemies` skips bosses (src/core/combat.ts); `separatePair` moves only the regular body against a boss and the boss is checked against every regular enemy each pass, `pushOutOfHeroes` skips a boss in a Charge's `strike`, `crowdFactor` ignores bosses (src/core/collision.ts); Pulse's push skips bosses (src/core/weapons.ts); tests in tests/core/collision.test.ts and tests/core/pulse.test.ts with a hand-placed boss: Pulse and a Slab never move it, it pushes a Cube out, it does not lower the crowd factor — Risk: high (game loop, collision)
- [x] T005 Re-pin `PINNED` in tests/core/bench.test.ts and any pinned hash in tests/core/determinism.test.ts with a comment naming the new state fields; confirm every other existing test passes unchanged

**Checkpoint**: `pnpm test` passes; runs are as before except the hash.

---

## Phase 2: User Story 1 — Anvil arrives and must be dodged: core, sprite and warnings (P1; slice 1)

**Goal**: at 2:55 the alarm starts, at 3:00 Anvil arrives, walks, telegraphs Charge and Slam with locked areas that hit at the land tick, and can be defeated; it is drawn with its sprite and its warnings; the lab's bot dodges.

**Independent Test**: tests/core/bosses.test.ts, tests/core/attacks.test.ts; quickstart.md B1 (warnings and hits), B3 first part.

- [x] T006 [US1] Create src/core/bosses.ts with the schedule of research.md R2 (`updateBossSchedule`: alarm start with its two draws and `bossAlarm`, arrival on the spawn square around the lowest-id living hero, Enemy plus data-model.md Boss record, health per research.md R4, next BossSchedule.due) and call it in `stepRun` (src/core/run.ts) at data-model.md "Step order" step 3 — Risk: high (game loop, determinism)
- [x] T007 [US1] `stepBosses` in src/core/bosses.ts per research.md R5 and data-model.md Boss.phase transitions: walk toward the nearest living hero, start a warning (data-model.md Warning, lane angle from `turnAngle`, length and half width, circle radius; `attackWarn`), land it with research.md R6's hit rule through src/core/areas.ts (heroes: `ATTACK_DAMAGE × contactFactor`, none when invulnerable, `hurt` and `attackHit`, a fallen hero's tiles cleared through a helper shared with `applyContactDamage` in src/core/combat.ts; regular enemies: `ATTACK_ENEMY_DAMAGE` through `defeatEnemy`; `attackImpact`), strike (Charge rush to Boss.rushTo in `STRIKE_TICKS`, Slam stands), then pause and flip the attack; call it at step 6 of data-model.md "Step order" — Risk: high (game loop, timing, collision)
- [x] T008 [US1] Boss defeat per research.md R5 and R8 in src/core/combat.ts (`defeatEnemy` hands a boss to `defeatBoss` in src/core/bosses.ts): kill counted, `defeat` (kind `anvil`) and `bossDefeat` recorded, the record and its warnings removed in the same step, `bossesDefeated + 1`, no gem (the chest comes in T021) — Risk: high (game loop)
- [x] T009 [US1] Tests in tests/core/bosses.test.ts (SC-001, US1 scenario 1): alarm at tick 10500 and arrival at 10800 at `anchor + offset` on the drawn side; the second boss due at 21600 waits while the first lives and its alarm starts on the step after that boss dies; health at arrival equals `ANVIL_BASE_HEALTH × (1 + ANVIL_HEALTH_GROWTH × (n − 1)) × living` for n 1 and 2 and two heroes; pause 120, 100, 80, 60, 60 at cycles 1 to 5; spawns at half rate while it lives (two spawn ticks apart = 2 × interval); a boss beyond 1400 units is recycled keeping its health; the same seed, heroes and commands give the same state hash twice over a run with a boss fight — Risk: high (determinism)
- [x] T010 [US1] Tests in tests/core/attacks.test.ts (SC-002, US1 scenarios 2 and 3): for Charge and Slam at cycles 1 to 5 the area and warning time of FR-003, `fairWarnTicks(w) ≤ land − start`; Brick placed at the area's centre (the lane's midpoint) at the start, standing 18 ticks then walking straight out at full input (sideways for a lane, away from the centre for a circle, also diagonally), is outside at `land`; a hero overlapping by one unit at `land` loses 120 (Brick 75) and one just outside none; a Cube inside is defeated and drops a gem; a boss defeated during a warning removes it and nothing lands; the warning never moves while the target walks away — Risk: high (collision, timing)
- [x] T011 [P] [US1] Test mode per contracts/debug-api.md: `?boss=anvil` in src/debug/flags.ts sets `firstBossDue = 600` through the scene's run config; `snapshot().run` gains `bosses`, `warnings`, `bossNext`, `chests`, `bossesDefeated` and each player's `offerSource` in src/debug/api.ts; tests in tests/debug/flags.test.ts and tests/debug/api.test.ts (an unknown value is ignored; field shapes with null fields of the other shape)
- [x] T012 [P] [US1] Standard bot per research.md R14 in lab/bot.ts: leave a warning area first (circle outward, lane sideways) using `overlapsWarning`; test in tests/lab/play.test.ts: with a hand-placed Slam warning over the hero, the bot's move points out of it; run `tests/lab/kills-*.test.ts`, `targets.test.ts`, `levels-*.test.ts` and `fusions.test.ts` and keep them green, re-picking `BAND_SEEDS` in tests/lab/kills.ts by spec 008 research R11's rule only if a seed fails, escalating to the Coordinator if that cannot work
- [x] T013 [US1] (visible) Anvil's sprite per research.md R17: `bosses` texture loaded with `characters` in src/scenes/TitleScene.ts, `boss.anvil` sprite entry (frame 88, anchor (43, 80), shadow 52, walk 6, idle 4) and the texture union in src/assets/manifest.ts, `addCharacter` for it in src/render/visuals.ts; a one-image boss pool in src/scenes/GameScene.ts drawn through src/render/characterView.ts (walk, idle, west mirror, hit flash); `drawn().characters` lists it in src/debug/api.ts; test in tests/assets/manifest.test.ts (every `boss.anvil` frame exists in bosses.json)
- [x] T014 [US1] (visible) Warnings per research.md R17: `DANGER_RED` in src/assets/manifest.ts; pure src/render/warningShape.ts (dashed contour segments and fill for circle and lane at a tick); src/scenes/BossLayer.ts draws them under the characters with the pulsing alpha and one danger-red light; wire it in src/scenes/GameScene.ts; test in tests/render/warningShape.test.ts (fill reaches the edge exactly at `land`, half at `start + 33`; lane segments lie on the lane's edges)

**Checkpoint (slice 1 PR)**: quickstart A1 to A3, B1 (warnings and hits), B3 first part.

---

## Phase 3: User Story 1 — warning language and boss HUD (P1; slice 2)

**Goal**: the banner, alarm sound and edge pulse; the arrow; the magenta health bar; the warning and impact sounds, flash and shake; Anvil's pose; red reserved for danger.

**Independent Test**: tests/assets/manifest.test.ts (band), tests/ui/bossHudLayout.test.ts, tests/audio/select.test.ts, tests/render/effects/*.test.ts; quickstart.md B1, B3.

- [x] T015 [P] [US1] (visible) Red band per research.md R11: recolour `effect.pulse`, `pulseWave`, `pulseGrid`, `weapon.crosscutBar` and `crosscutSweep`, add `BOSS_MAGENTA` in src/assets/manifest.ts; test in tests/assets/manifest.test.ts (SC-002 last part): no weapon, projectile, gem, pickup, effect, hero or hero light colour in the band but `DANGER_RED` and the hurt tint; update any test pinning the old colours
- [x] T016 [P] [US1] (visible) Sounds per research.md R17: `sound.bossAlarm`, `sound.attackWarn`, `sound.attackImpact` in src/assets/manifest.ts and their synthesis in src/audio/player.ts; `EVENT_SOUNDS` for the six new events in src/audio/select.ts; tests in tests/audio/select.test.ts (each event starts its key; 14 keys counted in `snapshot().sound`)
- [x] T017 [P] [US1] (visible) Effects per research.md R17: `attackWarn` and `attackImpact` started keys in src/render/effects/service.ts and their starts in src/render/effects/engine.ts and src/render/effects/moments.ts (flash and shake only without Reduce effects, within the caps of src/render/effects/budget.ts), drawn by src/scenes/EffectsLayer.ts; tests in tests/render/effects/moments.test.ts (impact starts a flash and a shake, none under Reduce effects; `started` counts both)
- [x] T018 [P] [US1] Text in src/ui/text.ts: `bossName('anvil')` "ANVIL", `bossBanner(name)` "BOSS · ANVIL", `bossChest` "Boss chest!", `bossesDefeated`; tests in tests/ui/text.test.ts
- [x] T019 [US1] Pure src/ui/bossHudLayout.ts per research.md R13 (bar and name rectangles, banner, edge band, arrow point clamped to the view edge and away from the HUD); tests in tests/ui/bossHudLayout.test.ts at 1280×720, 390×844, 844×390 and 640×280 (SC-005): the bar inside the screen and clear of the health bar, XP bar, level label, slots, timer and pause rectangles of `hudLayout`, name at least 12 px; the arrow inside the screen and clear of the pause button
- [x] T020 [US1] (visible) Draw the banner, edge pulse, arrow and magenta bar in src/scenes/BossLayer.ts from `bossHudLayout` and the camera, and Anvil's pose cues (shake and eye lights before a Charge, rise before a Slam, drop at the impact) as view-only offsets in src/scenes/GameScene.ts; `snapshot().bossHud` per contracts/debug-api.md in src/debug/api.ts (`pauseButton` null where it is hidden); test in tests/debug/api.test.ts (shape, null outside scene `game`)

**Checkpoint (slice 2 PR)**: quickstart A1, B1 (banner, arrow, bar), B3 layout.

---

## Phase 4: User Story 2 — defeat Anvil and open its chest (P1; slice 3)

**Goal**: a defeated Anvil drops a chest; walking over it gives every living hero a "Boss chest!" offer with the ready fusion first; the results show the bosses defeated.

**Independent Test**: tests/core/chest.test.ts; quickstart.md B2.

- [x] T021 [US2] Chest drop and pickup per research.md R8 in src/core/bosses.ts and src/core/combat.ts: `defeatBoss` pushes data-model.md Chest (Chest.id from `nextId`, Chest.x, Chest.y at the boss's position); `updateChests` after `updateGems` (data-model.md "Step order" step 13) removes a chest overlapped by a living hero's square and raises Player.chestsOwed for every living hero, recording `chest` — Risk: high (game loop, collision)
- [x] T022 [US2] Chest offers per research.md R9 in src/core/offers.ts: `settleOffers` draws a chest offer first while Player.chestsOwed > 0 with `{ fusionFirst: true }` and sets Player.offerSource `'chest'`, else a level-up offer with `'level'`, null when no offer; auto-pick of a Breather-alone offer applies to both — Risk: high (game loop, determinism)
- [x] T023 [US2] Tests in tests/core/chest.test.ts (SC-003, US2 scenario 1): picking up a chest gives every living hero an offer with `offerSource` `'chest'`; with Bolt 8 and Tight Spring, Rivetstorm's fusion card first; drawn before owed level-up offers; taken only through a command's `choice`; auto-picked when Breather alone with auto-pick on; level-up offers in a run that ends before the alarm are unchanged — Risk: high (determinism)
- [x] T024 [P] [US2] (visible) Chest look and offer heading: `pickup.chest` in src/assets/manifest.ts drawn in src/scenes/GameScene.ts (a chest pool of four, `drawn().pickups` counting the drawn chests), the heading `TEXT.bossChest` for a chest offer in src/scenes/OfferPanel.ts and `offerScreen.heading` in src/debug/api.ts; test in tests/debug/api.test.ts
- [x] T025 [P] [US2] (visible) Results row: `RESULT_ROWS = 6` with "Bosses defeated" in src/ui/resultsLayout.ts and its drawing in src/scenes/GameScene.ts; tests in tests/ui/resultsLayout.test.ts (fits at 1280×720, 390×844, 844×390 and 640×280 by spec 004 and spec 010)
- [x] T026 [P] [US2] Bot walks to the nearest chest before gems when no enemy is near (research.md R14) in lab/bot.ts; test in tests/lab/play.test.ts

**Checkpoint (slice 3 PR)**: quickstart A1, A3, B2.

---

## Phase 5: User Story 3 — the lab measures the fight; tuning (P2; slice 4)

**Goal**: the report shows the Bosses table; Anvil's base health and growth give a 30 to 60 s median fight per hero with spec 008's band and spec 009 FR-008's targets holding.

**Independent Test**: tests/lab/report.test.ts, tests/lab/bosses-*.test.ts; `pnpm balance`; quickstart.md A4, B4.

- [x] T027 [US3] Lab measures per research.md R15 in lab/play.ts (`RunRow` gains `bossesMet`, `bossesDefeated`, `bossTime`, `attackDamage`, `buildAtBoss`; `damageDealt` over regular enemies only) and lab/bench.ts (bench of a held build against one Anvil-sized dummy)
- [x] T028 [US3] Bosses table and `Boss targets` line per contracts/lab-cli.md in lab/report.ts and lab/main.ts; test in tests/lab/report.test.ts on fixed rows (an undefeated boss counts as above 60 s; `>60` printed)
- [x] T029 [US3] Run the full `pnpm balance` before any tuning and save the per-hero table, Bosses table, band, spread and damage bench for the PR description
- [x] T030 [US3] Tune per research.md R15: from the bench estimate and the full lab per hero, set `ANVIL_BASE_HEALTH` (and `ANVIL_HEALTH_GROWTH` only if a later boss breaks spec 008's band) in src/core/balance.ts until FR-007 (a) and (b) hold; update numbers in tests/core/bosses.test.ts if they read literals; if both cannot hold with these two numbers, stop and escalate to the Coordinator with the report (FR-007) — Risk: high (balance numbers of the game loop)
- [x] T031 [US3] Create tests/lab/bosses-dash.test.ts, tests/lab/bosses-brick.test.ts and tests/lab/bosses-orbit.test.ts checking FR-007 (a) on `BAND_SEEDS` to minute 5 with a cached runs helper shared with the kill band in tests/lab/kills.ts (SC-006)
- [x] T032 [US3] Run the full `pnpm balance` after tuning; confirm the `Boss targets`, band and spread lines read PASS and `tests/lab/kills-*.test.ts`, `targets.test.ts`, `levels-*.test.ts`, `fusions.test.ts` and tests/core/balance.test.ts pass
- [x] T033 Web QA frame measure per quickstart.md B4 (spec 012 SC-005 with `&boss=anvil`); if it fails, look for unbounded work in src/scenes/BossLayer.ts and re-run

**Checkpoint**: quickstart A1, A4, B4; the PR pastes before and after tables.

---

## Phase 6: Docs (last group; slice 4)

- [x] T034 [P] (visible) Update README.md: bosses in "How to play" (the alarm, dodging the red areas, the chest), Anvil with its Charge and Slam, the Roadmap moving #82 from Next to Done (FR-005)
- [x] T035 [P] Update CLAUDE.md: add `specs/019-bosses-anvil/contracts/debug-api.md` and `specs/019-bosses-anvil/contracts/lab-cli.md` to the contract lists, `?boss=anvil`, the new snapshot fields (`bosses`, `warnings`, `bossNext`, `chests`, `bossesDefeated`, `offerSource`, `bossHud`), 14 sound keys and the `attackWarn` and `attackImpact` effects

**Checkpoint (slice 4 PR)**: quickstart A1, A4, B4; README and CLAUDE.md current.

---

## Dependencies & Execution Order

- Phase 1 blocks everything. Phase 2 needs Phase 1 (T006 → T007 → T008; T009, T010 after T008; T011 to T014 after T006).
- Phase 3 (slice 2) needs slice 1; Phase 4 (slice 3) needs slice 1 and can be built in parallel with slice 2 (different files except src/scenes/GameScene.ts and src/debug/api.ts, so merge one then rebase the other); T024 uses `TEXT.bossChest` from T018 (add it in T024 if slice 3 lands first).
- Phases 5 and 6 (slice 4) need slices 1 to 3.

### Parallel examples

- Slice 1: T002, T003 in parallel; then T011, T012 in parallel with T013, T014 once T008 lands.
- Slice 2: T015, T016, T017, T018 in parallel; T019 then T020.
- Slice 3: T024, T025, T026 in parallel after T022.
- Slice 4: T034, T035 in parallel with T027 to T032.

## Implementation Strategy

MVP is slice 1: a playable Anvil fight with dodgeable telegraphed attacks. Slice 2 completes the warning language and the HUD, slice 3 the reward, slice 4 the tuning and the docs. Each slice is a PR with green CI; the boss balance tables and the CI boss check come in slice 4, while the earlier slices keep the existing lab tests green.
