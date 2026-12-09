# Research: Build slots with six weapons and six passive items

Decisions behind [plan.md](./plan.md). The measurements quoted come from the Code Reviewer's probe of spec PR #58 (a copy of `main`'s core with the weapon stats behind a parameter object, validated against today's real bench rows), reported in [the review](https://github.com/dudusotero/blocky-survivors/pull/58#pullrequestreview-6258951804) and its inline comments; no new spike was run for this plan. The balance lab re-measures everything in the tuning phase.

## R1. Build state on the player

- **Decision**: `Player` loses `cooldown`, `orbitAngle`, `rehits` and `upgrades` and gains `build: { weapons: WeaponSlot[]; passives: PassiveSlot[] }`. A `WeaponSlot` is `{ item, level, timer, angle, rehits }` with the same fields for every weapon (`angle` stays 0 and `rehits` empty for Bolt and Pulse), a `PassiveSlot` is `{ item, level }`. Arrays hold only filled slots, in slot order; the slot counts are constants (`WEAPON_SLOTS = 6`, `PASSIVE_SLOTS = 6`). The pending offer is `Card[] | null`, where a card is the plain value the snapshot shows (`{ item, card, level }`). See [data-model.md](./data-model.md).
- **Rationale**: plain serializable data in a fixed key order, so `hashState` (JSON of the state) covers the build and the offer (FR-007); one weapon state per slot gives each weapon its own timer (FR-001); filled-only arrays mean "first free slot" is simply `push`.
- **Alternatives**: fixed-length arrays of 6 with `null` (more code for the same hash coverage); keeping `upgrades` and mapping it onto levels (two sources of truth).

## R2. Item tables and stat functions

- **Decision**: a new `src/core/items.ts` holds `WEAPON_KINDS`, `PASSIVE_KINDS`, `WEAPON_LEVELS` (per weapon, an array of 8 absolute rows: Bolt `{ damage, ticks, count }`, Pulse `{ half, damage, ticks }`, Satellites `{ count, damage, speed, rehit }`) and `PASSIVE_STATS` (per passive, its top level and step). All stat functions (`boltDamage`, `weaponTimer`, `pulseHalf`, `satelliteRing`, `heroSpeed`, `maxHealth`, `pickupRadius`, `contactFactor`, `regenPerTick`, `xpPerGem`, …) move to `src/core/stats.ts` and read the player's build and hero; `src/core/upgrades.ts` is removed. `levelAdditions(item, level)` returns the stat changes of a level as data (`{ stat, amount }[]`, computed from the difference between the rows of `level − 1` and `level`, or from the passive step), so card text always matches the tuned numbers.
- **Rationale**: tuning (FR-003, FR-008) then edits numbers in one table and never a rule; the card text (FR-002) cannot drift from the numbers.
- **Alternatives**: per-level step constants as today (`DAMAGE_STEP` …): the folded tables are not uniform steps.

## R3. How effects stack (reviewer note 5)

- **Decision**: a passive's own levels **add**: at level k a percentage passive is `1 + k × step` (Hard Edge `1 + 0.10k`, Tight Spring `1 − 0.06k`, Wide Grid `1 + 0.08k`, Thick Plating `1 − 0.06k`, Fast Learner `1 + 0.08k`), a flat passive adds `k × step`. **Different sources multiply**: the weapon level's value × the hero passive × each passive item (and Spare Parts' Pulse echo `1 + 0.20k` is one more factor). Timers are computed in integers: `floor(baseTicks × (100 − 6k) × heroPercent / 10000)` with `heroPercent` 75 for Orbit and 100 otherwise, then Pulse's result is raised to at least `PULSE_MIN_TICKS = 7` (FR-004). Flat stats add to the hero's own (Self Repair to Brick's regeneration, Quick Step and Gem Pull as today).
- **Rationale**: the "(total)" column of the passive table already reads as added levels; compounding would make Tight Spring level 5 equal level 4 on Bolt L8 (ticks 15/14/13/12/11/**11**) and Wide Grid level 5 equal level 4 on its measure, failing FR-008 (c) (review, finding 4). Integer timer maths makes the single floor exact (no `0.7 × 15 = 10.499…` surprise) and is deterministic. Added: Bolt L8 with Tight Spring gives 15/14/13/12/11/10 ticks, 142.0 → 213.4 per second, rising at every level.
- **Alternatives**: compounding per level (fails (c)); flooring after each factor (the spec says once).

## R4. Weapons act per slot

- **Decision**: `fireWeapons` loops over living players in id order, then over `build.weapons` in slot order, calling `fireBolt`, `firePulse` or `fireSatellites` with the slot. A weapon added during the run (NEW card, or `startItems`) starts as at run start: Bolt `timer = 0` (ready), Pulse `timer` = its current interval (first pulse one interval later), Satellites `angle = 0`, `rehits = []`. A changed interval (Tight Spring, a Pulse level) applies at the next reset. Bolt damage and Bolt hit square are read from the owner at hit time, as today. Two weapons cannot defeat the same enemy twice: a defeated enemy is spliced out before the next weapon runs.
- **Satellite ring**: `(45 + hero half) × (1 + 0.08 × Wide Grid level)` — Wide Grid scales the whole ring distance (reviewer note 6, wording); the gap stays ≥ 13.96 without Wide Grid and ≥ 32.35 with Wide Grid 5 for every hero and every count from 2 to 8 (review). `SATELLITE_RING_PAST_BODY = 45`. Counts up to 8 keep exact integer angles (`TURN = 5040` is divisible by 2 to 8).
- **Extra Bolts**: `SPREAD_TURNS` gains −30° (`cos 0.8660254037844387, sin −0.5`) and +40° (`cos 0.766044443118978, sin 0.6427876096865393`), so up to 8 Bolts per shot are aimed (spec clarification). The review measured that these Bolts hit.
- **View pools**: `GameScene` sizes its Bolt and satellite pools from core-exported maxima (`MAX_BOLTS_PER_SHOT = 8`, the shortest Bolt timer, `MAX_SATELLITES = 8` per player) instead of today's `MAXED` upgrades.

## R5. The offer rule

- **Decision**: `eligibleCards(build, limits = { weapons: WEAPON_SLOTS, passives: PASSIVE_SLOTS })` lists, in a canonical order, the level cards (items in the build below their top level, weapons then passives, slot order), then NEW weapons (in `WEAPON_KINDS` order, only while `build.weapons.length < limits.weapons`), then NEW passives (in `PASSIVE_KINDS` order, while passive slots are free). `drawOffer`:
  - fewer than 3 eligible: the offer is all of them in canonical order plus Breather, with no draw from the generator;
  - otherwise card 1 is `levelCards[nextInt(rng, levelCards.length)]` when any level card exists (else drawn from all), and cards 2 and 3 are drawn one by one with `nextInt` from all remaining eligible cards.
  
  An offer always exists, so a level gained always owes and shows one (the old "nothing left, nothing owed" path goes). Choosing applies the card: NEW pushes the item at level 1 (Sturdy Frame also heals its step, 20 after tuning), level raises the level (Sturdy Frame heals its step), Breather heals `BREATHER_HEAL × maxHealth` (0.05 after tuning), capped at the maximum. The `limits` parameter lets unit tests supply full weapon slots, which cannot happen in play with three weapons (spec assumption: "the plan decides how").
- **Rationale**: FR-002 exactly, deterministic (only the run's generator, only through `nextInt`), and testable for every SC-002 case.
- **Alternatives**: weighted draws (in Later); a Breather that can replace an item card (the spec forbids it).

## R6. Satellites starting values (reviewer notes 1 and 2)

- **Decision**: the implementation starts from the review's passing candidate instead of the spec's literal Satellites table; the stat kind of every level is unchanged (FR-003 allows changing any number):

| Level | Adds | Satellites | Damage per hit | Speed | Re-hit (raw; Orbit) |
|---|---|---|---|---|---|
| 1 | start | 2 | 0.6 | 72 | 20 (15) |
| 2 | +1 satellite | 3 | 0.6 | 72 | 20 (15) |
| 3 | +damage | 3 | 0.7 | 72 | 20 (15) |
| 4 | +1 satellite, +speed | 4 | 0.7 | 82 | 20 (15) |
| 5 | +damage, −3 re-hit | 4 | 0.8 | 82 | 17 (12) |
| 6 | +1 satellite, +speed | 5 | 0.8 | 92 | 17 (12) |
| 7 | +damage, −3 re-hit | 5 | 0.9 | 92 | 14 (10) |
| 8 | +1 satellite, +damage | 6 | 1.0 | 92 | 14 (10) |

  Measured by the review: strictly rising rows at every level against 1, 5 and 30 dummies (FR-008 c) and L8 = 5.97 / 29.83 / 157.17 (a: 109% of the median 144.0; b: 5.97 inside 3 to 15).
- **Why**: with the spec's table, Orbit's re-hit (floor(31 × 0.75) = 23) is longer than the gap between passes from level 3 on, so the shared re-hit memory limits hits and the count and speed levels add nothing or reshuffle the crowd: L3 → L4 drops 103.1 → 97.3 against 30 dummies (c fails) and L8 reaches 198.4, 138% of the median (a fails). **Rule kept for tuning**: a count or speed level gains only while passes are rarer than the re-hit interval, so re-hit steps must keep up with count and speed steps.
- **Level 1 changes too**: the spec's preamble says level 1 is today's weapon; FR-003 lets tuning change any number of a level, including level 1, and the review found no passing table that keeps today's re-hit of 31, so this is tuning within FR-003, not a spec change.
- **Known cost**: Satellites L1 on one dummy drops from 2.1 to about 1.0 per second, so Orbit's early game is weaker; spec 008's CI kill band for Orbit is re-checked in the slice that lands it and retuned in the tuning phase if needed (R9).
- **Alternatives**: only lowering L8 damage to 2.0 (fixes a at 176.4 but not c at L4).

## R7. FR-008 (d): the hero spread (reviewer note 3)

- **Decision**: keep the spec's measure (median time survived over seeds 1 to 20, lowest at least 80% of highest), read from the full lab only, as the spec's assumption says; no CI test. The report adds a `Time mean` column (a capped run counts as the cap) and a spread line under the band line: `Spread: lowest median time 0.xx of highest (inside ≥ 0.80); mean 0.yy (informative). Result: PASS|FAIL`. The tuning phase aims for both the median and the mean ratio at 0.80 or more and avoids leaving any hero's cap share between 40% and 60%, where one seed moves the median from a death time to 10.00.
- **Rationale**: an amendment needs an owner decision or a requirement shown wrong in play (constitution VI); the median is meetable (if every hero caps in more than half its runs, every median is 10.00), only noisy near a 50% cap share. Reading the mean beside it tells a real gap from a knife-edge median, and the FR-008 escalation clause covers a set that cannot satisfy it.
- **Alternatives**: switching (d) to the mean (a spec change the owner has not asked for); a cap-share difference (already in spec 008's band).

## R8. SC-006 setup: a test-mode build flag (reviewer note 4)

- **Decision**: a new URL flag `?build=<item:level,...>` honoured only with `?debug=1` (like `?invulnerable=1`), for example `?build=bolt:8,pulse:8,satellites:8,spareParts:2`. `RunConfig` gains `startItems: readonly { item; level }[]` (empty by default); `createRun` applies it to every player after the hero's own weapon (an item already in the build gets the given level, a new one takes the next free slot; invalid entries are dropped by the flag parser: unknown item, level outside 1 to its top, more than 6 of a kind). `createBench` uses the same field. SC-006's frame-rate check is then `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,spareParts:2`, stepped until 100 enemies are alive, measured as earlier specs did it: Chromium at 390×844 with 4× CPU throttling (CDP `Emulation.setCPUThrottlingRate`), median `requestAnimationFrame` interval ≤ 18 ms and none over 50 ms — Web QA's stand-in for "a mid-range phone". The flag also gives Web QA SC-005's build of 3 weapons and 3 passives without playing for minutes.
- **Rationale**: `?invulnerable=1` collects no gems, so a build can never grow under it (review, finding 8); a start build is a plain part of `RunConfig` like `invulnerable`, deterministic, and does nothing without `?debug=1`.
- **Alternatives**: a debug API call that edits the live state (state changes outside input commands); measuring through the lab (no frame rate).

## R9. Balance lab changes and CI pins

- **Bench** (`lab/bench.ts`): rows for each weapon, held by its own hero with no passive items, at levels 1 to 8 against 1, 5 and 30 dummies (72 benches of 1800 ticks); passive measures as the spec's table names them: Hard Edge and Tight Spring 0 to 5 on Bolt L8 vs 1, Wide Grid 0 to 5 on Pulse L1 vs 30, Spare Parts 0 to 2 on Bolt L8 vs 5. `BenchRow` becomes `{ weapon, level, passive: { item, level } | null, dummies, dps }`.
- **Pick policy**: `PickPolicy = 'random' | 'first' | ItemKind`; a named item takes that item's card (NEW or level) when offered, otherwise card 0. The bot otherwise stays as spec 008 calibrated it.
- **CI** (`tests/lab/`): `targets.test.ts` pins (a) and (b) on the L8 rows; `levels-<weapon>.test.ts` (three files, so Vitest runs them in parallel) pin (c) for every level against every group (≥ previous, > in at least one); `passives.test.ts` pins (c) for the four bench passives; the existing kill band files stay. The bench is deterministic, so comparisons are exact.
- **Tuning**: in its own phase, starting from the spec tables with R6's Satellites; only numbers of the weapon tables, the passive table and Breather change; every round runs `pnpm balance` and the CI tests; the PR pastes before and after tables (FR-008). If the targets cannot all be met, the implementer escalates to the Coordinator with the report.

## R10. Wide Grid's bench measure (reviewer note 6)

- **Decision**: keep the spec's measure (Pulse level 1, 30 dummies) and pin it in CI as written, plus a unit test that each Wide Grid level raises its stat (Pulse half side, ring, Bolt hit square) and never lowers the bench. With additive levels it passes as the review measured (20.71, 20.77, 24.5, 25.1, 25.2, 25.2 + 0.02 per second). Because the measure saturates once all 30 dummies are inside (ceiling 25.2) and dips at some half sides (63.5, 66), the tuning phase treats Wide Grid's step (8%) and Pulse's level 1 half side (60) as frozen: if tuning must change either and the measure stops rising, the implementer escalates per FR-008 rather than chasing the dip, and the Coordinator decides whether to ask the owner for a spec change (measure by stat).
- **Rationale**: the requirement is met with the starting values; changing the measured quantity is a spec amendment, which this plan may not make.
- **Bolt's hit square**: Wide Grid scales `BOLT_HALF` (4), the Bolt's own collision square; the target square (`TARGET_HALF`) is a view-bound constant and stays.

## R11. HUD slots (reviewer note 7, first half)

- **Decision**: a pure helper `buildSlots(width, height, top)` in `src/ui/hudLayout.ts` returns 12 slot rectangles, two rows of six (weapons, then passives) starting 4 px under the level label: icon 24×24, the level number (12 px font, "MAX" at the top level) **under** the icon, slot pitch 32 px across (30 px left two "MAX" labels touching) and 42 px down. Six slots span x 16 to 200 at every size, far left of the timer (its left edge is about W − 72: 318 at 390, 303 at 375), and the rows end about y 156. Spec FR-006's "level next to it" is reworded in this branch to "next to or under it" (wording fix, as the review suggested). Unit tests check, at 1280×720, 390×844, 844×390, 640×280 and 375×548, that every slot is inside the screen and clear of the health bar, experience bar, level label, timer and pause button rectangles.
- **Rationale**: a level beside the icon with room for "MAX" needs a 58 px pitch, which crosses the timer at 390 wide (review, finding 6).

## R12. Pause list (reviewer note 7, second half)

- **Decision**: a pure helper `pauseLayout(width, height, hintHeight, weapons, passives)` in `src/ui/pauseLayout.ts` places the Paused label, the hint, the Options and Mute buttons (through the existing `pauseButtons`) and the build list (16 px font, 20 px rows, "Name  Lv n" or "Name  MAX"), taking the first arrangement that fits:
  1. one column under the buttons (1280×720, 390×844);
  2. two columns under the buttons, weapons left and passives right (844×390, 375×548);
  3. side by side: label, hint and stacked buttons in the left half, the two list columns in the right half under the pause button (short landscape 640×280, where only about 40 px are left under the buttons); here the list may drop to 14 px text so "Thick Plating MAX" fits a column of about 150 px.
  
  Unit tests with a full build (6 + 6 names, the longest name "Thick Plating MAX") check at the five sizes that every row is inside the screen and clear of the buttons, the label, the hint and the pause button.
- **Rationale**: 12 rows at a 20 px pitch need 240 px, and only about 150 px are free under the buttons at 844×390 and 40 px at 640×280 (review, finding 7).

## R13. Snapshot naming (reviewer note 8)

- **Decision**: keep the names FR-007 fixes (`build.weapons` for items and levels, `weapons` for spec 008's summaries); [contracts/debug-api.md](./contracts/debug-api.md) documents both side by side with an example so the two paths cannot be confused, and the polish phase updates CLAUDE.md's debug section (`build`, `offer` cards and `weapons` replace `upgrades` and `weapon`).
- **Rationale**: renaming to `weaponSummaries` would change a contract the spec states; the paths differ in depth and the contract shows both.

## R14. Card text and icons

- **Decision**: `src/ui/text.ts` gains `ITEM_TEXT` (name and one-line description per passive; a NEW weapon card uses `HERO_TEXT[hero].weapon` of the hero that owns it), `STAT_TEXT` formatters for `levelAdditions` (numbers for damage, count and area, for example "+1 damage, +1 Bolt per shot", "+10% area"; words for timers and speed, "fires more often", "pulses more often", "hits again sooner", "circles faster"), `TEXT.new`, `TEXT.max`, Breather's name and "Heal 5% of your health" (built from `BREATHER_HEAL`). The asset manifest gains one flat icon key per item (`icon.bolt`, `icon.pulse`, `icon.satellites`, `icon.<passive>` × 10), `icon.breather` and `slot.empty`, all original shapes and colours. The old `UPGRADE_TEXT` goes.
- **Rationale**: FR-002 and the clarifications; ticks mean nothing to a player, while "+1 damage" does.
