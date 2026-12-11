# Data model: Co-op quick chat

Everything here is view or network data outside the run state: nothing is added to `RunState`, input commands, the lockstep session or the state hash, and nothing is saved (FR-007). No file under `src/core/` or `relay/` changes.

## Preset message (`src/ui/text.ts`)

| Field | Type | Rule |
|---|---|---|
| id | integer 0 to 7 | index in `CHAT_MESSAGES`; key = id + 1 |
| text | string | `CHAT_MESSAGES[id]`: "Help!", "Revive me!", "Follow me!", "Wait for me!", "Ready!", "Nice!", "Thanks!", "Good game!" |

`chatBubbleText(player, id)` gives `"P<player + 1>: <text>"`, for example `chatBubbleText(0, 0) === 'P1: Help!'`. `CHAT_COUNT = 8`.

## Chat peer message (`src/net/protocol.ts`)

`{ kind: 'chat'; msg: number }`, a new member of `PeerMessage`, sent inside the relay's `fwd` (see [contracts/relay-protocol.md](./contracts/relay-protocol.md)). `parsePeerMessage` accepts it only with exactly the fields `kind` and `msg` and `msg` an integer 0 to 7; anything else is null, which ends the receiving session as Connection lost like every malformed peer message (spec 021).

## Send rule (`src/net/chat.ts`)

| Name | Value / signature | Rule |
|---|---|---|
| `CHAT_INTERVAL_MS` | 1000 | least time between two sends of one page |
| `chatAllowed(lastSentAt, now)` | `(number \| null, number) => boolean` | true when `lastSentAt` is null or `now − lastSentAt >= 1000` |

The coop service keeps `lastChatAt` (null until the first accepted send); a refused send changes nothing.

## Bubble table (`src/net/chat.ts`)

`ChatBubbles`, one per scene while it shows chat; times in ms from the caller.

| Field / method | Rule |
|---|---|
| entries | at most one per player id 0 to 3: `{ player, msg, shownAt }` |
| `BUBBLE_MS` | 3000 |
| `show(player, msg, now)` | sets that player's entry (replaces an older one) |
| `active(now)` | entries with `now < shownAt + 3000`, by player id, each with `timeLeft = (shownAt + 3000 − now) / 1000` (0 to 3) |
| `clear()` | empties the table (the scene stops showing chat) |

## Coop service additions (`src/net/coop.ts`)

| Member | Rule |
|---|---|
| `sendChat(msg): boolean` | false outside a room, when the connection is not `open`, while rejoining, or when `chatAllowed` refuses; else records the time, sends `fwd { chat }` and calls the listener with `(local, msg)` |
| `setChatListener(listener \| null)` | the scene showing the room screen or a co-op run sets it; null otherwise |
| received `chat` | dropped while the page waits for its run state (never held or replayed) or with no listener; else the listener gets `(from, msg)`; never passed to the session |

## Chat UI state (per scene)

| Field | Type | Rule |
|---|---|---|
| open | boolean | the list is open |
| highlight | 0 to 7 or null | 0 at each opening, null when closed |
| press | `{ pointerId, target: 'button' \| id }` or null | a press waiting for its release on the same target |

Transitions, from `chatKey` (`src/ui/chatInput.ts`) and the scenes' pointer handlers (research R4, R10):

- closed → open: T, or a press and release on the chat button; highlight 0.
- open → closed, nothing sent: T, Escape, the chat button, a press outside the list and the button (in a run it then steers), or (in a run) an offer, a pause screen, the friend's pause or rejoining screen or the results appearing.
- open → closed, one send: a digit 1 to 8, Enter (the highlighted message), or a press and release on a list item; the send goes through `coop.sendChat`, which may refuse it (FR-004).
- open, highlight moves: Left and Up back, Right and Down forward, wrapping.

## Layouts (`src/ui/chatLayout.ts`, `src/ui/chatBubbleLayout.ts`, `src/ui/roomLayout.ts`)

| Function | Gives |
|---|---|
| `runChatButton(width, height)` | `{ x: width − 72, y: 112, width: 56, height: 56 }` |
| `chatList(width, height, area)` | eight `{ id, rect }`, 44 px tall, gap 6, 4 × 2 when `width >= height` else 2 × 4; in a run `area` is the whole screen and the grid sits 16 px above its bottom, on the room screen it is centred in the cards' band |
| `placeRunBubbles(entries, width, height, avoid)` | per entry `{ player, place: 'hero' \| 'edge', rect }` (research R8) |
| `roomLayout(...).chat`, `roomChatArea(width, height, layout)` (with `chatList`) | the room screen's chat button and the band the list is centred in (R11) |
| `placeRoomBubbles(entries, cards, status)` | per entry `{ player, place: 'card' \| 'status', rect }` (R11) |

`slotsShown` gains `chatOpen` (slots hide while the in-run list is open); `bossHudLayout(width, height, coop, chatItems)` adds the chat button to `avoid` in a co-op run, and the list's items while it is open.

## Test-mode view

`ChatSnapshot` as in [contracts/debug-api.md](./contracts/debug-api.md): `{ open, highlight, button, list, bubbles }`.
