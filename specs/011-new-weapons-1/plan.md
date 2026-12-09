# Implementation Plan: Three new weapons for the build (part 1)

**Branch**: `011-plan` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-new-weapons-1/spec.md` (GitHub issue #44), building on `specs/008-balance-lab/` and `specs/009-build-slots/`

## Summary

Hopwire (a chain through a group), Stamper (blocks that fall on random enemies in the target square) and Skimmer (tiles thrown along the facing that come back) join the build as weapons 4 to 6, open to every hero, each with 8 levels. Each weapon lives in its own core module stepped from `fireWeapons` by an exhaustive switch; its in-flight state (last strike, falling blocks, tiles) sits as plain data on its weapon slot, and each player gains a `facing` from its input commands. Passives apply through the existing stat helpers, the fire sound gets the hit sound's 100 ms gap, the snapshot gains one summary per new weapon, and the lab benches the new weapons held by Dash without his Bolt. A final balance slice pins FR-006 for six weapons in CI and tunes only the three new tables.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests per weapon rule, offers and stats, the sound gap, render helpers, the snapshot and flags; CI balance pins in `tests/lab/`; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab in Node only

**Project Type**: static single-page browser game plus the dev-only lab

**Performance Goals**: SC-005 (median frame ≤ 18 ms, none > 50 ms at 4× CPU throttling with six weapons at level 8 and 100 enemies); per tick and player at most 14 chain hits, a few dozen falling blocks and 8 tiles (each alive ≤ 180 ticks) against ≤ 100 enemies; CI balance tests stay within a few minutes (bench grows from 72 to 144 runs of 1800 ticks, split over test files)

**Constraints**: core rules only in `src/core/` with `+ − × /`, `Math.sqrt`, `Math.floor`, `turnCosSin` and the seeded generator (constitution III); strings in `src/ui/text.ts`; visual keys in `src/assets/manifest.ts`; no rule depends on screen size; the lab stays out of the bundle

**Scale/Scope**: new `src/core/{hopwire,stamper,skimmer}.ts`; changes in `src/core/{types,balance,items,stats,offers,combat,weapons,run,bench}.ts`, `src/audio/select.ts`, `src/ui/text.ts`, `src/assets/manifest.ts`, `src/render/visuals.ts`, `src/scenes/GameScene.ts`, `src/debug/{api,flags}.ts`, `lab/{bench,report,main}.ts`, tests, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md), lab in [contracts/lab-cli.md](./contracts/lab-cli.md).

1. **State on the slot** (R1): `WeaponSlot` gains `strike`, `blocks`, `tiles` (null or empty for other weapons), all added in slice 1; `Player.facing` comes with Skimmer.
2. **Exhaustive dispatch** (R2): `fireWeapons` and `weaponSummary` switch on the kind with a `never` check (today anything that is not Bolt or Pulse runs as Satellites); one module per new weapon.
3. **Timers** (R3): Hopwire and Stamper wait at 0 without a target like Bolt; Skimmer throws on schedule like Pulse; a weapon taken mid-run starts at its interval; Stamper's 24-tick fall is never shortened.
4. **Rules** (R4 to R6): Hopwire nearest-first chain with jump range and ties to the lowest id; Stamper partial Fisher–Yates draw on `state.rng` among enemies in the target square, blocks land after 24 ticks on the mark; Skimmer from the integer facing normalised with `Math.sqrt`, spread by `turnCosSin(i × TURN / n)`, out 180 and back to the holder's current centre, one hit per enemy per way, at most 180 ticks.
5. **Sound** (R7): `KEY_MIN_GAPS['sound.fire'] = 0.1`.
6. **Text** (R8): NEW cards of weapons no hero owns read `WEAPON_TEXT[item].description`; Spare Parts' description grows with each weapon slice.
7. **Lab** (R9): `createBench` gains `heroWeapon: false`; `benchDps` holds a weapon no hero owns with Dash alone; a `WEAPON_ROLE` map replaces the hard-coded weapon lists of target (b).
8. **Hash** (R10): new fields enter the hash automatically; `PINNED` in `tests/core/bench.test.ts` is re-pinned in slices 1 and 3.
9. **Tuning** (R11): level 8 of each new weapon aimed at 130 to 155 against 30 dummies and 4 to 12 against 1; Stamper tuned through blocks and impact half side before damage; Skimmer through damage or tiles.

### Spec review notes (PR #70)

The Code Reviewer's four non-blocking notes on [PR #70](https://github.com/dudusotero/blocky-survivors/pull/70#pullrequestreview-6265174638), each verified against the spec and `main` and resolved:

1. **SC-005 leaves Dash's Bolt at level 1**: confirmed (`giveItem` sets the level of a held item, and the spec's URL has no `bolt:8`). The quickstart B4 URL adds `bolt:8`, and the spec's SC-005 URL is corrected in this branch (wording fix riding with the docs). B4 notes that 100 enemies take about 29,000 to 33,000 ticks and uses `step(6000)` then `step(600)` (research.md R12).
2. **SC-004's crowd and 60-tick window**: confirmed (Hopwire and Stamper wait at 0 without a target; three crowd weapons at level 8 keep the target square nearly empty). Web QA steps to 7200, then in 60-tick steps for at most 600 ticks until each of `lastStrike`, `falling` and `active` has been seen; SC-004's wording is updated in this branch (research.md R12, quickstart B3).
3. **Level-8 starting numbers of Stamper and Skimmer**: confirmed against the spec's tables (Stamper ≈ 265 and Skimmer ≈ 252 against 30 dummies by the review's estimate, ≈ 1.8 × the median). research.md R11 gives the tuning targets (130 to 155 against 30, 4 to 12 against 1), the median window [125.8, 158.4], and the levers: Stamper through blocks per drop and impact half side before damage, Skimmer through damage per hit or tiles. Tuning is task T030 in the balance slice; FR-001 already allows changing any number of a level.
4. **Hash reason**: confirmed (`hashState` is `JSON.stringify` of the whole state; `drawCards` always draws three and the first card comes from level cards). The spec's bullet is reworded in this branch to name `facing` and the new weapon state; tasks T005 and T019 re-pin `PINNED` in `tests/core/bench.test.ts` (research.md R10).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, option or dependency; three weapons through the existing build and cards. |
| II. Original content | PASS | Names, rules, numbers, flat-shape looks and text are original; genre conventions only (spec Assumptions). |
| III. Deterministic core | PASS | All rules in `src/core/`; integer facing, `Math.sqrt`, `turnCosSin` and the seeded generator only; state plain data in the hash; target square, not the screen, decides "in view"; cross-browser hash checked in B5. |
| IV. Spec-driven factory | PASS | Issue #44, spec merged (#70); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests per rule and scenario; CI pins for FR-006; every visible slice carries Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus core rule tests; QA once per scenario; no tests for "Later" items. |
| VII. Desktop and touch | PASS | No new input; Skimmer aims by movement on keyboard and joystick alike; looks ≥ 3 px; work per tick bounded by the caps and the 3-second tile life; SC-005 measured at 390×844. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/011-new-weapons-1/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI, lab and Web QA guide)
├── contracts/
│   ├── debug-api.md     # facing, new weapon summaries, sound.fire gap, ?build= names
│   └── lab-cli.md       # bench rows for six weapons, holder, targets line, --pick names
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── hopwire.ts     # NEW: fireHopwire, hopwireSummary
├── stamper.ts     # NEW: fireStamper (draw, falling blocks, landing), stamperSummary
├── skimmer.ts     # NEW: fireSkimmer (throw, flight, return), skimmerSummary
├── types.ts       # WeaponKind, WeaponSlot.strike/blocks/tiles, Player.facing
├── balance.ts     # caps, fall ticks, reach, tile half, tile life
├── items.ts       # WEAPON_KINDS, rows and tables, stat keys, levelAdditions
├── stats.ts       # derived stats of the new weapons
├── offers.ts      # startWeapon: new fields, mid-run timer
├── combat.ts      # fireWeapons exhaustive switch; inTargetSquare exported
├── weapons.ts     # weaponSummary exhaustive switch
├── run.ts         # facing from input
└── bench.ts       # heroWeapon option
src/audio/select.ts        # fire gap
src/ui/text.ts             # names, descriptions, stat texts, Spare Parts
src/assets/manifest.ts, src/render/visuals.ts, src/scenes/GameScene.ts   # icons, links, shadows, blocks, tiles
src/debug/api.ts           # facing; summaries come through weaponSummary
lab/bench.ts, lab/report.ts, lab/main.ts
tests/core, tests/render, tests/ui, tests/audio, tests/debug, tests/lab
```

**Structure Decision**: single project as in earlier features; one core module per new weapon keeps `combat.ts` and `weapons.ts` at their size.

## Slices

Suggested split; tasks.md gives the task IDs, tiers and dependencies. Each weapon slice delivers one weapon end to end (rule, card, look, snapshot), so no slice shows something unusable; balance and the six-weapon checks come last.

| Slice | Content | Visible to the player | Web QA |
|---|---|---|---|
| 1. Foundations and Hopwire | Shared changes, US1 for Hopwire, US2 | Yes (`ui`) | B1, B2, B6 |
| 2. Stamper | US1 for Stamper, US3 | Yes (`ui`) | B1, B2, B6 |
| 3. Skimmer and facing | US1 for Skimmer, US4 | Yes (`ui`) | B1, B2, B6 |
| 4. Balance and full build | US5, US6, polish | Yes (`ui`): tuned card numbers, six-weapon checks | B3, B4, B5, B6 |

## Verification

- Unit: each weapon's rule (SC-002), offers and levels (SC-001), fire gap and determinism (SC-006).
- CI balance: (a), (b), (c) pins for six weapons; spec 008's kill band.
- Lab: before and after tables in the balance slice; targets, band and spread lines PASS.
- Web QA: [quickstart.md](./quickstart.md) B1 to B6.

## Complexity Tracking

None.
