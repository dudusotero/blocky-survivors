# Quickstart: checking the pause screen on very small screens

Rules: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. `pnpm vitest run tests/ui/pauseLayout.test.ts` runs the sweep (SC-001, SC-002 and the button floor), the user-story sizes (SC-003) and `main`'s recorded values (SC-004, `tests/ui/pauseLayout.main.json`).

Browser, once each: `pnpm build`, `pnpm preview`, Playwright in Chromium. Every address is `http://localhost:4173/?debug=1` plus, for 6 + 6, `&build=bolt:1,pulse:1,satellites:1,hopwire:1,stamper:1,skimmer:1,hardEdge:1,tightSpring:1,wideGrid:1,spareParts:1,quickStep:1,sturdyFrame:1` (the hero's own weapon among them, so every hero ends with 6 weapons and 6 passives; check `snapshot().run.players[0].build`). Pick the hero on the select with a key or a tap, then press P (or tap the pause button). Boxes are in `snapshot().pause` (`hint`, `hero`, `rows`, `buttons`; after Q, `label` and `hint` of the confirmation), fields in `specs/010-give-up/contracts/debug-api.md` and `specs/018-fusions/contracts/debug-api.md`.

| # | Covers | Size, hero, build | Expected |
|---|---|---|---|
| Q1 | US1-1, SC-005 | 568×320, Brick, starting build | `hint` does not overlap `hero` |
| Q2 | US1-2, SC-005 | 568×320, Brick, 6 + 6 | `hint` does not overlap `hero`; 12 `rows` |
| Q3 | US1-3, SC-005 | Q2, then Q | the confirmation's `label` and `hint` do not overlap `hero` |
| Q4 | US2-1, SC-005 | 568×320, Dash and Orbit, 6 + 6 | 12 `rows` each |
| Q5 | US2-2, SC-005 | 640×280, Brick, 6 + 6 | at least 9 `rows`, the rest in "+n more" |
| Q6 | US2-3, SC-005 | 480×400, Brick, 6 + 6 | 12 `rows`, `hint` clear of `hero`; the buttons may cover the hero (FR-005) |
| Q7 | SC-006 | 1280×720 keyboard, 390×844 touch, Brick, 6 + 6 | as on `main`: 12 `rows`; the button and list positions SC-006 lists |

A screenshot of each shows no element over another, apart from the buttons over the hero at 480×400; the console shows no error.
