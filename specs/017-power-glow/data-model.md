# Data Model: Light and glow for the powers

Everything here is view memory or browser storage. The run state (`src/core/types.ts`) does not change, so the state hash does not change (FR-007).

## EffectsSettings (browser storage)

Local storage entry `blocky-survivors.effects`, JSON `{"reduce":false}` (`src/save/effectsSettings.ts`).

| Field | Type | Rule |
|---|---|---|
| `reduce` | boolean | Default `false`. A missing, wrong-typed field, unreadable JSON, a non-object or blocked storage gives `false`. |

`createEffectsSettingsStore(storage)` mirrors `createSoundSettingsStore`: `read()` and `write()` never throw; when a write fails the in-memory copy is used until reload.

## Caps (`src/render/effects/budget.ts`)

| Constant | Value | Notes |
|---|---|---|
| `PARTICLE_CAP` | 256 | live particles; start value, confirmed by T047 (research.md R10) |
| `REDUCED_PARTICLE_CAP` | 64 | `PARTICLE_CAP / 4` while Reduce effects is on |
| `REDUCED_BURST` | 2 | most particles one burst emits while Reduce effects is on |
| `TRAIL_CAP` | 64 | live trails |
| `LIGHT_CAP` | 12 | live lights; also `render.maxLights` in the game config |
| `FLASH_RESERVE` | 4 | lights only flashes use |

`Caps = { particles, trails, lights }`, `Counts = { particles, trails, lights }`.

`grant(request, live, caps)` → `{ particles: number, trail: boolean, light: boolean }`: `particles = clamp(caps.particles − live.particles, 0, request.particles)`; `trail = request.trail && live.trails < caps.trails`; `light` per the light rule below. The shape is always granted.

Light rule: a hero light is always granted; a flash light is granted while fewer than `FLASH_RESERVE` flash lights are live; steady lights are assigned per frame, in priority order (Satellites nearest the hero, Tagalong drones, Emberstep's newest tile), up to `LIGHT_CAP − players − FLASH_RESERVE`.

## Effect (view memory, `src/render/effects/engine.ts`)

| Field | Type | Notes |
|---|---|---|
| `kind` | `EffectKind` | one of the `started` keys of the contract except `flash` and `shake`, plus `boltMuzzle`, `emberFlare`, `pulseGrid` and `sparks` (hit sparks no `started` key counts: Hopwire's later hits, Swath's hits) |
| `player` | number | player whose weapon or hero it belongs to |
| `x`, `y` | number | world position at start (or the start and end points for arcs, tracers and sweeps) |
| `startTick` | number | run tick it starts at; a level-up beam held by an offer starts at the next advanced tick |
| `duration` | number | ticks; the effect ends when `tick − startTick ≥ duration` |
| `particles` | number | particles granted (live particles are records of the pool, below) |
| `trail` | boolean | trail granted |
| `light` | `'flash' \| null` | flash light granted |
| `colors` | `readonly number[]` | from `EFFECT_STYLE` or the enemy kind's manifest colours (shatter) |

## Particle (pool of `PARTICLE_CAP` records, `src/render/effects/particles.ts`)

Fields `Particle.active`, `Particle.startTick`, `Particle.life` (ticks, > 0), `Particle.x`, `Particle.y`, `Particle.vx`, `Particle.vy`, `Particle.spin`, `Particle.size` (world units, > 0), `Particle.color`; position at age `a` (ticks plus the frame fraction) is `x + vx·a`, `y + vy·a` with a fixed drag, alpha falls linearly to 0 at `life`, rotation `spin·a`. Directions and speeds come from the view-only random source. Released when `a ≥ life`.

## Trail

`Trail.points`: the last N positions of a moving source (Bolt, Satellite, Skimmer tile, flying gem), sampled once per run tick; N ≤ 6. Counted while its source is drawn. Slice 2 draws the trails of Bolts, Satellites and Skimmer tiles from their direction of travel (no stored points) and counts each one drawn in the frame, at most `TRAIL_CAP` together with the engine's own trails.

## Engine memory (reset by `reset()` on every `startRun()`)

| Field | Purpose |
|---|---|
| `enemies: Map<id, { x, y, kind }>` | previous tick's enemies, to detect a defeat (gone id) and where it stood |
| `bolts: Map<id, { x, y, owner }>` | previous tick's Bolts, for muzzle flashes (new ids) and sparks (gone ids near a hit enemy) |
| `gemTargets: Map<id, number>` | previous tick's gem targets, for streaks (−1 → player id) |
| `levels: number[]` | previous level per player, for the beam |
| `pendingBeams` | beams waiting under an offer |
| `lastTicks` | last seen Hopwire strike, Swath swipe, Tagalong volley and Stamper landing per player |
| `landing` | Stamper blocks of the previous tick one tick from landing (`landsIn` 1), by player |
| `shakeStart` | tick of the newest shake, or null |
| `effects` | live effects |

## Effects service (page level, `src/render/effects/service.ts`)

`{ reduce(): boolean, setReduce(on), toggle(), caps(): Caps, live: Counts, peak: Counts, started: Record<StartedKey, number> }`. `setReduce` writes the store, switches the caps and resets `peak` to `live`. `started` and `peak` survive runs and scene restarts (since page load).

## Options layout (`src/ui/optionsLayout.ts`)

`OptionsLayout.reduceEffects: ButtonRect` (56 px tall, inside the screen margins, overlapping nothing). Stacked when `titleHeight + titleGap + 4 × 56 + 3 × rowGap ≤ height − 32` (regular, else compact); otherwise paired: Mute and Reduce effects share row 1, each `(column − 8) / 2` wide, column `min(560, width − 32)`, Back on row 2. Keyboard rows: Volume, Mute, Reduce effects, Back.
