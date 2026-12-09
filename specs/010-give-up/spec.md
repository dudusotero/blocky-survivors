# Feature Specification: Give up from the pause screen

**Feature Branch**: `010-give-up`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #62, "Give up: end a run from the pause screen without reloading the page". The issue body is the source of truth: today a run ends only when the hero dies, and leaving a run means reloading the page, which throws away its results. The player gets a Give up action on the pause screen, behind a confirmation, that ends the run on the usual results screen. It builds on the pause screen of `specs/001-core-loop/` (with Options and mute from `specs/005-sound/` and the build list from `specs/009-build-slots/`), the results screen of `specs/004-waves/` and the short landscape sizes of `specs/007-select-short-landscape/`. It also fixes #50 (the hero square under the pause hint at 640×280), since this feature lays the pause screen out again (FR-006).

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 009 stays as written.

- **How a run ends** (spec 001, FR-005 and Key Entities Run; spec 004, FR-005): a run ends when the hero's health reaches zero or when the player gives up (FR-003). The run state now records why it ended (FR-005).
- **Pause screen** (spec 001, FR-006; spec 005, "Pause screen" and FR-006; spec 009, FR-006): the pause screen gains a **Give up** button next to Options and the quick mute, and the Q key. A tap on Give up opens the confirmation and does not resume the run, like Options and mute; a tap anywhere else and the keys P, Escape, Enter and Space still resume. The pause hint names Q. The build list of spec 009 now also has to fit at 640×280 and stay clear of the new button (FR-006).
- **Results screen title** (spec 001, "Game over" in its assumptions on strings; spec 004, FR-005): the results screen keeps its rows, buttons, keys and input delay, and its heading reads "Game over" after a death and "You gave up" after giving up.
- **Input command** (spec 001, FR-007 and Key Entities Input command; spec 002's upgrade choice): each player's per-tick command can also carry a give-up request (FR-005).
- **Spec 001, Later**: the item "A pause menu with options (volume, quit to title)" is now delivered except a direct quit to the title: the player ends a run from the pause screen and reaches the character select through the results screen's Change hero (spec 003). A quit straight to the title without results stays under Later.
- **Spec 007, Later**: the item "The pause screen at 640×280, where the hero square sits over the pause hint … tracked in #50" is delivered by FR-006.
- **Test mode** (specs 001 to 009 debug API contracts): `snapshot()` gains the run's end reason and the pause screen's layout (FR-007); nothing else changes.

## Clarifications

### Session 2026-12-09

- Q: Which keys confirm and cancel on the confirmation, and what does Enter do there? → A: Y gives up; N, Escape and P go back to the pause screen; the arrows or A/D move a highlight between Give up and Back, which starts on Back, and Enter or Space act on the highlighted button. So the keys that resume the run on the pause screen (P, Escape, Enter, Space) never end it by accident, and the keyboard pattern matches the results screen (spec 003, FR-007). (auto-answered by agent)
- Q: How does the confirmation stop a stray double tap or a held key from ending the run? → A: It accepts input only 0.5 s after it appears, the same delay as the level-up offer and the results screen, and a button acts only when the press both starts and ends on it; a tap outside its buttons does nothing (it does not resume the run). (auto-answered by agent)
- Q: Does giving up advance the run by a tick, and what time does the results screen show? → A: No; like the upgrade choice, it is a decision step: the run ends at the tick it was paused at and nothing else moves, so the time survived is the time on the HUD timer when the player paused. (auto-answered by agent)
- Q: Does this feature fix #50 (the hero square sitting over the pause hint at 640×280)? → A: Yes; the pause screen is laid out again for the new button anyway, so FR-006 requires that the pause hint and the confirmation's text never overlap the hero square at the Web QA sizes, which removes the overlap of #50. (auto-answered by agent)
- Q: What does a give-up command do in a run with more than one player? → A: Out of scope: only single-player runs exist today. The command is per player (it names who gives up), so co-op (#5) can decide later that the others keep playing; that rule is listed under Later. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Give up with the keyboard (Priority: P1)

A desktop player who wants to stop a run presses P, then Q. The pause screen gives way to a short confirmation, "Give up this run?", with Give up and Back. The player presses Y, and the results screen appears, titled "You gave up", with the time survived, level, enemies defeated and best time, and Restart and Change hero as after a death.

**Why this priority**: it is the whole feature on the main platform: a run can end without reloading the page and without losing its results.

**Independent Test**: at 1280×720 with the keyboard, pause a run, press Q, then Esc, then Q and Y, and read the confirmation, the pause screen and the results screen from screenshots and the test-mode snapshot.

**Acceptance Scenarios**:

1. **Given** a paused run on the pause screen, **When** the player presses Q, **Then** the confirmation appears and the run stays paused at the same tick; **When** the player presses Escape (or N, or P), **Then** the pause screen is back and the run is still paused at that tick.
2. **Given** the confirmation, **When** the player presses Y (or Enter with Give up highlighted), **Then** the run ends at the tick it was paused at and the results screen shows "You gave up" with that run's time survived, level, enemies defeated and best time, and Restart and Change hero work as after a death.
3. **Given** a running run (not paused) or a level-up offer on screen, **When** the player presses Q, **Then** nothing happens.

---

### User Story 2 - Give up by touch or mouse (Priority: P1)

On a phone, in portrait or landscape, the player taps the pause button, then Give up, then Give up again on the confirmation, and sees the same results screen. Tapping Back returns to the pause screen. With a mouse on desktop, the player pauses with P and the same buttons work by click.

**Why this priority**: the game is played on phones as much as on desktop (constitution VII), and a phone has no Q key.

**Independent Test**: at 390×844 and 844×390 with touch, pause, tap Give up, tap Back, tap Give up and confirm; at 1280×720 do the same with mouse clicks.

**Acceptance Scenarios**:

1. **Given** the pause screen on a touch screen, **When** the player taps Give up, **Then** the confirmation appears and the run stays paused; **When** the player taps Back, **Then** the pause screen is back; **When** the player taps outside both buttons of the confirmation, **Then** nothing happens.
2. **Given** the confirmation, **When** the player taps Give up (at least 0.5 s after the confirmation appeared), **Then** the results screen shows "You gave up" with Restart and Change hero.

---

### User Story 3 - A given-up run still counts (Priority: P2)

A player gives up after surviving longer than ever with that hero; the results screen shows "New best" and the best time is saved, as after a death.

**Why this priority**: giving up can only end a run earlier than playing on, so counting it is fair, and it keeps the results the player came for; it needs User Story 1 or 2 first.

**Independent Test**: in a fresh browser context, give up a run after some seconds and read the results screen and the saved best time.

**Acceptance Scenarios**:

1. **Given** no best time saved for the hero, **When** the player gives up a run after 20 s, **Then** the results screen shows a best time of 0:20 with "New best", and the saved best for that hero is 20 seconds.

---

### Edge Cases

- The phone switches apps or the tab is hidden while the confirmation is shown: on return the confirmation is still shown and the run still paused; its 0.5 s input delay starts again.
- The screen is rotated or resized while the pause screen or the confirmation is shown: it is laid out again for the new size (FR-006) and keeps showing the same screen and highlight.
- The player presses M on the confirmation: mute toggles as on every screen (spec 005) and the confirmation stays.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The pause screen MUST show a **Give up** button next to the Options and quick mute buttons, the same kind of large button, and Q MUST act as that button. Give up (click, tap or Q) opens the confirmation and never resumes the run. Q does nothing anywhere else (while the run is running, on the level-up offer, on the results screen, on Options). The pause hint MUST name Q: "Press P, Esc, Enter or Space, or tap to resume · O options · M mute · Q give up".
- **FR-002**: The **confirmation** MUST replace the pause screen's content with the heading "Give up this run?", the hint "Y to give up · N or Esc to go back" and two buttons, **Give up** and **Back**, while the run stays paused at the same tick. Y or Give up confirms; N, Escape, P or Back return to the pause screen (still paused, at the same tick, with the pause screen as it was). The arrows or A/D move a highlight between the two buttons, starting on Back, and Enter or Space act on the highlighted one. The confirmation accepts input only 0.5 s after it appears (and again after the page is shown again); a button acts only when a press starts and ends on it, and a tap or click outside its buttons does nothing.
- **FR-003**: Confirming MUST end the run at the tick it was paused at, with nothing else in the run changing, and show the results screen of spec 004 with every row, the "New best" tag, Restart, Change hero, their keys and their 0.5 s input delay as after a death, titled **"You gave up"** instead of "Game over". The end of the run plays the game-over sound and is treated as game over everywhere else, as after a death.
- **FR-004**: A given-up run MUST count for the hero's best time exactly as a run that ended by death (spec 004, FR-006): its time survived in whole seconds is saved when it beats the hero's saved best or none is saved yet, and the results screen shows "New best" then.
- **FR-005**: Giving up MUST enter the core as a player input command (constitution III), like the upgrade choice: each player's per-tick command can carry a give-up request, which the game sends only for the local player when the player confirms. In a run with one player, a step that receives that player's give-up request on a run that is not over MUST end the run as a decision step (the tick does not advance and nothing else moves, even with a level-up offer pending) and record the game-over event as a death does. The run state MUST record why the run ended, as plain serializable data in the state hash: no reason while the run is not over, **died** after every hero's health reached zero, **gaveUp** after a give-up request. The same seed, heroes and input commands, give-up requests included, MUST give the same state hash on every supported browser.
- **FR-006**: The pause screen (with the build list of spec 009) and the confirmation MUST fit at 1280×720, 390×844, 844×390 and 640×280, with any build from the hero's own weapon alone to 6 weapons and 6 passives: every label, hint, button and list row (or spec 009's "+n more" row) is fully inside the screen, no two of them overlap, every button is at least 44 × 44 px, every text is at least 12 px and the hints keep their full wording. The pause hint and the confirmation's heading and hint MUST NOT overlap the hero square at the centre of the screen (this fixes #50).
- **FR-007**: In test mode, `window.__blocky.snapshot()` MUST also return the run's end reason (`null` while the run is not over, `'died'` or `'gaveUp'` once over) and, while the pause screen or the confirmation is shown, its layout in CSS pixels: which of the two is shown, the screen width and height, the rectangles of the label or heading, the hint, each button (with its name) and the build list, the hero square's rectangle on screen, and on the confirmation the highlighted button; the layout field is null on every other screen. All new player-facing strings ("Give up", "Give up this run?", "You gave up", both hints) go through the central text module.

### Key Entities

- **Give-up request**: part of one player's input command for one step; says that this player gives up. A plain value, the same on every device.
- **End reason** (extends spec 001's Run): why the run ended, `died` or `gaveUp`; none while the run goes on.
- **Confirmation**: the screen between the pause screen and the results, with its two buttons and highlight; a view concern, never part of the run state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280×720 with the keyboard, in test mode: on the pause screen Q shows the confirmation (snapshot layout says confirmation, highlighted Back, phase `paused`, tick unchanged); Escape, N and P each bring back the pause screen with the tick unchanged; Enter with Back highlighted does too; Q then Y shows the results screen with the heading "You gave up", snapshot phase `over`, end reason `'gaveUp'` and the same tick as when the run was paused, and its time survived row equals that tick as m:ss. Q pressed while the run is running or while a level-up offer is shown leaves phase and tick as they were and shows no confirmation.
- **SC-002**: At 390×844 and at 844×390 with touch, and at 1280×720 with mouse clicks (after pausing with P, since the pause button is shown on touch screens only): tapping Give up on the pause screen shows the confirmation; tapping outside its buttons changes nothing; tapping Back shows the pause screen; tapping Give up then Give up shows "You gave up" with end reason `'gaveUp'`; Restart then starts a run at tick 0 with end reason `null`, and in another run Change hero shows the character select (scene `title`).
- **SC-003**: In a fresh browser context, a run given up at a time of at least 0:10 shows that time as the best time with "New best", and `localStorage['blocky-survivors.best']` holds that hero's time in whole seconds; a later run of the same hero given up at a shorter time leaves the saved value unchanged and shows no "New best".
- **SC-004**: At 1280×720, 390×844, 844×390 and 640×280, with the starting build and with a full build as far as items exist (3 weapons and 6 passives, via `?build=`), the snapshot layouts of the pause screen and of the confirmation have every rectangle inside the screen, no two overlapping, every button at least 44 × 44 px, and the hint (and on the confirmation the heading) not overlapping the hero square; a screenshot at each size shows every text readable and uncut.
- **SC-005**: Unit tests show that a give-up request ends a one-player run in that step with the tick, positions, enemies, health and kills unchanged and end reason `gaveUp`, also with a level-up offer pending; that a run ending by death has end reason `died`; that a run not over has none; and that the same seed, heroes and input commands with a give-up request give the same state hash twice.

## Assumptions

- Q is free: no screen of the game uses it today (the keys in use are WASD, the arrows, 1 to 3, P, Escape, Enter, Space, O and M), and it reads as "quit" on QWERTY keyboards. Y and N for yes and no on the confirmation are free too.
- The confirmation's input delay is 0.5 s, the delay the level-up offer and the results screen already use, so one delay value covers every screen that can end or change a run.
- The confirmation replaces the pause screen's content rather than drawing a box over it, so on 640×280 it does not have to share the screen with the build list; the plan chooses its layout within FR-006.
- On 640×280 the pause screen may arrange its three buttons differently from larger screens (for example two rows, or the Give up button in the other half) and may use spec 009's "+n more" row for the list; the plan chooses how within FR-006. At 1280×720, 390×844 and 844×390 the layout may change too, as long as FR-006 holds.
- FR-006 keeps only the pause hint and the confirmation's text clear of the hero square (the overlap #50 reports); the build list panel may still cover the hero on screens where spec 009 placed it there, as it does today.
- The hero square's on-screen rectangle in the snapshot is the hero's body as drawn by the zoomed camera; the hero is always at the centre of the screen, since the camera follows it.
- Giving up records the same game-over event as a death, so it plays the same sound (spec 005) and the view treats it as game over; only the results heading differs.
- On confirm the game steps the core once with the local player's give-up request while the run is still paused (a decision step, as FR-005 says), so no ordinary tick runs between pausing and the end of the run.
- A given-up run at 0 seconds (possible only in test mode, where runs start paused at tick 0) is recorded like any run of 0 seconds.
- Single-player only; the request names its player so co-op can define its own rule.

## Later

Not in this feature; neither built nor tested here.

- What a give-up request does in a run with more than one player (in online co-op, #5, one player giving up should not end the run for the others).
- A direct "quit to title" that skips the results screen.
- Giving up from the level-up offer screen or from Options (today both are reached only while the run is paused or held; the player gives up from the pause screen).
- Keeping the build list panel clear of the hero square at every size.
