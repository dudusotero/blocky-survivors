---
description: "Task list for three more weapons for the build (part 2)"
---

# Tasks: Three more weapons for the build (part 2)

**Input**: Design documents from `specs/012-new-weapons-2/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): each weapon's rule and passives (SC-002), offers and levels (SC-001), the pulse gap and determinism (SC-006), the CI pins of FR-006 (SC-003). Rendering, frame rate and the cross-browser hash are checked once by Web QA per [quickstart.md](./quickstart.md) B. No tests for cases under Later.

**Player-visible tasks** are marked **(visible)**: they change cards, the HUD or what the weapons draw; their slice carries the `ui` label and Web QA.

**Organization**: four slices, one PR each, in dependency order; the plan docs ship on branch `012-s1` and ride with slice 1's PR. Each weapon slice delivers its weapon end to end (rule, stats, card text, look, snapshot, its own table tuning), so no interim slice shows a card for a weapon that does nothing and the CI pins of FR-006 (a) to (c) hold in every slice. Every slice keeps CI green, including spec 008's kill band (`tests/lab/kills-*.test.ts`) and spec 001 SC-003's idle test (`tests/core/balance.test.ts`); spec 008's full-lab band (FR-006 (d)) is restored in slice 4 (research.md R13): slices 1 to 3 paste the band but need not pass it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 take and level, US2 Swath, US3 Emberstep, US4 Tagalong, US5 balance, US6 readable and smooth)

---

## Phase 1: Foundational — shared changes for the new weapons (blocking; slice 1)

**Goal**: weapon slots carry the new weapons' state, the passive texts fit nine weapons, and target (b) checks every single-role weapon.

- [x] T001 Add data-model.md WeaponSlot.swipe, WeaponSlot.embers and WeaponSlot.volley with the data-model.md SwathSwipe, EmberTile and TagalongVolley types to src/core/types.ts; initialise them (`null`, `[]`, `null`) in `startWeapon` and the slot literal of `giveItem` in src/core/offers.ts; empty `embers` where `applyContactDamage` empties Skimmer's tiles when the holder falls (src/core/combat.ts); re-pin `PINNED` in tests/core/bench.test.ts with a comment naming `swipe`, `embers` and `volley` (research.md R1, R11)
- [x] T002 [P] (visible) Make Wide Grid's description in src/ui/text.ts "Bigger areas and ranges for every weapon." (research.md R8) and update tests/ui/text.test.ts
- [x] T003 [P] In lab/report.ts `targetsLine` and tests/lab/targets.test.ts, check target (b)'s single band (90% to 110% of `BOLT_REFERENCE_DPS`) for every weapon whose `WEAPON_ROLE` is `'single'` instead of Bolt only (research.md R10; still only Bolt until slice 3)

**Checkpoint**: `pnpm test` passes with six weapons; behaviour unchanged apart from the hash pins.

---

## Phase 2: User Stories 1 and 2 — Swath (P1; slice 1)

**Goal**: any hero can take Swath from a NEW card and level it to 8; a bar flashes ahead along the facing and hits the crowd in front.

**Independent Test**: tests/core/swath.test.ts; quickstart.md B1, B2 for Swath.

- [x] T004 [US2] Add Swath to src/core/items.ts (`'swath'` appended to `WEAPON_KINDS`, data-model.md SwathRow per the spec's table, stat keys `swathDamage`, `swathTicks`, `swathWidth` in `StatKey` and `WEAPON_STAT_ORDER`, `levelAdditions`), `SWATH_REACH` and `MAX_SWATH_SWIPES` to src/core/balance.ts, and `swathSwipes`, `swathDamage`, `swathTicks`, `swathReach`, `swathWidth` to src/core/stats.ts (data-model.md Derived stats)
- [x] T005 [US2] Create src/core/swath.ts: `fireSwath(state, player, slot)` per research.md R3 (timer like Pulse; unit facing by `Math.sqrt`, bar `i` turned by `turnCosSin(i × TURN / n)`; dot and cross test on the rectangle grown by the enemy's half size; each enemy hit once per swipe in id order; one `fire` per swipe with a hit, `hit` or `defeat` per enemy; sets data-model.md SwathSwipe.tick, SwathSwipe.directions and SwathSwipe.hits in data-model.md WeaponSlot.swipe) and `swathSummary` per contracts/debug-api.md; add Swath cases to `fireWeapons` (src/core/combat.ts), `weaponSummary` (src/core/weapons.ts) and `startTimer` (src/core/offers.ts, starts at `swathTicks`)
- [x] T006 [P] [US2] Tests in tests/core/swath.test.ts: US2 scenario 1 (level 1, facing right, Cubes 40 ahead, 40 behind and 150 ahead → only the Cube ahead is hit, and with damage 2.0 it is defeated; the damage amount checked on a Slab, 6 → 4; Code Reviewer note 6), the facing kept while standing, the rectangle's reach and width edges grown by the enemy's half size, one hit per enemy per swipe with two bars overlapping, Spare Parts bars (2 opposite, 3 at thirds, capped at 3), swipes with no enemy record no `fire`, and each passive of FR-004 (Hard Edge damage, Tight Spring and Orbit ticks floored once, Wide Grid reach and width)
- [x] T007 [P] [US1] Tests in tests/core/offers.test.ts and tests/core/stats.test.ts for Swath (SC-001, US1 scenarios 1 and 2): NEW card eligible for each hero while a weapon slot is free; taking it puts it at level 1 in the next free slot with its timer at its interval, and it acts from the next tick; each level 1 to 8 has its table's numbers and card addition text
- [x] T008 [P] [US2] (visible) Add `icon.swath` and `weapon.swathBar` to src/assets/manifest.ts (flat shapes, ≥ 3 px, own color; data-model.md Visual keys); a pure `swathBars(summary, holder, tick)` helper in src/render/visuals.ts (bars for `SWATH_BAR_TICKS = 10` ticks after `lastSwipe.tick`, with centre, length, width and angle) tested in tests/render/swath.test.ts; draw the bars per player in src/scenes/GameScene.ts with a pool of 3 per player created after Skimmer's tiles, added to `worldObjects` (research.md R9)
- [x] T009 [P] [US1] (visible) Add Swath's name, description ("A wide swipe ahead of you") and the `swathDamage`, `swathTicks`, `swathWidth` stat texts to src/ui/text.ts; Spare Parts' description becomes "More bolts, satellites, hops, blocks, tiles and swipes." (research.md R8); check both passive cards fit in tests/ui/offerLayout.test.ts at 390×844
- [x] T010 [US1] Tests in tests/debug/api.test.ts and tests/debug/flags.test.ts: `?build=swath:3` gives Swath at level 3 and the snapshot's `weapons` holds the Swath summary of contracts/debug-api.md (`lastSwipe.hits` as ids); in tests/core/determinism.test.ts a seeded run with Swath and movement plays the same hash twice
- [x] T011 [US5] Create tests/lab/levels-swath.test.ts with `expectLevelsRise('swath')` and add `swath` to the `WEAPON_KINDS` and `CROWD_WEAPONS` pins in tests/lab/targets.test.ts; run the bench (`pnpm balance`) and tune only Swath's table in src/core/items.ts per research.md R12 (width steps of about +40 at levels 3, 5, 7; level 8 damage near 5; Code Reviewer notes 1 and 2) until targets (a), (b), (c) hold, keeping each level's stat kind (FR-001); update the numbers in the Swath tests and card texts
- [x] T012 [US5] Run `tests/lab/kills-*.test.ts` and `tests/core/balance.test.ts` with Swath in the offers; if a band seed fails, re-pick `BAND_SEEDS` in tests/lab/kills.ts by spec 008 research R11's rule (first six seeds on which all three heroes reach minute 5); if the idle test fails, lower the new weapon's level 1 to 3 numbers within target (c) until it passes, and escalate to the Coordinator only if that cannot work (Code Reviewer note 5, research.md R13); save Swath's bench rows and the full-lab band for the PR description

**Checkpoint (slice 1 PR)**: quickstart A and B1, B2, B6 for Swath.

---

## Phase 3: User Stories 1 and 3 — Emberstep (P1; slice 2)

**Goal**: any hero can take and level Emberstep; walking leaves burning tiles that hurt enemies following the hero.

**Independent Test**: tests/core/emberstep.test.ts; quickstart.md B1, B2 for Emberstep.

- [x] T013 [P] Add `'sound.pulse': 0.1` to `KEY_MIN_GAPS` in src/audio/select.ts (research.md R7); test in tests/audio/select.test.ts that pulse, fire and hit events every tick for 5 s start at most 10 of each in any 60 consecutive ticks (SC-006 unit part)
- [x] T014 [US3] Add Emberstep to src/core/items.ts (`'emberstep'` in `WEAPON_KINDS`, data-model.md EmberstepRow, the spec's table, stat keys `emberstepDamage`, `emberstepHalf`, `emberstepLife`), `EMBERSTEP_BURN_TICKS` and `MAX_EMBER_TILES` to src/core/balance.ts, and `emberstepDamage`, `emberstepTicks`, `emberstepHalf`, `emberstepLife` to src/core/stats.ts (data-model.md Derived stats)
- [x] T015 [US3] Create src/core/emberstep.ts: `fireEmberstep(state, player, slot)` per research.md R4 (each tick expire, lay, burn; data-model.md EmberTile.x, EmberTile.y, EmberTile.half and EmberTile.left in data-model.md WeaponSlot.embers; lay only when no live tile covers the holder's centre; above 100 tiles remove the oldest; at 0 every enemy overlapping at least one tile takes the damage once in id order; one `pulse` per burn that reaches an enemy, no `hit`, `defeat` per defeat) and `emberstepSummary`; add Emberstep cases to `fireWeapons`, `weaponSummary` and `startTimer` (starts at `emberstepTicks`)
- [x] T016 [P] [US3] Tests in tests/core/emberstep.test.ts: US3 scenario 1 (level 1, walk right 60 ticks then stand: a trail along the path, each tile gone 120 ticks after it was laid, one tile stays under the standing hero, each burn hits every enemy on a tile once), the in-tick order expire, lay, burn (a standing hero burns on every burn tick across a tile's expiry; Code Reviewer note 4), walking back over a live trail lays nothing, the 100-tile limit removes the oldest, an enemy on several tiles burns once, burns with no enemy record no `pulse`, and each passive of FR-004 (Hard Edge damage, Tight Spring and Orbit burn ticks, Wide Grid half side, Spare Parts lifetime +50% per level)
- [x] T017 [P] [US1] Tests in tests/core/offers.test.ts and tests/core/stats.test.ts for Emberstep (SC-001): NEW card for each hero, next free slot at level 1, first tile laid at once and first burn one interval later, levels 1 to 8 with their numbers and card text
- [x] T018 [P] [US3] (visible) Add `icon.emberstep` and `weapon.emberTile` to src/assets/manifest.ts; a pure `emberGlow(cooldown, ticks)` helper in src/render/visuals.ts (brighter for `EMBER_GLOW_TICKS = 4` ticks after a burn) tested in tests/render/emberstep.test.ts; draw tiles per player in src/scenes/GameScene.ts with a pool of 100 per player created right after Pulse's rings so they lie under enemies (research.md R9)
- [x] T019 [P] [US1] (visible) Add Emberstep's name, description ("Your steps leave burning tiles") and stat texts to src/ui/text.ts; Spare Parts' description becomes "More bolts, satellites, hops, blocks, tiles and swipes; longer embers." and still fits a card at 390×844 (tests/ui/offerLayout.test.ts)
- [x] T020 [US1] Snapshot tests of the Emberstep summary and `sound.minGap['sound.pulse'] === 0.1` in tests/debug/api.test.ts, `?build=emberstep:3` in tests/debug/flags.test.ts, and a determinism case with Emberstep and movement in tests/core/determinism.test.ts
- [x] T021 [US5] Create tests/lab/levels-emberstep.test.ts and add `emberstep` to the pins in tests/lab/targets.test.ts; run the bench and tune only Emberstep's table per research.md R12 (a +8 half-side step at level 5, Code Reviewer note 3) until (a), (b), (c) hold; update the numbers in the Emberstep tests and card texts
- [x] T022 [US5] Re-check the kill band seeds and the idle test as T012 does, re-picking `BAND_SEEDS` in tests/lab/kills.ts if needed (research.md R13); save Emberstep's bench rows and the full-lab band for the PR description

**Checkpoint (slice 2 PR)**: quickstart A and B1, B2, B6 for Emberstep.

---

## Phase 4: User Stories 1 and 4 — Tagalong (P1; slice 3)

**Goal**: any hero can take and level Tagalong; drones beside the hero zap the toughest enemy in range.

**Independent Test**: tests/core/tagalong.test.ts; quickstart.md B1, B2 for Tagalong.

- [x] T023 [US4] Add Tagalong to src/core/items.ts (`'tagalong'` in `WEAPON_KINDS`, data-model.md TagalongRow, the spec's table, stat keys `tagalongDrones`, `tagalongDamage`, `tagalongTicks`, `tagalongRange`), `TAGALONG_DRONE_RADIUS` and `MAX_TAGALONG_DRONES` to src/core/balance.ts, and `tagalongDrones`, `tagalongDamage`, `tagalongTicks`, `tagalongRange`, `tagalongSpots` to src/core/stats.ts
- [x] T024 [US4] Create src/core/tagalong.ts: `fireTagalong(state, player, slot)` per research.md R5 (timer like Bolt; candidates per drone within range and the target square; fires only when a drone has a candidate, a drone without one does not shoot; drones in order take the most health left, ties to the nearest to the drone then the lowest id, not already chosen in this volley, else the toughest again; shots resolved one by one; data-model.md TagalongVolley.tick and TagalongVolley.shots in data-model.md WeaponSlot.volley; one `fire` per volley, `hit` or `defeat` per shot) and `tagalongSummary`; add Tagalong cases to `fireWeapons`, `weaponSummary` and `startTimer` (starts at `tagalongTicks`)
- [x] T025 [P] [US4] Tests in tests/core/tagalong.test.ts: US4 scenario 1 (level 4, Slab, two Cubes and a Chip in range → first drone the Slab, second the Cube nearer to it, each for level 4's damage), drone spots (straight up first, evenly spread for 2 to 4), ties by distance then id, a hurt Slab loses to a fresh one, the fallback when candidates run out, a drone with no enemy in its range does not shoot (Code Reviewer note 4), range and target-square limits, waits at 0 without a candidate, one `fire` per volley and `hit` or `defeat` per shot, and each passive of FR-004 (Hard Edge, Tight Spring and Orbit ticks, Wide Grid range, Spare Parts drones capped at 4)
- [x] T026 [P] [US1] Tests in tests/core/offers.test.ts and tests/core/stats.test.ts for Tagalong (SC-001): NEW card for each hero, levels 1 to 8 with numbers and card text; with six weapons owned no NEW weapon card is drawn while weapons are left
- [x] T027 [P] [US4] (visible) Add `icon.tagalong`, `weapon.tagalongDrone` (12 px) and `weapon.tagalongTracer` to src/assets/manifest.ts; a pure `tagalongTracers(summary, tick)` helper in src/render/visuals.ts (lines from each shot's drone's current spot to the target's recorded centre for `TAGALONG_TRACER_TICKS = 8` ticks) tested in tests/render/tagalong.test.ts; draw drones and tracers per player in src/scenes/GameScene.ts with pools of 4 each, created after Swath's bars
- [x] T028 [P] [US1] (visible) Add Tagalong's name, description ("A drone zaps the toughest enemy") and stat texts to src/ui/text.ts; Spare Parts' description becomes "More bolts, satellites, hops, blocks, tiles, swipes and drones; longer embers." if it fits a card at 390×844, else "More of every weapon; longer embers." (research.md R8, tests/ui/offerLayout.test.ts)
- [x] T029 [US1] Snapshot tests of the Tagalong summary (drones, `lastVolley` with each shot's target health and centre) in tests/debug/api.test.ts, `?build=tagalong:3` in tests/debug/flags.test.ts, and a determinism case with Tagalong in tests/core/determinism.test.ts
- [x] T030 [US5] Set `WEAPON_ROLE.tagalong = 'single'` in lab/report.ts (contracts/lab-cli.md); create tests/lab/levels-tagalong.test.ts and add `tagalong` to the `WEAPON_KINDS` pin in tests/lab/targets.test.ts; add the three new names to the `--pick` test in tests/lab/play.test.ts or tests/lab/report.test.ts; run the bench and tune only Tagalong's table if (a), (b) or (c) needs it (research.md R12)
- [x] T031 [US5] Re-check the kill band seeds and the idle test as T012 does, re-picking `BAND_SEEDS` if needed (research.md R13); save Tagalong's bench rows and the full-lab band for the PR description

**Checkpoint (slice 3 PR)**: quickstart A and B1, B2, B6 for Tagalong.

---

## Phase 5: User Story 5 — Balanced with the lab (P1; slice 4)

**Goal**: FR-006 (a) to (d) hold for nine weapons and are pinned in CI.

**Independent Test**: `pnpm balance` and the CI pins.

- [ ] T032 [US5] Run the full `pnpm balance` on the slice's base and save it as the "before" report
- [ ] T033 [US5] Restore spec 008's band and spec 009's spread per research.md R13: first the three new tables within (a) to (c), then enemy and wave numbers in src/core/balance.ts and src/core/waves.ts (enemy health, speed, contact damage, wave weights; never a rhythm or constant fixed by an earlier spec, never Cube speed, never an earlier weapon's table; FR-006) until the `Targets`, band and spread lines read PASS; if they cannot all be met, escalate to the Coordinator with the report
- [ ] T034 [US5] (visible) After T033, re-run spec 001 SC-003's idle test (tests/core/balance.test.ts) and re-pick `BAND_SEEDS` in tests/lab/kills.ts by spec 008's rule if needed (Code Reviewer note 5); update tests that pin changed enemy, wave or table numbers (tests/core, tests/ui/text.test.ts); run the full `pnpm balance` again as the "after" report

**Checkpoint**: FR-006 met; before and after tables ready for the PR.

---

## Phase 6: User Story 6 and polish (P2; slice 4)

- [ ] T035 [P] Update README.md: list Swath, Emberstep and Tagalong with the other weapons, the Wide Grid and Spare Parts lines if the README quotes them, and move #45 from the Roadmap's Next list to Done
- [ ] T036 [P] Update CLAUDE.md's debug section: the new weapon summaries, `sound.pulse` in `minGap`, the `?build=` example with the nine weapons and `specs/012-new-weapons-2/contracts/debug-api.md`; add `specs/012-new-weapons-2/contracts/lab-cli.md` to the lab options line
- [ ] T037 Run quickstart.md A1 to A4, then lint, typecheck, test, build
- [ ] T038 Open slice 4's PR with the before and after per-hero table and damage bench in the description
- [ ] T039 [US6] Web QA per quickstart.md B3 (SC-004), B4 (SC-005), B5 (SC-006) and B6

---

## Dependencies & Execution Order

- Phase 1 blocks everything; phases 1 and 2 ship together (slice 1).
- Phases 3 and 4 depend on slice 1 only and are independent in logic, but touch the same files (`items.ts`, `stats.ts`, `balance.ts`, `text.ts`, `manifest.ts`, `GameScene.ts`, the three switches, `targets.test.ts`), and each tunes against the median of the weapons already in, so they run one after the other (slice 2, then slice 3).
- Phases 5 and 6 depend on slices 1–3 (all nine weapons exist).
- Within a phase: tables and stats → rule → tests, looks and text → bench tuning → band checks.

### Parallel opportunities

- Phase 1: T002 and T003 alongside T001.
- Phase 2: T006, T007, T008, T009 after T005.
- Phase 3: T013 any time in the slice; T016, T017, T018, T019 after T015.
- Phase 4: T025, T026, T027, T028 after T024.
- Phase 6: T035 and T036 together.

## Implementation Strategy

- MVP: slice 1 (Swath end to end with the shared changes).
- Then Emberstep (slice 2), Tagalong (slice 3), and the band, the three-weapon checks and the docs (slice 4). Each slice keeps CI green.
- Proportionate rigor: one test per acceptance scenario plus core rule tests; Web QA once per scenario.

## Slices

| Slice | Tasks | Risk tier | `ui` and Web QA | Depends on |
|---|---|---|---|---|
| 1. Foundations and Swath | T001–T012 (12) | high (game loop, collision of the swipe, determinism of `src/core`, state hash) | yes: B1, B2, B6 | – |
| 2. Emberstep | T013–T022 (10) | high (game loop and in-tick order, collision of tiles, determinism) | yes: B1, B2, B6 | Slice 1 |
| 3. Tagalong | T023–T031 (9) | high (game loop, targeting and tie order, determinism) | yes: B1, B2, B6 | Slice 2 (same files; tunes against the median with Emberstep in) |
| 4. Balance, full build and docs | T032–T039 (8) | normal (numbers only: tables, enemy and wave constants; no rule, timing or state change); the Coordinator may raise it to high if T033 changes an enemy speed (collision) | yes: tuned numbers; B3, B4, B5, B6 | Slices 1–3 |

Visible text (names, descriptions, Spare Parts) lands in the slice that makes the weapon work.
