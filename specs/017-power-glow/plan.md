# Implementation Plan: Light and glow for the powers

**Branch**: `017-power-glow-plan` (docs ship in the first slice PR) | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/017-power-glow/spec.md` (GitHub issue #77), building on specs 005, 008, 009, 011, 012, 013, 014 and 015

## Summary

The view gains an effects engine that reads the run state and the step's events after every run tick (also inside `step(ticks)`), detects what started (an enemy gone, a gem that starts flying, a level that went up, a strike, swipe, volley, landing or pulse), and keeps tick-aged particles, trails and lights under three fixed caps with the drop order of FR-006. The field is lit with Phaser 4 point lights from a fixed pool of 12 (one per hero, a reserve of 4 for flashes, the rest for steady sources) over a darker ambient; every effect is drawn as additive blocky shapes in two Graphics objects redrawn per frame; no bloom. The enemy hit flash becomes an additive tint. Options gains a Reduce effects switch saved in its own storage entry, with a paired row on short landscape screens. `snapshot().effects` reports the setting, counts and starts. No file under `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2 (lights, `TintModes.ADD`, `BlendModes.ADD`, `Graphics`), Vite 8, Vitest 5; no new dependencies

**Storage**: one new local storage entry `blocky-survivors.effects` (`{"reduce":false}`), same fallback as the sound settings

**Testing**: Vitest for the pure modules (effects settings parsing and store fallback, the cap rule, start detection per acceptance scenario, the Options layout at the five sizes, the snapshot shape, the additive hit tint strength); Web QA per [quickstart.md](./quickstart.md); spec 012's SC-005 frame-rate check

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); WebGL required for lights (Phaser `AUTO` already picks WebGL on every supported browser)

**Project Type**: static single-page browser game

**Performance Goals**: spec 012 SC-005 unchanged (median ≤ 18 ms, none above 50 ms at 390×844, 4× throttling, 100 enemies, six weapons); per-frame work bounded by `PARTICLE_CAP` 256, `TRAIL_CAP` 64, `LIGHT_CAP` 12, `ENEMY_CAP` and `GEM_CAP`

**Constraints**: no file in `src/core/` changes; effects age in run ticks and hold while the run holds; randomness view-only; HUD, joystick and menus unlit and unshaken; colours and sizes in the manifest

**Scale/Scope**: `src/render/effects/` (new: engine, budget, particles, random, weapons, moments, shake, arcs, service), `src/scenes/EffectsLayer.ts` (new), `src/scenes/GameScene.ts`, `src/scenes/OptionsScene.ts`, `src/save/effectsSettings.ts` (new), `src/ui/optionsLayout.ts`, `src/ui/text.ts`, `src/render/visuals.ts`, `src/render/characterView.ts`, `src/assets/manifest.ts`, `src/debug/api.ts`, `src/main.ts`, tests, README.md, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Phaser 4 point lights on the floor and characters, fixed pool of 12, `render.maxLights` 12, darker ambient, brighter grid texture** (R1); the additive fake-light fallback is chosen instead if slice 1's throttled measurement fails (R10).
2. **No bloom or vignette; glow from additive square halos** (R2).
3. **Own tick-aged particle pool drawn as additive squares** (R3), not Phaser's emitters, so effects hold while the run holds and `step(ticks)` ages them.
4. **One pure effects engine processed after every `stepRun`, also inside `step(ticks)`, `choose()` and `giveUp()`** (R4).
5. **Caps 256 particles (64 reduced), 64 trails, 12 lights; a pure `grant` rule; particles, then trail, then light are dropped** (R5).
6. **Starts read from state diffs and slot ticks** (R6); Pulse from its timer (its `pulse` event is shared with Emberstep), Bolt sparks from vanished Bolts near a hit enemy, shatter from vanished enemy ids.
7. **Light budget: heroes always, a reserve of 4 for flashes, steady pool by priority** (R7).
8. **Additive hit tint, falling over 6 ticks; `drawn()` unchanged** (R8).
9. **Reduce effects: own store, page-level `Effects` service, and Pulse's grid light-up turned off with its warm flash** (R9).
10. **Shake on run ticks, main camera only** (R11); **arc jitter and flicker from the run tick** (R12).
11. **Options: four stacked rows, or Mute and Reduce effects paired on short landscape** (R14).
12. **Engine reset on every `startRun()` (Restart and Change hero); page-level counters kept** (R15).

### Spec review notes (PR #112)

The Code Reviewer's hints and inline notes on [PR #112](https://github.com/dudusotero/blocky-survivors/pull/112#pullrequestreview-6273773441), each verified against `main` (80d19b6):

1. **Reserve light budget for flashes**: steady lights (up to 8 Satellites by `MAX_SATELLITES`, 4 drones, up to 100 Emberstep tiles) could fill the budget forever. `FLASH_RESERVE` = 4 of `LIGHT_CAP` = 12 is never used by steady sources; Emberstep gets one light per player, not per tile (R7, T003, T026).
2. **Reset the enemy-id diff on Restart and Change hero**: `GameScene` is one instance per page (`src/main.ts`), so `startRun()` calls `engine.reset()` on both paths (R15, T010); a unit test covers it (T008).
3. **Measure lighting and bloom first**: slice 1 measures `main`, lighting with 12 lights and the fake-light fallback before any weapon effect (R10, T013); bloom is not used (R2).
4. **`step(ticks)` and FR-007's counts**: the engine runs after each `stepRun` inside `step` (R4, T010).
5. **Options at 640×280 and 375×548**: four stacked 56 px rows need 288 px at 640×280 (248 free); a paired Mute | Reduce effects row there, stacked elsewhere; 375×548 stacks (R14, T035).
6. **Pulse grid light-up missing from FR-005's lists**: settled: Reduce effects turns it off with Pulse's warm flash; the shockwave stays (R9, T038). Wording fix in slice 1 (T014).
7. **Jitter vs hold on a paused screen** and **Stamper's growing shadow**: jitter and flicker from the run tick (R12); the shadow grows to the impact size (R13). Wording fixes in slice 1 (T014).
8. **Hit flash kept under Reduce effects** (issue says "turns off flashes"): kept, as the spec's auto-answered clarification says; listed for the owner in the report, not changed here.
9. **CLAUDE.md** ("nothing else is saved", `snapshot()` paragraph, contract list): T046.

### Analysis fixes (`/speckit-analyze`)

First run (spec, plan, tasks, data model, constitution); no CRITICAL findings.

- HIGH (coverage, constrained fields): the `Effect` fields of data-model.md had no `Entity.field` citation in any task, and the citations for the effects setting, particles, trails and the Options rect named sections rather than fields. Fixed: data-model.md names `EffectsSettings.reduce`, `Particle.*`, `Trail.points` and `OptionsLayout.reduceEffects`; T003, T005, T007, T033 and T035 cite each field.
- MEDIUM (inconsistency): the slice table had slice 4 depending on slices 1 and 2 while tasks.md needed slice 3's beam flash for T038. Fixed: slice 4 depends on 1–3 (its store and layout tasks can still start after slice 1).
- MEDIUM (inconsistency): tasks.md said T031 touches no file of slice 2, but T018 and T031 both edit `src/render/visuals.ts` (different functions). Fixed in both parallel notes.
- MEDIUM (spec wording): FR-005's lists omit Pulse's grid light-up; settled in research.md R9 (turned off with the warm flash) and fixed as wording in slice 1 (T014), as the spec reviewer suggested.
- LOW (ambiguity): "a little darker" and "easy to read" are judged on Web QA screenshots against `main` (spec Assumptions); T015 and T026 tune the manifest values on those screenshots. Kept.
- LOW (terminology): research.md R7 quotes the reviewer's "up to 6 Satellites"; `MAX_SATELLITES` is 8, which the plan and R7's priority list use. Kept as a quote.

Re-run after the fixes: no CRITICAL or HIGH findings; FR-001 to FR-008 and SC-001 to SC-006 each map to at least one task (100% coverage); every constrained field of data-model.md is cited by an implementing task.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One switch on the existing Options screen, one storage entry the spec requires; no new dependency, screen or art file (one generated texture); no bloom. |
| II. Original content | PASS | Original blocky sparks, rings, fragments and colours behind manifest keys; genre conventions only. |
| III. Deterministic core | PASS | No file in `src/core/` changes; effects read state and events only; view randomness in `src/render/effects/random.ts`; the hash check of SC-006 runs with Reduce effects off, on and on `main` (T043). |
| IV. Spec-driven factory | PASS | Issue #77, spec merged (#112); plan, tasks, five slices; no deploy change. |
| V. Proof of Done | PASS | Every slice is `ui` with Web QA at 1280×720 and 390×844 per quickstart.md; unit tests for each pure module. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario that runs without Phaser (detection of shatter, streak and beam; settings toggle and reload via the store; caps under Reduce effects), plus the pure rules SC-006 names (settings parsing and fallback, the cap rule); no tests for effect timing or drawing; the frame-rate check runs once in the last slice, the lighting cost once in slice 1. |
| VII. Desktop and touch | PASS | Switch reachable by keys and a 56 px button; Options fits at 1280×720, 390×844, 844×390, 640×280 and 375×548; work per frame bounded by caps; SC-005 re-measured. |

Post-design re-check: PASS, no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/017-power-glow/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/render/effects/budget.ts     # caps, FLASH_RESERVE, grant(request, live, caps) (new, pure)
src/render/effects/random.ts     # view-only xorshift and tick hash (new, pure)
src/render/effects/particles.ts  # tick-aged particle pool and trails (new, pure)
src/render/effects/engine.ts     # view memory, tick(state), reset(), live effects (new, pure)
src/render/effects/weapons.ts    # weapon detectors and shapes (new, pure)
src/render/effects/moments.ts    # shatter, gem glow and streak, level-up beam (new, pure)
src/render/effects/arcs.ts       # jaggedArc (new, pure)
src/render/effects/shake.ts      # shakeOffset(age) (new, pure)
src/render/effects/service.ts    # page-level Effects: setting, caps, live, peak, started (new)
src/scenes/EffectsLayer.ts       # Graphics floorFx/airFx, light pool, draws engine output (new)
src/scenes/GameScene.ts          # engine calls, lighting on floor and characters, shake
src/scenes/OptionsScene.ts       # Reduce effects row
src/save/effectsSettings.ts      # key, parse, store with fallback (new)
src/ui/optionsLayout.ts          # reduceEffects rect, paired row on short screens
src/ui/text.ts                   # reduceEffects
src/render/visuals.ts            # additive hit tint; Pulse draw without flash square
src/render/characterView.ts      # tintOf hit strength
src/assets/manifest.ts           # LIGHTING, EFFECT_STYLE, effect.glowSoft; effect.pulseFlash removed
src/debug/api.ts                 # snapshot().effects
src/main.ts                      # render.maxLights, Effects service wiring
tests/render/effects/*.test.ts (new), tests/save/effectsSettings.test.ts (new), tests/ui/optionsLayout.test.ts, tests/debug/api.test.ts, tests/render/tint.test.ts, tests/render/pulse.test.ts, tests/assets/manifest.test.ts
README.md, CLAUDE.md
```

**Structure Decision**: the existing single-project layout; one new directory `src/render/effects/` for the pure effects modules (and `tests/render/effects/`), since the effects are view code that the scenes draw.

## Slices

Five slices, five PRs, in this order; plan docs ride with slice 1. Risk tiers per PROJECTS.md (high: game loop and timing, input, save data, determinism of `src/core`).

| Slice | Phases / tasks | Tier | `ui` label | Depends on | Parallel |
|---|---|---|---|---|---|
| 1. Engine and mood | Phase 1–2, US1 mood: T001–T015 | high (game loop: per-tick hook in `update`, `step`, `choose`, `giveUp`) | yes (darker field, hero lights) | – | – |
| 2. Weapon effects | US1: T016–T026 | normal | yes | 1 | with 3 |
| 3. Shared moments | US2: T027–T032 | normal | yes | 1 | with 2 |
| 4. Reduce effects | US3: T033–T040 | high (save data, Options input) | yes | 1, 2, 3 (T038 covers every flash, the beam flash included) | settings store and Options layout (T033–T035) can start after 1 |
| 5. Phone check and docs | US4, polish: T041–T047 | normal | yes (frame-rate check with every effect on) | 1–4 | – |

Slices 2 and 3 touch disjoint files except `src/render/effects/engine.ts` (one registration line each), `src/assets/manifest.ts` (separate `EFFECT_STYLE` entries) and `src/render/visuals.ts` (`drawPulse` vs `applyTint`); the second to merge rebases.

## Complexity Tracking

No violations.
