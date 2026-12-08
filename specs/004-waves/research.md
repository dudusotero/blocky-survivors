# Research: Enemy variety, growing waves, a run timer and a results screen

Decisions behind [plan.md](./plan.md). All numbers are original to Blocky Survivors and may be tuned in implementation only if a success criterion is missed in play (the tuning is recorded here).

## R1. Enemy kinds and their stats

**Decision**: a new `EnemyKind = 'cube' | 'chip' | 'slab'` and a constant table `ENEMY_STATS` in a new `src/core/enemies.ts`, read by every rule that used the `CUBE_*` constants:

| Kind | Visual key | Half (size) | Speed (units/tick) | Health | Contact damage per tick | Color |
|---|---|---|---|---|---|---|
| Cube | `enemy.cube` | 12 (24) | 1.2 | 2 | 1 | `0xb04ce6` (purple, unchanged) |
| Chip | `enemy.chip` | 10 (20) | 2.4 | 1 | 0.5 | `0xf2994a` (orange) |
| Slab | `enemy.slab` | 22 (44) | 0.6 | 6 | 2 | `0x3a6fd8` (deep blue) |

- Chip is twice as fast as a Cube and falls to one hit of every weapon at its base damage; Slab is half as fast and takes six hits of base Bolt (three Satellites hits after two Heavy Bolt levels, and so on), "several hits" in the spec's words. Contact values are binary fractions, so health stays exact (as Brick's armor already does).
- Colors: orange and deep blue are apart from the heroes (red Brick, cyan Dash, yellow Orbit), the purple Cube, the green gems and the dark background; the Slab (44) is also bigger than every hero (Brick 40) so it is never mistaken for one.
- Chip's half is 10, not smaller, because of Orbit (review of spec 003, note b): an enemy that reaches a hero snaps onto its centre and stays there; a satellite on the ring of 28 overlaps an enemy on Orbit's centre only while `|28 cos θ|` and `|28 sin θ|` are both below `12 + half`. With half 10 the window around each diagonal is `2 × (45° − acos(22/28)) ≈ 13.6°`, about 190 turn units, longer than the fastest Swift Orbit step (154 units), so every satellite still hits a Chip sitting on Orbit within a quarter turn. A smaller half shrinks the window below the fastest step: half 8 leaves only about 1.2° (16 units), which faster speeds can step over, and at half 7.8 or less there is no window at all (`28 × 0.7071 ≈ 19.8 ≥ 12 + half`), so a Chip on Orbit's centre would never be hit. A Slab (reach 34 > 28) always overlaps every satellite when it sits on Orbit.
- Spawn points stay on the square of half 760 (`SPAWN_HALF`); even a Slab (half 22) appears fully outside the largest view (720), as spec 001 requires.
- Every Chip speed (2.4) stays below `GEM_SPEED` (6, gems still reach heroes) and below `PULSE_PUSH` (32), so a pushed Chip still ends the tick farther from Brick; Dash (3.0) outruns Chips, Brick (2.0) and Orbit (2.5 base) do not, which is the pressure the genre wants.

**Rationale**: one table keeps each kind's numbers together and makes the "every enemy behaves like a Cube" rule (FR-001) a matter of reading the kind's row instead of a constant.

**Alternatives considered**: per-kind fields stored on each enemy (more state in the hash for no gain); Chip health 2 with Bolt damage doubled against it (a special case the spec does not ask for).

## R2. One enemy type in the state (`Cube` becomes `Enemy`)

**Decision**: rename the state's `Cube` to `Enemy` with a new `kind: EnemyKind` field (right after `id`), `RunState.cubes` to `RunState.enemies`, `CUBE_CAP` to `ENEMY_CAP` (still 100), `defeatCube` to `defeatEnemy`, `moveCubes`/`recycleCubes`/`spawnCubes` to `moveEnemies`/`recycleEnemies`/`spawnEnemies`, and `Rehit.cube` to `Rehit.enemy`. Every rule reads the enemy's half, speed and contact damage from `ENEMY_STATS[enemy.kind]`. The rename is one mechanical task done first, with the existing tests updated and still green, before any new behaviour.

**Rationale**: the spec turns every Cube rule into an enemy rule (FR-001, "Changes to earlier specs"); keeping the name `cubes` for Chips and Slabs would mislead every later reader and agent. Doing it first and alone keeps the behaviour change reviewable.

**Alternatives considered**: three separate lists (one per kind): triples every loop and complicates the id-ordered rules (Bolt hits the first overlapping enemy by id, Pulse and Satellites walk in id order); keeping `cubes` as the name: cheaper today, confusing forever.

### Cube-only rules of specs 001 to 003 (review note a)

The spec's "Changes to earlier specs" names spec 002 FR-001 and spec 003 FR-003/FR-004; the other Cube rules also become enemy rules through the same rename, with the kind's own numbers where a number is involved:

| Earlier rule | For every enemy kind |
|---|---|
| 001 FR-003 (appear outside the view, walk to the nearest living hero) | spawn point rule unchanged; walks at its kind's speed, snapping onto the hero's centre when within one step |
| 001 FR-004 (at 0 health it disappears and counts as a kill) | `defeatEnemy` for every kind and every weapon |
| 001 FR-005 (touching costs health) | contact damage of its kind, overlap at its kind's half; Brick's armor factor applies to it |
| 001 recycling (an enemy far from every hero is moved to a fresh spawn point) | every kind, keeping id, kind and health |
| 002 FR-001 (drops one gem) | one gem of the same value |
| 003 FR-003 (Pulse damages and pushes back) | every kind, same push distance, same `PUSH_FALLBACK` by id |
| 003 FR-004 (Satellites hit with a re-hit interval) | every kind; the memory holds enemy ids, pruned of enemies no longer alive |
| 003 FR-008 / SC-002 (knockback of Cubes in the state; a satellite never re-hits the same Cube within the interval) | same for every kind (the state holds every enemy's position; the memory is keyed by enemy id whatever its kind) |

Unit tests cover the kind-dependent numbers once per rule (data-model.md "Tests by rule").

## R3. Wave schedule

**Decision**: a constant table `WAVES` in a new `src/core/waves.ts`, one entry per minute of run time for ten minutes. Each entry gives the spawn interval in ticks, the group size (enemies per spawn) and integer weights for each kind:

| Minute | Interval | Group | Weights cube / chip / slab | Enemies per minute |
|---|---|---|---|---|
| 0 | 75 | 1 | 1 / 0 / 0 | 48 |
| 1 | 50 | 1 | 3 / 1 / 0 | 72 |
| 2 | 36 | 2 | 4 / 2 / 1 | 200 |
| 3 | 30 | 2 | 4 / 2 / 1 | 240 |
| 4 | 24 | 2 | 3 / 2 / 1 | 300 |
| 5 | 30 | 3 | 3 / 2 / 1 | 360 |
| 6 | 24 | 3 | 3 / 2 / 2 | 450 |
| 7 | 20 | 3 | 3 / 2 / 2 | 540 |
| 8 | 24 | 4 | 2 / 2 / 2 | 600 |
| 9 | 20 | 4 | 2 / 2 / 2 | 720 |

- The entry in force is `WAVES[min(floor(tick / 3600), WAVES.length − 1)]`: after minute 9 the last entry keeps applying (spec edge case). Chips may appear from 1:00 (spec: within the first two minutes), Slabs from 2:00 (within the first three). `group / interval` grows strictly every minute (unit test, SC-001).
- A spawn happens at `nextSpawnTick` (the first at tick 30, as today). It adds up to `group` enemies, one after the other; for each, the RNG draws in this fixed order: the kind (`nextInt(total weight)` walked over the weights in kind order), then the anchor player and the point on the perimeter (the existing `spawnPoint`, unchanged). The group stops early when `ENEMY_CAP` is reached; if the cap was already reached the spawn waits and is retried every tick (as spec 001 does). Then `nextSpawnTick = tick + interval` of the entry in force.
- Each enemy of a group draws its own spawn point, so a group arrives spread over the spawn square's perimeter rather than in a clump; the spec leaves the spread to the plan.
- The old ramp (`SPAWN_INTERVAL_START`, `SPAWN_INTERVAL_MIN`, `SPAWN_RAMP_TICKS`, `spawnInterval`) is removed. The new minute 0 to 2 pressure is close to the old ramp's (about 48, 75 and 150 Cubes per minute), so spec 001's "a Cube in view by 10 s, a kill by 30 s, game over within 3 minutes without input" balance test still holds, now for every hero (data-model.md "Tests by rule").

**Rationale**: a table read by the tick is the simplest deterministic schedule; integer weights avoid float comparisons, and the kind draw is one extra `nextInt` per enemy in a fixed place in the draw order.

### Schedule progress and the cap (review note c)

**Decision**: the run state keeps no schedule progress of its own. The minute in force is derived from `state.tick`, and the only schedule state is the existing `nextSpawnTick`, which is already plain data in the hash. `ENEMY_CAP` is a constant in `balance.ts`, not run state. Each enemy's `kind` is a field of the enemy, so it enters `hashState` (`JSON.stringify` of the whole state) on its own. FR-007 and the "Wave schedule" key entity of spec.md get a wording fix to say this ("each enemy's kind and any schedule state the core keeps"; "its progress follows from the run's tick").

**Alternatives considered**: storing the current wave index in the state: redundant with the tick and one more field that could disagree with it.

## R4. Run timer in the HUD

**Decision**: a `Text` in the UI camera showing `formatTime(state.tick)` (the existing helper, whole seconds as `m:ss`), right-aligned under the pause button: `x = width − MARGIN`, `y = MARGIN + THUMB + 8`, 20 px bold. It is drawn every frame from the run state, so it stops whenever the core stops stepping (pause, hidden page, pending offer) with no timer state of its own, and the results screen shows the same `formatTime(state.tick)` it last showed (SC-003, SC-004).

**Rationale**: at 390 px wide the health bar (up to 240 px from the left margin) and the pause button (56 px at the right) leave about 60 px between them, too little for `10:00`; under the pause button the timer never meets the health bar, the experience bar or the level label (left column) in any orientation, and the pause button is visible only on touch, so on desktop the timer simply sits top right.

**Alternatives considered**: top centre (collides with the health bar in portrait); a timer counting real time in the scene (would drift from the tick count and break SC-004's equality).

## R5. Results screen

**Decision**: the game-over overlay is rebuilt as the results screen with the same dimmed background, heading (`Game over`) and buttons. Under the heading, five rows of label (left, muted) and value (right): hero (its name from `HERO_TEXT`), time survived, level reached, enemies defeated (`state.kills`), best time; when this run set the best, a `New best` tag in the highlight color sits in the best-time row before the value. A new pure helper `resultsLayout(width, height, buttonWidth)` in `src/ui/resultsLayout.ts` returns the heading position, the row block (width `min(360, width − 2 × MARGIN)`, rows 30 px apart) and the two button rects (stacked when the height allows, side by side otherwise, as today), all centred.

**Rationale**: rows of label and value fit a 390 px wide portrait screen where three columns of "Enemies defeated" would not, and their height (about 330 px with the buttons side by side) fits the 390 px of a phone in landscape. A pure layout helper makes the fit checkable by a unit test, like `offerCards` (review note b).

### Fit at phone sizes (review note b)

The spec's SC-004 checks the contents of the results screen, not that it fits; constitution VII already requires readable text and thumb-sized buttons. The plan adds the check without amending the spec: a unit test of `resultsLayout` asserts that at 1280×720, 390×844 and 844×390 every element lies inside the screen with the margin, nothing overlaps, and both buttons are at least 56 px tall; and the quickstart row for SC-004 has Web QA look at the results screen once at each of those three sizes (screenshots).

## R6. Best time per hero in the browser

**Decision**: a small adapter `src/save/bestTimes.ts`, outside the core:

- One `localStorage` entry under the key `blocky-survivors.best`, holding a JSON object from hero kind to whole seconds, for example `{"dash":125,"orbit":61}`: one best time per hero, nothing else (no version, name, date or seed), as FR-006 and SC-006 ask.
- Pure functions, unit-tested: `parseBestTimes(raw: string | null): BestTimes` keeps only entries whose key is a `HeroKind` and whose value is a non-negative safe integer; anything else (missing, not JSON, not an object, a bad entry) counts as no best for that hero. `recordRun(best, hero, seconds): { best, isNew }` sets the hero's best when none is saved or `seconds` is greater (equal seconds is not a new best), leaving the other heroes unchanged.
- `createBestTimeStore(storage: Storage | null)` keeps an in-memory copy; `read()` tries `storage.getItem` and falls back to the copy, `write()` updates the copy and tries `storage.setItem`; every storage access is wrapped in `try/catch` and never logs, so a blocked or full storage just leaves the copy (best times last until reload, no console error). `window.localStorage` is itself read inside `try/catch`, since accessing it throws in some blocked-storage settings.
- `GameScene` records the run once, the first frame the results screen appears: `seconds = floor(tick / TICKS_PER_SECOND)`, read the hero's best, `recordRun`, write when `isNew`, and keep `{ best, isNew }` for drawing. Nothing is sent over the network.

**Rationale**: the core never touches storage (constitution III); the parsing and comparison rules are the part worth testing, and they are pure.

**Alternatives considered**: a versioned envelope (`{ v: 1, best: … }`): stores something beyond one best per hero, which SC-006 rules out; IndexedDB: asynchronous and heavier for one small value.

## R7. Drawing three kinds

**Decision**: one `VisualPool` per kind (`enemy.cube`, `enemy.chip`, `enemy.slab`), each sized `ENEMY_CAP`, synced every frame with the enemies of that kind (one pass over at most 100 enemies). Hero visuals stay created after the enemy pools, so no enemy hides a hero.

**Rationale**: pools already exist for Cubes; three pools of 100 rectangles cost little memory and keep per-frame work bounded (constitution VII). With the cap of 100 for all kinds together, the frame-rate check of spec 002 (100 enemies, 200 gems) is unchanged in size.

## R8. Test mode

**Decision**: `snapshot().run.enemiesByKind` returns `{ cube, chip, slab }`, the number of enemies alive of each kind; `enemies` stays the total and `kills` counts every kind. No new URL flags.
