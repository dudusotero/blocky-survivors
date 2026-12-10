# Data model: Pulse growth moment

View-only data of the effects engine (`src/render/effects/`). Nothing enters the run state (FR-005).

## Growth (result of the start rule)

| Field | Type | Meaning |
|---|---|---|
| `player` | number | Player id whose Pulse or Plateshock grew |
| `from` | number | Half side on the previous processed step |
| `to` | number | Half side now (`to > from`) |

Returned by `pulseGrowths(before, after)` in player id order (research.md R3).

## Remembered Pulse size (`EngineMemory.pulseHalves`)

`(number | undefined)[]` by player id: `pulseHalf(player, weaponSlot(player, 'pulse'))`, or `undefined` with no Pulse or Plateshock. Refreshed by `remember(state)` after every processed step; cleared by `reset()`, reseeded by `reset(state)` (research.md R2).

## Live moment by player (`EngineMemory.growing`)

`Map<number, { from: number; to: number; start: number }>`: the player's newest moment, for the replacement of research.md R4. Cleared by `reset()`; an entry whose age is at or past the moment's duration is treated as absent.

## Growth moment (an `Effect` of kind `pulseGrowth`)

Existing `Effect` fields plus:

| Field | Type | Meaning |
|---|---|---|
| `growth` | `{ from, to, plated }` | Old and new half side; `plated` when the slot is Plateshock |
| `reduced` | boolean | Started under Reduce effects: edge only, 30 ticks |

- `duration`: 48 ticks (copy 18 + edge 30); 30 when `reduced`.
- `particles` 0, `trail` false, `light` null; never `reducible`, never a flash.
- `x`, `y`: the hero's position at the start (unused by the painter, which reads `heroAt(player)` each frame).

### Phases by age (ticks since `startTick`)

| Age | Not reduced | Reduced |
|---|---|---|
| 0 to 17 | copy at `growthCopyHalf(from, to, age)` | edge at `to`, alpha 0.9 → 0.22 over 30 ticks |
| 18 to 29 | edge at `to`, alpha 0.9 → 0.22 over 30 ticks | edge continues |
| 30 to 47 | edge continues | ended |
| ≥ 48 | ended | ended |

### Start

- `EffectStart` gains `growth?`, `reducedDuration?: number` and `replaces?: boolean`.
- `replaces`: `begin` first removes the same player's live effects of the same kind.

## Styles (`src/assets/manifest.ts` `EFFECT_STYLE`)

| Key | core | halo | size | haloSize |
|---|---|---|---|---|
| `pulseGrowth` | 0xffe0c0 | 0xff8a3d | 4 | 14 |
| `plateshockGrowth` | 0xe6f2ff | 0x9cc4f0 | 4 | 14 |
