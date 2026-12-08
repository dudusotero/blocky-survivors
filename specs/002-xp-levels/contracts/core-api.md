# Contract: core API, input command, visual keys and strings (changes)

Extends `specs/001-core-loop/contracts/core-api.md`; everything there still holds.

## Core (`src/core/`)

Signatures are unchanged:

```ts
createRun(config: RunConfig): RunState
stepRun(state: RunState, commands: readonly InputCommand[]): void
hashState(state: RunState): number
```

New behaviour of `stepRun`: while any player has a pending offer, a call is a **decision step**: it applies valid `choice` values, may draw the next owed offer, and never advances the run (`tick`, positions and everything else unchanged). Tick order and offer drawing are in [data-model.md](../data-model.md).

New pure helpers exported for adapters and tests:

```ts
// src/core/upgrades.ts
UPGRADE_KINDS: readonly UpgradeKind[] // 'damage','cooldown','multishot','speed','vitality','reach'
UPGRADE_MAX_LEVEL: number // 5
xpToNext(level: number): number // 5 + 4 * (level - 1)
boltDamage(p: Player): number
boltCooldown(p: Player): number
boltsPerShot(p: Player): number
heroSpeed(p: Player): number
maxHealth(p: Player): number
pickupRadius(p: Player): number
```

Guarantee (unchanged, now including choices): for equal `config` and equal command sequences, choices included, every offer and `hashState` after every call are equal in every browser and in Node.

## Input command

`{ moveX, moveY, choice? }`. `choice` is an integer index into the player's pending offer (0, 1 or 2). The scene sends it once, in the decision step that follows the player's key press or tap; it is never set while no offer is pending.

## Pure UI helpers (`src/ui/offerLayout.ts`)

```ts
interface CardRect { x: number; y: number; width: number; height: number } // CSS px, top-left origin
offerCards(width: number, height: number, count: number): CardRect[]
// height > width: cards stacked vertically; otherwise side by side; each card at least 56 px tall
cardAt(cards: readonly CardRect[], x: number, y: number): number // index, or -1
```

A tap chooses card `i` only when the same pointer went down on card `i` (after the input delay) and comes up on card `i` (research.md R6).

## Visual keys (`src/assets/manifest.ts`)

| Key | Shape | Note |
|---|---|---|
| `pickup.xp` | new 10 px green square (`0x8cf05a`) | distinct from Dash's cyan, the Cube's purple and the background |

New `UI_COLORS` entries: `xpBarFill`, `xpBarBack`, `card`, `cardHighlight`.

## Player-facing strings (`src/ui/text.ts`)

`levelShort(n)` → `Lv n` (HUD), `levelUp` (offer title), `offerHint` (keys and tap), `upgradeLevel(n)` → `Level n` (card), `levelReached` (game-over label), and `UPGRADE_TEXT[kind] = { name, description }` for the six kinds (names in research.md R3).
