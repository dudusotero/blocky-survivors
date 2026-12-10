# Implementation Plan: Weapon fusions

**Branch**: `018-fusions-plan` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/018-fusions/spec.md` (GitHub issue #46), building on `specs/008-balance-lab/`, `specs/009-build-slots/`, `specs/011-new-weapons-1/`, `specs/012-new-weapons-2/`, `specs/013-pixel-art/`, `specs/014-auto-pick-breather/` and `specs/017-power-glow/`

## Summary

Each of the 9 weapons gets a partner passive and a fused form. A weapon at level 8 with its partner in the build makes a **fusion** card eligible in every offer; taking it (a choice in the player's input command, like every card) puts the fused form in the weapon's slot. A fused form is a slot whose `item` is the fused kind: it is stepped by its base weapon's module (dispatch by base weapon), reads its own single stats row (its base weapon's level 8 row plus its new behaviour's numbers) and adds its new behaviour inside that module, so passives, sounds, light and glow and every `weaponSlot(p, '<base>')` lookup keep working. A pure core function `readyFusions(build)` says which fusions a build can take, for the offer today and for #82's boss chest later; the offer rule gains the fusion place request of FR-003. Fused forms get their own flat-shape visual keys and an icon made of the base icon in a gold frame; the pause list names each weapon's partner. The lab benches the 9 fused forms; their tuning, the CI pins of FR-007 and spec 008's full-lab band come in the last slice with the README.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for `readyFusions`, the offer rule and the fusion place request, taking the card, each fused behaviour, the text, layouts, the snapshot and `?build=`; CI balance pins in `tests/lab/fusions.test.ts`; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab in Node only

**Project Type**: static single-page browser game plus the dev-only lab

**Performance Goals**: spec 012 SC-005's frame measure (median frame ≤ 18 ms, none > 50 ms at 4× CPU throttling) with six weapons, five fused; every new behaviour has a fixed cap (research.md R12): at most 11 rivets per shot hitting 3 enemies each, 2 rings of 8 satellites, 20 Forkwire hits per strike, one wide square per landing, 3 shards per tile (≤ 30 shards), 6 Crosscut bars, 100 Cinderpath tiles shared with the normal cap, 5 Entourage drones each with one splash square; CI bench grows by 27 rows (9 fused forms × 3 dummy groups)

**Constraints**: core rules only in `src/core/` with `+ − × /`, `Math.sqrt`, `Math.floor`, `turnCosSin` and no new generator draws (constitution III); strings in `src/ui/text.ts`; visual keys in `src/assets/manifest.ts`; tuning changes only the fused rows, never base weapon or passive numbers (FR-007); no rule depends on screen size; the lab stays out of the bundle

**Scale/Scope**: new `src/core/fusions.ts`; changes in `src/core/{types,items,stats,offers,combat,weapons,hopwire,stamper,skimmer,swath,emberstep,tagalong,balance}.ts`, `src/ui/{text,offerLayout,pauseLayout}.ts`, `src/assets/manifest.ts`, `src/render/visuals.ts`, `src/scenes/{GameScene,OfferPanel}.ts`, `src/debug/{api,flags}.ts`, `lab/{bench,report,bot}.ts`, tests, README.md, CLAUDE.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md), lab in [contracts/lab-cli.md](./contracts/lab-cli.md).

1. **Fused forms are item kinds** (R1): `FusedKind` joins `ItemKind`; a weapon slot's `item` is `WeaponKind | FusedKind`; `baseWeapon(item)` maps a fused form to its base. Dispatch switches (`fireWeapons`, `weaponSummary`, `startTimer`) switch on `baseWeapon(slot.item)`, so they keep 9 cases. `weaponSlot(p, base)` also finds the fused form, so every existing lookup (stats, render, effects, sound) keeps working for it.
2. **One stats row per fused form** (R2): `FUSED_STATS` in `src/core/items.ts` holds each fused form's row: its base weapon's row type (starting as level 8's numbers) plus its behaviour's own fields. Each stats helper's row accessor returns `FUSED_STATS[item]` for a fused slot, so passives and hero passives apply unchanged; `topLevel(fused) = 1`, so no level card is ever eligible.
3. **The fusion table and `readyFusions`** (R3): `src/core/fusions.ts` holds `FUSIONS` (weapon, partner, fused form, in `WEAPON_KINDS` order) and the pure `readyFusions(build)`: the fusions whose weapon is held at level 8 with its partner at any level, in weapon slot order. The offer uses it now and #82's chest will use it; slices add rows to `FUSIONS` as they build each fused behaviour, so a card never offers a fused form that does nothing new.
4. **Offer rule** (R4): canonical eligible order becomes level cards, fusion cards, NEW cards; the first-card range covers level and fusion cards, so with no fusion card the draws are exactly today's. `drawCards(rng, eligible, { fusionFirst })` draws the first card from the fusion cards only when the request is set and one is eligible; level-ups never set it. No NEW card for a weapon whose fused form is held.
5. **Taking the card** (R5): `applyCard` with `card: 'fusion'` calls `fuse(player, fused)`, which replaces the weapon's slot at the same index with a new slot of the fused form started by `startWeapon`; the decision step records `upgrade` as for any card. `giveItem` (for `?build=` and the bench) does the same for a fused form whose base is held, else fills the first free weapon slot.
6. **New behaviours** (R6–R11): each inside its base weapon's module behind `isFused(slot.item)`; new state is plain data on existing entities: Bolt `pierce` and `hit`, WeaponSlot `beats` (Plateshock's pulse count), HopwireStrike `from`, Tile `shard`, volley shot `splash`. All in slice 1, so `PINNED` is re-pinned once (R13).
7. **Look** (R14): own flat-shape keys per fused form (`weapon.rivet`, `weapon.plateshockArea`, …), drawn where the base weapon's shapes are drawn by picking the key from `isFused`; the icon key `icon.<fused>` maps to the base icon frame with `fused: true`, which `addVisual` draws inside a gold 2 px frame; `drawn().weaponKeys` counts the visible weapon shapes per key.
8. **Pause rows and text** (R15): `buildRow` gains the partner (`Bolt Lv 6 · Tight Spring`), drawn as two text runs so the partner can be highlighted; `pauseLayout`'s column widths are re-measured for the longest row and a 10 px size is added only if the 640×280 frame needs it; the fusion card adds a fourth text line ("Bolt + Tight Spring") within spec 009's card sizes.
9. **Lab and balance last** (R16, R17): the bench reports the 9 fused forms held as their base weapon is; `tests/lab/fusions.test.ts` pins FR-007 (a) and (b). Tuning of the fused rows, the pins, spec 008's full-lab band and spec 009 FR-008's targets come in the last slice; fusion slices only keep the existing CI green.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, option or dependency; fusions ride on the existing offer, card and slot; icons reuse existing art. |
| II. Original content | PASS | Names, behaviours, numbers, looks and text are original (spec "Fusion table"); genre convention only. |
| III. Deterministic core | PASS | Fusion conditions and choices go through the seeded offer rule and the input command's `choice`; `readyFusions` is pure; fused forms and their state are plain data in the slot, in the state hash; only `+ − × /`, `Math.sqrt`, `turnCosSin`; no new generator draws; total tie orders (R6–R11). |
| IV. Spec-driven factory | PASS | Issue #46, spec merged (#116); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests per rule and scenario; CI pins for FR-007; every visible slice carries Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | Core unit tests plus one test per acceptance scenario; QA once per scenario; nothing from "Later". |
| VII. Desktop and touch | PASS | Fusion card chosen by keys or tap like any card; layouts re-checked at the spec's sizes; caps keep work per frame bounded; frame measure at 390×844. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/018-fusions/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI, lab and Web QA guide)
├── contracts/
│   ├── debug-api.md     # fusion cards, fused build entries and summaries, pause rows, drawn() additions, ?build=
│   └── lab-cli.md       # fused bench rows, fusion targets line, --pick names
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── fusions.ts     # NEW: FUSIONS, readyFusions, fuse
├── types.ts       # FusedKind, ItemKind, WeaponSlot.item/beats, Bolt.pierce/hit, HopwireStrike.from, Tile.shard, volley splash, Card 'fusion'
├── items.ts       # FUSED_KINDS, FUSED_STATS, isFused, baseWeapon, topLevel
├── balance.ts     # caps of the new behaviours (R12)
├── stats.ts       # row accessors read FUSED_STATS; weaponSlot by base; fused-only helpers
├── offers.ts      # eligibleCards (fusion cards), drawCards (fusionFirst), applyCard, giveItem
├── combat.ts      # dispatch by base; Rivetstorm rivets (pierce)
├── weapons.ts     # Plateshock, Lodestar; summaries with item
├── hopwire.ts, stamper.ts, skimmer.ts, swath.ts, emberstep.ts, tagalong.ts   # Forkwire … Entourage
src/ui/text.ts, offerLayout.ts, pauseLayout.ts
src/assets/manifest.ts, src/render/visuals.ts, src/scenes/{GameScene,OfferPanel}.ts
src/debug/api.ts, flags.ts
lab/bench.ts, report.ts, bot.ts
tests/core, tests/ui, tests/render, tests/debug, tests/lab
README.md, CLAUDE.md       # last slice
```

**Structure Decision**: single project as in earlier features; one small new core module for the fusion table and rule; each behaviour stays in its base weapon's module.

## Slices

Suggested split; tasks.md gives the task IDs and dependencies. Slice 1 builds the whole fusion path with three fusions so it is playable end to end; slices 2 and 3 each add three fusions; slice 4 (pause rows) can run beside 2 and 3; slice 5 does the balance, frame-rate check and docs.

| Slice | Content | Visible to the player | Web QA |
|---|---|---|---|
| 1. Fusion path + Rivetstorm, Plateshock, Lodestar | Shared state, `readyFusions`, offer rule and request, card, taking it, icon frame, snapshot, `?build=`, three behaviours | Yes (`ui`) | B1, B2, B3 (first three) |
| 2. Forkwire, Quakeblock, Scatterskim | Three behaviours and looks | Yes (`ui`) | B3 |
| 3. Crosscut, Cinderpath, Entourage | Three behaviours and looks | Yes (`ui`) | B3 |
| 4. Pause partner rows | US2 | Yes (`ui`) | B4 |
| 5. Balance, frame rate and docs | US3 pins, tuning, spec 008 band, README, CLAUDE.md | Yes (`ui`): tuned numbers | B5, A4 |

## Verification

- Unit: `readyFusions` and the offer (SC-001), each fused behaviour and taking the card (SC-002), determinism (SC-001).
- CI balance: FR-007 (a) and (b) pins for the nine fused forms; spec 009 FR-008 pins and spec 008's kill band unchanged.
- Lab: before and after per-hero table and the fused bench rows in slice 5.
- Web QA: [quickstart.md](./quickstart.md) B1 to B5.

## Complexity Tracking

None.
