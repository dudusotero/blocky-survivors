# Research: Merging gems

Decisions for [plan.md](./plan.md), checked against `main` at 4f30f85. Each names the alternatives considered. Reviewer notes refer to the Code Reviewer's inline comments on spec PR #101 (review 6272572545).

## R1. Waiting time: where it counts and whether the drop tick counts

- **Decision**: `updateGems` counts waiting for every gem before anything else, outside today's `if (state.invulnerable) return` (`src/core/gems.ts:54`). With `invulnerable`, every gem's `waited` rises by 1 and nothing flies; otherwise a gem that ends the tick without a target rises by 1, and a gem that gets a target this tick while it had none (`target` was -1) is set to 0. Gems dropped earlier in the same tick (`updateBolts`, `fireWeapons` → `defeatEnemy` → `dropGem`) reach `updateGems` in that tick, so the drop tick counts: a gem dropped during tick T has `waited` 1 after that step and is ripe (`waited >= GEM_REST_TICKS`) after its 300th tick on the field.
- **Rationale**: reviewer note on spec line 89: an early return before the count would stop gems from ripening with `?invulnerable=1`, breaking FR-002 and SC-001. Counting the drop tick needs no special case; the one-tick choice is pinned by a unit test so it never drifts.
- **Alternatives**: start counting on the tick after the drop (needs a "dropped this tick" flag, no player difference); count in `stepRun` (splits the gem rules over two files).

## R2. When the merge pass runs

- **Decision**: in `stepRun`, right after `updateGems(state)` and `state.tick += 1`: `if (state.tick % MERGE_INTERVAL === 0) mergeGems(state)`, before the game-over check. Integer `%` is deterministic (constitution III lint allows it).
- **Rationale**: FR-003 says "after which the run's tick count is a multiple of 30, after the gems' movement and pickup". A decision step and a give-up step do not advance the tick, so they never merge.
- **Alternatives**: a merge countdown field in the state (more state, same result).

## R3. Merge pass algorithm

- **Decision**: `mergeGems(state)` collects the indices of ripe, waiting gems in id order (`state.gems` is ordered by id). For each one not yet absorbed, it scans the later ripe gems not yet absorbed and absorbs every one with `dx*dx + dy*dy <= MERGE_RADIUS * MERGE_RADIUS`: adds the value, pushes a merge record `{ id, x, y, into }` and marks it. Then `state.gems` is filtered once. At most 200·199/2 = 19,900 squared-distance checks every 30 ticks, no allocation beyond one flag array per pass (FR-008; reviewer note on line 111).
- **Rationale**: exactly FR-003 and the spec's no-chaining assumption; an absorbed gem never absorbs, and an absorber never moves, so the result does not depend on chaining.
- **Alternatives**: a spatial grid (needless at 200 gems); merging every tick (spec rejected it).

## R4. Cap merge

- **Decision**: `dropGem` calls `capMerge(state)` when `state.gems.length >= GEM_CAP`. It looks for the oldest waiting gem (first with `target === -1`) and the waiting gem nearest to it (smallest squared distance, scanned in id order with a strict `<` so ties go to the lowest id); if both exist, the oldest is absorbed into the nearest. Otherwise `gems[1]` is absorbed into `gems[0]`. Either way it records a merge and removes the absorbed gem (one `splice`), then the new gem is pushed. O(200) per capped drop.
- **Rationale**: FR-004 word for word; one function, unit-tested for both branches.
- **Alternatives**: none worth keeping; removing a gem is what the feature replaces.

## R5. Merge records and their lifetime

- **Decision**: `RunState.merges: MergeRecord[]`, `[]` in `createRun`, replaced (set to `[]`) at the three places that replace `state.events` (`src/core/run.ts` give-up step and tick, `src/core/offers.ts` `applyChoices` on its first applied choice). A small helper `resetStepData(state)` in `src/core/events.ts` clears both, so the two never drift apart. Records are appended in the order the merges happen: cap merges during `updateBolts`/`fireWeapons`, then the merge pass.
- **Rationale**: FR-006 ("replaced whenever the step's game events are"); one helper keeps a decision or give-up step's records empty.
- **Alternatives**: keeping records in the view only (the core alone knows them; the snapshot needs them).

## R6. Dangling `into` and records over several ticks (reviewer note on spec line 93)

- **Decision**: the view treats the records as a chain, not as final targets. A pure function `resolveMerges(records, liveIds)` in `src/render/gemMerges.ts` walks the records in order, keeps a map from absorbed id to the id it joined, and follows it for each record to the gem that remains; a record whose chain ends at a gem that is no longer on the field (collected in a later tick of the same frame) gives no slide. `GameScene.update` runs up to 5 ticks per frame (`fixedStep.ts`), so it appends each tick's `state.merges` to a frame list right after `stepRun`, as it plays each tick's events, and resolves the list once after the loop. The debug contract says that a record's `into` may itself be absorbed later in the same step; SC-002's "every `into` is present" is checked on the resolved chain (it holds directly in the SC-002 setup, where the field stays far below the cap, as the reviewer's probe showed: at most 75 gems).
- **Rationale**: the cap is still reached in normal play with merging (the reviewer's probe: 5 to 8 of 20 bot runs per hero cross 200 gems from about 6:11), so a cap merge `{X into Y}` followed in the same tick by the pass absorbing Y is real. Following the records in order fixes it in the view without changing a rule.
- **Alternatives**: rewriting earlier records' `into` in the core when a gem is absorbed (more core work for a view concern; records stop being a plain log).

## R7. Gem sizes and colours (reviewer note on spec line 122)

- **Decision**: `pickup.xp` stays `{ rect, 0x8cf05a, 10 }`; `pickup.xpMedium` `{ rect, 0xb0ff8a, 16 }`; `pickup.xpLarge` `{ rect, 0xe2ffd2, 22 }`: each larger and lighter (higher luminance) green. At 390×844 the world zoom is about 0.59 (`viewZoom`, `VIEW_MAX_HALF` 720), so they draw at about 5.9, 9.4 and 12.9 CSS px, clearly apart. The large gem is a pale, almost white green, away from Skimmer's saturated lime tile (`0xd0ff00`, 20), Swath's teal bars (`0x00ffc8`, translucent) and Satellites' pale yellow (`0xfff1a8`, 24, always next to Orbit on a tether). A pure `gemVisual(value)` in `src/render/gems.ts` maps value 1 → `pickup.xp`, 2 to 9 → `pickup.xpMedium`, 10 or more → `pickup.xpLarge`.
- **Rationale**: the spec's guide sizes 10/14/18 would draw at about 5.9/8.2/10.5 CSS px on a phone, too close to tell apart at a glance (SC-001, SC-003); the reviewer suggested 10/16/24, and 22 keeps the large gem a little apart from the 24-unit weapon squares. Web QA judges the screenshot; the implementer may adjust colours within "lighter greens, never lime or yellow" in the slice if the screenshot shows confusion, and says so in the PR.
- **Alternatives**: a value number on the gem (spec Later); a rotated diamond for the large gem (rotation in the view, more code for the same goal).

## R8. Slide and pulse in the view

- **Decision**: gems are drawn from three `VisualPool`s (one per key, capacity `GEM_CAP` each), the gem list partitioned by `gemVisual` each frame as enemies are by kind. The view remembers each drawn gem's key by id from the last draw (a `Map` rebuilt per draw, O(200)), so a slide draws the absorbed gem at its own size. A `GemMergeEffects` helper in `src/scenes/` keeps at most `GEM_CAP` active slides (start position, resolved target id, key, start time; when full, a new slide replaces the oldest, which needs more than 200 merges within 0.2 s, more than one full merge pass), drawn from three hidden slide pools of `GEM_CAP` objects (one per key, like the gem pools; hidden objects cost no drawing), and a map of target id → pulse start time. A slide moves linearly over 200 ms (`MERGE_EFFECT_MS`) from its last position to the target gem's current drawn position; the target's scale goes 1 → 1.4 → 1 over 200 ms. Times come from `this.time.now`, so the effects never touch the core. `step()` in test mode plays no effects (as it plays no sounds); Restart and Change hero clear them.
- **Rationale**: FR-006 ("about 0.2 s, view-time only"), FR-008 (bounded work and objects), constitution VII.
- **Alternatives**: Phaser tweens per slide (allocation per merge, harder to bound and to clear on restart).

## R9. Collecting a gem of value v

- **Decision**: `updateGems` calls `gainXp(state, target)` `gem.value` times and records one `gem` event (FR-005). `gainXp` is unchanged.
- **Rationale**: bit-exact with v single gems (the reviewer confirmed `gainXp` already crosses several levels per call); `xpPerGem` with Fast Learner is not exact in binary, so no multiplication.

## R10. Pinned hashes and tests that pin today's cap

- **Decision**: two gem fields and `merges` change every state hash. `tests/core/bench.test.ts` `PINNED` is re-pinned with this reason added to its comment (as in specs 011 and 014); `tests/core/gems.test.ts` "removes the oldest gem when a drop would exceed the cap" (lines 30-33) is replaced by the cap merge tests, and its "drops a gem where a Cube is killed" expectation gains `value: 1, waited: 0`. The `GEM_CAP` comments (`src/core/balance.ts:93`, `src/core/types.ts:305`, `dropGem`'s JSDoc) are rewritten (reviewer's summary).

## R11. Balance lab and the CI band

- **Decision**: the core slice runs `pnpm balance` before and after and pastes the per-hero table and damage bench (SC-006). No balance number changes. The lab bot walks to the nearest gem (`lab/bot.ts`), so walks change slightly; if a CI band test (`tests/lab/kills-*.test.ts`) fails only because a band seed no longer reaches minute 5 for every hero, the seeds are re-picked by the rule in `tests/lab/kills.ts` (first six seeds on which Dash, Brick and Orbit all reach minute 5), as specs 011 and 012 did, and the PR says so; a band failure with a reached minute 5 is retuned only as spec 008 allows.

## R12. Test mode

- **Decision**: `snapshot().run` keeps `gems` (a count) and adds `gemList` and `merges` ([contracts/debug-api.md](./contracts/debug-api.md)), frozen copies built in `src/debug/api.ts`. No new URL flag.

## R13. Web QA timing (reviewer notes on spec lines 109, 111, 125)

- **Decision**: SC-003 takes the phone screenshot right after the steps, while the camera is still on the gems; the 30 s of joystick after `resume()` only check the console. SC-001 keeps the spec's build `pulse:8,swath:8` (seed 1 gives the first large gem at tick 5700, the reviewer's probe); the quickstart notes that some seeds need the `step(3600)` fallback (seed 2 does). SC-005 steps "until 100 enemies or 10 minutes (36000 ticks)" and the report says which (on seed 12345 with Dash standing still, the core stayed at about 80 enemies, also on `main`).
- **Spec wording**: these and the reviewer's FR-006 and trim notes are wording fixes; per constitution VI they ride in the first slice PR, which carries this spec directory: FR-006 gains "a later record of the same step may absorb the gem an earlier record joined; the view follows the records in order to the gem that remains", SC-002 checks `into` after following the records, SC-003 takes the screenshot before the joystick, SC-005 says "until 100 enemies or 10 minutes", the Assumption on the SC-001 build reads "kills many enemies, so many gems pile up near Dash", and the fewer-than-two-waiting rule's repetition is dropped from the Clarification and the Assumption (FR-004 and SC-004 keep it).
