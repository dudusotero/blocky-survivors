# Quickstart: verifying Give up

## A. Unit and CI checks (no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass.
2. `pnpm test` includes the give-up core tests of SC-005 (end in that step with nothing else changed, also with an offer pending; choice after give-up changes nothing; `died`, `null`; same hash twice), the pause and confirmation layout tests at 1280×720, 390×844, 844×390 and 640×280 with builds 1 + 0 and 6 + 6 (the 6-weapon case is checked only here), the confirmation key mapping and the snapshot fields (research.md R12).
3. `pnpm balance` is not needed: no balance number changes (the report reads `phase` only).

## B. Web QA

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium. Desktop 1280×720 with keyboard and mouse; phone 390×844 portrait and 844×390 landscape with touch; 640×280 once for the layout. State from `window.__blocky.snapshot()` ([contracts/debug-api.md](./contracts/debug-api.md)). In test mode every run starts paused at tick 0, which shows the pause screen. Each check once (constitution VI).

### B1. Keyboard (User Story 1, SC-001)

`/?debug=1&seed=7`, pick a hero with Enter, `step(300)`. Note `tick`.

1. Press Q: `pause.screen === 'confirm'`, `pause.highlight === 'back'`, `run.phase === 'paused'`, tick unchanged. Wait at least 0.5 s before every key on the confirmation.
2. Escape → `pause.screen === 'pause'`, tick unchanged. Q, wait, N → pause. Q, wait, P → pause. Q, wait, Enter (Back highlighted) → pause.
3. Q, wait, Y → results heading "You gave up" (screenshot), `run.phase === 'over'`, `run.endReason === 'gaveUp'`, `run.tick` equal to the noted tick, the time survived row equal to that tick as m:ss (300 → 0:05). Restart and Change hero work by keys as after a death.
4. Q while running: Restart, `resume()`, press Q → phase still `running`, `pause === null`.
5. Q on an offer: `step()` until `run.players[0].offer !== null`, then call `resume()` first (in test mode any key on a `step()`-paused offer resumes the run, Q included — reviewer note 2), then press Q → phase `running`, tick unchanged, the offer still shown, `pause === null`.

### B2. Touch and mouse (User Story 2, SC-002)

At 390×844 and at 844×390 with touch (`/?debug=1&seed=7`, tap a hero card; the run starts paused):

1. Tap Give up (rectangle from `pause.buttons`) → confirm. After 0.5 s tap a point outside both buttons (not on the hero square's area of a button) → still confirm. Tap Back → pause.
2. Tap Give up, wait 0.5 s, tap Give up → "You gave up", `endReason === 'gaveUp'`. Tap Restart → new run at tick 0, `endReason === null`. Give up again and tap Change hero → `scene === 'title'`.

At 1280×720 with the mouse: `resume()`, press P, then the same clicks as step 1 and the confirming click of step 2.

### B3. Best time (User Story 3, SC-003)

Fresh browser context, `/?debug=1&seed=7&invulnerable=1` (no gems, so no level-up stops `step()`; reviewer note 7), pick Dash, `step(1200)` (0:20), Q, wait, Y: best time 0:20 with "New best"; `JSON.parse(localStorage['blocky-survivors.best']).dash === 20`. Restart, `step(600)`, give up: best still 0:20, no "New best", saved value unchanged.

### B4. Layout (SC-004, #50)

For each size 1280×720, 390×844, 844×390 and 640×280 (keyboard size for desktop, touch for phones):

- Starting build: `/?debug=1&seed=7`, pick Brick (largest hero square).
- Fullest build that exists: `/?debug=1&seed=7&build=bolt:8,pulse:8,satellites:8,hardEdge:5,tightSpring:5,wideGrid:5,spareParts:2,quickStep:5,sturdyFrame:5`, pick Brick (3 weapons and 6 passives; compare `run.players[0].build`).

On the pause screen and on the confirmation, read `pause` and check: every rectangle except `hero` inside the screen; no two of `label`, `hint`, buttons and `list` overlapping (set `hero` aside: buttons and the list may cover it); every button at least 44 × 44; `hint`, and on the confirmation `label`, not overlapping `hero`. Take one screenshot of each screen at each size: every text readable and uncut, at 640×280 the hint clear of the hero square (#50).

### B5. Smoke

No console error in any check; M on the confirmation toggles mute and the confirmation stays; the game-over sound counter (`sound.started['sound.gameOver']`) goes up by one on giving up.
