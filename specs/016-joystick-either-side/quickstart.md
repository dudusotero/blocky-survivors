# Quickstart: Touch joystick on either side

How to verify the feature end to end. Field shapes are in [contracts/debug-api.md](./contracts/debug-api.md).

## Prerequisites

```sh
pnpm install
pnpm exec playwright install chromium webkit   # once per machine
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview                                    # http://localhost:4173
```

## Unit checks (SC-001, SC-006)

- `pnpm test -- tests/input/joystick.test.ts`: on a 390 px wide screen a touch at x = 300, at x = 389 and at x = 100 is taken with the base under it; a mouse pointer at any x is not; a second touch while one steers is not taken and its moves and release change neither the base, the knob nor the command.
- `pnpm test -- tests/debug/api.test.ts`: `snapshot().joystick` is null off scene `game` and while the session reports none, and the session's values otherwise, frozen.
- The full `pnpm test` passes with the determinism, hash and bench tests unchanged.

## Touch input in Playwright (Chromium)

`page.touchscreen` only taps. Held drags and a second finger go through the Chrome DevTools Protocol:

```ts
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
// Thumb down, drag, hold: touchStart [{x:290,y:600,id:1}], touchMove [{x:330,y:600,id:1}], [{x:370,y:600,id:1}], then wait.
// Second finger while the thumb holds: touchStart [{x:370,y:600,id:1},{x:346,y:44,id:2}] (every event lists all fingers still down).
// Lift only the second finger: touchEnd [{x:346,y:44,id:2}] (touchEnd lists the points that lift; a touchMove that leaves a point out does not lift it in Chromium).
// Lift the thumb: touchEnd [{x:370,y:600,id:1}].
```

Pick the hero with a tap on its card (this also marks the device as touch, which shows the pause button), then call `window.__blocky.resume()`: test-mode runs start paused at tick 0.

## Acceptance checks

Open `http://localhost:4173/?debug=1&seed=12345` for each.

1. **US1 / SC-002, portrait 390×844**: touch (290, 600), drag to (370, 600), hold 1 s: `snapshot().joystick.baseX`, `baseY` within 1 px of (290, 600) and `run.players[0].x` larger than before. Lift: `joystick` null and the hero's position unchanged over 0.5 s. Then touch (100, 600), drag to (100, 520): base under (100, 600) and `run.players[0].y` smaller.
2. **US1 / SC-003, landscape 844×390**: the same with (650, 250) → (730, 250) and (150, 250) → (150, 170).
3. **US1 scenario 3**: while the thumb holds the right-half drag, a second finger touches (100, 700) and moves: `joystick` keeps the same base and knob.
4. **US2 / SC-004, at 390×844 and at 844×390**: tap the pause button centre (width − 44, 44): `snapshot().pause` not null, `joystick` null, `run.tick` no longer advances. Resume with a tap, then hold a right-half drag and tap the same point with a second finger: paused and `joystick` null.
5. **US3 / SC-005, desktop 1280×720, no touch**: play 10 s with WASD, checking `joystick` at least once per second; `page.mouse` down at (900, 400), move to (1000, 400), up: `joystick` null throughout, and the hero does not move during the mouse drag (keys up).
6. **Smoke**: an offer, the pause screen, the give-up confirmation and the results screen still take taps as before, and `joystick` is null on each of them.

Evidence: a screenshot of the joystick drawn on the right half in portrait and in landscape, the pause screen after the second-finger tap, and the console output (no errors).
