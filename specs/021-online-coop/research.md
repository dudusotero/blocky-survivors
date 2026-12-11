# Research: Online co-op

Decisions for [plan.md](./plan.md). Each has a decision, a rationale and the alternatives considered. The spec review of PR #149 (review 6290831203) left six non-blocking notes for the plan; R2, R5, R6 and R15 cover them and say where.

## R1. Relay runtime

**Decision**: a small Node server. `relay/rooms.ts` is the pure room table (no sockets, no clock, codes from an injected random source); `relay/server.ts` is the adapter: one `ws` `WebSocketServer` per loopback address (`127.0.0.1` and `::1`, so a browser resolving `localhost` to either reaches it), port 8787 (`--port <n>` to change it), `maxPayload` 4096 as a hard cap that closes abusive connections while the 1 KB rule itself is applied by `rooms.ts`. `relay/cli.mjs` loads `server.ts` with Vite's `runnerImport`, exactly as `lab/cli.mjs` loads the lab, so the relay is TypeScript without a build step on every supported Node. `pnpm relay` runs `node relay/cli.mjs`. It prints one line ("Relay listening on ws://localhost:8787") and nothing about rooms, messages or addresses. New dev dependency: `ws` (8.x; pick a version old enough for pnpm's minimum release age) and `@types/ws`.

**Rationale**: Node ships a WebSocket client but no server. `ws` is the smallest well-known server, dev-only, never bundled. Keeping all rules in a pure `rooms.ts` makes them unit-testable without sockets and lets the later, owner-gated deploy wrap the same module in a Durable Object (one object per room or one lobby object) without rewriting them. Binding to loopback only means a dev machine on a public network exposes nothing (review note on FR-002).

**Alternatives considered**: `wrangler dev` with a Durable Object (no new dependency, closest to production) needs a Worker script and a `durable_objects` entry in a Wrangler configuration, which FR-002 keeps out of this feature, and starts slower for every Web QA run; a hand-written RFC 6455 handshake and framing is more code to get right than one dev dependency; Node's `--experimental-strip-types` instead of `runnerImport` would print warnings on Node 22 and differ from the lab's established pattern.

## R2. Relay rules and the host leaving

**Decision**: the relay knows only connections, rooms and seats. Messages from a browser are JSON text frames ([contracts/relay-protocol.md](./contracts/relay-protocol.md)): `create`, `join` and `leave` are handled by the relay; every other message (`kind` `fwd`) is forwarded unchanged to the other seat of the same room, never inspected. Codes: 4 letters from the 24-letter alphabet without I and O, drawn by the adapter's `crypto.randomInt`, redrawn while the code is in use. `create` and `join` carry the game version; a join with another version is refused with `version`. A text frame over 1024 bytes is dropped and answered with `error tooLarge`; a frame that is not JSON or not a known relay kind is answered with `error bad`. When a seat's connection closes or it sends `leave`, the other seat is told `left`. When the **host** leaves or its connection closes, the room's code is removed from the index at once (no one can join any more) and the guest, if any, is told `closed`, but the guest's connection and seat stay as they are until the guest leaves or disconnects; once no seat is left, nothing of the room remains. A guest who leaves frees its seat, so a new guest may join while the host is there (spec assumption "a friend who left can be replaced").

**Rationale**: answers the review note "the relay closing the room when the host leaves must not drop a guest who is in a run": the guest's session decides what `closed` means (friend gone in a run, "The room was closed" on the room screen), and its connection never drops, so it never sees Connection lost for the host's leave. SC-005's Leave is done by the host context, so this case is the one Web QA meets.

**Alternatives considered**: closing the guest's socket with the room (sends a playing guest to Connection lost, against US3 AS2); host handover (Later).

## R3. Lockstep model

**Decision**: steps are numbered from 0 per run; one step is one call of `stepRun`, an ordinary tick or a decision step (spec FR-003, review BLOCKING fix 1). `INPUT_DELAY = 6`. Both sessions start a run holding empty commands for steps 0 to 5 of both players. Invariant: a browser that holds no pause has sent its commands for every step below `nextStep + INPUT_DELAY`, where `nextStep` is the next step it will run; each time it runs a step it produces one command (the current keyboard or joystick axes, plus a pending card choice, auto-pick flag or give-up) for step `nextStep + 6`. The commands produced in one frame go out as one `cmds` message `{ from, list }`. A step runs only when both players' commands for it are held; the frame budget comes from `advanceFixedStep` as today, but in co-op it also accumulates while an offer holds the run, so decision steps keep running at 60 per second and commands keep flowing (silence detection stays meaningful while a player chooses). When the friend's command for `nextStep` is missing, the run waits (the accumulator is clamped to one tick so it does not burst afterwards); after 1 s of continuous waiting the screen shows "Waiting for your friend…". A card chosen on the offer screen is stored as `pendingChoice` and rides in the next produced command, so it is applied six steps later on both browsers; from the press the local offer panel is replaced by "Waiting for your friend to choose…" (FR-005) while the run is still held.

**Rationale**: numbering by step is the only scheme that both keeps commands flowing during a hold and never asks for a command at a tick the run cannot reach. A fixed delay with empty prefill is the simplest lockstep that is still smooth on a local relay; batching per frame keeps one message per frame (at most `MAX_TICKS_PER_FRAME` = 5 commands, far below 1 KB).

**Alternatives considered**: numbering by tick (deadlocks the first shared level-up, review BLOCKING 1); adaptive delay, prediction or rollback (Later); the host as authority sending states (breaks "only inputs travel").

## R4. Shared pause

**Decision**: pausing (P, Escape, the pause button, or `visibilitychange` to hidden) makes the session hold a pause at step `p`, its first unsent step (`nextStep + 6` at that moment, or later if it already ran ahead), and send `{ kind: 'pause', step: p }`. A holder sends no commands. Each session stops before `min(p)` over all holders; since the holder sent nothing for `p` onward, the other browser can never run past it, and both screens stop at the same tick. Releasing (Resume, or the page shown again and resumed) sends `{ kind: 'resume' }`, fills its horizon back to `nextStep + 6` with commands of the current axes, and the run goes on once no holder is left. `pausedBy` in the snapshot lists the holders. The friend's screen shows "Your friend paused" with Leave; the local holder sees today's pause screen with Leave instead of Give up. The silence timeout does not count while any pause is held.

**Rationale**: a pause expressed as "I will not send commands from step p" needs no extra agreement round: lockstep itself stops both at the same tick, which is what SC-003 and SC-005 compare. The holder's screen runs on for up to 6 ticks (spec assumption).

**Alternatives considered**: pausing at the press tick (the friend may already be past it); pausing only the local screen (the friend's run would stall anyway, waiting for commands, and drop the pauser for silence after 5 s).

## R5. Gone friend, leaving and lost connection

**Decision**: the friend counts as **gone** when the relay sends `left` or `closed` during a run, or when the session's clock shows 5000 ms since the last message from the friend while no pause is held. Once gone: every later message from the friend is ignored (review note: otherwise a network gap could end in Out of sync), their pause hold is removed, and for every step from the first one whose friend command is missing the session supplies `{ moveX: 0, moveY: 0, giveUp: true }`. The core's partial give-up (R8) downs the friend's hero on that step. The screen shows "Your friend left" for 3 s; `room.friendGone` is true. Confirming Leave in a run sends the local give-up as the command for the first unsent step, then `leave` to the relay, and returns to the character select at once (when the host leaves, the room is closed for the guest, R2). A browser whose own socket closes (error, relay stopped) shows "Connection lost" on the character select. In a co-op run the guest's later `Back to room` is hidden once the room is closed (spec assumption).

**Rationale**: a gone player's give-up from the first missing step is deterministic on the remaining browser and needs nothing from the gone one. Ignoring later messages answers the review's mobile-gap note: both sides may count each other gone and each plays on alone, never comparing hashes again.

**Alternatives considered**: waiting for the friend to come back (reconnect is Later); downing the friend at the step the relay notice arrived (that step may already have a real command from them, so the two would disagree on nothing but the remaining browser would apply a different input than it received).

## R6. Validating the friend's messages

**Decision**: `src/net/protocol.ts` exports `parseRelayMessage(text)` returning a typed message or `null`. A message is accepted only when it is a JSON object of a known kind with exactly the expected fields: steps and ticks integers in `[0, 2^31)`; a `cmds` batch with 1 to 64 commands whose `from` equals the next expected step from that friend (contiguous, no gaps, no repeats); each command with `moveX`, `moveY` integers in `[-MOVE_AXIS_MAX, MOVE_AXIS_MAX]` (no length rule: the keyboard sends 127 on both axes on a diagonal and the core normalises the move), `choice` absent or an integer in `[0, OFFER_SIZE)`, `giveUp` and `autoBreather` absent or `true`; `hash` with a `tick` multiple of 60 and an unsigned 32-bit `hash`; `start` with a seed in the unsigned 32-bit range, two known hero kinds, a `build` that `parseBuild` accepts unchanged, `firstBossDue` absent or `TEST_BOSS_DUE`, `invulnerable` a boolean; `pick` with a known hero kind. A `null` parse ends the session as Connection lost (the socket is closed) and nothing of the message reaches the core. Commands are rebuilt field by field from the parsed values, never passed through.

**Rationale**: answers the review note "never trust remote input": `movePlayers` trusts axis ranges, so a string or a huge axis would put NaN or a teleport into both simulations. Rebuilding commands also keeps the `-0`/missing-field normalisation that makes both browsers step identical values.

**Alternatives considered**: clamping bad values (silently diverges from what the sender simulated); validating in the core (the core already assumes well-formed commands; validation is an adapter concern).

## R7. Hash check

**Decision**: after each ordinary tick for which `state.tick % 60 === 0`, the session records `hashState(state)` for that tick and sends `{ kind: 'hash', tick, hash }`. It keeps the local and remote hashes per tick until both are known (at most a few entries), then sets `hashCheck = { tick, local, remote }` and drops older entries. If `local !== remote`, `desync` is set to the tick and the run ends on that browser on the Out of sync screen; the other browser holds the same two hashes and ends too. Hashing never changes the run (`hashState` only reads it). A hash from a gone friend is ignored (R5).

**Rationale**: once per second is cheap (one `JSON.stringify` of the state) and catches a drift within a second; each browser deciding alone needs no extra message.

**Alternatives considered**: a `desync` notice to the friend (redundant); hashing every tick (wasteful).

## R8. The two core rules

**Decision**:

- **Shared experience** (`src/core/gems.ts`): when a gem of value v is collected by a living hero, `recordEvent('gem', target.id)` stays as today; then, if `state.players.length > 1`, every living player (in id order) runs `gainXp` v times, else only the target does (today's line, unchanged). `gainXp` already applies `xpPerGem(player)`, so Orbit's passive and Fast Learner count for their holder. A down hero gains nothing.
- **Partial give-up** (`src/core/run.ts`, top of `stepRun` after the `over` check): let `living` be the players with health above 0 and `askers` the living players whose command has `giveUp: true`. If `askers` is not empty and equals `living`, the run ends as today (`gaveUp`, all offers cleared, only `gameOver`). With one player this is exactly today's condition. Otherwise, each asker is downed: health 0, `offer` and `offerSource` null, `offersOwed` and `chestsOwed` 0, and its fallen tiles dropped as a death drops them (`dropFallenTiles`); then the step continues in the same call as a decision step or an ordinary tick. The partial give-up first calls `resetStepData`, so the step's events are replaced and the scene never replays the previous step's events, and `stepRun` returns true even when a following decision step applies no choice (the state changed). Downs from give-up add no new event kind.

**Rationale**: both rules only take the new branch with more than one player or a partial request, so a single-player run executes exactly today's statements and `PINNED` hashes stay (SC-001). Continuing the step after a partial give-up keeps the step count of both browsers in line and lets "the next tick run" (SC-001).

**Alternatives considered**: a separate `leave` command field (a give-up already exists in the command and the spec reuses it); downing in a separate step (would add a step that runs nothing).

## R9. Run setup in a room

**Decision**: the host's Start sends `{ kind: 'start', seed, heroes, build, firstBossDue?, invulnerable }`, built from its own flags (the seed from `?seed` or `crypto.getRandomValues`, the honoured test flags only with `?debug=1`); both browsers call `createRun` from that setup with `heroes[0]` the host's pick and `heroes[1]` the guest's. The guest's own flags are ignored in a room. `GameScene` receives a `RunSetup` in its start data instead of reading `options` for a co-op run; single-player runs keep reading options as today.

**Rationale**: one source of truth for everything `createRun` needs; Web QA sets a seed, build or boss for both players from the host's URL.

## R10. Room screens

**Decision**: a new Phaser scene `RoomScene` (key `room`) with two modes. **Menu**: Create room, a code field with Join, Back, and an error line. **Room**: the code, Copy link, the three hero cards of the select with You/Friend tags, Leave (Escape), Start (Enter, host only, enabled once a friend has joined and both picked) or "Waiting for the host to start" (guest), and a line for "Waiting for a friend to join". The code field is an HTML `<input>` (maxlength 4, `autocapitalize="characters"`, `autocomplete="off"`) positioned by the scene over the field rectangle of the layout and removed when the scene stops, so desktop typing and the phone's keyboard both work without Phaser's DOM plugin; letters are upper-cased and anything but A–Z dropped. Hero picks travel as `{ kind: 'pick', hero }` forwarded messages; the room screen of each side keeps both picks. Picks (`pick`) and returns to the room screen (`back`) are room-screen messages: FR-003's list of what travels covers a run, while FR-001 (both picks on both screens) and the Back to room assumption need these two; they carry a hero kind or nothing, never anything personal. Copy link writes `origin + pathname + '?room=' + code` with `navigator.clipboard.writeText` (the snapshot's `room.link` gives the same string for Web QA). `?room=<code>` in the page URL opens `room` in joining mode at once. The pure `src/ui/roomLayout.ts` computes every rectangle from the screen size (unit-tested at 1280×720, 390×844, 844×390 and 640×280: inside the screen, no overlap, buttons ≥ 44 px, text ≥ 12 px), and the scene lays out again on resize.

**Rationale**: one scene for both screens keeps the socket lifecycle in one place; a real input element is the only dependable way to raise the phone keyboard.

**Alternatives considered**: Phaser's DOM element plugin (needs `dom.createContainer` for the whole game); a drawn letter keypad (more UI, worse on desktop).

## R11. Relay address and game version

**Decision**: `src/net/relayAddress.ts` exports `relayAddress(configured, hostname)`: a non-empty configured value (`import.meta.env.VITE_RELAY_URL`) wins; else `ws://localhost:8787` when `hostname` is `localhost` or `127.0.0.1`; else `null`, which hides Play with a friend and makes F and `?room=` do nothing. `vite.config.ts` defines `__GAME_VERSION__` from `package.json`'s version; `create` and `join` carry it. No CI or deploy setting is added: PR previews and production have no address and show no button.

**Rationale**: matches the clarification on relay addresses; the version check catches the "friend has an older page" edge case with one string.

## R12. Coop service across scenes

**Decision**: `src/net/coop.ts` exports `createCoop(address, version, clock, connect, pageBase)` (`connect` opens the socket, so tests supply in-memory connections; `pageBase` builds the room link), created once in `main.ts` (only when the address is not null) and passed to `TitleScene`, `RoomScene`, `GameScene` and the debug API. It owns the socket adapter (`src/net/socket.ts`, the only file that touches `WebSocket`), the room view (code, role, local player id, both picks, presence, connection) and, during a run, the `LockstepSession`. Scenes call it (create, join, pick, start, leave, pause, resume, produce commands, take runnable steps) and read its view; it never touches Phaser.

**Rationale**: the room outlives the scenes (room → run → results → Back to room), so it cannot live in one of them; keeping it Phaser-free leaves `session.ts` and most of `coop.ts` unit-testable.

## R13. Drawing the shared world

**Decision**: `GameScene` sizes its per-player pools by `MAX_PLAYERS = 2` instead of `PLAYER_COUNT = 1`; `LOCAL_PLAYER` becomes the session's local player id (0 outside a room). The camera centre is the local hero while it lives, else the first living friend; a down hero is drawn at alpha 0.5 where it fell and its weapons are not drawn; the HUD reads the local player. In a room: the offer screen shows only the local player's cards, and "Waiting for your friend to choose…" when the local player has no pending offer, or has chosen, while the run is held; the pause screen's Give up becomes Leave and the confirmation "Leave this run?"; a friend's pause shows "Your friend paused" with Leave; banners "Waiting for your friend…", "Your friend left" and "You are down. Watching your friend."; the results list each player's hero and level, no best time, and Back to room (while the room is open) and Leave room; the Out of sync screen with Back to room and Leave room. Sounds and effects already play every event of the run; nothing filters by player, so nothing changes there.

## R14. Test mode in a room

**Decision**: runs in a room do not start paused; `pause()`, `resume()` and `step(ticks)` return the snapshot and change nothing while `room` is not null. `snapshot().room` and `roomScreen` per [contracts/debug-api.md](./contracts/debug-api.md).

## R15. Test and QA strategy

**Decision**: unit tests as plan.md lists, plus `tests/net/scenarios.test.ts` with one test per acceptance scenario (12) driven through `tests/net/harness.ts`: two `LockstepSession`s and two cores linked through `relay/rooms.ts` with in-memory connections and a manual clock. Web QA follows [quickstart.md](./quickstart.md) once per scenario, with the review's procedures:

- SC-003: one context presses P; once both snapshots show the same `tick` and `pausedBy` set, compare positions, enemy counts and hashes, then resume.
- SC-005: two standing heroes at (0,0) take 135 to 376 s to go down with 4 to 8 offers each, so instead one hero stands still until down while the other moves away from it (the moving hero's `drawn()` shows the friend's down hero, the down player's shows the friend's hero near the screen centre and its tick keeps rising); then the second stands still until down and both read the results. `?invulnerable=1` is not used here since it stops gem pickup.
- Production: co-op needs a relay address; this feature ships none, so co-op cannot be played from a phone on the production site or a PR preview. README's roadmap and the release note say so; Web QA plays touch at 390×844 in a second Chromium context on the same machine.

**Rationale**: constitution VI: core logic plus one test per acceptance scenario, no timing tests beyond the spec's own 1 s and 5 s rules (both are driven by the manual clock, so they run instantly).
