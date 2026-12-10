# Research: Touch joystick on either side

All decisions verified against `main` at 27b1f82. No NEEDS CLARIFICATION remained in the Technical Context.

## R1. Where the left-half rule lives

- **Decision**: remove `pointer.x >= screenWidth / 2` from `TouchJoystick.press` (`src/input/joystick.ts:40`) and the `screenWidth` parameter with it; `press(pointer)` takes a touch pointer whenever no other touch steers.
- **Rationale**: it is the only place the rule exists; the scene passes `this.scale.width` only for it (`GameScene.ts:1085`). Keeping an unused parameter invites a later half check to come back.
- **Alternatives considered**: keep the parameter for a future side setting (out of scope, spec Later); add a flag (YAGNI).

## R2. Pause button and overlays before the joystick

- **Decision**: keep `GameScene.onPointerDown` as it is: results screen, give-up confirmation, pause screen (a tap outside its buttons resumes and returns), offer screen, then the pause button (`wasTouch && pauseButtonShown() && pauseButtonContains(pointer)` → `pause()` and return), and only then `joystick.press`.
- **Rationale**: every screen of FR-005 returns before the joystick, and the pause button check runs before it, so a touch inside the 56×56 rectangle pauses and never steers (FR-002). The HUD bars and slots are drawings with no hit test, so a touch on them reaches the joystick, as the spec's clarification wants. `pauseButtonContains` measures half of `THUMB` around the button centre, which is the spec's rectangle; a touch just outside steers.
- **Alternatives considered**: a list of exclusion rectangles in the adapter (duplicates the scene's routing, and the pause button is the only exclusion).

## R3. Second finger on the pause button

- **Decision**: no change. `activePointers: 2` (`src/main.ts:53`) gives Phaser two touch pointers; a second finger's press goes through `onPointerDown`, hits the pause button check and `pause()` resets the joystick (`GameScene.ts:615` and `:626` area). Any other second touch reaches `joystick.press`, which returns false while one touch steers, and its moves and release are ignored by pointer id.
- **Rationale**: FR-002 and FR-003 already hold; the adapter's id checks are unit-tested (SC-001).

## R4. Snapshot field names

- **Decision**: `snapshot().joystick` is `{ baseX, baseY, knobX, knobY }` in CSS px (base centre where the thumb landed, knob centre), or null. It is the spec's FR-006 `{ x, y, knobX, knobY }` with the base named `baseX`, `baseY`, because every other `x`, `y` of the snapshot is a `Rect` top-left corner. SC-002 and SC-003's base checks read `baseX`, `baseY`.
- **Rationale**: the Code Reviewer's note on PR #106 (spec.md:93); a misread in Web QA would compare a centre with a corner.
- **Alternatives considered**: keep `x`, `y` with a doc comment (still easy to misread).

## R5. Drawn and reported from one rule

- **Decision**: `GameScene.joystickShown()` returns `joystick.active && !paused && state.phase !== 'over' && shownOffer === null`; `draw` uses it for the base and knob visibility (today's `steering`, `GameScene.ts:1614`), and `joystickView()` returns the four numbers when it is true and null otherwise. `GameSession` gains `joystickView(): JoystickSnapshot | null`; `createDebugApi` reports it only while scene `game` is on top, like `pause` and `offerScreen`.
- **Rationale**: the snapshot is "the joystick as drawn"; one rule keeps both in step, including on the give-up confirmation (paused) and results screens.

## R6. Wording outside specs

- **Decision**: update `README.md:22` ("touch anywhere on the screen and drag; a virtual joystick appears under your thumb and hides when you let go"), the adapter's class and `press` comments (`src/input/joystick.ts:15,36`), `src/ui/hudLayout.ts:51` and `src/scenes/GameScene.ts:1834-1835` ("out of the joystick's half" → the pause button is the only touch control of a running screen), the test title at `tests/input/joystick.test.ts:11`, and `CLAUDE.md`'s `snapshot()` paragraph (the `joystick` field and `specs/016-joystick-either-side/contracts/debug-api.md` in the contract list). Spec 001 stays as history.
- **Rationale**: the PR #106 and PR #107 reviews; FR-007.

## R7. README Roadmap

- **Decision**: the last slice moves "Steering with a touch on either side of the screen" from Next to Done (as "Steering with a touch anywhere on the screen, with either thumb.") and renumbers Next from #77.
- **Rationale**: the factory's queue rule: a delivered feature leaves Next.

## R8. Web QA touch input

- **Decision**: Chromium with `hasTouch: true` and a CDP session (`page.context().newCDPSession(page)`); held drags and the second finger use `Input.dispatchTouchEvent` with `type` `touchStart`, `touchMove` and `touchEnd` and explicit `touchPoints` (`{ x, y, id }`), keeping the first finger in the `touchPoints` of the second finger's events. Single taps may use `page.touchscreen.tap`. Mouse checks (SC-005) use `page.mouse`.
- **Rationale**: `page.touchscreen` has only `tap`; it cannot hold a drag or add a second finger. Phaser reads touch events as `wasTouch` pointers, so CDP touch reaches the same code a phone does.
- **Alternatives considered**: synthetic `TouchEvent` dispatch from `page.evaluate` (Phaser's touch manager may ignore untrusted events; CDP is closer to a device).

## R9. Hashes and balance

- **Decision**: nothing to re-pin and no `pnpm balance` table: no core file, balance constant or input command changes. The existing determinism, hash and bench tests must pass unchanged (SC-006).
