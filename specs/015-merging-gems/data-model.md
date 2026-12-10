# Data model: Merging gems

Extends `specs/002-xp-levels/data-model.md`. Everything is plain serializable data in the run state and part of the state hash (FR-007).

## Constants (`src/core/balance.ts`)

| Name | Value | Meaning |
|---|---|---|
| `GEM_CAP` | 200 (unchanged) | Most gems on the field; a drop at the cap merges two gems first (FR-004). Comment rewritten. |
| `GEM_REST_TICKS` | 300 | Waiting time after which a gem is ripe (FR-002). |
| `MERGE_RADIUS` | 40 | Ripe gems merge within this centre distance, inclusive, compared squared (FR-003). |
| `MERGE_INTERVAL` | 30 | A merge pass runs after every step whose tick count is a multiple of this (FR-003). |

## `Gem` (`src/core/types.ts`, extended)

| Field | Type | Rule |
|---|---|---|
| `id`, `x`, `y`, `px`, `py`, `target` | as today | |
| `value` | integer ≥ 1 | Dropped gems it stands for; 1 at drop, grows only by merging (FR-001). |
| `waited` | integer ≥ 0 | 0 at drop; +1 in every tick it ends waiting (the drop tick included, research R1); 0 when it starts flying (FR-002). Ripe when `waited >= GEM_REST_TICKS`. |

Key order (hash): `id, x, y, px, py, target, value, waited`.

## `MergeRecord` (`src/core/types.ts`, new)

| Field | Type | Rule |
|---|---|---|
| `id` | integer | The absorbed gem's id. |
| `x`, `y` | number | The absorbed gem's position when absorbed. |
| `into` | integer | The id of the gem it joined at that moment; a later record of the same step may absorb that gem in turn (research R6). |

## `RunState` (extended)

| Field | Type | Rule |
|---|---|---|
| `merges` | `MergeRecord[]` | The last step's merges in the order they happened (cap merges during the tick, then the merge pass); `[]` at `createRun`; replaced together with `events` (research R5). No rule reads it. |

## Invariants (unit-tested, SC-004)

- `state.gems.length <= GEM_CAP` after every step, ordered by id.
- Sum of `value` on the field + sum of values collected = `state.kills` at every tick.
- An absorbing gem keeps `id`, `x`, `y`, `waited`; only `value` changes.
- A flying gem (`target >= 0`) is never absorbed and never absorbs in a merge pass; only the fewer-than-two-waiting cap rule merges flying gems.

## Step order (`stepRun`, ordinary tick)

`resetStepData` (events and merges) → … → `updateBolts` / `fireWeapons` (kills → `dropGem` → `capMerge` at the cap) → … → `updateGems` (waiting count, flight, pickup with `value` × `gainXp`) → `tick += 1` → `mergeGems` when `tick % MERGE_INTERVAL === 0` → game over check → `drawOffers`.

## View state (`src/scenes/`, not in the core)

- Gem key per id from the last draw (`Map<number, GemKey>`), for slide sizes.
- `GemMergeEffects`: active slides (from x, y; resolved target id; key; start time ms), at most `GEM_CAP` (a new slide replaces the oldest); pulses (target id → start time ms), at most one per gem on the field. Cleared on Restart and Change hero. `MERGE_EFFECT_MS` = 200.
