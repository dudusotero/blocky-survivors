# Research: Weapon fusions

All decisions were taken by the planning agent in autonomous mode (CLAUDE.md "Autonomous mode"): each takes the option that best fits the spec and the constitution (simplicity first, deterministic core) and is recorded here. No question went to a human.

## R1. How a fused form lives in the build

- **Decision**: fused forms are item kinds. `FusedKind = 'rivetstorm' | 'plateshock' | 'lodestar' | 'forkwire' | 'quakeblock' | 'scatterskim' | 'crosscut' | 'cinderpath' | 'entourage'` joins `ItemKind`; `WeaponSlot.item` becomes `WeaponKind | FusedKind` (`SlotWeapon`). `items.ts` adds `FUSED_KINDS` (in the base weapons' order), `isFused(item)`, `baseWeapon(item)` (identity for a base weapon) and `fusedForm(weapon)`. `isWeapon(item)` stays true for base weapons only; `isSlotWeapon(item)` is true for both and replaces `isWeapon` where an item goes into a weapon slot (`giveItem`, `?build=`). Every exhaustive switch over weapons (`fireWeapons`, `weaponSummary`, `startTimer`) switches on `baseWeapon(slot.item)`, so it keeps its 9 cases and the base module steps the fused form. `weaponSlot(p, weapon)` returns the slot whose `baseWeapon(item)` is `weapon`, so stats, rendering, the effects of spec 017 and sounds find a fused form where they found its base weapon.
- **Rationale**: the snapshot (FR-008) lists `{ item: 'rivetstorm', level: 1 }`, cards name the fused form, and the state hash must hold it; an item kind matches all three with no translation layer. Dispatch by base keeps one module per behaviour family and gives the fused form its base weapon's role, passives and light and glow for free (FR-001, FR-005).
- **Alternatives**: a `fused: boolean` flag on a slot that keeps `item: 'bolt'` and level 8 (the snapshot would need to translate kind and level, and the state would disagree with what the player sees); 9 new modules with 18-case switches (duplicates every base behaviour).

## R2. Fused stats

- **Decision**: `FUSED_STATS` in `items.ts` holds one row per fused form, typed as its base weapon's row plus its behaviour's fields (data-model.md). Starting values: the base weapon's level 8 row plus the spec's "Fusion table" numbers (R6 to R11). Each row accessor in `stats.ts` (`boltRow`, `pulseRow`, …) takes `Pick<WeaponSlot, 'item' | 'level'>` and returns `FUSED_STATS[item]` for a fused slot, else `WEAPON_LEVELS[base][level − 1]`, so every derived stat (Hard Edge, Tight Spring, Wide Grid, Spare Parts, hero passives) applies unchanged (FR-001). `topLevel(fused) = 1`; `levelAdditions` is never called for a fused form. `boltDamage(p)` keeps reading the Bolt-family slot, so in-flight rivets use Rivetstorm's damage.
- **Rationale**: tuning edits rows, never rules (spec 009 research R2), and FR-007 allows changing only the fused forms' own numbers; one row per fused form is the smallest table that allows it.
- **Alternatives**: multipliers on level 8 (hides the absolute numbers the bench reports); per-fused stats functions (duplicates every passive rule).

## R3. The fusion table and the ready rule

- **Decision**: new `src/core/fusions.ts` with `PARTNERS: Record<WeaponKind, PassiveKind>` (all nine pairs from slice 1, for the pause rows) and `FUSIONS: readonly Fusion[]` (`{ weapon, partner, fused }`, `WEAPON_KINDS` order, partners per the spec's table) and `readyFusions(build): Fusion[]`, pure: for each weapon slot in slot order whose `item` is a base weapon at `WEAPON_TOP_LEVEL` and has a row in `FUSIONS` whose `partner` is in `build.passives` at any level. It reads only the build, so #82's chest calls it per hero. Slices add rows to `FUSIONS` as they build each behaviour (slice 1 Bolt, Pulse, Satellites; slice 2 Hopwire, Stamper, Skimmer; slice 3 Swath, Emberstep, Tagalong). `FusedKind`, `FUSED_STATS`, names, descriptions and icon keys of all nine come in slice 1 (a fused form outside `FUSIONS` is only reachable through `?build=` and the bench); each fused form's field looks come with its behaviour.
- **Rationale**: the factory asks for a pure, per-hero "fusion ready" function for #82; growing the table per slice means no card ever offers a fused form whose behaviour is not built (as specs 011 and 012 grew `WEAPON_KINDS` per weapon slice).
- **Alternatives**: computing readiness inside `eligibleCards` only (not reusable by the chest); all nine rows in slice 1 with placeholder behaviours (a player could take a fusion that only renames the weapon).

## R4. The offer rule

- **Decision**: `eligibleCards(build)` canonical order becomes: level cards (weapons then passives, slot order), then one fusion card `{ item: fused, card: 'fusion', level: 1 }` per `readyFusions(build)` entry (slot order), then NEW weapons, then NEW passives. A NEW weapon card is skipped for a weapon whose fused form is held (`held` compares `baseWeapon`). `drawCards(rng, eligible, options?: { fusionFirst?: boolean })`: with fewer than `OFFER_SIZE` cards, all of them plus Breather and no draw, with the fusion cards moved first when `fusionFirst` is set; otherwise the first card is drawn among the fusion cards when `fusionFirst` is set and one is eligible, else among the level and fusion cards together when any is eligible, else among all; the other cards from all remaining cards, equal weight. Level-ups call it without options.
- **Rationale**: level and fusion cards are contiguous at the front, so the first-card range is one `nextInt(levelCards + fusionCards)`; with no fusion card the range, the pool and every draw are exactly today's (spec "Changes to earlier specs"). The request is one optional argument, so #82's chest only passes `{ fusionFirst: true }`.
- **Alternatives**: a weighted draw (changes every existing draw); a separate fusion slot in the offer (a fourth card, against spec 009's three).

## R5. Taking a fusion card

- **Decision**: `applyCard(player, card)` with `card.card === 'fusion'` calls `fuse(player, card.item)` from `fusions.ts`: it finds the slot whose item is the fused form's base, replaces it at the same index with a fresh slot `{ item: fused, level: 1, … }` and starts it with `startWeapon` (timer from the base weapon's start rule, satellites from angle 0, no strike, blocks, tiles, swipe, embers or volley); the partner and all other slots are untouched. `applyChoices` already records `upgrade` for every choice, and an offer with a fusion card is not Breather-alone, so it holds the run like any item card (spec 014). `giveItem(p, fused, 1)` does the same when the base is held and otherwise fills the first free weapon slot, for `?build=` and the bench. The fused form acts from the tick after the decision step, as a NEW weapon does (FR-004).
- **Rationale**: same slot index keeps HUD and pause order; `startWeapon` is the spec 009 rule the spec names.
- **Alternatives**: keeping the base's timer and state (needs per-weapon carry-over rules; the spec chose the reset).

## R6. Rivetstorm (Bolt + Tight Spring)

- **Decision**: row `{ damage: 6, ticks: 15, count: 9, pierce: 3 }`. Rivets are Bolt entities: `Bolt` gains `pierce` (enemies it may still hit; 1 for a Bolt) and `hit` (ids it already hit) and `rivet` (readonly, for the look). In `updateBolts`, a bolt hits the first enemy by id that overlaps it and is not in `hit`, pushes the id, takes 1 off `pierce` and is removed at 0; at most one hit per bolt per tick, so a plain Bolt behaves exactly as today. **Amended in slice 4**: a rivet's first hit deals the full damage and each later hit (the pierced enemies) deals the row's `pierceShare` of it (tuned to 0.2). Without it no Rivetstorm row met FR-007 (a) and (b) together: on the bench's packed ring every rivet also passes its target's neighbours, so full-damage piercing put Rivetstorm at about 2.9 times its single-target damage against 30 dummies (236% of the fused median), while (a) holds its single-target damage at 1.4 to 1.8 times Bolt's; the share is one of the new behaviour's own numbers (FR-001, FR-007), and every rivet still pierces 3 enemies (coordinator decision on the slice 4 escalation). Rivets per shot = `min(MAX_RIVETS_PER_SHOT = 11, count + Spare Parts)`; `SPREAD_TURNS` gets 3 more entries appended (Bolt's first 7 unchanged).
- **Rationale**: Bolt entities already fly, are owned and are bounded by the target square; piercing is a counter and a short id list.
- **Note**: against 1 dummy, extra rivets spread and mostly miss, so FR-007 (a)'s single margin will come from `damage` and `ticks` in slice 4's tuning.

## R7. Plateshock (Pulse + Thick Plating)

- **Decision**: row = Pulse level 8 plus `{ heavyEvery: 3, heavyFactor: 3 }`. `WeaponSlot.beats` counts pulses (0 at start): each pulse sets `beats = (beats + 1) % heavyEvery`, and the pulse with `beats === 0` after the update deals `heavyFactor ×` damage (the 3rd, 6th, … pulse), hit or not. The summary adds `nextHeavy` (pulses to the next heavy pulse).
- **Alternatives**: deriving the count from the run tick (breaks when Tight Spring changes the interval mid-run).

## R8. Lodestar (Satellites + Gem Pull)

- **Decision**: row = Satellites level 8 plus `{ outerGap: 48 }`. A second ring of the same count (Spare Parts included, capped by `MAX_SATELLITES` per ring) at radius `satelliteRing(p) + outerGap × areaFactor(p)`, satellite `i` at angle `(TURN − angle) + i × TURN / count` (mod `TURN`), so it turns the other way with no new state. Both rings and their tethers share the one re-hit memory. The summary adds `outer` (positions) and `outerRing`.

## R9. Forkwire (Hopwire + Self Repair)

- **Decision**: row = Hopwire level 8 plus `{ forks: 2 }`; its `hits` field is the per-strike hit limit (start 16, plus Spare Parts, capped by `MAX_FORKWIRE_HITS = 20`). The strike is breadth-first: the first hit is Hopwire's first; each hit enemy, in hit order, passes the spark to up to `forks` nearest enemies not yet hit within `jump` of its centre (squared distance, ties to the lowest id), until the limit. `HopwireStrike.from` gives, for each hit point after the holder, the index of the point it came from (Hopwire: `i − 1`), so the view draws forks.

## R10. Quakeblock (Stamper + Sturdy Frame), Scatterskim (Skimmer + Wide Grid)

- **Quakeblock**: row = Stamper level 8 plus `{ wideHalf: 60, shock: 0.5 }`. A landing hits every enemy overlapping the impact square for full damage and every other enemy overlapping the wide square (`wideHalf × areaFactor`) for `shock ×` damage, each enemy once, in id order. The summary adds `wideHalf`.
- **Scatterskim**: row = Skimmer level 8 plus `{ shards: 3, spread: 315 }` (turn units, 1/16 turn). When a tile reaches `SKIMMER_REACH` it is replaced by `shards` shards at its position flying back along its reversed direction turned by `−spread, 0, +spread`: `Tile` with `shard: true`, flying straight (not homing), gone after `SKIMMER_REACH` or at `SKIMMER_LIFE_TICKS` of age; a shard hits each enemy once. At most 8 tiles × 3 = 24 shards. The summary's `active` entries gain `shard`.

## R11. Crosscut (Swath + Hard Edge), Cinderpath (Emberstep + Quick Step), Entourage (Tagalong + Spare Parts)

- **Crosscut**: row = Swath level 8 plus `{ bars: 4 }`. Bars = `min(MAX_CROSSCUT_BARS = 6, bars + Spare Parts)`, evenly spaced from the facing by `swathDirections`; each enemy once per swipe as today.
- **Cinderpath**: row = Emberstep level 8 plus `{ burnTicks: 13 }` with `life: 416` (32 × 13, so every lifetime stays a multiple of the burn interval and spec 012 R4's "standing hero never loses a burn" holds; with Spare Parts 624 and 832 also are). `emberstepTicks` reads the row's `burnTicks` (Emberstep: `EMBERSTEP_BURN_TICKS`). An enemy defeated by Cinderpath's burn leaves a new tile (the row's half and life) where it stood, laid after the burn in id order, under the shared `MAX_EMBER_TILES` cap (oldest removed). Only the burn's own defeats count: an enemy defeated by the burn is always on a burning tile, and other weapons need not know about tiles. In a dense crowd Cinderpath reaches the 100-tile `MAX_EMBER_TILES` cap (slice 2/3 review); that is the intended bound (R12): the oldest tiles go first, so work per burn stays at most 100 tiles × enemies.
- **Entourage**: row = Tagalong level 8 plus `{ drones: 3, splashHalf: 36, splash: 0.5 }`. Drones = `min(MAX_ENTOURAGE_DRONES = 5, drones + Spare Parts)`. After each shot, every other enemy overlapping the square of `splashHalf × areaFactor` around the target's centre at the shot takes `splash ×` damage, in id order (defeats removed before the next drone chooses); each shot keeps the ids in `splash`.

## R12. Caps (constitution VII)

New caps in `balance.ts`: `MAX_RIVETS_PER_SHOT = 11`, `MAX_FORKWIRE_HITS = 20`, `MAX_CROSSCUT_BARS = 6`, `MAX_ENTOURAGE_DRONES = 5`; Lodestar ≤ 2 × `MAX_SATELLITES`, Scatterskim ≤ 3 × `MAX_SKIMMER_TILES` shards, Cinderpath under `MAX_EMBER_TILES` (100, shared with Emberstep; reached in crowds, oldest dropped), Quakeblock one extra square test per enemy per landing, Rivetstorm 3 hits per rivet. Work per tick stays linear in enemies per entity, as today.

## R13. State hash

All new fields (`Bolt.pierce`, `Bolt.hit`, `Bolt.rivet`, `WeaponSlot.beats`, `HopwireStrike.from`, `Tile.shard`, volley shot `splash`) come in slice 1 with their default values, so `PINNED` in `tests/core/bench.test.ts` is re-pinned once with a comment naming them; later slices change no pins unless their behaviour changes a pinned run (they do not: pinned runs hold no fused form).

## R14. Look and icons

- **Decision**: each fused form gets flat-shape keys in a color different from its base (data-model.md "Visual keys"), drawn by the base weapon's drawing code with the key picked by `isFused(slot.item)` (rivets by `bolt.rivet`). Icon keys `icon.<fused>` map to `{ kind: 'icon', frame: <base frame>, fused: true }`; `addVisual` draws such an icon with a 2 px gold (`0xffc83d`) square frame inside its 32 px box, so card and HUD sizes stay. The fusion card's gold frame and "FUSION" label are drawn by `OfferPanel` from a manifest key `card.fusionFrame`. `drawn()` gains `weaponKeys` (`{ key, count }[]` of the weapon shapes visible this frame: `projectile.bolt`, `effect.pulse` and every `weapon.*` key, key order) and `icons` entries gain `fused`. Spec 017's effects start for the fused form as for its base (they find it through `weaponSlot`).
- **Alternatives**: new PixelLab icons (under Later); recoloring the base sprites (they are pixel art; a frame reads better at 32 px).

## R15. Text, card and pause layout

- **Decision**: `text.ts` gains the nine names and one-line descriptions, `TEXT.fusion = 'FUSION'`, `fusionPair(card)` ("Bolt + Tight Spring") and `cardText` returns a `pair` line for fusion cards (empty otherwise); `offerLayout` fits the extra line inside the card heights of spec 009 (the description wraps one line less if needed). `buildRow` becomes `buildRow(item, level, partner)` returning the item part and the partner part ("Bolt Lv 6", " · Tight Spring"); `PauseLayout.rows` adds `partner` and `partnerHeld`; `GameScene` draws the partner as a second text object in the highlight color when held. `pauseLayout`'s `LIST_SIZES` column widths are re-measured for the longest weapon row with its partner (every weapon at "Lv 7" with its partner, measured in the game's bold system font as the current widths were), and today's 12 px size stays the smallest; if the 640×280 frame still overflows, spec 009's "+n more" row takes the rest (FR-006).
- **Alternatives**: the partner on a second line (doubles row height and halves what fits at 640×280).

## R16. Lab

- **Decision**: `lab/bench.ts` gains `fusedRows()` and `benchDps` accepts a fused form: held by its base weapon's owner hero (its own weapon replaced) or by Dash without Bolt, no passive items, against 1, 5 and 30 dummies (FR-007). `lab/report.ts` prints a "Fused forms" bench section and a `Fusion targets` line (margin per fused form in its role, band against 30 dummies) with `Result: PASS|FAIL`. The bot's `PickPolicy` accepts fused names; `random` draws among all cards, fusion cards included. `tests/lab/fusions.test.ts` pins (a) and (b).

## R17. Balance order

- **Decision**: fusion slices 1 to 3 only keep the existing CI green (spec 009 FR-008 pins do not involve fused forms; spec 008's kill band stops at minute 5, before lab runs reach level 8 with a partner, and the idle test never reaches level 8). Every slice keeps CI green (constitution V): if a fusion slice still breaks a CI band test, that slice re-picks `BAND_SEEDS` in `tests/lab/kills.ts` by spec 008 research R11's rule (as spec 012's slices did) and, if that cannot work, escalates to the Coordinator; it never tunes numbers, which stays in slice 4. Slice 4 runs the full lab before and after, tunes only the fused rows to FR-007 (a) and (b), restores spec 008's full-lab band and spec 009 FR-008 (d)'s spread, and pins them. Every fused row keeps the same kind of stats as its base (spec 009 FR-003: there are no level steps, so only the fused row's numbers move); card text never hides a number.
- **Escalation**: if the targets cannot all be met by the fused rows, the implementer escalates to the Coordinator with the lab report (FR-007).
- **Slice 4 outcome**: the tuned rows are in data-model.md "Fused rows". Rivetstorm needed R6's pierce share (escalated and decided); Lodestar's shared re-hit memory across both rings (R8) kept it at 1.13, so its row re-hits sooner (rehit 10) with damage 1.1; Forkwire's damage, Plateshock's damage, Cinderpath's damage, Quakeblock's shock and Scatterskim's fan (spread 336, so its 4 to 6 hits per throw on a packed ring land inside the margin) moved inside (a); Entourage's splash keeps a square that reaches enemies touching a Slab (half 24) at a small share (0.08), since on the packed ring a full splash reached about 7 dummies per shot. The full lab's per-hero table, band and spread did not change, and `BAND_SEEDS` needed no re-pick.

## R18. Web QA hooks

`?build=` accepts the fused forms at level 1 (a fused form replaces its base wherever held; the weapon-slot limit counts the pair once). Fusion cards show up from `build=<weapon>:8,<partner>:n` once no level card is left (quickstart B1, B2).
