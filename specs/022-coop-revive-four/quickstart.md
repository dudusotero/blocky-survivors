# Quickstart: Co-op revive, four players and rejoining

How to check this feature locally: CI checks, then Web QA against the production build with the local relay. Wire format in [contracts/relay-protocol.md](./contracts/relay-protocol.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

## Scope note

As in spec 021, co-op runs only on a page served from `localhost` with `pnpm relay`; the relay is not deployed (owner-gated). All contexts run on one machine.

Behaviour change worth knowing (research.md R6): a page that stops running entirely (an iOS page frozen by a screen lock, a closed tab) now counts as gone after 5 s even while the run is paused, and comes back down through a rejoin; a desktop tab that is merely hidden stays present (the browser answers the relay's pings).

## CI checks

```powershell
pnpm lint
pnpm typecheck
pnpm test        # tests/core/revive.test.ts, tests/core/bench.test.ts (new pins + unchanged single-player play), tests/net/*, tests/relay/rooms.test.ts, tests/ui/*
pnpm build
```

## Web QA setup

```powershell
pnpm relay       # terminal 1
pnpm build
pnpm preview     # terminal 2: http://localhost:4173
```

Contexts are Chromium unless stated. Desktop contexts: 1280×720 with the keyboard; phone contexts: 390×844 with `hasTouch: true`.

## Slice 1 scenarios (FR-001 to FR-003)

1. **Revive (US1 AS1, SC-003)**: host A (1280×720) opens `/?debug=1&seed=7&down=1`, guest B (390×844, touch) `/?debug=1`. A creates a room, B joins, A picks any hero, B picks Dash or Orbit, A starts. Both snapshots: `run.players[1].health` 0, `away` false, `revive` rising while A stands still; `drawn().reviveRings` in both holds one ring `{ player: 1 }` with a rising share. At the first poll at or after tick 181: `run.players[1].health` equals half its max health on both, `revive` 0; `snapshot().sound` shows a level-up sound started and `effects.started.levelUpBeam` rose.
2. **Ring drains (US1 AS2)**: same setup; once `revive` passes 60, A walks away (hold D); `revive` falls by about one per tick on both, the hero stays down; A walks back and it rises again.
3. **All down ends the run (US1 AS3)**: same setup without `invulnerable`; A stands still in the crowd until down without reviving B (A moves away from B first): both show the results with two rows (tag, hero, level).
4. **Four players (US2 AS1, SC-004)**: host A `/?debug=1&seed=7&invulnerable=1`; B and C join with the code, D with `room.link` (plus `&debug=1`); each picks; A starts. All four: `room.players` with tags P1 to P4, the same seed; every `hashCheck` during the first 20 s has `local` equal to every `remote` hash; `drawn().tags` in each lists the three other players.
5. **Room is full (US2 AS2, SC-004)**: a fifth context E types the code of the room of scenario 4 while its players are on the room screen: "Room is full", E stays on the friend menu. Then, with the run started, E tries again: "The run has already started.".
6. **More enemies with four (US2 AS3, SC-004)**: at the first poll at or after tick 1200, `kills` plus enemies alive in scenario 4 is higher than in a two-player room opened with the same host URL at its first poll at or after tick 1200.
7. **Layouts (SC-006)**: the room screen with four players and the results with four rows at 1280×720, 390×844, 844×390 and 640×280: rectangles inside the screen, no overlap, buttons ≥ 44 × 44 px, text ≥ 12 px.

## Slice 2 scenarios (FR-004 to FR-006)

8. **Drop and rejoin (US3 AS1, SC-005)**: three contexts, host URL `/?debug=1&seed=7&invulnerable=1`; start; after 10 s call `__blocky.dropConnection()` in C. A and B: C's `status` `'gone'`, ticks rising, `run.players[2].health` 0 and `away` true, "Player 3 lost the connection". C shows "Connection lost. Rejoining…" (`pause.screen` `'rejoining'`), then rejoins by itself: `room.rejoin.matched` true, `connection` `'open'`, `status` `'here'` on all; at the next three compared ticks all three `hashCheck`s agree; C's hero is down with `away` false and A and B show "Player 3 is back".
9. **Reload (US3 AS2, SC-005)**: during a run reload C's page (its address now holds `room=<code>` and `debug=1`): it rejoins in seat 2 as in scenario 8.
10. **Gone for good (US3 AS3, SC-005)**: close C's context during a run: A and B show C `'gone'` within about 5 s and `'left'` about 60 s later; the run goes on.
11. **Ended while gone**: in a three-player run, block C's relay traffic (Playwright `context.setOffline(true)`) and, while C shows "Rejoining…", A and B both Leave the run; then restore C's network: C shows "The run has ended." and returns to the character select.

Single-player regression: one solo run per hero starts paused at tick 0 in test mode, `step(60)` works, and the results show the best time as before.
