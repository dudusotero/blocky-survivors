# Implementation Plan: Experience gems, levels and a choice of three upgrades

**Branch**: `002-xp-levels-plan` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-xp-levels/spec.md` (GitHub issue #2), building on `specs/001-core-loop/`

## Summary

Defeated Cubes drop green gems; a gem inside a hero's pickup radius flies to that hero and adds experience; levels follow a simple growing curve; each level gained pauses the run with an offer of up to three different upgrades drawn by the core from the run's seeded RNG; the player's choice enters the core as a field of the input command. Six original upgrades (Bolt damage, cooldown, extra Bolts, move speed, max health, pickup radius) each go up to level 5. The rules extend the deterministic core in `src/core/` (new `gems.ts`, `upgrades.ts`, `offers.ts`; changes in `combat.ts`, `run.ts`, `types.ts`, `balance.ts`); `GameScene` draws gems from a fixed pool, adds an experience bar and level to the HUD, shows the offer screen (a separate `OfferPanel` with a pure layout helper) and the level reached on the game-over screen. Test mode adds levels, experience, upgrade levels and the pending offer to `snapshot()`.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8; no new dependencies

**Storage**: N/A

**Testing**: Vitest unit tests for `src/core/` and pure helpers; Web QA plays the production build with Playwright following [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS; portrait and landscape)

**Project Type**: static single-page browser game

**Performance Goals**: steady 60 fps with 100 Cubes, 200 gems and up to 30 Bolts per player on a mid-range phone (Chromium with 4x CPU throttling, SC-006)

**Constraints**: deterministic core (lint-enforced); choices are input commands; the offer pauses the simulation inside the core (decision steps), not only in the view; bounded work per frame (gem cap 200, fixed pools)

**Scale/Scope**: six upgrades, one pickup type; about 5 new source files and changes in 8 existing ones

## Key Decisions

Details and alternatives are in [research.md](./research.md); fields and tick order in [data-model.md](./data-model.md); interfaces in [contracts/](./contracts/).

1. **Constants** (`src/core/balance.ts`): `GEM_XP = 1`, `GEM_CAP = 200` (oldest gem removed beyond it), `GEM_HALF = 5`, `GEM_COLLECT = HERO_HALF + GEM_HALF = 17`, `PICKUP_RADIUS = 64` (+24 per Gem Pull level, max 184), `GEM_SPEED = 6` units per tick, `xpToNext(level) = 5 + 4 × (level − 1)`, `UPGRADE_MAX_LEVEL = 5`, per-level steps in research.md R3, `OFFER_SIZE = 3`.
2. **Gem flight faster than Dash (review note e)**: Dash's top speed with every Quick Step level is `2.5 + 5 × 0.25 = 3.75`; `GEM_SPEED = 6` exceeds it, and a gem keeps its target once pulled, so a pulled gem always reaches Dash (worst case about 1.4 s while Dash flees at top speed; well under 1 s when Dash walks toward it, SC-001). A unit test pins `GEM_SPEED > heroSpeed` at max level.
3. **Levels and offers in the core**: collecting a gem adds experience; each requirement crossed raises the level and owes one offer (several levels at once give offers one after another). At the end of a tick each player with an owed offer and none pending gets up to three different kinds drawn with `nextInt` from the kinds below max level, in a fixed kind order. With no kind left the level still rises and nothing pauses.
4. **Choice as an input command; decision steps**: `InputCommand` gains an optional `choice` (index into the pending offer). While any player has an offer, `stepRun` is a decision step: it applies valid choices, draws the next owed offer, and does not advance the run (tick, positions, spawns, combat unchanged), so time spent choosing never counts (FR-004) and `step(ticks)` never moves past a level-up nor picks. The scene sends the local choice in one decision step right after the key press or tap; lockstep co-op can send the same command unchanged.
5. **Upgrade effects as derived stats**: only levels are stored; `boltDamage`, `boltCooldown`, `boltsPerShot`, `heroSpeed`, `maxHealth`, `pickupRadius` are pure functions of the levels (`src/core/upgrades.ts`). Vitality heals 100 when taken. Extra Bolts aim at the next-nearest distinct Cubes in the target square, then spread around the nearest one using a constant table of turns (±10°, ±20°, +30°) written as numeric cos/sin literals, so no trigonometry runs (research.md R4).
6. **Offer screen input (review note a)**: input is accepted 500 ms after the offer appears (re-armed per new offer and on return to the page); 1/2/3 choose, arrows move the highlight, Enter chooses it; a tap or click counts only if the same pointer goes down and up on the same card after the delay, so a thumb held on the joystick or a slide between cards never chooses. While an offer is shown the joystick ignores touches and the pause button is hidden; P and Escape do nothing.
7. **Hidden page with an offer open (review note b)**: hiding the page does not set the scene's pause while an offer is shown; on return the **offer screen** is shown as it was (same cards, same highlight), never the paused screen, and accepts input again after the 500 ms delay. In test mode, if the scene was paused when the offer appeared, the offer screen is drawn instead of the paused screen and the first key or tap resumes (spec 001 behaviour) before the offer accepts input.
8. **Test-mode snapshot (review note c)**: `snapshot().run.gems` and per player `level`, `xp`, `xpToNext`, `upgrades` (level per kind) and `offer` (`[{ kind, level }]` with the level each would reach, or `null`), so Web QA confirms a choice by the upgrade level going up and `offer` becoming `null` (contracts/debug-api.md).
9. **Card layout**: a pure `offerCards(width, height, count)` returns card rectangles: stacked vertically when the screen is taller than wide, side by side otherwise, at least 56 px tall; `OfferPanel` (Phaser, UI camera) draws name, "Level n" and description per card plus a hint line. Unit-tested without Phaser.
10. **Rendering bounded**: gems from a `VisualPool` of 200 (`pickup.xp`, 10 px green); the Bolt pool grows to 30 per player (`ceil(420 / 8 / 15) + 1 = 5` shots alive × 6 Bolts per shot); HUD experience bar under the health bar with `Lv n`; game-over screen adds "Level reached".

### Web QA procedure for SC-006 (review note d)

Measured like spec 001, once: Chromium at 390×844 with touch emulation and CDP `Emulation.setCPUThrottlingRate { rate: 4 }`. Open `/?debug=1&seed=12345&invulnerable=1`, tap Play, call `step(600)` until `run.enemies === 100` and `run.gems === 200`, `resume()`, drag the joystick in a circle for 10 seconds while recording `requestAnimationFrame` intervals; pass when the median interval is at most 18 ms and no interval exceeds 50 ms. The test-mode flag `invulnerable=1` now also stops heroes from collecting gems (research.md R8): no offer interrupts the fill, Bolt stays at base strength so 100 Cubes stay alive, and every kill leaves a gem (about 200 kills at one per 90 ticks, roughly 30–35 calls of `step(600)`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screens beyond the offer the spec requires; no new dependencies; no new URL flag (the existing test-mode stress flag is extended). |
| II. Original content | PASS | Upgrade names (Heavy Bolt, Rapid Charge, Split Bolt, Quick Step, Sturdy Frame, Gem Pull), descriptions, curve and numbers are original; gems use the new visual key `pickup.xp`. |
| III. Deterministic core | PASS | All rules in `src/core/` with `+ - * /`, `Math.sqrt` and seeded `nextInt`; cos/sin of the spread are literals; per-player experience, levels, upgrades and offers; choice is an input command; gems and offers are plain data in the hashed state; decision steps keep the tick fixed; snapshot extended. |
| IV. Spec-driven factory | PASS | Issue #2, spec merged (#16); plan, tasks and slices follow. |
| V. Proof of Done | PASS | Unit tests per core rule; slices 2 and 3 carry `ui` and Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One unit test per rule and per unit-testable acceptance scenario; one Web QA row per scenario; SC-006 measured once. No tests for hypothetical ordering (for example two players choosing in the same decision step). |
| VII. Desktop and touch | PASS | Keyboard and tap/click on large cards; portrait and landscape layouts; joystick never chooses; bounded per-frame work (gem cap, pools). |

Post-design re-check (after data-model and contracts): PASS, with the one change in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/002-xp-levels/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: Web QA and local validation
├── contracts/
│   ├── core-api.md      # core changes, input command, layout helper, visual keys, strings
│   └── debug-api.md     # snapshot fields, invulnerable flag change
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── balance.ts       # extended: gem, pickup, curve, upgrade and spread constants
│   ├── types.ts         # extended: Gem, UpgradeKind, UpgradeLevels, Player fields, RunState.gems, InputCommand.choice
│   ├── upgrades.ts      # new: kinds, max level, derived stats, xpToNext
│   ├── gems.ts          # new: dropGem (cap), updateGems (pull, fly, collect, level-ups)
│   ├── offers.ts        # new: drawOffers, applyChoices (decision step)
│   ├── combat.ts        # changed: gem on kill, damage/cooldown from upgrades, extra Bolts
│   └── run.ts           # changed: new player fields, speed from upgrades, decision step, tick order
├── ui/
│   ├── text.ts          # extended: level, offer and upgrade strings
│   └── offerLayout.ts   # new: pure card layout and hit test
├── scenes/
│   ├── GameScene.ts     # changed: gem pool, XP bar and level, offer wiring, game-over level, bigger Bolt pool
│   └── OfferPanel.ts    # new: offer screen drawn on the UI camera
├── assets/manifest.ts   # extended: pickup.xp, XP bar and card colors
└── debug/api.ts         # extended: gems, level, xp, xpToNext, upgrades, offer

tests/
├── core/                # gems, upgrades, offers, combat (extended), run (extended), determinism (extended), balance (extended)
├── ui/offerLayout.test.ts
├── ui/text.test.ts      # extended
└── debug/api.test.ts    # extended
```

**Structure Decision**: same single static web project; new rules go into small new core modules next to `combat.ts` and `spawn.ts`, and the offer screen into its own scene helper so `GameScene` stays readable.

## Complexity Tracking

| Addition | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| The test-mode flag `invulnerable=1` (spec 001) now also disables gem pickup | SC-006 needs 100 Cubes and 200 gems at once; with pickups, level-ups pause the run and upgrades kill Cubes too fast for both caps to fill reproducibly. | Scripting offers during the fill is fragile and still kills the Cubes; a second flag adds surface for the same single check; placing gems from the scene would be UI changing the state. The flag stays test-mode only and is one condition in the gem step. |
