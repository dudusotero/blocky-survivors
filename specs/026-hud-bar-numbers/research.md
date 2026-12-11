# Research: Numbers on the health and experience bars

Checked against `main` at 3e7fc44 and the spec review of PR #184 (review 6303253663 and its inline comments). Nothing was left as NEEDS CLARIFICATION.

## R1. Bar heights and the HUD shift live in `hudLayout`

- **Decision**: `HEALTH_BAR_HEIGHT` becomes 16 and `XP_BAR_HEIGHT` 14 in `src/ui/hudLayout.ts`; everything below them already follows from those constants (`xpY`, `levelY`, `buildSlots(top)`), so the health bar lands at y 20 to 36, the experience bar at 40 to 54, the level label at 58 to 78 and the slots at 82 to 182. Two new exported constants, `LEVEL_BOTTOM` (78) and `SLOTS_BOTTOM` (182), are computed in `hudLayout.ts` from the same constants, and the doc comment of `buildSlots` gives the new y range.
- **Rationale**: one source of truth; the timer and pause button do not read the bar heights, so they do not move (FR-003).
- **Alternatives considered**: changing only the numbers in each file (rejected: the review found two copies already drifted from the layout, see R2).

## R2. The boss bar and the pause screen read the HUD's bottoms

- **Decision**: `src/ui/bossHudLayout.ts` (its local `SLOTS_BOTTOM = 172`) and `src/ui/pauseLayout.ts` (its local `LEVEL_BOTTOM = 68`) drop their hard-coded values and import `SLOTS_BOTTOM` and `LEVEL_BOTTOM` from `hudLayout.ts`. The boss name under the slots goes to y 190 and its bar to y 206 to 216; the pause screen's and give-up confirmation's side-by-side label moves 10 px down.
- **Rationale**: the review (inline note on `bossHudLayout`) showed that leaving 172 puts the boss name at y 180, across the second row's slot labels (168 to 182) at 390×844 and 375×548. FR-004 requires both to follow.
- **Check**: at 640×280 the side-by-side pause buttons end at y 262 against the 264 px limit (spec Assumptions; confirmed by the review), so the existing `pauseLayout` tests keep `sideBySide` at 640×280 and 600×300. `tests/ui/bossHudLayout.test.ts:122` compares with 172; it becomes `SLOTS_BOTTOM` (182).
- **Known side effect (not a requirement)**: landscape screens 268 to 277 px tall at 640 to 667 px wide, and 248 to 257 px tall at 740 px wide and wider, lose the side-by-side pause arrangement (review notes on PR #189 at `hudLayout.ts:36`, against `pauseLayout`'s check that the side-by-side buttons end above `height - HUD_MARGIN`), and the centred frame they fall back to does not fit there: its hint can cross the hero square and art, and the build list can show 0 rows with no "+n more" row (for example 640×272 with a 6+6 build, 844×252). None of the five supported sizes is affected (640×280 stays side by side; 844×390, 667×375, 568×320, 360×640 and 390×844 are unaffected too), so nothing is built for it.

## R3. Format functions in `src/ui/text.ts`

- **Decision**: `healthBarText(health: number, max: number): string` returns `` `${Math.ceil(health)} / ${max}` `` and `xpBarText(xp: number, level: number): string` returns `` `${Math.floor(xp)} / ${xpToNext(level)}` ``, with `xpToNext` imported from `src/core/stats.ts` (text.ts already imports from the core). The scene passes `player.health` and `maxHealth(player)`.
- **Rationale**: FR-001 and SC-001; `maxHealth` is a sum of whole numbers (hero base plus 20 per Sturdy Frame level), so it needs no rounding; `Math.ceil`/`Math.floor` are fine outside `src/core/`. Template literals give digits without separators (no `toLocaleString`).
- **Alternatives considered**: a single `barText(current, max)` with the rounding chosen by the caller (rejected: the rounding rule is the point of the requirement and belongs in the tested function).

## R4. Drawing the numbers

- **Decision**: `GameScene.createInterface` adds two `Phaser.GameObjects.Text` objects, `healthText` and `xpText`, right after the bar fills in the UI camera's list (so above the fills), styled with the scene's `style()` helper in bold at 14 and 12 px, `color: TEXT_STYLE.color`, `stroke: '#0b0c10'` (from `UI_COLORS.overlay`) and `strokeThickness: 3`, origin 0.5. `layout()` puts each at its bar's centre (`x + width / 2`, `y + height / 2`: 136, 28 and 136, 47 at every size, whole pixels). `drawInterface()` calls `setText(healthBarText(...))` and `setText(xpBarText(...))` next to the fills; the font sizes are named constants (`HEALTH_TEXT_SIZE = 14`, `XP_TEXT_SIZE = 12`) exported from `hudLayout.ts` so the layout test can check "bar at least 2 px taller than its font".
- **Redraw only on change**: Phaser 4's `Text.setText` returns early when the string is unchanged (`node_modules/phaser/src/gameobjects/text/Text.js:651`), so calling it every frame re-renders the texture only when the number changes; the scene keeps no extra cache (FR-002, constitution VII).
- **Text box size**: Phaser adds `strokeThickness` to the line height (`GetTextSize.js:74`), so the boxes are about 19 and 18 px tall (review measurement in Chromium). Centred, they reach about 2 px into the 4 px gaps: health box about 18.5 to 37.5, experience box about 38 to 56. The boxes stay clear of each other and of the level label (58); only the digits (about 10 and 9 px tall) sit inside the bars. No test checks that the text box lies inside its bar, since that would fail on a correct build.
- **Flash**: the flash only changes `healthFill`'s color; the numbers are separate objects with their dark outline, so they stay readable on the white fill (spec Edge Cases).
- **Co-op**: the scene already draws only `state.players[this.localId]`; a down hero has health 0 and shows `0 / max`.

## R5. Test mode

- **Decision**: `GameSession` (the interface the debug API reads in `GameScene.ts`) gains `hudBars(): HudBarsSnapshot`, returning the drawn strings (`healthText.text`, `xpText.text`), the font sizes and the bar rectangles from `hudLayout(this.scale.width, this.scale.height)`. `src/debug/api.ts` adds `hudBars` to `DebugSnapshot`, read only when scene `game` is on top (else null), frozen like `bossHud`; and each `run.players[i]` gains `maxHealth: maxHealth(p)` next to `xpToNext`. Contract in [contracts/debug-api.md](./contracts/debug-api.md).
- **Rationale**: FR-006; reading the strings from the Text objects proves what is drawn, not what would be computed.

## R6. Web QA seed for the Sturdy Frame pick

- **Decision**: Web QA plays the Sturdy Frame scenario (US1 AS3, SC-003) on `seed=1` as the spec writes it, which ends in the spec's `?debug=1&seed=1&build=sturdyFrame:1` fallback, and also on `?debug=1&seed=2` to see a pick in the middle of a run. Both were checked with a probe of the core on 3e7fc44, matching the review. With Dash standing still (as `step()` plays), the review's Node run of the real core gives: first gem at tick 997, first contact damage at tick 1794, the level-2 offer at tick 1887 holding `[bolt:2, spareParts:1, sturdyFrame:1]`; after picking Sturdy Frame the bars read `531 / 620` and `0 / 9`. With `seed=1` Sturdy Frame is never offered before Dash dies at level 4 (tick 8397), so that seed would always take the `?build=sturdyFrame:1` fallback.
- **How it fits the spec**: the spec's scenarios name `seed=1` and allow the fallback "if no offer holds Sturdy Frame by level 6". The quickstart plays every scenario on `seed=1` as written (B1 to B5, with the fallback reading `620 / 620` at tick 0, reported as taken) and adds the `seed=2` pick (B6) as an extra check, so the acceptance scenario is met to the letter and the issue's case (the maximum growing mid-run) is still seen. The spec wording stays as merged (wording-only changes go in the next PR that touches spec.md, constitution VI).

## R7. Docs

- **Decision**: the last slice updates `README.md` (how to play: the bars show their numbers, around line 19; Roadmap: #170 moves from Next to Done, around line 108) and the debug list in `CLAUDE.md` (`hudBars`, `run.players[i].maxHealth`, the contract path).
- **Rationale**: review note on the README; factory rule that the last slice of a feature updates how to play and the Roadmap.
