# Feature Specification: Pause screen on very small screens

**Feature Branch**: `dudusotero/spec-analyst-issue-99`

**Created**: 2026-12-21

**Status**: Draft

**Input**: GitHub issue #99, "Pause screen on very small screens after the pixel art (from PR #98 review)". The issue body is the source of truth: on short landscape screens smaller than the spec sizes (for example Brick at 568×320), the pause layout narrowed for the hero art drops the side-by-side frame, so the pause hint crosses the hero again (the #50 overlap) and the build list is cut, where the layout before the art kept both clear; and the build list is cut to "+n more" where the layout without the art showed it whole. This feature is a small layout fix of the pause screen and the give-up confirmation. Every number below was measured on `main` at 71d6343.

## Terms

- **Hero square**: the hero's square at the centre of the screen, as in spec 010 FR-006 (`snapshot().pause.hero`).
- **Hero art**: the box the hero's art takes on screen, taller than the square (spec 013 FR-005).
- **Layout without the art**: the same pause screen or confirmation laid out for the same screen size, hero square and build, but with no hero art box to keep clear. It is what `main` drew before spec 013, with today's columns, buttons and texts. It is the reference of this feature: in code, the existing calls `pauseLayout(…, art = null)` and `giveUpLayout(…, art = null)`, which skip every art rule.
- **Whole list**: every build item has its own row; no "+n more" row stands for any of them.
- **Builds**: "6 + 6" is 6 weapons and 6 passives; the "starting build" is the hero's own weapon alone.
- **Sweep**: every screen size with widths 320 to 640 px and heights 240 to 560 px in steps of 4 px, for each of Dash, Brick and Orbit, with the builds 1 + 0, 3 + 3, 6 + 3 and 6 + 6, laid out with the text sizes the unit tests of `tests/ui/pauseLayout.test.ts` use (pause hint 610 px wide in 16 px with lines of 20 px; confirmation heading 290 px wide at 32 px, confirmation hint 250 px wide).

## What main does today (measured)

- **Sweep, pause hint**: the pause hint crosses the hero square while the layout without the art keeps it clear at 185 sizes with Brick, 100 with Dash and 129 with Orbit, in every build (widths 544 to 576, heights 280 to 368). The art narrows the left half of the side-by-side frame until its buttons are narrower than their labels, so the screen falls back to the centred frame, whose hint crosses the hero square.
- **Sweep, confirmation**: its heading or hint crosses the hero square while the layout without the art keeps them clear at 155 sizes with Brick, 89 with Dash and 108 with Orbit (widths 544 to 572, heights 240 to 324), for the same reason.
- **Sweep, list shorter while the art could stay clear**: 3,336 layouts at 575 sizes (widths 544 to 640, heights 280 to 368) show fewer rows than the layout without the art although that layout keeps the buttons and rows clear of the art. 178 of them (widths 544 to 568, heights 280 to 288) show no row and no "+n more" row at all, as do 26 starting-build layouts at the same sizes whose layout without the art puts its one row over the art.
- **Sweep, list cut where it was whole**: 6,133 layouts at 1,200 sizes cut a list that the layout without the art shows whole. In 3,322 of them the layout without the art crosses the hero art: its buttons in 3,296 (centred frame, widths 400 to 580, heights 368 to 420), its one row in 26 (starting build, widths 544 to 568, heights 280 to 288).
- **Production build** (Chromium on Windows, `?debug=1` with a 6 + 6 build unless named):

  | Size | Hero | Pause screen on main | Layout without the art (sweep) |
  |---|---|---|---|
  | 568×320 | Brick | centred frame, pause hint over the hero square, 4 rows drawn; starting build: hint over the hero square; confirmation: hint over the hero square | side-by-side frame, 12 rows, hint left of the hero |
  | 568×320 | Dash | side-by-side frame, 7 rows | 12 rows |
  | 568×320 | Orbit | side-by-side frame, 6 rows | 12 rows |
  | 640×280 | Brick, Dash, Orbit | side-by-side frame, 5 rows | 9 rows and "+3 more" |
  | 480×400 | Brick, Dash | centred frame, buttons under the art, 8 rows | 12 rows, buttons over the art |
  | 412×416 | Brick | centred frame, buttons under the art, 8 rows | 12 rows, buttons over the art |

- **Already fine on main**: 1280×720, 390×844, 844×390, 640×360 and 375×548 show 12 rows with the hint clear of the hero square for every hero in the production build. The issue's portrait note (375×548, an iPhone SE 2/3 Safari viewport) was fixed by spec 018 slice 4 (PR #130), which moves the buttons beside the art.

## Changes to earlier specs

Everything not named here stays as written.

- **Spec 013 FR-005** (the pause screen keeps the hero art clear so the hero stays in sight): it now yields to this feature's FR-001 to FR-004 where they cannot all hold together (FR-005 here). At every size where main keeps the art clear with the whole list and the hint clear of the hero square, nothing changes (FR-006). PR #130's fallback that moves the buttons under the art yields the same way.
- **Spec 010 FR-006** (the pause hint and the confirmation's heading and hint never overlap the hero square): it applied at the Web QA sizes; it now also holds at every size where the layout without the art keeps them clear (FR-001, FR-002). Spec 010 research R5 already allows the buttons and the list panel to cover the hero square.

## Clarifications

### Session 2026-12-21

- Q: When the hint, the whole list and an art-free placement of the buttons cannot all hold, which wins? → A: First the pause hint and the confirmation's heading and hint stay off the hero square (spec 010, #50); then the list keeps the rows the layout without the art shows; then the buttons and rows keep clear of the art (spec 013 FR-005). Spec 010 research R5 already lets the buttons cover the hero square, and the hero shows again when the run resumes (FR-005). (auto-answered by agent)
- Q: Which sizes count as "very small screens"? → A: The sweep's range (320 to 640 by 240 to 560) is where the problem was measured and where the tests check it; the rules themselves hold at every size, and sizes that already work stay as they are (FR-006). (auto-answered by agent)
- Q: Does this feature also fix lists that are cut with and without the art, such as 320×460? → A: No. There the cause is the width of the list's columns (spec 018), not the art; it goes under Later. (auto-answered by agent)
- Q: Do the co-op screens drawn like the confirmation (a friend's pause, rejoining, waiting for a player) follow FR-002 too? → A: Yes; they share the confirmation's layout with their own texts, so FR-002 holds for them as well. Web QA checks only the solo confirmation (SC-005), and the pure test checks the layout itself. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The pause hint stays off the hero on a short landscape phone (Priority: P1)

A player on a small phone held sideways (568×320, the size of an iPhone SE of the first generation in a full-screen web app) pauses a run as Brick. The pause hint and the buttons sit in the left half, the list in the right half, and the hero stays visible between them, as spec 010 fixed for #50. The same holds on the give-up confirmation.

**Why this priority**: the hint over the hero is the overlap spec 010 removed (#50), back on a real phone size since the pixel art.

**Independent Test**: lay the pause screen and the confirmation out at 568×320 with Brick, with the starting build and with 6 + 6, and check that the pause hint and the confirmation's heading and hint do not overlap the hero square.

**Acceptance Scenarios**:

1. **Given** a run as Brick at 568×320 with the starting build, **When** the player pauses, **Then** the pause hint does not overlap the hero square.
2. **Given** a run as Brick at 568×320 with a 6 + 6 build, **When** the player pauses, **Then** the pause hint does not overlap the hero square and all 12 build rows are drawn.
3. **Given** the pause screen of scenario 2, **When** the player presses Q, **Then** the confirmation's heading and hint do not overlap the hero square.

---

### User Story 2 - The whole build list shows on small screens (Priority: P2)

A player with a full build pauses on a small screen to read their build and fusion partners. Where the screen has room for every row once the art is not counted, every row shows; where it does not, the list shows at least as many rows as it did before the art.

**Why this priority**: the list is what the player pauses to read; the art cut it at sizes where it used to fit.

**Independent Test**: lay the pause screen out with a 6 + 6 build at 568×320 (Dash and Orbit), 640×280, 480×400 and 412×416 and count the rows drawn.

**Acceptance Scenarios**:

1. **Given** a 6 + 6 build as Dash or as Orbit at 568×320, **When** the player pauses, **Then** all 12 rows are drawn.
2. **Given** a 6 + 6 build at 640×280 with any hero, **When** the player pauses, **Then** at least 9 rows are drawn, with the rest counted in "+n more" rows.
3. **Given** a 6 + 6 build as Brick at 480×400 or at 412×416, **When** the player pauses, **Then** all 12 rows are drawn and the pause hint does not overlap the hero square.

---

### Edge Cases

- A phone turned between portrait and landscape while paused lays the screen out again for the new size (as today); each size follows the rules of this spec.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Pause hint**: for every screen size, hero and build where the layout without the art keeps the pause hint clear of the hero square, the pause screen MUST keep it clear too. The hint and the left half of the side-by-side frame MAY reach into the hero art beyond the hero square to do so.
- **FR-002**: **Confirmation**: for every screen size and hero where the confirmation laid out without the art keeps its heading and hint clear of the hero square, the confirmation MUST keep them clear too, under the same allowance as FR-001. The co-op screens drawn like the confirmation (a friend's pause, rejoining, waiting for a player) follow the same rule with their own texts.
- **FR-003**: **Whole list**: for every screen size, hero and build where the layout without the art shows the whole list, the pause screen MUST show the whole list.
- **FR-004**: **No shorter list where the art can stay clear**: for every screen size, hero and build where the layout without the art keeps its buttons and list rows clear of the hero art, the pause screen MUST draw at least as many list rows as that layout.
- **FR-005**: **Order when not everything fits**: FR-001 and FR-002 come first, then FR-003 and FR-004, then spec 013 FR-005 (buttons and list rows clear of the hero art). The buttons MAY cross the hero art only at a size where keeping them clear of it would cut a list that FR-003 requires whole; list rows MUST stay clear of the hero art.
- **FR-006**: **Everything else unchanged**: at every size, hero and build where main's pause screen already shows the whole list with the pause hint clear of the hero square, and where main's confirmation already keeps its heading and hint clear of it, the layout (frame, label, hint, buttons, font size and rows) MUST stay exactly as on main. Every fit rule of spec 010 FR-006 and spec 013 FR-005 that main meets at a size (every element inside the screen and clear of the HUD, no two overlapping, buttons at least 44 × 44 px and wide enough for their labels, text at least 12 px, hints with their full wording) MUST still hold there. The change is view only: no texts, font sizes, run rules, run state or debug fields change.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the sweep, a pure layout test finds 0 layouts where the pause hint crosses the hero square while the layout without the art keeps it clear (main: 185 sizes with Brick, 100 with Dash, 129 with Orbit, each in all 4 builds), and 0 sizes where the confirmation's heading or hint crosses the hero square while its layout without the art keeps them clear (main: 155, 89 and 108).
- **SC-002**: In the sweep, a pure layout test finds 0 layouts that cut a list the layout without the art shows whole (main: 6,133), 0 layouts that draw fewer rows than the layout without the art while that layout keeps its buttons and rows clear of the art (main: 3,336), and 0 layouts whose list rows cross the hero art.
- **SC-003**: A pure layout test at the sizes of the user stories gives: 568×320 with Brick, starting build and 6 + 6, the pause hint and the confirmation's heading and hint clear of the hero square and, with 6 + 6, 12 rows; 568×320 with Dash and with Orbit, 6 + 6, 12 rows; 640×280 with each hero, 6 + 6, at least 9 rows; 480×400 and 412×416 with Brick, 6 + 6, 12 rows (main: 4, 7, 6, 5, 8 and 8 rows).
- **SC-004**: A pure layout test at 1280×720, 390×844, 844×390, 667×375, 375×667, 375×548 and 360×640, for each hero with the starting build and with 6 + 6, gives the same pause screen and confirmation as main, value for value, with values recorded from main before the change; the existing tests of `tests/ui/pauseLayout.test.ts` keep passing, except the 568×320 entry of its list of sizes that cut a full build, which this spec makes whole (SC-003).
- **SC-005**: Web QA on the production build with Playwright (Chromium, `?debug=1&build=…` giving 6 + 6, hero picked on the select, the pause screen opened with P) reads `snapshot().pause` and finds: at 568×320 with Brick, `hint` not overlapping `hero`, 12 `rows`, and after Q the `label` and `hint` of the confirmation not overlapping `hero`, and with the starting build `hint` not overlapping `hero`; at 568×320 with Dash and with Orbit, 12 `rows`; at 640×280 with Brick, at least 9 `rows`; at 480×400 with Brick, 12 `rows`. A screenshot of each shows no element over another, apart from buttons over the hero at 480×400 (FR-005), and the console shows no error.
- **SC-006**: Web QA at 1280×720 with the keyboard and at 390×844 with touch, as Brick with 6 + 6, finds the pause screen as on main: 12 `rows`; at 1280×720 the buttons in one row at y 242 and the list at x 508, y 398, 264 × 248; at 390×844 Options at (27, 452), Mute at (203, 452), Give up at (115, 524) and the list at x 81, y 592, 228 × 224.

## Assumptions

- The reference for "where it used to fit" is the layout without the art, computed with today's columns, buttons and texts. The issue compared with main before PR #98, whose list columns were narrower (spec 018 widened them for fusion partners), so the issue's own ranges (widths 544 to 620, heights 248 to 356; portrait heights 440 to 560) differ from the measured ones above; the measured ones are used.
- The sweep uses the unit tests' text sizes, which are a little larger than the drawn ones (the pause hint is drawn 546 px wide in lines of 18 px in Chromium on Windows), so the drawn ranges differ slightly from the sweep's. Every size in the acceptance scenarios and in SC-005 was checked in the production build of main. One size goes the other way: at 640×360 the sweep's larger hint takes the side-by-side frame and cuts a 6 + 6 list (7 rows with Brick, 8 with Orbit), while the production build draws all 12 rows in the centred frame; SC-004 therefore leaves 640×360 out.
- At sizes such as 480×400 and 412×416 no measured placement keeps the buttons off the hero art and the whole list on screen, so the whole list wins and the buttons cover the hero while paused (FR-005), as spec 010 research R5 allowed before spec 013. These sizes are windows rather than phones; the hero is visible again as soon as the run resumes.
- The hero square and art sizes, the list's columns and text sizes, the narrowest button allowed (112 px, which holds "Sound: Off") and the pause hint's wording stay as they are. The feature changes no run rule, so co-op runs are unaffected and the pause screens of a room follow the same layout.
- Web QA plays one run per scenario once (constitution VI).

## Later

- Lists cut both with and without the art, such as 320×460 (6 rows drawn for every hero in the production build): two list columns in 12 px need 328 px and a 320 px wide screen has 288, so the list falls back to one column. That comes from the column widths of spec 018, not from the art.
- The pause hint over the hero square both with and without the art, at the smallest landscape sizes such as 480×320 (every hero): the centred frame's hint and a left half too narrow for the side-by-side frame, not the art.
- Layouts that draw no list row and no "+n more" row at all, with and without the art, at very small sizes (16,356 layouts of the sweep, heights up to 380 px).
