---
description: "Task list for weapon fusions"
---

# Tasks: Weapon fusions

**Input**: Design documents from `specs/018-fusions/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): `readyFusions`, the offer and the fusion place request (SC-001, FR-003), taking a card and each fused behaviour (SC-002), the pause rows (SC-005), the CI pins of FR-007 (SC-006). Rendering and frame rate are checked once by Web QA per [quickstart.md](./quickstart.md) B. No tests for cases under Later.

**Player-visible tasks** are marked **(visible)**: their slice carries the `ui` label and Web QA.

**Organization**: four slices, one PR each, in dependency order; the plan docs ship on branch `018-fusions-plan` and ride with slice 1's PR. Slice 1 (Phases 1 and 2) builds the whole fusion path with three fused forms; slice 2 (Phases 3 and 5) adds three fused forms and the pause rows; slice 3 (Phase 4) adds the last three fused forms; slices 2 and 3 add their fused forms' rows to `FUSIONS` (research.md R3), so no card ever offers a fused form whose behaviour is missing; slice 4 (Phase 6) does all balance work (fused tuning, FR-007 pins, spec 008's full-lab band), the frame-rate check and the README (research.md R17). Every slice keeps CI green.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 fuse a weapon, US2 plan from the pause screen, US3 balance)

---

## Phase 1: Foundational — the fusion path in the core (blocking; slice 1)

**Goal**: fused forms exist as item kinds with their own rows, the offer can draw and apply fusion cards, and the new state fields are in the hash.

- [x] T001 Add data-model.md Kinds (`FusedKind`, `SlotWeapon`, widened `ItemKind`) and the changed data-model.md Card union (`card: 'fusion'`) to src/core/types.ts; change data-model.md WeaponSlot.item to `SlotWeapon` and add data-model.md WeaponSlot.beats; add data-model.md Bolt.pierce, Bolt.hit and Bolt.rivet, HopwireStrike.from, Tile.shard and `TagalongVolley.shots[i].splash` with the defaults of data-model.md "Entities (changed)" wherever these entities are created (src/core/offers.ts `giveItem`/`startWeapon`, src/core/combat.ts `fireBolt`, src/core/hopwire.ts, src/core/skimmer.ts, src/core/tagalong.ts); no behaviour change (research.md R1, R13)
- [x] T002 In src/core/items.ts add `FUSED_KINDS`, `isFused`, `baseWeapon`, `fusedForm`, `isSlotWeapon`, `topLevel(fused) = 1` and `FUSED_STATS` typed per data-model.md "Fused rows" (all nine rows with their starting values); add the caps of data-model.md (`MAX_RIVETS_PER_SHOT`, `MAX_FORKWIRE_HITS`, `MAX_CROSSCUT_BARS`, `MAX_ENTOURAGE_DRONES`) and 3 more `SPREAD_TURNS` entries appended to src/core/balance.ts (research.md R2, R12)
- [x] T003 In src/core/stats.ts make every row accessor take `Pick<WeaponSlot, 'item' | 'level'>` and read `FUSED_STATS` for a fused slot, and make `weaponSlot(p, weapon)` match `baseWeapon(slot.item)`; switch `fireWeapons` (src/core/combat.ts), `weaponSummary` (src/core/weapons.ts) and `startTimer` (src/core/offers.ts) on `baseWeapon(slot.item)`; fix callers in src/render, src/scenes and lab to the new signatures (research.md R1, R2)
- [x] T004 Create src/core/fusions.ts with `PARTNERS` (all nine weapon → partner pairs of the spec's table) and data-model.md Fusion (`FUSIONS` holding the bolt, pulse and satellites rows for now), `readyFusions(build)` and `fuse(holder, fused)` per research.md R3 and R5; in src/core/offers.ts make `eligibleCards` emit level, fusion, NEW cards in that order and skip NEW for a weapon whose fused form is held, add `drawCards(rng, eligible, { fusionFirst })` per research.md R4, route `applyCard` for `card: 'fusion'` to `fuse`, and let `giveItem` place a fused form per research.md R5
- [x] T005 Re-pin `PINNED` in tests/core/bench.test.ts with a comment naming the new fields of research.md R13; confirm the other existing tests pass unchanged (runs with no fusion card draw the same offers)
- [x] T006 [P] Tests in tests/core/fusions.test.ts (SC-001, US1 scenario 1): for bolt, pulse and satellites, `readyFusions` holds the fusion at level 8 with the partner at level 1 and at its top, and never below level 8 or without the partner; two ready weapons give two fusion cards in one offer; a fusion card is drawn first when it is the only level-or-fusion card; no NEW card for a weapon whose fused form is held; the fusion place request puts a ready fusion card first and changes nothing (same cards, same generator state) when none is ready (FR-003); the same seed and commands with a fusion choice give the same offers and state hash twice

**Checkpoint**: `pnpm test` passes. The bolt, pulse and satellites rows of `FUSIONS` already make their fusion cards eligible, but their fused forms act as their level 8 weapon until T008 to T010 in the same slice; the slice ships only after Phase 2.

---

## Phase 2: User Story 1 — take a fusion; Rivetstorm, Plateshock, Lodestar (P1; slice 1)

**Goal**: a player with Bolt, Pulse or Satellites at level 8 and its partner sees the gold FUSION card, takes it, and the fused form acts with its new behaviour and look.

**Independent Test**: tests/core/fusions.test.ts and the rule tests below; quickstart.md B1, B2, B3.

- [x] T007 [US1] Test in tests/core/fusions.test.ts (SC-002, US1 scenario 2): taking each of the three fusion cards puts the fused form in the weapon's slot at level 1, the partner keeps slot and level, every other slot is unchanged, `upgrade` is recorded, and the fused form acts from the next tick; an offer with a fusion card holds the run for a player whose auto-pick is on
- [x] T008 [US1] Rivetstorm per research.md R6 in src/core/combat.ts (`fireBolt` count from `rivetsPerShot`, rivets with data-model.md Bolt.pierce, Bolt.hit and Bolt.rivet; `updateBolts` pierce rule) and src/core/stats.ts; test in tests/core/combat.test.ts: a rivet hits 3 Cubes placed on one line, each once, and a plain Bolt still stops at its first hit
- [x] T009 [P] [US1] Plateshock per research.md R7 in src/core/weapons.ts (`firePulse` with data-model.md WeaponSlot.beats); test in tests/core/pulse.test.ts: the 3rd and 6th pulses deal 3 times the damage, the others normal
- [x] T010 [P] [US1] Lodestar per research.md R8 in src/core/weapons.ts (`satellitePositions` outer ring, `fireSatellites` over both rings with one re-hit memory); test in tests/core/satellites.test.ts: the outer ring sits `outerGap` farther out, turns the other way, and an enemy touched by both rings in one tick takes one hit
- [x] T011 [P] [US1] Summaries per contracts/debug-api.md for the three fused forms and `item` on every summary in src/core/weapons.ts; `?build=` accepts fused forms at level 1 per contracts/debug-api.md in src/debug/flags.ts; tests in tests/debug/flags.test.ts and tests/debug/api.test.ts (`build=bolt:8,rivetstorm:1` gives Rivetstorm in slot 1; `offer` and `build.weapons` shapes)
- [x] T012 [P] [US1] (visible) Text in src/ui/text.ts per research.md R15: names and one-line descriptions of all nine fused forms, `TEXT.fusion`, `fusionPair`, `cardText` with the `pair` line, `slotLevel`/`buildRow` showing "MAX" for a fused form; fit the fusion card's extra line in src/ui/offerLayout.ts; tests in tests/ui/text.test.ts and tests/ui/offerLayout.test.ts at 1280×720, 390×844 and 844×390
- [x] T013 [US1] (visible) Icons and card frame per research.md R14 in src/assets/manifest.ts (`icon.<fused>` for all nine with `fused: true`, `card.fusionFrame`) and src/render/visuals.ts (`addVisual` draws the gold frame); draw the fusion card (gold frame, "FUSION", pair line) in src/scenes/OfferPanel.ts; `drawn().icons` gains `fused` in src/debug/api.ts; test in tests/assets/manifest.test.ts (every fused icon key maps to its base frame)
- [x] T014 [US1] (visible) Looks of Rivetstorm, Plateshock and Lodestar per data-model.md "Visual keys" in src/assets/manifest.ts and src/scenes/GameScene.ts (key picked by `isFused(slot.item)` or `bolt.rivet`, heavy pulse brighter, outer ring pool); `drawn().weaponKeys` per contracts/debug-api.md in src/scenes/GameScene.ts and src/debug/api.ts (`projectile.bolt`, `effect.pulse` and `weapon.*`; a fused form draws only its own keys); check spec 017's effects still start for the fused forms
- [x] T015 [US1] Lab support: `benchDps` and `fusedRows` for fused forms and the "Fused forms" section and `Fusion targets` line of contracts/lab-cli.md in lab/bench.ts and lab/report.ts; `--pick` accepts fused names in lab/bot.ts; a report test in tests/lab/report.test.ts on fixed rows (no pins of FR-007 yet); run `tests/lab/kills-*.test.ts` and `tests/core/balance.test.ts` and keep them green, re-picking `BAND_SEEDS` in tests/lab/kills.ts by spec 008 research R11's rule if a seed fails, and escalating to the Coordinator if that cannot work (research.md R17)

**Checkpoint (slice 1 PR)**: quickstart A1 to A3, B1, B2, B3 for the three fused forms.

---

## Phase 3: User Story 1 — Forkwire, Quakeblock, Scatterskim (P1; slice 2)

**Goal**: Hopwire, Stamper and Skimmer can fuse.

**Independent Test**: the rule tests below; quickstart.md B3.

- [x] T016 [US1] Add the hopwire, stamper and skimmer rows to `FUSIONS` in src/core/fusions.ts and extend tests/core/fusions.test.ts's eligibility and take-card tests (SC-001, SC-002) to them
- [x] T017 [P] [US1] Forkwire per research.md R9 in src/core/hopwire.ts (breadth-first forks, data-model.md HopwireStrike.from); test in tests/core/hopwire.test.ts: from one hit the spark reaches the two nearest enemies within jump, never hits an enemy twice and stops at the hit limit
- [x] T018 [P] [US1] Quakeblock per research.md R10 in src/core/stamper.ts; test in tests/core/stamper.test.ts: an enemy in the impact square takes full damage, one only in the wide square half damage, each once
- [x] T019 [P] [US1] Scatterskim per research.md R10 in src/core/skimmer.ts (data-model.md Tile.shard); test in tests/core/skimmer.test.ts: a tile at its reach becomes 3 shards flying back in a fan that each hit an enemy placed on their line
- [x] T020 [US1] Summaries of the three per contracts/debug-api.md in their modules; tests in tests/debug/api.test.ts for their extra fields
- [x] T021 [US1] (visible) Looks per data-model.md "Visual keys" for Forkwire, Quakeblock and Scatterskim in src/assets/manifest.ts and src/scenes/GameScene.ts (fork links from `from`, cracked wide square, shards); `weaponKeys` lists them; run the bench for the three and keep CI's lab tests green as T015 says (research.md R17)

**Checkpoint**: quickstart A1, A3, B3 for the three; the slice 2 PR also carries Phase 5.

---

## Phase 4: User Story 1 — Crosscut, Cinderpath, Entourage (P1; slice 3)

**Goal**: Swath, Emberstep and Tagalong can fuse.

**Independent Test**: the rule tests below; quickstart.md B3.

- [x] T022 [US1] Add the swath, emberstep and tagalong rows to `FUSIONS` in src/core/fusions.ts and extend tests/core/fusions.test.ts's eligibility and take-card tests (SC-001, SC-002) to all nine
- [x] T023 [P] [US1] Crosscut per research.md R11 in src/core/swath.ts and src/core/stats.ts; test in tests/core/swath.test.ts: 4 bars evenly spaced from the facing, 5 and 6 with Spare Parts 1 and 2, each enemy hit once
- [x] T024 [P] [US1] Cinderpath per research.md R11 in src/core/emberstep.ts and src/core/stats.ts (`emberstepTicks(p, slot)` reads `burnTicks`); test in tests/core/emberstep.test.ts: burns every 13 ticks, a Cube defeated by the burn leaves a tile where it stood, the tile cap holds
- [x] T025 [P] [US1] Entourage per research.md R11 in src/core/tagalong.ts and src/core/stats.ts (`TagalongVolley.shots[i].splash` of data-model.md); test in tests/core/tagalong.test.ts: 3 drones, and a shot's splash hits an enemy next to the target for half damage and not one farther away
- [x] T026 [US1] Summaries of the three per contracts/debug-api.md; tests in tests/debug/api.test.ts
- [x] T027 [US1] (visible) Looks per data-model.md "Visual keys" for Crosscut, Cinderpath and Entourage in src/assets/manifest.ts and src/scenes/GameScene.ts (bar pool of 6, blue-white tiles, splash ring); `weaponKeys` lists them; run the bench for the three and keep CI's lab tests green as T015 says (research.md R17)

**Checkpoint (slice 3 PR)**: quickstart A1, A3, B3 for the three.

---

## Phase 5: User Story 2 — plan a fusion from the pause screen (P2; slice 2)

**Goal**: each weapon row of the pause list names its partner, highlighted when held.

**Independent Test**: tests/ui/pauseLayout.test.ts; quickstart.md B4.

- [x] T028 [US2] `partnerOf(item)` in src/core/fusions.ts (reads `PARTNERS` through `baseWeapon`, null for a passive); `buildRow(item, level, partner)` in src/ui/text.ts per research.md R15
- [x] T029 [US2] (visible) data-model.md "Pause rows" in src/ui/pauseLayout.ts: `rows` with `partner` and `partnerHeld`, column widths re-measured per research.md R15; draw the partner text run highlighted when held in src/scenes/GameScene.ts; `pause.rows` in src/debug/api.ts per contracts/debug-api.md
- [x] T030 [US2] Tests in tests/ui/pauseLayout.test.ts (US2 scenario 1, SC-005): Bolt, Pulse and Tight Spring give Bolt's row `partnerHeld` true and Pulse's false; a build of 6 weapons and 6 passives fits at 1280×720, 390×844, 844×390 and 640×280 by spec 010's rules ("+n more" allowed); a fused row shows "MAX"

**Checkpoint (slice 2 PR, with Phase 3)**: quickstart A1, A3, B3 for Forkwire, Quakeblock and Scatterskim, and B4.

---

## Phase 6: User Story 3 — balance, frame rate and docs (P1; slice 4, last)

**Goal**: every fused form is 40% to 80% above its level 8 weapon in its role, within the band of the nine; spec 008's full-lab band and spec 009 FR-008 still hold; the README tells players about fusions.

**Independent Test**: tests/lab/fusions.test.ts; `pnpm balance`; quickstart.md A4, B5.

- [x] T031 [US3] Run the full `pnpm balance` before any tuning and save the per-hero table, band, spread and fused bench rows for the PR description
- [x] T032 [US3] Create tests/lab/fusions.test.ts pinning FR-007 (a) (margin 1.4 to 1.8 against 1 dummy for Rivetstorm and Entourage, against 30 for the other seven) and (b) (each fused form against 30 dummies within 75% to 125% of the nine's median)
- [x] T033 [US3] Tune only `FUSED_STATS` rows in src/core/items.ts (damage per hit, cadence and the behaviour's own numbers; never base weapon or passive numbers; same kinds of stats as each row's base, spec 009 FR-003) until T032 passes; update the numbers in the fused rule tests
- [x] T034 [US3] Run the full `pnpm balance` after tuning: restore spec 008's band and spec 009 FR-008 (d)'s spread through the fused rows only; re-check `tests/lab/kills-*.test.ts`, `BAND_SEEDS` in tests/lab/kills.ts (re-pick by spec 008 research R11's rule only if a seed fails) and tests/core/balance.test.ts; if the targets cannot all be met that way, escalate to the Coordinator with the lab report (FR-007)
- [ ] T035 Web QA frame measure per quickstart.md B5; if it fails, lower the caps of research.md R12 within the spec and re-run
- [x] T036 [P] (visible) Update README.md: fusions in "How to play", the nine partner pairs and fused forms in the heroes and items section, the Roadmap moving #46 from Next to Done (FR-006)
- [x] T037 [P] Update CLAUDE.md: add `specs/018-fusions/contracts/debug-api.md` and `specs/018-fusions/contracts/lab-cli.md` to the contract lists, mention fused forms in `?build=`, `pause.rows` and `drawn().weaponKeys`

**Checkpoint (slice 4 PR)**: quickstart A1, A4, B5; the PR pastes before and after tables.

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (slice 1) block everything else.
- Phases 3 and 4 (slices 2 and 3) depend on slice 1; they touch different weapon modules but share src/core/fusions.ts, src/scenes/GameScene.ts and src/assets/manifest.ts, so run them one after the other or rebase the second.
- Phase 5 depends on slice 1 only; it ships in slice 2 with Phase 3 and can be built in parallel with it (it touches pauseLayout, text and the pause drawing).
- Phase 6 (slice 4) depends on all of them.

### Parallel examples

- Slice 1: T009, T010 (different test files and functions), then T011, T012 in parallel after T008.
- Slice 2: T017, T018, T019 in parallel.
- Slice 3: T023, T024, T025 in parallel.
- Slice 2: T028 to T030 in parallel with T017 to T019.
- Slice 4: T036, T037 in parallel with T031 to T034.

## Implementation Strategy

MVP is slice 1: the fusion path end to end with three fused forms. Slices 2 and 3 add the rest, slice 2 also the planning aid; slice 4 tunes and documents. Each slice is a PR with green CI; balance tables and pins come only in slice 4.
