# Research: Bosses (part 2): Streak and Glyph, then the three return stronger

Decisions behind [plan.md](./plan.md). Every rule builds on `specs/019-bosses-anvil/research.md` (R1 to R17); only what changes or is new is written here. Numbers are from `main` at 6abc857.

## R1. Kinds, rounds and the schedule

- **Decision**: `BossKind = 'anvil' | 'streak' | 'glyph'` (`BOSS_KINDS` in that order); `BOSS_ORDER` in `src/core/bosses.ts` gives the n-th boss's kind as `BOSS_ORDER[(n − 1) mod 3]` and `roundOf(n) = ⌈n / 3⌉` (`Math.floor((n + 2) / 3)`). `BossSchedule` and `Boss` gain `round`; `cycle` (n) stays, since the due tick is still `n × BOSS_INTERVAL_TICKS` and the lab names the 3:00, 6:00 and 9:00 bosses by it. `updateBossSchedule` schedules boss n + 1 with its kind and round when boss n arrives, as today. In test mode `RunConfig.firstBoss = { due, kind, round }` replaces `firstBossDue`: only boss n = 1 takes that kind and round; boss 2 is due at 21600 with `BOSS_ORDER[1]` (Streak) in round 1 (spec FR-007, "n stays 1").
- **Slice order**: slice 1 ships Streak before Glyph exists, so until slice 2 `BOSS_ORDER` is `['anvil', 'streak', 'anvil']` with a comment naming the task that puts Glyph third (T019). Every slice stays playable and its lab runs stay valid.
- **Rationale**: FR-001, FR-007; the round is derived once and stored, so the view, the snapshot and the lab read it without the rule.
- **Alternatives**: storing only `cycle` and deriving the round everywhere (three places would repeat the rule); a schedule table of 12 entries (the rule is simpler and unbounded).

## R2. Health and pause by round

- **Decision**: `bossHealth(kind, round, living) = BOSS_BASE_HEALTH[kind] × (1 + BOSS_HEALTH_GROWTH × (round − 1)) × living` with `BOSS_BASE_HEALTH = { anvil: 90, streak: 75, glyph: 160 }` (60 and 120 before the slice 4 tuning) and `BOSS_HEALTH_GROWTH = 1.5` (replacing `ANVIL_BASE_HEALTH` and `ANVIL_HEALTH_GROWTH`); `attackPause(round) = max(60, 120 − 20 × (round − 1))`. `ENEMY_STATS[kind].health` reads the base. Only `BOSS_BASE_HEALTH.streak` and `.glyph` are tunable in this feature (FR-008).
- **Check**: the 12:00 Anvil (n 4, round 2) has 90 × 2.5 = 225, as today's 90 × (1 + 0.5 × 3); the 3:00 Anvil is unchanged (90, pause 120), so the CI lab runs to minute 5 play the same fight and only the state hash changes (R16).
- **Rationale**: FR-001 and its clarification.

## R3. Moves, pairs and the attack counter

- **Decision**: `Boss.attack` becomes a `BossMove` (`'charge' | 'slam' | 'charge+slam' | 'path' | 'runes' | 'beam' | 'runes+beam'`); `Warning.attack` stays a single `BossAttack` (`'charge' | 'slam' | 'path' | 'runes' | 'beam'`). `Boss.attacks` counts the moves started (0 at arrival). `moveAt(kind, round, attacks)`: Streak always `'path'`; Anvil and Glyph cycle `[A, B]` in round 1 and `[A, B, A+B]` from round 2, indexed by `attacks`. The move is chosen at arrival and after each strike (`attacks + 1`). A pair pushes the warnings of both attacks with the same `start` and `land` (66 ticks). Streak's path side is `attacks` even → clockwise (+1), odd → the other side (−1), stored on the warning as `side` (R5).
- **Rationale**: FR-006; one counter is the only new state the order needs, it is plain data in the hash, and the snapshot's `attack` string comes straight from it.
- **Alternatives**: a `pairNext` flag (two flags for two kinds); a per-boss queue of moves (more state for the same order).

## R4. Landing: one hit per attack, one impact per landing

- **Decision**: at the land tick, `stepBoss` takes the boss's landing warnings and groups them by `attack`. For each attack, a living hero whose body overlaps any of its areas loses `ATTACK_DAMAGE × contactFactor` once (`hurt`, `attackHit`), and each regular enemy overlapping any of its areas loses `ATTACK_ENEMY_DAMAGE` once (through `defeatEnemy`, credit the boss's target). A pair's two attacks each hit on their own (Brick in both loses 150). One `attackImpact` is recorded per landing (a pair or four circles is one impact), one `attackWarn` per move start; both carry the boss's kind in `GameEvent.enemy` (today null), so the view picks sounds and effects by kind (FR-006, FR-007).
- **Rationale**: FR-006's hit rule; today `landWarning` runs per warning and would hit twice for two Runes circles and record two impacts for a pair.

## R5. Streak's path geometry

- **Decision**: at the warning's start, with `d = √(dx² + dy²)` from Streak's centre to the target's position and `a = turnAngle(dx, dy)`, the path is three lanes of half width `STREAK_PATH_HALF_WIDTH = 24`: lane 1 from P0 (Streak's centre) along `a`, length `d + STREAK_PATH_OVERSHOOT` (80); lane 2 from P1 along `a + side × 1260` (mod 5040), length `STREAK_PATH_TURN_LENGTH` (160); lane 3 from P2 along `a`, length `STREAK_PATH_END_LENGTH` (160), ending at P3. `side` +1 turns toward `turnCosSin(a + 1260)`, the screen right of the first direction (y grows downward). The `Warning` of shape `'path'` stores `x, y` (P0), `angle` (a), `length` (lane 1's), `halfWidth` (24), `side` and `points` ([P0, P1, P2, P3], computed once with `turnCosSin`), `start` and `land = start + STREAK_WARN_TICKS` (60). `areas.ts` gains `pathLanes(warning)` (the three lanes as start, angle, length) and `overlapsPath` (any of the three lanes, by `overlapsLane`), and `overlapsWarning` handles `'path'`. The union of three rectangles leaves the outer corner square of each turn outside; the drawing follows the same rectangles (R12).
- **Fairness**: `fairWarnTicks(24) = ⌈(24 + 29) / 2⌉ + 18 = 45 ≤ 60`.
- **Rationale**: FR-003 and its clarification; integer turn angles keep the geometry deterministic and the hit tests use `+ − × /`, `abs`, `max` only (constitution III).

## R6. Streak's walk, dash and body

- **Decision**: `ENEMY_STATS.streak = { half: 24, speed: 2.4, health: 75, contactDamage: 2 }`. Walking, with `r` the vector from the target to Streak and `d = |r|`: farther than 200 it moves 2.4 toward the target, nearer than 160 it moves 2.4 away, inside the band it moves 2.4 along `(−r.y, r.x) / d` (clockwise on screen with y downward). The warning starts as Anvil's do (after the pause, target within `TARGET_HALF` on both axes); Streak stands during the warning. At the land tick it enters `strike` for `STREAK_DASH_TICKS = 30` with `Boss.dash` = the path's four points: on tick `land + k` (k = 1..30) its centre is the point at distance `L × k / 30` along the polyline (L the sum of the three lengths), so it reaches P3 at `land + 30`. Then `walk` with `phaseEnd = tick + attackPause(round)`. Contact damage works as for any enemy; `pushOutOfHeroes` skips a boss whose phase is `strike` and whose move is `'charge'`, `'charge+slam'` or `'path'`; pushes, the crowd and enemy passes never move a boss (spec 019 R7).
- **Next path**: the next land is at least 30 + 60 + 60 = 150 ticks after the previous, the tick the previous burn burns its last (R7), so at most one burning path per Streak in rounds 1 to 3; from round 4 the pause is 60 and the next land is exactly 150 ticks later, so two burns overlap for that one tick.
- **Rationale**: FR-002, FR-003; a body of half 24 keeps Streak about the art's 50-unit body.

## R7. Burning paths

- **Decision**: at the land tick, after the hit, the path's geometry is copied to `state.burns` as `{ boss, angle, side, length, halfWidth, points, end: land + STREAK_BURN_TICKS }` (150). `stepBurns` runs right after `stepBosses` (step 6b): it removes burns with `end < tick`, then for each burn, every living hero overlapping it loses `BURN_DAMAGE × contactFactor` (2 × share; nothing when invulnerable; `hurt` and a new `burnHit` event (the hero's id, no sound of its own) when health drops; a hero brought to 0 falls through `dropFallenTiles` as with contact damage), and every regular enemy overlapping it loses `BURN_ENEMY_DAMAGE` (2) and, defeated, goes through `defeatEnemy(state, index, boss.target)`, so its gem drops and its kill counts as with an attack's hit (review note 5). The land tick itself does not burn (the hit lands there); ticks `land + 1` to `land + 150` burn. `defeatBoss` removes the boss's burns with its warnings.
- **Rationale**: FR-003; reusing the hit helpers keeps one rule for health loss.

## R8. Glyph's body and float

- **Decision**: `ENEMY_STATS.glyph = { half: 26, speed: 1.2, health: 160, contactDamage: 0 }`. Walking, with `d` the centre distance to the target: nearer than 200 it moves 1.2 away, farther than 260 1.2 toward, else it stands; it stands during `warn` and `strike`. Its target is the nearest living hero unless its current target lives and is no more than `GLYPH_RETARGET` (40) units farther than the nearest (hysteresis kept in the boss's own `target`, so in co-op it does not flee one hero into the other and turn back every tick). `applyContactDamage` adds 0 for it, so a touching hero loses nothing and records no `hurt`; `pushOutOfHeroes` always skips Glyph (it does not stop against a hero), and it never moves for pushes or the crowd.
- **Rationale**: FR-004.

## R9. Runes and Beam

- **Decision**: θ = `turnAngle` from Glyph's centre to the target at the start. **Runes**: four circle warnings of radius `RUNES_RADIUS = 56`, attack `'runes'`, centred on the target and at `RUNES_SPREAD = 150` along `θ + 840`, `θ + 2520`, `θ + 4200` (mod 5040). **Beam**: one lane warning, attack `'beam'`, from Glyph's centre along θ, length `max(240, 2d)`, half width `BEAM_HALF_WIDTH = 24`. Both last `WARN_TICKS` (66); strikes last `STRIKE_TICKS` (20). Round 1 alternates Runes, Beam starting with Runes; pairs from round 2 (R3).
- **Fairness**: Runes `⌈(56 + 29) / 2⌉ + 18 = 61 ≤ 66`; Beam 45.
- **Rationale**: FR-005.

## R10. Fairness and the walk-out test

- **Decision**: `tests/core/attacks.test.ts` gains, for Path, Runes, Beam, Charge+Slam and Runes+Beam at rounds 1 to 5 (pairs from 2), for target bearings every 30° (0..4620 step 420 turn units) and boss–target distances 160, 260 and 400 (inside the target square on both axes or skipped), and for both path sides: `fairWarnTicks(w) ≤ land − start` per area, and Brick placed at each area's centre (lane or segment midpoint, circle centre) standing 18 ticks then walking at full input is outside every area of that attack or pair at `land`, for at least one of 24 directions (every 15°, turn units multiples of 210) tried in a fixed order; the test prints the direction it found so a failure names the area. Brick walks through `stepRun` with an invulnerable flag off and no enemies (spec 019 R12: no crowd), as spec 019's `escape` helper does.
- **Rationale**: FR-006, SC-002; the review's brute-force walk found worst walks of 52.5 of 84 units (Path), 76 of 96 (Runes, Runes+Beam) and 84 of 96 (Anvil's pair), so every case has room.

## R11. Test mode and co-op setup

- **Decision**: `readUrlFlags` parses `?boss=<kind>` or `?boss=<kind>:<round>` (kind in `BOSS_KINDS`, round `^[1-9]$`) only with `?debug=1` into `firstBoss: { due: 600, kind, round }`; anything else is ignored. The co-op `RunSetup` gains optional `firstBossKind` and `firstBossRound` beside `firstBossDue` (all three or none; kind in `BOSS_KINDS`, round 1 to 9), validated by `parseSetup` and sent by `RoomScene` as today, so a room's runs follow the host's `?boss=` (CLAUDE.md). `decodeState` adds `'burns'` to its array keys. The room's game version check already refuses mixed versions.
- **Rationale**: FR-007; co-op runs are lockstep, so every browser must build the same first boss.

## R12. Look

- **Decision**:
  - `SpriteVisual` gains optional `frameHeight` (the frame is `frameSize` wide) and `rotate?: true`. `boss.streak`: texture `bosses`, still `streak`, 96×64, anchor (48, 32) drawn at the body's centre (it flies; no shadow), `rotate: true`, no walk or idle frames. `characterView` sets its angle from its movement (`Math.atan2` in the view only) and, while it warns, toward lane 1 (`angle × 360 / 5040` degrees); it keeps the last angle while still and never flips. `drawn().characters[i].angle` is that angle in degrees (0 for every other character).
  - `boss.glyph`: still `glyph`, 72×96, anchor (37.5, 91) (spec), shadow 40, a view-only bob of ±3 px over 90 ticks; never flipped. `boss.glyphRune`: still `glyph-rune`, 21×21. Four runes orbit Glyph at radius 44 (one turn per 4 s, view-only) while not thrown; during a Runes warning each flies from Glyph to its circle's centre (position lerped by the warning fraction), during the strike back to Glyph. A pure `src/render/runeTiles.ts` returns their positions for a tick; `BossLayer` draws them and `drawn().runes` counts them.
  - Warnings: `warningShape.ts` handles `'path'`: segment i's dashed contour appears at `start + 6i`; the fill runs along the polyline from P0 and reaches P3 at `land`. Burning paths: `BossLayer` fills each burn's three rectangles in `DANGER_RED` with a flicker (alpha 0.55 to 0.75 every 6 ticks) under the characters, with one danger light at its middle while it burns (inside spec 017's 12 lights).
  - Beam: during the Beam strike `BossLayer` draws the lane as a white core with a violet halo (`GLYPH_VIOLET = 0x9a6bff`); during the Beam warning a violet eye light glows on Glyph (light pool).
  - Afterimages: on a path's land tick the effects engine starts one trail following Streak's body (`trailSource` = the boss) in `STREAK_ORANGE = 0xff9a3a` (hue 29°, outside the red band) and counts `streakDash`; `BossLayer` also draws up to 4 fading copies of Streak's sprite at its last positions during the dash. Both within spec 017's caps.
- **Rationale**: FR-002, FR-004, FR-005, FR-003; constitution II (art of PR #167, original); work per frame bounded (at most one boss, five warnings, one burn).

## R13. Sound and effects by kind

- **Decision**: four synthesized keys in `src/assets/manifest.ts` and `src/audio/player.ts`: `sound.streakWarn` (a fast rising whistle over 1.0 s), `sound.streakImpact` (a sharp crack with a short hiss, 0.3 s), `sound.glyphWarn` (a glassy rising chord over 1.1 s), `sound.glyphImpact` (a bright chime burst with noise, 0.4 s); 18 keys. `src/audio/select.ts` maps `attackWarn` and `attackImpact` by `event.enemy`: `anvil` keeps `sound.attackWarn` and `sound.attackImpact`. Effects `attackWarn` (alert ring from the boss) and `attackImpact` (burst at each area's centre, flash and shake without Reduce effects) start for every kind as in spec 019; a pair or four circles start one impact flash and shake.
- **Rationale**: FR-006.

## R14. The standard bot and burning paths

- **Decision**: in `lab/bot.ts`, before its other rules, the bot leaves the first warning area its body overlaps (spec 019 R14; for a path the nearest overlapped lane's sideways escape, by `pathLanes`), else the first burning path it overlaps, sideways out of the overlapped lane by the shortest way; then flees enemies, walks to chests and gems as today. The bot still never chases a boss (review note 2): FR-008 (c) measures the weapons that reach Streak and Glyph where they hover, and in the lab the bot leaves Streak's band only by its other rules.
- **Rationale**: FR-008.

## R15. Balance: what the lab measures and how it is tuned

- **Baseline** (main 6abc857, seeds 1-20, cap 10 min, pick random): Dash 11/20 capped (median time 10.00), Brick 14/20 (10.00), Orbit 10/20 (8.37); Band PASS, Spread PASS (0.84); 3:00 Anvil medians Dash 38.2, Brick 43.5, Orbit 34.6 s; bosses met 36, 43, 35. Today the 6:00 and 9:00 bosses are Anvils of 135 and 180 health.
- **Measures**: `RunRow` replaces `bossTime` with `bossTimes: Record<BossKind, number | null | undefined>` for the round 1 bosses (n = 1, 2, 3 by `cycle`): ticks from arrival to defeat; `null` when not defeated before the run ended and at least 60 s had passed since its arrival, or the hero died during the fight; `undefined` when the hero did not live at its arrival **or the 10:00 cap ended the fight before 60 s** (review note 3: a Glyph delayed by a long Streak fight is left out, not counted as slow). `burnDamage` sums `BURN_DAMAGE × contactFactor` over the player's `burnHit` events, as `attackDamage` does over `attackHit`. The Bosses table (contracts/lab-cli.md) shows per hero the three medians, how many fights each median read and how many the cap cut, and the median attack plus burn damage per run.
- **Expected risk** (review note 2): Streak flies in at 2.4 (about 4 s from the spawn square), so it lacks Anvil's ~30 s walk-in floor (PR #143); its fight floor is about 3.5 s per attack cycle (pause 120, warning 60, dash 30). A median under 20 s for Dash is likely at base 60; Glyph at 200-260 units is reached by Bolt (range 420), Tagalong, Hopwire and Stamper, never by Pulse, Satellites, Swath or Emberstep, so a build without a ranged weapon may leave it undefeated. With one base health per kind, (c) needs each kind's slowest hero median within 3× its fastest.
- **Tuning order** (slice 4): (1) run the full `pnpm balance` on the slice 4 base and save every table; (2) sweep `BOSS_BASE_HEALTH.streak` and `.glyph` in the full lab (not the bench: spec 019 found real fights about 4× the bench and health only weakly setting fight length), reading Band, Spread, Boss targets (a) and (c) on each run; (3) pick values with all PASS, preferring lower health (less halved-spawn time keeps spec 008's band, as PR #143 found); (4) if no pair of values passes (a), (b) and (c), stop and escalate to the Coordinator with the sweep (FR-008).
- **Slice 4 outcome**: the sweep (with the bot fix that keeps it out of burning paths) found no pair with every Streak median at 20 s or more and Spread passing, since Dash's Streak stays under 20 s below base 120 while Orbit's runs shorten above 75; the owner default on issue #83 sets Streak 75 and Glyph 160 and the (c) window of the 6:00 Streak to 12-60 s (a fast boss with no walk-in floor), the 9:00 Glyph keeping 20-60 s. The lab counts a 9:00 Glyph still alive at the 10:00 cap (a full 60 s) as above 60 s, not left out. A build that cannot reach Glyph (no Bolt, Tagalong, Hopwire or Stamper) leaves it alive for good: spawns stay halved and no later boss comes until it is defeated. An informative full-lab probe runs at the end of slices 1 and 2 (T012, T023) and goes in their PR descriptions, so a hopeless (c) is seen early.
- **CI**: the CI lab tests run to minute 5, before the 6:00 Streak, so spec 008's kill band, spec 019's `bosses-*` tests (3:00 Anvil, unchanged numbers) and spec 009's targets stay as they are; (a), (b) and (c) of this feature are checked by the full lab in slice 4 (a 10-minute CI run per hero would cost minutes of CI for every PR).
- **Rationale**: FR-008, SC-006, the review notes and the lessons of spec 019 slice 4 (PR #143).

## R16. Determinism and hashes

- **Decision**: new state (`Boss.round`, `Boss.attacks`, `Boss.dash`, `Warning.side`, `Warning.points`, `BossSchedule.round`, `RunState.burns`) is plain data in the hash; all geometry uses `turnAngle`, `turnCosSin`, `Math.sqrt` and `+ − × /`. Slice 1 re-pins `PINNED` in `tests/core/bench.test.ts` and any pinned hash in `tests/core/determinism.test.ts` once, naming the new fields. `tests/core/bosses.test.ts` checks the same seed, heroes and commands give the same hash twice over a run with a Streak fight (slice 1) and with Streak and Glyph fights (slice 2).
- **Rationale**: FR-007, constitution III.

## R17. Web QA routes (review notes 1 and 7)

- **Decision**: `step()` sends empty input, so a stepped hero stands on Streak's first lane: it takes the hit and then the burn (Dash 120 + 300 on the first path). The inside check steps to the land tick with the hero standing, then `resume()` and walks it off the burning path with the keys; the outside check walks out of the next warning by keys after `resume()`, as spec 019 SC-004 did (quickstart B1). The frame measure takes the review's route: with `&boss=streak` and no `build=`, the 0:10 Streak falls to Bolt while waves are thin; with a boss living a standing Bolt-only hero never meets 100 enemies, so step on to the 6:00 Streak's first warning in steps of at most 10 ticks from tick 21600, until the snapshot shows 100 enemies and `warnings` not empty, then record 10 s (quickstart B4). If the tuned Streak health keeps the 0:10 Streak alive past 5:30, add `&build=bolt:3` and repeat.
- **Rationale**: SC-003, SC-005 and the review's notes.

## R18. Spec 017 and spec 013 changes

- **Decision**: spec.md's "Changes to earlier specs" gains a bullet for spec 017 (afterimage trails within the caps, `effects.started.streakDash`) and spec 013 (`drawn().characters` gains `angle`), the review's note 6, as a wording fix riding with the plan.
