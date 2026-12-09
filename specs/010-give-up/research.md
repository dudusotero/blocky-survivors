# Research: Give up from the pause screen

Phase 0 of [plan.md](./plan.md). The spec has no open `NEEDS CLARIFICATION`; these are the design decisions, each checked against the code on `main` (6e67c2f). Numbers in CSS pixels; "hero square" is the largest hero (Brick, half 20) unless stated.

## R1. The give-up request in the input command

- **Decision**: `InputCommand` gains an optional `giveUp?: true`. The scene sends it only for the local player, in one decision step, when the player confirms. `EMPTY_COMMAND` is unchanged.
- **Rationale**: the same shape as the upgrade `choice` (optional, plain, small), so it travels over the network unchanged later (CLAUDE.md "Multiplayer-ready core"). `true` only (never `false`) keeps commands without a request byte-identical to today's.
- **Alternatives**: a separate `stepGiveUp(state, player)` function called by the scene (rejected: choices must enter as input commands, constitution III); a numeric action enum (rejected: YAGNI).

## R2. Where the request is handled in `stepRun` (reviewer note 1)

On `main`, `stepRun` checks for a pending offer first and returns `applyChoices(...)`, and only then checks `phase === 'over'` (`src/core/run.ts:122-126`). A give-up handled like a choice would leave an over run that still holds `offer`, and a later `choice` would apply an upgrade to an ended run.

- **Decision**: the new order of `stepRun` is
  1. `if (state.phase === 'over') return false;` — moved to the top, so nothing (no choice, no tick, no second give-up) ever changes an ended run;
  2. **give-up**: when every player's command carries `giveUp: true` (with one player: that player's request), the step is a decision step: `state.events = []`, every player's `offer` is set to `null` (`offersOwed` is left as it is; it no longer matters once the run is over), `phase = 'over'`, `endReason = 'gaveUp'`, `recordEvent(state, 'gameOver', -1)`, return `true`. Tick, positions, enemies, bolts, gems, health, kills, levels, builds and the generator are untouched;
  3. the pending-offer branch (`applyChoices`) as today;
  4. the ordinary tick as today; a death sets `endReason = 'died'` next to `phase = 'over'`.
- **Offer cleared**: yes. The ended run holds no offer, so `snapshot()` never shows an offer after the end and a `choice` after a give-up changes nothing (unit test).
- **Rationale**: moving the over check first is safe: a death happens only in an ordinary tick and offers are drawn only while `phase === 'running'`, so today an over run never holds an offer and the reorder changes no existing behaviour.
- **Multi-player rule**: the run ends only when every player gives up in the same step. With one player (the only case today) this is exactly FR-005; in co-op it never lets one player end the run for the others, and #5 decides the real rule (spec, Later). A request from a subset of players is ignored and the step goes on as if it had none.
- **Alternatives**: handle give-up inside `applyChoices` (rejected: leaves the offer); end the run when any player gives up (rejected: contradicts the spec's Later note for co-op).

## R3. End reason in the run state

- **Decision**: `RunState.endReason: 'died' | 'gaveUp' | null`, `null` from `createRun` until the run ends. It sits right after `phase` in the object literal so `JSON.stringify` (and `hashState`) include it in a fixed key order.
- **Rationale**: plain serializable data in the hash (FR-005). Every state hash changes value once because the key is new; `tests/core/bench.test.ts` pins per-hero hashes, which slice 1 (PR #67) updated for the new key, and the other tests compare hashes of two runs only, so nothing else moves. The balance lab reads `phase` only, so its report is unchanged.

## R4. Results heading

- **Decision**: the results screen sets its heading from `state.endReason` when it appears: `TEXT.gameOver` ("Game over") or `TEXT.gaveUp` ("You gave up"). Rows, "New best", buttons, keys and the 0.5 s `RESTART_DELAY_MS` stay; `drawResults` already records the best time for any over run, so FR-004 needs no new save code (`src/save/bestTimes.ts` unchanged).
- The game-over sound plays because the scene passes the give-up step's `events` (which hold `gameOver`) to `gameSound.playEvents`, as it does after a tick. This is consistent with spec 005 (events "at each tick and at each decision step that applies an upgrade choice"; no sound while paused): the give-up step is a new kind of decision step, and the run is over, not paused, when the sound plays (reviewer note 5; recorded here instead of amending spec 005).
- "You gave up" (40 px bold, about 260 px) fits every results layout width (≥ 358 at 390 px).

## R5. Pause screen layout with three buttons (FR-006, #50)

`pauseLayout` (`src/ui/pauseLayout.ts`) gains the Give up button and a hero rectangle. The hint becomes "Press P, Esc, Enter or Space, or tap to resume · O options · M mute · Q give up", about 610 px in 16 px (the unit tests' estimate moves from 520 to 610).

- **Buttons in the centred frames** (`pauseButtons` in `optionsLayout.ts`): the three buttons (160 wide) side by side when `3 × 160 + 2 × 16 = 512` fits the free width (1280×720, 844×390); otherwise Options and Mute side by side (or stacked, as today, when even two do not fit) and Give up centred on the next row (390×844, 375×548). Give up is last, away from Options, so a resume tap near Options never lands on it.
- **Buttons in the side-by-side frame** (short landscape, 640×280): Options and Mute stay in the left half under the hint; Give up goes to the top of the right half, `HUD_MARGIN` left of the pause button and clear of the run timer (at 640×280: x 392-552, y 16-72), above the list, which starts under the timer (y 112). With 6 + 6 items the list fits there in 14 px (two columns 304 wide, 6 rows of 18 → 112-220).
- **Hero rule (fixes #50)**: `pauseLayout` takes the hero square's screen rectangle. A centred arrangement (one or two columns) is accepted only when the hint's box does not overlap the hero rectangle; otherwise the side-by-side frame is used (its hint stays in the left half, x ≤ 304 at 640×280, while the hero is at x 311-329). At 640×280 with the starting build this replaces today's `oneColumn` (hint y 132-151 over the hero at y 131-149) with `sideBySide`. The overflow fallback ("+n more") also prefers the side frame when the centred hint would cover the hero.
- **What may cover the hero**: only the pause hint and the confirmation's heading and hint are kept off the hero square (FR-006). Buttons and the build list panel may cover it (spec assumption; at 390×844 the Give up row is at y 387-443 and the hero at y 409-435). The unit tests and Web QA set the hero square aside for "no two overlapping" (reviewer note 3).
- **HUD**: the label, hint, buttons and list rows also stay clear of the HUD rectangles reported by `hudLayout` that are shown while paused (health bar, experience bar, level label, pause button, run timer), as the existing tests check; the build slots are hidden while paused. The snapshot does not report HUD rectangles, so this part is checked by the unit tests only (reviewer note 3).
- **Hint budget in the side frame**: at 640×280 the hint starts at y 120 and the buttons must end by y 264, so the wrapped hint may take at most 72 px (3 lines of 20). The unit test uses the 610 px estimate; Web QA confirms the drawn hint at 640×280 is 3 lines. If it ever wraps to 4, the side frame drops `HINT_OFFSET` to the label height (gaining 8 px) before giving up the frame.
- **Measured at the QA sizes** (Brick; hint estimate 610 px): 1280×720 hint y 208-228, buttons y 244-300 in one row, hero y 336-384. 390×844 hint y 239-299, buttons y 315-371 and 387-443, list from 459 (6 + 6 in one column: to 699 ≤ 828), hero y 409-435. 844×390 hint y 132-152, buttons y 168-224 in one row (x 166-678), two-column list from 240 (6 rows of 20 → 360 ≤ 374), hero y 182-208. 640×280 side by side as above, hero y 131-149.
- **Alternatives**: a smaller hint font at 640×280 (rejected: still crosses the hero's x); three narrower buttons in one row at 390 (rejected: "Sound: Off" needs 112, `(358 − 32) / 3 = 108`).

## R6. Hero square on screen

- **Decision**: a pure helper `heroScreenRect(width, height, half)` in `src/render/view.ts`, next to `cameraZoom`: the square of side `2 × half × cameraZoom(width, height)` centred on `(width / 2, height / 2)`, since the main camera centres on the local hero exactly (`GameScene.draw`). The hero's `half` comes from `HERO_STATS[hero].half`, equal to half the drawn size in the manifest (24, 40, 30). The layout helpers get the rectangle as a parameter; the snapshot reports the same rectangle.
- Zoom: 1.2 at 1280×720, 0.65 at 390×844 and 844×390, 0.467 at 640×280.

## R7. The confirmation's layout

- **Decision**: a pure helper `giveUpLayout(width, height, measure, hero)` in `src/ui/pauseLayout.ts` (next to the frame it reuses): heading "Give up this run?", hint "Y to give up · N or Esc to go back", buttons Give up and Back side by side (Give up left, Back right). It uses the same frame as the pause screen: the centred frame (heading at the Paused label's point, hint under it, buttons under the hint, each 160 wide) when its heading and hint boxes are clear of the hero rectangle; otherwise the side-by-side frame in the left half (buttons `(leftWidth − 16) / 2` wide, 136 at 640×280). The heading is 32 px bold, or 24 px when 32 px is wider than the frame (`measure` returns the drawn width for a font size, as `hintHeight` does today). No build list is drawn.
- At 640×280 the centred hint (about 250 px wide centred on x 320, y 132-152) would cross the hero, so the left-half frame is used: heading centred at y 92, hint y 120-140, buttons y 156-212, all at x ≤ 304.
- **Alternatives**: a box drawn over the pause screen (rejected by the spec's assumption: it would share 640×280 with the list).

## R8. Confirmation input (FR-002)

- **Decision**: a small pure helper `giveUpKey(key, highlight)` in `src/ui/giveUpInput.ts` maps a key name to an action: `Y` → give up; `N`, `Escape`, `P` → back; `Left`/`Up`/`A` → highlight Give up, `Right`/`Down`/`D` → highlight Back; `Enter`/`Space` → act on the highlight; anything else (O, Q, digits) → nothing. M stays the global mute of `main.ts` and keeps the confirmation open. The scene maps Phaser key codes to these names and drops every key before the 0.5 s delay (`CONFIRM_INPUT_DELAY_MS = 500`, reusing the offer's value), Back included, as the spec says (reviewer note 6: O does nothing; the delay on Back is kept as specified).
- **Pointer**: a press counts only when the confirmation is ready and starts on Give up or Back; it acts when the same pointer is lifted over the same button (as `pausePress` and `overPress` do today); a press or tap anywhere else does nothing.
- **Hidden page**: on `HIDDEN` the confirmation's ready time is cleared and any press dropped; once visible again the delay starts over (the update loop sets it, as for the offer).
- **Resize**: `layout()` lays the confirmation out again and keeps the highlight; a press in progress is dropped (as today).
- **Leaving it**: Back shows the pause screen as it was (the run is still paused at the same tick); confirming calls `stepRun` once with the local give-up command, plays its events, hides the confirmation and lets the results screen appear. The debug `resume()` also closes the confirmation (the run then runs), so test mode never gets stuck in it.
- **Q**: on the pause screen only (`pauseScreenShown()`, which is false while the confirmation, an offer, Options or the results are shown) Q opens the confirmation with Back highlighted. Q in any other state does nothing.
- **Test-mode offer case (reviewer note 2)**: in test mode `step()` stops at a level-up with the run still paused and the offer drawn; in that state any key resumes the run first (`GameScene.ts:507-509`), Q included. This is test-mode-only behaviour kept as it is; Web QA calls `resume()` before pressing Q on an offer (quickstart B1). In normal play the pause screen and an offer are never shown together.

## R9. Pause-screen pointer handling

- **Decision**: `pausePress.target` gains `'giveUp'`; a press on the Give up button acts when lifted over it (opens the confirmation); presses on Options and Mute act as today; a tap anywhere else still resumes. The Give up button is drawn and placed like the other two (`UI_COLORS.button`, 20 px bold label).

## R10. Test-mode snapshot (FR-007)

- **Decision**: `snapshot().run.endReason` (`null | 'died' | 'gaveUp'`) and a top-level `snapshot().pause`, the layout of the pause screen or the confirmation as drawn (bounds of the drawn texts and the button rectangles, like `select` in spec 007), null on every other screen. Shape in [contracts/debug-api.md](./contracts/debug-api.md). `GameSession` gains `pauseView(): PauseSnapshot | null` so `api.ts` stays free of Phaser objects.

## R11. Where the view code goes

- **Decision**: the confirmation's game objects and highlight live in a small `GiveUpPanel` class in `src/scenes/GiveUpPanel.ts` (as `OfferPanel` does for the offer), so `GameScene.ts` (1160 lines) only gains the key and pointer routing, the Give up button and the results heading. Strings go in `src/ui/text.ts` (`giveUp`, `giveUpHeading`, `giveUpHint`, `gaveUp`, the new `resumeHint`).

## R12. Tests (proportionate rigor)

- Core (`tests/core/run.test.ts` or a new `tests/core/giveUp.test.ts`): give-up ends the run in that step with tick, positions, enemies, health and kills unchanged and `endReason: 'gaveUp'`; also with an offer pending, which is then `null`; a `choice` after a give-up changes nothing; a death gives `'died'`; a fresh run has `null`; a second give-up on an over run returns false. Determinism: same seed, heroes and commands with a give-up give the same hash twice (`tests/core/determinism.test.ts`). (SC-005)
- Layout (`tests/ui/pauseLayout.test.ts`): pause and confirmation at 1280×720, 390×844, 844×390 and 640×280, each with builds 1 + 0 and 6 + 6 (the 6-weapon case can only be checked here, since 3 weapon kinds exist; reviewer note 4), for each hero's rectangle: every box inside the screen, no two overlapping (hero aside), buttons ≥ 44 × 44, list font ≥ 12, the hint (and the confirmation's heading) clear of the hero rectangle, everything clear of the HUD; the existing extra sizes keep their on-screen checks. `heroScreenRect` gets one test per QA size (`tests/render/`).
- Input (`tests/ui/giveUpInput.test.ts`): each key of FR-002 maps to its action, Enter/Space follow the highlight, O and Q do nothing.
- Debug (`tests/debug/api.test.ts`): `endReason` and `pause` pass through the snapshot.
- One Web QA check per acceptance scenario ([quickstart.md](./quickstart.md)); no timing tests.
