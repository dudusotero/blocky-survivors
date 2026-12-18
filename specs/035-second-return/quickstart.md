# Quickstart: checking a second return soon after the first

Rules: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. `pnpm vitest run tests/net/scenarios035.test.ts` plays the 232 timings of SC-001 and SC-002 in a few seconds; with `relay/rooms.ts` of `v0.28.0` in its place, 79 of them fail.

Browser, once each, two separate contexts at 1280×720 with `?debug=1`, everything local. `pnpm relay:worker` runs on port 8787 in its own terminal. The fields are in `specs/031-coop-wait-reconnect/contracts/debug-api.md`.

| # | Covers | Steps and result |
|---|---|---|
| C1 | SC-004 | `pnpm build`, `pnpm preview`. Host creates a room, the guest joins by `?room=<code>&debug=1`, both pick, the host starts with `&invulnerable=1`. The guest reloads, and reloads again about 1 s after the page has loaded. Within 15 s the guest's `room.rejoin.matched` is true, and then on both pages `room.connection` is `open`, `room.desync` null, `run.tick` rises and `room.hashCheck` shows equal hashes |
| C2 | SC-003 | The page of the latest release with this relay: build the tag (`v0.28.0`) in a folder of its own outside the repository, serve it, and play C1 with one reload. `room.rejoin.matched` is true, no console error. C1 itself plays the page of `v0.29.0`, whose `src/` is the same |

The change is in the relay alone, so this page with the relay of the latest release is that release's own pair and not a new one; the pull request's preview shows it. C1 also passes with the old relay: a browser cannot be relied on to hit the failing moment, the automated test is the proof.
