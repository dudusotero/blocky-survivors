# Contract: relay Worker (FR-001 to FR-004)

The message protocol is unchanged: [specs/022-coop-revive-four/contracts/relay-protocol.md](../../022-coop-revive-four/contracts/relay-protocol.md) and [specs/021-online-coop/contracts/relay-protocol.md](../../021-online-coop/contracts/relay-protocol.md). This contract covers what is new around it.

## Connection

`GET wss://blocky-survivors-relay.dudusotero.workers.dev/` (locally `ws://localhost:8787/` under `pnpm relay:worker`) with `Upgrade: websocket`.

| Condition | Answer |
|---|---|
| no `Upgrade: websocket` | `426`, no body |
| `Origin` missing or not allowed (data-model.md "Origin rule") | `403`, no body; the Durable Object is not reached |
| 100 connections already open | `503`, no body |
| otherwise | `101 Switching Protocols`; the connection is in no room, as with `pnpm relay` |

Allowed origins: `https://blocky-survivors.dudusotero.workers.dev`, `https://pr-<n>-blocky-survivors.dudusotero.workers.dev` (`<n>` one or more digits); under `pnpm relay:worker` only, also `http://localhost:<port>` and `http://127.0.0.1:<port>`.

## Limits (both relays, `relay/rooms.ts`)

| Limit | Beyond it |
|---|---|
| 100 open connections | the next connection is refused (Worker: `503`; `pnpm relay`: closed at once) |
| 25 open rooms | a `create` closes that connection |
| 60 frames from one connection in any one second | the 61st closes that connection |
| a text frame of more than 262,144 characters (always over the 256 KB state limit) | closes that connection before the frame is read |
| a binary frame (Worker; `pnpm relay` answers `bad`) | closes that connection |

A connection closed by a limit is gone as any closed connection is (spec 022 FR-004 and FR-005: during a run its seat is held 60 s). The page shows "Connection lost" as for any closed connection; there is no message of its own.

## Keep-alive

The relay sends `{"kind":"alive"}` to every open connection at most once a second, when a frame arrives at least 1 s after the last beat, and then counts silence and held seats. The Worker sends no protocol ping; a page answers a relay `alive` with its own when its last one is at least 1 s old (research.md R6). `pnpm relay` keeps its pings and its one-second timer.

## Nothing recorded

No storage writes, no console output, observability and logs off in `relay/wrangler.jsonc`.
