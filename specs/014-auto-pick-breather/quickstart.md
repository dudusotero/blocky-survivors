# Quickstart: validating Auto-pick Breather

How to check the feature end to end. Fields are in [contracts/debug-api.md](./contracts/debug-api.md); layout numbers in [research.md](./research.md) R5.

## Prerequisites

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm build && pnpm preview   # http://localhost:4173
```

Base URL (any hero works; Dash is the quickest):

```text
http://localhost:4173/?debug=1&seed=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,hardEdge:5,tightSpring:5,wideGrid:5,spareParts:2,quickStep:5,sturdyFrame:5
```

Every offer is reached by walking in real time after `resume()`, never with `step(ticks)` (it sends no movement, and a hero standing still collects no gem with this build). Walk with the arrow keys (desktop) or the joystick (phone), changing direction about every 2 s; Dash's first Breather-alone offer comes after about 40 s.

## Unit tests (SC-004, SC-005)

```sh
pnpm test -- tests/core/autoBreather.test.ts tests/ui/offerLayout.test.ts tests/debug/api.test.ts
```

Expected: equivalence of auto-pick and by-hand runs at every tick after the by-hand Breather, the same hash for the same seed and commands, the guard test, and the Breather screen layout at 1280×720, 390×844, 844×390 and 640×280.

## Q1. Tick the box and play on (US1, SC-001, SC-002) — 1280×720, keyboard

1. Pick Dash on the select (key or click); `resume()`; walk until `snapshot().run.players[0].offer` is `[{ item: 'breather', … }]`.
2. Check `offerScreen.checkbox` is present with `ticked: false` and width and height ≥ 44; screenshot (card, checkbox with "Auto-pick Breather from now on" and "B", hint).
3. Wait 500 ms, press B: `offerScreen.checkbox.ticked` is true and the box is drawn ticked. Note health and `sound.started['sound.levelUp']`.
4. Press 1: `offer` is null, `autoBreather` is true, health rose by Breather's heal (or stayed at full health).
5. Walk on until the level rises again (about 30 s), polling `snapshot()` about every 100 ms: `offer` and `offerScreen` stay null in every poll; then the level and the HUD level label are one higher, `autoBreather` is still true and `sound.started['sound.levelUp']` has risen. No console error.

## Q2. Touch route and the unticked path (US1, US2, SC-003) — 390×844, touch

1. Same URL with touch; pick Dash by tap; `resume()`; walk with the joystick to the first Breather-alone offer; screenshot.
2. Tap the Breather card without ticking: `autoBreather` stays false; walk on to the next Breather-alone level-up: the screen shows again with `checkbox.ticked` false.
3. Tap inside `offerScreen.checkbox` (press and lift inside it after the 500 ms delay): `ticked` true; tap the card: `autoBreather` true.

## Q3. Short landscape (FR-008, SC-005) — 640×280

Same route at 640×280 (keyboard is fine); at the offer, screenshot and check from `offerScreen` that the card and the checkbox are inside the screen and do not overlap, the card shows its name and description, and the hint is visible. No console error.

## Q4. Per run (SC-006)

After Q1, end the run (pause, give up) and Restart: `autoBreather` is false; Change hero and start: false again. `Object.keys(localStorage)` holds only `blocky-survivors.best` and `blocky-survivors.sound`.
