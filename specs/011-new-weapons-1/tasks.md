---
description: "Task list for three new weapons for the build (part 1)"
---

# Tasks: Three new weapons for the build (part 1)

**Input**: Design documents from `specs/011-new-weapons-1/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (constitution III) and one test per acceptance scenario (constitution VI): each weapon's rule and passives (SC-002), offers and levels (SC-001), the fire gap and determinism (SC-006), the CI pins of FR-006 (SC-003). Rendering, frame rate and the cross-browser hash are checked once by Web QA per [quickstart.md](./quickstart.md) B. No tests for cases under Later.

**Player-visible tasks** are marked **(visible)**: they change cards, the HUD or what the weapons draw; their slice carries the `ui` label and Web QA.

**Organization**: four slices, one PR each, in dependency order; the plan docs ship in slice 1's PR. Each weapon slice delivers its weapon end to end (rule, stats, card text, look, snapshot), so no interim slice shows a card for a weapon that does nothing. Every slice keeps CI green, including spec 008's kill band (`tests/lab/kills-*.test.ts`); spec 008's full-lab band (FR-006 (d)) is deferred to slice 4 by the owner's decision of 2026-12-09 (FR-006): slices 1 to 3 paste the band but need not pass it, and slice 4 restores it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 take and level, US2 Hopwire, US3 Stamper, US4 Skimmer, US5 balance, US6 readable and smooth)

---

## Phase 1: Foundational — shared changes for the new weapons (blocking; slice 1)

**Goal**: the build can hold weapons beyond the three of spec 009 without falling through to Satellites, new weapons have their own text source, the fire sound is rate-limited, and the bench can hold a weapon no hero owns.

- [x] T001 Add the slot state of data-model.md to src/core/types.ts (data-model.md WeaponSlot.strike, WeaponSlot.blocks, WeaponSlot.tiles, with the `HopwireStrike`, `FallingBlock` and `Tile` types) and initialise them (`null`, `[]`, `[]`) for every weapon in `startWeapon` in src/core/offers.ts; a weapon given by `giveItem` during a run (not the hero's starting weapon) starts with its timer at its level's ticks when no hero starts with that weapon (research.md R3)
- [x] T002 Replace the if/else chains in `fireWeapons` (src/core/combat.ts) and `weaponSummary` (src/core/weapons.ts) with switches on `slot.item` ending in a `never` check (research.md R2); export `inTargetSquare` from src/core/combat.ts for the new modules
- [x] T003 [P] Add an optional `description` to `WEAPON_TEXT` in src/ui/text.ts and make `cardText` use it for a NEW card of a weapon no hero starts with, keeping the hero's weapon line for Bolt, Pulse and Satellites (research.md R8); test in tests/ui/text.test.ts
- [x] T004 [P] Add `'sound.fire': 0.1` to `KEY_MIN_GAPS` in src/audio/select.ts (research.md R7); test in tests/audio/select.test.ts that fire and hit events every tick for 5 s start at most 10 of each in any 60 consecutive ticks (SC-006 unit part)
- [x] T005 Add the `heroWeapon` option to `createBench` in src/core/bench.ts; in lab/bench.ts hold a weapon no hero starts with by Dash with `heroWeapon: false`; add `WEAPON_ROLE` to lab/report.ts and use it in `targetsLine` and tests/lab/targets.test.ts instead of the hard-coded `['pulse', 'satellites']`, with (a) over `WEAPON_KINDS` (research.md R9); re-pin `PINNED` in tests/core/bench.test.ts with a comment naming the new slot fields (research.md R10)

**Checkpoint**: `pnpm test` passes with the same three weapons; Bolt alone fires as before apart from the fire sound gap.

---

## Phase 2: User Stories 1 and 2 — Hopwire (P1; slice 1)

**Goal**: any hero can take Hopwire from a NEW card and level it to 8; it chains through a group, drawn as bright links.

**Independent Test**: tests/core/hopwire.test.ts; quickstart.md B1, B2 for Hopwire.

- [x] T006 [US2] Add Hopwire to src/core/items.ts (`'hopwire'` appended to `WEAPON_KINDS`, `HopwireRow` per data-model.md Item tables, the spec's level table, stat keys `hits` and `jump`, `levelAdditions`), `MAX_HOPWIRE_HITS` to src/core/balance.ts, and `hopwireHits`, `hopwireDamage`, `hopwireTicks`, `hopwireJump` to src/core/stats.ts (data-model.md Derived stats)
- [x] T007 [US2] Create src/core/hopwire.ts: `fireHopwire(state, player, slot)` per research.md R4 (waits at 0 without a target, nearest-first chain within jump range, ties to the lowest id, jumps on from a defeated enemy's centre, one `fire` per strike, `hit` or `defeat` per enemy, sets data-model.md WeaponSlot.strike with data-model.md HopwireStrike.tick and HopwireStrike.points) and `hopwireSummary` per contracts/debug-api.md; wire both into the switches of T002
- [x] T008 [P] [US2] Tests in tests/core/hopwire.test.ts: US2 scenario 1 (5 enemies, level 1 → 3 hits in order, level 1 damage), early end when no enemy is in jump range, waits at 0 without a target, jump on from a defeated enemy, events, and each passive of FR-004 (Hard Edge damage, Tight Spring and Orbit ticks floored once, Wide Grid jump, Spare Parts hits capped at 14)
- [x] T009 [P] [US1] Tests in tests/core/offers.test.ts and tests/core/stats.test.ts for Hopwire (SC-001, US1 scenarios 1 and 2): NEW card eligible for each hero while a weapon slot is free; taking it puts it at level 1 in the next free slot with its timer at its interval and it acts from the next tick; each level 1 to 8 has its table's numbers and card addition text
- [x] T010 [P] [US2] (visible) Add `icon.hopwire` and `weapon.hopwireLink` to src/assets/manifest.ts (flat shapes, ≥ 3 px, own color; data-model.md Visual keys); a pure `hopwireLinks(summary, tick)` helper in src/render/visuals.ts (links shown for 12 ticks after `lastStrike.tick`) with a test in tests/render/hopwire.test.ts; draw the links per player in src/scenes/GameScene.ts with a pool sized for 14 links
- [x] T011 [P] [US1] (visible) Add Hopwire's name, description ("A spark leaps from enemy to enemy") and the `hits` and `jump` stat texts to src/ui/text.ts; Spare Parts' description becomes "One more Bolt, satellite and hop." (research.md R8); check the card fits in tests/ui/offerLayout.test.ts at 390×844
- [x] T012 [US1] Tests in tests/debug/api.test.ts and tests/debug/flags.test.ts: `?build=hopwire:3` gives Hopwire at level 3, the snapshot's `weapons` holds the Hopwire summary of contracts/debug-api.md; in tests/core/determinism.test.ts a seeded run with Hopwire plays the same hash twice

**Checkpoint (slice 1 PR)**: quickstart A and B1, B2, B6 for Hopwire.

---

## Phase 3: User Stories 1 and 3 — Stamper (P1; slice 2)

**Goal**: any hero can take and level Stamper; blocks fall on random enemies in view after a shadow.

**Independent Test**: tests/core/stamper.test.ts; quickstart.md B1, B2 for Stamper.

- [x] T013 [US3] Add Stamper to src/core/items.ts (`'stamper'` in `WEAPON_KINDS`, `StamperRow`, the spec's table, stat keys `blocks` and `impact`), `MAX_STAMPER_BLOCKS` and `STAMPER_FALL_TICKS` to src/core/balance.ts, and `stamperBlocks`, `stamperHalf`, `stamperDamage`, `stamperTicks` to src/core/stats.ts (data-model.md Derived stats)
- [x] T014 [US3] Create src/core/stamper.ts: `fireStamper(state, player, slot)` per research.md R5 (land existing blocks first, then the timer; partial Fisher–Yates draw on `state.rng` among enemies whose centre is in the target square; data-model.md WeaponSlot.blocks with data-model.md FallingBlock.x, FallingBlock.y and FallingBlock.landsIn; one `fire` per drop; landing hits every overlapping enemy once) and `stamperSummary`; wire into the switches
- [x] T015 [P] [US3] Tests in tests/core/stamper.test.ts: US3 scenario 1 (level 2, 10 enemies → 2 different enemies from the seed, 24-tick fall, every overlapping enemy hit once, same seed same choices), an enemy that walked away is missed, a block still lands after its enemy is defeated, fewer enemies than blocks, waits at 0 without a target, and each passive of FR-004 (fall time not shortened, Wide Grid half side, Spare Parts blocks capped at 8)
- [x] T016 [P] [US1] Tests in tests/core/offers.test.ts and tests/core/stats.test.ts for Stamper (SC-001): NEW card for each hero, next free slot at level 1, levels 1 to 8 with their numbers and card text
- [x] T017 [P] [US3] (visible) Add `icon.stamper`, `weapon.stamperShadow`, `weapon.stamperBlock` and `effect.stamperImpact` to src/assets/manifest.ts; pure helpers in src/render/visuals.ts for the block's size as it falls (shrinking to the impact size) and the impact flash, tested in tests/render/stamper.test.ts; draw shadows, blocks and flashes in src/scenes/GameScene.ts with pools
- [x] T018 [US1] (visible) Add Stamper's name, description ("Blocks drop on enemies around you") and stat texts to src/ui/text.ts; Spare Parts' description becomes "One more Bolt, satellite, hop and block."; snapshot test of the Stamper summary in tests/debug/api.test.ts and a determinism case with Stamper in tests/core/determinism.test.ts

**Checkpoint (slice 2 PR)**: quickstart A and B1, B2, B6 for Stamper.

---

## Phase 4: User Stories 1 and 4 — Skimmer and facing (P1; slice 3)

**Goal**: any hero can take and level Skimmer; tiles fly along the facing and come back.

**Independent Test**: tests/core/skimmer.test.ts; quickstart.md B1, B2 for Skimmer.

- [x] T019 [US4] Add data-model.md Player.facing to src/core/types.ts, set it to `{ x: 1, y: 0 }` in `createRun` and from every command with a non-zero move in `movePlayers` (src/core/run.ts); expose `facing` on each player in src/debug/api.ts; re-pin `PINNED` in tests/core/bench.test.ts with a comment naming `facing` (research.md R10)
- [x] T020 [US4] Add Skimmer to src/core/items.ts (`'skimmer'` in `WEAPON_KINDS`, `SkimmerRow`, the spec's table, stat keys `tiles` and `speed`), `MAX_SKIMMER_TILES`, `SKIMMER_REACH`, `SKIMMER_HALF`, `SKIMMER_LIFE_TICKS` to src/core/balance.ts, and `skimmerTiles`, `skimmerHalf`, `skimmerDamage`, `skimmerTicks`, `skimmerSpeed` to src/core/stats.ts
- [x] T021 [US4] Create src/core/skimmer.ts: `fireSkimmer(state, player, slot)` per research.md R6 (move tiles, then the timer; unit direction with `Math.sqrt`, spread with `turnCosSin(i × TURN / n)`; data-model.md Tile.x, Tile.y, Tile.dx, Tile.dy, Tile.travelled, Tile.back, Tile.age and Tile.hit in data-model.md WeaponSlot.tiles; turn at 180, return to the holder's current centre, one hit per enemy per way, removed at 180 ticks or when the holder falls; one `fire` per throw) and `skimmerSummary`; wire into the switches
- [x] T022 [P] [US4] Tests in tests/core/skimmer.test.ts: US4 scenario 1 (hero moved right then stands still, one enemy ahead, hit once out and once back, tile disappears at the hero), facing kept while still, spread for 2 tiles (ahead and behind) and 4 (a cross), return to a moving holder, 3-second limit, holder falls, and each passive of FR-004 (Wide Grid tile size, Spare Parts tiles capped at 8, Tight Spring and Orbit ticks)
- [x] T023 [P] [US1] Tests in tests/core/offers.test.ts and tests/core/stats.test.ts for Skimmer (SC-001): NEW card for each hero, levels 1 to 8 with numbers and card text; with all six weapons owned no NEW weapon card is drawn
- [x] T024 [P] [US4] (visible) Add `icon.skimmer` and `weapon.skimmerTile` (20 px) to src/assets/manifest.ts and draw tiles per player in src/scenes/GameScene.ts with a pool per player (16, two throws of 8: tiles of two throws can be in flight at once with Tight Spring), interpolated between ticks like Bolts
- [x] T025 [US1] (visible) Add Skimmer's name, description ("A tile flies where you move and comes back") and stat texts to src/ui/text.ts; Spare Parts' description becomes "One more Bolt, satellite, hop, block and tile." and still fits a card at 390×844 (tests/ui/offerLayout.test.ts); snapshot tests of the Skimmer summary and `facing` in tests/debug/api.test.ts; a determinism case with Skimmer and movement in tests/core/determinism.test.ts

**Checkpoint (slice 3 PR)**: quickstart A and B1, B2 (with the facing check), B6 for Skimmer.

---

## Phase 5: User Story 5 — Balanced with the lab (P1; slice 4)

**Goal**: FR-006 (a) to (d) hold for six weapons and are pinned in CI.

**Independent Test**: `pnpm balance` and the CI pins.

- [ ] T026 [US5] Run the full `pnpm balance` on the slice's base and save it as the "before" report
- [ ] T027 [P] [US5] Create tests/lab/levels-hopwire.test.ts, tests/lab/levels-stamper.test.ts and tests/lab/levels-skimmer.test.ts with `expectLevelsRise` from tests/lab/levels.ts (target c)
- [ ] T028 [P] [US5] Confirm tests/lab/targets.test.ts pins (a) over the six weapons and (b) with the crowd band for every crowd-role weapon; add the new names to the `--pick` test in tests/lab/play.test.ts or tests/lab/report.test.ts and check `lab/main.ts` accepts them (contracts/lab-cli.md)
- [ ] T029 [US5] Tune only the numbers of the three new tables in src/core/items.ts per research.md R11 (level 8 toward 130–155 against 30 dummies and 4–12 against 1; Stamper through blocks and impact half side before damage; Skimmer through damage or tiles; every level a gain; each level's stat kind kept) until the `Targets`, band and spread lines read PASS and T027–T028 pass; to restore spec 008's band, T029 may also tune enemy and wave numbers (owner decision in FR-006), checking that earlier specs' criteria still hold (spec 001 SC-003 idle deaths); if they cannot all be met, escalate to the Coordinator with the report (FR-006)
- [ ] T030 [US5] (visible) Update card text (including Wide Grid's description, which should mention Hopwire's jump like Spare Parts) and stat values in tests/ui/text.test.ts, tests/core/stats.test.ts and the weapon tests for the tuned numbers; run the full `pnpm balance` again as the "after" report

**Checkpoint**: FR-006 met; before and after tables ready for the PR.

---

## Phase 6: User Story 6 and polish (P2; slice 4)

- [ ] T031 [P] Update CLAUDE.md's debug section: `facing`, the new weapon summaries, `sound.fire` in `minGap`, and `specs/011-new-weapons-1/contracts/debug-api.md`; add `specs/011-new-weapons-1/contracts/lab-cli.md` to the lab options line
- [ ] T032 Run quickstart.md A1 to A3, then lint, typecheck, test, build
- [ ] T033 Open slice 4's PR with the before and after per-hero table and damage bench in the description
- [ ] T034 [US6] Web QA per quickstart.md B3 (SC-004), B4 (SC-005), B5 (SC-006) and B6

---

## Dependencies & Execution Order

- Phase 1 blocks everything; phases 1 and 2 ship together (slice 1).
- Phases 3 and 4 depend on slice 1 only and are independent of each other in logic, but touch the same files (`items.ts`, `stats.ts`, `balance.ts`, `text.ts`, `manifest.ts`, `GameScene.ts`, the two switches), so they run one after the other (slice 2, then slice 3) to avoid merge conflicts.
- Phases 5 and 6 depend on slices 1–3 (all six weapons exist).
- Within a phase: tables and stats → rule → tests, looks and text.

### Parallel opportunities

- Phase 1: T003 and T004 alongside T001–T002.
- Phase 2: T008, T009, T010, T011 after T007.
- Phase 3: T015, T016, T017 after T014.
- Phase 4: T022, T023, T024 after T021.
- Phase 5: T027 and T028 together after T026.

## Implementation Strategy

- MVP: slice 1 (Hopwire end to end with the shared changes).
- Then Stamper (slice 2), Skimmer with facing (slice 3), and balance with the six-weapon checks (slice 4). Each slice keeps CI green.
- Proportionate rigor: one test per acceptance scenario plus core rule tests; Web QA once per scenario.

## Slices

| Slice | Tasks | Risk tier | `ui` and Web QA | Depends on |
|---|---|---|---|---|
| 1. Foundations and Hopwire | T001–T012 (12) | high (game loop, determinism of `src/core`, state hash) | yes: B1, B2, B6 | – |
| 2. Stamper | T013–T018 (6) | high (game loop, seeded generator, collision of impacts) | yes: B1, B2, B6 | Slice 1 |
| 3. Skimmer and facing | T019–T025 (7) | high (input to facing, game loop, collision, hash) | yes: B1, B2, B6 | Slice 1 (after slice 2 to avoid conflicts) |
| 4. Balance and full build | T026–T034 (9) | high (table numbers plus enemy and wave tuning for spec 008's band, owner decision in FR-006; no rule change) | yes: tuned card numbers; B3, B4, B5, B6 | Slices 1–3 |

Slices 2 and 3 are independent in logic and could be built in parallel worktrees, but they edit the same files; run them in sequence unless the Coordinator accepts a rebase. Visible text (names, descriptions, Spare Parts) lands in the slice that makes the weapon work.
