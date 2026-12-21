# Quickstart: checking two quick returns while the run waits

Rules: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. `pnpm vitest run tests/net/scenarios036` plays the sweep of SC-001, SC-002, SC-003 and SC-005 (4,530 timings, plus the single returns and the plays of `main` some timings need; about a minute on 16 threads); `pnpm vitest run tests/relay/rooms.test.ts` has the FR-006 cases. With `relay/rooms.ts` of `main` in its place, the rows of SC-001 fail in about 23, 14 and 4 of 151 timings per row.

Browser, once each, separate contexts at 1280×720 with `?debug=1`, everything local. `pnpm relay:worker` runs on port 8787 in its own terminal. The fields are in `specs/031-coop-wait-reconnect/contracts/debug-api.md`.

| # | Covers | Steps and result |
|---|---|---|
| C1 | SC-006 | `pnpm build`, `pnpm preview`. Three pages; the host's address has `&invulnerable=1&down=0,2`, so seat 1's hero is the only one standing. An init script delays every WebSocket frame and the open by 700 ms each way on the host, 150 ms on the third page. Seat 1 walks away, `__blocky.dropConnection()` on its page (the run waits), reload, and reload again as soon as `room.rejoin` is set. Within 15 s seat 1's `room.rejoin.matched` is true, then on every page `room.connection` is `open`, `room.desync` null, `run.tick` rises and `room.hashCheck` shows equal hashes; the third page never shows "Connection lost" |
| C2 | SC-005 | Old and new: build `v0.29.1` in a folder of its own outside the repository. (a) Its page with this relay: a run of two starts, the guest reloads once, `room.rejoin.matched` true, no console error. (b) This page with the relay of `v0.29.1` (`pnpm relay:worker` from that folder): the same |

C1 is a smoke check: a browser cannot aim at the failing moment; the automated sweep is the proof.
