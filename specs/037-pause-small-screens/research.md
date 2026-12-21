# Research: Pause screen on very small screens

All numbers come from the spec's sweep (widths 320 to 640, heights 240 to 560 in steps of 4, Dash, Brick and Orbit, builds 1 + 0, 3 + 3, 6 + 3 and 6 + 6, the unit tests' text sizes), run on `main` at b8e8291 and on the prototype of this plan. On `main` the sweep reproduces every count of the spec and of the PR #250 review: hint 185 / 100 / 129, confirmation 155 / 89 / 108, 3,336 shorter lists at 575 sizes, 6,133 cut lists (3,322 of them with a reference that crosses the art), 178 + 26 layouts with no row at all.

## R1. The reference and the order of the fallbacks

**Decision**: the layout without the art is the existing call with `art = null` (`pauseLayout(…, null)`, `giveUpLayout(…, null)`), which skips every art rule (`flankArt`, `clearTop`, the narrowed left half). `pauseLayout` with an art computes `main`'s layout first and returns it when it *keeps* the reference: its hint is clear of the hero square wherever the reference's is (FR-001); it shows every row wherever the reference does (FR-003); it shows at least as many rows as the reference wherever the reference keeps its buttons and list boxes clear of the art (FR-004); its list boxes are clear of the art (FR-005). Otherwise it tries `reach`, then `cross` ([data-model.md](./data-model.md)), and returns the first that keeps the reference; `reach` if none does (none in the sweep).

**Rationale**: returning `main` whenever it already meets the rules gives FR-006 by construction: in the sweep 7,235 pause layouts change, none of them one where `main` showed the whole list with the hint clear. The fallbacks loosen the art rules one step at a time, which is FR-005's order: the hint first, then the list, then the art.

**PR #130's fallback**: `flankArt` splits a row of buttons around the art and, when the split buttons would be narrower than their labels, moves the buttons under the art (spec 018 slice 4). `cross` drops both where `main` and `reach` cut a list the reference shows whole, as FR-005 allows; this is the spec's 480×400 and 412×416 case (buttons over the hero while paused).

**FR-005's "only" and FR-001's allowance**: FR-005 puts FR-001 and FR-002 first, so the left half of the side-by-side frame, which holds the Options and Mute buttons, may reach into the art when the hint needs it; that is `reach`. In the sweep its buttons never cross the art (they sit under the hint, below the art on these short screens), so the buttons cross the art only in `cross`, and there exactly where the reference shows the whole list with the same buttons: 3,296 centred-frame layouts, widths 400 to 580, heights 368 to 420, the set the review counted.

**Alternatives considered**: returning the reference whenever `main` fails (simplest, but it puts the buttons over the art in layouts where `reach` keeps them clear, and its one row crosses the art in 26 starting-build layouts, against FR-005); a new search over button and list placements (more code for no measured gain: the three modes reach 0 on every check).

## R2. Why `main` cuts lists it need not cut

**Decision**: in the side-by-side frame's cut path, `reach` and `cross` move the list under the art only when the block actually drawn would cross it. `main` tests the pair of columns even when it then draws one column (the pair is wider than the right half), and the pair, centred on the right half, starts left of the middle and crosses the art, so the list goes under the art and loses rows. At 568×320 with Dash `main` draws 7 rows from y 184; the single column at x 324 is right of the art (which ends at x 292), so `reach` draws all 12 from y 112.

The left half of the side-by-side frame ends `HUD_MARGIN` before the art in `main`; when that leaves the Options and Mute buttons narrower than "Sound: Off" (112 px), `main` gives up the side-by-side frame and its centred hint crosses the hero square (568×320 with Brick). `reach` ends the left half at the art or at 272 px (two 112 px buttons, the gap and the margins), whichever is further right, never past the middle. The hint then reaches into the art beyond the square, which FR-001 allows; at the spec's sizes it stays clear of the hero square.

**Rationale**: these two rules account for every pause case of the sweep except the 3,296 where only `cross` keeps the list whole.

## R3. The confirmation

**Decision**: `giveUpLayout` returns `main`'s layout unless its heading or hint crosses the hero square while the reference keeps them clear; then it lays the confirmation out with the `reach` left half. In that left half the hint starts 8 px under the heading's box at every heading size (`tight`), as it does under the 32 px heading.

**Rationale**: with the `reach` left half alone, 15 sizes of the sweep (height 240, widths 544 to 564) would put the two-line hint 2 px into the buttons, which `main` keeps apart there (a fit rule FR-006 keeps); the reference itself overlaps them there. The tight hint gains 4 px under the 24 px heading and keeps both rules. `main`'s confirmation is unchanged wherever its heading and hint are clear (FR-006): 352 confirmation layouts of the sweep change, all of them ones where `main` crossed the hero square. The co-op screens that share the layout (a friend's pause, rejoining, waiting) follow the same code with their own texts.

**Pre-existing, unchanged**: `main`'s centred confirmation puts its buttons over the art at many sizes; FR-006 keeps those layouts as they are and the spec does not ask otherwise.

## R4. Tests and the record of `main`

**Decision**: SC-004's values are `main`'s layouts at its 7 sizes, 3 heroes, the starting build and 6 + 6 (pause) and the confirmation, written to `tests/ui/pauseLayout.main.json` by running `main`'s code at b8e8291 before the change; the test compares value for value. The sweep test computes the reference with `art = null`, as the code does, and checks SC-001 (with the solo texts and the co-op rejoining texts for the confirmation), SC-002 and the button floor (plan, review notes); the user-story sizes have one test per acceptance scenario. The fit rules of FR-006 were checked once with `main`'s code beside the prototype: no layout the change touches breaks a fit rule (on screen, clear of the HUD, apart, buttons at least 112 × 44 px) that `main`'s layout meets at the same size, hero and build.

**Rationale**: a fixture recorded before the change is the only way to compare with `main` once `main`'s code is gone; the sweep is the spec's own measure.
