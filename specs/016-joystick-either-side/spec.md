# Feature Specification: Touch joystick on either side

**Feature Branch**: `016-joystick-either-side`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #102, "Touch joystick on either side: steer with a touch anywhere on the screen". The issue body is the source of truth. It changes the touch joystick of `specs/001-core-loop/` (FR-002), keeps the pause button of the same spec (FR-006) and the touch handling of the offer screen (`specs/002-xp-levels/`, `specs/014-auto-pick-breather/`), the pause screen (`specs/001-core-loop/`, `specs/009-build-slots/`), the give-up confirmation and the results screen (`specs/010-give-up/`). Owner request: right-handed players want to steer with the right thumb; the owner, who is right-handed, finds the left-only joystick bad to play with.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 015 stays as written.

- **The joystick starts only on the left half** (spec 001, FR-002 "touching the left half of the screen MUST show a virtual joystick under the thumb", User Story 3's text, Independent Test and Acceptance Scenario 1, and SC-002 "a touch on the left half shows the joystick"): a touch anywhere on the screen during a run now starts the joystick, on the left or the right half, except a touch on the pause button (FR-001, FR-002). The rest of FR-002 (drag steers, release hides, never on desktop) is unchanged.
- **The pause button sits away from the joystick area** (spec 001, Assumptions "The pause button exists only on touch screens and sits away from the joystick area (on the right half)"): the joystick area is now the whole screen; the pause button keeps its place and size (top right, 56×56 CSS px, `HUD_MARGIN` 16 px from the edges) and is the only part of a running screen where a touch does not start the joystick (FR-002).
- **Test mode** (the repo guide's `snapshot()` description and the debug API contracts of specs 001 to 015): `snapshot()` gains a top-level `joystick` field, the joystick as drawn, so Web QA can see it on a canvas (FR-006).
- **Repo texts outside `specs/`**, updated by the implementing PR, not by this spec PR: the README's Controls line "touch the left half of the screen and drag" (FR-007), and the comments of the joystick adapter and the HUD layout that say "left half" or "the joystick's half".
- **Constitution, principle VII** ("The on-screen virtual joystick appears only on touch input (under the thumb, on the left half of the screen)"): the words "on the left half of the screen" describe the old rule. A spec cannot amend the constitution and only the owner merges constitution PRs, so this needs a PATCH amendment by the owner (for example "under the thumb, anywhere on the screen"); the owner's issue #102 is the product decision this spec follows.

## Clarifications

### Session 2026-12-09

- Q: Does a touch on the HUD (health bar, experience bar, level, build slots, run timer) start the joystick? → A: Yes. Those are drawings, not buttons; only the pause button takes a touch for itself during a run (FR-001, FR-002). (auto-answered by agent)
- Q: Which area counts as "a touch on the pause button"? → A: The pause button's existing touch rectangle, 56×56 CSS px at the top right with a 16 px margin, unchanged; a touch just outside it starts the joystick (FR-002). (auto-answered by agent)
- Q: What happens when a second finger taps the pause button while a thumb steers? → A: The run pauses and the joystick hides, as today (two touch pointers are tracked so this works); every other second touch is ignored while one steers (FR-002, FR-003). (auto-answered by agent)
- Q: The joystick is drawn on a canvas; how does Web QA see whether it is shown? → A: `snapshot().joystick` gives the base and knob positions in CSS px while it is drawn, and null otherwise (FR-006). (auto-answered by agent)
- Q: Does a tap that resumes from the pause screen also start the joystick? → A: No. The pause screen keeps its own handling (a tap resumes and does nothing else); the next touch steers (FR-005). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Steer with the right thumb (Priority: P1)

A right-handed player holds the phone in portrait or landscape, puts the right thumb anywhere on the screen during a run, and the joystick appears under it; dragging steers the hero, lifting the thumb hides the joystick and the hero stops. A left-handed player keeps steering on the left half exactly as before.

**Why this priority**: it is the whole request; the left-only joystick is bad to play with for right-handed players, the owner included.

**Independent Test**: at 390×844 with touch, in portrait and in landscape, start a run, drag from a point on the right half and from a point on the left half, and check with `snapshot()` that the joystick is drawn under the starting point and the hero moves in the drag direction.

**Acceptance Scenarios**:

1. **Given** a running run on a touch screen, **When** the player touches a point on the right half and drags, **Then** the joystick appears with its base at that point and the hero moves in the drag direction; **When** the player lifts the thumb, **Then** the joystick hides and the hero stops.
2. **Given** a running run on a touch screen, **When** the player touches a point on the left half and drags, **Then** the joystick behaves as in scenario 1 (as it does today).
3. **Given** a thumb steering, **When** another finger touches elsewhere (not the pause button), **Then** nothing changes: the joystick stays where it is and keeps following the first thumb.

---

### User Story 2 - The pause button still pauses (Priority: P1)

The player taps the pause button at the top right. The run pauses and no joystick appears, even though the button is on the right half where touches now steer. This also works with another finger while a thumb steers.

**Why this priority**: steering from the right half must not take away the only touch control for pausing.

**Independent Test**: at 390×844 with touch, in portrait and in landscape, tap the pause button during a run and check that the pause screen shows and `snapshot().joystick` is null.

**Acceptance Scenarios**:

1. **Given** a running run on a touch screen, **When** the player taps the pause button, **Then** the run pauses, the pause screen shows and no joystick is drawn.
2. **Given** a thumb steering, **When** another finger taps the pause button, **Then** the run pauses and the joystick hides.

---

### User Story 3 - Nothing changes on desktop (Priority: P2)

A desktop player moves with WASD or the arrow keys and uses the mouse on menus as before; a mouse press or drag anywhere on the game never shows a joystick.

**Why this priority**: it guards constitution VII (the joystick appears only on touch input) now that a press anywhere counts on touch.

**Independent Test**: at 1280×720 with keyboard and mouse, play a run and check that `snapshot().joystick` stays null, including after a mouse drag on the right half.

**Acceptance Scenarios**:

1. **Given** a run on desktop, **When** the player moves with the keys and presses and drags the mouse on either half, **Then** no joystick is ever drawn and the mouse never moves the hero.

### Edge Cases

- A touch lands on the HUD (health bar, build slots, run timer): it starts the joystick there, since the HUD has no buttons besides the pause button.
- A touch lands just outside the pause button's rectangle: it starts the joystick; only a touch inside the rectangle pauses.
- The thumb slides off the screen edge while steering: lifting it outside the game hides the joystick, as today.
- The phone is rotated while a thumb steers: the joystick hides, as today on any resize, and the next touch starts it again.
- An offer, the pause screen, the give-up confirmation or the results screen appears while a thumb steers: the joystick hides, as today, and that screen's own touch handling applies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: During a running run with no offer, pause screen, give-up confirmation or results screen shown, a touch pressed anywhere on the screen, on the left or the right half, in portrait and in landscape, MUST start the joystick with its base under the thumb, unless it is on the pause button (FR-002) or another touch already steers (FR-003).
- **FR-002**: A touch inside the pause button's touch rectangle (56×56 CSS px at the top right, unchanged) MUST pause the run and MUST NOT start the joystick, also when it is a second finger while a thumb steers; pausing hides the joystick, as today.
- **FR-003**: Steering MUST stay as today: the drag from where the thumb landed steers (full speed at a 64 CSS px offset, no input within 8 CSS px), lifting the thumb hides the joystick and the hero stops, and only one touch steers at a time: while one steers, any other touch other than the pause button is ignored (it neither moves, re-anchors nor takes over the joystick).
- **FR-004**: The joystick MUST react only to touch: a mouse pointer never starts it, so it never appears on desktop, and keyboard movement works as today.
- **FR-005**: The offer screen, the pause screen, the give-up confirmation and the results screen MUST keep their own touch handling: a touch on them never starts the joystick (on the pause screen a tap outside its buttons still resumes and does nothing else), and the joystick hides when one of them opens, as today.
- **FR-006**: In test mode, `window.__blocky.snapshot()` MUST gain a top-level `joystick` field: while scene `game` is on top and the joystick is drawn, `{ baseX, baseY, knobX, knobY }` (the base centre, where the thumb landed, and the knob centre, in CSS px, same coordinates as the other screen fields); otherwise null.
- **FR-007**: The README's Controls MUST say to touch anywhere on the screen and drag (a virtual joystick appears under the thumb and hides on release), instead of the left half.
- **FR-008**: The change MUST stay inside the touch input adapter and the scene: no core rule, input command or run state changes, so the same seed and the same input commands give the same state hash as before this feature.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests of the joystick adapter on a 390 px wide screen: a touch at x = 300 (right half) and one at x = 389 take the pointer and put the base under it; a touch at x = 100 (left half) still does; a mouse pointer (not touch) at any x never does; while one touch steers, a second touch is not taken and its moves and release change neither the base, the knob nor the command.
- **SC-002**: Web QA at 390×844 with touch, portrait: `/?debug=1&seed=12345`, pick a hero, `resume()`; a touch at (290, 600) dragged to (370, 600) and held for 1 s shows `snapshot().joystick` with `baseX`, `baseY` within 1 px of (290, 600) and the hero's `snapshot().run.players[0].x` larger than before the drag; lifting the thumb gives `joystick` null and the hero's position unchanged over the next 0.5 s. The same with a touch at (100, 600) dragged to (100, 520): the base under (100, 600) and the hero's `y` smaller (up on screen is a smaller `y`).
- **SC-003**: The same two drags as SC-002 at 844×390 (landscape), starting at (650, 250) dragged to (730, 250) and at (150, 250) dragged to (150, 170), with the same results.
- **SC-004**: At 390×844 and at 844×390 with touch, during a running run, a tap at the pause button's centre (screen width − 44, 44) shows the pause screen (`snapshot().pause` not null), `snapshot().joystick` null and a tick count that no longer advances; with a thumb holding a drag on the right half, a second finger's tap at the same point also pauses and `joystick` becomes null.
- **SC-005**: At 1280×720 with the keyboard, a run played with WASD for 10 s, plus a mouse press dragged from (900, 400) to (1000, 400) and released, gives `snapshot().joystick` null at every check (at least once per second and during the drag), and the mouse drag does not move the hero.
- **SC-006**: Lint, typecheck, tests and build pass; the existing state hash tests pass unchanged (FR-008); the README's Controls line says to touch anywhere on the screen and drag.

## Assumptions

- "Anywhere on the screen" means the whole game canvas during a running run, HUD included; the pause button is the only control drawn there, so it is the only exclusion. A touch near but outside its 56×56 rectangle steers.
- The pause button keeps its place, size and touch rectangle; Web QA taps its centre at (screen width − 44, 44) from the HUD layout (`HUD_MARGIN` 16 + half of `THUMB` 56). Moving it is out of scope.
- The joystick's radius (64 CSS px) and dead zone (8 CSS px) are unchanged; the issue puts size and sensitivity out of scope.
- A second finger that taps the pause button while a thumb steers pauses, as today: the game already tracks two touch pointers for this, and a right-thumb steerer reaches the pause button with the other hand.
- `snapshot().joystick` follows what is drawn: it is null on the offer, pause, confirmation and results screens and while hidden, so the same field checks FR-002, FR-004 and FR-005; it is a view field, not part of the run state or its hash.
- In test mode a run starts paused at tick 0, so Web QA calls `resume()` before the drags; the drag positions in SC-002 to SC-005 are a guide that keeps clear of the pause button and the screen edges, not a rule.
- Constitution VII's "on the left half of the screen" needs the owner's PATCH amendment (see Changes to earlier specs); the requirements follow the owner's issue, and the plan's Constitution Check passes principle VII only once the owner has merged that amendment, or once the owner says on issue #102 that the plan may go ahead before it.

## Later

Not in this feature; neither built nor tested here.

- From the issue: a setting to pick a side, a fixed joystick position, and changes to the joystick's size or sensitivity.
- A joystick base that follows the thumb when it drags past the radius, a second joystick or other multi-touch controls.
- Moving the pause button or making it larger.
