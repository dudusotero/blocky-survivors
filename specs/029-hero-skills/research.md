# Research: Hero skills

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-11

Every number marked "measured" comes from a throwaway copy of `src/`, `lab/` and `tests/` at da6a235 with the three skills, the bot's rules and the card line built in. The copy was never committed. With the bot's presses off it printed main's lab report byte for byte, and with FR-001's starting numbers it printed the numbers of the spec's Assumptions exactly. The whole `tests/core` and `tests/lab` suites (575 tests, the CI bands included) passed on it unchanged.

## R0. The spec against the current main

The spec's numbers were read at 2cb4ab9. Between 2cb4ab9 and da6a235 nothing under `src/core/`, `lab/`, `src/net/`, `src/input/` or `relay/` changed, nor did `GameScene.ts` or the HUD, chat, boss and select layouts; spec 028 changed only the opening, the title screen and the select's entry. `pnpm balance` on da6a235 prints the "before" numbers of the spec's Assumptions exactly.

| Spec statement | On main (da6a235) | What the plan does |
|---|---|---|
| "The press that starts a run never also uses the skill" (FR-003) | `GameScene.ignoreKeysBefore` starts at 0, while `TitleScene` and `RoomScene` set theirs to `performance.now()` when they open. A Space replayed into the new scene did nothing during play, so it did not matter. It matters now. | R7: the scene ignores keys from before its `create()`. |
| "Overclock adds no unbounded work … at most about twice today's number are alive at once" (Assumptions) | True for the core. The scene's pools of Bolts, rivets, Stamper blocks and Skimmer tiles are sized for today's shortest timers, and an object over the pool's size is simply not drawn. | R10: the pools are resized, so no projectile that hits is invisible. |
| "A longer recharge is the first lever" for Orbit's Anvil time (Assumptions) | Measured: it barely moves that time (34.6 to 36.4 s over the whole range). | R12 replaces the lever order. The spec's text stays; it is an assumption, not a requirement. |
| "Both hide whenever the chat button does …, in single-player too" (FR-004) | `GameScene.chatShown()` is false in single-player by its first condition (`chatInRun`). | R8: the shared conditions move to one method that both use. |
| "Feature Branch: `dudusotero/spec-issue-1-spec`" | The branch of the spec PR; the work happens on `feat/180-hero-skills-s<n>`. | Wording only, left as merged. |

Nothing else differs. Space on the title screen (spec 028) is covered by "Space keeps its role on every other screen".

## R1. Where the rules live

**Decision**: two new core modules. `src/core/skills.ts` is a leaf: the constant table `SKILL_STATS` by hero (name, effect ticks, recharge ticks) and the predicates `bulwarkOn(player)` and `overclockOn(holder)`. `src/core/skillStep.ts` holds what changes the state: `useSkill`, `pushFromBulwark`, `countSkills` and `endSkillEffect`. The numbers are constants in `src/core/balance.ts` with the rest.

**Rationale**: `stats.ts`, `combat.ts` and `bosses.ts` need only the predicates; a leaf module keeps them out of an import cycle with the collision code that the push needs.

**Alternatives**: a field in `HERO_STATS` (mixes a body's stats with a timed rule); one module for all (works, as the trial showed, but with an import cycle).

## R2. Order inside a tick

**Decision**, in the ordinary tick of `stepRun`, whose other steps keep their order:

1. In `movePlayers`, for each living player in id order, before its walk: a command with `skill: true` and no recharge left starts the skill (effect and recharge set in full, one event with the skill's name). Zip then moves the hero and that player's walk is skipped; its `facing` still takes a non-zero move, and `crowd` stays 1 as for a still hero.
2. Wherever a hero loses health (`stepBosses`, `stepBurns`, `applyContactDamage`), a hero under Bulwark is skipped: no health lost, no `hurt`, `attackHit` or `burnHit`.
3. Right after `resolveCollisions`: each Brick under Bulwark, in id order, pushes the regular enemies touching it.
4. After `updateReviving`: every player with a `skill` entry counts effect and recharge down by one, never under 0.

So the tick that uses the skill is the first of both countdowns: after it `recharge` reads one less than the full number, a skill is usable again exactly one recharge after its last use, and Bulwark covers exactly 180 ticks.

**Rationale**: the boss's land tick reads positions after the heroes moved, so a Zip in that tick leaves the area in time (FR-002). Measured: pushing after the weapons instead changes the report only in the third digit, so the order is chosen for clarity: weapons see the enemies where they end up.

**Early returns**: a decision step (any pending offer), a full give-up and a finished run return before the ordinary tick, so a press there does nothing and no countdown moves. A partial give-up brings the asker down through the same code as any fall (R5).

## R3. The run state

**Decision**: `Player` gains one optional field, `skill?: { effect: number; recharge: number }`, written at the player's first use as the last key of the player and kept from then on (both numbers stay at 0 when idle). Nothing is added to the state before a first use.

**Rationale**: the state hash is the JSON of the state, so an absent field leaves every existing hash as it is (FR-001), checked by the recorded hashes of task T001. `JSON.stringify` and `JSON.parse` keep key order, so a decoded copy hashes like the original.

**Alternatives**: a field that is always there (changes every hash, against FR-001); removing the entry once both numbers are 0 (more rules for no gain).

## R4. Zip

**Decision**: the direction is the tick's axes, or `player.facing` when both are 0 (it is (1, 0) at the start and never (0, 0)), divided by its length from `Math.sqrt`, times the jump. Measured: 120 units within 1e-13 in 8 directions, half-tilted and standing still. `px`, `py` keep the place it left, which is also where the streak starts (R10).

Enemies at the landing place are moved out by `resolveCollisions` as for any hero that moved; a boss too. The camera needs nothing.

## R5. Bulwark

**Decision**: "touching" is the existing `touches` (within `CONTACT_MARGIN`). The push shares Pulse's code: the part of `firePulse` that moves enemies becomes `pushAway(state, pushes, distance)` in `collision.ts`, which splits the distance in equal steps of at most 8 units (`PULSE_PUSH / PULSE_PUSH_STEPS`) with one collision pass after each. Pulse's own 8 units stay one step with the same arithmetic, so its hashes do not change. An enemy exactly on Brick's centre uses `PUSH_FALLBACK`, as with Pulse.

**Ending on a fall**: `endSkillEffect(player)` sets `effect` to 0 and is called where a hero falls today, next to `dropFallenTiles` (contact, boss attack, burn and partial give-up, four places), so no path is missed. The recharge goes on counting while the hero is down.

## R6. Overclock

**Decision**: the halving lives in two functions of `stats.ts`. `weaponTicks` halves its result, rounded down, while `overclockOn(p)`; `satelliteSpeed` doubles. Everything else follows: the nine weapons and nine fused forms take their interval from `weaponTicks`, Satellites and Lodestar their re-hit too, and Pulse and Plateshock keep their own `Math.max(PULSE_MIN_TICKS, …)` around it. `Holder` gains the optional `skill` the predicate reads, so callers that pass a hero and a build without it are unchanged.

At the use, each weapon's `timer` becomes `min(timer, its new interval)`; the interval by weapon comes from the switch that `startTimer` in `offers.ts` has today, moved to `stats.ts` as `slotInterval` (Bolt's included; Satellites have no timer). At the end timers are left alone.

Measured on the bench: Rivetstorm in Orbit's build fires every 11 ticks before, every 5 during and every 11 after.

**View side effect**: two detectors compare a timer with the interval of the state after the step (`pulseFired` and Emberstep's flare). In the last tick of the effect that interval is already the normal one, so at most one shockwave or flare per Overclock is not drawn. Accepted: no rule or sound depends on it.

## R7. A press: devices to command

**Decision**: one pure class, `SkillPress` in `src/input/skillPress.ts`: `press()`, `clear()`, `pending`. The scene calls `press()` from a Space key-down while the play controls are shown (`playControlsShown()`, R8), whether or not the chat list is open, or from a touch that starts on the button while the button itself is on screen (not while the chat list is open), and puts `skill: true` in exactly one command.

- **Alone**: in the first tick of the frame's loop, and the press is then cleared. A frame without a tick keeps it (a 120 Hz screen often has none).
- **In a room**: `produce` takes the flag with the move and puts it in the first command it makes; the press is cleared when `producedUpTo` grew. A stalled run makes no command and keeps it.
- **Clearing**: `clear()` whenever the play controls stop being shown (pause, offer, friend's pause, results) and at the start of a run, so nothing carries over.
- **No check of the recharge in the view**: the core alone decides, in the tick that consumes the command. In a room a press up to 0.25 s before the recharge ends is then used.
- **The press that started the run**: `create()` sets `ignoreKeysBefore` to `performance.now()`, as the other scenes do. `event.repeat` is already ignored, so holding Space uses the skill once.
- **The first touch of a page** is an ordinary touch: whether the button was shown is read before the touch is recorded.

**Accepted**: when a friend pauses, a press made in the moments before their message arrives can sit in a command after the pause and is used on resume, as a move made then is. Dropping it would need an edit of sent commands.

## R8. The HUD parts

**Decision**: a pure `src/ui/skillLayout.ts`: `skillButton(width, height)` (72 × 72 at `width - 96`, `height - 96`, hit as a circle), `skillIndicator()` (36 × 36 at 264, 20, with the hint's box under it), `skillFill(player)` (1 − recharge left / recharge). `src/scenes/SkillView.ts` draws both with one Graphics and one Text. The conditions of `chatShown` without the room part become `playControlsShown()`; chat, skill button and indicator use it, and the button also needs the chat list closed.

**The boss bar makes room**: `bossHudLayout` takes the skill part on screen. With the indicator, the bar is laid out as today and only when its rectangle, 16 px around it included, meets the indicator's does the free band start at x 316; under 200 px of band it goes under the slots, as narrow screens do today. At 640×280 the bar then is x 316 to 552; at 1280×720 and 844×390 it does not move. The layout depends on which part the page uses, not on whether it is hidden at that moment, so the bar does not jump on a pause. The part on screen joins the boss arrow's and chat bubbles' `avoid` lists.

## R9. The select card line (review note 1)

Note of the second review: at 1280×720 a wide device font wraps Orbit's line, its card overflows by a few pixels, and the whole select falls back to the compact layout, which the merged tests do not catch because they pin 1280×720 only with the calibrated font model.

**Verified, true**. Measured with the line added beside the hero, the wide model of `tests/ui/selectLayout.test.ts` and several spacings:

| Spacing inside the card | 1280×720, wide font | Merged layout tests |
|---|---|---|
| Name at the top padding, gaps as today | compact, cards at y 300, 156 px tall | fail (568 px wide, 250 to 258 tall) |
| Name 2 px from the card's top, passive gap 3 as today | compact, cards at y 302, 151 px tall | pass |
| Name 2 px from the card's top, passive gap 1 | regular, y 290, 140 px tall | pass |
| **Chosen**: name and skill line as one block centred on the hero's centre, its top at least 2 px from the card's top; weapon line right under the block or the hero's box, whichever is lower; passive gap 1 | regular, y 290, 140 px tall (1 px to spare in Orbit's card) | pass |

**Decision**: the chosen row. With a font like Web QA's the one-line cards look as today (the block is centred beside the hero) and only a wrapped line uses the room above it. 390×844 keeps its rectangles with both models (4.4 px to spare in Brick's card), and every height from 250 px at 568, 640, 667, 844 and 1280 px wide fits. The existing test "lays out 1280×720 as v0.6.0" gains the wide model for the card rectangles, so the case is pinned (T038).

**Found while building (T036)**: with Segoe UI, Orbit's line is 204 px wide and the room beside the hero at 1280×720 was 200 px, so its last "s" wrapped alone. The skill line therefore keeps only half the card's padding on its right (207 px of room); the card rectangles do not change with either font model.

## R10. Effects, sounds, icons

**Decision**:

- **Zip**: a detector in a new `src/render/effects/skills.ts` starts an effect of 24 ticks (0.4 s) for each `zip` event, from the hero's previous position to the new one, drawn as fading squares along the line plus a small burst.
- **Bulwark and Overclock**: the start of each is a short burst (12 ticks) that counts in `started`; the shell and the glow are drawn from the state each frame while `effect` is above 0, so they last exactly as long, also after a fall or a rejoin. The shell is square rings around Brick; the glow is a stronger light on Orbit's existing hero light and an extra halo on each weapon object drawn for that player.
- **Caps**: bursts go through the engine's `grant`; no new light or trail is taken. No `flash` or `shake` is asked for, and under Reduce effects the shell and glow keep a constant brightness.
- **Colours**: `LIGHTING.heroes` (cyan, orange, yellow), away from `DANGER_RED`.
- **Icons**: three new keys in the manifest, `skill.zip`, `skill.bulwark` and `skill.overclock`, each a few flat polygons in a unit box.
- **Sounds**: `sound.zip`, `sound.bulwark`, `sound.overclock`, synthesized, under 0.5 s, one per event through `EVENT_SOUNDS` with the default limit of 4 voices. There are then 21 keys.
- **Pools** (R0): Bolts and rivets take their size from `boltTicks` with Overclock on (3 ticks at the shortest, so 19 shots in the air instead of 9). Stamper blocks and Skimmer tiles go from 2 to 4 drops or throws per player. Measured on the bench: blocks alive double from 7 to 14 and tiles rise from 12 to 18, over the 16 a player has today.

## R11. Co-op

- **On the wire**: the command gains the optional field `s: 1` ([contracts/command.md](./contracts/command.md)); `parseCommand` accepts it and refuses any other value. The relay forwards `fwd` data without reading it, so nothing under `relay/` changes.
- **Version**: there is no separate protocol version. `create` and `join` carry the game's version and the relay pairs only equal ones, so pages from before and after the release that ships skills cannot share a room. No change is needed. As spec 027 (R13) recorded for chat, a PR preview has the version number of production until the release; a press from such a preview gives Connection lost on a production page in the same room. Outside normal play, recorded and not built.
- **Rejoin**: the run state carries every player's `skill` entry, so the returning page has all effects and recharges; its hash check covers them. The returning player's hero was down and away, so its effect ended; its recharge counted on for everyone alike. A press not yet sent is lost with the connection.
- **Runs without presses**: their commands, states and hashes are the same as before. A decoded state without `skill` entries is valid. No run is stored anywhere, so there is nothing to migrate.

## R12. The lab and its levers (review note 2)

Note of the second review: a longer Overclock recharge barely moves Orbit's Anvil time, so it is a weak first lever; the Spread line (0.82 against 0.80) is tighter; if the lab drifts, 1350 gives the most room there.

**Verified, true, with one addition**: the result does not change evenly with the recharge, so a value next to a good one can fail. Measured, full lab, FR-001's other numbers, crowded at 5:

| Overclock recharge | Orbit's cap share, median time | Spread (≥ 0.80) | Anvil (30-60 s) | Streak (12-60) / Glyph (20-60) | Result |
|---|---|---|---|---|---|
| 960 | 60%, 10.00 min | 1.00 | 34.6 | 21.3 / 26.4 | pass |
| 1080 | 55%, 10.00 | 1.00 | 34.6 | 18.1 / 23.2 | pass |
| **1200 (start)** | 50%, 8.25 | 0.82 | 35.7 | 15.2 / 23.4 | pass |
| 1260 | 45%, 7.90 | 0.79 | 34.7 | 15.6 / 30.9 | Spread fails |
| 1290 | 40%, 9.39 | 0.94 | 35.2 | 16.5 / 22.4 | pass |
| 1320 | 55%, 10.00 | 1.00 | 34.8 | 13.5 / 19.3 | Glyph fails |
| **1350** | 60%, 10.00 | 1.00 | 35.5 | 14.6 / 26.2 | pass |
| 1380 | 50%, 9.78 | 0.98 | 35.8 | 16.4 / 20.7 | pass |
| 1410 | 45%, 9.44 | 0.94 | 36.0 | 21.9 / 26.7 | pass |
| 1500 | 40%, 7.81 | 0.78 | 36.4 | 18.3 / 17.4 | Spread and Glyph fail |

Other numbers, with 1350: crowded at 4 fails the Spread line (0.68) through Dash, with 1200 as well; at 6 everything passes and reads as at 5. Zip's recharge at 420 fails Dash's Streak (11.9 s), at 600 passes. Zip's jump at 110 fails Dash's Anvil (29.9 s), at 130 passes with little room (31.8 s, Spread 0.82). Bulwark's recharge at 960 and 1500 and its push at 16 and 40 all pass.

**Decision**: start from FR-001's numbers, which pass. Tune only if a target fails in the real build, one number at a time, always judged by the full lab: (1) Orbit or the Spread line: recharge 1350, then 1410; (2) Dash: Zip's recharge up to 600; the jump stays at 120; (3) Brick: the push, then the recharge; (4) crowded stays at 5, or 6. Orbit's Anvil time has no strong lever inside the ranges; it passed at every value tried. Waves, enemies, bosses, weapons and hero stats are never touched.

**When that is not enough**: T016 stops and escalates to the Coordinator with the report, as FR-008 says.

**Determinism**: the same code gives the same report, so a narrow margin is safe until a later change moves the core. #172 retunes next.

## R13. The bot's rule

**Decision**: in `lab/bot.ts`, after the move of the tick is known, `wantsSkill(state)` reads the state: the recharge, the number of enemies whose gap to the body is at most `BOT_GAP` (bosses count, as in the bot's own flee rule), the warnings and burns that overlap the body (the helpers the steering uses), and for Orbit a boss within 300 units on both axes. The answer to an offer never carries a press. It runs every tick, also when the move is held for a second tick, and draws no random number.

The CI bands of `tests/lab` use the same bot, so they measure skills too. Measured: they pass on their current seeds.

## R14. Tests

One recorded-hash test for "unchanged without presses", unit tests of each rule in SC-001, one net scenario for co-op with a rejoin, pure tests of the press holder and the layouts, and Web QA for each acceptance scenario once. No test for the timing cases accepted in R6, R7 and R11.
