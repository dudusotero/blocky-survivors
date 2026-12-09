# Research: Three new weapons for the build (part 1)

Decisions for [plan.md](./plan.md), read against `main` at a5932d4. Each entry gives the decision, the reason and the alternatives considered.

## R1. Where each new weapon keeps its state

**Decision**: `WeaponSlot` gains three plain fields used by one weapon each and empty for the others: `strike: HopwireStrike | null` (Hopwire's last strike), `blocks: FallingBlock[]` (Stamper's falling blocks) and `tiles: Tile[]` (Skimmer's tiles in flight). `startWeapon` (`src/core/offers.ts`) sets them to `null`, `[]`, `[]` for every weapon. All three fields land in slice 1, so later slices add no new state field and the hash pins change only in slices 1 and 3.

**Rationale**: the slot already owns per-weapon state (`timer`, `angle`, `rehits`); keeping strikes, blocks and tiles there makes "disappears when its holder falls" and the snapshot summary (`weaponSummary(p, slot)`) local to the slot, and serialisation stays plain JSON (no `undefined` keys).

**Alternatives**: run-level arrays `state.blocks` and `state.tiles` like `state.bolts` (needs owner and slot links and id counters for no gain); a discriminated union per weapon kind (cleaner types but every existing slot reader would need narrowing).

## R2. Dispatch by kind, no fall-through

**Decision**: `fireWeapons` (`src/core/combat.ts`) and `weaponSummary` (`src/core/weapons.ts`) switch on `slot.item` with an exhaustive `never` check. Today any slot that is neither Bolt nor Pulse runs as Satellites; a new kind must fail typecheck instead of silently acting as Satellites. Each new weapon lives in its own module (`src/core/hopwire.ts`, `stamper.ts`, `skimmer.ts`) exporting `fire<Weapon>(state, player, slot)` and its summary, so `weapons.ts` and `combat.ts` do not grow past their current size.

**Alternatives**: a table of handlers keyed by kind (same effect, less obvious to read for three more cases).

## R3. Timers and starting timer

**Decision**: Hopwire and Stamper count like Bolt: the timer counts down while above 0 and waits at 0 until an enemy's centre is inside the target square (`TARGET_HALF = 300`, the private `inTargetSquare` of `combat.ts`, exported for the new modules). Skimmer counts like Pulse: at 0 it throws whatever is around and resets. A new weapon given by `giveItem` (a NEW card or `?build=`) starts with its timer at its level's ticks (FR-001); the hero's own starting weapon keeps today's start. Ticks between actions are `weaponTicks(p, row.ticks)` (Tight Spring and Orbit's 75%, floored once). Stamper's fall of `STAMPER_FALL_TICKS = 24` is a constant, never shortened.

## R4. Hopwire chain

**Decision**: at 0 with a target: first hit = `findTargets(state, player, 1)[0]` (Bolt's nearest, ties to the lowest id). Then repeatedly the nearest enemy not yet hit by this strike whose squared distance from the last hit point is at most `jump²` (enemies are in id order, so a strict `<` on distance keeps ties at the lowest id), up to `hopwireHits` hits. Each hit subtracts the damage; a defeated enemy goes through `defeatEnemy` (gem, kill, `defeat` event), its centre is kept as the next jump origin, otherwise a `hit` event is recorded. One `fire` event per strike. `slot.strike = { tick, points }` where `points` is the hero's centre then each hit centre. Work per strike: at most 14 hits × 100 enemies.

## R5. Stamper draw and blocks

**Decision**: at 0 with a target: the candidates are the enemies whose centre is inside the target square, in id order; draw `k = min(stamperBlocks, candidates)` different ones by a partial Fisher–Yates on a copy of the list with `nextInt(state.rng, n − i)` (equal weight, `k` generator calls). Each chosen centre becomes `{ x, y, landsIn: 24 }` in `slot.blocks`; one `fire` event per drop. Every tick, before the timer step, each block's `landsIn` drops by 1; at 0 it hits once every enemy overlapping its impact square (`overlaps(x, y, stamperHalf, enemy.x, enemy.y, enemy half)`, in id order, defeats as for every weapon) and is removed. A block does not follow its enemy and still lands if the enemy was defeated meanwhile. Live blocks are bounded: at most 8 per drop, and the shortest drop interval (level 8's 45 ticks with Tight Spring and Orbit, floored to 23) leaves at most two drops falling at once, so at most 16 blocks per Stamper.

**Note**: the draw uses the run's generator, so taking Stamper changes later spawns of the same seed (spec Assumptions).

## R6. Skimmer, facing and tiles

**Decision**: `Player.facing = { x, y }`, the integer axes of the last command with a non-zero move, `{ x: 1, y: 0 }` at the start, set in `movePlayers` (`src/core/run.ts`). A throw computes the unit direction `(fx, fy) / Math.sqrt(fx² + fy²)` and, for tile `i` of `n`, rotates it by `turnCosSin(i × TURN / n)` (`TURN = 5040` divides evenly by 2 to 8). Each tile `{ x, y, dx, dy, travelled, back, age, hit }` starts at the hero's centre; every tick it moves `speed` along its direction; once `travelled ≥ SKIMMER_REACH (180)` it turns `back` and each tick moves `speed` toward its holder's current centre, disappearing when that distance is at most `speed`, when `age` reaches `SKIMMER_LIFE_TICKS (180)`, or when the holder falls. It hits every enemy overlapping its square (`SKIMMER_HALF = 10 × areaFactor`) whose id is not in `hit`; `hit` is cleared when the tile turns back. One `fire` event per throw. With speed ≤ 9 and enemy half sides of at least 10, the combined overlap span (≥ 20) is wider than a tick's move, so a tile cannot skip an enemy.

**Alternatives**: store facing as a turn angle (needs an atan2 helper; integer axes are exact and already in the command).

## R7. Fire sound gap

**Decision**: add `'sound.fire': 0.1` to `KEY_MIN_GAPS` in `src/audio/select.ts`; the selection rule is unchanged and already pure and unit-tested; `sound.minGap` in the snapshot lists it automatically.

## R8. Text and the NEW card description

**Decision**: `WEAPON_TEXT` (`src/ui/text.ts`) gains an optional `description`; `cardText` keeps the owning hero's weapon line for Bolt, Pulse and Satellites and uses `WEAPON_TEXT[item].description` for a weapon no hero starts with. New `STAT_TEXT` entries for the new stat keys (hits, jump range, blocks, impact half side, tiles, speed). Spare Parts' description ("One more Bolt and satellite.") grows with each weapon slice and ends as "One more Bolt, satellite, hop, block and tile." in slice 3; `tests/ui/offerLayout.test.ts` checks it fits a card at 390×844.

## R9. Bench holder and roles

**Decision**: `createBench({ hero, items, dummies, heroWeapon })` (`src/core/bench.ts`) gains `heroWeapon` (default `true`); with `false` the hero's own weapon is removed from the start build before `startItems`. `benchDps` (`lab/bench.ts`) holds a weapon by the hero that starts with it, else by Dash with `heroWeapon: false` (today `HERO_KINDS.find(...)!` is undefined for a weapon no hero owns). A `WEAPON_ROLE: Record<WeaponKind, 'single' | 'crowd'>` in `lab/report.ts` (Bolt single, every other weapon crowd) replaces the hard-coded `['pulse', 'satellites']` in `targetsLine` and `tests/lab/targets.test.ts`, so target (b) covers the new weapons as the spec says and (a) loops over `WEAPON_KINDS`.

## R10. State hash and pins (review note 4)

**Decision**: `hashState` is FNV-1a over `JSON.stringify(state)`, so every new field enters the hash with no list to update. The new slot fields (slice 1) and `facing` (slice 3) change every run's hash from tick 0, with no offer drawn; the `PINNED` values in `tests/core/bench.test.ts` are re-pinned in those two slices with a comment naming the field. Offers change only from the second card on (`drawCards` always draws three and the first card comes from the level cards), so idle tests taking card 0 keep their behaviour. The spec's "Changes to earlier specs" bullet on the hash is reworded in this branch to give this reason.

## R11. Level-8 tuning targets (review note 3)

**Decision**: tuning aims each new weapon's level 8 against 30 dummies at 130 to 155 damage per second and against 1 dummy at 4 to 12, so with Bolt 144.0, Pulse 118.8 and Satellites 157.2 unchanged the median of six stays near 144 and target (a) holds with room (the median must stay in [125.8, 158.4] for Pulse and Satellites to stay inside). The review's static estimate from the bench's packed dummies (1 / 5 / 30): Hopwire ≈ 12 / 60 / 144 (on target), Stamper ≈ 5.3 / 101 / 265, Skimmer ≈ 12 / 60 / 252. Levers:

- **Stamper**: its 30-to-1 ratio (≈ 50) is too high for both (a) and (b): 144 against 30 and at least 3 against 1 need a ratio of 48 or less. Tune through blocks per drop and impact half side first (level 8 toward 3 or 4 blocks and a half side near 30), then damage per block to reach the 1-dummy floor; scaling damage alone leaves ≈ 2.9 against 1 dummy, below (b).
- **Skimmer**: its 1-dummy value (12) has room; lower level 8 damage per hit (toward 3.5) or tiles per throw (toward 3) until 30 dummies read about 145.
- **All three**: keep each level a gain against every group (target c) and each level's stat kind (FR-001); levels 2 to 7 move only if (c) needs it.

The lab measures the real values; these are starting directions, not targets of their own.

**Stamper outcome (slice 2)**: the spec's table measured 5.20 / 98.27 / 260.80 at level 8 (1 / 5 / 30 dummies). Every level keeps the stat kinds it raised (FR-001), so the levers are the sizes of the steps: the impact half side starts at 26 and grows by 2 at levels 4 and 6 (to 30), and level 8's step is +1 block, +1 damage and −9 ticks (5 blocks, half side 30, damage 4, 54 ticks), measured at 4.27 / 80.53 / 146.53; every level still rises against every group.

**Skimmer outcome (slice 3)**: the spec's table measured 11.60 / 58.00 / 238.60 at level 8 and 6.67 / 46.67 / 112.67 at level 7 (1 / 5 / 30 dummies). Level 8's fourth tile turns the throw from three tiles 120° apart into a cross, which passes fewer of the 5 dummies the bench places 72° apart: per throw it hits about 9.7 of them against 13.6 for three tiles, while against 30 it hits more (about 40 against 33). So no level-8 step keeps 30 dummies near 145 and still rises against 5 dummies over the spec's level 7 (with 4 tiles, 5 dummies read about 37.5 when 30 read 154); target (c) needs levels 6 and 7 to stay below that. Every level keeps the stat kinds it raised (FR-001): level 6 adds +0.5 damage (not +1) with its +1 speed, level 7 takes −2 ticks (not −10), and level 8's step is +1 tile, +1 damage and −8 ticks (4 tiles, damage 4.5, 70 ticks). Measured: level 6 5.13 / 35.93 / 86.80, level 7 5.25 / 36.75 / 88.55, level 8 7.50 / 37.50 / 153.90; levels 1 to 5 are unchanged, and every level still rises against every group.

**Balance outcome (slice 4)**: the three tables already met (a), (b) and (c) after slices 2 and 3 and are unchanged. Spec 008's band was the open target (Dash 90% capped on seeds 1 to 20). The lab showed that every hero that survives minute 6 survives to the cap (the enemy cap of 100 is reached and full builds hold it), so late-wave counts change nothing, and that raising enemy health or Slab numbers hurts Dash (single-target Bolt) far more than Orbit, whose Satellites keep slow enemies off. Chips are the lever that reaches Orbit and Brick: at speed 3 they match Dash and outrun Orbit (2.5) and Brick (2). Changes (FR-006 owner decision): Chip speed 2.4 to 3, Chip contact damage 0.5 to 2, and every Chip weight of the wave schedule doubled (same minutes, kinds, intervals and groups). Cube speed was left at 1.2 because the bench's dummies are Cubes, so their speed moves the bench (a Cube speed of 1.3 or 1.4 broke target (c) for Pulse or Wide Grid). Measured on seeds 1 to 20: Dash 60%, Brick 70% (+10 pp), Orbit 80% (+20 pp), kills 1.00 and 1.00, spread 1.00: band and spread PASS; the bench is unchanged. The CI kill band seeds move to 2, 4, 10, 12, 13 and 14, the first six on which all three heroes reach minute 5 with these numbers. Single seeds flip between nearby configurations, so the band is read on the full 20 seeds, as spec 008 says.

## R12. SC-004 and SC-005 setups (review notes 1 and 2)

**SC-005**: the build adds `bolt:8` (`?build=` sets the level of an item already held), as spec 009 did, so all six weapons are at level 8: `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,spareParts:2` as Dash. Reaching 100 enemies takes about 29,000 to 33,000 ticks (≈ 55 calls of `step(600)`; Web QA may use `step(6000)` and finish with smaller steps). The spec's SC-005 URL is corrected in this branch.

**SC-004**: with three crowd weapons at level 8 no crowd surrounds the hero, and a 60-tick window can hold no target (Hopwire and Stamper wait at 0). Web QA steps to tick 7200, then in steps of 60 ticks, at most 600 more, taking screenshots until it has seen a `lastStrike` whose tick lies in the last 60 ticks, at least one `falling` block and at least one `active` tile (each in some step, not necessarily the same one). The spec's SC-004 wording is updated in this branch to match.

## R13. CI time

Bench rows go from 3 to 6 weapons (24 to 48 rows, 72 to 144 benches of 1800 ticks against at most 30 dummies). The new level pins live in their own files (`tests/lab/levels-<weapon>.test.ts`), which Vitest runs in parallel workers, as spec 009 does; no CI change.
