# Research: Auto-pick Breather

Decisions for `specs/014-auto-pick-breather/spec.md` (issue #72), verified against `main` at 338cfb4. Each entry: decision, rationale, alternatives considered.

## R1. Where the core applies an auto-pick

**Decision**: one function in `src/core/offers.ts`, `settleOffers(state, player)`, replaces the bodies of today's `drawOffer` callers. While the player has no pending offer and `offersOwed > 0` it draws the next offer (as today); if the player's `autoBreather` is on and the drawn offer is Breather alone (`isBreatherAlone(offer)`: one card, `item === 'breather'`), it calls `autoPick(state, player)`, which records `upgrade` for the player, applies Breather with the existing `applyCard` and clears the offer, then loops. `drawOffers` (end of tick) and `applyChoices` (after a choice) both call `settleOffers`, so every owed offer is handled the same way in both places (FR-003, edge cases "several levels in one tick" and "several owed when ticking").

**Rationale**: the by-hand path already is "draw, then a decision step applies the card and draws the next owed offer"; auto-pick is the same sequence without the stop in between. A Breather-alone offer draws nothing from the generator (`drawCards` returns early when fewer than `OFFER_SIZE` cards are eligible, `offers.ts:161-162`), and the by-hand decision step does not advance the tick (`run.ts:146-148`), so applying at the end of the level-up tick leaves the state from the next tick on exactly as by hand (FR-005; the spec review's probe found 0 differences over 14,400 ticks for all three heroes).

**Alternatives considered**: a separate pass at the end of `stepRun` that clears Breather-alone offers of auto players (two places that must agree on order, and `applyChoices` would still need it for owed offers after the enabling choice); applying in the scene (a game rule outside the core, breaks constitution III and co-op).

## R2. The `upgrade` event of an auto-pick (review note r4865826437)

**Decision**: kept as specified: `autoPick` records `upgrade` for the player, so the upgrade-chosen sound plays next to the level-up sound. It is the only line that does so, with a comment pointing here; dropping it later (if the owner finds two sounds per level too busy at device check) removes that one line and the one test assertion on it, nothing else.

**Rationale**: the spec (FR-003, clarification 3) asks for it; equivalence excludes events, so the choice is free either way. Spec 005's per-key voice limit (`src/audio/select.ts`) already caps several at once.

**Alternatives considered**: a new event or sound for auto-picks (under Later in the spec).

## R3. The auto-pick request in the input command

**Decision**: `InputCommand` gains `autoBreather?: true`, absent otherwise (never `false`), like `giveUp`. In `applyChoices`, when the player's valid choice is the Breather card of a Breather-alone offer and the command carries `autoBreather: true`, the player's `autoBreather` becomes true before Breather is applied and the next owed offers are settled. The request is ignored with any other card or offer (FR-002). The scene sends it only from `choose()` while the checkbox is ticked and the shown offer is Breather alone.

**Rationale**: a small plain value that travels unchanged over the network (repo guide, multiplayer-ready core); turning the setting on before settling makes the remaining owed Breathers of that decision step auto-picked (edge case 2).

**Alternatives considered**: a separate command to toggle the setting without a choice (the clarification chose "on when taken with the box ticked"; a toggle command would let the setting change without a decision step).

## R4. Unreachable cases (review note r4865826412)

**Decision**: one guard test only: with `autoBreather` already on and a build that still has an eligible item card, the offer is pending (not auto-picked), and a choice of an item card carrying `autoBreather: true` from a player whose setting is off leaves it off. Nothing else is tested for these cases.

**Rationale**: in normal play the setting turns on only from a Breather-alone offer and items never leave a build, so neither case happens (constitution VI); the rule costs nothing and matters if a later feature (fusions) frees a slot. SC-004 names both clauses, so one combined test covers them.

**Alternatives considered**: two separate tests (more than the reviewer's "at most one"); none (SC-004 lists them).

## R5. Layout of the Breather-alone screen (review note r4865826419)

**Decision**: a new pure helper `breatherScreen(width, height)` in `src/ui/offerLayout.ts` returns the title's bottom y, the card rectangle, the checkbox row (touch rectangle, box rectangle, label box) and the hint's top y, stacked vertically and centred as one block: title, gap, card, gap, checkbox row, gap, hint. Numbers:

- margin `OFFER_MARGIN` (16) on every side; gaps 8 between parts (today's 16 between title, cards and hint stays for item offers);
- title reserved height 38 (32 px bold), hint reserved height 20 per line, word-wrapped to the screen width minus margins (one line at 640 wide, two at 390);
- card width `min(STACKED_MAX_WIDTH, width − 2 × margin)` (480 max), height `clamp(free, BREATHER_CARD_MIN, STACKED_MAX_HEIGHT)` with `BREATHER_CARD_MIN = 96`: padding 14 + description top 50 + one 15 px line (18) + padding 14, so `offerCardParts(card).description.height ≥ 18` and the name and the description stay inside the card;
- checkbox row: same x and width as the card, height 44 (`CHECKBOX_TARGET`), box 24 px at its left, label (16 px) and key to its right, word-wrapped in the rest of the row.

Budget at 640×280: 16 + 38 + 8 + 96 + 8 + 44 + 8 + 20 + 16 = 254 ≤ 280. The unit test checks at 1280×720, 390×844, 844×390 and 640×280: every part inside the screen, no overlap, the checkbox target at least 44×44, the description box at least one line tall, and the label and hint font sizes (constants) at least 12 (FR-008, SC-005). `OfferPanel` uses this helper for a Breather-alone offer and `offerCards` for every other offer, which keeps item offers unchanged.

**Rationale**: the card's own text needs about 80 px plus padding; `CARD_MIN_HEIGHT` (56) would meet "card inside the screen" while clipping its description, so the helper budgets the checkbox by smaller gaps instead of a smaller card. A row as wide as the card gives a large thumb target without measuring text in a pure module.

**Alternatives considered**: extending `offerCards` with a checkbox parameter (mixes two screens in one helper and changes item-offer tests); measuring the label in the scene (layout would no longer be pure and unit-tested).

## R6. Checkbox input (review note r4865826424)

**Decision**: the checkbox follows the cards' press-and-lift rule (`GameScene.ts:964-998`): a pointer press counts only if it starts inside the checkbox rectangle while the offer is ready (`offerReady()`, the 500 ms input delay); the scene keeps `checkboxPress = { pointerId }`; the same pointer lifted inside the rectangle, not cancelled (`pointer.wasCanceled`), with the offer still shown and ready, toggles it; anything else drops the press. B toggles it on key down through `onOfferKey` after the same delay, with the existing repeat and `handledKeys` filters. The ticked state is view state (`autoTicked`), reset to false whenever `syncOffer` shows a new offer, and sent only by `choose()`. A press on the checkbox never starts a card press and vice versa (their rectangles do not overlap, R5).

**Rationale**: the same rule as the cards means a thumb already down when the screen appears, a drag off the box or a cancelled touch never toggles it (spec 002 behaviour players already know).

**Alternatives considered**: toggling on press (inconsistent with the cards; a thumb lifted from the joystick could toggle it).

## R7. Test mode

**Decision**: `snapshot().run.players[i].autoBreather` (boolean, from the state); `snapshot().offerScreen` (top level, like `pause`) from a new `GameSession.offerScreen()` that returns null unless scene `game` is on top and the local offer is shown, else the screen size, each card rectangle and `checkbox` (`{ x, y, width, height, ticked }` touch rectangle, or null for an offer with an item card). `step(ticks)` needs no code change: it already stops only while the local offer is pending (`GameScene.ts:707`), and an auto-picked offer is never pending; only its documentation changes (contract, `api.ts` doc comment, CLAUDE.md, README).

**Rationale**: Web QA needs the checkbox rectangle to tap it and `ticked` to verify B; the rest is the existing snapshot pattern.

## R8. Acceptance runs walk in real time

**Decision**: quickstart scenarios reach every offer by `resume()` and holding arrow keys (desktop) or dragging the joystick (phone), changing direction about every 2 s, never with `step(ticks)`: `step` sends empty commands and a hero standing still with the SC-001 build collects no gem (spec review: 0 level-ups in 7,200 ticks on seed 1; walking, the first Breather-alone offer comes near tick 2289 for Dash). SC-002 polls `snapshot()` about every 100 ms while walking and checks `offer` and `offerScreen` stay null.

**Rationale**: matches the spec's fixed SC-001 to SC-003 (review summary of PR #95).

## R9. Nothing saved, reset per run

**Decision**: `createRun` sets `autoBreather: false` for every player; Restart and Change hero already call `createRun` (`startRun`), so FR-006 needs no scene change. No storage code changes.

## R10. Pinned hash values

**Decision**: `tests/core/bench.test.ts` pins the state hash of a fresh run and after 600 still ticks for every hero (`PINNED`). The new `Player.autoBreather` key changes `JSON.stringify(state)`, so the implementing task re-pins these values and adds the reason to the test's comment, as spec 011 did for `facing`. No balance number changes, so `pnpm balance` output and the lab's band seeds stay the same and the PR needs no balance table.

**Rationale**: the spec's "Changes to earlier specs" already says hash values of a given seed differ from before this feature; the pin guards against unintended simulation changes, and an ordinary run's ticks are otherwise unchanged.
