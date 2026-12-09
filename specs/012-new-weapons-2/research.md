# Research: Three more weapons for the build (part 2)

Decisions for [plan.md](./plan.md), read against `main` at dbb8879 (spec 011 built and balanced). Each entry gives the decision, the reason and the alternatives considered.

## R1. Where each new weapon keeps its state

**Decision**: `WeaponSlot` (`src/core/types.ts`) gains three plain fields used by one weapon each and empty for the others: `swipe: SwathSwipe | null` (Swath's last swipe), `embers: EmberTile[]` (Emberstep's live floor tiles) and `volley: TagalongVolley | null` (Tagalong's last volley). `startWeapon` and `giveItem` (`src/core/offers.ts`) set them to `null`, `[]`, `null` for every weapon. All three land in slice 1, so the state hash pins change once. Emberstep's floor tiles are named `EmberTile` because `Tile` is already Skimmer's tile in flight (`src/core/types.ts:97`). Tagalong's drone spots are not stored: they follow from the holder's centre (spec Key Entities).

**Rationale**: the same pattern as spec 011 R1 (`strike`, `blocks`, `tiles` on the slot): the snapshot summary stays local to the slot and serialisation stays plain JSON.

**Alternatives**: run-level arrays (need owner links for no gain); a union per kind (every slot reader would need narrowing).

## R2. Dispatch, timers and starting timer

**Decision**: one module per weapon (`src/core/swath.ts`, `emberstep.ts`, `tagalong.ts`) exporting `fire<Weapon>(state, player, slot)` and `<weapon>Summary(p, slot)`, added as cases to the exhaustive switches of `fireWeapons` (`src/core/combat.ts`), `weaponSummary` (`src/core/weapons.ts`) and `startTimer` (`src/core/offers.ts`). Swath counts like Pulse: at 0 it swipes whether or not an enemy is near, then resets. Emberstep's `timer` is its burn timer and counts like Pulse; tiles are laid every tick independently of it. Tagalong counts like Bolt: it waits at 0 until an enemy is in range of a drone. `startTimer` gives each new weapon its level's ticks (FR-001: first swipe, burn or volley one interval after it is taken), and Emberstep lays its first tile on its first tick in the build (the tick after the card is taken, which is "at once" in FR-001's sense). Ticks between actions are `weaponTicks(p, base)` (Tight Spring and Orbit, floored once, never below 1).

## R3. Swath geometry

**Decision**: the facing `(fx, fy)` (integer axes, never zero, spec 011) becomes a unit vector `u = (fx, fy) / Math.sqrt(fx² + fy²)`; swipe `i` of `n` turns it by `turnCosSin(i × TURN / n)` (`TURN = 5040` divides evenly by 1 to 3). For an enemy with centre offset `d = (ex − hx, ey − hy)` from the holder's centre and half size `h = ENEMY_STATS[kind].half`, `along = d · u` and `across = d × u`; the enemy is under the bar when `−h ≤ along ≤ reach + h` and `|across| ≤ width / 2 + h` (the rectangle grown by the enemy's half size along both of its own axes, as FR-003 says; no trigonometry). An enemy under any of the swipe's bars is hit once (FR-003: "once per swipe"); hits apply in enemy id order. `slot.swipe = { tick, directions, hits }` with `hits` the ids of the enemies hit (Code Reviewer note 7: ids, not a count). One `fire` event per swipe that hits at least one enemy, `hit` per enemy damaged without defeat, `defeat` via `defeatEnemy`.

**Note for tests (Code Reviewer note 6)**: Swath level 1 deals 2.0, a Cube's whole health, so the US2 test expects the Cube ahead to be defeated (one kill, one gem) and the other two untouched; the damage amount is checked on a Slab (health 6 → 4).

**Alternatives**: an angle in turn units for the facing (needs an atan2 helper); a circle sector (needs angles).

## R4. Emberstep laying, expiry and burns (Code Reviewer note 4, Emberstep point)

**Decision**: each tick, in this order: (1) **expire**: every tile's `left` drops by 1 and tiles at 0 are removed; (2) **lay**: if no live tile covers the holder's centre (`|hx − x| ≤ half` and `|hy − y| ≤ half` of that tile), push `{ x: hx, y: hy, half, left: life }` and, above `MAX_EMBER_TILES = 100`, remove the oldest (index 0); (3) **burn**: `timer` drops by 1; at 0 every enemy overlapping at least one live tile (`overlaps(x, y, half, ex, ey, h)`) takes the damage once, in id order, and the timer resets to `emberstepTicks`. Every lifetime (120 to 300, ×1.5 or ×2 with Spare Parts) is a multiple of the 20-tick burn interval, so a tile laid on a burn tick expires on a burn tick; with expire before lay, a standing hero always has a live tile at each burn and loses no burn per lifetime. A tile laid at tick `t` with `left = life` is removed at tick `t + life`, as US3 says. One `pulse` event per burn that reaches at least one enemy; no `hit` events (FR-007); defeats via `defeatEnemy`. Tiles are cleared when the holder falls, as Skimmer's are (`applyContactDamage`). Each tile stores its own half side, so a level-up or Wide Grid changes only new tiles.

**Alternatives**: lay before expire (a standing hero loses one burn per lifetime, review note 4); one burn per tile (FR-003 says once per enemy).

## R5. Tagalong drones and volley (Code Reviewer note 4)

**Decision**: drone `i` of `n` sits at the holder's centre plus `TAGALONG_DRONE_RADIUS = 40` times `turnCosSin(i × TURN / n)` applied to straight up `(0, −1)` (screen y grows downward). An enemy is a candidate for a drone when its centre is inside the holder's target square (`inTargetSquare`, half side 300) and its squared distance from the drone's centre is at most `range²`. At 0 the weapon fires only when at least one drone has a candidate; **a drone with no candidate does not shoot**, and without any candidate the timer waits at 0 (resolves note 4's Tagalong point; the spec's FR-003 wording is tightened in this branch). Drones shoot one after another in drone order: each takes, among its candidates not already chosen in this volley, the enemy with the most health left, ties to the smaller squared distance to that drone, then the lowest id; when all its candidates were chosen, it takes the toughest of its candidates again by the same order. The shot subtracts the damage at once; a defeated enemy is removed by `defeatEnemy` before the next drone chooses. Each shot is recorded as `{ drone, target: { id, kind, health, x, y } }` with the health and centre before the shot (R9). One `fire` event per volley, `hit` per enemy damaged without defeat. Work per volley: at most 4 drones × 100 enemies.

**Rationale**: drone order is fixed, every tie is total, and no draw from the run's generator is made (FR-005).

## R6. Derived stats and passives

**Decision** (`src/core/stats.ts`, data-model.md): damage × `damageFactor` (Hard Edge); ticks through `weaponTicks` (Tight Spring, Orbit); Swath's reach and width, Emberstep's half side and Tagalong's range × `areaFactor` (Wide Grid); Spare Parts adds one swipe (cap 3), one drone (cap 4) and `life × spareParts / 2` to Emberstep's lifetime, computed as `Math.floor(row.life × (2 + spareParts) / 2)` so lifetimes stay integers.

## R7. Pulse sound gap

**Decision**: add `'sound.pulse': 0.1` to `KEY_MIN_GAPS` in `src/audio/select.ts`; the selection rule is unchanged, pure and unit-tested, and `sound.minGap` lists it automatically. Pulse alone (fastest rhythm 7 ticks) never reaches the gap (spec Assumptions).

## R8. Text

**Decision**: names and descriptions in `WEAPON_TEXT` (`src/ui/text.ts`) as the spec gives; `STAT_TEXT` entries for the new stat keys (swipe width, tile size, tile life, drones, range, plus damage and ticks per weapon). The passive descriptions are already at the edge of a card at 390×844, so they become generic in the slices that add the weapons: Wide Grid "Bigger areas and ranges for every weapon." (slice 1) and Spare Parts "More bolts, satellites, hops, blocks, tiles, swipes and drones; longer embers." built up one weapon per slice (Swath slice: "… tiles and swipes."; Emberstep slice: "…; longer embers."; Tagalong slice: the full line). `tests/ui/offerLayout.test.ts` checks each fits a card at 390×844; if the full Spare Parts line does not fit, the Tagalong slice shortens it to "More of every weapon; longer embers." and records that in its PR.

## R9. Visuals and draw order

**Decision**: new visual keys in `src/assets/manifest.ts` (flat shapes, ≥ 3 px, colors distinct from heroes, enemies, gems and the six weapons): `icon.swath`, `icon.emberstep`, `icon.tagalong` (24 px), `weapon.swathBar`, `weapon.emberTile`, `weapon.tagalongDrone` (12 px), `weapon.tagalongTracer` (line). Draw order in `src/scenes/GameScene.ts` is creation order (no `setDepth`): ember tiles are created right after Pulse's rings so they lie under enemies (FR-002); Swath bars, tracers and drones are created after Skimmer's tiles, before heroes. The bar's rotation (`Math.atan2`) is computed in the render layer only, which may use trigonometry. Pure helpers in `src/render/visuals.ts`: `swathBars(summary, tick)` (bars shown for `SWATH_BAR_TICKS = 10` ticks after `lastSwipe.tick`, with centre, size and angle), `emberGlow(cooldown, ticks)` (a tile is brighter for 4 ticks after each burn: the burn happened when `cooldown` was reset to `ticks`), `tagalongTracers(summary, tick)` (lines from each drone to its target's recorded position for `TAGALONG_TRACER_TICKS = 8` ticks; the volley records drone indices, from the drone's current spot, which moves with the holder, to the target's centre at the shot, so the shot record also keeps the target's `x, y`). Pools per player: 3 bars, 100 tiles, 4 drones, 4 tracers.

**Note**: to draw tracers to a defeated target, each shot keeps the target's centre too (`target: { id, kind, health, x, y }`); the extra fields are allowed by FR-008 (it names the minimum fields) and are listed in the debug contract.

## R10. Bench, roles and targets

**Decision**: `benchDps` already holds a weapon no hero starts with by Dash with `heroWeapon: false` (spec 011 R9); dummy 0 sits straight to the hero's right and the hero starts facing right, so Swath's bench swipes toward the single dummy, whose Cube speed brings it into reach. `WEAPON_ROLE` (`lab/report.ts`) gives `tagalong: 'single'`, `swath` and `emberstep` `'crowd'`; target (b) for the single role in `targetsLine` and `tests/lab/targets.test.ts` checks every single-role weapon against `BOLT_REFERENCE_DPS` ±10% (today only Bolt); (a) already loops over `WEAPON_KINDS`. `--pick` accepts the new names through `WEAPON_KINDS` with no code change. The bench grows from 48 to 72 weapon rows; each new weapon gets its own `tests/lab/levels-<weapon>.test.ts` (target c), which Vitest runs in parallel, so CI time grows by about the same as spec 011 (review measured about 13 s for nine weapons).

## R11. Hash pins

**Decision**: `hashState` is FNV-1a over `JSON.stringify(state)`; the three new slot fields change every run's hash from tick 0, so `PINNED` in `tests/core/bench.test.ts` is re-pinned once in slice 1 with a comment naming `swipe`, `embers` and `volley`. Later slices change no state field.

## R12. Level-table tuning per weapon slice (Code Reviewer notes 1 to 3)

**Decision**: each weapon slice tunes its own table with the lab's bench until targets (a), (b) and (c) hold with nine weapons (the CI pins in `tests/lab/targets.test.ts` run in every slice, so a weapon cannot land untuned), keeping each level's stat kind (FR-001). Starting directions from the Code Reviewer's measures on `main`'s bench (1 / 5 / 30 dummies at level 8):

- **Swath** (14.0 / 42.0 / 236.6, above (a)'s 125% of a median near 144, about 180; level 3 equals level 2 because the packed dummies sit in rings about 24 units apart): width steps of about +40 at levels 3, 5 and 7 (90 → 130 → 170 → 210) so each width level crosses a ring, and level 8 damage near 5 (about 170 to 180 against 30, about 10 against 1).
- **Emberstep** (11.7 / 58.9 / 152.5, inside; level 4 → 5 rises by only 0.03): half-side steps of +8 at level 5 (28 → 36) or at every half-side level, re-checking (a) at level 8.
- **Tagalong** (144.0 against every group): table kept unless (a) or (c) moves.
- **Median**: Bolt and Tagalong anchor the median of nine near 144, which keeps Pulse (118.8) and Satellites (157.2) inside (a).

## R13. Full-lab band and CI band seeds (Code Reviewer note 5 on pins; Coordinator's balance instruction)

**Decision**: more weapon cards in the offer pool move spec 008's full-lab band whatever the weapon tables are (spec 011 FR-006 owner decision, PR #73), and slice 4 of spec 011 left thin margins (Orbit exactly +20 pp, Dash 60%). So:

- Slices 1 to 3 keep CI green, including spec 008's kill band (`tests/lab/kills-*.test.ts`, `BAND_SEEDS` in `tests/lab/kills.ts`) and spec 001 SC-003's idle test (`tests/core/balance.test.ts`, the idle hero taking card 0 dies before 3 minutes, Orbit 5); card 0 is a level card whenever one exists (`drawCards`, `src/core/offers.ts`), so it can be a NEW card of a new weapon only once every held item is at level 8; then, with nine weapons, card 0 can be a new weapon (Emberstep at level 1 burns a crowd pressed on a standing hero at 1.5 per second per enemy, against Pulse level 1's 0.81). If a slice's new card breaks the kill band, that slice re-picks the band seeds by spec 008 research R11's rule (the first six seeds on which all three heroes reach minute 5) and records the change in its PR. If it breaks the idle test (spec 001 SC-003 is an earlier criterion and its limits stay), the slice lowers the new weapon's level 1 to 3 numbers within (c) until the idle hero dies in time again, and escalates to the Coordinator only if that cannot work. Slices 1 to 3 paste the full-lab band but need not pass it.
- Slice 4 runs the full lab (`pnpm balance`, seeds 1 to 20) before and after and restores spec 008's band and spec 009's spread. Levers, in order: the three new tables within (a) to (c); then enemy and wave numbers (enemy health, speed, contact damage, wave weights), as spec 011 slice 4 did under the owner's decision. Never retuned: a rhythm or constant fixed by an earlier spec (for example Pulse's fire rhythm of spec 008, the wave minutes and intervals of spec 004, the earlier weapons' tables, the burn interval of 20 ticks); Cube speed stays (it moves the bench). Spec 012 FR-006 is amended in this branch to allow the enemy and wave lever, per the Coordinator's dispatch for #45. If the band still cannot be met, the implementer escalates to the Coordinator with the lab report.
- Slice 4 outcome: lowering Swath's and Emberstep's level 8 damage (to 75% to 90% of the median) left every full-lab run unchanged, since few runs reach level 8 of a new weapon before the cap, so the tables stay as slices 1 to 3 tuned them. Contact damage and health of Cubes, Chips and Slabs and later Chip weights each moved Dash's cap share by 10 points at most; Chip speed 3 → 3.3 (a little faster than Dash, so the bot's Dash can no longer outrun every Chip) brings the band inside: Dash 55%, Brick +10 pp, Orbit +5 pp, kills 1.00 and 1.00, spread 1.00. `BAND_SEEDS` re-picked by spec 008 R11 to 12, 16, 20, 22, 25, 28; the idle test passes unchanged.

## R14. SC-004 and SC-005 setups

**SC-004**: after `step(7200)` and 2 seconds of walking, Swath's bar shows only 10 ticks after each 30-tick swipe at level 8 (Code Reviewer note 7), so Web QA steps one tick at a time (at most 30) until `lastSwipe.tick` is within the last 10 ticks before the screenshot; Tagalong waits at 0 without a target, so a `lastVolley` may need the 60-tick window the spec allows.

**SC-005**: the spec's URL holds Dash's Bolt at level 1 (six weapons with the five new and recent ones at level 8), which is what the spec measures; reaching 100 enemies takes about 29,000 to 33,000 ticks (spec 011 R12), so Web QA uses `step(6000)` and then `step(600)` until `run.enemies === 100`.
