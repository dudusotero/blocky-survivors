# Contract: relay protocol changes

Extends `specs/021-online-coop/contracts/relay-protocol.md`, `specs/022-coop-revive-four/contracts/relay-protocol.md`, `specs/023-relay-online/contracts/relay-worker.md` and `specs/031-coop-wait-reconnect/contracts/peer-messages.md`; everything there holds unless changed here. Fields and limits: [data-model.md](../data-model.md).

## Page to relay

```ts
{ kind: 'create', version: string, site?: string }
{ kind: 'join', code: string, version: string, seat?: number, site?: string }
{ kind: 'list', version: string, site: string }   // new
{ kind: 'open', open: boolean }                   // new
{ kind: 'begin', present?: number[] }             // `present` is new
```

- `site`: at most 64 characters, else `error bad`. It marks the connection.
- `list`: only outside a room, else `error bad`. Answered with `rooms`.
- `open`: only from seat 0, else `error bad`. Ignored without an answer during a run.
- `begin.present`: the seats that are in the run, each 0 to 3, else `error bad`. Sent only for an open room. During that run an `over` from any other seat is ignored without an answer: a player left out at Start may still be ending the run before. Without it every seat can end the run, as before this feature.

## Relay to page, only to a marked connection

```ts
{ kind: 'created', code, player: 0, open: false }
{ kind: 'joined', code, player, present, rejoin?: true, open: boolean }
{ kind: 'rooms', list: { code: string, players: 1 | 2 | 3 }[] }   // new, at most 25
{ kind: 'open', open: boolean }                                  // new, to the other marked seats of the room
{ kind: 'returned', player, namer?: number }                     // `namer` is new
```

`joined.open` on a rejoin says whether the run began open.

An unmarked connection gets `created` and `joined` without `open`, and never `rooms`, `open` or `returned.namer`.

## The same kinds, new behaviour

- `alive` from the relay is the question of the silence rule: gone means no frame and no pong within 5 s of an `alive` that came at least 1 s after the page was last heard.
- `returned { player }` may come again for a player who still waits for the run, after the player who was to answer is lost. A page names that player again, from a later step.
- `returned.namer`: the page that sends the run, when it is not the lowest other id in the room because that one waits for the run itself (research R8a). Only while every page in the room is marked, in private rooms too; without it the lowest other id answers, as before.
- `error started` for a join during an open room's run that does not name a held seat, and in every room for one that names a seat that is not held: it never gets another player's (before, the lowest held one, so two players away at the same time could swap). A page that names its seat asks again.
- The 101st connection is taken; the relay closes the oldest one without a seat, or refuses the new one when every one has a seat.

## Between pages

`state.data.present` (optional): who started, see `StateData` in the data model. No other peer message changes.

## Old and new together

| Page | Relay | Result |
|---|---|---|
| before this feature | new | today's messages, field for field |
| host without `begin.present` (v0.26.0, v0.27.0, and every private room) | new | any seat's `over` ends the run, as today. A private room starts only when everybody is back on the room screen, so every `over` of the run before has arrived by then |
| new | before this feature (v0.26.0) | `site` ignored; `list` answered with `error bad`; `created` and `joined` without `open`: no list, no switch, no message |
| v0.27.0 and new in one private room | any | a returning v0.27.0 page refuses a run's message with the unknown field `present` (a seat was empty at Start) and reads "Connection lost". Accepted: the relay lets only pages of one version share a room, so after a release no player meets this. It takes a preview of this feature and the production page in one room, while both still say 0.27.0 |
