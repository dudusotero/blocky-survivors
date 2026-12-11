# Data Model: Co-op on the public site, put the relay online

Extends [specs/021-online-coop/data-model.md](../021-online-coop/data-model.md) and [specs/022-coop-revive-four/data-model.md](../022-coop-revive-four/data-model.md); everything there holds unless changed here. No run state, core type or saved data changes; the state hash is unchanged for the same commands.

## Lockstep session (`src/net/session.ts`, research.md R7)

| Field | Before | Now |
|---|---|---|
| `delay` (`INPUT_DELAY`) | 6 | 15 steps (0.25 s at 60 steps a second) |
| `BATCH_STEPS` | (one batch per frame) | 3: `produce` returns a batch only when 3 or more local commands are unsent |
| prefilled steps | 0 to 5, empty commands for every player | 0 to 14 (a rejoined session still holds none) |
| `sentUpTo` | first step without a local command sent | unchanged meaning |
| `producedUpTo` | (equal to `sentUpTo`) | new, read-only: first step without a local command; `sentUpTo ≤ producedUpTo ≤ sentUpTo + unsent` and `producedUpTo = nextStep + delay` after `produce` |
| unsent list | none | the local commands from `sentUpTo` to `producedUpTo - 1`, at most `BATCH_STEPS - 1` after `produce` returns (more only between a multi-step frame's ticks) |

Operations that change:

- `produce(input) → CmdsMessage | null`: fills to `nextStep + delay`, holds every new command locally at once (so `ready` sees it), returns `{ kind: 'cmds', from: sentUpTo, list: unsent }` and empties the list when it holds at least `BATCH_STEPS` commands; else null. Nothing while a local pause is held or the session is closed or ended (unchanged).
- `flush() → CmdsMessage | null` (new): the unsent commands as one batch, or null when none.
- `pause() → PeerMessage[]` (was `PeerMessage | null`): `[]` when already held, closed or ended; else the flushed batch (if any) followed by `{ kind: 'pause', step: producedUpTo }`.
- `leave() → CmdsMessage | null`: the unsent commands plus the give-up for `producedUpTo`, as one batch; then the session is closed.

Invariant: a command read after step s is used at step s + 15 on every page, and leaves its page at least 13 steps before that step (13 to 15; 14 on average).

## Coop service (`src/net/coop.ts`)

- `pause()` sends each message `session.pause()` returns, in order; `beginRun` on a hidden page likewise.
- `endRun()` sends `session.flush()` before `over`.
- On a relay `alive`: when `now - lastAlive >= ALIVE_MS`, sends its own `alive` at once and sets `lastAlive` (research.md R6).

## Relay room table (`relay/rooms.ts`, research.md R4)

| Constant | Value | Effect |
|---|---|---|
| `MAX_CONNECTIONS` | 100 | `open(conn, now)` returns `false` and keeps nothing when 100 are open |
| `MAX_ROOMS` | 25 | a `create` while 25 rooms live: the connection is gone (closed) |
| `MAX_FRAMES_PER_SECOND` | 60 | a frame whose 60th predecessor on the same connection came less than 1000 ms earlier: the connection is gone (closed) |

Per open connection the record gains `frames: number[]` (a ring of the last 60 frame times, ms) and its index. `open` now returns `boolean`; `receive(conn, text, now)` takes `now` always. Everything else (seats, 1 KB and 256 KB limits, 5 s silence, 60 s holds, state forwarding) is unchanged.

## Relay hub (`relay/hub.ts`, research.md R5)

The Worker object's pure core: the room table plus `lastBeat` (ms).

- `open(conn, now) → boolean`: the table's `open`.
- `frame(conn, text, now)`: `rooms.receive(conn, text, now)`; then, if `now - lastBeat >= BEAT_MS` (1000), `lastBeat = now`, send `{"kind":"alive"}` to every open connection and `rooms.tick(now)`.
- `close(conn, now)`: the table's `close`.

## Relay Worker (`relay/worker.ts`, `relay/wrangler.jsonc`, research.md R1 to R3)

| Item | Value |
|---|---|
| Worker name | `blocky-survivors-relay`, `workers_dev: true`, `preview_urls: false` |
| Address | `wss://blocky-survivors-relay.dudusotero.workers.dev` (root path); locally `ws://localhost:8787` under `pnpm relay:worker` |
| Durable Object | binding `ROOMS`, class `RelayRooms`, migration `v1` `new_sqlite_classes`; one object `idFromName('rooms')`, location hint `enam`; standard WebSocket API, storage never used |
| `vars.RELAY_MODE` | `deployed` (committed); `local` only through `wrangler dev --var RELAY_MODE:local` |
| Observability | `observability: { enabled: false, logs: { enabled: false } }` |
| Requests | not `Upgrade: websocket` → 426; Origin refused → 403 (object never reached); 100 connections open → 503 from the object (no socket); else 101 with the socket |

## Origin rule (`relay/origin.ts`)

`originAllowed(origin, mode)`: true for `https://blocky-survivors.dudusotero.workers.dev`; for `https://pr-<digits>-blocky-survivors.dudusotero.workers.dev`; and only when `mode === 'local'` for `http://localhost:<1-5 digits>` and `http://127.0.0.1:<1-5 digits>`. False for anything else, including a missing Origin (`null`).

## Relay address in builds

| Build | `VITE_RELAY_URL` | Page uses |
|---|---|---|
| Deploy workflow, CI build (previews) | `wss://blocky-survivors-relay.dudusotero.workers.dev` | the deployed relay |
| Local `pnpm build` / `pnpm dev` | unset | `ws://localhost:8787` on `localhost`/`127.0.0.1`, else co-op hidden (unchanged) |
