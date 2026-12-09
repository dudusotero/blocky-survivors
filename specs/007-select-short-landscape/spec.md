# Feature Specification: Hero select cards fit short landscape screens

**Feature Branch**: `dudusotero/spec-issue-32`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #32, "Hero select cards overflow on short landscape screens". The issue body is the source of truth: on short landscape screens (a phone in landscape, about 250 to 320 px tall) the hero select cards do not fit on screen; it happens on `main` before #31 too, so it is not a regression of feature #4. It builds on the character select of `specs/003-heroes/` (issue #3), with the Options entry added by `specs/005-sound/` (issue #14).

## Changes to earlier specs

None. Spec 003 (FR-001 and its Assumptions) already requires the character select to be readable on a phone in landscape, with the three hero cards side by side in landscape; this feature makes that true on short landscape screens and keeps every statement of specs 003 and 005 as written. The new test-mode field (FR-005) only adds to the debug API contracts of specs 001 to 006.

## Clarifications

### Session 2026-12-09

- Q: On a short landscape screen, may the three hero cards leave the side-by-side row (for example two rows, or a scrolling strip) to fit? → A: No; they stay side by side in the order Dash, Brick, Orbit, as spec 003 sets for landscape, and shrink to fit instead, so no earlier spec changes and the player sees all three at once. (auto-answered by agent)
- Q: May the hint or the card text be shortened or hidden when the screen is short? → A: No; every text keeps its full wording (the hint is the only key guide a keyboard player in a short window has), and only spacing, card size and text size may shrink. (auto-answered by agent)
- Q: How small may text and touch targets get on short screens? → A: Text at least 12 px, and each card and the Options button at least 44 × 44 px, the common floor for readable phone text and a thumb; constitution VII asks only for targets large enough for a thumb, so the 44 × 44 floor is this spec's choice. (auto-answered by agent)
- Q: Which screen sizes must keep exactly the v0.6.0 layout? → A: Desktop 1280×720 and portrait 390×844, the two sizes Web QA plays every feature at; landscape phone sizes, including 844×390, only need to fit, so the plan may change them. (auto-answered by agent)
- Q: Should the level-up offer, pause, Options and results screens be fitted to short landscape screens in this feature too? → A: No; the issue is about the character select, and the results screen was fitted in #31. The owner's comment on #32 also records that at 640×280 the hero square sits over the pause hint; that is tracked separately in #50. Other screens get their own issue if found not to fit in play (listed under Later). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose a hero on a phone in landscape (Priority: P1)

A player holds a phone in landscape, where the browser leaves only about 250 to 320 px of height for the game, and opens the game. The character select shows the game's name, the three hero cards (Dash, Brick, Orbit) side by side with each hero's square, name, weapon line and passive line in full, the hint and the Options button, all on screen at once. The player taps a card and the run starts as that hero.

**Why this priority**: today the cards spill off a short landscape screen, so the first screen of the game looks broken and a hero may be hard to read or reach in that orientation, which constitution VII says must work.

**Independent Test**: at 640×250, 568×320, 667×375 and 844×390 with touch, open the select, read the layout from the test-mode snapshot and a screenshot, then tap each card in turn (reloading in between) and tap Options.

**Acceptance Scenarios**:

1. **Given** a phone-sized touch screen in landscape between 250 and 390 px tall, **When** the character select appears, **Then** the title, all three hero cards with their full text, the hint and the Options button are inside the screen, nothing overlaps, and the page does not scroll.
2. **Given** that screen, **When** the player taps a hero's card, **Then** a run starts with that hero; **When** the player taps Options, **Then** the Options screen opens.

---

### User Story 2 - Choose a hero with the keyboard in a short window (Priority: P2)

A desktop player in a short, wide browser window (for example a window docked to half the screen height) sees the whole select, moves the highlight with the arrow keys or A/D and starts the run with Enter, as on a full-size window.

**Why this priority**: the same short landscape shape happens on desktop; the keyboard path of spec 003 must keep working there, but it is less common than a phone in landscape.

**Independent Test**: at 640×250 and 568×320 with the keyboard, move the highlight across the three cards, watch the highlighted card in the snapshot and on a screenshot, press Enter, and press O from a fresh select.

**Acceptance Scenarios**:

1. **Given** the character select in a landscape window between 250 and 390 px tall, **When** the player presses the arrow keys or A/D, **Then** the highlight moves between the three cards, each fully visible; **When** the player presses Enter or Space, **Then** the run starts with the highlighted hero; **When** the player presses O, **Then** Options opens.

---

### User Story 3 - Rotate the phone on the select (Priority: P2)

A player opens the game in portrait, turns the phone to landscape while still on the select, and back. Each time the select lays itself out again for the new shape, still fully on screen, and the highlighted hero stays the same.

**Why this priority**: players rotate phones at any moment; the fit must hold after a rotation, not only on page load.

**Independent Test**: without reloading, resize the viewport from 390×844 to 844×390, to 640×250 and back to 390×844, checking the layout and the highlighted hero after each change.

**Acceptance Scenarios**:

1. **Given** the character select at 390×844 with some hero highlighted, **When** the screen becomes 844×390, then 640×250, then 390×844 again, **Then** after each change the whole select fits as in User Story 1, the same hero is highlighted, and no run has started.

---

### Edge Cases

- The screen is rotated while the Options screen is open over the select: when the player goes back, the select is laid out for the current screen size and fits.
- A finger is on a card while the screen rotates: that touch does not start a run (as today, a press from before a resize no longer matches the cards); a new tap works on the new layout.
- A tall desktop window or a phone in portrait: at 1280×720 and 390×844 the select looks as it does today (FR-003); other landscape sizes may change.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On every landscape screen (wider than tall) at least 250 px tall and at least 568 px wide, the whole character select MUST fit inside the visible screen with no page scroll: the title, the three hero cards, the hint and the Options button are each fully inside the screen and none of them overlaps another, and each card fully contains its hero square, name, weapon line and passive line, with no text cut off, hidden or shortened.
- **FR-002**: On those screens the cards MUST stay side by side in the order Dash, Brick, Orbit (as spec 003 sets for landscape), every text on the select MUST stay readable (at least 12 px), and every card and the Options button MUST stay a touch target of at least 44 × 44 px. Choosing a hero by tap, click, arrow keys or A/D with Enter or Space, and opening Options by tap, click or O, work exactly as specs 003 and 005 describe.
- **FR-003**: On desktop at 1280×720 and on a phone in portrait at 390×844, where the select already fits today, the select MUST look as it does in v0.6.0: the same positions and sizes of the title, cards, hint and Options button, and the same text sizes.
- **FR-004**: When the screen is resized or rotated while the character select is shown, or while Options is open over it, the select MUST lay itself out again for the new size by the same rules (FR-001 to FR-003) before the player can act on it, keeping the highlighted hero and never starting a run by itself.
- **FR-005**: In test mode, while the character select is the scene drawn on top (scene `title`), `window.__blocky.snapshot()` MUST also report the select's layout in CSS pixels: the screen width and height, the highlighted hero, and the rectangles of the title, the hint, the Options button, each hero card (with its hero kind) and each card's content (the smallest rectangle holding its hero square, name, weapon line and passive line). The field is absent or null on any other scene. Nothing else in the snapshot changes.

### Key Entities

- **Select layout**: the rectangles of the character select's title, hint, Options button and three hero cards, and of each card's content, for one screen size; the same screen size always gives the same layout.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 844×390, 667×375, 568×320 and 640×250 with touch, in test mode: every rectangle of the select layout lies inside the screen, no two of the title, hint, Options button and cards overlap, each card's content rectangle lies inside its card, and the page's scroll height and width equal the viewport; a screenshot at each size shows every card's name, weapon line and passive line in full. A tap on each card (one per page load) starts a run with that hero (snapshot hero kind), and a tap on Options shows scene `options`.
- **SC-002**: At 640×250 and 568×320 with the keyboard, the right arrow (or D) moves the highlight from Dash to Brick to Orbit and the left arrow (or A) back, as reported by the snapshot, Enter then starts a run with the highlighted hero, and O on a fresh select shows scene `options`.
- **SC-003**: At 1280×720 with the keyboard and at 390×844 with touch, the select has the same card rectangles and the same title, hint and Options positions as v0.6.0 in Web QA's Chromium, within 1 px (unit tests of the layout rules pin those numbers), and screenshots match v0.6.0 when compared by eye, and choosing each hero still starts a run with it.
- **SC-004**: Without reloading, resizing the viewport from 390×844 to 844×390, to 640×250 and back to 390×844 leaves the highlighted hero unchanged and the scene `title` after each step, and the checks of SC-001 pass at each landscape size; the unit tests of the layout rules also show every landscape size from 250 to 720 px tall at widths 568, 640, 844 and 1280 fitting as FR-001 requires.

## Assumptions

- The fix concerns only the character select (scene `title`); the level-up offer, the pause screen, Options and the results screen keep their own layouts (the results screen was already fitted to short landscape screens in #31).
- "Short landscape" means the viewport the browser gives the page, not the physical screen; Web QA checks it at fixed viewports, since the visible height of mobile browsers in landscape varies with their toolbars.
- The supported range is landscape screens at least 250 px tall and 568 px wide (the smallest phone widths in landscape); smaller screens are listed under Later.
- On short landscape screens the select may use less space between elements, smaller cards and smaller text than today (down to the 12 px floor), and may move the Options button beside the title or hint; the plan chooses how. The hint keeps its full text, so a keyboard player in a short window still sees the keys. The weapon and passive lines may wrap onto more lines, as they do today.
- The card text keeps the same wording from the central text module; no player-facing string is added or shortened.
- 44 × 44 px is the touch target floor, the common minimum for a thumb; today's cards and Options button are already larger and stay so on tall screens.
- The layout depends only on the screen size and the text as drawn (wrapping follows the device's font), so the same size always gives the same rectangles on a given device; this is a view rule and never enters the game core (constitution III).
- The test-mode layout field is read-only, like the rest of the snapshot, and its exact name and shape are fixed in the plan's debug API contract.

## Later

Not in this feature; neither built nor tested here.

- Landscape screens under 250 px tall or under 568 px wide, and portrait screens under 568 px tall.
- The pause screen at 640×280, where the hero square sits over the pause hint (owner's comment on #32), tracked in #50.
- The level-up offer cards and the Options screen on screens under 390 px tall, if they turn out not to fit; each gets its own issue when found in play.
- A scrolling or paged select for many more heroes.
