# Research: Bosses (part 1): the boss system and Anvil

Decisions for [plan.md](./plan.md). Each entry: decision, rationale, alternatives. Numbers checked against `main` at `58153f2` (fusions #46 and the Anvil atlas of PR #127 merged). The spec review notes of PR #134 (review 6283647825) are resolved in R5, R6, R9, R11, R12, R13 and R15.

## R1. A boss is an enemy with a boss record

- **Decision**: Anvil lives in `state.enemies` as an `Enemy` of kind `'anvil'`, and its boss-only data lives in a parallel `state.bosses` list keyed by the same id (data-model.md Boss). `EnemyKind` becomes `RegularKind | BossKind` with `RegularKind = 'cube' | 'chip' | 'slab'` and `BossKind = 'anvil'`; `ENEMY_KINDS` stays the three regular kinds (typed `RegularKind[]`, so the wave weights and the kind draw are unchanged) and `BOSS_KINDS = ['anvil']` is new. `ENEMY_STATS` gains an `anvil` row (half 30, speed 1.0, contact damage 3; its `health` is the base health, the arrival health comes from R4). `isBoss(enemy)` tells them apart. Every rule that must treat a boss differently asks `isBoss`: the enemy cap and spawn rate (R3), `moveEnemies` (bosses move in `stepBosses`), the collision passes and Pulse's push (R7), `crowdFactor` (R12), `defeatEnemy` (R8).
- **Rationale**: FR-002 says every weapon hits and damages Anvil as a regular enemy of its size, targeting weapons may pick it and spec 013's hit flash applies. All nine weapons and nine fused forms, contact damage, Bolt targeting, the hit flash memory and the effects engine already walk `state.enemies` by `ENEMY_STATS[kind]`; keeping the boss there gives all of that with no change per weapon. The lab's bot also flees Anvil's body as an enemy (the review asked; R14).
- **Alternatives**: a separate `bosses` entity list that every weapon also scans (18 weapon code paths to touch and test, and a second hit path to keep in step); a boss flag on `Enemy` without a kind (the sprite, the size and the contact damage still need a row).

## R2. Schedule and alarm

- **Decision**: `state.bossNext` holds the next boss (`kind`, `cycle`, `due`, and once its alarm starts `alarm`, `arrive`, `side`, `offset`). At the start of a tick's boss step: if no boss lives, `alarm` is null and `tick >= due − 300`, the alarm starts: `alarm = tick`, `arrive = tick + 300`, then the run's generator draws the side (`nextInt(rng, 4)`: 0 top, 1 right, 2 bottom, 3 left) and the point along it (`nextFloat(rng) × 2 × SPAWN_HALF − SPAWN_HALF`), stored as `side` and `offset` (the point relative to the anchor). The event `bossAlarm` is recorded. At `tick === arrive` the boss arrives at `anchor + offset`, where the anchor is the living hero with the lowest id at arrival; it takes the next id, and `bossNext` becomes `{ cycle: n + 1, due: (n + 1) × 10800, … }` with null alarm fields. `createRun` sets the first `due` to `config.firstBossDue ?? 10800` (test mode, R16). Since the alarm waits while a boss lives and the next `due` is set at arrival, a boss due while another lives starts its alarm on the first boss step after that boss dies (spec Edge Cases).
- **Rationale**: FR-001 and SC-001; one record gives `bossNext` of FR-008 directly. Drawing at the alarm makes the warned edge the arrival edge.
- **Alternatives**: drawing at arrival (the banner could not name the side in advance); a list of all future bosses (unbounded, and #83's cycle of three bosses only needs the next one).

## R3. Spawn rate and enemy cap while a boss lives

- **Decision**: `spawnEnemies` counts only regular enemies against `ENEMY_CAP` (`regularCount = enemies.length − bosses.length`) and schedules the next spawn `interval × 2` ticks later while `state.bosses` is not empty. Group size, kind weights and the draw order are unchanged.
- **Rationale**: FR-001 ("half rate (the wave's spawn interval doubled)", "never counts toward the enemy cap"). The doubling applies to the interval scheduled at a spawn, so the rate changes from the first spawn after arrival and returns from the first spawn after defeat; this is within one interval (at most 75 ticks) of the boss's life and is the spec's rule as written.
- **Alternatives**: skipping every other spawn (same rate, but a counter in the state for nothing).

## R4. Anvil's numbers and health

- **Decision**: constants in `src/core/balance.ts`: `BOSS_INTERVAL_TICKS = 10800`, `BOSS_ALARM_TICKS = 300`, `ANVIL_HALF = 30`, `ANVIL_SPEED = 1`, `ANVIL_CONTACT_DAMAGE = 3`, `ANVIL_BASE_HEALTH = 600`, `ANVIL_HEALTH_GROWTH = 0.5`. Health at arrival = `ANVIL_BASE_HEALTH × (1 + ANVIL_HEALTH_GROWTH × (n − 1)) × livingHeroes`, which is `base × (n + 1) / 2 × living` at growth 0.5 (FR-002, SC-001). `maxHealth` is stored on the boss record for the bar. FR-007's tuning may change only these two numbers (R15).
- **Rationale**: FR-002 and FR-007 name exactly these two tunables; writing the growth as one number keeps the SC-001 formula true for any tuned growth when the test reads the constants.
- **Alternatives**: a table of health per cycle (more numbers to tune than the spec allows).

## R5. Attacks: phases, Charge, Slam and a defeat during a warning

- **Decision**: each boss has `phase` `walk`, `warn` or `strike` and `phaseEnd` (a tick). `stepBosses(state)` runs once per ordinary tick after `moveEnemies` (data-model.md Step order):
  - **walk**: the target is the nearest living hero by squared centre distance (ties to the lowest id), re-chosen each tick; Anvil walks `ANVIL_SPEED` toward it as `moveEnemies` does. When `tick >= phaseEnd` and the target lies within `TARGET_HALF` (300) of Anvil's centre on both axes, it starts `attack`: it pushes a locked warning (data-model.md Warning, `start = tick`, `land = tick + 66`), records `attackWarn` and enters `warn` with `phaseEnd = land`. Pause after arrival and after each attack: `max(60, 120 − 20 × (n − 1))` ticks (`ATTACK_PAUSE_TICKS = 120`, `ATTACK_PAUSE_STEP = 20`, `ATTACK_PAUSE_MIN = 60`).
  - **warn**: Anvil does not walk. At `tick === land` the warning lands (R6): it is removed, `attackImpact` is recorded and the phase becomes `strike` with `phaseEnd = tick + 20` (`STRIKE_TICKS`). A Charge also stores `rushTo`, the lane's far end.
  - **strike**: a Charge moves Anvil by `(rushTo − position) / (phaseEnd − tick)` each tick, so its centre is exactly at the far end at `phaseEnd`; a Slam stands. At `tick === phaseEnd` the phase becomes `walk` with `phaseEnd = tick + pause(n)` and `attack` flips (`charge` ↔ `slam`; the first attack is `charge`).
  - **Charge** lane: from Anvil's centre toward the target's centre at the warning's start, angle `turnAngle(dx, dy)` (R10), length `max(240, 2 × distance)` (`CHARGE_MIN_LENGTH`), half width 30 (`CHARGE_HALF_WIDTH`). **Slam** circle: centred on Anvil, radius 64 (`SLAM_RADIUS`). Both warnings last 66 ticks (`WARN_TICKS`).
  - **Defeated during a warning** (review note): when a boss is defeated, its warnings are removed in the same step and nothing lands; no `attackImpact` is recorded. The chest drops as for any defeat (R8). This happens in normal play (a strong build defeats a 600-health Anvil in about 2.5 s, less than two warnings), and it is the reading a player expects: the boss is gone, so its attack is gone.
- **Rationale**: FR-003 and the clarifications; `phase` and `phaseEnd` are exactly FR-006's fields; every transition is at an integer tick, so pause, give-up and offers hold the fill and the land tick with the run (spec Edge Cases).
- **Alternatives**: letting a defeated boss's warning still land (a hit from a dead boss reads as a bug); keeping the warning visible but harmless (two meanings for one red).

## R6. Hit rule (`+ − × /` only)

- **Decision**: `src/core/areas.ts` holds the pure tests, used by the land step, the lab's bot and the unit tests. A body square (centre P, half h) overlaps:
  - a **circle** (centre C, radius r) when `qx × qx + qy × qy < r × r` with `qx = max(|Px − Cx| − h, 0)` and `qy` likewise (closest point of the square to the centre);
  - a **lane** (start A, unit direction u = (c, s) from `turnCosSin(angle)`, length L, half width w; centre M = A + u × L / 2, d = P − M) when all four separating-axis tests hold: `|dx| < h + (L/2)|c| + w|s|`, `|dy| < h + (L/2)|s| + w|c|`, `|d·u| < L/2 + h(|c| + |s|)`, `|d·v| < w + h(|c| + |s|)` with v = (−s, c).
  All comparisons are strict, as `overlaps` in `combat.ts` is, so a square exactly touching the edge is outside (SC-002's "one just outside"). A hero is hit when its square (`heroHalf`) overlaps; the hit takes `ATTACK_DAMAGE (120) × contactFactor(player)` (Brick 75; Thick Plating as for contact damage; nothing when `state.invulnerable`), records `hurt` and `attackHit` for that player, and a hero reaching 0 falls as with contact damage (its Skimmer and Emberstep tiles cleared, shared helper with `applyContactDamage`). Every regular enemy whose square overlaps takes `ATTACK_ENEMY_DAMAGE (20)`, more than any regular enemy's health, so it is defeated through `defeatEnemy` (gem dropped, kill counted) credited to the boss's target player.
- **Rationale**: FR-003, FR-004 hit rule, SC-002. `Math.abs` and `Math.max` are already used by the core's collision rules; no trigonometry at run time beyond `turnCosSin`.
- **Alternatives**: rasterising the lane into cells (approximate, edges differ from the drawn contour); a polygon clip (more code for the same answer).

## R7. Anvil among bodies

- **Decision**: in `separatePair`, when one body is a boss, only the other moves, by the whole penetration (the boss's weight counts as infinite); two bosses never meet (one lives at a time). `pushOutOfHeroes` keeps moving a boss out of a hero (it stops against a hero's body like enemies), except a boss in `strike` during a Charge, which passes through. Pulse's push skips bosses (they are hit, never pushed). `moveEnemies` skips bosses. `recycleEnemies` treats a boss as any enemy (moved to a fresh spawn point beyond 1400 units, health kept), as FR-001 says.
- **Rationale**: FR-002. The collision grid's cell (48) is smaller than Anvil's reach with a Slab (30 + 22 = 52), so a boss is checked against every regular enemy outside the grid, once per pass, before the grid pairs: at most 100 checks per pass, bounded.
- **Alternatives**: a bigger grid cell for everyone (changes spec 006's settled crowd behaviour).

## R8. Defeat, kills and the chest

- **Decision**: `defeatEnemy` on a boss counts the kill (`kills + 1`, the results' "Enemies defeated" includes it), records `defeat` with enemy kind `anvil` and `bossDefeat`, removes the boss record and its warnings (R5), adds `bossesDefeated + 1` and drops a chest (data-model.md Chest, half 12) where it fell instead of a gem (review note: whether Anvil counts in `kills` and drops a gem). A chest is picked up in the gem step by the first living hero (id order) whose body square overlaps it; every living hero's `chestsOwed` rises by 1 and `chest` is recorded for the picker. Gem pull never moves it. Invulnerable heroes pick chests up too (they only skip gems so the frame-rate run keeps its crowd; a chest is one entity).
- **Rationale**: FR-005; a gem from the boss would add a second reward with no meaning.
- **Alternatives**: not counting the boss in kills (the results would show fewer defeats than the player saw).

## R9. Chest offer

- **Decision**: `Player` gains `chestsOwed` and `offerSource` (`'level' | 'chest' | null`). `settleOffers` draws, while the player has no offer: a chest offer first when `chestsOwed > 0` (`drawCards(rng, eligibleCards(build), { fusionFirst: true })`, `offerSource = 'chest'`), else a level-up offer as today (`offerSource = 'level'`); `offerSource` is null with no offer. Auto-pick of a Breather-alone offer applies to both (spec 014). The chest offer plays the level-up sound (event `chest` → `sound.levelUp`) and the offer screen's heading reads `TEXT.bossChest` ("Boss chest!"). With Bolt at level 8 and Tight Spring held, `readyFusions` (spec 018) makes Rivetstorm's card eligible and the fusion place request puts it first (US2 scenario 1, SC-003).
- **Rationale**: FR-005; reuses spec 018's request built for this.
- **Alternatives**: a separate chest card pool (a new rule to balance).

## R10. `turnAngle(dx, dy)` in `trig.ts`

- **Decision**: a deterministic helper returns the integer angle in turn units (0..5039) nearest the direction (dx, dy): reduce to the first octant by signs and the swap of |dx| and |dy| (exact), binary search the octant's 630 units for the last unit `a` whose `turnCosSin(a)` lies on or before the direction (cross product `sin(a) × rx − cos(a) × ry ≤ 0`), pick `a` or `a + 1` by the smaller absolute cross product, then map back to the full turn. (0, 0) returns 0. Tests: the eight axis and diagonal directions are exact; random-free sweeps of all 5040 `turnCosSin` vectors scaled by 100 return their own angle; the lane's drawn end lies within 0.5 units of the target direction at 400 units.
- **Rationale**: FR-006 ("a deterministic helper added to `trig.ts`"); no `Math.atan2`.
- **Alternatives**: storing the raw unit vector (FR-006 asks for an integer angle, which keeps the hash short and the lane shape exact on every engine).

## R11. The danger red and the red band

- **Decision**: `DANGER_RED = 0xff2020` (hue 0°, HSV saturation 87%) in `src/assets/manifest.ts`, used by the warning contour and fill, the banner, the edge pulse and the arrow. The band is hue within 12° of 0° (348° to 12°) with saturation ≥ 50%. A unit test walks the colours a player reads as a weapon, projectile, gem, pickup, effect, hero or hero light (`VISUALS` keys `weapon.*`, `projectile.*`, `pickup.*`, `effect.*`, `boss.*` shapes; `EFFECT_COLORS`; the lights table; hero colours) and fails on any colour in the band except `DANGER_RED` and the hurt tint `0xff3030`. Recolours (all measured): Pulse `effect.pulse` `0xe5484d` (358.1°) → `0xff8a3d` (23.8°); `pulseWave` core `0xff7a6e` (5.0°, 57%) → `0xffb27a` (25.3°), halo `0xe5484d` → `0xff8a3d`; `pulseGrid` `0xe5484d` → `0xff8a3d`; Crosscut `weapon.crosscutBar` `0xff2a4a` (351.0°) → `0x6f8cff` (228°), `crosscutSweep` halo `0xff2a4a` → `0x6f8cff`, core `0xffc2cc` → `0xdce4ff`. Unchanged and outside: Pulse's flash (`0xffb08a` 19.5°, `0xff6a3a` 14.6°), Brick's light `0xff6a3a` (14.6°), Emberstep `0xff5a1f` (15.8°), Tagalong `0xff3d7f` (339.6°) (review note). The bosses' magenta for the boss bar is `BOSS_MAGENTA = 0xc040ff` (280°).
- **Rationale**: FR-004 and SC-002; the review asked to fix the token at hue 0° so the spec's list holds (Brick's light at 14.6° stays outside a band centred on 0°). Pulse becomes Brick's warm orange; Crosscut, the fusion of Swath's cyan with Hard Edge, becomes steel blue.
- **Alternatives**: a danger red at 355° (Brick's light would still be outside, but Tagalong at 339.6° would be within 15.4°, closer than needed).

## R12. Fairness and the crowd

- **Decision**: the fairness bound is checked at normal, uncrowded speed, as the issue defines it and the spec's assumption states: Brick at 2 units per tick, standing still 18 ticks, then walking straight out: Charge needs ⌈(30 + 29) / 2⌉ + 18 = 48 ticks, Slam ⌈(64 + 29) / 2⌉ + 18 = 65, both last 66. Two choices keep the Charge fair in play: (1) a boss never counts toward `crowdFactor` (it already stops against the hero, and counting it would slow the hero exactly when walking out of a Slam centred on it); (2) an attack kills every regular enemy in its area only at the land tick, so the crowd is part of the danger the player reads, like contact damage. A hero slowed by 3 or more regular enemies ahead (to 55% or 40%) may not escape a lane from its centre line (review: 53 ticks at 3 enemies, 73 at 4 or more); that is the cost of standing in a crowd, not a broken rule. SC-002's unit tests check the bound with no enemies, as the spec says.
- **Rationale**: the review's balance note; FR-004's bound is stated at Brick's speed.
- **Alternatives**: measuring warnings at 0.4 speed (warnings of 92 and 134 ticks, far from the issue's 1.1 s); ignoring the crowd during warnings (a second movement rule).

## R13. Boss HUD layout (bar, banner, arrow, edge pulse)

- **Decision**: a pure `src/ui/bossHudLayout.ts`, unit-tested at 1280×720, 390×844, 844×390 and 640×280:
  - **Bar**: name 12 px bold over a 10 px bar. When the free band at the top between the build slots' right edge (x 256) plus 16 and the pause button's left edge (`width − 88`) minus 16 is at least 200 px wide, the bar and name sit in it, centred, at y 20 (name) and 36 (bar), width `min(360, band)`; otherwise (390×844, where the band is about 14 px) they sit under the build slots' second row (y 180 name, 196 bar), from x 16 to `width − 16`, width at most 360, centred. The rectangle never overlaps the health bar, the experience bar, the level label, the 12 build slots, the timer or the pause button rectangle of `hudLayout` (review note: the full list), tested at the four sizes.
  - **Banner**: "BOSS · ANVIL" (`TEXT.bossBanner(name)`), 28 px bold in the danger red, centred at 30% of the height; **edge pulse**: a 12 px danger-red band along the warned edge, alpha pulsing with the run tick (0.25 to 0.6 every 30 ticks), both while `alarm ≤ tick < arrive`.
  - **Arrow**: while the boss's centre is outside the camera view, a danger-red arrow at the view edge on the line from the screen centre to the boss, inset 24 px, pointing at it; inside the band-free area, never over the pause button (clamped away from the HUD rectangles).
  - **`bossHud.pauseButton`** is the pause button's rectangle when it is drawn (touch), and `null` on desktop where spec 010 SC-002 hides it; SC-005's check treats null as nothing to overlap.
- **Rationale**: FR-005 and SC-005, with the review's full no-overlap list; at 390×844 the top gap is too narrow, so the bar goes under the slots, which fits.
- **Alternatives**: the bar at the bottom (thumbs and the joystick are there on phones).

## R14. The standard bot and the boss

- **Decision**: before its other rules, the bot checks each warning with `areas.ts`'s test for its hero's square; when one overlaps, it moves straight out by the shortest way: away from a circle's centre (its facing if exactly at the centre), sideways out of a lane along ±v by the sign of `d·v` (+v at 0). Otherwise it flees enemies within `BOT_GAP` as today (Anvil included, as an enemy of half 30), else walks to the nearest chest, else to the nearest gem. It reads only the run state.
- **Rationale**: FR-007; the review asked whether the bot flees Anvil's body: yes, by R1.
- **Alternatives**: dodging by the warning's remaining ticks (the bot would sometimes wait and be hit; the spec says leave at once).

## R15. Balance: measures, the 30-60 s target and tuning

- **Decision**: `lab/play.ts`'s `RunRow` gains `bossesMet`, `bossesDefeated`, `bossTime` (ticks from the 3:00 boss's arrival to its defeat; `null` if not defeated before the run ended; `undefined` if the hero did not live at its arrival), `attackDamage` (sum of `ATTACK_DAMAGE × contactFactor` over the player's `attackHit` events) and `buildAtBoss` (the build held at the 3:00 arrival). `damageDealt` counts only regular enemies, so spec 008's kill measure keeps measuring the waves. The report gains a **Bosses** table per hero (met, defeated, median 3:00 time to defeat counting undefeated as above 60 s, a bench estimate, median attack damage) and a `Boss targets` line (contracts/lab-cli.md). The bench estimate is the review's method: each run's `buildAtBoss` benched against one static dummy of Anvil's size (`bench.ts`), base health ÷ dps, median per hero.
  - **Risk** (review note, accepted for the plan): the review's estimate at base 600 gives medians of Dash 46 s, Brick 84 s, Orbit 53 s; real fights are slower and less even. With one base health for all heroes, (a) needs the slowest hero's median within twice the fastest's; today's estimate ratio is 1.83, which leaves a window of about 394 to 427 base health on that bench. Tuning order: (1) measure the bench estimate and the full lab at 600; (2) set the base health inside the window the full lab shows (it is the real measure, the bench only picks the starting point); (3) adjust `ANVIL_HEALTH_GROWTH` only if a later boss breaks spec 008's band; (4) if (a) and (b) cannot both hold with these two numbers, stop and escalate to the Coordinator with the report, as FR-007 says. Nothing else (hero, weapon or wave numbers) may change in this feature.
  - **CI**: `tests/lab/bosses-<hero>.test.ts` (one per hero, like `kills-*.test.ts`, to keep CI files short) check (a) on `BAND_SEEDS` to minute 5, reusing the runs of the band through a shared cached helper in `tests/lab/kills.ts`.
- **Rationale**: FR-007, SC-006 and the review's risk note.
- **Alternatives**: per-hero boss health (not allowed by FR-007's "only the base health and the per-cycle growth").

## R16. Test mode

- **Decision**: `?boss=anvil` (only with `?debug=1`) sets `RunConfig.firstBossDue = 600` for every run of the page load; any other value is ignored. The snapshot gains the fields of contracts/debug-api.md; `bossHud` is filled by `GameScene` from `bossHudLayout` and the camera, like `select` and `pause`.
- **Rationale**: FR-008.

## R17. Look and sound

- **Decision**: `VISUALS['boss.anvil']` is a sprite of a new `bosses` texture (the atlas of PR #127, loaded by the character select like `characters`), frame size 88, anchor `{ x: 43, y: 80 }` and shadow 52, measured on `bosses.png` by spec 013 R3's rule (`anvil/idle/0`: opaque columns 17 to 68, centre 43; lowest opaque row 79, so the feet line is y 80; body 52 wide), with `anvil/walk/0..5` and `anvil/idle/0..3`, drawn at one art pixel per world unit and mirrored for the west by `characterView.ts` as other characters. Pose cues are view-only offsets on the boss image: before a Charge it shakes (±1 px every 2 ticks) and two danger-red eye lights glow from the light pool; before a Slam it rises up to 6 px over the warning and drops at the impact. `pickup.chest` is a flat gold `0xffc83d` 24 px square with a 4 px dark lid line drawn by code. Warnings are drawn by `src/scenes/BossLayer.ts` from the pure `src/render/warningShape.ts` (dashed contour segments, 10 px dash and 6 px gap in world units, and the fill: a circle of radius r × f or a lane rectangle from the start to f × L, with f = (tick − start) / (land − start)) at a depth under the characters, alpha pulsing every 20 ticks, plus one danger-red light at the area's centre (within spec 017's 12 lights). Sounds (synthesized, `src/assets/manifest.ts`): `sound.bossAlarm` (two falling tones, 0.9 s), `sound.attackWarn` (a tone rising over 1.1 s), `sound.attackImpact` (a low thud with noise, 0.35 s): 14 keys. Events map: `bossAlarm` → `sound.bossAlarm`, `attackWarn` → `sound.attackWarn`, `attackImpact` → `sound.attackImpact`, `attackHit` → `sound.hurt`, `bossDefeat` → `sound.defeat`, `chest` → `sound.levelUp`. Effects: `attackWarn` (the warning light and the eye glow) and `attackImpact` (shatter-style burst on the area, a flash and a 200 ms camera shake; no flash or shake under Reduce effects).
- **Rationale**: FR-002, FR-004, FR-008; constitution II (the art is original, PR #127, credited in `CREDITS.md`); spec 017's caps keep the work per frame bounded (one warning at a time).
- **Alternatives**: Phaser `anims` (spec 013 R2 avoids the real-time clock).
