# Handover: slice 1 of #43 (not to be merged)

Branch `009-s1` (from `origin/009-plan` 72bf932, already on top of `origin/main` 5614fb6). The plan docs ship with this slice. Do not open the PR (T024); the Coordinator self-reviews first.

## Status

- `pnpm typecheck`: `src/` and `lab/` compile; only `tests/` fail (old upgrade API).
- `pnpm lint` (eslint on `src lab`): clean. Prettier check not run yet; run `pnpm format` before the final commit.
- `pnpm test`: not run since the change; many test files still use the removed API (see "Left").
- tasks.md checkboxes are NOT ticked yet.

## Done (code in the WIP commit)

- T001 `src/core/types.ts`: `WeaponKind`, `PassiveKind` (quickStep, sturdyFrame, gemPull), `ItemKind`, `WeaponSlot`, `PassiveSlot`, `Build`, `Card`, `StartItem`; `Player` loses `cooldown`/`orbitAngle`/`rehits`/`upgrades`, gains `build` (placed where `upgrades` was) and `offer: Card[] | null`; `RunConfig.startItems`.
- T002 `src/core/balance.ts`: added `WEAPON_SLOTS`, `PASSIVE_SLOTS`, `BREATHER_HEAL`, `PULSE_MIN_TICKS`, `SATELLITE_RING_PAST_BODY`, `MAX_SATELLITES`, `MAX_BOLTS_PER_SHOT`, two more `SPREAD_TURNS`; `ORBIT_COOLDOWN_FACTOR` became `ORBIT_TIMER_PERCENT = 75`; removed upgrade steps, `UPGRADE_MAX_LEVEL`, `BOLT_COOLDOWN`, `BOLT_DAMAGE`, `PULSE_INTERVAL/HALF/DAMAGE`, `SATELLITE_COUNT/RING/SPEED/DAMAGE/REHIT`.
- T003 `src/core/items.ts`: kinds, `WEAPON_LEVELS` (Bolt/Pulse from the spec, Satellites from research.md R6), `PASSIVE_STATS` (3 passives), `topLevel`, `isWeapon`, `levelAdditions` (+ `StatKey`).
- T004 `src/core/stats.ts`: all derived stats (`weaponTicks` integer maths, `xpToNext`, `heroHalf`, `itemLevel`, `weaponSlot`, `xpPerGem` moved here from gems.ts); `src/core/upgrades.ts` deleted; `weaponTicks` removed from heroes.ts. `boltHalf()` takes no argument for now (lint flags an unused param; slice 2 adds Wide Grid and the param).
- T005 `src/core/run.ts`: start build via `startBuild`, then `startItems` through `giveItem` (invalid levels skipped), health from `maxHealth` after the items.
- T006/T007 `combat.ts`, `weapons.ts`: `fireWeapons` per slot in slot order; `fireBolt/firePulse/fireSatellites(state, player, slot)`; Bolt damage read from the owner's Bolt slot at hit time; `applyRegeneration` uses `regenPerTick`; `satellitePositions(p, slot)`, `satelliteGap(p, slot)`, ring `45 + hero half`; `WeaponSummary` and `weaponSummary(p, slot)` now live in `weapons.ts`.
- T008 core/lab: `createBench({ hero, items, dummies })`; `lab/bench.ts` `benchDps(weapon, level, dummies)`, rows for levels 1 and 8; `BenchRow { weapon, level, passive, dummies, dps }`; report bench table per contracts/lab-cli.md (`| Weapon | Level | 1 dummy | 5 dummies | 30 dummies |`, own-hero rows only); `PickPolicy = 'random' | 'first' | ItemKind` and `--pick` accepts items.
- T012 `src/core/offers.ts` rewritten: `BREATHER`, `giveItem`, `startBuild`, `eligibleCards(build, limits)`, `drawCards(rng, eligible)` (exported so tests can drive it), `applyCard`, `applyChoices`. Level cards come first in canonical order, so the first card is `nextInt(rng, levelCount)`.
- T014 manifest icon keys (`icon.bolt|pulse|satellites|quickStep|sturdyFrame|gemPull|breather`, `slot.empty`, flat squares); `render/visuals.ts` gains `iconVisual`, `setVisual`; `drawPulse` finds the Pulse slot; `pulseFlashShown(timer, interval, tick)` (signature changed).
- T015 `src/ui/text.ts`: `TEXT.new`, `TEXT.max`, `levelLabel`, `WEAPON_TEXT`, `PASSIVE_TEXT`, `BREATHER_TEXT`, `itemName`, `levelLine`, `cardText(card)`; `UPGRADE_TEXT`/`upgradeLevel` removed. Bolt level 2 reads "+1 damage, +1 Bolt per shot".
- T016 `OfferPanel.show(cards: Card[])` with an icon left of the name (ICON_SPACE 32), label line, change line.
- T017 `src/debug/api.ts`: `build` (with `weaponSlots`/`passiveSlots`), `offer` as cards, `weapons` summaries; `upgrades`/`weapon` removed.
- T019 `GameScene.ts`: Bolt pool from `MAX_BOLTS_PER_SHOT` and the shortest Bolt timer (Orbit, Bolt 8, all passives top), satellites per Satellites slot (`MAX_SATELLITES` pool), Pulse drawn for any holder, offer passed as cards.

## Left

1. Update tests to the build API (T009–T011, T013, T018, T020, T021 and the files tsc lists): `tests/core/{bench,collision,combat,determinism,events,gems,heroes,offers,pulse,run,satellites}.test.ts`, delete `tests/core/upgrades.test.ts` (replace with `tests/core/stats.test.ts`, T009), `tests/debug/api.test.ts`, `tests/lab/{bench,play,report}.test.ts`, `tests/render/pulse.test.ts`, `tests/ui/text.test.ts`. Hashes in `determinism.test.ts` and `tests/core/bench.test.ts` must be re-pinned (state shape changed for every hero). `tests/lab/bench.test.ts` floors: Satellites level 1 is now weaker (R6: about 1.0 on one dummy vs floor 1.7); move the floors to the level 1 rows and re-derive the Satellites floor from the new value (T008 says "floors on the level 1 rows").
2. T022: run `pnpm balance` on the branch; check spec 008's kill band (`tests/lab/kills-*.test.ts`, Orbit is the risk because Satellites L1 is weaker) and retune within Phase 7's rules if it fails. The "before" report (main, identical code) is below.
3. Interim-state checks on `pnpm build` + `pnpm preview`: a run with 2-3 weapons at 1280×720 and 390×844; offer cards readable at 390×844, 844×390, 640×280 and ~375×548. Concern: at 640×280 cards are about 192×120, and a NEW weapon line ("Pulse: an area that hurts every enemy around you") wraps to three lines under the name and label; check that it stays inside the card, else shrink the description font for short cards.
4. T023: `pnpm lint` (incl. Prettier), `pnpm typecheck`, `pnpm test`, `pnpm build`; tick T001–T023 in tasks.md.

## Decisions and gotchas

- `RunConfig.startItems` is optional (not required as in data-model.md) to avoid touching every `createRun` call; absent means none.
- A Pulse taken mid-run shows its flash for 6 ticks right away (the flash rule cannot tell "just taken" from "just pulsed"); judged harmless.
- Satellites are still drawn for a fallen hero, as before.
- `levelAdditions` rounds amounts to 3 decimals; `text.ts` prints up to 2 decimals.
- Card text for passive levels: Quick Step "move faster", Sturdy Frame "+100 max health, heal 100 now", Gem Pull "+24 gem pull range". Pulse half side reads "+10 area size".
- The interim player-visible state: no HUD slots or pause list until slice 3, so the build is visible only on the offer cards.

## Balance "before" (main 5614fb6, seeds 1-20, cap 10, pick random)

| Hero | Capped | Cap share | Time median | Time min | Time max | Level median | Kills/min (5 min) median | Kills/min (5 min) mean | Damage/min (5 min) median |
|---|---|---|---|---|---|---|---|---|---|
| dash | 11/20 | 55% | 10.00 | 3.28 | 10.00 | 38 | 154.1 | 130.3 | 332.0 |
| brick | 12/20 | 60% | 10.00 | 4.68 | 10.00 | 36 | 158.7 | 154.6 | 341.8 |
| orbit | 14/20 | 70% | 10.00 | 9.29 | 10.00 | 46 | 160.2 | 160.6 | 347.2 |

Band: brick cap share +5 pp (inside ±20), kills 1.03 (inside 0.80-1.20); orbit cap share +15 pp (inside ±20), kills 1.04 (inside 0.80-1.20); dash cap share 55% (inside 25-65%). Result: PASS

| Weapon | Upgrades | 1 dummy | 5 dummies | 30 dummies |
|---|---|---|---|---|
| bolt | none | 1.33 | 1.33 | 1.33 |
| bolt | damage 5, cooldown 5, multishot 5 | 142.00 | 144.00 | 144.00 |
| pulse | none | 0.83 | 4.18 | 20.71 |
| pulse | pulseSize 5, pulseDamage 5 | 1.24 | 6.20 | 37.20 |
| satellites | none | 2.13 | 10.75 | 57.42 |
| satellites | satelliteCount 5, satelliteSpeed 5 | 3.25 | 16.29 | 86.79 |

`pnpm balance` takes about 45 s on this machine.
