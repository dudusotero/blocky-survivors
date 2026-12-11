# Data model: Bosses (part 2)

Plain serializable run data (constitution III); every field below is in `RunState` and so in the state hash. Builds on `specs/019-bosses-anvil/data-model.md`; only changes are listed. Decisions in [research.md](./research.md).

## Kinds

```ts
type BossKind = 'anvil' | 'streak' | 'glyph';                       // BOSS_KINDS, in this order
type BossAttack = 'charge' | 'slam' | 'path' | 'runes' | 'beam';    // Warning.attack: one attack
type BossMove = BossAttack | 'charge+slam' | 'runes+beam';          // Boss.attack: what it does next or now
type WarningShape = 'circle' | 'lane' | 'path';
type GameEventKind = … | 'burnHit';                                 // new: a burning path hurt a hero
```

`ENEMY_STATS` gains rows `streak` (half 24, speed 2.4, health `BOSS_BASE_HEALTH.streak`, contact damage 2) and `glyph` (half 26, speed 1.2, health `BOSS_BASE_HEALTH.glyph`, contact damage 0). `isBoss` covers both.

## Entities (changed)

### Boss (`state.bosses`)

| Field | Type | Change |
|---|---|---|
| `kind` | `BossKind` | three kinds |
| `cycle` | number | unchanged: n, the n-th boss of the run |
| `round` | number | **new**: `⌈n / 3⌉`, or the test round for n = 1 (R1) |
| `attack` | `BossMove` | **wider**: next move during `walk`, current during `warn` and `strike` (R3) |
| `attacks` | number | **new**: moves started so far (0 at arrival); sets the pair order and Streak's path side (R3) |
| `phaseEnd` | number | `strike` ends 20 ticks after the land (30 for Streak's dash) |
| `rushTo` | `Point \| null` | Anvil's lane end during the strike of `'charge'` or `'charge+slam'` |
| `dash` | `Point[] \| null` | **new**: Streak's four path points during its dash; null otherwise (R6) |

Transitions as spec 019, with: the warning time is `STREAK_WARN_TICKS` (60) for `'path'`, `WARN_TICKS` (66) otherwise; the pause is `attackPause(round)`; after a strike `attacks + 1` and `attack = moveAt(kind, round, attacks)`. Streak and Glyph stand during `warn`; Glyph stands during `strike`; Streak dashes during its `strike`.

### Warning (`state.warnings`)

| Field | Type | Change |
|---|---|---|
| `attack` | `BossAttack` | adds `'path'`, `'runes'`, `'beam'` |
| `shape` | `WarningShape` | adds `'path'` |
| `x`, `y` | number | path: P0, Streak's centre at the start |
| `angle` | number \| null | lane: its angle; path: lane 1's angle (turn units) |
| `length` | number \| null | lane: its length; path: lane 1's length `d + 80` |
| `halfWidth` | number \| null | lane or path (Charge 30, Beam 24, path 24) |
| `side` | `1 \| -1 \| null` | **new**, path only: lane 2 turns `side × 1260` from `angle` |
| `points` | `Point[] \| null` | **new**, path only: [P0, P1, P2, P3] |

A Runes attack is four circle warnings (radius 56) with the same `boss`, `attack`, `start` and `land`; a pair adds the other attack's warnings with the same `start` and `land`. Locked once pushed; removed at `land` or with its boss.

### Burn (`state.burns`, new, in land order)

| Field | Type | Meaning |
|---|---|---|
| `boss` | number | Streak's id |
| `angle`, `side`, `length`, `halfWidth`, `points` | as the path warning | the burning area |
| `end` | number | last tick it burns: `land + STREAK_BURN_TICKS` (150) |

Burns on ticks `land + 1` to `end`; removed when `end < tick` or when its boss is defeated. At most one per Streak in rounds 1 to 3; from round 4 (pause 60) the next path lands on the tick the previous one burns its last, so for that one tick a Streak has two.

### BossSchedule (`state.bossNext`)

Gains `round: number`; `kind` follows `BOSS_ORDER[(cycle − 1) mod 3]` except the test-mode first boss.

### RunConfig

`firstBossDue?: number` becomes `firstBoss?: { due: number; kind: BossKind; round: number }` (test mode `?boss=<kind>[:<round>]`: due 600).

### RunState

Gains `burns: Burn[]`.

### GameEvent

`attackWarn` and `attackImpact` carry the boss's kind in `enemy` (null before). New `burnHit` (player id, enemy `'streak'`): a burning path took health from that hero this tick.

## Constants (`src/core/balance.ts`)

| Name | Value | Rule |
|---|---|---|
| `BOSS_BASE_HEALTH` | `{ anvil: 90, streak: 75, glyph: 160 }` | replaces `ANVIL_BASE_HEALTH`; streak and glyph tunable (FR-008) |
| `BOSS_HEALTH_GROWTH` | 1.5 | per round; replaces `ANVIL_HEALTH_GROWTH` |
| `STREAK_HALF`, `STREAK_SPEED`, `STREAK_CONTACT_DAMAGE` | 24, 2.4, 2 | FR-002 |
| `STREAK_NEAR`, `STREAK_FAR` | 160, 200 | its band |
| `STREAK_PATH_HALF_WIDTH`, `STREAK_PATH_OVERSHOOT`, `STREAK_PATH_TURN_LENGTH`, `STREAK_PATH_END_LENGTH` | 24, 80, 160, 160 | FR-003 |
| `STREAK_WARN_TICKS`, `STREAK_SEGMENT_STAGGER`, `STREAK_DASH_TICKS`, `STREAK_BURN_TICKS` | 60, 6, 30, 150 | FR-003 (the stagger is drawn only) |
| `BURN_DAMAGE`, `BURN_ENEMY_DAMAGE` | 2, 2 | per tick |
| `GLYPH_HALF`, `GLYPH_SPEED` | 26, 1.2 | FR-004 |
| `GLYPH_NEAR`, `GLYPH_FAR` | 200, 260 | its band |
| `RUNES_RADIUS`, `RUNES_SPREAD`, `BEAM_HALF_WIDTH`, `BEAM_MIN_LENGTH` | 56, 150, 24, 240 | FR-005 |

`ATTACK_PAUSE_*`, `WARN_TICKS`, `STRIKE_TICKS`, `ATTACK_DAMAGE`, `ATTACK_ENEMY_DAMAGE` and the fairness constants are unchanged; the pause reads the round instead of the cycle.

## Step order (ordinary tick)

As spec 019, with step 6b after step 6 (step bosses): **burns** (remove expired, hurt heroes, hurt and defeat regular enemies; R7). Collisions (step 8) skip a dashing Streak, a rushing Anvil and Glyph when pushing bosses out of heroes.

## Visual and sound keys (`src/assets/manifest.ts`)

| Key | Kind | Notes |
|---|---|---|
| `boss.streak` | sprite, `bosses` | still `streak`, 96×64, anchor (48, 32), `rotate`, no shadow (R12) |
| `boss.glyph` | sprite, `bosses` | still `glyph`, 72×96, anchor (37.5, 91), shadow 40, bob (R12) |
| `boss.glyphRune` | sprite, `bosses` | still `glyph-rune`, 21×21 |
| `STREAK_ORANGE`, `GLYPH_VIOLET` | tokens | `0xff9a3a`, `0x9a6bff`: outside the red band |
| `sound.streakWarn`, `sound.streakImpact`, `sound.glyphWarn`, `sound.glyphImpact` | synthesized | 18 sound keys in all (R13) |
