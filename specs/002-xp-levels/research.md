# Research: Experience gems, levels and a choice of three upgrades

Decisions for the open points of [spec.md](./spec.md) and the non-blocking notes of the spec review (PR #16). Every number is original to Blocky Survivors. Units: world units and ticks (60 ticks per second), as in `specs/001-core-loop/research.md`.

## R1. Gem rules (FR-001, FR-002, review note e)

- **Decision**: every Cube killed by a Bolt drops one gem at its position, worth `GEM_XP = 1`. Gems are kept in id order; at most `GEM_CAP = 200` exist; when a drop would exceed the cap, the first gem in the list (the oldest) is removed. A gem with no target looks for the nearest living player whose pickup radius contains it (squared distance, ties lowest id) and from then on flies to that player at `GEM_SPEED = 6` units per tick until collected, even if the player moves outside the radius; if that player dies, the gem stops and looks again. A gem is collected when its distance to its target is at most `GEM_SPEED + GEM_COLLECT` (`GEM_COLLECT = HERO_HALF + GEM_HALF = 17`), which also prevents overshooting. Base pickup radius `PICKUP_RADIUS = 64`, centre to centre.
- **Rationale**: a sticky target is the simplest rule that guarantees a gem, once pulled, reaches the hero. `GEM_SPEED` (6) is larger than Dash's top speed with every speed upgrade (`HERO_SPEED + 5 × 0.25 = 3.75`), so a gem always closes the gap (review note e); a unit test pins `GEM_SPEED > maxHeroSpeed`. Worst case (Dash running straight away at top speed from a gem at the edge of the largest radius 184): `184 / (6 − 3.75) ≈ 82` ticks, about 1.4 s; walking toward a gem, as in SC-001, it takes well under a second.
- **Cap value**: 200 gems is twice the Cube cap, so the field rarely drops a gem in normal play (Dash collects most of them), and it bounds the gem pool and the per-tick gem loop (`200 × players` distance checks) well within the frame budget.
- **Alternatives considered**: gems that expire (rejected in the spec's clarification); a non-sticky pull that stops when the hero leaves the radius (gems would hover and jitter at the radius edge); merging gems (spec "Later").

## R2. Experience curve (FR-003, SC-002)

- **Decision**: `xpToNext(level) = 5 + 4 × (level − 1)`: 5 experience from level 1 to 2, then 9, 13, 17, … Leftover experience carries over. One collection that crosses several requirements raises the level several times; each level gained owes one offer.
- **Rationale**: integer, strictly growing, trivial to explain. In the first minute Bolt kills Cubes about every 1.5 s once they are in range (spec 001 balance), so a player who walks to the gems reaches level 2 well within a minute; a unit test with a simple "walk to the nearest gem" input script checks it (SC-002).
- **Alternatives considered**: a multiplicative curve (needs `**` or `pow`, both banned in the core); a lookup table (more numbers to tune for no gain).

## R3. Upgrades (FR-006)

Six kinds, each with maximum level 5, in this fixed order (the order of the pool, of `Player.upgrades` and of the RNG draw):

| Kind | Name | Effect per level | At max level |
|---|---|---|---|
| `damage` | Heavy Bolt | Bolt damage +1 (base 1) | 6 |
| `cooldown` | Rapid Charge | Bolt cooldown −6 ticks (base 45) | 15 ticks |
| `multishot` | Split Bolt | +1 Bolt on each shot (base 1) | 6 Bolts |
| `speed` | Quick Step | hero speed +0.25 (base 2.5) | 3.75 |
| `vitality` | Sturdy Frame | max health +100 (base 600), heals 100 when taken | 1100 |
| `reach` | Gem Pull | pickup radius +24 (base 64) | 184 |

- **Decision**: stats are not stored; they are computed from the player's upgrade levels by small functions in `src/core/upgrades.ts` (`boltDamage`, `boltCooldown`, `boltsPerShot`, `heroSpeed`, `maxHealth`, `pickupRadius`). Only `health` is stored, as before. All steps are multiples of exact binary fractions (0.25) or integers, so the arithmetic is exact.
- **Rationale**: one source of truth per stat; the state stays small and hashable.
- **Alternatives considered**: storing derived stats on the player (two places to keep in sync).

## R4. Extra Bolts (multishot pattern)

- **Decision**: on each shot a player fires `boltsPerShot` Bolts. Bolt `i` (0-based) aims at the `i`-th nearest Cube inside the owner's target square (squared distance, ties lowest id). When there are fewer Cubes than Bolts, each remaining Bolt aims at the nearest Cube with its direction turned by a fixed angle from a constant table: +10°, −10°, +20°, −20°, +30° (the cosine and sine of 10°, 20° and 30° are written as numeric literals in `balance.ts`; the turn is `(dx·c − dy·s, dx·s + dy·c)`). Bolt ids follow the firing order.
- **Rationale**: spreads damage over the swarm when it exists and still looks like a spread shot against one Cube, with no trigonometry at run time (only `*` and `+` on literals), so it stays deterministic.
- **Alternatives considered**: all extra Bolts at the same target (wastes the upgrade); a ring around Dash (hits Cubes behind Dash outside the "nearest" rule and looks like a different weapon).

## R5. Offers and choices as input commands (FR-004, FR-005, FR-008)

- **Decision**: `Player.offersOwed` counts levels gained whose offer has not been shown yet; `Player.offer` is `null` or the list of 1–3 different upgrade kinds drawn for the current level. At the end of each tick, for each player in id order with no offer and `offersOwed > 0`: the available kinds are those below their max level (in kind order); if none, `offersOwed = 0` (the level still went up, no pause); otherwise draw `min(3, n)` kinds without replacement, each with `nextInt(rng, remaining)` from the run's RNG, in order, and decrement `offersOwed`.
- `InputCommand` gains an optional `choice` (an integer index into the pending offer). **Decision step**: when `stepRun` is called while any player has an offer, it only applies each such player's valid `choice` (index in range; anything else is ignored), clears that offer, immediately draws the player's next offer if more are owed, and returns without advancing anything: no previous-position copy, no movement, spawn, combat or gems, and the tick stays the same (FR-004, the clarification "time spent choosing does not count"). The next call with no offer pending is a normal tick.
- **Rationale**: the choice travels as a small plain value, exactly like movement; a decision step is itself one exchanged command set, so lockstep co-op later sends it unchanged. With several players the run stays paused while any offer is pending (spec assumption).
- **Alternatives considered**: applying the choice and advancing one tick in the same call (the scene would need to carry the choice until a frame has a whole tick, and `step(ticks)` semantics would blur); a new run phase `choosing` (rejected by the spec's clarification).

## R6. Offer screen input (FR-005, review notes a and b)

- **Input delay**: the offer accepts input `OFFER_INPUT_DELAY_MS = 500` ms (scene time) after it appears, like Restart. The delay re-arms each time a new offer appears (several levels gained at once) and when the page is shown again.
- **Keyboard**: 1, 2, 3 (top row and numpad) choose directly; the arrow keys move the highlight (up/left previous, down/right next, wrapping off); Enter chooses the highlighted card; the first card is highlighted when an offer appears. Auto-repeat events never act (as in spec 001), so a key held when the offer appears does nothing.
- **Tap or click (note a)**: a choice by pointer counts only when the same pointer goes down on a card after the input delay and goes up on the same card. A pointer that went down before the offer was ready, or outside the cards (for example the thumb still on the joystick, which is released when the offer appears), never chooses. Mouse clicks follow the same rule, so a click works on desktop. While an offer is shown the joystick ignores new touches and the touch pause button is hidden.
- **Hidden page (note b)**: while an offer is shown, hiding the page does not pause the scene (the offer already holds the run); on return the **offer screen** is shown as it was, with the same highlight, and accepts input again after the input delay. No paused screen appears over or instead of the offer. The pause key (P, Escape) does nothing while an offer is shown.
- **Test mode**: runs start paused (spec 001). If a `step()` call reaches a level-up, the run stops advancing at that tick with the offer pending (decision steps with no choice) and the offer screen is shown instead of the paused screen. While the scene is paused, the first key press or tap resumes (as in spec 001) and the offer then accepts input after its delay; Web QA calls `resume()` and then uses the keyboard or a tap.
- **Card layout**: three cards stacked vertically when the screen is taller than wide, side by side otherwise (spec clarification). Each card is at least 56 px tall and shows the name, "Level n" (the level it will reach) and the description. The layout is a pure function of screen size in `src/ui/offerLayout.ts`, so it is unit-tested without Phaser.

## R7. Test-mode visibility (FR-008, review note c)

- **Decision**: `snapshot().run` adds `gems` (gems on the field); each player adds `level`, `xp`, `xpToNext`, `upgrades` (level of each kind, in kind order) and `offer` (`null`, or the list of `{ kind, level }` with the level the upgrade would reach). Web QA confirms a choice by comparing `upgrades` before and after and by `offer` becoming `null`.
- **Rationale**: everything QA needs to check SC-001, SC-003, SC-004 and SC-005 without reading pixels.

## R8. Frame-time check (SC-006, review note d)

- **Decision**: measured like spec 001: one run in Chromium at 390×844 with touch and 4x CPU throttling, with 100 Cubes and 200 gems on the field. To fill both caps reproducibly, the existing test-mode flag `invulnerable=1` (only with `debug=1`, introduced for exactly this check) is extended: heroes take no contact damage **and do not collect gems**. With no pickups no offer ever appears, Bolt stays at its base strength so the Cubes reach their cap, and every kill leaves a gem: about 200 kills at the base rate of one kill per 90 ticks, so `step(600)` repeated about 35 times fills both caps.
- **Rationale**: a run where the player picks upgrades either kills Cubes too fast to keep 100 alive or collects the gems; scripting offers in the middle of the measurement is fragile. Reusing the stress flag adds one condition in the gem step and no new flag (the review note suggests the reuse).
- **Alternatives considered**: a new flag `nopickup=1` (one more flag for the same single check); placing gems from the scene (UI changing the state, against constitution III).

## R9. Rendering

- **Decision**: gems are drawn from a `VisualPool` of `GEM_CAP` rectangles with the visual key `pickup.xp` (green `0x8cf05a`, 10 px, distinct from Dash's cyan, the purple Cube and the dark background), interpolated like the other entities. The Bolt pool grows to the most Bolts one player can have alive: `ceil(BOLT_RANGE / BOLT_SPEED / minCooldown) + 1` shots × `maxBoltsPerShot` = 5 × 6 = 30 per player. The HUD adds an experience bar under the health bar and a "Lv n" label; the offer screen is a separate class (`src/scenes/OfferPanel.ts`) drawn on the UI camera so `GameScene` does not grow much.
- **Rationale**: bounded objects created once (constitution VII), visual keys only (constitution II).
