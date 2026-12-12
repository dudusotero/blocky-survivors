# Quickstart: checking the wait

Formats: [contracts/debug-api.md](./contracts/debug-api.md), [contracts/peer-messages.md](./contracts/peer-messages.md).

## A. Rules (unit tests)

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. SC-001 is in `tests/net/session.test.ts`, SC-002 and SC-003 in `tests/net/scenarios031.test.ts`, the heading rule in `tests/ui/text.test.ts`. No expected hash of a run alone changes.

## B. Slice 1 smoke check (nothing changed in the game)

`pnpm relay`, `pnpm build` and `pnpm preview`; two Chromium pages, host `/?debug=1&seed=7&invulnerable=1&down=1`, guest `/?debug=1`, both Dash. The host holds the right arrow for 2 s and calls `__blocky.dropConnection()`: the guest's run ends within 1 s, as on main.

## C. Web QA of slice 2 (once each, 1280×720 unless stated)

Same servers. Every player picks Dash; the host starts and holds the right arrow for 2 s first, so no revive runs (in C2 the guest does).

1. **Drop of the host (SC-004)**: host `/?debug=1&seed=7&invulnerable=1&down=1`. The host drops. Poll the guest from then on: within 1.5 s `room.waitingForGone` is `{ players: [0], seconds: 59 or 60 }`. Take `run.tick` and `run.hash` at that poll and 0.5 s later: equal. Do not wait for the 1.5 s first: the host's first retry comes 2 s after the drop. Within 10 s: both `connection` `'open'`, the host's `rejoin.matched` true with the guest's hash, player 0 with the same health and `away` false on both, and the next three `hashCheck`s agree.
2. **Drop of the guest (SC-004)**: the same with `down=0`, the guest moving and dropping; `players` is `[1]`.
3. **Two reloads (SC-005)**: host without `down`. The guest reloads and is back, down. Then the host reloads: within 15 s it has its seat back, its hero stands, and the next three `hashCheck`s agree.
4. **The screen and the end (SC-005)**: after 3, close the host's page. The guest's `pause.screen` is `'waitingForGone'`: at 1280×720, 390×844 and 844×390, heading, hint and button inside the screen and apart, one screenshot each. P, Escape and T do nothing. Between 59 and 63 s after the close: the results, headed "Game over".
5. **Leaving (SC-005)**: a new room, the same wait: Q, then Y: the character select within 1 s.
6. **Three players (SC-006)**: a third page joined, host with `down=1`. The third drops: the host's tick rises, `waitingForGone` is null in every poll, the third hero has health 0.
7. **Smoke check (SC-006)**: one run alone, given up: "You gave up". No console error in any page.

The refused first retry is checked by unit tests only: `dropConnection()` closes the socket cleanly, so the relay never refuses here. The seat of a reload with a lower seat held is too (T014).
