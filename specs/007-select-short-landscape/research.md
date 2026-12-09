# Research: Hero select cards fit short landscape screens

Decisions for [plan.md](./plan.md). Numbers come from the current code (`src/scenes/TitleScene.ts`, `src/ui/offerLayout.ts`, `src/ui/optionsLayout.ts`) and from the Code Reviewer's measurements on PR #49 (Chromium, production build, Segoe UI as `system-ui`).

## R1. Why the select overflows today

**Finding**: the select reuses the level-up offer's `offerCards`, which gives side-by-side cards a height of `min(140, height − 32 − 128)` (64 px reserved above and below for the title and hint). At 640×250 that is 90 px; at 568×320 it is 140 px, but the cards are only 168 px wide, so Brick's weapon wraps to three lines in the 140 px text column. The card content needs 14 (padding) + 40 (hero box) + 6 + weapon lines + 3 + passive lines + 14 (padding): 128 px when the weapon takes two lines and the passive one, 145 px when both take two (Orbit at 667×375). So the content spills from the card from about 375 px tall down, and at 250 px the card itself is too short. The hint and Options button then sit on or under the cards, or off the bottom.

**Decision**: the select gets its own pure layout module, `src/ui/selectLayout.ts`; `offerCards` stays as it is, so the level-up offer is untouched (out of scope).

## R2. Two layouts, chosen by fit

**Decision**: `selectLayout(width, height, measure)` builds the **regular** layout first: exactly today's rules (offer cards, card padding 14, 40 px hero box, text 20/14/14, hint 16, title 28 to 48 shrinking beside a corner Options button, `selectOptionsButton`). It is used when the screen is portrait (taller than wide, unchanged; short portrait is under Later) or when it **fits** by the shared predicate `selectFits` (every rectangle inside the screen, title, hint, Options and cards pairwise apart, each card's content inside its card). Otherwise, on a landscape screen, the **compact** layout (R3) is used.

**Rationale**: FR-003 pins 1280×720 and 390×844 to v0.6.0; moving today's rules into a pure function unchanged and keeping them wherever they already fit makes that true by construction (both sizes fit today, with about 12 px of card slack at 1280×720). The same predicate is used by the layout and by the unit tests, so "fits" has one meaning.

**Alternatives considered**: a height threshold (compact under 400 px tall) — rejected: the regular card content also overflows on narrow landscape screens that are tall enough (568×420: Brick's weapon wraps to three lines in a 140 px wide text column), so no single height decides; changing `offerCards` — rejected, it also lays out the level-up offer, which this feature must not change.

## R3. Compact layout (short landscape)

**Decision** (all values in CSS px):

- Options button in the top-right corner, as on short screens today: 140 × 44 at (width − 16 − 140, 16). 44 is the spec's touch floor (FR-002).
- Title in the band beside it: vertically centred on the button, horizontally centred in the span left of it (`selectTitleSpan`, feature #14), bold, starting at 28 px and shrinking by 2 px until it fits the span (never under 16 px).
- Cards side by side in the order Dash, Brick, Orbit, with 16 px side margins and 12 px gaps: width `min(280, floor((width − 32 − 24) / 3))`, height `min(140, free)` where free is the height between 68 (band bottom + 8) and `height − 8`, minus a 6 px gap and the hint's height; the block of cards, gap and hint is centred vertically in that space.
- Inside a card: 8 px padding; the hero square centred in a 57 × 57 box at the top left (R4); the name to its right, vertically centred on that box; the weapon line 4 px under the box, then the passive line 3 px under it, both wrapped to the card's inner width.
- Text steps: card lines and hint at `s` px, names at `s + 4` px bold, for `s` = 14, then 13, then 12; the largest step where every card's content fits is used (12 px if none, which only happens below the supported range, under Later). The Options label stays 20 px bold.
- The hint keeps its full text and is centred with a wrap width of `width − 32`.
- Implementation note: a card may grow past 140 px, up to the free height, when its content needs more (a narrow screen with a wide device font: at 568×250 the wide text model needs about 150 px for Brick at 12 px, and the free height is 152 px). With the 140 px cap that size did not fit; with Segoe UI in Chromium the cards are 140 to 144 px tall at the QA sizes.

**Rationale**: freeing the 64 + 64 px that `offerCards` reserves, moving the Options button and title into one 44 px band and tightening padding leaves 140 to 152 px of card height at 250 px tall. The tallest card content needs about 126 to 143 px at 12 px with a wide font (R5), and less with Segoe UI or at larger steps. The reviewer's prototype needed 111 to 128 of 158 px at 640×250 with 14 px text, in line with this.

**Alternatives considered**: two rows or a scrolling strip (rejected by the spec's clarification); scaling the hero squares down (sizes belong to the asset manifest, constitution II and `src/render/`); moving Options under the hint (the corner keeps today's short-screen position, which players and the pause button already use).

## R4. Spinning hero squares (review note 2)

**Finding**: each hero square spins forever (`TitleScene.ts`, tween `angle: 360`, `repeat: -1`), so its drawn bounds change every frame: Brick's 40 px square covers up to 40·√2 ≈ 56.6 px at 45°.

**Decision**: a card's hero square is measured by its **sweep box**, the square of side `ceil(40 × √2) = 57` (the largest hero's side times √2) centred on the square's centre, the area the square covers at any angle. "The card fully contains its hero square" (FR-001) means the card contains the sweep box, and the FR-005 content rectangle uses the sweep box, never the frame's rotated bounds, so the snapshot is the same at every moment. In the regular layout the sweep box extends 8.3 px beyond today's 40 px hero box into the 14 px padding, so it stays inside the card; in the compact layout the box is reserved explicitly (R3).

## R5. Text depends on the device font (review notes 3 and 4)

**Finding**: wrapping depends on the `system-ui` font (Segoe UI in Web QA's Chromium, SF on iOS, Roboto on Android). The longest card line (Brick's weapon) is 241 px at 12 px in Chromium (about 0.47 em per character); unit tests run without a canvas.

**Decision**: the layout takes a `measure(text, size, bold, wrapWidth)` function returning the drawn text's width and height. The scene passes one backed by a hidden Phaser text object, so the real layout follows the text as drawn (spec Assumption reworded accordingly). Unit tests pass a word-wrapping text model with a fixed width per character and line height: a **calibrated** model (0.5 em per character, 0.55 em bold, line height 1.25 em, slightly wider than Segoe UI) and a **wide** model (0.6 em, 0.66 em bold, line height 1.3 em, about 25 % wider than Segoe UI, covering SF and Roboto). The SC-004 grid must fit with both models, so a wider device font still fits. The v0.6.0 pin of SC-003 uses the calibrated model (with it, the 16 px hint is one line at 1280 and two at 390, as in Chromium).

SC-003 compares Web QA's Chromium values with the v0.6.0 rule values within 1 px (the title and the hint's height come from measured text), and screenshots with the v0.6.0 build by eye, since the spinning squares rule out a pixel-exact match (spec SC-003 reworded).

## R6. Test-mode layout field

**Decision**: `snapshot().select`, an object while scene `title` is on top and `null` otherwise ([contracts/debug-api.md](./contracts/debug-api.md)). The scene builds it after each layout and each highlight change from the drawn objects: card rectangles from the layout, title and hint rectangles from the text objects' bounds, the Options rectangle from the layout, content rectangles as the union of the sweep box and the name, weapon and passive bounds. `createDebugApi` gets an optional getter for it (default `() => null`), so existing tests keep their calls. The game uses `Phaser.Scale.RESIZE` with no zoom (`src/main.ts`), so game units are CSS px.

## R7. Resize and rotation

**Finding**: the select already re-runs its layout on every `RESIZE` event, also while Options is open over it, and clears a pending press there (`TitleScene.ts`). The highlight is scene state and is not touched by the layout.

**Decision**: no change beyond calling the new layout from that listener; FR-004 and the edge cases hold as today. Each layout also refreshes the snapshot field.

## R8. Text floor and readability

**Decision**: every text on the select is at least 12 px (compact steps stop at 12; the title stops at 16). The reviewer noted the canvas is not DPR-scaled, so 12 px looks soft on a 3× phone; the step order (14, 13, 12) keeps the larger sizes wherever they fit, which is every supported size wider than about 640 px at 250 px tall with Segoe UI.
