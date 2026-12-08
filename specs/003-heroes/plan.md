# Implementation Plan: Heroes Brick and Orbit, passives and character select

**Branch**: `003-heroes-plan` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-heroes/spec.md` (GitHub issue #3), building on `specs/001-core-loop/` and `specs/002-xp-levels/`

## Summary

Two heroes join Dash: Brick (big, slow, sturdy; Pulse, an instant square shockwave that damages and pushes back Cubes; armor and regeneration) and Orbit (Satellites circling at a constant distance with a per-weapon re-hit memory; shorter weapon timers and 1.5× experience). Dash gets a speed and pickup bonus. The run setup carries one hero per player; a constant hero table and pure derived stats extend the deterministic core (new `heroes.ts`, `trig.ts`, `weapons.ts`; changes in `types.ts`, `balance.ts`, `upgrades.ts`, `offers.ts`, `combat.ts`, `gems.ts`, `run.ts`). The upgrade pool is filtered by the hero's weapon, with four new weapon upgrades. The title scene becomes the character select (three cards reusing the offer-card layout, keyboard and tap, fresh-press rule), the game-over screen gains Change hero, and the snapshot gains each player's hero.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8; no new dependencies

**Storage**: N/A (the chosen hero is not saved)

**Testing**: Vitest unit tests for `src/core/` and pure helpers; Web QA plays the production build with Playwright following [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS; portrait and landscape)

**Project Type**: static single-page browser game

**Performance Goals**: steady 60 fps on a mid-range phone with 100 Cubes and 200 gems for each hero (SC-006); per tick at most 7 satellites × 100 Cubes overlap checks

**Constraints**: deterministic core (lint-enforced; circling via an integer angle and a polynomial cos/sin helper); hero choice is run setup, not UI state in the core; bounded per-frame work (re-hit memory ≤ live Cubes, fixed pools)

**Scale/Scope**: 3 heroes, 3 weapons, 4 new upgrades; about 5 new source files and changes in about 14 existing ones

## Key Decisions

Details and alternatives are in [research.md](./research.md); fields and tick order in [data-model.md](./data-model.md); interfaces in [contracts/](./contracts/).

1. **Hero table and passives** (R1, R3, R5): `HERO_STATS` in `src/core/heroes.ts` — Dash speed 3.0 (base 2.5 + 0.5), health 600, half 12, pickup +32; Brick speed 2.0, health 900, half 20; Orbit speed 2.5 (the base), health 700, half 15. Brick takes 0.625 of contact damage and regenerates 0.0625 per tick up to its max; Orbit's weapon timers are `floor(base × 0.75)` and it gains 1.5 experience per gem. All derived stats are pure functions of hero and upgrade levels; only levels and the hero are stored.
2. **Run setup** (R7): `RunConfig.heroes: HeroKind[]` replaces `playerCount`; every player has the same fields whatever its hero (`cooldown`, `orbitAngle`, `rehits`), so the state shape and hash are uniform.
3. **Pulse** (R2): fires on its 150-tick cooldown with or without a target; damage and a 32-unit push are applied instantly to every Cube overlapping the square of half 80 (+16 per Wide Pulse); the growing wave is drawn by the view from the cooldown. Once per pulse holds by construction.
4. **Satellites** (R4): integer angle in 5040 turn units, 84 units per tick (+14 per Swift Orbit), satellites evenly spaced at exact integer offsets; positions from the new deterministic `turnCosSin` in `src/core/trig.ts` (polynomial, `+ − × /` only). Ring 28, satellite half 12, damage 1, re-hit interval 32 (24 for Orbit).
5. **Upgrade pool split** (R6): `UPGRADE_WEAPON` maps each kind to `bolt`, `pulse`, `satellites` or `null` (general); the pool keeps `UPGRADE_KINDS` order filtered to the hero's weapon, so Dash's offers stay as in spec 002 for the same seed and inputs.
6. **Character select and game over** (R8): the `title` scene shows three cards laid out by the existing `offerCards`; arrows/A/D and Enter/Space, or a tap (down and up on the same card). The game-over screen has Restart (highlighted first) and Change hero, both after the existing 500 ms delay. The hero passes between scenes as scene start data; Restart reuses it.
7. **Rendering** (R9): per-hero visual key for each player; `weapon.satellite` from a pool of `players × 7`; one `effect.pulse` per player, sized by a render helper from `pulseHalf`; `ShapeVisual` gains optional `alpha`.
8. **Test mode**: `snapshot().run.players[].hero` and the ten upgrade keys (contracts/debug-api.md); no hero URL flag.

### Spec review notes (PR #23)

| Note | Where it is handled |
|---|---|
| (a) Pulse push for a Cube exactly on Brick's centre | research.md R2 "Push direction" and "Tick order and SC-002": unit vector away from Brick, or `PUSH_FALLBACK[cube.id % 8]` (eight literal unit vectors) when the offset is zero, so no NaN; weapons run after `moveCubes`, and `PULSE_PUSH 32 > CUBE_SPEED 1.2`, so every reached Cube ends the tick farther away. Unit test in tasks T014 (Cubes at distance 0 with several ids, finite coordinates, distance grows). |
| (b) Cubes on Orbit's centre within the satellites' reach | research.md R4 "Satellite geometry": ring 28 and satellite half 12 put a centred Cube inside a satellite while `|cos θ|, |sin θ| < 24 / 28 = 6/7`, a window of 391 turn units around each diagonal; the fastest Swift Orbit step is 154 < 391 units, so at every Swift Orbit level and satellite count each satellite lands in every window and hits a centred Cube within one turn, while staying visibly outside Orbit's body (inner edge 16 > half 15). Half 9 (slice 1) left a 101-unit window that steps 126 and 140 could skip forever (PR #24 review). Unit test in T018 over every Swift Orbit level, satellite count and reachable phase. |
| (c) Character select after Change hero takes only a fresh press or tap | research.md R8 "Fresh press only": auto-repeat and key events older than the scene are ignored; a tap counts only when the same pointer goes down and up on the same card inside the select. Implemented in T026/T027, checked by the quickstart "Note c" row (part of the SC-005 check). |
| (d) Re-hit memory drops defeated Cubes | research.md R4 "Hits and re-hit memory" and data-model.md tick order step 6: pruned every tick of expired entries and of Cubes no longer alive; at most one entry per live Cube (≤ 100). Unit test in T018. |
| (e) `GEM_SPEED` above the fastest hero's top speed | research.md R1 "Gem speed": Dash's top speed with five Quick Step levels is 4.25 < `GEM_SPEED` 6; the existing balance test loops over every hero (T010). Orbit is the hero at the base speed (wording part of the note). |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | The title screen becomes the select (no extra screen); one new button (Change hero) the spec requires; no new dependencies or URL flags. |
| II. Original content | PASS | Hero, weapon, passive and upgrade names, lines and all numbers are original; placeholder shapes behind `src/assets/manifest.ts` (`hero.*`, new `weapon.satellite`, `effect.pulse`). |
| III. Deterministic core | PASS | All rules in `src/core/` with `+ − × /`, `Math.sqrt`, `Math.floor` and the seeded RNG; circling through an integer angle and the new polynomial `turnCosSin` (no `Math.sin`/`cos`); push fallback by id avoids NaN; heroes are per-player run setup; all new state (hero, `orbitAngle`, `rehits`, cooldowns) is plain data in the hash; snapshot extended. |
| IV. Spec-driven factory | PASS | Issue #3, spec merged (#23); plan, tasks and slices follow. |
| V. Proof of Done | PASS | Unit tests per core rule and per unit-testable scenario; the slices a player sees carry `ui` and Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One unit test per rule and per scenario, one Web QA row per scenario; the hash check across browsers and the frame-rate check once. No tests for hypothetical ordering (for example two Orbits sharing a Cube). |
| VII. Desktop and touch | PASS | Select and game-over buttons work by keyboard and tap in the same slice, with thumb-sized cards in portrait and landscape; bounded per-frame work (memory ≤ live Cubes, fixed pools). |

Post-design re-check (after data-model and contracts): PASS, nothing to add to Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/003-heroes/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: Web QA and local validation
├── contracts/
│   ├── core-api.md      # run setup, helpers, visual keys, strings
│   └── debug-api.md     # snapshot hero and upgrade keys
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── balance.ts       # extended: hero, Pulse, Satellites, passive and new upgrade constants
│   ├── types.ts         # extended: HeroKind, WeaponKind, UpgradeKind, RunConfig.heroes, Player fields
│   ├── heroes.ts        # new: HERO_KINDS, HERO_STATS, weaponTicks
│   ├── trig.ts          # new: TURN, turnCosSin (deterministic)
│   ├── weapons.ts       # new: Pulse and Satellites steps, satellitePositions, push fallback
│   ├── upgrades.ts      # changed: per-hero derived stats, UPGRADE_WEAPON, upgradePool, new kinds
│   ├── offers.ts        # changed: draws from upgradePool
│   ├── combat.ts        # changed: per-hero body, armor, regeneration, weapon dispatch, shared kill helper
│   ├── gems.ts          # changed: per-hero collect distance, Orbit experience
│   └── run.ts           # changed: createRun from heroes, tick order
├── ui/text.ts           # extended: hero lines, select hint, Change hero, new upgrades
├── render/visuals.ts    # extended: alpha, Pulse sizing helper
├── scenes/
│   ├── TitleScene.ts    # changed: character select
│   └── GameScene.ts     # changed: hero from start data, per-hero visuals, satellites, Pulse, Change hero
├── assets/manifest.ts   # extended: weapon.satellite, effect.pulse, alpha
└── debug/api.ts         # extended: hero

tests/
├── core/                # heroes, trig, pulse, satellites (new); balance, combat, gems, offers, run, upgrades, determinism (extended)
├── ui/text.test.ts      # extended
└── debug/api.test.ts    # extended
```

**Structure Decision**: same single static web project; the two new weapons go into one new core module next to `combat.ts`, the hero table and the trig helper into their own small modules; the select reuses the offer-card layout helper instead of a new one.

## Complexity Tracking

No violations to justify.
