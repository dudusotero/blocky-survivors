# Implementation Plan: Three more weapons for the build (part 2)

**Branch**: `012-s1` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/012-new-weapons-2/spec.md` (GitHub issue #45), building on `specs/008-balance-lab/`, `specs/009-build-slots/` and `specs/011-new-weapons-1/`

## Summary

Swath (a wide, short swipe along the facing), Emberstep (burning floor tiles laid under the hero) and Tagalong (drones that zap the toughest enemy in range) join the build as weapons 7 to 9, open to every hero, each with 8 levels. They follow spec 011's pattern: one core module per weapon stepped from the exhaustive switch of `fireWeapons`, its state as plain data on its weapon slot (`swipe`, `embers`, `volley`), passives through the existing stat helpers, one snapshot summary each, the pulse sound gets the 100 ms gap, and the lab benches each weapon held by Dash alone. Each weapon slice tunes its own table so the CI pins of FR-006 (a) to (c) hold with nine weapons; a last slice restores spec 008's full-lab band, runs the six-weapon checks and updates the README.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests per weapon rule, offers and stats, the pulse gap, render helpers, the snapshot and flags; CI balance pins in `tests/lab/`; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab in Node only

**Project Type**: static single-page browser game plus the dev-only lab

**Performance Goals**: SC-005 (median frame ≤ 18 ms, none > 50 ms at 4× CPU throttling with six weapons and 100 enemies); per tick and player at most 3 bars × 100 enemies, 100 tiles × 100 enemies on a burn tick (10,000 overlap tests, one tick in 20 or more) and 4 drones × 100 enemies; CI bench grows from 48 to 72 weapon rows (about 13 s more, Code Reviewer's measure)

**Constraints**: core rules only in `src/core/` with `+ − × /`, `Math.sqrt`, `Math.floor`, `turnCosSin` and no generator draws (constitution III); strings in `src/ui/text.ts`; visual keys in `src/assets/manifest.ts`; no rule depends on screen size; the lab stays out of the bundle

**Scale/Scope**: new `src/core/{swath,emberstep,tagalong}.ts`; changes in `src/core/{types,balance,items,stats,offers,combat,weapons}.ts`, `src/audio/select.ts`, `src/ui/text.ts`, `src/assets/manifest.ts`, `src/render/visuals.ts`, `src/scenes/GameScene.ts`, `lab/report.ts`, tests, CLAUDE.md, README.md; enemy and wave numbers in `src/core/{balance,waves}.ts` only if slice 4 needs them for the band

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md), lab in [contracts/lab-cli.md](./contracts/lab-cli.md).

1. **State on the slot** (R1): `WeaponSlot` gains `swipe`, `embers` (`EmberTile[]`, since `Tile` is Skimmer's) and `volley`, all in slice 1, so `PINNED` is re-pinned once (R11).
2. **Dispatch and timers** (R2): new cases in the exhaustive switches of `fireWeapons`, `weaponSummary` and `startTimer`; Swath and Emberstep's burns run on schedule like Pulse, Tagalong waits at 0 without a candidate like Bolt; a weapon taken mid-run starts at its interval.
3. **Swath** (R3): unit facing by `Math.sqrt`, extra bars by `turnCosSin(i × TURN / n)`, hit test with dot and cross products on the rectangle grown by the enemy's half size; each enemy once per swipe; `hits` holds ids.
4. **Emberstep** (R4): in-tick order expire, lay, burn, so a standing hero never loses a burn; at most 100 tiles, oldest removed first; one burn per enemy however many tiles it stands on.
5. **Tagalong** (R5): drones 40 units from the centre starting straight up; fires when any drone has a candidate, a drone without one does not shoot; toughest-first with total ties, distinct targets within a volley, shots resolved in drone order.
6. **Sound** (R7): `KEY_MIN_GAPS['sound.pulse'] = 0.1`.
7. **Text and looks** (R8, R9): generic Wide Grid and Spare Parts descriptions so they fit a phone card; ember tiles drawn under enemies by creation order; render helpers pure and tested.
8. **Lab** (R10): `WEAPON_ROLE.tagalong = 'single'`; target (b)'s single band checks every single-role weapon; one `levels-<weapon>.test.ts` per new weapon.
9. **Tuning** (R12, R13): each weapon slice tunes its own table to (a) to (c) with the bench; slice 4 runs the full lab before and after and restores spec 008's band, first through the new tables, then through enemy and wave numbers (never a rhythm or constant fixed by an earlier spec); CI band seeds and the idle test are re-checked in every slice.

### Spec review notes (PR #71)

The Code Reviewer's seven non-blocking notes on [PR #71](https://github.com/dudusotero/blocky-survivors/pull/71#pullrequestreview-6265503372), each verified against the spec and `main` and resolved:

1. **Swath level 3 equals level 2** (width 90 → 110 crosses no ring of the packed bench dummies): confirmed by the bench's dummy layout (`createBench` places dummies on rings, `src/core/bench.ts`). Research R12: width steps of about +40 at levels 3, 5 and 7; tuned in the Swath slice (task T016) and pinned by `tests/lab/levels-swath.test.ts` (target c).
2. **Swath level 8 above (a)** (236.6 against 30, about 1.6 × a median near 144): R12 aims level 8 damage near 5; same task T016, pinned by `tests/lab/targets.test.ts`.
3. **Emberstep level 4 → 5 rises by only 0.03**: R12 takes a +8 half-side step at level 5 (28 → 36) so (c) does not hang on the in-tick order; tuned in task T027.
4. **FR-003 in-tick order and Tagalong's range**: Emberstep's order is fixed as expire, lay, burn (R4) and tested in T025; Tagalong fires when an enemy is in range of any drone and a drone with no enemy in its range does not shoot (R5), tested in T034; FR-003's wording is tightened in this branch.
5. **Pins not listed in the spec** (`tests/core/balance.test.ts` idle test, `BAND_SEEDS` in `tests/lab/kills.ts`): confirmed (nine weapons put new cards in the idle hero's offers). R13: every slice keeps both green and re-picks the band seeds by spec 008's rule if a new card breaks one (tasks T017, T028, T038); slice 4 re-checks both after band tuning (T041).
6. **Swath level 1 defeats a Cube** (damage 2.0 equals a Cube's health): R3 note; the US2 test expects the Cube ahead defeated and checks the damage on a Slab (T014).
7. **`lastSwipe.hits` and the Web QA hint**: `hits` is the ids of the enemies hit (R3, data-model.md, contracts/debug-api.md; FR-008's wording is tightened in this branch); quickstart B2 and B3 step one tick at a time until `lastSwipe.tick` is within the last 10 ticks before the screenshot (R14).

### Spec wording fixes in this branch

- FR-003 (Tagalong): "when its timer reaches 0 and an enemy is in range of any drone … a drone with no enemy in its range does not shoot" (note 4).
- FR-006: if spec 008's band (d) cannot be met by the three tables, enemy and wave numbers may also be tuned, as spec 011 slice 4 did under the owner's decision, never a rhythm or constant fixed by an earlier spec (Coordinator's dispatch for #45; R13).
- FR-008: `hits` is "the ids of the enemies it hit"; each Tagalong shot's target also gives its centre `x, y` (note 7, R9).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, option, passive or dependency; three weapons through the existing build and cards. |
| II. Original content | PASS | Names, rules, numbers, flat-shape looks and text are original; genre conventions only (spec Assumptions). |
| III. Deterministic core | PASS | All rules in `src/core/`; integer facing, `Math.sqrt`, `turnCosSin`, no generator draws; total tie orders; state plain data in the hash; target square, not the screen; cross-browser hash checked in B5. |
| IV. Spec-driven factory | PASS | Issue #45, spec merged (#71); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests per rule and scenario; CI pins for FR-006; every visible slice carries Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus core rule tests; QA once per scenario; no tests for "Later" items. |
| VII. Desktop and touch | PASS | No new input; Swath aims by movement on keyboard and joystick alike; looks ≥ 3 px; work per tick bounded by the caps; SC-005 measured at 390×844. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/012-new-weapons-2/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI, lab and Web QA guide)
├── contracts/
│   ├── debug-api.md     # new weapon summaries, sound.pulse gap, ?build= names
│   └── lab-cli.md       # bench rows for nine weapons, single role for Tagalong, --pick names
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── swath.ts       # NEW: fireSwath, swathSummary
├── emberstep.ts   # NEW: fireEmberstep (expire, lay, burn), emberstepSummary
├── tagalong.ts    # NEW: fireTagalong (spots, choice, volley), tagalongSummary
├── types.ts       # WeaponKind, WeaponSlot.swipe/embers/volley, SwathSwipe, EmberTile, TagalongVolley
├── balance.ts     # reach, caps, burn interval, drone radius (enemy numbers only if slice 4 needs them)
├── items.ts       # WEAPON_KINDS, rows and tables, stat keys, levelAdditions
├── stats.ts       # derived stats of the new weapons
├── offers.ts      # startWeapon/giveItem new fields, startTimer cases
├── combat.ts      # fireWeapons cases; clear embers when the holder falls
└── weapons.ts     # weaponSummary cases
src/audio/select.ts        # pulse gap
src/ui/text.ts             # names, descriptions, stat texts, Wide Grid, Spare Parts
src/assets/manifest.ts, src/render/visuals.ts, src/scenes/GameScene.ts   # icons, bars, tiles, drones, tracers
lab/report.ts              # WEAPON_ROLE, single-role (b)
tests/core, tests/render, tests/ui, tests/audio, tests/debug, tests/lab
README.md, CLAUDE.md       # slice 4
```

**Structure Decision**: single project as in earlier features; one core module per new weapon keeps `combat.ts` and `weapons.ts` at their size.

## Slices

Suggested split; tasks.md gives the task IDs, tiers and dependencies. Each weapon slice delivers one weapon end to end (rule, card, look, snapshot, its own tuning), so no slice shows something unusable and the CI pins hold in every slice; the full-lab band, the nine-weapon checks and the docs come last.

| Slice | Content | Visible to the player | Web QA |
|---|---|---|---|
| 1. Foundations and Swath | Shared changes, US1 and US2 for Swath | Yes (`ui`) | B1, B2, B6 |
| 2. Emberstep | US1 and US3 for Emberstep, pulse gap | Yes (`ui`) | B1, B2, B6 |
| 3. Tagalong | US1 and US4 for Tagalong, single role | Yes (`ui`) | B1, B2, B6 |
| 4. Balance, full build and docs | US5 band, US6, README, CLAUDE.md | Yes (`ui`): tuned numbers, three-weapon checks | B3, B4, B5, B6 |

## Verification

- Unit: each weapon's rule (SC-002), offers and levels (SC-001), pulse gap and determinism (SC-006).
- CI balance: (a), (b), (c) pins for nine weapons; spec 008's kill band; spec 001 SC-003's idle test.
- Lab: each weapon slice's bench rows; before and after full-lab tables in slice 4; targets, band and spread lines PASS.
- Web QA: [quickstart.md](./quickstart.md) B1 to B6.

## Complexity Tracking

None.
