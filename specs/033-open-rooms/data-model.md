# Data model: Open rooms

Everything here is memory of the relay or of a page. Nothing is saved, the run state and its hash do not change. Reasons are in [research.md](./research.md), wire formats in [contracts/relay-protocol.md](./contracts/relay-protocol.md).

## Relay room table (`relay/rooms.ts`)

| Field | Type and rule |
|---|---|
| `Room.open` | boolean, false at `create`. Set only by seat 0's `open` in phase `lobby`; constant during a run, so in phase `run` it means "this run began open" (R4) |
| `Room.site` | string of at most 64 characters from `create`, or null for an unmarked page. Compared, never sent |
| `Room.starters` | the ids of `begin.present`, or null when `begin` named nobody. In phase `run` an `over` from a seat not among them is ignored; null lets every seat end the run |
| `Seat.namer` | player id or null: while `awaitingState`, the connected player who was named to answer at that `returned` (R9): the lowest other id not itself `awaitingState`, or the lowest other id while the room has an unmarked page or nobody has the run. Sent as `returned.namer` only when it is not the lowest other id (R8a) |
| `Record.knowsOpen` | boolean, false at first; true once the connection sent a valid `site`. Only then may it get `open`, `rooms` or the kind `open` |
| `Record.askedAt` | ms or null: the first unanswered question that counts. Set by `beat` when null and `now - lastHeard >= ASK_AFTER_MS` (1000); null again at any frame or pong |

Operations, changed or new:

- `beat(now)`: `tick(now)`, then the relay's `alive` to every open connection, with `askedAt` as above. Replaces the sending in `relay/hub.ts` and `relay/server.ts`.
- `tick(now)`: a seated connection is gone when `askedAt !== null && now - askedAt >= SILENCE_MS`; held seats as today.
- `open(conn, now)`: with `MAX_CONNECTIONS` open, closes and forgets the oldest connection without a seat and takes the new one; false only when every one holds a seat.
- `gone` and `leave` in phase `run`: after the notice about player `p`, `returned { player }` again to the others for every seat with `awaitingState` whose `namer` is `p`, and its `namer` is chosen anew (R9).

**Listed room**: `open`, phase `lobby`, `indexed`, version and site of the asker, and at least one seat neither connected nor held.

**List entry**: `code` (`CODE_LETTERS`, 4) and `players` (connected seats, 1 to 3), in the order most players first, then oldest room first.

**Join during a run** (`Room.open` true): only a join whose `seat` is held gets that seat; every other one gets `started`. With nobody connected, `ended` and the room closes, as today.

## Room service (`src/net/coop.ts`)

`createCoop` takes the page's `site` as a new last parameter.

| Part | Rule |
|---|---|
| `CoopView.knowsOpen` | `null` until the relay has answered, then true or false; false stays for the page load |
| `CoopView.open` | the room is open now (room screen); false outside a room |
| `CoopView.runOpen` | the current run is an open room's; set from `open` in `beginRun` and at a `joined` with `rejoin`; false again in `resetRoom` |
| `CoopView.rooms` | the list, or null: none yet, older than `LIST_OLD_MS` (15000), or `browse` is off |
| `CoopView.busy` | a create or join is on its way; Create and Join, and Enter, are off meanwhile |
| `CoopView.retakingSeat` | that join names the seat the page had before a reload (`joinRoom` with a seat); the menu shows "Rejoining…" meanwhile |
| `joinRoom(code, seat)` | with a saved seat only: after `started` it asks again every 2 s until `SAVED_SEAT_MS` (8000) after the first join, `busy` meanwhile, and only then shows the notice, since the relay may still hold the connection the page had before its reload (PR #232 review) |
| `ANSWER_MS` | 10000: a create or join not answered this long after it was sent, and again after the connection opened, ends as "Connection lost". Each question for a saved seat counts anew, and nothing counts between two of them. An attempt to take the seat back in a run closes instead and is made again `RETRY_MS` later |
| a seat being taken back | 60 s without an answer (`REJOIN_MS`) end it, counted from the loss and again from every `rejoinAt` for this page; it closes and asks again every `STATE_WAIT_MS` until the run arrives (R8a) |
| `CoopView.awaitingState` | the seat is back and the run is to come; for a reloaded page also between two attempts, so it shows no room screen before it has the run |
| `browse(on)` | the menu's list is on screen. While on, the page visible, no room, nothing on its way and `knowsOpen` not false: asks at once and then `LIST_MS` (4000) after the last question; after a closed or failed connection waits `LIST_RETRY_MS` (10000). Off forgets the list |
| `setOpen(on)` | host only, `knowsOpen` true, no run live: sets `open` and sends it |
| `starters()` | ids in order. Private: every present player. Open: present, picked, and local or `inRoom` |
| `canStart()` | host, connection open, not rejoining, at least two starters and the host among them; private rooms also need every present player picked and `inRoom`, as today |
| `hold()` | `{ seconds(player): number or null }` from the clocks below, for the screens |
| `setHoldListener(fn)` | called while the own clock is full and the player still holds, on a visible page, at every reading until a tick passes |

Internal: `withRun`, the ids of connected players who have the run: every starter in `beginRun`; a player is removed on `returned`, `gone` and `left` and added when `cmds`, `pause`, `resume`, `hash` or `rejoinAt` arrives from them, which also restarts their clock. A page that rejoins starts with an empty set and fills it from the replay.

Session messages from a seat that is not in `setup.present` are ignored (R6, trap 1). `stateArrived` holds the shared pause when the page is hidden (R8). The clocks are read only in an open room's live run, and are gone while the page is rejoining. A hidden page with a full clock drops while `withRun` has a player other than those with a lower id who pause and have at most 2 s left (`DROP_APART_MS`, R8).

## Hold clock (`src/net/holdClock.ts`, new, pure)

| Name | Rule |
|---|---|
| `HOLD_MS` | 30000 |
| `COUNTDOWN_S` | 10 |
| `createHoldClocks(count)` | one elapsed time per player, all 0 |
| `advance(now, tick, holding, pausedBy)` | a new `tick` sets every clock to 0 but that of a player who paused already at the last call (the last steps before a pause are no new hold, research R10); otherwise adds the time since the last call to each player with `holding[id]` true, and the others stand still |
| `restart(id)` | that clock alone is 0 again: the player's page has got its run back |
| `elapsed(id)` | milliseconds held |
| `expired(id)` | elapsed at least `HOLD_MS`; the room service gives it to the run screen as `hold().usedUp(id)`: until the run has moved on, a new hold of that player ends at once |
| `secondsLeft(id)` | `max(0, ceil((HOLD_MS - elapsed) / 1000))` when at most `COUNTDOWN_S` and the player holds, else null |

`holding[id]` in an open room's live run, with the state's phase `running` and the page not rejoining: player `id` is connected, at least one other player of the run is connected, and `id` has a pause in the session or an offer in the run state (for the own player only while the session's `chosen` is false, for another only while they are in `withRun`).

## Run's message (`StateData` in `src/net/protocol.ts`)

`present` (optional): the ids that started, as `RunSetup.present`: increasing, at least 2, seat 0 first, each below the run's player count. Sent only when a seat of the run was empty at Start. Without it every player started.

## Texts (`src/ui/text.ts`)

The spec's table "Texts" and FR-001, FR-002 and FR-004 have the wording. `COOP_LINES` take `{ players, open }` in place of the number of players: with `open`, always names. One player is "Player 2", several are "P2 and P3" or "P2, P3 and P4".

- Countdown of others: the line, a space and the number: "Player 2 paused… 10", "Waiting for Player 2 to choose… 10".
- Own countdown, in place of the hint line of that screen: "Resuming in 10", "Choosing in 10".
- A pause or a choice that ends at once, because the player's 30 s are used up and the run has not moved on since (PR #234 review), on that player's screen: "Your 30 s are used up. The run goes on."
- Row of the list: "ABCD · 1 of 4 players".
- Keys hint of a host with the switch: "Arrows to pick · O to open or close · Enter to start · Esc to leave".

**Host's status line in an open room**, first that fits: alone, "Waiting for a player to join"; Start works, nothing; the host has picked and somebody else who has picked is still on the results, "Waiting for Player 2 to come back"; else "You and one more player pick a hero", which a guest without a pick reads too.

**Which number** (FR-006): several choosing, the largest; several pausing, that of the player the line names (the lowest id that pauses, as today).

## Screens (`src/ui/roomLayout.ts`)

- `menuLayout` stays for a relay without open rooms. New `openMenuLayout(width, height)`: today's parts, plus the list's heading, its text area and as many rows as fit, at least 3 at 1280×720, 390×844 and 844×390. The list is beside the column on a landscape screen and below it on a portrait one; rows at least 44 px high.
- `roomLayout(width, height, withSwitch)`: with the switch, one row of at least 44 px between the top band and the cards. Without it, today's layout.
- `src/ui/openListInput.ts` (new, pure): the highlight by room code, moved by Up and Down, dropped when its room leaves the list; what Enter does (highlighted room, typed code, create); the room a press began on.
