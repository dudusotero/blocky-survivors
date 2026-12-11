# Contract: relay protocol

Every message is one WebSocket text frame holding one JSON object with a `kind` field. A frame is at most 1024 bytes. Browser code parses with `parseRelayMessage` / `parsePeerMessage` in `src/net/protocol.ts`; anything that does not match this contract exactly ends the session as Connection lost (research.md R6). The relay is `pnpm relay` at `ws://localhost:8787` (loopback only; `--port <n>` to change).

## Browser → relay

| kind | fields | relay answer |
|---|---|---|
| `create` | `version: string` (≤ 32 chars) | `created { code }` |
| `join` | `code: string` (4 letters), `version: string` | `joined { code, player: 1 }` to the joiner and `joined { code, player: 1 }` to the host; or `error { reason: 'notFound' \| 'full' \| 'version' }` |
| `leave` | none | the other seat gets `left`, or `closed` if the leaver is the host; the leaver's seat is freed |
| `fwd` | `data: object` (a peer message, below) | forwarded as `fwd { data }` to the other seat of the room; dropped if there is none |

A frame over 1024 bytes: `error { reason: 'tooLarge' }`, nothing forwarded. Not JSON, an unknown kind or a `fwd`/`leave` outside a room: `error { reason: 'bad' }`.

## Relay → browser

| kind | fields | meaning |
|---|---|---|
| `created` | `code` | room made, this browser is host (player 0) |
| `joined` | `code`, `player: 1` | the guest seat is filled (sent to both) |
| `left` | none | the other player left or its connection closed |
| `closed` | none | the host left: the room's code no longer admits anyone; this connection stays open |
| `fwd` | `data` | a peer message from the other seat |
| `error` | `reason: 'notFound' \| 'full' \| 'version' \| 'tooLarge' \| 'bad'` | |

The relay also closes no connection for `closed`; it closes a connection only when the socket breaks or a frame exceeds the adapter's 4096-byte hard cap.

## Peer messages (inside `fwd.data`, browser ↔ browser)

| kind | fields | sent when |
|---|---|---|
| `pick` | `hero: HeroKind` | a player picks a hero on the room screen (also sent again on `joined` so a new guest sees the host's pick) |
| `start` | `seed: u32`, `heroes: [HeroKind, HeroKind]`, `build: { item, level }[]`, `firstBossDue?: 600`, `invulnerable: boolean` | the host presses Start; both create the run from it |
| `back` | none | a player returns to the room screen from the results (Back to room); the host can start the next run only once the friend's `back` has arrived (or a new guest joined), so a start never replaces a run still going on the friend's side |
| `cmds` | `from: step`, `list: Command[]` (1 to 64) | each frame with produced commands; `list[i]` is for step `from + i` |
| `pause` | `step` | the sender holds the pause from `step` |
| `resume` | none | the sender releases its pause |
| `hash` | `tick` (multiple of 60), `hash: u32` | after each 60th tick |

`Command` is `{ x: int, y: int, c?: int, g?: 1, a?: 1 }` (movement axes, choice, give-up, auto-pick Breather), short field names to stay far below 1 KB; it maps one to one to the core's `InputCommand`.

## Sequences

**Create and join**: A `create` → `created ABCD`; B `join ABCD` → both `joined`; A and B exchange `pick`; A `start` → both create the run.

**Host leaves in a run**: A `leave` (or A's socket closes) → B gets `closed`; B's connection stays open; B's session marks the friend gone and plays on; B's results show only Leave room.

**Guest leaves in a run**: B `leave` → A gets `left`; A plays on; the room stays open for a new guest.
