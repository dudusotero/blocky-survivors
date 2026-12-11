# Quickstart: Web QA for numbers on the health and experience bars

## Setup

```powershell
pnpm install
pnpm build
pnpm preview   # http://localhost:4173
```

Playwright, Chromium, at 1280×720 with the keyboard and 390×844 and 844×390 with touch. Pick Dash on the character select (it is the first card: Enter). Runs start paused at tick 0 in test mode. Check the console for errors after each part.

`ht` below is `hudBars.health.text`, `xt` is `hudBars.xp.text`, `p` is `snapshot().run.players[0]`; "the format" means `` `${Math.ceil(p.health)} / ${p.maxHealth}` `` and `` `${Math.floor(p.xp)} / ${p.xpToNext}` ``.

## A. Slice 1: taller bars, HUD moved down (US3 AS1 in unit tests; screenshots)

1. `?debug=1&seed=1`, Dash, at 1280×720, 390×844 and 844×390: screenshot the HUD. The health bar is 16 px and the experience bar 14 px tall; the level label and the slots sit under them with no overlap; the timer and pause button are where they were.
2. `?debug=1&seed=1&boss=anvil&build=bolt:2,pulse:2,sturdyFrame:1` at 390×844: `step(700)` and screenshot; `bossHud.bar.rect.y` is 206 (name at y 190, under the slots' bottom at 182) and the boss name does not cross the second row's slot levels.
3. At 844×390, press Esc: the pause screen's side-by-side label sits under the level label and nothing overlaps.

## B. Slice 2: the numbers (US1, US2, US3 AS2; SC-003, SC-004)

1. **US1 AS1, US2 AS1** — `?debug=1&seed=1` at 1280×720, Dash, tick 0: `ht === '600 / 600'`, `xt === '0 / 5'`, `p.maxHealth === 600`, `hudBars.health.fontSize === 14`, `hudBars.xp.fontSize === 12`.
2. **US2 AS2** — `step(1)` until `p.xp > 0` (first gem near tick 1207 on seed 1): `xt` equals the format and its first number is above 0.
3. **US2 AS3** — `step` until the level-2 offer (tick 1736 on seed 1), answer it with its first card, then read: `p.level === 2` and `xt` equals the format, ending in `/ 9`.
4. **US1 AS2** — keep stepping until `p.health < 600` (first contact damage near tick 7924 on seed 1, answering offers with the first card): `ht` equals the format and ends in `/ 600`.
5. **US1 AS3 as the spec writes it** — continue the `seed=1` run of B2 to B4, answering each offer with its Sturdy Frame card when it has one, else its first card. On today's core no offer holds Sturdy Frame (offers at ticks 1736, 7931 and 8355; Dash dies at level 4 at tick 8397), so take the spec's fallback: reload `?debug=1&seed=1&build=sturdyFrame:1`, Dash, and read `ht === '620 / 620'` and `p.maxHealth === 620` at tick 0. Report which path was taken (research R6).
6. **US1 AS3, a pick in the middle of a run (extra check, research R6)** — `?debug=1&seed=2`, Dash, tick 0: `step` and answer each offer the same way. The level-2 offer (tick 1887) holds `sturdyFrame`; right after picking it `p.maxHealth === 620`, `ht === '531 / 620'` (the format) and `xt === '0 / 9'`.
7. **US3 AS2, SC-004** — `?debug=1&seed=1&build=bolt:2,pulse:2,sturdyFrame:1` at 390×844 and 844×390 (touch) and at 1280×720 (keyboard): `resume()`, let it run a few seconds, `pause()`, screenshot. Both numbers are readable inside their bars, nothing in the HUD overlaps, `hudBars.health.fontSize === 14` and `hudBars.xp.fontSize === 12`.
8. Smoke: let a run go until Dash is hurt and screenshot while the health bar flashes (`drawn().healthBarFlash === true`): the number stays readable on the white fill.
9. `hudBars` is null on the character select (scene `title`).

## Unit tests

`pnpm test` covers SC-001 (`tests/ui/text.test.ts`), SC-002 (`tests/ui/hudLayout.test.ts`, with the boss HUD, pause and offer layout tests still passing) and the snapshot fields (`tests/debug/api.test.ts`). SC-005: `git diff --stat origin/main -- src/core` is empty.
