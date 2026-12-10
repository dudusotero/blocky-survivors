# Data Model: Auto-pick Breather

Changes to the run state and input command of `src/core/types.ts` (specs 002, 009 and 010 data models), plus the view state and layout of the offer screen. Everything else stays as it is.

## Player (run state, `src/core/types.ts`)

| Field | Type | Change | Rule |
|---|---|---|---|
| `autoBreather` | `boolean` | new, after `offer` | `false` in every new run (`createRun`); becomes `true` only in a decision step whose command takes Breather from a Breather-alone offer with `autoBreather: true` (FR-002); never turns off during the run. Plain data, so it is part of `JSON.stringify(state)` and the state hash (FR-007). |

Invariant while `autoBreather` is true: after any `stepRun` call the player's `offer` is never Breather alone (FR-003).

## InputCommand (`src/core/types.ts`)

| Field | Type | Change | Rule |
|---|---|---|---|
| `autoBreather` | `true` (optional) | new | Sent only with the `choice` that takes Breather from a Breather-alone offer while the checkbox is ticked; absent otherwise, never `false`. Ignored by the core with any other choice or offer, and outside a decision step. |

## Offers (`src/core/offers.ts`)

- `isBreatherAlone(offer)`: the offer holds one card and it is Breather.
- `autoPick(state, player)`: records `upgrade` for the player (the one place that adds the auto-pick's sound, research R2), applies Breather with `applyCard` and clears the offer.
- `settleOffers(state, player)`: while the player has no offer and owes one, draws it; while `autoBreather` is on and the drawn offer is Breather alone, auto-picks it. Called by `drawOffers` (end of tick, players in id order) and by `applyChoices` (after each choice).

### Step order (changes to specs/010-give-up/data-model.md, step order)

3. Decision step: for each player (id order) with a pending offer and a valid `choice`: record `upgrade`; if the command has `autoBreather: true` and the offer is Breather alone, set `autoBreather = true`; apply the card; clear the offer; `settleOffers`. The tick does not advance.
4. Ordinary tick: unchanged up to its end, where `drawOffers` now settles each player's owed offers, so an auto player's Breather-alone offers are applied in the tick that gained the levels, with `levelUp` and `upgrade` in that tick's events.

## Offer screen view state (`src/scenes/GameScene.ts`, not in the run state)

| Field | Type | Rule |
|---|---|---|
| `autoTicked` | `boolean` | `false` whenever a new offer is shown; toggled by B or a press-and-lift on the checkbox once the offer is ready; read only by `choose()` (research R6). |
| `checkboxPress` | `{ pointerId } \| null` | A press that started on the checkbox of a ready Breather-alone offer; cleared on any pointer up of that pointer, on a choice and when a new offer is shown. |

## Breather screen layout (`src/ui/offerLayout.ts`)

`breatherScreen(width, height): BreatherScreen`, pure, CSS px, top-left origin (research R5):

| Field | Type | Meaning |
|---|---|---|
| `titleBottom` | `number` | y of the title's bottom edge (title origin 0.5, 1). |
| `card` | `CardRect` | The Breather card; `offerCardParts(card).description.height ≥ 18`. |
| `checkbox` | `CardRect` | Touch rectangle of the checkbox row: card's x and width, height 44. |
| `box` | `CardRect` | The drawn 24 px box, vertically centred at the row's left. |
| `label` | `CardRect` | Label and key text box right of the box, inside the row. |
| `hintTop` | `number` | y of the hint's top (origin 0.5, 0). |

Constants: `CHECKBOX_TARGET = 44`, `CHECKBOX_BOX = 24`, `BREATHER_CARD_MIN = 96`, `BREATHER_GAP = 8`, `LABEL_FONT = 16` (≥ 12).
