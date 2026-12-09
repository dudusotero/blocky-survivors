# Implementation Plan: Build slots with six weapons and six passive items

**Branch**: `009-plan` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-build-slots/spec.md` (GitHub issue #43), building on `specs/001-core-loop/` to `specs/008-balance-lab/`

## Summary

Each player's single weapon and ten upgrade counters become a build: up to six weapons and six passives, each with a level, held as plain data on the player (`build.weapons`, `build.passives`), with every weapon keeping its own timer, angle and re-hit memory. Item tables in `src/core/items.ts` hold the three weapons' eight levels and the ten passives; derived stats in `src/core/stats.ts` apply one stacking rule (a passive's own levels add, different sources multiply, timers floored once in integer maths). The level-up offer draws up to three cards (NEW, level, or the Breather fallback) with the first card from the level cards. The HUD shows twelve slot icons with the level under each, the pause screen lists the build in one or two columns, and test mode gains `build`, card offers, per-weapon summaries and a `?build=` start flag. The balance lab benches every weapon level and the four bench passives, CI pins FR-008 (a), (b), (c), and a separate tuning phase meets the targets.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes; best times keep their format)

**Testing**: Vitest unit tests for the build, offer, stats and weapons rules, the HUD and pause layout helpers, the flag parser and the snapshot; CI balance pins in `tests/lab/`; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab in Node only

**Project Type**: static single-page browser game plus the dev-only lab

**Performance Goals**: steady frame rate with all three weapons at level 8, Spare Parts 2 and 100 enemies (SC-006: median frame ≤ 18 ms at 4× CPU throttling); per tick at most 3 weapons per player, 8 satellites and 8 tethers against ≤ 100 enemies; CI balance tests under about 3 minutes on a runner (about 90 benches of 1800 ticks plus spec 008's kill band)

**Constraints**: core rules only in `src/core/` with `+ − × /`, `Math.sqrt`, `Math.floor` and existing helpers (constitution III); every player-facing string in `src/ui/text.ts`; no rule depends on screen size; the lab stays out of the bundle

**Scale/Scope**: new `src/core/items.ts`, `src/core/stats.ts`, `src/ui/hudLayout.ts`, `src/ui/pauseLayout.ts`; `src/core/upgrades.ts` removed; changes in `src/core/{types,balance,run,offers,combat,weapons,gems,heroes,bench}.ts`, `src/scenes/{GameScene,OfferPanel}.ts`, `src/render/visuals.ts`, `src/assets/manifest.ts`, `src/ui/text.ts`, `src/debug/{api,flags}.ts`, `lab/{bench,bot,report,main}.ts`, tests, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md), lab in [contracts/lab-cli.md](./contracts/lab-cli.md).

1. **Build state** (R1): `Player.build = { weapons: WeaponSlot[], passives: PassiveSlot[] }`, filled slots only, in slot order; a weapon slot carries `{ item, level, timer, angle, rehits }`; `offer` is a list of plain cards. `upgrades`, `cooldown`, `orbitAngle` and `rehits` leave `Player`.
2. **Tables and stats** (R2): `items.ts` holds the level rows and passive steps; `stats.ts` derives every number; `levelAdditions` feeds card text, so tuning never breaks a description.
3. **Stacking rule** (R3): a passive's own levels **add** (`1 + k × step`); passives, weapon levels and hero passives **multiply**; timers are `floor(base × (100 − 6k) × heroPercent / 10000)` in integers, Pulse at least 7.
4. **Weapons per slot** (R4): `fireWeapons` runs each living player's weapons in slot order; a new weapon starts as at run start; ring `(45 + half) × Wide Grid factor`; two more spread turns for Bolts 7 and 8.
5. **Offer rule** (R5): canonical eligible list, first card from the level cards, the rest from all; fewer than 3 eligible → all plus Breather, no draw; `limits` parameter lets tests fill weapon slots.
6. **Satellites starting values** (R6): the review's passing candidate (raw re-hit 20/20/20/20/17/17/14/14, damage 0.6 to 1.0) replaces the spec's literal numbers, same stat kind per level.
7. **FR-008 (d)** (R7): the spec's median time survived, from the full lab only, with a mean column and a spread line; tuning avoids cap shares between 40% and 60%.
8. **SC-006 setup** (R8): test-mode flag `?build=<item:level,...>` (only with `?debug=1`) feeding `RunConfig.startItems`, also used by the bench; frame rate measured as specs 001 to 005 did.
9. **HUD** (R11): two rows of six 24 px icons, level (12 px, or "MAX") under each icon, 30 px pitch, ending left of x 190 and above y 156; FR-006 wording "next to or under it".
10. **Pause list** (R12): one column, else two columns (weapons | passives) under the buttons, else side by side with the header in the left half (short landscape).
11. **Lab and CI** (R9): bench rows for levels 1 to 8 and the passive measures; `targets.test.ts`, `levels-<weapon>.test.ts` × 3 and `passives.test.ts` pin (a), (b), (c); kill band unchanged; tuning in its own phase.

### Spec review notes (PR #58)

The Code Reviewer's eight non-blocking notes on [PR #58](https://github.com/dudusotero/blocky-survivors/pull/58#pullrequestreview-6258951804), each resolved:

1. **Satellites L4 drops on 30 dummies (FR-008 c)**: the plan starts from the review's candidate Satellites table, whose rows rise at every level against every group (research.md R6); the rule "count and speed levels gain only while passes are rarer than the re-hit interval" is recorded for tuning, and Orbit's kill band is re-checked when it lands.
2. **Satellites L8 at 138% of the median (FR-008 a)**: the same candidate gives L8 157.2 against 30 dummies (109% of 144.0) and 5.97 on one dummy (inside b); `targets.test.ts` pins it (R6, R9).
3. **FR-008 (d) median time is bimodal**: kept as the spec states, read from the full lab only; the report adds `Time mean` and a spread line, and tuning keeps every hero's cap share out of 40% to 60%; the escalation clause covers a set that cannot meet it (R7).
4. **SC-006 cannot be set up with `?invulnerable=1`**: new test-mode flag `?build=<item:level,...>` with `?debug=1`, through `RunConfig.startItems`; the frame-rate measure is spec 001's 4× CPU throttle check at 390×844 (R8, quickstart.md B4).
5. **Passive level stacking**: a passive's levels add, sources multiply, timers floored once in integer maths (R3), so Tight Spring and Wide Grid level 5 still rise; unit tests per passive level.
6. **Wide Grid's bench measure saturates**: the spec's measure is kept and pinned (it passes with additive levels); a stat test is added; Wide Grid's 8% and Pulse L1's half side 60 are frozen during tuning, and a failure there is escalated rather than tuned around (R10). Ring wording: Wide Grid scales the whole ring distance (R4).
7. **HUD slots vs the timer at 390×844 and the 12-item pause list at 844×390**: level under the icon at a 30 px pitch (R11, FR-006 worded "next to or under it" in this branch) and a pause list in one or two columns or side by side (R12), unit-tested at 1280×720, 390×844, 844×390, 640×280 and 375×548.
8. **Snapshot naming `build.weapons` vs `weapons`**: names kept as FR-007 fixes them; the contract documents both with an example; CLAUDE.md's debug section is updated in the polish phase (R13).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen; the HUD and pause gain the build; one test-mode flag; no new dependency. |
| II. Original content | PASS | Item names, effects, numbers, icons (flat shapes) and text are original; genre conventions only. |
| III. Deterministic core | PASS | Build, offer and weapon state are plain data in the hash; offers only from the run's generator; choices only from input commands; integer timer maths; layout helpers stay in `src/ui/`. |
| IV. Spec-driven factory | PASS | Issue #43, spec merged (#58); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests for every rule; CI pins for FR-008; `ui` slices carry Web QA per quickstart.md at 1280×720, 390×844 and 844×390. |
| VI. Proportionate rigor | PASS | Unit tests for core logic plus one test per acceptance scenario; QA once per scenario; tuning bounded by the lab and the escalation clause. |
| VII. Desktop and touch | PASS | Cards and pause keep keyboard and touch input; HUD and pause layouts tested at phone sizes in both orientations and short screens; work per tick bounded (≤ 3 weapons, ≤ 8 satellites per player). |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/009-build-slots/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI, lab and Web QA guide)
├── contracts/
│   ├── debug-api.md     # build, card offers, weapons, ?build= flag
│   └── lab-cli.md       # pick by item, bench levels 1-8, passive measures, spread line
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── items.ts       # NEW: kinds, WEAPON_LEVELS, PASSIVE_STATS, topLevel, levelAdditions
├── stats.ts       # NEW: every derived stat (replaces upgrades.ts)
├── upgrades.ts    # REMOVED
├── types.ts       # Build, WeaponSlot, PassiveSlot, Card, RunConfig.startItems
├── balance.ts     # slot counts, PULSE_MIN_TICKS, ring past body, Breather, spread turns
├── run.ts         # createRun builds the start build and applies startItems
├── offers.ts      # eligibleCards, drawOffer, applyChoices with cards
├── combat.ts      # fireWeapons per slot, Bolt per slot, contact factor, regeneration
├── weapons.ts     # Pulse and Satellites per slot, ring per holder, summaries
├── gems.ts        # xpPerGem from stats
└── bench.ts       # createBench with items
src/ui/            # text.ts (items, cards, MAX), hudLayout.ts (NEW), pauseLayout.ts (NEW)
src/scenes/        # GameScene (HUD slots, pause list, per-weapon visuals), OfferPanel (icon, NEW/level)
src/render/, src/assets/manifest.ts   # icon keys, empty slot
src/debug/         # api.ts (build, offer, weapons), flags.ts (?build=)
lab/               # bench.ts, bot.ts, report.ts, main.ts
tests/core, tests/ui, tests/debug, tests/lab
```

**Structure Decision**: single project as in earlier features; two new core modules replace `upgrades.ts`, two pure layout helpers join `src/ui/`.

## Slices

Suggested split; tasks.md marks every phase. Each slice keeps CI green (if a slice moves spec 008's kill band out, it retunes within that slice using the lab).

| Slice | Phases | Visible to the player | Web QA |
|---|---|---|---|
| 1. Build core, offers and other heroes' weapons | Foundational, US1, US2 | Yes: offer cards, other weapons on any hero (`ui`) | B1, B2, B6 |
| 2. Passive items | US3 | Yes: new passive cards and effects (`ui`) | B6 |
| 3. Build display and test flag | US4 | Yes: HUD slots and pause list (`ui`) | B3, B4, B5 |
| 4. Balance | US5 (lab, CI pins, tuning) and polish | Card numbers only | B6 |

## Verification

- Unit: offer rule (SC-002), Dash with Pulse (SC-003), each passive per level, Orbit's timers, Sturdy Frame and Breather healing, ring and gap per hero and count, determinism with all three weapons.
- CI balance: (a), (b), (c) pins and spec 008's kill band.
- Lab: before and after tables in each balance-changing PR; targets, band and spread lines PASS at slice 4.
- Web QA: [quickstart.md](./quickstart.md) B1 to B6.

## Complexity Tracking

None.
