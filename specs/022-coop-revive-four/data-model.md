# Data Model: Co-op revive, four players and rejoining

Entities of [spec.md](./spec.md) as code shapes; this extends `specs/021-online-coop/data-model.md`, and everything there holds unless changed here. Wire messages in [contracts/relay-protocol.md](./contracts/relay-protocol.md); test mode in [contracts/debug-api.md](./contracts/debug-api.md). Decisions in [research.md](./research.md).

## Core (run state)

### `Player` (two new fields, appended after `offerSource`)

| Field | Type | Meaning |
|---|---|---|
| `revive` | integer 0..180 | revive progress in ticks (FR-001); 0 for a living or away hero; part of the hash |
| `away` | boolean | a give-up request came from this player in a run with more than one player and no command without give-up since (spec Key Entities "Away"); part of the hash |

`createRun` sets `revive: 0`, `away: false` for every player.

### `RunConfig`

Gains `down?: readonly number[]`: players whose hero starts with `health = 0` (and `away = false`); ignored as a whole when it lists every player of the run; ids outside the run are dropped (research.md R4, R12).

### `GameEventKind`

Gains `'revive'` (player = the revived player). Sound `sound.levelUp`; effect `levelUpBeam` on that hero.

### Constants (`src/core/balance.ts`)

| Name | Value | Rule |
|---|---|---|
| `REVIVE_TICKS` | 180 | progress that revives (3 s) |
| `REVIVE_RADIUS` | 64 | centre-to-centre distance in units (the base gem pickup radius) |
| `REVIVE_HEALTH_SHARE` | half | health after a revive is `maxHealth(player) / 2` |

### Step order of `stepRun` (changes in bold; spec 021's order otherwise)

1. Run over: nothing changes; returns false.
2. **Away (players.length > 1 only)**: for each player, a command with `giveUp: true` sets `away = true`, `revive = 0`; any other command sets `away = false`.
3. Give-up step when every living player asks (as today).
4. Partial give-up: living askers are down (as spec 021).
5. Pending offer: decision step (revive progress unchanged).
6. Ordinary tick: … `spawnEnemies` (**next spawn after `max(1, floor(base × 2 / (L + 1)))` ticks, L = living heroes**) … `applyContactDamage`, `applyRegeneration`, **`updateReviving` (players.length > 1 only)**, `updateGems`, `updateChests`, `tick += 1`, merges, "every hero down" → `'died'`, offers.

### `updateReviving` (`src/core/revive.ts`)

For each player with `health <= 0`, in id order:

- `away` → `revive = 0`.
- Else `near` = some living hero (health > 0 after this tick's contact damage) with `(dx² + dy²) <= 64²` of its centre; `revive = near ? revive + 1 : max(0, revive - 1)`.
- `revive === 180` → `health = maxHealth(player) / 2`, `revive = 0`, `recordEvent(state, 'revive', id)`. Build, level, experience and offers are untouched (a down hero owes no offer: offers are drawn at the end of the tick that earned them, contact damage comes before gems in a tick, a down hero gains no experience and no chest (`updateGems`, `updateChests` skip it), and a give-up drops its offers; a unit test checks a revived hero's `offer`, `offersOwed` and `chestsOwed` stay empty after a chest was opened while it was down).

A revived hero is living again for every rule (movement, firing, targeting, collisions, gems, chests from now on).

## Lockstep session (`src/net/session.ts`, changed)

`createSession(local, count, now)`: `local` 0..3, `count` 2..4.

| Field | Type | Meaning |
|---|---|---|
| `commands` | `Map<step, (InputCommand \| undefined)[count]>` | steps 0..5 prefilled with `EMPTY_COMMAND` for every player |
| `remoteNext` | `number[count]` | next step expected from each other player (contiguity) |
| `status` | `('here' \| 'gone' \| 'left')[count]` | from relay notices only (research.md R6) |
| `backAt` | `(number \| null)[count]` | rejoin step of a returning player |
| `pauses` | `Map<player, step>` | as spec 021; a gone or left player's entry is dropped at once |
| `hashes` | `Map<tick, Map<player, number>>` | local and remote hashes until compared |
| `hashCheck` | `{ tick, local, remote: { id, hash }[] } \| null` | last comparison |
| others | | `nextStep`, `sentUpTo`, `pendingChoice`, `chosen`, `waitingSince`, `desync`, `ended` as spec 021 |

Removed: `lastHeard`, `friendGone`, `tick(now)` and the 5 s silence rule (the relay decides, research.md R6).

### Operations (changed or new)

- `ready(now)`: for each player without a command for `nextStep`: `gone`/`left` and (`backAt` null or `nextStep < backAt`) → give-up command; else wait (`waitingSince`, and `waitingFor` = the missing player ids).
- `playerGone(id)` / `playerLeft(id)`: status, drop pause, drop held hashes of that player, `backAt[id] = null`.
- `playerBack(id, step)`: `backAt[id] = step`, `remoteNext[id] = step` (the returning page sends from `step`); status `here`.
- `afterTick(state)`: hash every 60 ticks as today, to all.
- `receive(from, message, now)`: messages are tagged with the sender id by the coop (relay `fwd` carries `from`).
- `view(now)`: `waiting`, `waitingFor`, `stalled`, `pausedBy`, `status`, `hashCheck`, `desync`, `chosen`, `ended`.
- `createRejoinSession(local, count, step, present, now, tick)`: a session starting at `nextStep = sentUpTo = step` (the state's `tick` starts its hash bookkeeping) with no prefill, every other player's first batch accepted whatever its `from` (research.md R8 step 5), players not in `present` `gone`.

### Transitions per other player

```text
here ──relay gone──▶ gone (give-ups substituted from the first missing step; pause dropped)
gone ──relay returned + rejoinAt(step)──▶ here (give-ups before step, real commands from step)
gone ──relay left (60 s passed)──▶ left
here ──relay left (Leave)──▶ left
```

## Coop service (`src/net/coop.ts`, changed)

| Field | Type | Meaning |
|---|---|---|
| `players` | `{ id: 0..3, tag: 'P1'..'P4', hero: HeroKind \| null, status: 'here' \| 'gone' \| 'left' }[]` | seats of the room |
| `local` | 0..3 | this page's seat |
| `inRoom` | `boolean[4]` | each player is on the room screen (generalises spec 021's `friendInRoom`); the host's Start needs at least two present players, every present one picked and in the room |
| `connection` | `'connecting' \| 'open' \| 'rejoining' \| 'closed'` | |
| `lastFromRelay` | ms | any relay frame; loss after 5000 ms of silence during a run (research.md R10) |
| `rejoinDeadline` | ms or null | loss time + 60000 |
| `nextAttempt` | ms or null | loss time + 2000, then + 2000 after each failed attempt |
| `rejoin` | `{ step, hash, matched } \| null` | set on a page that got a run state |
| `rejoinState` | `RunState \| null` | the decoded state, handed to `GameScene` once |
| `stateDue` | ms or null | `joined { rejoin }` time + 5000: no state by then → close and retry (research.md R8) |
| `sentState` | `Set<player>` | namer side: rejoins already answered |
| `notice` | adds `'started'`, `'ended'`, `'couldNotRejoin'` | |

Operations added: `tick()` (keep-alive once a second, loss check, reconnect attempts, deadline, state timeout; driven by `setInterval` in `main.ts`), `dropConnection()` (test mode: closes the socket without `leave`, as a network drop), `endRun()` (sends relay `over`), and the rejoin flow of research.md R8.

### RunSetup (changed)

`{ seed: u32, heroes: HeroKind[] (2..4, index = player id), build: StartItem[], firstBossDue?: 600, invulnerable: boolean, down: number[], present: number[] }`. `present` lists the seats in the run (added by the coop's `start` from its seats; a page that rejoined after a reload, which never saw the setup, rebuilds one from the state with every seat present).

## Relay room table (`relay/rooms.ts`, changed)

| Entity | Fields |
|---|---|
| Room | `code`, `version`, `phase: 'lobby' \| 'run'`, `seats: Seat[4]`, `indexed` |
| Seat | `conn: Connection \| null`, `heldUntil: number \| null` (held after gone without Leave), `awaitingState: boolean` (rejoined, no state forwarded yet) |
| Connection record | `lastHeard` (ms; frames and pongs), `seat`, `dead` (gone: later frames ignored) |

`createRooms(randomIndex)` keeps its shape and gains `heard(conn, now)` (pong), `tick(now)` (silence and held-seat expiry) and `now` passed to `open`/`receive`/`close`. Rules in [contracts/relay-protocol.md](./contracts/relay-protocol.md).

## Validation rules (changed or new)

| Entity.field | Constraint |
|---|---|
| `Room.seats` | at most 4; ids 0..3, a join takes the lowest free one; seat 0 is the host |
| `Message.text` | at most 1024 bytes, except a relay `state` message: at most 262144 bytes (256 KB) |
| `State.to` | a seat of the sender's room that rejoined and has not received a state |
| `RunSetup.heroes` | 2 to 4 known hero kinds |
| `RunSetup.down` | distinct integers in [0, heroes.length), fewer than heroes.length |
| `RunSetup.present` | increasing integers in [0, heroes.length), starting at 0 and ending at heroes.length − 1, at least two |
| `RejoinAt.player` | integer 0..3, not the sender |
| `RejoinAt.step` | integer in [0, 2^31) |
| `StateData.step` | integer in [0, 2^31) |
| `StateData.hash` | integer in [0, 2^32) |
| `StateData.state` | string decoded by `decodeState` (research.md R9) |
| `Join.seat` | absent or integer 0..3 |
| `Relay.silence` | gone after 5000 ms without a frame or pong |
| `Seat.heldUntil` | gone time + 60000 ms |
| `Coop.lastFromRelay` | loss after 5000 ms without a relay frame during a run |
| `Coop.nextAttempt` | first attempt 2000 ms after the loss, then every 2000 ms |
| `Coop.stateDue` | 5000 ms after `joined { rejoin: true }` |
