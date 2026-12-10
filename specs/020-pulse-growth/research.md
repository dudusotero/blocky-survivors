# Research: Pulse growth moment

All decisions below were checked against `main` at 1654b9d (after bosses #82). No NEEDS CLARIFICATION remains. Spec review notes of PR #136 (review 6284628964) are referenced as "review note N" in the order they appear there (four on SC-002/SC-004, two on SC-001, one on SC-003, one on FR-004).

## R1. One effect kind `pulseGrowth`, started by its own detector

- **Decision**: a new module `src/render/effects/growth.ts` holds the pure start rule `pulseGrowths(before, after)`, the detector `detectPulseGrowth` and the painter `paintPulseGrowth`. `pulseGrowth` joins `STARTED_KEYS` in `src/render/effects/service.ts` (just before `flash`), so the engine counts it in `started` like every other kind and `snapshot().effects.started.pulseGrowth` appears without a change to `src/debug/api.ts` (it copies `effects.started`). The detector is registered in `GameScene`'s constructor right after `detectWeaponEffects`.
- **Rationale**: `detectWeaponEffects` returns early on a decision step (`SEEN_KEY`, `weapons.ts:188`), and the offer-choice step is exactly when a growth happens (FR-003). A separate detector runs on every `effects.tick(state)` call, which `GameScene` already makes after the choice step (`GameScene.ts:1188`), the give-up step, every frame-loop tick and every `step(ticks)` tick, so nothing in the scene's step paths changes.
- **Alternatives**: start the moment inside `detectWeaponEffects` (rejected: it would need a second, decision-step path inside a detector built to skip them); a new game event from the core (rejected: FR-005 forbids core changes).

## R2. Remembered sizes live in the engine memory and refresh with it

- **Decision**: `EngineMemory` gains `pulseHalves: (number | undefined)[]` (by player id) and `growing: Map<number, Growing>` (the player's live moment, see R4). `EffectsEngine.remember(state)` fills `pulseHalves` with `pulseHalfOf(player)`: `pulseHalf(player, slot)` of `weaponSlot(player, 'pulse')` (which also finds Plateshock), or `undefined` when no Pulse or Plateshock is held. `reset()` clears both; `reset(state)` then remembers the new run's first state.
- **Rationale**: detectors read the memory before `remember` refreshes it at the end of the tick, so the detector compares the previous processed step with this one. `startRun` already calls `effects.reset(this.state)` (`GameScene.ts:896`), so the first step of a run, Restart and Change hero compare against the run's start state, which already holds `?build=` items: no moment (FR-002). The scene's shutdown calls `reset()` without a state; the next run's `reset(state)` reseeds it.
- **Exact comparison**: `pulseHalf` multiplies the row's half side by `areaFactor`; the same build gives bit-identical floats, so "grew" is the strict `after > before` with no tolerance. Pulse's area never shrinks (spec Assumptions), so no shrink case is drawn.
- **Alternatives**: keep the sizes in the detector's closure (rejected: `reset` could not clear them); compare levels and item kinds (rejected: the spec compares `half`, which also covers future tuning of the rows).

## R3. The pure start rule

- **Decision**: `pulseGrowths(before: readonly (number | undefined)[], after: readonly (number | undefined)[]): { player: number; from: number; to: number }[]` returns, in player id order, every player whose `before` and `after` are both defined and `after > before`. Pulse taken NEW (`before` undefined), a run's first state (memory seeded by `reset(state)`), a level that keeps the size and the fusion card (66 to 66 today) return nothing.
- **Tests (SC-001)**: sizes are built with `pulseHalf` on real builds, and grown sizes are asserted with `toBeCloseTo` (review note on the 64.8 literal: `60 * 1.08` is `64.80000000000001`). The "Pulse level 8 to Plateshock starts none" case is written as "66 to 66 today", built from the current rows, so it follows any later tuning of the rows (review note on that example).

## R4. Two growths before the moment ends: one moment, replaced

- **Decision**: when a player grows while its moment is live, the detector starts a new `pulseGrowth` with `replaces: true` and `from` = the half side the live copy shows at this tick (`growthCopyHalf(live.from, live.to, tick − live.start)`), `to` = the newest size. `EffectsEngine.begin` removes that player's live effects of the same kind before pushing the new one when `replaces` is set. Both starts count in `started.pulseGrowth` (FR-002). `memory.growing` records `{ from, to, start }` per player and is cleared with the memory; an entry older than the moment's duration is ignored.
- **Rationale**: two owed level-ups are two decision steps on the same run tick; the second must replace the first so the player sees one moment over the whole growth (Clarifications).
- **Alternatives**: let both moments overlap (rejected by the spec); merge in the painter (rejected: needs a search of live effects per frame).

## R5. Look and timing

- **Decision**: one effect per growth, `duration` 48 ticks (`GROWTH_COPY_TICKS` 18 + `GROWTH_EDGE_TICKS` 30), shape only: no burst, trail, light or flash, not `reducible`. `paintPulseGrowth(floor, effect, heroAt)` draws on the floor painter (where `paintPulseEdge` draws), centred on `heroAt(effect.player)` each frame, so the moment follows the walking hero; it draws nothing once the hero is gone or down.
  - Copy (age 0 to 18): a square outline at `growthCopyHalf(from, to, age)` = `from + (to − from) × (1 − (1 − t)²)`, `t = age / 18`, as a halo line (the style's `haloSize`, alpha 0.35) under a core line (the style's `size`, alpha 0.95), like `paintPulseWave`'s two strokes.
  - Brighter edge (age 18 to 48): the outline at `to`, alpha fading linearly from 0.9 to 0.22 (the faint glow of `paintPulseEdge`), so it settles into the glow drawn under it.
  - Plateshock (`plated: true`): each phase draws two outlines, the outer at the half side and the inner `PLATE_GAP` (6) inside it, the gap of `drawPlateshock`'s plated edge; `PLATE_GAP` is exported from `src/render/visuals.ts` for this.
  - Colors: `EFFECT_STYLE.pulseGrowth` (`core` 0xffe0c0, `halo` 0xff8a3d, Pulse's edge orange; `size` 4, `haloSize` 14) and `EFFECT_STYLE.plateshockGrowth` (`core` 0xe6f2ff, `halo` 0x9cc4f0, the plated edge's blue; same sizes) in `src/assets/manifest.ts`. Original look (constitution II), blocky and additive as the floor effects painter draws.
- **Visibility (review note 2)**: at Wide Grid level 1 the copy travels 4.8 units, about 3 px at 390×844, overlapping Brick's 15-tick shockwave and the level-up beam. The copy is drawn thicker and brighter than the faint glow so a screenshot shows "a bright copy at the area's edge, brighter than the faint glow"; QA does not try to show it "between" the two edges.

## R6. Reduce effects without losing the count

- **Decision**: `EffectStart` gains `reducedDuration?: number` and `Effect` gains `reduced: boolean`. Under Reduce effects, `begin` uses `reducedDuration` (30) when set and records `reduced: true`; the painter then draws only the brighter edge from age 0. The effect is never `reducible`, so `begin` does not return before counting, and it asks for no flash, so `flash` never counts it (FR-004).
- **Rationale**: review note on FR-004: `begin` returns before counting for a `reducible` start under Reduce (`engine.ts:177`); a `reducible` copy would lose the `pulseGrowth` count. Deciding at the start, in the engine that already reads the setting, keeps the detector free of the setting and keeps a moment's look fixed if the setting changes while it plays.
- **Alternatives**: two effects (a reducible copy and a counted edge delayed by 18 ticks; rejected: the engine has no delayed start, and the edge's start time would depend on the setting anyway); pass the setting to detectors (rejected: wider change).

## R7. Payload fields on `Effect`

- **Decision**: `EffectStart` and `Effect` gain an optional `growth?: { from: number; to: number; plated: boolean }`, copied by `begin`. Only `pulseGrowth` sets it.
- **Rationale**: `Effect` holds positions only; the moment needs sizes, and the hero position is read each frame. An optional payload avoids repurposing `toX`/`toY`.

## R8. Test-mode procedure (review notes 1, 3, 4, 7)

- An offer reached with `step()` is shown while the run is paused in test mode; after the choice the run plays in real time. Web QA calls `pause()` right after the choice and counts ticks from the choice's tick (`snapshot().run.tick`); the phase windows (copy 0 to 17, edge 18 to 47) absorb a few ticks of slip. Same for SC-004.
- The meaningful flash check is in SC-002 (Reduce off): `effects.started.flash` rises by exactly 1 on the choice step, the level-up beam's, so the moment adds no flash. Under Reduce (SC-003) the flash check cannot fail and is kept only as written.
- The "no area" card of SC-002: a Pulse level 2, 4 or 6 card when offered (a standing Brick is offered one on every probed seed), otherwise any card other than Wide Grid.
- These are carried by [quickstart.md](./quickstart.md); the spec's text stays as merged (wording fixes go into the next PR that touches the spec, constitution VI).

## R9. Determinism and core untouched

- No file under `src/core/` changes. The renderer already imports `pulseHalf` and `weaponSlot` from `src/core/stats.ts`; `growth.ts` does the same. The existing state hash and determinism tests (`tests/core/`) and the engine test that runs with Reduce on and off stay unchanged (SC-005).
