# Research: Co-op revive, four players and rejoining

Decisions behind [plan.md](./plan.md). Each entry: decision, rationale, alternatives. "Review note n" refers to the seven non-blocking inline notes of the spec review (PR #150, review 6291071509); how each one is handled is summed up in R14.

## R1. Revive rule: where in the tick

**Decision**: a new `updateReviving(state)` in `src/core/revive.ts`, called by `stepRun` in ordinary ticks only, right after `applyRegeneration` and before `updateGems`, so it counts the heroes living **after** contact damage of this tick (review note 6). It runs only when `players.length > 1`. For each down (`health <= 0`) player: if `away`, `revive = 0`; else if some living hero's centre is within 64 units (squared distance `dx*dx + dy*dy <= 64*64`, no square root), `revive += 1`, else `revive = max(0, revive - 1)`. At `revive === 180` (`REVIVE_TICKS`): `health = maxHealth(player) / 2`, `revive = 0`, `recordEvent(state, 'revive', id)`. Decision steps and give-up steps never call it, so progress stands still during decisions (FR-001).

**Rationale**: after contact damage, a reviver killed this tick does not count, the order the reviewer suggested; after regeneration, a revived Brick reads exactly half its max health at the end of the revive tick, which makes the unit test exact for every hero. Before `updateGems`, so a hero revived this tick can already pick up a gem in the same tick (no rule depends on it either way; it only has to be fixed). Before the "every hero down" check (after `state.tick += 1`), so a revive in the last tick keeps the run alive.

**Alternatives**: before contact damage (a reviver that dies this tick would still count; rejected as less intuitive); in its own pass after the "every hero down" check (a revive could not save a run, but the run already ends only when every hero is down, so no living reviver can exist then: no difference, rejected for clarity).

## R2. Away rule

**Decision**: at the top of `stepRun`, after the "run over" return and before the give-up branches, when `players.length > 1`: for each player, a command with `giveUp: true` sets `away = true` and `revive = 0`; any other command sets `away = false`. This happens in every kind of step (ordinary tick, decision step, give-up step), so a rejoining player's first command clears it even while an offer holds the run (FR-005). The existing partial give-up rule then downs a living asker as today; a down asker is ignored for downing but still becomes away (spec "Give up and leaving", the review fix of line 16).

**Rationale**: one place, one line per player; single-player runs never touch the field (`players.length > 1` gate), so they keep `away = false`.

**Alternatives**: setting `away` only when a give-up downs a living hero (the spec's first draft, shown wrong by the review: a down, gone player would stay revivable).

## R3. Waves scaled by living heroes

**Decision**: in `spawnEnemies` (`src/core/spawn.ts`), the next spawn is `tick + max(1, floor(base * 2 / (L + 1)))` with `base = wave.interval` (× `BOSS_SPAWN_INTERVAL_FACTOR` while a boss lives) and `L` the living heroes counted at the start of the spawn step (the `living` list the function already builds). Integer math only (`Math.floor` of an integer division). With `L = 1` the result is exactly `base` (base is an integer), so single-player spawn ticks are unchanged.

**Rationale**: the spec's formula; the `living` list is already there.

**Note (review note 7)**: with floor the multipliers 1.5, 2 and 2.5 are approximate (interval 36 with 4 heroes gives 14 ticks, ×2.57; interval 20 with 2 heroes gives 13, ×1.54). The unit tests assert the exact tick counts SC-001 gives; the spec's "1.5, 2 and 2.5 times" wording gets "about" in the next PR that touches `spec.md` (constitution VI: wording fixes never get an amendment of their own).

## R4. New run-state fields and the pinned hashes

**Decision**: `Player` gains `revive: number` (0 to 180) and `away: boolean`, appended after `offerSource` so the JSON key order of older fields is unchanged; `createRun` sets `0` and `false`. `RunConfig` gains `down?: readonly number[]`: those players start with `health = 0`, `away = false`, ignored when it lists every player or an id outside the run. The bench test's `PINNED` hashes are updated to the new values, and a second assertion proves single-player play is unchanged: the hash of the state with `revive` and `away` removed from every player, after 600 ticks, equals the old pinned values (kept as `PINNED_BEFORE_022`).

**Rationale**: the spec allows the hash to change only because of the two new fields; stripping them and comparing against the old pins is the cheapest exact proof.

**Alternatives**: keeping the fields out of the run state (spec FR-001 puts them in the state and the hash).

## R5. Rooms of four in the relay

**Decision**: `relay/rooms.ts` seats become `Seat[]` of length 4 (`{ conn, held, heldUntil }`); a join takes the lowest free seat id; `fwd` goes to every other present seat; the joiner gets `joined { code, player, present }` (ids present) and the others `arrived { player }`; everyone already in the room sends its `pick` again on `arrived` (as spec 021 does on `joined`). The room has a `phase`: `'lobby'` or `'run'`, set to `'run'` by the host's relay message `begin` (sent right before its `start` peer message) and back to `'lobby'` by the first `over` (sent by every browser when its run ends, results or Out of sync; the first one is enough since every browser ends at the same step). In `'run'`: a join without a held seat to take gets `error started`; the host leaving is like anyone leaving (the room stays open while anyone is present or a seat is held, FR-004); in `'lobby'` the host leaving closes the room as in spec 021.

**Rationale**: the relay must know whether a run is on to refuse joins and hold seats, but it has no game rules: `begin`/`over` are two content-free notices from the browsers.

**Alternatives**: the relay reading `fwd` contents to see `start` (rejected: the relay never inspects peer data, spec 021 R6); a per-player `over` quorum (needless: all browsers end at the same step).

## R6. Who decides "gone": relay keep-alive and silence rule

**Decision** (FR-004): the relay keeps `lastHeard` per connection, refreshed by every frame and by every WebSocket **pong**; `relay/server.ts` sends a protocol-level `ping` to every connection each second and calls the room table's `tick(now)` each second. A seated connection silent for 5000 ms, or closed, is **gone**: the room table first forwards everything already received from it (frames are handled one at a time in arrival order, so this holds by construction), then sends `gone { player }` to every other present player, closes the connection and ignores anything still arriving on it. A player who sent `leave` gets `left { player }` instead. The page sends an app-level `alive` every second from a `setInterval` in `src/main.ts` (also while paused, waiting or on an offer; `setInterval` keeps running, throttled to at most once a second, in a hidden tab), and the relay sends `alive` back every second, so the page can tell a dead network (R10). The browser-side 5 s silence rule of spec 021 (`session.tick`) is removed: every browser now learns "gone" only from the relay, in the relay's order, so all substitute give-up from the same step.

**Rationale (review note 1)**: the reviewer pointed out that keep-alives also while paused change spec 021's behaviour: a page that stops running entirely (an iOS page frozen on screen lock) now counts as gone after 5 s and rejoins down. That is the spec's intent (FR-004 and the edge case "if the phone freezes or closes the page, its keep-alives stop") and is stated here and in quickstart.md. Desktop Chrome throttles timers of a tab hidden for over 5 minutes to about one wake-up a minute, which would make a live hidden tab count as gone; WebSocket ping/pong is answered by the browser's network stack without page timers, so counting pongs as "heard" keeps such a tab present. A frozen phone page answers no pongs either, so it still counts as gone, as intended.

**Alternatives**: app-level keep-alive only (drops live hidden desktop tabs after 5 minutes); keeping each browser's own silence rule (browsers can disagree with three or more players, which the spec's clarification rules out).

## R7. Lockstep session for N players

**Decision**: `createSession(local, count, now)` with `count` 2 to 4. Commands per step become an array of `count`; per player `remoteNext` (contiguity), `status` (`'here' | 'gone' | 'left'`), and `backAt` (the rejoin step, or null). Rules:

- A step runs once every player's command for it is held; for a player that is `gone` or `left` and has no command for the step, the give-up command `{ moveX: 0, moveY: 0, giveUp: true }` is used, except from that player's `backAt` on, where its real command is awaited.
- `gone`/`left` from the relay: status changes, that player's pause is dropped at once (FR-004: a pause only stops stepping, so when it ends changes no state), their later messages are ignored until they come back.
- Pause, choice, input delay 6 and the waiting line (1 s) stay as spec 021 built them, per player.
- Hash check: every browser sends its hash every 60 ticks to all; the session keeps `Map<tick, Map<player, hash>>`; at each tick where the local hash and at least one remote are known it compares each; any mismatch ends the session as `desync`. `hashCheck` is the last compared `{ tick, local, remote: { id, hash }[] }` with every other **present** player whose hash for that tick has arrived. Hashes of a gone player are dropped.

**Rationale**: the smallest generalisation of the merged session; nothing about the two-player behaviour changes except who decides "gone".

## R8. Rejoin protocol

**Decision** (FR-005):

1. The page reconnects (R10) and sends `join { code, version, seat }` with the seat it held (omitted after a reload, which knows only the code). In a `'run'` room the relay gives that seat if it is held, else the held seat with the lowest id, else `error started`; in a `'lobby'` room with that seat held (the run ended meanwhile) it answers `error ended` and frees the seat. A join while no player is present answers `error ended` too (nobody can send the run; the room closes).
2. The relay answers the page `joined { code, player, present, rejoin: true }` and tells every other present player `returned { player }`.
3. Every browser receives relay notices in the same order, so all agree on the present player with the lowest id, the **namer**. On `returned`, the namer sends the peer message `rejoinAt { player, step }` with `step = nextStep + 60` to everyone, **before** its next `cmds` batch. No browser can run past the namer's `nextStep + 6` without the namer's next batch, which the relay delivers after `rejoinAt` (frames from one sender keep their order), so every browser learns the step before reaching it. Every session sets `backAt[player] = step`.
4. On reaching `step` (before running it), the namer sends relay `state { to: player, data }` with `data = { step, hash, state }` (`state` encoded per R9, `hash = hashState(state)`). The relay forwards it to that seat only, if that seat has just rejoined and not yet received a state.
5. The rejoining page decodes, checks `hashState(decoded) === hash` and the structure (R9). Match: `rejoin = { step, hash, matched: true }`, a new session at `nextStep = step` with `backAt` unset for itself and every other player's status from `present`, produces its commands from `step` on and joins the hash check. Mismatch or a state that fails to decode: "Could not rejoin.", it sends `leave` (its seat closes, the others get `left`) and returns to the character select.
   Commands from the others reach the rejoining page from the moment the relay seated it; it keeps them while waiting for the state. For each other player it takes the first batch it gets as that player's start (no contiguity check before it) and drops commands for steps before `step`. Every command for `step` and later was sent after the page was seated (a browser sends at most 6 steps ahead and the namer added 60 after it heard `returned`), so none is missed. Players absent from `present` are `gone` in the new session and get give-ups, as on every other browser.
6. The others wait at `step` for its first commands ("Waiting for Player 3…" after 1 s); its first command without give-up ends `away` in the core (R2); "Player 3 is back" shows for 3 s when its first command is taken.

**Stall cases (review note 2d)**: if no `state` arrives within 5 s of `joined` (the namer went gone before the rejoin step), the page closes its socket; the relay counts it gone again (seat still held), the others get `gone` and substitute give-up again from `step` (their `backAt` is cleared by `gone`), so nobody stays stuck, and the page tries again on its 2 s schedule within its 60 s. A hash mismatch sends `leave`, so the others substitute give-up and play on. Both cases are outside normal play: no Web QA scenario, one session unit test each.

**Rationale**: the namer rule needs no extra round trip; the 60-step lead is the spec's.

**Alternatives**: every present browser sends the state (up to three 60 KB copies per rejoin; rejected); replaying inputs from tick 0 (rejected by the spec's clarification).

## R9. Run state encoding (review note 4)

**Decision**: `src/net/stateCodec.ts`: `encodeState(state)` is `JSON.stringify(state, replacer)` where the replacer writes `-0` as the string `"\u0000-0"`, `NaN` as `"\u0000NaN"` and `±Infinity` as `"\u0000+Inf"`/`"\u0000-Inf"` (no core string starts with U+0000: every core string is an item, hero, enemy, kind or phase name); `decodeState(text)` is `JSON.parse` with the matching reviver, inside try/catch, followed by a structural check of the top-level fields (`tick`, `phase`, `players` an array with the run's length and each player's `id` equal to its index, `enemies`, `gems`, `bosses` arrays, `rng.state` a u32). The run state has no optional or `undefined` fields (`src/core/types.ts`), so key order survives a round trip and `hashState` of the copy equals the original's.

**Rationale**: `hashState` is FNV-1a over `JSON.stringify`, which writes `-0` as `0`, so a matching hash does not prove `-0` survived; `-0` can arise in the core (for example `x = -offset` in `src/core/spawn.ts` when the offset is 0). No core rule is known to tell `-0` from `0`, but the encoding keeping it removes the question instead of auditing every division. The unit test (SC-001) copies a four-player run mid-way through the codec, plants a `-0`, checks `Object.is` on every leaf and then steps both copies 3600 ticks with the same commands, comparing hashes at every tick.

**Size**: the largest measured state is 62.6 KB (spec review); the 256 KB limit leaves room.

**Trust**: a friend's state is checked for hash and structure only. A crafted state could still make the page misbehave, but so can crafted commands today; the relay is local and rooms are friends only. Validating every field of the run state is left with the public relay (spec Later).

## R10. Page side: loss detection, reconnect timing, the address (review notes 2a, 2b, 2c)

**Decision**: in `src/net/coop.ts`, with the clock injected:

- **Loss**: the own socket closing during a run, **or** nothing from the relay (its `alive` included) for 5000 ms during a run (review note 2c: a dead network can take minutes to close a socket; without this rule the page would show "Waiting for your friends…" instead of "Rejoining…"). Then the coop closes the socket, sets `connection = 'rejoining'`, `rejoinDeadline = now + 60000`.
- **Reconnect timing (review note 2a)**: the first attempt 2000 ms after the loss, then every 2000 ms while no attempt is open. So on a local relay the `gone` state lasts at least 2 s and SC-005's check of `status` `'gone'` cannot miss it.
- **Deadline**: at `rejoinDeadline` without a match: notice `connectionLost`, back to the character select (spec 021's "Connection lost").
- **Address (review note 2b)**: while in a room the page's address carries `room=<code>`, written with `history.replaceState` on `URLSearchParams` of the current address, **keeping its other parameters** (`debug`, `seed`, …), and removed again when the player leaves the room. So a reloaded `?debug=1` page stays in test mode. The room link that Copy link shares stays `?room=<code>` alone (spec 021).
- **Timer**: `src/main.ts` runs `setInterval(() => coop.tick(), 250)`; `coop.tick()` sends `alive` once a second while in a room and drives the loss check, reconnect attempts and the deadline. Scenes no longer call `coop.tick()` per frame.

**Rationale**: the page cannot rely on frames (a hidden tab runs no `requestAnimationFrame`), and a socket on a dead network may never close.

## R11. Seat claim on rejoin (review note 3)

**Decision**: the rejoin `join` names the seat the page held (in memory); a reloaded page names none and takes the lowest held seat, as FR-005 says. No secret seat token is added now.

**Rationale**: on the local relay only the friends' own pages connect, and the run state holds nothing personal, so taking a held seat by code alone is harmless (the reviewer's assessment). A token that only the seat's own page can present belongs with the limits a public relay needs, which the spec lists under Later ("Deploying the relay … and the limits a public relay needs"); the issue that deploys the relay must add it. Two pages reloading at the same moment may swap seats (and so heroes); outside normal play.

## R12. `?down=` travels with the start setup (review note 5)

**Decision**: `readUrlFlags` gains `down: number[]` (`?down=1,2`, honoured only with `?debug=1`, integers 0 to 3, duplicates dropped). `RunSetup` gains `down: number[]` (empty when unused), sent in the `start` message like `build`, `firstBossDue` and `invulnerable`, validated by the protocol (each id < `heroes.length`, distinct, fewer than `heroes.length`); every browser passes it to `createRun` as `RunConfig.down`, which ignores it when it lists every player. The guest's own `?down` is ignored like its other flags. In single player `?down` is ignored (spec FR-007: "in a room").

**Rationale**: the run must be the same on every browser from tick 0.

## R13. View changes

- **Revive ring**: `GameScene` draws, for each down, not away player, a ring (arc of a `Graphics` in the world camera, radius 28 units around the hero's centre, swept `revive / 180` of a turn; colours from `src/render/` styles, no colours set by the scene), and `drawn().reviveRings` lists `{ player, share }`. A `revive` event maps to `sound.levelUp` in `EVENT_SOUNDS` and starts a `levelUpBeam` on the revived hero (`src/render/effects/moments.ts`, a new detector branch on the `revive` event).
- **Tags**: a small text `P2`… above each other player's hero, in the world, one pooled text per player; on the room screen the pick cards list tags (`P1`…`P4`, `You` for the local one).
- **Camera and line**: a down local hero follows the living hero with the lowest id (today's `followedId` already does that); the line becomes "You are down. A friend can revive you.".
- **Lines about other players**: `src/ui/text.ts` helpers pick "your friend" with two players and the player's name ("Player 3") or "your friends" with more.
- **Pools**: `MAX_PLAYERS = 4` in `GameScene` (per-player pools double; all bounded).
- **Rejoining screen**: "Connection lost. Rejoining… 54" with a Leave button (pause-screen layout), shown while `connection === 'rejoining'`.

## R14. The seven review notes

| Note | Handling |
|---|---|
| 1. Keep-alives while paused drop a stopped phone page; desktop throttling | R6: stated as intended (spec FR-004 and edge case); pongs count as heard so a live hidden desktop tab is not dropped. Also in quickstart.md. |
| 2. (a) first reconnect timing, (b) `?debug` kept on reload, (c) dead network, (d) two stalls | R10 (a, b, c) and R8 "Stall cases" (d). |
| 3. Seat token for a public relay | R11: not built; seat named in memory, else lowest held (as FR-005); a token is required work for the relay-deploy issue (spec Later). |
| 4. `-0` in the state encoding; relay forwarding a run state vs constitution I | R9 (codec keeps `-0`, `NaN`, `±Infinity`); plan.md Constitution Check (the state is game data, nothing personal, never kept). |
| 5. `?down` in the start setup | R12. |
| 6. Revive order in the tick | R1: after contact damage and regeneration, before gems. |
| 7. Approximate wave rates | R3: tests assert exact tick counts; "about" goes into the next PR touching `spec.md`. |

## R15. Tests and harness

- Core: `tests/core/revive.test.ts` (revive, away, `down`, waves, the four-player copy-and-carry-on hash test of SC-001); `tests/core/bench.test.ts` new pins plus the stripped-field check (R4).
- Relay: `tests/relay/rooms.test.ts` extended with a manual clock (four seats, fifth refused, `started`, broadcast, gone after 5 s and on close after forwarding, held 60 s, rejoin by seat and by lowest held, `ended`, the 256 KB `state` to one seat only, 1 KB elsewhere, nothing held after close).
- Session: `tests/net/session.test.ts` extended (three sessions fed the same messages substitute give-up from the same step, agree on `backAt`, refuse a mismatched state; stall timeout).
- Harness: `tests/net/harness.ts` grows from host/guest to `browsers[0..3]` with `createHarness(count)`; existing two-player scenario tests keep passing through `host`/`guest` aliases. One scenario test per acceptance scenario (9) in `tests/net/scenarios022.test.ts`.
- Web QA: quickstart.md, once per acceptance scenario.
