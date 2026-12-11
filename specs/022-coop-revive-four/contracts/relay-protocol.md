# Contract: relay protocol (changes to spec 021)

Extends `specs/021-online-coop/contracts/relay-protocol.md`; everything there holds unless changed here. Every message is one WebSocket text frame holding one JSON object with a `kind`. A frame is at most 1024 bytes, except `state` (at most 262144 bytes, 256 KB). The relay's `ws` adapter raises `maxPayload` to 270336 bytes; the room table enforces both limits.

## Browser → relay

| kind | fields | relay answer |
|---|---|---|
| `create` | `version` | `created { code, player: 0 }` |
| `join` | `code`, `version`, `seat?: 0..3` | lobby: lowest free seat → `joined { code, player, present }` to the joiner, `arrived { player }` to the others; `error full` with 4 seats taken. Run: the named seat if held, else the lowest held seat → `joined { code, player, present, rejoin: true }` to the joiner, `returned { player }` to the others; no held seat → `error started`; nobody present → `error ended` and the room closes. Lobby with the named seat held (the run ended meanwhile) → `error ended`, seat freed. Also `notFound`, `version` as spec 021 |
| `begin` | none | host only, sent right before its `start` peer message: room phase `run`; a seat still held from the last run is freed (`left { player }` to the others) |
| `over` | none | the sender's run ended (results or Out of sync): room phase `lobby` (first one counts); without the host present the room admits no new player (`notFound`), and a held seat's join still gets `ended` |
| `alive` | none | keep-alive, every second (refreshes the sender's silence timer like any frame) |
| `leave` | none | the others get `left { player }`; in the lobby the host leaving sends `closed` instead and closes the room (spec 021) |
| `fwd` | `data` (peer message) | to every other present player as `fwd { from, data }` |
| `state` | `to: 0..3`, `data: { step, hash, state }` | forwarded as `state { data }` to seat `to` only, if it rejoined and has had no state yet; otherwise `error bad`. Up to 256 KB |

Over-size frames: `error tooLarge`, nothing forwarded. Unknown kind, bad fields, `fwd`/`leave`/`state`/`begin` outside a room: `error bad`.

## Relay → browser

| kind | fields | meaning |
|---|---|---|
| `created` | `code`, `player: 0` | |
| `joined` | `code`, `player`, `present: number[]`, `rejoin?: true` | the joiner's seat and the ids present (itself included) |
| `arrived` | `player` | a new player joined the room screen |
| `returned` | `player` | a gone player took its held seat back during a run |
| `gone` | `player` | that player's connection closed or was silent for 5 s; everything it sent before has been forwarded; seat held 60 s (slice 2; in slice 1 the relay sends `left` instead, holding no seat) |
| `left` | `player` | that player chose Leave, or its held seat expired |
| `closed` | none | the host left the room screen (lobby only) |
| `alive` | none | relay keep-alive, every second to every connection (the page's dead-network check) |
| `fwd` | `from`, `data` | a peer message from player `from` |
| `state` | `data: { step, hash, state }` | the run state for this rejoining page |
| `error` | `reason: 'notFound' \| 'full' \| 'version' \| 'started' \| 'ended' \| 'tooLarge' \| 'bad'` | |

The relay also sends a WebSocket protocol `ping` every second; a `pong` counts as heard. A gone connection is closed by the relay; frames still arriving on it are ignored.

## Peer messages (inside `fwd.data`)

Spec 021's kinds stay (`pick`, `start`, `back`, `cmds`, `pause`, `resume`, `hash`), with these changes:

| kind | change |
|---|---|
| `start` | `heroes` has 2 to 4 entries; new `down: number[]` (research.md R12); new `present: number[]`: the seats in the run in increasing order, seat 0 and the last seat of `heroes` included, at least two; a seat of `heroes` not listed was empty at Start and is left from step 0 on every browser, and a guest whose own seat is not listed leaves with the `started` notice (PR #155 review) |
| `rejoinAt` | new: `player`, `step` — sent by the namer (lowest present id) on `returned`, before its next `cmds` |

## Sequences

**Four join**: P1 `create`; P2, P3, P4 `join` → each gets `joined` with `present`, the others `arrived`; everyone already present re-sends `pick`. Host `begin` + `fwd start` → all create the run.

**Gone and rejoin**: P3 silent 5 s → relay forwards P3's last frames, sends `gone {3}` to P1, P2, P4, closes P3. P3's page notices (socket close, or 5 s without `alive`), waits 2 s, reconnects, `join { code, version, seat: 3 }` → `joined { rejoin: true }` to P3, `returned {3}` to the others. P1 (namer) sends `fwd rejoinAt { player: 3, step: S }`; at step S sends `state { to: 3, data }`. P3 checks the hash, plays from S; the others wait at S for P3's first commands.

**Held seat expires**: 60 s after `gone {3}` without a rejoin → `left {3}` to the others; seat freed.
