# Data model: Bosses (part 1)

Plain serializable run data (constitution III); every field below is in `RunState` and so in the state hash (`hashState` serializes the whole state). Decisions in [research.md](./research.md).

## Kinds

```ts
type RegularKind = 'cube' | 'chip' | 'slab';      // ENEMY_KINDS (spawnable, wave weights)
type BossKind = 'anvil';                          // BOSS_KINDS
type EnemyKind = RegularKind | BossKind;          // Enemy.kind, ENEMY_STATS rows, events
type BossAttack = 'charge' | 'slam';
type BossPhase = 'walk' | 'warn' | 'strike';
type BossSide = 'top' | 'right' | 'bottom' | 'left';
type OfferSource = 'level' | 'chest';
```

`Wave.weights` becomes `Record<RegularKind, number>`; `ENEMY_STATS` stays `Record<EnemyKind, EnemyStats>` with the `anvil` row (half 30, speed 1, health `ANVIL_BASE_HEALTH`, contact damage 3).

## Entities (new)

### Boss (`state.bosses`, ordered by id; at most one in this feature)

| Field | Type | Meaning |
|---|---|---|
| `id` | number | The id of its `Enemy` in `state.enemies` (position and health live there) |
| `kind` | `BossKind` | `'anvil'` |
| `cycle` | number | n: the n-th boss of the run |
| `maxHealth` | number | Health at arrival (R4), for the bar's share |
| `target` | number | Player id it walks toward or aimed at (re-chosen each `walk` tick) |
| `attack` | `BossAttack` | Next attack during `walk`, current during `warn` and `strike` |
| `phase` | `BossPhase` | `walk`, `warn` or `strike` |
| `phaseEnd` | number | `walk`: the first tick it may attack; `warn`: the land tick; `strike`: the tick the rush or stand ends |
| `rushTo` | `Point \| null` | A Charge's far end during `strike`; null otherwise |

Transitions (R5): arrival → `walk` (`phaseEnd = tick + pause(n)`) → `warn` (`phaseEnd = tick + 66`, at the first tick ≥ `phaseEnd` with the target within 300 on both axes) → `strike` at `tick === land` (`phaseEnd = tick + 20`) → `walk` at `tick === phaseEnd` (`phaseEnd = tick + pause(n)`, `attack` flips). Defeat removes the record and its warnings at once. `pause(n) = max(60, 120 − 20 × (n − 1))`.

### Warning (`state.warnings`, in start order)

| Field | Type | Meaning |
|---|---|---|
| `boss` | number | The boss's id |
| `attack` | `BossAttack` | |
| `shape` | `'circle' \| 'lane'` | |
| `x`, `y` | number | Circle centre, or the lane's start (the boss's centre at start) |
| `radius` | number \| null | Circle only (64) |
| `angle` | number \| null | Lane only: integer turn units (0..5039) from `turnAngle` |
| `length` | number \| null | Lane only: `max(240, 2 × centre distance)` |
| `halfWidth` | number \| null | Lane only (30) |
| `start`, `land` | number | Ticks; `land − start = 66` |

Locked: no field changes after it is pushed; removed at `land` (after the hit) or when its boss is defeated.

### BossSchedule (`state.bossNext`)

| Field | Type | Meaning |
|---|---|---|
| `kind` | `BossKind` | `'anvil'` in this feature |
| `cycle` | number | n of the next boss |
| `due` | number | Arrival tick by the schedule: `n × 10800` (`firstBossDue` for n = 1 in test mode) |
| `alarm` | number \| null | Tick the alarm started; null before |
| `arrive` | number \| null | `alarm + 300`; null before |
| `side` | `BossSide \| null` | Drawn at the alarm |
| `offset` | `Point \| null` | The arrival point relative to the anchor hero, drawn at the alarm |

### Chest (`state.chests`, ordered by id)

`{ id: number; x: number; y: number }`: half side `CHEST_HALF = 12`, never moves.

## Entities (changed)

- **RunConfig** gains `firstBossDue?: number` (test mode `?boss=anvil`: 600).
- **RunState** gains `bosses: Boss[]`, `warnings: Warning[]`, `bossNext: BossSchedule`, `chests: Chest[]`, `bossesDefeated: number`.
- **Player** gains `chestsOwed: number` (chest offers not drawn yet, 0 at start) and `offerSource: OfferSource | null` (source of the pending `offer`; null without one).
- **GameEventKind** gains `bossAlarm`, `attackWarn`, `attackImpact`, `bossDefeat` (player −1, enemy null; the whole run), `attackHit` (the hit hero's id) and `chest` (the picker's id).

## Constants (`src/core/balance.ts`)

| Name | Value | Rule |
|---|---|---|
| `BOSS_INTERVAL_TICKS` | 10800 | n-th boss due at n × 3:00 |
| `BOSS_ALARM_TICKS` | 300 | Alarm 5 s before arrival |
| `BOSS_SPAWN_INTERVAL_FACTOR` | 2 | Spawn interval doubled while a boss lives |
| `ANVIL_HALF`, `ANVIL_SPEED`, `ANVIL_CONTACT_DAMAGE` | 30, 1, 3 | FR-002 |
| `ANVIL_BASE_HEALTH`, `ANVIL_HEALTH_GROWTH` | 600, 0.5 | Health `base × (1 + growth × (n − 1)) × living`; the only tunables (FR-007) |
| `ATTACK_PAUSE_TICKS`, `ATTACK_PAUSE_STEP`, `ATTACK_PAUSE_MIN` | 120, 20, 60 | FR-003 |
| `CHARGE_HALF_WIDTH`, `CHARGE_MIN_LENGTH` | 30, 240 | FR-003 |
| `SLAM_RADIUS` | 64 | FR-003 |
| `WARN_TICKS`, `STRIKE_TICKS` | 66, 20 | FR-003 |
| `ATTACK_DAMAGE`, `ATTACK_ENEMY_DAMAGE` | 120, 20 | FR-003 |
| `FAIR_REACTION_TICKS`, `FAIR_HALF_DIAGONAL`, `WARN_MIN_TICKS` | 18, 29, 42 | FR-004 fairness (test helper `fairWarnTicks(w) = max(42, ceil((w + 29) / BRICK_SPEED) + 18)`) |
| `CHEST_HALF` | 12 | FR-005 |

## Step order (ordinary tick, `stepRun`)

1. copy previous positions; 2. move players; 3. **boss schedule** (alarm start, arrival; R2); 4. spawn regular enemies (cap counts regular only, interval × 2 while a boss lives; R3); 5. move regular enemies; 6. **step bosses** (walk, start a warning, land a warning, strike; R5, R6); 7. recycle (bosses too); 8. collisions (boss immovable by enemies, pushes them; pushed out of heroes except during a Charge's strike; R7); 9. Bolts; 10. weapons (a boss defeat drops a chest and clears its warnings; R8); 11. contact damage; 12. regeneration; 13. gems, then **chests** (pickup; R8); 14. tick + 1, merge pass; 15. game over check; 16. offers (chest offers before level-up offers; R9).

The decision step and the give-up step are unchanged; an offer holds the run, so the warning fill and land tick hold too.

## Visual and sound keys (`src/assets/manifest.ts`)

| Key | Kind | Notes |
|---|---|---|
| `boss.anvil` | sprite, texture `bosses` | frame 88, anchor (43, 80), shadow 52, walk 6, idle 4 (R17) |
| `pickup.chest` | rect | `0xffc83d`, 24 |
| `DANGER_RED` | token | `0xff2020` (R11) |
| `BOSS_MAGENTA` | token | `0xc040ff` (R11) |
| `sound.bossAlarm`, `sound.attackWarn`, `sound.attackImpact` | synthesized | 14 sound keys in all |

Recoloured: `effect.pulse`, `pulseWave`, `pulseGrid`, `weapon.crosscutBar`, `crosscutSweep` (R11).
