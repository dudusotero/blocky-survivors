# Implementation Plan: Bosses (part 2): Streak and Glyph, then the three return stronger

**Branch**: `dudusotero/83-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/024-bosses-streak-glyph/spec.md` (GitHub issue #83), building on `specs/019-bosses-anvil/` and touching `specs/008-balance-lab/`, `specs/013-pixel-art/`, `specs/017-power-glow/` and `specs/021-online-coop/`

## Summary

Streak and Glyph join Anvil as boss kinds of the existing boss system: an enemy body in `state.enemies` plus a boss record, now with a `round` (⌈n / 3⌉) that sets health (base × (1 + 1.5 (r − 1)) × living) and the pause, and an `attacks` counter that sets the move order and, from round 2, Anvil's and Glyph's pairs. Streak circles its target 160 to 200 units out and locks a three-lane zigzag path (a new warning shape); at the land tick the path hits once, Streak dashes along it in 30 ticks and the path burns for 150 ticks (a new `state.burns` list that hurts heroes and regular enemies). Glyph keeps 200 to 260 units away, has no contact damage, and alternates Runes (four circles) and Beam (a lane). Landing is regrouped so a hero is hit at most once per attack and one impact plays per landing; events carry the boss's kind for four new sounds. The view rotates Streak's sprite, floats Glyph with four rune tiles, draws paths, burns, the beam and afterimages. `?boss=<kind>[:<round>]` reaches any boss and round at 0:10 (also in co-op rooms). The lab's bot leaves burning paths, the Bosses table measures the three round 1 fights, and Streak's and Glyph's base health are tuned in the last slice together with restoring spec 008's band.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for the schedule by kind and round, health, pauses, Streak's and Glyph's movement, every area's geometry, fairness and walk-out at rounds 1 to 5, the hit rule, burns, the dash, determinism, the path drawing, rune tiles, sound selection, effects, flags, the co-op setup, the snapshot and the lab report; CI lab tests to minute 5 unchanged; the full lab in slice 4; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab in Node only

**Project Type**: static single-page browser game plus the dev-only lab

**Performance Goals**: spec 012 SC-005's frame measure (median ≤ 18 ms, none > 50 ms at 4× CPU throttling) with 100 enemies and a Streak warning (SC-005); at most one boss, five warning areas, one burn (two for one tick from round 4), four rune tiles, one afterimage trail and four ghost copies at a time, inside spec 017's caps

**Constraints**: core rules only in `src/core/` with `+ − × /`, `Math.abs`, `Math.max`, `Math.sqrt`, `Math.floor`, `turnCosSin` and `turnAngle` (constitution III; 90° = 1260, 60° = 840 turn units); no new draws from the run's generator; strings in `src/ui/text.ts`; keys in `src/assets/manifest.ts`; tuning changes only `BOSS_BASE_HEALTH.streak` and `.glyph` (FR-008); the lab stays out of the bundle

**Scale/Scope**: new `src/render/runeTiles.ts`; changes in `src/core/{types,balance,enemies,bosses,areas,run,collision,combat,events}.ts`, `src/assets/manifest.ts`, `src/render/{characterView,visuals,warningShape}.ts`, `src/render/effects/*`, `src/audio/{select,player}.ts`, `src/ui/text.ts`, `src/scenes/{GameScene,BossLayer,EffectsLayer,RoomScene}.ts`, `src/debug/{api,flags}.ts`, `src/net/{protocol,stateCodec}.ts`, `lab/{bot,play,report}.ts`, tests, README.md, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md), lab in [contracts/lab-cli.md](./contracts/lab-cli.md).

1. **Kinds and rounds** (R1, R2): `BOSS_ORDER` and `roundOf(n)`; `round` stored on the boss and the schedule; health and pause by round with `BOSS_BASE_HEALTH` per kind and growth 1.5; the 3:00 Anvil is unchanged.
2. **Moves and pairs** (R3): `Boss.attack` is a move (`'charge+slam'`, `'runes+beam'` among them), `Boss.attacks` counts moves; pairs from round 2 for Anvil and Glyph; Streak's path side from the counter.
3. **Landing** (R4): warnings grouped by attack; a hero or enemy hit at most once per attack; one `attackImpact` per landing; `attackWarn` and `attackImpact` carry the kind.
4. **Streak** (R5, R6, R7): the path as a third warning shape stored with its four points; the dash along the polyline in 30 ticks; burns in `state.burns` stepped after the bosses, hurting heroes (2 × share, `burnHit`) and regular enemies (2, defeated through `defeatEnemy`: gem and kill).
5. **Glyph** (R8, R9): float band 200 to 260 at 1.2; contact damage 0; never pushed out of heroes; Runes (four circles of 56) and Beam (lane of 24).
6. **Fairness** (R10): bound and walk-out tests for every attack and pair, rounds 1 to 5, 12 bearings, three distances, both path sides, 24 escape directions.
7. **Test mode and co-op** (R11): `?boss=<kind>[:<round>]`; the co-op setup carries the first boss's kind and round; the state codec knows `burns`.
8. **Look and sound** (R12, R13): Streak rotated about its frame centre, never mirrored; Glyph's bob and rune tiles; path, burn, beam, eye glow and afterimages; four new sound keys chosen by the event's kind.
9. **Bot and lab** (R14, R15): the bot leaves burning paths; the table measures the three round 1 bosses, leaving out fights the 10:00 cap cut before 60 s; damage from hits and burns.
10. **Tuning with the band** (R15, spec 019 lessons): full-lab sweep of Streak's and Glyph's base health in slice 4 with Band and Spread read in every run; escalate if (a), (b) and (c) cannot all hold.

## Spec review notes resolved (PR #173, review 6299986432)

| Note | Resolution |
|---|---|
| SC-005's 100-enemy measure is not reachable at the 0:10 Streak | Quickstart B4 takes the review's route: step on to the 6:00 Streak's first warning in steps of at most 10 ticks from 21600, with a `build=bolt:3` fallback if the tuned 0:10 Streak lives past 5:30 (R17). |
| The lab bot never chases bosses, so melee rarely reaches Glyph (FR-008 (c)) | Recorded as an assumption of the measure (R14, R15); informative full-lab probes at the end of slices 1 and 2 surface a hopeless (c) early; tuning in slice 4 reads the full lab; the spec's escalation applies. |
| The 10:00 lab cap can cut the Glyph fight | A fight the cap ends before 60 s is left out of the median and counted as "cut" in the table (contracts/lab-cli.md); an undefeated fight that lasted 60 s counts as above 60 s (R15). |
| CLAUDE.md in the docs update | T037 updates CLAUDE.md (18 sound keys, `?boss=<kind>[:<round>]`, the new snapshot fields, `streakDash`, the 024 contracts). |
| Burn kills drop gems and count as kills | Burns defeat through `defeatEnemy(state, index, boss.target)` like an attack's hit (R7, T010). |
| Spec 017 missing from "Changes to earlier specs" | Bullet added to spec.md with this plan (wording, R18), also naming spec 013's `angle`. |
| Web QA needs `resume()` and keys for "held outside" | Quickstart B1 to B3 walk by keys after `resume()` and walk off the burning path after the inside hit (R17). |

## Lessons from bosses part 1 built in

- Boss health barely sets fight length (a ~30 s floor of walking in, pauses and warnings for Anvil); Streak has no such floor (it flies in), so its health matters more and is tuned from the full lab, never from a bench estimate (R15).
- A long boss fight keeps the halved spawn rate on and moves spec 008's band; the band is restored together with the boss tuning in the last slice, with `pnpm balance` before and after (Band and Spread PASS) in that PR (T032 to T034).
- Any new boss moves the band: slices 1 and 2 put an informative full-lab report in their PRs; CI's lab tests stop at minute 5 and stay green throughout.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, option or dependency; both bosses reuse the boss pipeline, warning language and HUD. |
| II. Original content | PASS | Names, art (PR #167), attacks, numbers, sounds and text are original; telegraphed attacks are a genre convention. |
| III. Deterministic core | PASS | All rules in `src/core/` with fixed ticks; integer turn angles; no new random draws; new data (round, counter, path points, burns) is plain and in the hash; events carry the kind for the view; co-op setup carries the test boss. |
| IV. Spec-driven factory | PASS | Issue #83, spec merged (PR #173); plan, tasks and four slices; no deploy change. |
| V. Proof of Done | PASS | Unit tests per rule and scenario; full lab in slice 4; Web QA per quickstart for each `ui` slice. |
| VI. Proportionate rigor | PASS | Core tests and one test per acceptance scenario; QA once per scenario; cases outside normal play under "Later". |
| VII. Desktop and touch | PASS | Dodging is plain movement; the boss bar with the longer names is checked at four sizes; work per frame bounded. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Later (not built, not tested)

- Streak recycled beyond 1400 units during a dash or a burn (its target is within 300 when a path starts and it hovers 160 to 200 out).
- Two heroes on one burning path in co-op beyond the per-hero rule (each is hurt on its own; no extra rule).
- Tuning of the return rounds (the lab plays to 10:00, spec "Later").

## Project Structure

### Documentation (this feature)

```text
specs/024-bosses-streak-glyph/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI, lab and Web QA guide)
├── contracts/
│   ├── debug-api.md     # ?boss=<kind>[:<round>], round, moves, path warnings, burns, runes, angle, streakDash, 18 sounds
│   └── lab-cli.md       # bot and burning paths, Bosses table for three bosses, Boss targets (a) and (c)
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── bosses.ts      # order, round, health, pause, moves and pairs, Streak and Glyph walks, path, runes, beam, landing, dash, burns
├── areas.ts       # path lanes and overlapsPath
├── types.ts, balance.ts, enemies.ts, run.ts (step 6b), collision.ts (who is pushed out of heroes), combat.ts, events.ts
src/assets/manifest.ts, src/render/{characterView,visuals,warningShape,runeTiles}.ts, src/render/effects/*
src/audio/{select,player}.ts
src/ui/text.ts
src/scenes/{GameScene,BossLayer,EffectsLayer,RoomScene}.ts
src/debug/{api,flags}.ts
src/net/{protocol,stateCodec}.ts
lab/{bot,play,report}.ts
tests/core, tests/render, tests/audio, tests/assets, tests/ui, tests/debug, tests/net, tests/lab
README.md, CLAUDE.md       # last slice
```

**Structure Decision**: single project as in earlier features; one new pure view helper (rune tiles); the rest extends spec 019's modules.

## Slices

Four slices, one PR each; tasks.md gives the task IDs and dependencies. The plan docs ride with slice 1's PR.

| Slice | Content | Visible to the player | Risk | Web QA |
|---|---|---|---|---|
| 1. Rounds + Streak | Kinds, rounds, health and pause by round, the move counter, landing regrouped, burns, Streak's walk, path, dash and burn, `?boss=` with rounds (co-op setup too), snapshot, the bot's burn rule, Streak's sprite, path and burn drawn, names; `BOSS_ORDER` Anvil, Streak, Anvil | Yes (`ui`) | High (game loop, collision, determinism, co-op setup) | B1 (no sounds yet) |
| 2. Glyph | Glyph's float, no contact damage, Runes and Beam, the order Anvil, Streak, Glyph, its sprite, bob, rune tiles, beam and eye glow | Yes (`ui`) | High (game loop, collision, determinism) | B2 (no sounds yet) |
| 3. Pairs and feel | Pairs from round 2 with their fairness, sounds, afterimages, impacts by kind, pose cues, the bar at four sizes | Yes (`ui`) | High (pairs in the core loop) | B1 and B2 sounds, B3 |
| 4. Lab, tuning, docs | Bosses table for three bosses, tuning of Streak's and Glyph's health with the band restored, frame rate, README, CLAUDE.md | Yes (`ui`): tuned health | Medium (balance numbers) | B4 |

## Verification

- Unit: SC-001 (`tests/core/bosses.test.ts`), SC-002 (`tests/core/attacks.test.ts`, `tests/core/areas.test.ts`).
- CI balance: spec 008's band, spec 019's `bosses-*`, spec 009's and spec 018's pins unchanged (runs to minute 5).
- Lab: before and after per-hero table, Bosses table and damage bench in slice 4 (SC-006).
- Web QA: [quickstart.md](./quickstart.md) B1 to B4 (SC-003 to SC-005).

## Complexity Tracking

None.
