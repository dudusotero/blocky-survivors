# Contract: core API, input command and visual keys

## Core (`src/core/`)

```ts
createRun(config: RunConfig): RunState
stepRun(state: RunState, commands: readonly InputCommand[]): void // mutates state, one command per player id
hashState(state: RunState): number // unsigned 32-bit
```

Types are in [data-model.md](../data-model.md). Constants (`TICKS_PER_SECOND`, `TARGET_HALF`, `VIEW_MAX_HALF`, `SPAWN_HALF`, balance values) are exported from `src/core/balance.ts` for the adapters.

Guarantee: for equal `config` and equal command sequences, `hashState` is equal after every tick, in every browser and in Node.

## Input command

`{ moveX, moveY }`, integers in `[-127, 127]`. Produced by `src/input/command.ts`:

```ts
axesFromKeys(left: boolean, right: boolean, up: boolean, down: boolean): InputCommand
axesFromJoystick(offsetX: number, offsetY: number, radius: number): InputCommand
```

## View rule (`src/render/view.ts`)

```ts
cameraZoom(width: number, height: number): number
// max(min(w, h) / (2 * TARGET_HALF), max(w, h) / (2 * VIEW_MAX_HALF))
```

## Visual keys (`src/assets/manifest.ts`)

| Key | Shape | Note |
|---|---|---|
| `hero.dash` | existing cyan 24 px square | |
| `enemy.cube` | new 24 px square, original color distinct from cyan and the background | |
| `projectile.bolt` | new 8 px square | |

Grid lines, health bar, joystick and button colors are manifest entries too; scenes never write colors or sizes.

## Player-facing strings (`src/ui/text.ts`)

`play`, `paused`, `resumeHint`, `gameOver`, `timeSurvived`, `restart`, plus `formatTime(ticks)` → `m:ss`.
