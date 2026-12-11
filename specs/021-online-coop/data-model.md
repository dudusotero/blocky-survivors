# Data Model: Online co-op

Entities of [spec.md](./spec.md) as code shapes. Wire messages are in [contracts/relay-protocol.md](./contracts/relay-protocol.md); the test-mode view in [contracts/debug-api.md](./contracts/debug-api.md).

## Core (run state): no new fields

`RunState`, `Player` and `InputCommand` keep their shapes (`src/core/types.ts`), so single-player hashes stay equal to `PINNED`. Two rules change (research.md R8).

### Step order of `stepRun` (changes in bold)

1. Run over: nothing changes; returns false.
2. **`living` = players with health > 0; `askers` = living players whose command has `giveUp: true`.**
3. **`askers` not empty and `askers.length === living.length`**: give-up step as today (all offers cleared, `phase = 'over'`, `endReason = 'gaveUp'`, only `gameOver`); returns true. With one player this is today's "every player asks".
4. **`askers` not empty (some but not all living players)**: `resetStepData(state)` (the step's events start empty), then each asker is down: `health = 0`, `offer = null`, `offerSource = null`, `offersOwed = 0`, `chestsOwed = 0`, `dropFallenTiles(player)`. The step goes on below in the same call and returns true at the end even if a decision step applies no choice.
5. Any pending offer: decision step (`applyChoices`), tick unchanged.
6. Otherwise an ordinary tick as today; the run ends `died` when every hero is down.

A give-up from a down player is ignored (they are not in `living`).

### Shared experience (`updateGems`)

When a flying gem of value v reaches its living target: record `gem` for the target (as today); then for `players.length > 1`, for each living player in id order, `gainXp` v times (each at its own `xpPerGem`); for one player only the target, exactly as today. `levelUp` events and owed offers follow from `gainXp` per player.

### Down hero

A player with `health <= 0` while another lives. Already: not moved, never fires, never collects, never targeted, not in collisions. New only in the view: drawn at alpha 0.5, camera follows the friend.

## Lockstep session (`src/net/session.ts`, view and network state, never in the run state)

| Field | Type | Meaning |
|---|---|---|
| `local` | `0 \| 1` | this browser's player id (host 0, guest 1) |
| `delay` | `6` | `INPUT_DELAY` in steps |
| `nextStep` | integer | next lockstep step this browser runs (0 at start) |
| `sentUpTo` | integer | first step without a local command sent (starts at 6) |
| `commands` | `Map<step, [InputCommand?, InputCommand?]>` | held commands of both players; steps 0..5 prefilled with `EMPTY_COMMAND`; an entry is dropped once its step has run |
| `remoteNext` | integer | next step expected from the friend (contiguity check, starts at 6) |
| `pauses` | `Map<player, step>` | pause holders and the step each holds from |
| `pendingChoice` | `{ choice, autoBreather } \| null` | local card choice waiting for the next produced command |
| `chosen` | boolean | local player has sent a choice for the current offer (shows the waiting line) |
| `lastHeard` | ms | clock time of the friend's last message |
| `waitingSince` | ms or null | when the run started waiting for the friend's command |
| `friendGone` | boolean | set once; later friend messages are ignored |
| `hashes` | `Map<tick, { local?, remote? }>` | until both known |
| `hashCheck` | `{ tick, local, remote } \| null` | last compared pair |
| `desync` | tick or null | first mismatch |
| `ended` | `null \| 'desync' \| 'connectionLost'` | session end reason (the run itself ends through the core) |

### Operations

- `produce(input)`: when no local pause is held, fills the horizon back to `nextStep + delay`: for each missing step builds the command for `sentUpTo` (input axes; `choice`/`autoBreather` once from `pendingChoice`), stores it, advances `sentUpTo`; returns the batch to send (null when nothing was produced or the friend is gone).
- `choose(choice, autoBreather)`: stores the local card choice for the next produced command and sets `chosen`.
- `ready(now)`: whether `nextStep` can run: both commands held (or the friend is gone, then the synthesized give-up from the first step whose friend command is missing), and `nextStep < min(pauses)`. Updates `waitingSince`.
- `take()`: the two commands of `nextStep`, then `nextStep += 1`.
- `afterTick(state)`: on an ordinary tick with `state.tick % 60 === 0`, records the local hash and returns a `hash` message.
- `receive(message, now)`: applies a parsed friend message (`cmds`, `pause`, `resume`, `hash`); ignored once `friendGone`.
- `leave()`: Leave confirmed: sends at once one command for `sentUpTo` with `giveUp: true` (even while the run is stopped by a pause), then the session is closed.
- `pause()` / `resume(now)`: hold from `sentUpTo` / release; the next `produce` fills the horizon back to `nextStep + delay` with the current axes.
- `friendLeft()`: relay said `left` or `closed` in a run; `tick(now)` sets it after 5000 ms of silence with no pause held.
- `end(reason)`: the coop service ends the session when its socket closes.
- `view(now)`: `waiting` (true after 1000 ms of `waitingSince`), `stalled` (true while `waitingSince` is set, any duration), `pausedBy`, `friendGone`, `hashCheck`, `desync`, `chosen`, `ended`.

### State transitions

```text
running ──pause notice (either)──▶ held at min(p) ──every holder resumed──▶ running
running ──friend command missing──▶ waiting ──command arrives──▶ running
waiting/running ──5 s silence (no pause) or relay left/closed──▶ friendGone (give-ups synthesized)
running ──hash mismatch──▶ ended 'desync' (Out of sync screen)
any ──malformed message or own socket closed──▶ ended 'connectionLost'
```

## Coop service (`src/net/coop.ts`)

| Field | Type | Meaning |
|---|---|---|
| `address` | string | relay address (research.md R11) |
| `connection` | `'connecting' \| 'open' \| 'closed'` | own socket |
| `code` | string or null | room code |
| `role` | `'host' \| 'guest'` or null | |
| `players` | `{ id, hero: HeroKind \| null, present }[]` | seats 0 and 1 |
| `roomOpen` | boolean | false after `closed` (host left) |
| `setup` | `RunSetup \| null` | the last start setup |
| `session` | `LockstepSession \| null` | during a run |
| `notice` | `'notFound' \| 'full' \| 'version' \| 'closed' \| 'connectionLost' \| null` | shown on the friend menu or the select |
| `runs` | integer | runs started in this room; a change tells the room screen to start the new run |

`createCoop(address, version, clock, connect, pageBase)`: `connect` opens the socket (`src/net/socket.ts` in the game, in-memory connections in `tests/net/harness.ts`), `pageBase` is the page address without its query, for the room link. Connection lost (a malformed message or the own socket closing) ends the run's session and forgets the room (code, role, seats), keeping only the notice, so the select can create or join a new room.

### RunSetup

`{ seed: number (u32), heroes: [HeroKind, HeroKind], build: StartItem[], firstBossDue?: 600, invulnerable: boolean }`; host player 0, guest player 1.

## Relay room table (`relay/rooms.ts`)

| Entity | Fields |
|---|---|
| Connection | opaque id, `send(text)`, `close()` (supplied by the adapter) |
| Room | `code` (4 letters, A–Z without I, O), `version`, `seats: [Connection \| null, Connection \| null]` (host seat 0), `indexed` (code still joinable) |
| Index | `Map<code, Room>` of joinable rooms; `Map<Connection, Room>` for routing |

Rules: `create` → new room, seat 0, `created`; `join` → `notFound` / `full` / `version` or seat 1, `joined` to the joiner and `joined` to the host; `fwd` → forwarded to the other seat if present, else dropped; text over 1024 bytes → `error tooLarge`; `leave` or close → other seat told `left`, or `closed` when the host leaves (room un-indexed, guest kept); room forgotten when both seats are empty. Nothing is logged or stored.

## Validation rules (from the spec)

Canonical constraints; tasks cite them as `Entity.field`.

| Entity.field | Constraint |
|---|---|
| `Room.code` | exactly 4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ` (A–Z without I and O); typed input upper-cased, other characters dropped |
| `Room.seats` | at most 2; seat 0 is the host (player 0), seat 1 the guest (player 1) |
| `Room.version` | string of at most 32 characters; a join with a different string is refused |
| `Message.text` | one JSON object, at most 1024 bytes |
| `Command.moveX`, `Command.moveY` | integers in [-127, 127], no length rule (a keyboard diagonal is 127, 127; the core normalises the move) |
| `Command.choice` | absent or an integer in [0, 3) (`OFFER_SIZE`) |
| `Command.giveUp`, `Command.autoBreather` | absent or `true` |
| `Batch.from` | integer in [0, 2^31), equal to the next step expected from that player |
| `Batch.list` | 1 to 64 commands |
| `Hash.tick` | positive integer multiple of 60 |
| `Hash.hash` | integer in [0, 2^32) |
| `RunSetup.seed` | integer in [0, 2^32) |
| `RunSetup.heroes` | exactly 2 known hero kinds, index = player id |
| `RunSetup.build` | a list that `parseBuild` accepts unchanged |
| `RunSetup.firstBossDue` | absent or `TEST_BOSS_DUE` (600) |
| `LockstepSession.delay` | 6 steps (`INPUT_DELAY`) |
| `LockstepSession.lastHeard` | friend gone after 5000 ms of silence while `pauses` is empty |
| `LockstepSession.waitingSince` | `waiting` line after 1000 ms |
