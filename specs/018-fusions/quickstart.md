# Quickstart: verifying weapon fusions

## A. Unit, CI and lab checks (every slice, no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. `pnpm test` includes `tests/core/fusions.test.ts` (`readyFusions`, the offer, the fusion place request, taking the card, determinism: SC-001, SC-002), one rule test per fused form built so far, text and layout tests, the snapshot and `?build=` tests, spec 009 FR-008's pins (`tests/lab/targets.test.ts`, `levels-*.test.ts`), spec 008's kill band (`tests/lab/kills-*.test.ts`) and spec 001 SC-003's idle test (`tests/core/balance.test.ts`).
2. Hash pins: slice 1 re-pins `PINNED` in `tests/core/bench.test.ts` once (new fields of research.md R13), with a comment naming them.
3. Fusion slices 1 to 3: `pnpm balance --bench` prints the fused rows of [contracts/lab-cli.md](./contracts/lab-cli.md) for the fused forms built so far (the `Fusion targets` line may read FAIL until slice 4); the PR pastes them.
4. Slice 4: the full `pnpm balance` before and after tuning; `Targets`, `Fusion targets`, band and spread lines read `Result: PASS`; `tests/lab/fusions.test.ts` pins FR-007 (a) and (b) (SC-006); the PR pastes the per-hero table and the fused bench rows before and after.

## B. Web QA (slices labeled `ui`)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium. Desktop 1280×720 with keyboard; phone 390×844 portrait with touch. Read state with `window.__blocky.snapshot()` and `drawn()` ([contracts/debug-api.md](./contracts/debug-api.md)). Each check once (constitution VI).

### B1. Fusion card and Rivetstorm by keyboard (SC-003) — slice 1

`/?debug=1&seed=1&build=bolt:8,tightSpring:5`, pick Dash, `resume()` and walk until the first level-up. `offer[0]` is `{ item: 'rivetstorm', card: 'fusion', level: 1 }`; screenshot: gold frame, "FUSION", Rivetstorm's icon in the gold frame, "Bolt + Tight Spring". Press 1: `build.weapons[0]` is `{ item: 'rivetstorm', level: 1 }`, Tight Spring stays at 5, `drawn().icons` has `icon.rivetstorm` with `fused: true`; resume a few seconds: `drawn().weaponKeys` holds `weapon.rivet` and no Bolt key; screenshot of the rivets. No console error.

### B2. Fusion card and Lodestar by touch (SC-004 first part) — slice 1

At 390×844 by touch: `/?debug=1&seed=1&build=satellites:8,gemPull:5`, tap Orbit, play to the first level-up, tap the fusion card; `build.weapons[0]` is `{ item: 'lodestar', level: 1 }`; screenshot shows two rings turning opposite ways; `weaponKeys` lists `weapon.lodestar`.

### B3. Each fused look (SC-004) — slices 1 to 3, for the fused forms each built

`/?debug=1&seed=1&invulnerable=1&build=<fused forms built so far, from plateshock:1,forkwire:1,quakeblock:1,scatterskim:1,crosscut:1 and rivetstorm:1,cinderpath:1,entourage:1>`, pick Dash, `step(3600)` until a crowd is near, then step a few ticks at a time: screenshots at 1280×720 and 390×844 in which each fused look of the spec's "Fusion table" can be seen; `drawn().weaponKeys` lists each one's keys. No console error.

### B4. Pause partner rows (SC-005) — slice 2

`/?debug=1&seed=1&build=pulse:2,tightSpring:1`, pick Dash, pause at 1280×720, 390×844, 844×390 and 640×280: Bolt's row names Tight Spring highlighted, Pulse's row names Thick Plating not; `pause.rows` has `{ item: 'bolt', partner: 'tightSpring', partnerHeld: true }` and `{ item: 'pulse', partner: 'thickPlating', partnerHeld: false }`; the layout fits by spec 010's SC-004. With `build=rivetstorm:1,…` a fused row shows its name and "MAX".

### B5. Frame rate (SC-004 last part) — slice 4

Spec 012 SC-005's measure at 390×844 with 4× CPU throttling and 100 enemies, as Dash, once with each of two builds: `?debug=1&seed=12345&invulnerable=1&build=plateshock:1,forkwire:1,quakeblock:1,scatterskim:1,crosscut:1` (six weapons, five fused; SC-004) and `?debug=1&seed=12345&invulnerable=1&build=forkwire:1,scatterskim:1,cinderpath:1,entourage:1,spareParts:2` (the heaviest per-tick work: Forkwire's forks, Scatterskim's up to 24 shards, Cinderpath at its 100-tile cap in the crowd, Entourage's 5 drones with splash). Step until the crowd is at the enemy cap before measuring. Each: median frame ≤ 18 ms, none > 50 ms.
