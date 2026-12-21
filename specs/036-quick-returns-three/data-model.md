# Data model: Co-op: two quick returns while the run waits keep a room of three or four in the run

Only two counters are new; nothing is stored, logged or part of the run state.

## Relay: per connection (`Record` in `relay/rooms.ts`)

| Field | Type | Meaning |
|---|---|---|
| `returnsSent` | four whole numbers, 0 at first | How many `returned` notices for each player the relay sent to this connection |

Created with the connection (`open`), incremented by `sendReturned` for every connection it sends to, gone with the connection.

## Page: per socket (`src/net/coop.ts`)

| Field | Type | Meaning |
|---|---|---|
| `returnsHeard` | four whole numbers | How many `returned` notices for each player arrived on the current socket |

Set to 0 when a socket opens (`openSocket`); incremented when a `returned` notice arrives from the socket, also while the page waits for its own run (the replay of held notices does not count again). Sent as `seen` with each `state`, the entry of the addressed player.

## Rule

A `state { to, data, seen }` from connection `c` to a seat waiting for its run passes when `seen` is a whole number of at least 1 equal to `c.returnsSent[to]`; with a whole `seen` of any other value it is dropped; without a whole `seen` of at least 0, spec 035's step rule decides (see [contracts/relay-protocol.md](./contracts/relay-protocol.md)).
