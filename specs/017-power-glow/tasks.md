---
description: "Task list for light and glow for the powers"
---

# Tasks: Light and glow for the powers

**Input**: Design documents from `specs/017-power-glow/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the pure modules SC-006 names (effects setting parsing and fallback, the cap rule) and one test per acceptance scenario that runs without Phaser (weapon effect starts, shatter, gem streak, level-up beam, Reduce effects toggle and reload through the store, no flash or shake and the reduced particle cap under Reduce effects), the engine reset, the Options layout at its screen sizes and the snapshot shape. Drawing, looks and timing are checked once by Web QA per [quickstart.md](./quickstart.md). No tests for effect durations or cases under the spec's Later.

**Organization**: five slices, five PRs (plan.md Slices); the plan docs ride with slice 1. No task changes a file under `src/core/`. Tasks marked **⚠ high-risk** touch the game loop, input or save data.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 the build lights up the arena, US2 kills, gems and level-ups, US3 Reduce effects, US4 still smooth on a phone)

---

## Phase 1: Setup (slice 1)

- [x] T001 In src/assets/manifest.ts add `LIGHTING` (ambient `0xbcc0d0` on the characters, per-hero light colour Dash `0x4fe3ff`, Brick `0xff6a3a`, Orbit `0xffc83a`, radius 240, intensity 0.8, floor glow opacity; values tuned by T015 after the T013 hybrid, research.md R1, R10) and an `EFFECT_STYLE` table with an entry per effect kind (core colour, halo colour, sizes in world units), the generated texture key `effect.glowSoft` (64 px soft round falloff), and filled grid texture colours a little darker than today's background (the floor is not lit per pixel, research.md R1, R10) (research.md R1, R2, R16); extend tests/assets/manifest.test.ts for the new keys
- [x] T002 [P] Create src/render/effects/random.ts: a view-only xorshift source (`createViewRandom(seed)`, seeded once per page from `Math.random()` in the scene, injectable in tests) and `tickHash(tick, index)` for jitter that changes only with the run tick (research.md R3, R12); unit test in tests/render/effects/random.test.ts (same seed, same sequence)

---

## Phase 2: Foundational — effects engine, caps and test mode (blocking, slice 1)

**Goal**: an engine that sees every run tick, counts starts and keeps live counts under the caps, drawn by one layer, readable in `snapshot().effects`.

- [x] T003 [P] Create src/render/effects/budget.ts with `PARTICLE_CAP`, `REDUCED_PARTICLE_CAP`, `REDUCED_BURST`, `TRAIL_CAP`, `LIGHT_CAP`, `FLASH_RESERVE`, the `Caps`/`Counts` types, `capsFor(reduce)`, `grant(request, live, caps)` and `assignSteadyLights(sources, players, liveFlashes)` per data-model.md Caps (`PARTICLE_CAP`, `REDUCED_PARTICLE_CAP`, `REDUCED_BURST`, `TRAIL_CAP`, `LIGHT_CAP`, `FLASH_RESERVE`, `grant` and the light rule) and research.md R5, R7
- [x] T004 [P] Unit tests in tests/render/effects/budget.test.ts for the FR-006 cap rule (SC-006): particles granted partially up to the cap and none at the cap; trail refused at `TRAIL_CAP`; a flash light granted only while fewer than `FLASH_RESERVE` flash lights are live; hero lights always granted; steady lights never use the reserve and follow the priority order; `capsFor(true).particles` is 64 = 256 / 4
- [x] T005 Create src/render/effects/particles.ts: a pool of `PARTICLE_CAP` particle records and trails per data-model.md `Particle.active`, `Particle.startTick`, `Particle.life`, `Particle.x`, `Particle.y`, `Particle.vx`, `Particle.vy`, `Particle.spin`, `Particle.size`, `Particle.color` and `Trail.points` (position, rotation and alpha as pure functions of age in ticks plus the frame fraction; release at end of life; live counts), using src/render/effects/random.ts for directions (research.md R3)
- [x] T006 Create src/render/effects/service.ts: the page-level `Effects` service per data-model.md Effects service (`reduce()` held in memory for now, `setReduce`, `toggle`, `caps()`, `live`, `peak`, `started` with every key of contracts/debug-api.md at 0); in src/main.ts create it once, pass it to `GameScene`, and set `render: { maxLights: LIGHT_CAP }` in the game config (research.md R1, R9)
- [x] T007 ⚠ high-risk (game loop) Create src/render/effects/engine.ts: `EffectsEngine` holding live effects per data-model.md `Effect.kind`, `Effect.player`, `Effect.x`, `Effect.y`, `Effect.startTick`, `Effect.duration`, `Effect.particles`, `Effect.trail`, `Effect.light` and `Effect.colors`, with the memory of data-model.md Engine memory, `tick(state)` (end finished effects, run the registered detectors, `grant` each start, record particles, trail and light, bump `service.started`, update `live` and `peak`), `reset()` (clears memory, live effects and the shake, keeps `started` and `peak`), `frame(tick, alpha)` output for the layer, and a detector registry so src/render/effects/weapons.ts and src/render/effects/moments.ts each register their own (research.md R4, R6, R15)
- [x] T008 Unit tests in tests/render/effects/engine.test.ts with hand-built run states: a start counted in `started` also when it ends before any frame (several `tick` calls, no `frame`), `peak` keeps the highest live counts, and after `reset()` a state whose enemies all differ from the previous run's starts no shatter (the review's Restart and Change hero hint)
- [x] T009 Create src/scenes/EffectsLayer.ts: two additive `Graphics` objects (`floorFx` for the ground layer, `airFx` for the air layer) redrawn every frame from `engine.frame(tick, alpha)`, the `effect.glowSoft` texture generated once, and a fixed pool of `LIGHT_CAP` Phaser lights created once (`this.lights.enable().setAmbientColor(LIGHTING.ambient)`, `z = radius × 0.5`), each paired with an additive `effect.glowSoft` floor glow (research.md R10 hybrid), moved and switched on or off per frame, never added or removed (research.md R1, R13)
- [x] T010 ⚠ high-risk (game loop) In src/scenes/GameScene.ts: create the engine and `EffectsLayer`, add `floorFx` to the ground layer above the gem slides and under the character shadows and `airFx` to the air layer last, keep both out of the UI camera; add the lights' additive floor glows to the ground layer right over the grid (the grid itself stays unlit, research.md R1, R10); `setLighting(true)` on every hero and enemy image only (not the grid, shadows, gems, weapons or interface); call `engine.tick(this.state)` after every `stepRun` that advanced the run in `update` (next to `playEvents`), in `step(ticks)`'s loop, in `choose()` and in `giveUp()`; call `engine.reset()` in `startRun()`, and `engine.reset()` with `setFrameLights(0)` on the scene's shutdown so the live counts read 0 after leaving a run; draw the layer at the end of `draw(alpha)` with the run tick (research.md R4, R13, R15)
- [x] T011 In src/debug/api.ts add the top-level `effects` field of contracts/debug-api.md (frozen copies of `reduce`, `live`, `peak`, `caps`, `started`), read from the `Effects` service passed by src/main.ts to `installDebugApi`, present before any run; extend tests/debug/api.test.ts for its shape and presence on the title scene (FR-007)

**Checkpoint**: `pnpm typecheck`, `pnpm test` and `pnpm lint` pass; the game plays as before with `snapshot().effects` at zero starts.

---

## Phase 3: User Story 1 — the build lights up the arena: mood (P1, slice 1)

**Independent Test**: quickstart.md Q0 and Q1.

- [x] T012 [US1] In src/scenes/EffectsLayer.ts give each living player's hero its steady light at the hero's centre in `LIGHTING`'s hero colour (always kept, data-model.md light rule), the ambient from `LIGHTING`, and nothing on the HUD, joystick or menus (they are on the UI camera and unlit) (FR-001, research.md R1)
- [x] T013 [US1] Measure the lighting cost per quickstart.md Q0 on `main`, with lighting and all 12 lights on, and with the fake-light fallback of research.md R1; record the three rows of the research.md R10 table; if per-pixel lights miss spec 012 SC-005's targets and the fallback meets them, switch `EffectsLayer`'s light pool to additive light sprites behind the same interface and note it in research.md R1
- [x] T014 [US1] Spec wording fixes in specs/017-power-glow/spec.md, wording only (constitution VI, research.md R17): FR-005's turned-off list names "Pulse's warm flash and grid light-up"; FR-004 adds "(jitter and flicker change only while the run advances)" after "as spec 013's tints do"; "Changes to earlier specs" adds "Stamper's shadow grows to the impact size as the block falls"; record the slice-1 hash of quickstart.md Q6 on `main` in the PR description
- [x] T015 [US1] Run quickstart.md Q1 locally at 1280×720 and 390×844 for the three heroes and tune `LIGHTING` (ambient, grid brightness, radius, intensity) in src/assets/manifest.ts until the floor around the hero is lit in its colour on a field a little darker than `main` and enemies stay easy to read (SC-003)

**Checkpoint (slice 1 PR)**: lint, typecheck, test, build; Web QA Q1; research.md R10 filled for Q0.

---

## Phase 4: User Story 1 — weapon effects (P1, slice 2)

**Independent Test**: quickstart.md Q2.

- [x] T016 [US1] Create src/render/effects/weapons.ts and register its detectors with the engine: Bolt muzzle flash (new Bolt ids of an owner this tick) and `boltSparks` (a Bolt id gone near an enemy hit this tick, not at range end), Bolt dart glow and short trail (research.md R6); draw them in `airFx`
- [x] T017 [US1] Unit tests in tests/render/effects/weapons.test.ts for US1 AS1's starts from hand-built consecutive states: `boltSparks` on a Bolt gone next to a hit enemy and none on a Bolt that reached its range; `pulseWave` from the Pulse slot's timer and none on an Emberstep-only `pulse` event; `hopwireArc` when `strike.tick` equals the tick; `stamperImpact` on a landing; `swathSweep` and `tagalongTracer` on their tick
- [x] T018 [US1] Pulse in src/render/effects/weapons.ts and src/render/visuals.ts: square shockwave from the hero to the area's edge with a glow, the grid inside the area lit for a moment (`pulseGrid`), a warm flash light, a faint glowing edge between pulses; remove the flash square (`effect.pulseFlash` key in src/assets/manifest.ts, `pulseFlashes` in src/scenes/GameScene.ts, the flash part of `drawPulse`) and update tests/render/pulse.test.ts (FR-002)
- [x] T019 [US1] Satellites in src/render/effects/weapons.ts: glowing gold blocks (additive halo), short afterimage trails, a steady light source each, tethers shimmering with the run tick (FR-002)
- [x] T020 [US1] Create src/render/effects/arcs.ts with `jaggedArc(from, to, tick, index)` (jitter from `tickHash`, research.md R12) and draw Hopwire's links as flickering jagged arcs with sparks at each hit, replacing the straight `drawTether` links in src/scenes/GameScene.ts `drawHopwireLinks` (FR-002)
- [x] T021 [US1] Create src/render/effects/shake.ts (`shakeOffset(age)`: at most 3 world units, 6 ticks, research.md R11) and apply it to the main camera only in src/scenes/GameScene.ts `draw` (`cameraCentre` stays unshaken); Stamper in src/render/effects/weapons.ts: the shadow grows to the impact size as the block falls, and on landing an impact flash light, a ring of square dust in `floorFx` and one shake per tick (FR-002)
- [x] T022 [P] [US1] Skimmer in src/render/effects/weapons.ts: the tile spins (rotation from age), a short motion trail and a soft glow (FR-002)
- [x] T023 [P] [US1] Swath in src/render/effects/weapons.ts: a bright sweep that fades from its leading edge over the bar's 10 ticks, with sparks on the enemies whose health dropped this tick inside the swipe (FR-002)
- [x] T024 [P] [US1] Emberstep in src/render/effects/weapons.ts: tiles flicker with the run tick, rising ember particles, a warm steady light at the newest tile per player, a flare (flash light) when the slot's timer restarts on a burn (FR-002, research.md R6, R7)
- [x] T025 [P] [US1] Tagalong in src/render/effects/weapons.ts: drones blink with small lights (steady sources), each shot a thin glowing tracer with a spark on the target (FR-002)
- [x] T026 [US1] In src/scenes/EffectsLayer.ts assign the steady light sources (Satellites nearest the hero, Tagalong drones, Emberstep's newest tile) to the light pool with `assignSteadyLights` per data-model.md light rule, leaving `FLASH_RESERVE` for flashes (research.md R7); then run quickstart.md Q2 at both sizes and tune `EFFECT_STYLE` so every enemy and gem stays easy to tell apart (SC-001)

**Checkpoint (slice 2 PR)**: lint, typecheck, test, build; Web QA Q2.

---

## Phase 5: User Story 2 — kills, gems and level-ups (P1, slice 3)

**Independent Test**: quickstart.md Q3.

- [ ] T027 [P] [US2] Create src/render/effects/moments.ts and register `shatter`: an enemy id of the previous tick gone now starts a burst of a few square fragments in that enemy kind's two manifest colours at its last position, flying out, spinning and fading, drawn in `airFx` (FR-003, research.md R6)
- [ ] T028 [US2] Gems in src/render/effects/moments.ts: a soft glow under each gem pulsing with the run tick, stronger for `pickup.xpMedium` and `pickup.xpLarge`, in `floorFx`; `gemStreak` when a gem's `target` goes from −1 to a player id, a short trail while it flies (FR-003)
- [ ] T029 [US2] Level-up in src/render/effects/moments.ts: `levelUpBeam` when a player's `level` rose, a vertical beam of light and a square ring through the hero with a beam flash (flash light); a beam whose level-up holds the run on its offer starts on the next tick the run advances (after `choose()`), an auto-picked Breather level-up plays it at once (FR-003, research.md R6)
- [ ] T030 [US2] Unit tests in tests/render/effects/moments.test.ts for US2 AS1–AS3 from hand-built consecutive states: an enemy gone starts one `shatter` per enemy with its kind's colours; a gem turning `flying` starts one `gemStreak`; a level rise starts one `levelUpBeam`, held while an offer is pending and started when the run advances
- [ ] T031 [P] [US2] Additive hit flash: `tintOf` in src/render/characterView.ts returns `{ kind: 'hit', strength }` falling over the 6 ticks, and `applyTint` in src/render/visuals.ts draws it with `TintModes.ADD` (white at that strength); `drawn()` keeps reporting the kind only; update tests/render/tint.test.ts (FR-003, research.md R8)
- [ ] T032 [US2] Run quickstart.md Q3 locally (shatter, streak, beam as Dash; the Slab under Pulse as Brick at tick 10800) and tune `EFFECT_STYLE` so fragments, streaks and beams never hide an enemy or gem for more than a moment and the Slab keeps its outline (SC-002)

**Checkpoint (slice 3 PR)**: lint, typecheck, test, build; Web QA Q3.

---

## Phase 6: User Story 3 — Reduce effects (P2, slice 4)

**Independent Test**: quickstart.md Q4.

- [ ] T033 [P] [US3] ⚠ high-risk (save data) Create src/save/effectsSettings.ts with `EFFECTS_SETTINGS_KEY`, `DEFAULT_EFFECTS_SETTINGS`, `parseEffectsSettings(raw)` and `createEffectsSettingsStore(storage)` mirroring src/save/soundSettings.ts, per data-model.md `EffectsSettings.reduce` (FR-005, research.md R9)
- [ ] T034 [P] [US3] Unit tests in tests/save/effectsSettings.test.ts (SC-006): parsing of a valid entry, a missing field, a wrong type, unreadable JSON and a non-object; US3 AS1: writing `reduce: true` and reading through a new store over the same storage gives true (reload); blocked storage (getItem and setItem throw) keeps an in-memory copy without throwing
- [ ] T035 [P] [US3] In src/ui/optionsLayout.ts add `reduceEffects` per data-model.md `OptionsLayout.reduceEffects` and research.md R14 (four stacked rows when they fit, else Mute and Reduce effects paired in one row with the column up to `min(560, width − 32)`); in src/ui/text.ts add `reduceEffects: 'Reduce effects'`; extend tests/ui/optionsLayout.test.ts at 1280×720, 390×844, 844×390, 640×280 and 375×548: every rect inside the screen margins, no two overlapping, buttons 56 px tall, paired only at 640×280
- [ ] T036 [US3] ⚠ high-risk (save data) In src/render/effects/service.ts read the setting from the store at start and write it on every change; `setReduce` switches the caps (`capsFor`) and resets `peak` to `live`; in src/main.ts create the store over `browserStorage()` and pass it to the service, and pass the service to `OptionsScene` (FR-005, FR-007)
- [ ] T037 [US3] ⚠ high-risk (input) In src/scenes/OptionsScene.ts add the Reduce effects button ("Reduce effects: On/Off" from src/ui/text.ts) as the row between Mute and Back: Up/Down reach it, Enter or Space toggles it, a tap lifted over it toggles it; redraw it every frame like Mute (FR-005, contracts/debug-api.md Input)
- [ ] T038 [US3] Apply the setting in src/render/effects/engine.ts and src/scenes/EffectsLayer.ts: while `reduce` is on no flash light (Bolt muzzle, Pulse warm flash, Pulse grid light-up, Stamper impact flash, Emberstep flare, beam flash) and no shake starts and neither counts in `started.flash` or `started.shake`, each burst asks for at most `REDUCED_BURST` particles, and the reduced caps apply from the next frame, also while paused; effects already live are not cut short (FR-005, research.md R9)
- [ ] T039 [US3] Unit test in tests/render/effects/engine.test.ts for US3 AS2: with `reduce` on, states with Stamper landings and Pulse firings start `stamperImpact` and `pulseWave` but leave `started.flash` and `started.shake` unchanged, and `peak.particles` stays at or under 64
- [ ] T040 [US3] Run quickstart.md Q4 locally (keyboard from the pause screen at 1280×720, touch from the character select at 390×844, Options screenshots at the five sizes, the Brick `stamper:8` run with the switch on, reload, damaged and blocked storage) (SC-004)

**Checkpoint (slice 4 PR)**: lint, typecheck, test, build; Web QA Q4.

---

## Phase 7: User Story 4 — still smooth on a phone, and polish (P2, slice 5)

**Independent Test**: quickstart.md Q5 and Q6.

- [ ] T041 [US4] Run quickstart.md Q5 (spec 012 SC-005 with every effect on, Reduce effects off) and record the result, the peak counts and the final caps in the research.md R10 table (FR-006, SC-005)
- [ ] T042 [US4] If T041 misses a target: lower `PARTICLE_CAP`, `TRAIL_CAP` or `LIGHT_CAP` (and `render.maxLights`) in src/render/effects/budget.ts and src/main.ts, or the halo count per shape in `EFFECT_STYLE`, then measure once more and record it; otherwise note "no change" in research.md R10
- [ ] T043 [US4] Run quickstart.md Q6: the hash with Reduce effects off, on, and the `main` value recorded by T014 are equal; `git diff --stat origin/main...HEAD -- src/core` is empty (FR-007, SC-006)
- [ ] T044 [P] Update README.md: the description of how the game looks names the lighting (the darker field, the hero's light) and the effects of the powers, kills, gems and level-ups; the Options description names Reduce effects (FR-008)
- [ ] T045 [P] Update the README.md Roadmap: move "Light and glow for the powers" from Next to Done (as "Light and glow: the build lights up the arena, with an option to reduce effects.") and renumber Next from #82 (FR-008, SC-006)
- [ ] T046 [P] Update CLAUDE.md: the saved-data paragraph names `localStorage['blocky-survivors.effects']` (`{"reduce":false}`, `src/save/effectsSettings.ts`) next to the sound settings and no longer says nothing else is saved beyond those two; the `snapshot()` paragraph gains `effects` (reduce, live, peak, caps, started); the contract list gains `specs/017-power-glow/contracts/debug-api.md`; the Architecture list describes `src/render/effects/` and the new save module (research.md R17)
- [ ] T047 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, and the whole quickstart.md once as a smoke check (Q1–Q4 screenshots at both sizes) on the final build

**Checkpoint (slice 5 PR)**: CI green; Web QA Q5 and the smoke check.

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → Phase 3 (slice 1) block everything else.
- Slice 2 (Phase 4) and slice 3 (Phase 5) depend only on slice 1 and can be built in parallel: they share only the detector registration in src/render/effects/engine.ts, separate `EFFECT_STYLE` entries in src/assets/manifest.ts and separate functions of src/render/visuals.ts (`drawPulse` in T018, `applyTint` in T031); the second to merge rebases.
- Slice 4 (Phase 6) depends on slices 1–3; T033–T035 can start right after slice 1, T038–T040 need slice 2's flashes and shake and slice 3's beam flash so every flash of FR-005 is covered.
- Slice 5 (Phase 7) depends on slices 1–4.
- Within a phase: tests next to their module; `[P]` tasks touch different files.

## Parallel Examples

- Slice 1: T002, T003 and T004 together; then T005 and T006.
- Slice 2: after T016–T021, T022, T023, T024 and T025 together (each its own section of weapons.ts; split into small files if two agents work at once).
- Slice 3: T027 and T031 together.
- Slice 4: T033, T034 and T035 together.
- Slice 5: T044, T045 and T046 together.

## Implementation Strategy

MVP is slice 1 plus slice 2 (US1): the field lit by the heroes and every weapon glowing. Slice 3 adds the shared moments, slice 4 the Reduce effects switch, slice 5 the phone measurement with everything on and the docs. Each slice is a PR with the `ui` label and its own Web QA run.
