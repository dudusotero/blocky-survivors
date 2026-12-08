---
description: "Task list for heroes Brick and Orbit, passives and character select"
---

# Tasks: Heroes Brick and Orbit, passives and character select

**Input**: Design documents from `specs/003-heroes/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core game logic and pure helpers (constitution III and VI), one per rule and per unit-testable acceptance scenario; scenarios that need a browser are verified once by Web QA following [quickstart.md](./quickstart.md). No tests for hypothetical timing or ordering.

**Organization**: phases group the work by layer and user story so they map onto slice PRs (see "Slices" at the end): **Phase 1 + Phase 4 = slice 1** (foundation, Dash's passive, upgrade pool), **Phases 2–3 = slice 2** (Brick and Orbit rules), **Phase 5 = slice 3** (drawing the heroes and the character select), **Phases 6–7 = slice 4** (Restart and Change hero, polish).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US5)

---

## Phase 1: Foundational (hero kinds, run setup, Dash's passive) — slice 1

**Purpose**: the types, constants, hero table and derived stats every later task uses; the game still starts as Dash, now with its passive.

- [x] T001 Extend the plain types in src/core/types.ts per data-model.md: `HeroKind` (`dash | brick | orbit`), new `WeaponKind`, the four new `UpgradeKind` values, `RunConfig.heroes` replacing `RunConfig.playerCount`, and `Player.orbitAngle` and `Player.rehits` (`{ cube, until }[]`)
- [x] T002 [P] Add the constants of research.md R1–R6 in src/core/balance.ts: `DASH_SPEED_BONUS` (0.5), `DASH_PICKUP_BONUS` (32), per-hero half sizes, speeds and max health, `BRICK_DAMAGE_TAKEN` (0.625), `BRICK_REGEN` (0.0625), `ORBIT_COOLDOWN_FACTOR` (0.75), `ORBIT_XP_MULTIPLIER` (1.5), `PULSE_COOLDOWN` (150), `PULSE_HALF` (80), `PULSE_DAMAGE` (1), `PULSE_PUSH` (32), `PUSH_FALLBACK` (eight unit vectors as literals), `SATELLITE_COUNT` (2), `SATELLITE_RING` (28), `SATELLITE_HALF` (9; 12 since slice 2, review note b), `SATELLITE_SPEED` (84), `SATELLITE_DAMAGE` (1), `SATELLITE_REHIT` (32) and the new upgrade steps (16, 1, 1, 14); keep `HERO_SPEED` and `PICKUP_RADIUS` as the base values and update the `GEM_SPEED` comment (review note e)
- [x] T003 [P] Create src/core/trig.ts: `TURN` (5040) and `turnCosSin(units)` by octant reduction and Taylor polynomials with only `+ − × /` (research.md R4)
- [x] T004 [P] Unit test `turnCosSin` against `Math.cos`/`Math.sin` within 1e-9 at every 1/8 turn and a few hundred sample angles, exact 0/±1 on the axes, in tests/core/trig.test.ts
- [x] T005 Create src/core/heroes.ts: `HERO_KINDS`, `HERO_STATS` (half, speed, maxHealth, pickupBonus, weapon per hero, research.md R1) and `weaponTicks(player, base)` (Orbit: `Math.floor(base × 0.75)`)
- [x] T006 Rework src/core/upgrades.ts per contracts/core-api.md: `UPGRADE_KINDS` with the ten kinds in data-model.md order, `noUpgrades()` with all ten keys, `UPGRADE_WEAPON`, `upgradePool(player)`, and derived stats taking `Pick<Player, 'hero' | 'upgrades'>`: `heroHalf`, `heroSpeed`, `maxHealth`, `pickupRadius` from `HERO_STATS`, plus `pulseHalf`, `pulseDamage`, `satelliteCount`, `satelliteSpeed`, `rehitInterval`; `boltCooldown` goes through `weaponTicks`
- [x] T007 Build players from `RunConfig.heroes` in `createRun` (health `maxHealth(player)`, `orbitAngle` 0, `rehits` empty) in src/core/run.ts; use `heroHalf(player)` instead of `HERO_HALF` for contact overlap in src/core/combat.ts and for the collect distance in src/core/gems.ts
- [x] T008 Update every `createRun` caller to `heroes`: `GameScene.startRun` passes `['dash']` for now and the Bolt-pool `MAXED` constant gains `hero: 'dash'` in src/scenes/GameScene.ts; tests/core/*.test.ts, tests/core/scripts.ts and tests/debug/api.test.ts
- [x] T009 [P] Add `HERO_TEXT` (name, weapon line, passive line per hero), `selectHint`, `changeHero` and the `UPGRADE_TEXT` entries of the four new kinds (contracts/core-api.md) in src/ui/text.ts; extend tests/ui/text.test.ts so every `HeroKind` and `UpgradeKind` has non-empty strings
- [x] T010 [P] [US1] Unit tests in tests/core/heroes.test.ts: with the same held direction for 120 ticks Brick moves less far than Orbit and Orbit less far than Dash (SC-001); Dash's speed and pickup radius exceed `HERO_SPEED` and `PICKUP_RADIUS` (US1-3, SC-003); `GEM_SPEED` exceeds `heroSpeed` at max Quick Step for every hero kind (review note e, replacing the Dash-only pin in tests/core/upgrades.test.ts)
- [x] T011 [P] Add `hero` to each player in `snapshot()` (the ten upgrade keys come through `upgrades`) in src/debug/api.ts and extend tests/debug/api.test.ts (contracts/debug-api.md)

**Checkpoint**: the game plays as before with a faster Dash and a longer gem pull; all existing tests pass with the new run setup.

---

## Phase 2: User Story 2 — Brick with Pulse (core) — slice 2

**Goal**: Pulse, armor and regeneration as deterministic rules.

- [x] T012 [US2] In src/core/combat.ts: extract a shared `defeatCube(state, index)` (remove, count, drop a gem) used by Bolts and the new weapons; contact damage times the hero's contact factor (armor, 0.625 for Brick); a regeneration step after contact damage for living Brick players clamped to `maxHealth` (data-model.md steps 7–8), called from `stepRun` in src/core/run.ts
- [x] T013 [US2] Create src/core/weapons.ts with `firePulse(state, player)`: on cooldown 0 fire with or without a target, damage every overlapping Cube once by `pulseDamage`, push survivors `PULSE_PUSH` away from Brick with the `PUSH_FALLBACK[cube.id % 8]` direction when the offset is zero (review note a), reset the cooldown; make `fireWeapons` in src/core/combat.ts dispatch by `HERO_STATS[hero].weapon`
- [x] T014 [P] [US2] Unit tests in tests/core/pulse.test.ts: Pulse fires on an empty field and resets its cooldown; each reached Cube takes damage once per pulse and ends the tick farther from Brick, including three Cubes of different ids exactly on Brick's centre, with finite coordinates and a computable hash (review note a, US2-1, SC-002); a Brick run without input kills at least one Cube within 1800 ticks (SC-002)
- [x] T015 [P] [US2] Unit tests in tests/core/combat.test.ts: Brick loses less health than Dash from the same touch; Brick's health rises while untouched, never above its maximum, and not at 0 health (US2-2, SC-003)

---

## Phase 3: User Story 3 — Orbit with Satellites (core) — slice 2

**Goal**: circling satellites with a bounded re-hit memory, and Orbit's passive.

- [x] T016 [US3] Add the Satellites step to src/core/weapons.ts per data-model.md step 6: advance `orbitAngle` by `satelliteSpeed`, `satellitePositions(player)` from `turnCosSin` at evenly spaced integer offsets, prune `rehits` of expired entries and Cubes no longer alive (review note d), hit each overlapping Cube without an entry once (shared memory for all satellites), append `{ cube, until: tick + rehitInterval }` for survivors
- [x] T017 [US3] Orbit's experience multiplier (`xpPerGem`, 1.5) in `gainXp` in src/core/gems.ts
- [x] T018 [P] [US3] Unit tests in tests/core/satellites.test.ts: satellites stay at `SATELLITE_RING` from Orbit, evenly spaced, and follow it; a Cube on Orbit's centre is hit within one turn (review note b); the same Cube is not hit again before the re-hit interval (US3-1, SC-002); entries of killed Cubes are gone the next tick and the memory never exceeds the live Cube count over 3600 ticks (review note d); a third satellite appears after Extra Satellite (SC-004); an Orbit run without input kills a Cube within 1800 ticks (SC-002)
- [x] T019 [P] [US3] Unit tests in tests/core/gems.test.ts and tests/core/heroes.test.ts: Orbit gains 1.5 experience per gem where Dash gains 1, and Orbit's re-hit interval (24) is shorter than `SATELLITE_REHIT` (US3-2, SC-003)

---

## Phase 4: User Story 4 — upgrades for the hero's own weapon — slice 1

**Goal**: the pool split; it needs only Phase 1 (the effects of the new kinds are read by Phases 2–3).

- [x] T020 [US4] Draw offers from `upgradePool(player)` in src/core/offers.ts (same RNG draws as before; for Dash the pool equals spec 002's)
- [x] T021 [P] [US4] Unit tests in tests/core/offers.test.ts: over 200 level-ups for each hero every offered kind is general or for that hero's weapon (US4-1, SC-004); Dash's offers for a fixed seed and script are unchanged by the split
- [x] T022 [P] [US4] Extend tests/core/determinism.test.ts: for each hero, the same seed, hero and commands give the same hash after every tick over 3600 ticks (SC-006, unit part)

**Checkpoint (slice 1)**: core foundation, Dash's passive and the pool split merged; Brick and Orbit exist in the core but are not playable yet.

---

## Phase 5: User Story 1 — draw the heroes and choose one (keyboard and touch) — slice 3

**Goal**: the title screen becomes the character select; every hero is drawn with its weapon.

- [ ] T023 [P] [US1] Add `weapon.satellite` and `effect.pulse` and an optional `alpha` to src/assets/manifest.ts; honour `alpha` in `addVisual` and add a helper that sizes and shows the Pulse visual from `pulseHalf` and the wave age in src/render/visuals.ts
- [ ] T024 [US1] In src/scenes/GameScene.ts: `init(data)` keeps the session's hero (default `dash`) and `startRun` passes `[hero]`; each player's visual from its hero kind; a satellite `VisualPool` of `PLAYER_COUNT × 7` drawn from `satellitePositions` around the interpolated hero; one Pulse visual per player drawn for 12 ticks after each firing; the health bar uses the hero's `maxHealth`
- [ ] T025 [US1] Turn src/scenes/TitleScene.ts into the character select: title, three cards from `offerCards(width, height, 3)` (Dash, Brick, Orbit) with the hero's visual, name, weapon line and passive line from `HERO_TEXT`, a hint line, highlight outline, layout on resize; initial highlight from start data (`dash` by default); starting a run calls `this.scene.start(GameScene.KEY, { hero })`
- [ ] T026 [US1] Keyboard on the select in src/scenes/TitleScene.ts: Left/Up/A and Right/Down/D move the highlight, Enter or Space starts the highlighted hero; ignore `event.repeat` and key events whose `timeStamp` is older than `performance.now()` taken in `create()` (the same clock as `KeyboardEvent.timeStamp`; review note c)
- [ ] T027 [US1] Touch and mouse on the select in src/scenes/TitleScene.ts: a run starts only when the same pointer goes down and up on the same card inside the select (`cardAt`); a cancelled touch never chooses; a touch press sets `TOUCH_SEEN` (review note c)
- [ ] T028 [US1] Web QA per quickstart.md rows Smoke, US1-1, US1-2, US2-1, US3-1 and US4-1 at 1280×720 and 390×844 (portrait and landscape)

**Checkpoint (slice 3)**: each hero can be chosen and played by keyboard and by touch; Restart already keeps the hero (the session keeps it); Change hero comes in slice 4.

---

## Phase 6: User Story 5 — Restart with the same hero or change hero — slice 4

- [ ] T029 [US5] Game-over screen in src/scenes/GameScene.ts: add the Change hero button and label under Restart (thumb-sized, laid out for portrait and landscape), a highlight (Restart first) moved by Left/Up/A and Right/Down/D, Enter or Space acting on the highlighted button after the existing 500 ms delay
- [ ] T030 [US5] Actions in src/scenes/GameScene.ts: Restart starts a fresh run with the session's hero; Change hero calls `this.scene.start(TitleScene.KEY, { highlight: hero })`; a tap or click on either button acts after the delay
- [ ] T031 [US5] Web QA per quickstart.md rows US5-1 and Note c (held Enter and a finger lifted over a card after Change hero) at both sizes

---

## Phase 7: Polish & cross-cutting — slice 4

- [ ] T032 [P] Update CLAUDE.md "Debug and test mode" (snapshot also returns each player's hero) and README.md "how to play" (three heroes, character select, Change hero)
- [ ] T033 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and the quickstart.md Smoke row; tune constants in src/core/balance.ts only if a success criterion is missed in play
- [ ] T034 Web QA per quickstart.md rows SC-006 hash (Chromium and WebKit as Orbit) and SC-006 fps (once per hero)

---

## Dependencies & Execution Order

- Phase 1 → Phase 4 (slice 1) → Phases 2–3 (slice 2) → Phase 5 (slice 3) → Phases 6–7 (slice 4).
- Phase 1: T001 first; T002, T003, T004 in parallel; T005 after T001–T002; T006 after T005; T007 after T006; T008 after T007; T009, T010, T011 in parallel after T008.
- Phase 4: T020 after T006; T021 and T022 in parallel after T020.
- Phases 2–3: T012 before T013 (both touch combat.ts); T016 after T013 (same file); T017 independent of T016; tests T014, T015, T018, T019 in parallel once their code exists.
- Phase 5: T023 first; T024 (GameScene) and T025 (TitleScene) in parallel; T026 and T027 after T025 (same file); T028 last.
- Phases 6–7: T029 before T030 (same file); T032 any time; T033 then T031 and T034.

## Parallel Examples

- Phase 1: T002, T003, T004 together; then T009, T010, T011 together.
- Phases 2–3: T014, T015, T018, T019 together.
- Phase 5: T024 with T025.

## Implementation Strategy

Core first (slices 1–2, fully unit-tested), then drawing and choosing heroes on desktop and touch together (slice 3, so no player is stuck on a select they cannot operate), then the game-over choice and polish (slice 4). Slices merge to `main` in order; no release is cut before slice 4.

## Slices

Each slice is one PR, in this order. Slice 1 also carries these design docs.

| Slice | Tasks | Count | Risk | Player-visible (`ui`) | Content |
|---|---|---|---|---|---|
| 1. Core foundation, Dash's passive, upgrade pool | T001–T011, T020–T022 | 14 | high (determinism of `src/core`, run setup and state shape) | yes (`ui`, smoke only): Dash moves faster and pulls gems from farther; Web QA Smoke row at both sizes | hero table, derived stats, trig helper, pool split, snapshot hero |
| 2. Brick and Orbit rules | T012–T019 | 8 | high (game loop, collision, determinism of `src/core`) | no: Brick and Orbit cannot be chosen yet; unit tests and CI only | Pulse, armor, regeneration, Satellites, Orbit's passive |
| 3. Draw and choose heroes (keyboard and touch) | T023–T028 | 6 | high (input: select keyboard and touch) | yes (`ui`): Web QA rows Smoke, US1-1, US1-2, US2-1, US3-1, US4-1 | character select, hero visuals, Pulse wave, satellites |
| 4. Restart, Change hero, polish | T029–T034 | 6 | high (input: game-over keys and taps, fresh press) | yes (`ui`): Web QA rows US5-1, Note c, SC-006 hash and fps | completes the feature |
