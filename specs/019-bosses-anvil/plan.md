# Implementation Plan: Bosses (part 1): the boss system and Anvil

**Branch**: `dudusotero/82-plan` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/019-bosses-anvil/spec.md` (GitHub issue #82), building on `specs/004-waves/`, `specs/006-collisions/`, `specs/008-balance-lab/`, `specs/009-build-slots/`, `specs/013-pixel-art/`, `specs/014-auto-pick-breather/`, `specs/017-power-glow/` and `specs/018-fusions/`

## Summary

A boss is an enemy of kind `anvil` in `state.enemies` (so every weapon, targeting rule, contact damage and hit flash already works on it) with a boss record in `state.bosses` holding its cycle, target, attack and phase. A schedule record `state.bossNext` starts a 5-second alarm before each 3-minute mark (side drawn from the run's generator), brings Anvil in on the spawn square and halves the regular spawn rate while it lives. Anvil walks toward the nearest hero and, after a pause, alternates Charge (a lane) and Slam (a circle): each is a locked warning area in `state.warnings` with start and land ticks, hit-tested at the land tick with `+ − × /` only, then a 20-tick strike. A defeated boss clears its warnings and drops a chest; picking it up owes every living hero a chest offer drawn with spec 018's fusion place request. The view draws the warnings (dashed danger-red contour and fill), Anvil's sprite and pose, the banner, edge pulse, arrow and magenta health bar, three new sounds and two effects; Pulse and Crosscut leave the reserved red. The lab's bot dodges warnings and the report gains a Bosses table; Anvil's base health is tuned for a 30 to 60 s fight per hero.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for the schedule, Anvil, both attacks, the fairness bound, the hit rule, `turnAngle`, the chest offer, the red band, the boss HUD layout, text, results layout, snapshot and `?boss=`; CI lab tests for FR-007 (a); Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab in Node only

**Project Type**: static single-page browser game plus the dev-only lab

**Performance Goals**: spec 012 SC-005's frame measure (median ≤ 18 ms, none > 50 ms at 4× CPU throttling) with a boss and a warning on screen; at most one boss and one warning at a time, one boss image, one chest, one warning light and the two attack effects inside spec 017's caps; the boss is checked against at most 100 regular enemies per collision pass (research.md R7)

**Constraints**: core rules only in `src/core/` with `+ − × /`, `Math.abs`, `Math.max`, `Math.sqrt`, `Math.floor`, `turnCosSin` and the new `turnAngle` (constitution III); the alarm draws two numbers from the run's generator, nothing else draws; strings in `src/ui/text.ts`; visual and sound keys in `src/assets/manifest.ts`; tuning changes only `ANVIL_BASE_HEALTH` and `ANVIL_HEALTH_GROWTH` (FR-007); no rule depends on screen size; the lab stays out of the bundle

**Scale/Scope**: new `src/core/{bosses,areas}.ts`, `src/ui/bossHudLayout.ts`, `src/render/warningShape.ts`, `src/scenes/BossLayer.ts`; changes in `src/core/{types,balance,enemies,waves,trig,run,spawn,combat,collision,weapons,offers,events}.ts`, `src/assets/manifest.ts`, `src/render/{visuals,characterView}.ts`, `src/render/effects/*`, `src/audio/{select,player}.ts`, `src/ui/{text,resultsLayout}.ts`, `src/scenes/{TitleScene,GameScene,OfferPanel,EffectsLayer}.ts`, `src/debug/{api,flags}.ts`, `lab/{bot,play,report,bench}.ts`, tests, README.md, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md), lab in [contracts/lab-cli.md](./contracts/lab-cli.md).

1. **Boss = enemy + boss record** (R1): `EnemyKind = RegularKind | BossKind`; `ENEMY_KINDS` stays the three spawnable kinds; rules that differ ask `isBoss`.
2. **Schedule** (R2): `bossNext` with due, alarm, arrive, side and offset; the alarm waits while a boss lives; the next due is set at arrival.
3. **Spawns** (R3): cap counts regular enemies; interval × 2 while a boss lives.
4. **Health** (R4): `base × (1 + growth × (n − 1)) × living` with base 600 and growth 0.5, the only tunables.
5. **Attacks** (R5, R6): phases walk, warn, strike; Charge lane (angle from `turnAngle`, length `max(240, 2d)`, half width 30), Slam circle (64); 66-tick warnings; strict square-vs-circle and separating-axis square-vs-lane tests in `src/core/areas.ts`; a defeat during a warning removes the warning and nothing lands.
6. **Bodies** (R7): a boss is never moved by enemies or Pulse, pushes regular enemies out, stops against heroes except during a Charge's rush, is recycled like any enemy, and never counts toward the crowd (R12).
7. **Defeat and chest** (R8, R9): the defeat counts in kills, drops a chest (no gem); a chest offer per living hero, drawn first, with the fusion place request; `offerSource` per player; heading "Boss chest!".
8. **Danger red at hue 0** (R11): `DANGER_RED = 0xff2020`; Pulse to orange `0xff8a3d`, Crosscut to steel blue `0x6f8cff`; a manifest test guards the band; the boss bar is `BOSS_MAGENTA = 0xc040ff`.
9. **Fairness at normal speed** (R12): bounds checked at Brick's uncrowded speed as the issue defines; the boss does not slow the hero; regular crowds are the player's risk.
10. **Boss HUD** (R13): pure layout; the bar sits in the top band when it is at least 200 px wide, else under the build slots; it avoids the health bar, XP bar, level label, slots, timer and pause button; `bossHud.pauseButton` is null where the button is hidden (desktop).
11. **Look and sound** (R17): `boss.anvil` sprite of the `bosses` atlas with anchor (43, 80) and shadow 52 (measured); warnings drawn by `BossLayer` from a pure shape helper; 3 new sound keys (14 in all); effects `attackWarn` and `attackImpact` with no flash or shake under Reduce effects.
12. **Balance** (R14, R15): the bot leaves warning areas first and walks to chests; the lab reports bosses met, defeated, median 3:00 time to defeat, a bench estimate and attack damage; tuning is measured per hero on the bench and the full lab, and escalated if FR-007 (a) and (b) cannot both hold.

## Spec review notes resolved (PR #134, review 6283647825)

| Note | Resolution |
|---|---|
| Boss defeated during a warning | The warning is removed with the boss; nothing lands (R5). Defeating Anvil counts in `kills` and drops a chest, no gem (R8). |
| Danger red's hue | Fixed at 0° (`0xff2020`); Pulse and Crosscut recoloured; Brick's light (14.6°), Emberstep (15.8°), Tagalong (339.6°) and Pulse's flash stay outside (R11). |
| Crowd slow-down vs the fairness bound | Fairness is judged at normal speed (issue); the boss never counts toward the crowd; SC-002 tests run with no crowd (R12). |
| Boss bar no-overlap list; desktop pause button | The bar avoids health bar, XP bar, level label, slots, timer and pause button at the four sizes; `bossHud.pauseButton` is null on desktop (R13). |
| FR-007 (a) may need escalation | Planned: bench estimate and full lab per hero before tuning, base health chosen in the window, growth only for later bosses, escalation with the report if (a) and (b) cannot both hold (R15, T027 to T031). |
| Anvil anchor (43, 80), shadow 52 | Verified on `bosses.png`: `anvil/idle/0` opaque columns 17 to 68 (centre 43), lowest opaque row 79 (feet line 80 by spec 013 R3's rule, as Slab's 57 for row 56), body 52 wide (R17). |
| Bot and Anvil's body | The bot flees Anvil as any enemy (R14). |
| Frame-rate run without a boss in view | Step until `warnings` is not empty, else to the 6:00 boss (quickstart B4). |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, option or dependency; the chest reuses the offer screen; the boss reuses the enemy pipeline. |
| II. Original content | PASS | Anvil's name, art (PR #127, credited in CREDITS.md), attacks, numbers, sounds and text are original; telegraphed attacks are a genre convention. |
| III. Deterministic core | PASS | All boss rules in `src/core/` with fixed ticks; the alarm's two draws come from the seeded generator; angles from `turnAngle`/`turnCosSin`; hit tests with `+ − × /`, `abs`, `max`; boss, warnings, schedule, chests and owed chest offers are plain data in the hash; events drive sound and effects; no rule depends on screen size or frame rate. |
| IV. Spec-driven factory | PASS | Issue #82, spec merged (PR #134); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests per rule and scenario; CI lab check of FR-007 (a); Web QA per quickstart for each `ui` slice. |
| VI. Proportionate rigor | PASS | Core unit tests plus one test per acceptance scenario; QA once per scenario; edge cases outside normal play stay in "Later" (below). |
| VII. Desktop and touch | PASS | Dodging is plain movement on keys or joystick; the boss HUD is laid out and tested at 1280×720, 390×844, 844×390 and 640×280; work per frame is bounded (one boss, one warning). |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Later (not built, not tested)

- A boss recycled (beyond 1400 units) during a warning or strike: the area stays as drawn and the rush continues from the new point (no special rule; not reachable in normal play since the target is within 300 when a warning starts).
- Two players hit by one attack in co-op, per-player boss views (spec "Later").
- Hurt-tint flicker when an attack hit and contact damage land on the same tick (both are one `hurt`).

## Project Structure

### Documentation (this feature)

```text
specs/019-bosses-anvil/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI, lab and Web QA guide)
├── contracts/
│   ├── debug-api.md     # ?boss=, bosses, warnings, bossNext, chests, bossesDefeated, offerSource, bossHud
│   └── lab-cli.md       # bot rules, Bosses table, Boss targets line
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── bosses.ts      # NEW: schedule, arrival, stepBosses, defeatBoss, chests pickup
├── areas.ts       # NEW: circle and lane hit tests, lane geometry
├── trig.ts        # turnAngle
├── types.ts, balance.ts, enemies.ts, waves.ts
├── run.ts         # step order, createRun fields
├── spawn.ts       # regular cap, doubled interval
├── combat.ts      # moveEnemies skips bosses, defeatEnemy → defeatBoss, fall helper
├── collision.ts   # boss immovable, pushes enemies, crowd excludes bosses
├── weapons.ts     # Pulse push skips bosses
├── offers.ts      # chest offers, offerSource
├── events.ts
src/assets/manifest.ts, src/render/{visuals,characterView,warningShape}.ts, src/render/effects/*
src/audio/{select,player}.ts
src/ui/{text,resultsLayout,bossHudLayout}.ts
src/scenes/{TitleScene,GameScene,OfferPanel,EffectsLayer,BossLayer}.ts
src/debug/{api,flags}.ts
lab/{bot,play,report,bench}.ts
tests/core, tests/ui, tests/render, tests/assets, tests/audio, tests/debug, tests/lab
README.md, CLAUDE.md       # last slice
```

**Structure Decision**: single project as in earlier features; two small new core modules (boss rules, area geometry), one new pure layout and one pure shape helper, one new scene helper for drawing.

## Slices

Four slices; tasks.md gives the task IDs and dependencies.

| Slice | Content | Visible to the player | Risk | Web QA |
|---|---|---|---|---|
| 1. Boss core + Anvil on screen | Types, schedule, spawns, Anvil, attacks, hit rule, bodies, defeat, determinism, snapshot and `?boss=`, the bot's dodge, the sprite and the warnings drawn | Yes (`ui`): Anvil and warnings | High (game loop, collision, determinism) | B1 (warnings and hits), B3 first part |
| 2. Warning language and boss HUD | Danger red and recolours, sounds, effects, Anvil's pose, banner, edge pulse, arrow, bar, `bossHud` | Yes (`ui`) | Medium (view only) | B1 (banner, arrow, bar), B3 layout |
| 3. Chest and results | Chest, chest offers with the fusion request, "Boss chest!", results row, bot to chests | Yes (`ui`) | High (offers in the core loop) | B2 |
| 4. Balance and docs | Lab measures and report, tuning per hero, CI boss checks, frame rate, README, CLAUDE.md | Yes (`ui`): tuned health | Medium (balance numbers only) | B4 |

## Verification

- Unit: SC-001 (`tests/core/bosses.test.ts`), SC-002 (`tests/core/attacks.test.ts`, manifest band test), SC-003 (`tests/core/chest.test.ts`).
- CI balance: FR-007 (a) on `BAND_SEEDS`; spec 008's band, spec 009 FR-008's and spec 018 FR-007's pins unchanged.
- Lab: before and after per-hero table, Bosses table and damage bench in slice 4.
- Web QA: [quickstart.md](./quickstart.md) B1 to B4.

## Complexity Tracking

None.
