# Data Model: Balance lab, and Brick and Orbit as strong as Dash

Run state stays plain serializable data (constitution III). This feature adds **no field** to `RunState` or `Player`; it changes constants, the meaning of `Player.cooldown` for Pulse, one event kind, and adds lab-only types outside `src/`.

## Core (`src/core/`)

### Constants (`balance.ts`)

| Constant | Before | After | Note |
|---|---|---|---|
| `PULSE_COOLDOWN` | 150 | removed | replaced by `PULSE_INTERVAL` |
| `PULSE_INTERVAL` | – | 15 | ticks between pulses, fixed (FR-001) |
| `PULSE_HALF` | 80 | 60 | tuned (research.md R9) |
| `PULSE_SIZE_STEP` | 16 | 7 | Wide Pulse per level |
| `PULSE_DAMAGE` | 1 | 0.21 | tuned |
| `PULSE_DAMAGE_STEP` | 1 | 0.02 | Heavy Pulse per level |
| `PULSE_PUSH` | 32 | 8 | fixed (FR-002) |
| `PULSE_PUSH_STEPS` | 4 | 1 | 8 ≤ `CHIP_HALF`, one collision pass after the push |
| `SATELLITE_RING` | 28 | 60 | fixed (FR-003) |
| `SATELLITE_DAMAGE` | 1 | 1.25 | tuned (research.md R10) |
| `SATELLITE_SPEED` | 84 | 72 | turn units per tick (one turn in 70 ticks) |
| `SATELLITE_SPEED_STEP` | 14 | 7 | Swift Orbit per level |
| `SATELLITE_REHIT` | 32 | 31 | before Orbit's passive (23 after) |
| `SATELLITE_COUNT_STEP` | 1 | 1 | unchanged |
| `BENCH_DUMMY_HEALTH` | – | 1e9 | bench only |
| `BENCH_RADIUS` | – | 100 | bench only |

Everything Dash uses (Bolt, its upgrades, general upgrades, hero stats, enemies, waves) is unchanged.

### `Player.cooldown`

- Bolt: unchanged.
- Pulse: ticks until the next pulse, 1..`PULSE_INTERVAL`. `createRun` sets it to `PULSE_INTERVAL` for a hero whose weapon is Pulse (0 for the others, as today). Each tick `firePulse` subtracts 1; at 0 it pulses and resets to `PULSE_INTERVAL`. Pulses fall on ticks 15, 30, 45 and so on, whether or not an enemy is inside.

### Pulse (per pulse, `weapons.ts`)

1. Every enemy whose square overlaps the square of half `pulseHalf(player)` around Brick takes `pulseDamage(player)` once; a defeated enemy is removed, counted, drops a gem and records `defeat` (unchanged).
2. Each survivor is pushed `PULSE_PUSH` away from Brick (or along `PUSH_FALLBACK[id % 8]` on Brick's centre), then one collision pass (`PULSE_PUSH_STEPS = 1`).
3. If at least one enemy was hit, record `pulse` once for the player. No `fire`, no `hit`.

### Satellites and tethers (`weapons.ts`)

- `satellitePositions(p)`: unchanged formula, radius `SATELLITE_RING`.
- `segmentHitsSquare(ax, ay, bx, by, cx, cy, half): boolean`: whether the segment meets the closed square; slab clipping with `+ − × /` only; exported for tests.
- An enemy without a re-hit entry is touched when any satellite square overlaps it **or** any tether (Orbit's centre to the satellite's centre) meets its square; it takes `SATELLITE_DAMAGE` once and gets one entry `until = tick + rehitInterval(p)` (shared memory, unchanged).
- `satelliteGap(p): number`: smallest Chebyshev gap between Orbit's body and a satellite square at the current angle; used by the snapshot and tests.

### `upgrades.ts`

`pulseHalf = PULSE_HALF + PULSE_SIZE_STEP × level`, `pulseDamage = PULSE_DAMAGE + PULSE_DAMAGE_STEP × level`, `satelliteSpeed = SATELLITE_SPEED + SATELLITE_SPEED_STEP × level`, `rehitInterval = weaponTicks(p, SATELLITE_REHIT)`; the formulas keep their shape, only constants change. `weaponSummary(p)` returns the snapshot's `WeaponSummary` ([contracts/debug-api.md](./contracts/debug-api.md)).

### Events (`types.ts`)

`GameEventKind` gains `'pulse'` (player = Brick's id, enemy = null). No rule reads events; they stay in the hashed state as today, so Brick's hashes change (the spec allows it) while Dash's events and hash do not.

### Bench (`bench.ts`)

```ts
interface BenchConfig {
  readonly hero: HeroKind;
  /** Upgrade levels to apply; the others stay 0. */
  readonly levels: Partial<UpgradeLevels>;
  /** Dummy Cubes: 1, 5 or 30. */
  readonly dummies: number;
}
function createBench(config: BenchConfig): RunState;
```

An ordinary run (`seed 0`, `invulnerable: true`) with the levels applied, `nextSpawnTick = Number.MAX_SAFE_INTEGER` and `dummies` Cubes of health `BENCH_DUMMY_HEALTH` at `BENCH_RADIUS × turnCosSin(i × TURN / dummies)` with ids from `nextId`. Never reachable from the game (only `lab/` and tests import it).

## Audio (`src/audio/select.ts`)

- `Voices` gains `lastStart: Record<SoundKey, number>` (−Infinity at creation and after `clearVoices`).
- `KEY_MIN_GAPS: Partial<Record<SoundKey, number>> = { 'sound.hit': 0.1 }`; `minGap(key)` returns it or 0.
- `selectSounds`: an occurrence starts its key only when fewer than `voiceLimit(key)` play **and** `now − lastStart[key] ≥ minGap(key) − 1e-9`; a start sets `lastStart[key] = now`. Others are dropped.
- `EVENT_SOUNDS.pulse = 'sound.pulse'`; `SOUND_KEYS` has 11 keys.

## View (`src/assets/manifest.ts`, `src/render/visuals.ts`)

| Visual key | Shape | Use |
|---|---|---|
| `effect.pulse` | rect, Brick's red, size 24, alpha 0.12 | the area, scaled to `2 × pulseHalf`, always shown while Brick lives |
| `effect.pulseFlash` | rect, Brick's red, size 24, alpha 0.35 | over the area for `PULSE_FLASH_TICKS = 6` ticks after each pulse |
| `weapon.tether` | rect, pale yellow, size 2, alpha 0.5 | one per satellite, from Orbit's centre, scaled to the distance and rotated in the view |

## Lab (`lab/`, never imported by `src/`)

```ts
interface LabOptions {
  readonly seeds: readonly number[];
  readonly capMinutes: number;
  readonly heroes: readonly HeroKind[];
  readonly pick: 'random' | 'first' | UpgradeKind;
  readonly threads: number;
  readonly bench: boolean;
}

/** One run of one hero on one seed. */
interface RunRow {
  readonly hero: HeroKind;
  readonly seed: number;
  /** Ticks played: the cap or the tick of game over. */
  readonly ticks: number;
  readonly capped: boolean;
  readonly level: number;
  /** Kills and health removed up to tick 18000 (or the end, if earlier). */
  readonly kills5: number;
  readonly damage5: number;
  /** Ticks over which kills5 and damage5 were counted: min(ticks, 18000). */
  readonly ticks5: number;
}

interface BenchRow {
  readonly weapon: WeaponKind;
  readonly upgraded: boolean;
  readonly dummies: 1 | 5 | 30;
  /** Health removed per second over 1800 ticks. */
  readonly dps: number;
}
```

- **Kill measure** of a row: `kills5 / (ticks5 / 3600)` per minute. **Damage measure**: `damage5 / (ticks5 / 3600)`.
- **Damage dealt** between two steps: for every enemy id present before the step, its health before minus its health after if still present, or its health before if it was removed (defeated, not overkill). New enemies are not counted. Read from the state only; the core keeps no counter.
- **Median** of an even count: the mean of the two middle values.
- **Band** (FR-004): for Brick and Orbit, `capShare(hero) − capShare(dash)` in percentage points within ±20, and `median kills(hero) / median kills(dash)` in 0.80..1.20; Dash's cap share in 25%..65%.
