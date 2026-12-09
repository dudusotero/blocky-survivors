---
description: "Task list for build slots with six weapons and six passive items"
---

# Tasks: Build slots with six weapons and six passive items

**Input**: Design documents from `specs/009-build-slots/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): offer rule cases (SC-002), Dash with Pulse (SC-003), passives per level (US3), layouts at phone and desktop sizes (US4), the CI pins of FR-008 (US5). Rendering and the cross-browser hash are checked once by Web QA per [quickstart.md](./quickstart.md) B. No tests for cases under Later.

**Player-visible tasks** are marked **(visible)**: they change the HUD, the pause screen, the level-up cards or what the weapons draw, and their slice carries the `ui` label and Web QA.

**Organization**: four slices, one PR each, in dependency order; the plan docs ship in slice 1's PR.

| Slice | Phases | Tasks | Visible to the player | Web QA | Depends on |
|---|---|---|---|---|---|
| 1. Build core, offers, other heroes' weapons | 1, 2, 3 | T001–T024 | Yes (`ui`): cards, weapons on any hero | B1, B2, B6 | – |
| 2. Passive items | 4 | T025–T033 | Yes (`ui`): new cards and effects | B6 | Slice 1 |
| 3. Build display and test flag | 5 | T034–T040 | Yes (`ui`): HUD slots, pause list | B3, B4, B5 | Slice 1 (slice 2 for the full icon set) |
| 4. Balance | 6, 7, 8 | T041–T055 | Card numbers only | B6 | Slices 1–3 |

Phases 1 to 3 ship together: once upgrades become items (phase 1) the offer must show cards (phase 2), and cards offer other heroes' weapons, which must be drawn on any hero (phase 3).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 build and offer, US2 other heroes' weapons, US3 passives, US4 build display, US5 balance)

---

## Phase 1: Foundational — build state, item tables and per-slot weapons (blocking; slice 1)

**Goal**: the core holds a build per player instead of upgrade counters, every weapon acts from its own slot, and the lab still compiles and runs. Passives in this phase are today's three (Quick Step, Sturdy Frame, Gem Pull); phase 4 adds the other seven.

- [x] T001 Change src/core/types.ts per data-model.md: `WeaponKind`, `PassiveKind` (for now `quickStep`, `sturdyFrame`, `gemPull`), `ItemKind`, `WeaponSlot` (data-model.md WeaponSlot.item, WeaponSlot.level, WeaponSlot.timer, WeaponSlot.angle, WeaponSlot.rehits), `PassiveSlot` (PassiveSlot.item, PassiveSlot.level), `Build` (Build.weapons, Build.passives), `Card` (Card.item, Card.card, Card.level); `Player` drops `cooldown`, `orbitAngle`, `rehits`, `upgrades` and gains data-model.md Player.build and Player.offer; `RunConfig.startItems` (data-model.md RunConfig.startItems); remove `UpgradeKind` and `UpgradeLevels`
- [x] T002 Update src/core/balance.ts: add `WEAPON_SLOTS = 6`, `PASSIVE_SLOTS = 6`, `PULSE_MIN_TICKS = 7`, `SATELLITE_RING_PAST_BODY = 45`, `BREATHER_HEAL = 0.25`, `MAX_BOLTS_PER_SHOT = 8`, `MAX_SATELLITES = 8`; add the −30° and +40° entries to `SPREAD_TURNS` (research.md R4); remove the per-upgrade step constants, `UPGRADE_MAX_LEVEL` and the single-weapon constants the tables replace (`SATELLITE_RING`, `SATELLITE_DAMAGE`, …), keeping `PULSE_PUSH`, `SATELLITE_HALF`, `BOLT_HALF`
- [x] T003 Create src/core/items.ts per data-model.md Items and research.md R2: `WEAPON_KINDS`, `PASSIVE_KINDS`, `WEAPON_LEVELS` (Bolt and Pulse from the spec tables, Satellites from research.md R6), `PASSIVE_STATS` for the three current passives, `topLevel(item)`, `levelAdditions(item, level)`
- [x] T004 Create src/core/stats.ts with the derived stats of data-model.md Derived stats that need no new passive (`weaponTicks` in integer maths with Orbit's 75%, `boltDamage`, `boltTicks`, `boltsPerShot`, `pulseHalf`, `pulseDamage`, `pulseTicks` with the floor of 7, `satelliteCount`, `satelliteDamage`, `satelliteSpeed`, `rehitTicks`, `satelliteRing` = `(45 + half)`, `heroSpeed`, `maxHealth`, `pickupRadius`, `contactFactor`, `regenPerTick`, `xpPerGem`, `itemLevel(p, item)`); delete src/core/upgrades.ts (move `xpToNext`, `heroHalf` here) and update imports in src/core/gems.ts, src/core/heroes.ts and src/core/collision.ts (research.md R3)
- [x] T005 Update src/core/run.ts `createRun`: start build = hero's weapon at level 1 in weapon slot 1 with timer per research.md R4 (Pulse: its interval), no passives; then apply `config.startItems` (an item already held gets that level, a new one takes the next free slot; data-model.md Build validation)
- [x] T006 Update src/core/combat.ts: `fireWeapons` runs each living player's `build.weapons` in slot order; `fireBolt(state, player, slot)` uses the slot's timer and `boltDamage`/`boltTicks`/`boltsPerShot`; `updateBolts` reads the owner's Bolt slot for damage; `applyContactDamage` uses `contactFactor`, `applyRegeneration` uses `regenPerTick` for every living player with a positive value
- [x] T007 Update src/core/weapons.ts: `firePulse(state, player, slot)` and `fireSatellites(state, player, slot)` read the slot's timer, angle and re-hit memory and the stats of T004; `satellitePositions`/`satelliteGap` take the slot and use `satelliteRing(p)`; `weaponSummary(p, slot)` returns spec 008's shapes with the holder's ring (data-model.md Weapon summary)
- [x] T008 Update src/core/bench.ts (`createBench({ hero, items, dummies })` through `startItems`), lab/bench.ts (rows for each weapon at level 1 and 8 for now), lab/bot.ts (`PickPolicy = 'random' | 'first' | ItemKind`, choose by `card.item`), lab/report.ts (bench label by level) and tests/lab/bench.test.ts (floors on the level 1 rows)
- [x] T009 [P] Unit tests in tests/core/stats.test.ts (new): Bolt, Pulse and Satellites stats at levels 1 and 8 match the tables; Orbit's timers floor once (`floor(45 × 75 / 100) = 33`, Satellites re-hit 20 → 15); Bolt level 8 = damage 6, 15 ticks, 6 Bolts (FR-003)
- [x] T010 [P] Update tests/core/pulse.test.ts, tests/core/satellites.test.ts, tests/core/combat.test.ts, tests/core/run.test.ts, tests/core/heroes.test.ts and tests/core/bench.test.ts to the build API; in tests/core/satellites.test.ts add the ring per hero (57, 65, 60) and the gap ≥ 12 for every hero and every count from 2 to 8 (spec "Satellite ring")
- [x] T011 Update tests/core/determinism.test.ts: re-pin the state hashes (the state shape changes for every hero) and add a seeded run with scripted choices that plays the same twice

**Checkpoint**: the core and the lab compile with the build; `pnpm test` passes except the offer and scene changes of phase 2.

---

## Phase 2: User Story 1 — A build that grows at every level-up (P1; slice 1)

**Goal**: three cards per level-up (NEW, level, or Breather), shown with icon, name, NEW or "Level n" and what changes.

**Independent Test**: quickstart.md B1; tests/core/offers.test.ts.

- [x] T012 [US1] Rewrite src/core/offers.ts per research.md R5: `eligibleCards(build, limits)` in canonical order, `drawOffer` (first card from the level cards, the rest from all, fewer than 3 → all plus Breather, no draw), `applyChoices` applying a card (NEW at level 1 in the first free slot, level + 1, Sturdy Frame heals 100, Breather heals `BREATHER_HEAL × maxHealth` capped); a level gained always owes an offer (data-model.md Card and offer)
- [x] T013 [P] [US1] Unit tests in tests/core/offers.test.ts (rewrite) for SC-002 and US1 scenario 2: weapon slots full (via `limits`) and every weapon owned → no NEW weapon card; passive slots full → no NEW passive card; first card is a level card whenever one is eligible; fewer than 3 eligible → those plus Breather; everything at its top level → Breather alone; Breather at full health heals nothing; the same seed and choices give the same offers
- [x] T014 [P] [US1] (visible) Add icon visual keys to src/assets/manifest.ts (`icon.bolt`, `icon.pulse`, `icon.satellites`, `icon.quickStep`, `icon.sturdyFrame`, `icon.gemPull`, `icon.breather`, `slot.empty`; flat original shapes) and support them in src/render/visuals.ts
- [x] T015 [P] [US1] (visible) Update src/ui/text.ts per research.md R14: `ITEM_TEXT` (names; passive descriptions), NEW weapon cards use the owning hero's `HERO_TEXT[...].weapon`, `STAT_TEXT` formatters for `levelAdditions`, `TEXT.new`, `TEXT.max`, Breather's name and "Heal 25% of your health"; remove `UPGRADE_TEXT`; tests in tests/ui/text.test.ts for one NEW weapon, one Bolt level ("+1 damage, +1 Bolt per shot" at level 2) and Breather
- [x] T016 [US1] (visible) Update src/scenes/OfferPanel.ts: each card shows the item icon, name, NEW or "Level n" and the change line; Breather shows icon, name and its line with no label; 1 to 3 cards keep keys 1–3, arrows and Enter, tap, and the input delay
- [x] T017 [US1] Update src/debug/api.ts per contracts/debug-api.md: each player's `build` (with `weaponSlots: 6`, `passiveSlots: 6`), `offer` as cards and `weapons` (one summary per build weapon); remove `upgrades` and `weapon`
- [x] T018 [P] [US1] Unit test in tests/debug/api.test.ts: for each hero a new run's snapshot `build` holds only the hero's weapon at level 1, and the first offer has 3 cards each `new` or `level` with the level it leads to (SC-001)

**Checkpoint**: a run plays with cards; the build grows; Breather appears when items run out.

---

## Phase 3: User Story 2 — Take another hero's weapon (P1; slice 1)

**Goal**: any hero can hold Bolt, Pulse and Satellites, each drawn and firing on its own.

**Independent Test**: quickstart.md B2; the Dash-with-Pulse unit test.

- [x] T019 [US2] (visible) Update src/scenes/GameScene.ts to draw weapons per build slot of each player: the Pulse area and flash for every player holding Pulse (half from its summary), satellites and tethers for every player holding Satellites on the holder's ring (up to `MAX_SATELLITES`), the Bolt pool sized from `MAX_BOLTS_PER_SHOT` and the shortest Bolt timer instead of today's `MAXED` upgrades
- [x] T020 [P] [US2] Unit test in tests/core/combat.test.ts for US2 scenario 1 and SC-003: Dash chooses a NEW Pulse card and, within 60 ticks, both a Bolt and a pulse damage enemies (health drops from each source)
- [x] T021 [P] [US2] Unit tests in tests/core/combat.test.ts: a weapon taken mid-run starts as at run start (Bolt fires on the next tick with a target, the first pulse one interval later, satellites from angle 0); an enemy hit by two weapons in one tick is defeated once and drops one gem
- [x] T022 [US2] Run `pnpm balance` on main and on the branch and keep both reports for the PR description (FR-008); if spec 008's kill band (tests/lab/kills-*.test.ts) fails, retune within the slice following Phase 7's rules
- [x] T023 [US2] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
- [ ] T024 [US2] Open slice 1's PR (label `ui`) with the plan docs and the before and after lab tables; Web QA per quickstart.md B1, B2, B6

**Checkpoint**: slice 1 complete.

---

## Phase 4: User Story 3 — Passives that apply to the whole build (P1; slice 2)

**Goal**: the seven new passives, each applying to every weapon in the build.

**Independent Test**: tests/core/passives.test.ts; quickstart.md B6.

- [x] T025 [US3] Add `hardEdge`, `tightSpring`, `wideGrid`, `spareParts`, `thickPlating`, `selfRepair`, `fastLearner` to `PassiveKind` in src/core/types.ts and to `PASSIVE_KINDS`/`PASSIVE_STATS` in src/core/items.ts (data-model.md Items, the spec's passive table)
- [x] T026 [US3] Extend src/core/stats.ts with the passive factors of data-model.md Derived stats (`damageFactor`, `timerPercent`, `areaFactor`, `boltHalf`, Spare Parts on Bolts, satellites and the Pulse echo, Thick Plating, Self Repair, Fast Learner), levels adding and sources multiplying (research.md R3)
- [x] T027 [US3] Use them in src/core/combat.ts (Bolt hit square `boltHalf`, up to 8 Bolts per shot), src/core/weapons.ts (Pulse half and damage, Satellites count up to 8 evenly spaced and ring with Wide Grid) and src/core/gems.ts (`xpPerGem`); re-check the Bolt pool size (`BOLTS_PER_PLAYER` in src/scenes/GameScene.ts) for Orbit with Bolt 8 + Tight Spring 5, so no Bolt is dropped from the pool
- [x] T028 [P] [US3] (visible) Add the seven icon keys to src/assets/manifest.ts and their names, descriptions and level lines ("+10% damage", "weapons fire more often", "+8% area", …) to src/ui/text.ts; every passive card line must fit inside its card at 640×280
- [x] T029 [P] [US3] Unit tests in tests/core/passives.test.ts (new): each passive raises its stat at every level (FR-008 c, stat part); Hard Edge raises both Bolt's and Pulse's damage per hit (US3 scenario 1); a passive applies to a weapon taken after it; Pulse ticks with Orbit and Tight Spring 5 are 7 (15 × 70 × 75 / 10000 floored); Thick Plating multiplies with Brick's 0.625; Self Repair adds to Brick's regeneration; Fast Learner multiplies with Orbit's 1.5; Sturdy Frame heals 100 when taken
- [x] T030 [P] [US3] Unit test in tests/core/combat.test.ts for US3 scenario 2: Orbit's Bolt has fewer ticks between shots than Dash's at the same Bolt level
- [x] T031 [P] [US3] Unit tests in tests/core/combat.test.ts and tests/core/satellites.test.ts: with Spare Parts 2, Bolt level 8 fires 8 Bolts aimed per the spread order; 8 satellites are evenly spaced and the gap stays ≥ 12 with Wide Grid 5 for every hero
- [x] T032 [US3] Run `pnpm balance` before and after for the PR description; keep spec 008's kill band green (retune within the slice per Phase 7 if needed); run lint, typecheck, test, build
- [ ] T033 [US3] Open slice 2's PR (label `ui`); Web QA per quickstart.md B6 (new passive cards appear and can be chosen)

**Checkpoint**: all ten passives in play.

---

## Phase 5: User Story 4 — The build is visible (P2; slice 3)

**Goal**: twelve HUD slots and a pause list readable on desktop and phones in both orientations, plus the `?build=` test flag for QA.

**Independent Test**: tests/ui/hudLayout.test.ts and tests/ui/pauseLayout.test.ts; quickstart.md B3 to B5.

- [x] T034 [P] [US4] (visible) Create src/ui/hudLayout.ts `buildSlots(width, height, top)` per research.md R11 (two rows of six, 24 px icons, level under the icon, 32 px pitch) and tests/ui/hudLayout.test.ts: at 1280×720, 390×844, 844×390, 640×280 and 375×548 every slot is on screen and clear of the health bar, experience bar, level label, timer and pause button
- [x] T035 [P] [US4] (visible) Create src/ui/pauseLayout.ts `pauseLayout(width, height, hintHeight, weapons, passives)` per research.md R12 (one column, two columns, side by side; built on `pauseButtons`) and tests/ui/pauseLayout.test.ts with a full 6 + 6 build at the same five sizes: every row on screen and clear of the buttons, the label, the hint and the pause button
- [x] T036 [US4] (visible) Draw the HUD slots in src/scenes/GameScene.ts: icon per filled slot through its visual key, level or `TEXT.max` under it (12 px), `slot.empty` outlines; refresh when the build changes and on resize
- [x] T037 [US4] (visible) Draw the pause list in src/scenes/GameScene.ts from `pauseLayout`: weapons first, "Name  Lv n" or "Name  MAX", hidden when not paused; the hint wraps to the width the layout gives
- [x] T038 [P] [US4] Add `?build=<item:level,...>` to src/debug/flags.ts (only with `?debug=1`; invalid entries dropped per contracts/debug-api.md) with tests in tests/debug/flags.test.ts, and pass it as `startItems` in src/scenes/GameScene.ts for every run of the page load (research.md R8)
- [x] T039 [US4] Run lint, typecheck, test, build (no balance change in this slice)
- [ ] T040 [US4] Open slice 3's PR (label `ui`); Web QA per quickstart.md B3 (US4 scenario 1 and SC-005), B4 (SC-006 frame rate) and B5 (SC-006 hash)

**Checkpoint**: the build is readable at every size; SC-005 and SC-006 verified.

---

## Phase 6: User Story 5 — Lab measures every level (P1; slice 4)

**Goal**: the lab reports every weapon level and the passive measures; CI pins FR-008 (a), (b), (c).

**Independent Test**: `pnpm balance` shows the tables of contracts/lab-cli.md; `pnpm test` runs the pins.

- [x] T041 [US5] Extend lab/bench.ts per research.md R9: rows for each weapon at levels 1 to 8 against 1, 5 and 30 dummies (data-model.md BenchRow.weapon, BenchRow.level, BenchRow.passive, BenchRow.dummies, BenchRow.dps) and the passive measures (Hard Edge and Tight Spring 0–5 on Bolt 8 vs 1, Wide Grid 0–5 on Pulse 1 vs 30, Spare Parts 0–2 on Bolt 8 vs 5)
- [x] T042 [US5] Extend lab/report.ts per contracts/lab-cli.md: `Time mean` column (`HeroSummary.timeMean`), spread line for FR-008 (d) (research.md R7), the bench and passive tables and the `Targets` line for (a), (b), (c); accept items in `--pick` in lab/main.ts
- [x] T043 [P] [US5] Update tests/lab/report.test.ts: spread line PASS and FAIL, mean with capped runs, targets line, rendered Markdown for a fixed set of rows
- [x] T044 [P] [US5] Create tests/lab/targets.test.ts: (a) each weapon's level 8 vs 30 within 75–125% of the median of the three; (b) Bolt level 8 vs 1 within 90–110% of 142.0, Pulse and Satellites level 8 vs 1 within 3–15
- [x] T045 [P] [US5] Create tests/lab/levels-bolt.test.ts, tests/lab/levels-pulse.test.ts and tests/lab/levels-satellites.test.ts: every level ≥ the previous against 1, 5 and 30 dummies and > in at least one (FR-008 c)
- [x] T046 [P] [US5] Create tests/lab/passives.test.ts: each level of Hard Edge, Tight Spring, Wide Grid and Spare Parts raises its named bench measure (FR-008 c; Wide Grid as research.md R10)

**Checkpoint**: the lab shows every target; the pins fail or pass on today's numbers.

---

## Phase 7: Balance tuning (US5; slice 4)

**Goal**: every FR-008 target and spec 008's band hold, changing only numbers.

- [x] T047 [US5] Run the full `pnpm balance` on the slice's base and save it as the "before" report
- [x] T048 [US5] Tune only numbers in src/core/items.ts (weapon tables, passive table) and `BREATHER_HEAL` in src/core/balance.ts until the `Targets`, band and spread lines read PASS and the CI pins (T044–T046, tests/lab/kills-*.test.ts) pass: keep each level's stat kind (FR-003); keep re-hit steps in step with Satellites count and speed steps (research.md R6); keep every hero's cap share out of 40–60% where possible (R7); keep Wide Grid's 8% and Pulse level 1's half side 60 (R10). If the targets cannot all be met, escalate to the Coordinator with the report (FR-008). The tuning targets include spec 001 SC-003: an idle hero taking card 0 at every level-up dies within 3 minutes (Orbit within 5) on seeds 1–4 for each hero; T049 un-skips its test in tests/core/balance.test.ts. If the table levers cannot reach SC-003 together with FR-008, stop and escalate to the Coordinator
- [x] T049 [US5] (visible) Update card text tests in tests/ui/text.test.ts and any pinned values in tests/core/stats.test.ts for the tuned numbers; un-skip the spec 001 SC-003 idle-hero test in tests/core/balance.test.ts (card 0, every hero); run the full `pnpm balance` again as the "after" report

**Checkpoint**: FR-008 met; before and after tables ready for the PR.

---

## Phase 8: Polish (slice 4)

- [x] T050 [P] Update CLAUDE.md's debug section: `build`, `offer` cards and `weapons` replace `upgrades` and `weapon`; add `?build=` and the contract `specs/009-build-slots/contracts/debug-api.md`; add `specs/009-build-slots/contracts/lab-cli.md` to the lab options line
- [x] T051 [P] Remove leftovers of the upgrade model (`UPGRADE_*` names, unused visual or text keys) across src/ and lab/; confirm `grep -r "upgrades" src lab` only finds the `upgrade` event and sound
- [x] T052 Run quickstart.md A1 to A3
- [x] T053 Run lint, typecheck, test, build
- [ ] T054 Open slice 4's PR with the before and after per-hero table, damage bench and passive measures in the description
- [ ] T055 Web QA per quickstart.md B6 (smoke with the tuned numbers)

---

## Dependencies & Execution Order

- Phase 1 blocks everything. Phases 2 and 3 depend on phase 1 and ship with it (slice 1).
- Phase 4 (US3) depends on slice 1. Phase 5 (US4) depends on slice 1; its full icon set needs phase 4's keys, so slice 3 follows slice 2.
- Phases 6 and 7 depend on slices 1–3 (all items exist); phase 7 needs phase 6's pins. Phase 8 last.
- Within a phase: types → tables → stats → rules → views; tests marked [P] can be written alongside.

### Parallel opportunities

- Phase 1: T009 and T010 once T001–T007 exist.
- Phase 2: T013, T014, T015 and T018 in parallel after T012 (T014 and T015 touch different files).
- Phase 3: T020 and T021 together.
- Phase 4: T028, T029, T030 and T031 after T027.
- Phase 5: T034, T035 and T038 together, then T036 and T037.
- Phase 6: T043 to T046 together after T041 and T042.

## Implementation Strategy

- MVP: slice 1 (build core, cards, other heroes' weapons) — the heart of the issue playable with today's three passives.
- Then passives (slice 2), the HUD and pause (slice 3), and balance (slice 4). Each slice keeps CI green, including spec 008's kill band.
- Proportionate rigor: one test per acceptance scenario plus core rule tests; Web QA once per scenario.
