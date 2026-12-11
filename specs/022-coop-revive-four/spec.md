# Feature Specification: Co-op: revive a downed friend, up to four players and rejoining

**Feature Branch**: `dudusotero/spec-coop-revive-four`

**Created**: 2026-12-10

**Status**: Draft

**Input**: GitHub issue #6, "Co-op: revive a downed friend and up to four players". The issue body is the source of truth: standing next to a downed friend for a few seconds revives them with part of their health, with a ring showing the progress; rooms accept up to four players and enemy waves scale with the number of players; a player who loses the connection can rejoin the same run within a short time. It builds on spec 021 (online co-op, #5: rooms, the relay of `pnpm relay`, lockstep, shared pause, leaving, the hash check, `snapshot().room`), which lists reviving, up to four players and reconnecting under its Later heading; this feature moves them in. The core already supports any number of players (a list of players, one command per player per step, the nearest living hero as target, Anvil's health × living heroes, a chest offer for every living hero), so it adds two core rules (reviving, waves scaled by living heroes), seats for four in the relay, and the rejoin path. Deploying the relay stays owner-gated and is not part of this feature.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 021 stays as written, and single-player runs play exactly as before (same enemies, positions, events and results at every tick); their state hash values change only because the run state gains two fields per player (FR-001).

- **Down heroes** (spec 021 FR-004 and Key Entities "Down hero"; spec 006 FR-006): a down hero whose player is present can be revived by a living friend (FR-001); a down hero still neither moves, fires, collects nor blocks. The down player's camera follows the living hero with the lowest player id, and the line reads "You are down. A friend can revive you." The run still ends when every hero is down.
- **Give up and leaving** (spec 021 FR-006's core rule; spec 010 FR-005): a player whose give-up request comes in a run with more than one player is **away** (their hero goes down if it was living): their hero cannot be revived until a command without give-up comes from them again, which only happens after a rejoin (FR-004, FR-005).
- **Waves** (spec 004 FR-002, the wave schedule): the time between spawns shrinks with the number of living heroes (FR-003); with one living hero it is the schedule's own interval, so single-player runs are unchanged. The enemy cap of spec 004 FR-003 (100) does not change. Spec 021's Later item "Co-op balance (spawn rates …)" is delivered for spawn rates.
- **Rooms and relay** (spec 021 FR-001, FR-002 and the Key Entity "Room"): a room holds up to four players (ids 0 to 3 in join order), "Room is full" is shown to a fifth, the host can start with two, three or four players once all present players have picked, and the relay forwards each message to every other player of the room (FR-002). During a run the room stays open while any player is present, even after the host leaves, so gone players can rejoin; on the room screen the host leaving still closes it. After a run whose host is no longer present, Back to room is not offered.
- **Player tags** (spec 021 FR-001 and FR-004 "You" and "Friend"; its Later item "a marker telling apart two heroes of the same kind"): players are tagged P1 to P4 by id; the room screen marks each pick with its tag and the local one with **You**, and in a run every other player's hero shows its tag above it (FR-002).
- **Lines about other players** (spec 021 FR-003, FR-005, FR-006): in a room of more than two players, the lines that say "your friend" name the player or say "your friends" ("Player 3 paused", "Player 3 left", "Waiting for your friends to choose…", "Waiting for your friends…"); with two players they stay as spec 021 wrote them.
- **Gone friend** (spec 021 FR-006 and its clarification on leaving and losing the connection): the relay, not each browser, decides that a player is gone: their connection closed, or no message, keep-alives included, came from them for 5 s (FR-004). A gone player who did not choose Leave keeps a seat for 60 s and can rejoin (FR-005); the others see "Player 3 lost the connection" instead of spec 021's "Your friend left", which stays for Leave; during a run, spec 021's "Connection lost" return to the character select happens only once rejoining has failed for those 60 s.
- **Lockstep and hash check** (spec 021 FR-003 and FR-007): a step runs once the browser holds a command for every player of the run, a give-up for gone and left players; every browser sends its hash every 60 ticks to all others and a mismatch with any of them ends the run as Out of sync on every screen (FR-002).
- **Results screen** (spec 021 FR-006): it lists every player's tag, hero and level reached, up to four rows (FR-002).
- **Test mode** (spec 021 FR-008; the debug API contracts of specs 001 to 021): `snapshot()` gains each player's `revive` and `away`, and `room` changes as FR-007 says (`friendGone` gives way to each player's `status`; `connection` gains `'rejoining'`; `hashCheck.remote` lists every other player); `__blocky.dropConnection()` and the host's `?down=` flag are new.
- **Later items delivered**: spec 021's "reviving, up to four players, reconnecting" and "a marker telling apart two heroes of the same kind".

## Clarifications

### Session 2026-12-10

- Q: How long does a revive take, how near must the friend stand, and how much health comes back? → A: 3 s (180 ticks) with a living hero's centre within 64 units of the down hero's centre (the base gem pickup radius); the hero comes back with half its max health. A few seconds is what the issue asks; 64 units is "standing next to" for every hero size (the biggest hero has half side 20); half health is "part of their health" and leaves the revived player a real chance in a crowd. (auto-answered by agent)
- Q: What happens to revive progress when the friend steps away or is hit, and do several friends revive faster? → A: Progress rises one tick per tick while at least one living hero is in range and falls one tick per tick while none is, never below zero; damage to the reviver changes nothing; several friends in range count as one. A brief step away to dodge costs only that time, and one rate keeps the rule simple and the same for two or four players. (auto-answered by agent)
- Q: How do waves scale from one to four players? → A: The time between spawns is the schedule's interval × 2 ÷ (living heroes + 1), rounded down (at least 1 tick): ×1, ×1.5, ×2 and ×2.5 enemies per minute for 1 to 4 living heroes. Experience is shared (spec 021), so a gentler than linear scale keeps levels from racing ahead; counting living heroes, as Anvil's health already does, eases the pressure while friends are down. The cap of 100 enemies stays, for the phone frame rate. (auto-answered by agent)
- Q: How long may a player be gone and still rejoin, and how does the rejoining browser get the run? → A: 60 s. A living peer sends the run state itself, with its hash, through the relay; the rejoining browser checks the hash before playing on. Replaying inputs from tick 0 would need every command of the run and minutes of simulation on a phone, while the state is small plain data whose hash the game already checks. (auto-answered by agent)
- Q: What does a rejoining player find, and what do the others see while a player is gone? → A: The others see "Player 3 lost the connection" (or "Your friend lost the connection" with two players) and that player's hero down, faded and without a revive ring; the run goes on. The rejoining player comes back with their hero down, at the same build and level, and a friend can revive them; the others see "Player 3 is back". Their hero went down when they went gone (spec 021), and reviving is the natural way back. (auto-answered by agent)
- Q: Who decides that a player is gone once there are more than two? → A: The relay, after forwarding every message it got from that player, so every remaining browser lacks that player's command from the same step and substitutes give-up from that step. With two players spec 021's browser-side timeout was enough; with three or four, browsers deciding alone could disagree and drift apart. (auto-answered by agent)
- Q: Must the reviving friend stand still? → A: No; any living hero within range counts, moving or not, so a friend can circle the down hero while fighting. "Standing next to" in the issue describes being close, and a stillness rule would add a case for no gain. (auto-answered by agent)
- Q: Does a hero that was down when a boss chest was picked up get that chest's offer once revived? → A: No; a chest gives offers to the heroes living when it is picked up (spec 019), and a revive gives nothing it missed. Owing offers to down heroes would hold the run at the revive for a choice, against the flow of the fight. (auto-answered by agent)
- Q: Can a player who chose Leave by mistake come back into the run? → A: No; Leave is deliberate (behind a confirmation, spec 021), holds no seat, and a join during the run shows "The run has already started."; the player can join the room again after the run. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Revive a downed friend (Priority: P1)

A friend's hero goes down in the middle of a crowd. Another player runs over and stands next to it; a ring around the down hero fills over three seconds, and the friend is back with half their health, the same build and level, and plays on. Stepping away to dodge drains the ring instead of emptying it.

**Why this priority**: it is the issue's headline: co-op where friends help each other instead of watching.

**Independent Test**: two browser contexts on a local relay start a run with the guest's hero down (test flag `?down=1` on the host); the host stands still next to it; both snapshots show the guest's hero living with half its max health within 3 s.

**Acceptance Scenarios**:

1. **Given** a co-op run with a down hero whose player is present, **When** a friend's hero stands next to it for 3 s, **Then** the down hero is revived with half its max health on every screen (issue scenario 1).
2. **Given** a revive in progress, **When** the friend steps out of range, **Then** the ring drains and the hero stays down.
3. **Given** every hero is down, **When** the step ends, **Then** the run ends with the results for every player, as before.

---

### User Story 2 - Four players in one run (Priority: P1)

Four friends, each on their own device, join one room with its code or link, each picks a hero (tags P1 to P4 show who is who), and the host starts. The world is the same on all four screens; more enemies come than with two players; a gem collected by anyone fills everyone's bar.

**Why this priority**: bigger groups are half of the issue and the reason a room has seats at all.

**Independent Test**: four browser contexts on one machine create and join a room, start and play 20 s; all four report the same state hash at every compared tick, and more enemies have spawned than in a two-player run with the same seed.

**Acceptance Scenarios**:

1. **Given** a room with three players, **When** a fourth joins and all pick, **Then** the host's Start begins the run on all four screens with four heroes (issue scenario 2).
2. **Given** a room with four players, **When** a fifth tries its code, **Then** "Room is full" shows and nothing is joined.
3. **Given** the same seed, **When** a run is played by four players and another by two, **Then** the four-player run spawns more enemies in its first 20 s (issue scenario 2).

---

### User Story 3 - Rejoin after a dropped connection (Priority: P1)

On the train, one player's phone loses the network for a few seconds. Their screen shows "Connection lost. Rejoining…" with a countdown; the others see "Player 3 lost the connection" and play on. When the network returns the page rejoins by itself, picks up the run where the others are, and that player's hero is down until a friend revives it. If the page was reloaded or the phone restored the tab, the room's address in the page brings it back the same way.

**Why this priority**: phones drop connections in normal use; without rejoining, a one-second blip ends a player's run.

**Independent Test**: three contexts play a run; one drops its connection with `__blocky.dropConnection()`; it rejoins by itself and all three report the same hash at the next compared ticks.

**Acceptance Scenarios**:

1. **Given** a co-op run, **When** one player's connection drops and comes back within 60 s, **Then** that page rejoins the same run and reports the same state hash as the others (issue scenario 3).
2. **Given** a co-op run, **When** a player reloads the page, **Then** it rejoins the run in that player's seat.
3. **Given** a gone player who has not rejoined after 60 s, **When** the time is up, **Then** their seat is closed, their page shows "Connection lost" and returns to the character select, and the run goes on without them.

### Edge Cases

- A phone backgrounds the tab: the run pauses for everyone as spec 021 says; if the phone freezes or closes the page, its keep-alives stop, the others play on after 5 s and the player rejoins on return within 60 s (FR-004, FR-005).
- A slow mobile network: messages may lag up to 5 s without the player counting as gone; the run waits for late commands as spec 021 says.
- A hero goes down while Anvil is on the field: the boss ignores it as today, its health is not recomputed, and the revive works the same (FR-001).
- A player rejoins while a level-up offer holds the run: steps keep counting during decisions, so the rejoin completes; the rejoining player's own offers were dropped when they went gone (spec 021).
- The run ended while a player was gone: rejoining shows "The run has ended." and returns to the character select (FR-005).
- A fifth player, or someone joining a room whose run is on with no seat held: "Room is full" or "The run has already started." (FR-002).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Reviving** (core rule): in a run with more than one player, a down hero (health 0) that is not away MUST gather revive progress, part of the run state and the state hash: +1 per tick while at least one living hero's centre is within 64 units of its centre, moving or not (several heroes in range count once), −1 per tick otherwise, never below 0; damage to the reviver and a living boss do not change it, and decision steps leave it as it is (the tick stands still). At 180 ticks (3 s) the hero is revived: its health becomes half its max health, its progress returns to 0, it keeps its build, level and experience and gets no offer it missed while down (a chest picked up meanwhile gave it none), and the step records a `revive` event for that player. An away hero gathers no progress and its progress is 0. Every screen MUST draw a ring around each down hero that is not away, filled by its progress, and play the level-up sound and level-up beam on a revived hero; a down hero is drawn faded as spec 021 says. The run ends when every hero is down, as before.
- **FR-002**: **Up to four players**: a room MUST admit up to four players with ids 0 to 3 in join order (the host is 0); a fifth join is refused with "Room is full", and a join while the room's run is on, with no seat held for a rejoin, with "The run has already started.". The host's Start works once at least two players are present and every present player has picked. The relay forwards each message of a player to every other player of the room. Players are tagged **P1** to **P4** (id + 1): the room screen marks each pick with its tag, the local one with **You**, and in a run each other player's hero shows its tag above it. Lockstep runs a step only once it holds a command for every player of the run (a give-up for a gone or left player), every browser sends its state hash every 60 ticks to all others, and a mismatch with any player ends the run on every screen as Out of sync (spec 021 FR-007). The results list each player's tag, hero and level reached. The room screen with four players and the results with four rows MUST fit at 1280×720, 390×844, 844×390 and 640×280 as spec 021 FR-001 requires.
- **FR-003**: **Waves scale with living heroes** (core rule): after each spawn, the next spawn MUST come floor(interval × 2 ÷ (L + 1)) ticks later, at least 1, where interval is the wave schedule's interval (× 2 while a boss lives, as today) and L the number of living heroes at that step: the schedule's own interval with one living hero, and about 1.5, 2 and 2.5 times as many enemies per minute with 2, 3 and 4 (the floor makes the rates approximate, research.md R3). The cap of 100 enemies and Anvil's health rule (× living heroes at arrival) stay as they are.
- **FR-004**: **Gone, and what the others see**: every page in a room MUST send a keep-alive to the relay every second, also while paused, waiting or on an offer (these clocks live in the pages and the relay, never in `src/core/`). The relay counts a player as **gone** when their connection closes or nothing has come from them for 5 s; it then forwards every message it already got from them, tells every other player of the room, and closes that player's connection, ignoring anything still arriving on it, so every remaining browser lacks that player's command from the same step and uses a give-up request as their command from that step on (spec 021 FR-006), which downs their hero and makes them away. Any pause the gone player held ends as soon as each browser learns they are gone (a pause only stops stepping, so when it ends changes no state). The others see "Player 3 lost the connection" for 3 s ("Your friend lost the connection" with two players), the gone hero faded with no revive ring, and play on. A player who chose Leave is gone for good; any other gone player keeps a seat held for 60 s. During a run the room stays open while any player is present or a seat is held; it closes once neither holds.
- **FR-005**: **Rejoining**: a page that lost its connection during a run MUST show "Connection lost. Rejoining…" with the seconds left of the 60 s and a **Leave** button, and try to reconnect every 2 s; while in a room the page's address carries `?room=<code>`, so a reloaded or restored page joins again too, taking its own seat when it still knows it, else the held seat with the lowest id. On a rejoin the relay tells the others; the present player with the lowest id names a rejoin step 60 steps after the step it has reached and, on reaching it, sends the run state at that step with its state hash, through the relay, to the rejoining page only. The rejoining page MUST check that the hash of the state it got equals the one sent; on a match it plays on from that step with its own commands and joins the hash check, and the others wait at that step for its first commands ("Waiting for Player 3…" after 1 s); on a mismatch it shows "Could not rejoin." and returns to the character select, and its seat closes. Its first command without give-up ends away (core rule), so its hero stays down and can be revived (FR-001); the others see "Player 3 is back" for 3 s. A page whose 60 s pass shows spec 021's "Connection lost" and returns to the character select; a page that rejoins after its run ended shows "The run has ended." and returns there too.
- **FR-006**: **Relay limits and privacy**: the relay MUST stay as spec 021 FR-002 says (local, `pnpm relay` at `ws://localhost:8787`, no game rules, no logs or storage of messages, addresses or codes) with these changes: up to four players per room, held seats and their 60 s, the 5 s silence rule, and one larger message: a run state for a rejoining player, up to 256 KB, forwarded to that player only; every other message over 1 KB is refused. It keeps in memory only open rooms, their seats and held seats, never a run state after forwarding it. This feature neither deploys the relay nor adds it to the Worker's configuration.
- **FR-007**: **Test mode**: `snapshot()` MUST give each run player `revive` (0 to 180) and `away`. `room` changes: `players` each `{ id, tag, hero, status }` with `status` `'here'`, `'gone'` (seat held) or `'left'`; `friendGone` is removed; `connection` gains `'rejoining'`; `hashCheck` is the last compared `{ tick, local, remote }` with `remote` a list of `{ id, hash }` for every other present player; and `rejoin` is null or, on a page that rejoined, `{ step, hash, matched }`. `drawn()` MUST gain `reviveRings`, one `{ player, share }` per ring drawn (share = progress ÷ 180). `window.__blocky.dropConnection()` (test mode only) MUST close the page's relay connection as a network drop would, without a leave notice, so the page then rejoins by itself, and return the snapshot. The host's `?down=<ids>` (honoured only with `?debug=1`, in a room, for ids of players in the run, ignored when it lists every player) starts those players' heroes down and not away. Every new player-facing string goes through `src/ui/text.ts`.

### Key Entities

- **Revive progress**: per player, ticks gathered toward a revive (0 to 180); part of the run state and the hash.
- **Away**: per player, whether a give-up request came from them in a run with more than one player (downing their hero if it was living) and no command without give-up has come from them since; part of the run state and the hash.
- **Seat**: a player's place in a room (id, tag, hero); held for 60 s after its player goes gone without Leave; kept only in the relay's memory.
- **Rejoin**: the step a rejoining page starts from and the state and hash it got for that step; view and network state, never part of the run state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests of the core show: a down hero with a living friend within 64 units is revived after exactly 180 ticks with half its max health, its build and level unchanged and a `revive` event; progress falls one per tick out of range and never below 0; two friends in range revive no faster; an away hero gathers nothing until a command without give-up comes from its player; the run still ends when every hero is down; the next spawn comes interval, ⌊interval × 2 / 3⌋, ⌊interval / 2⌋ and ⌊interval × 2 / 5⌋ ticks later with 1 to 4 living heroes; single-player runs play exactly as before this feature; and a four-player run with a revive, a leave, a gone player and a rejoin (state copied and carried on) gives the same state hash as the same seed and commands without the copy.
- **SC-002**: Unit tests of the relay and the lockstep session show: the relay admits four players per room and refuses a fifth and a join while a run is on without a held seat; forwards each message to every other player of the room; counts a player gone 5 s after their last message or when the connection closes, after forwarding everything they sent; holds a seat for 60 s and gives it back on rejoin; forwards a run state of up to 256 KB to the rejoining player only and refuses other messages over 1 KB; and holds nothing once the room has closed. Three sessions fed the same messages substitute give-up from the same step, agree on the rejoin step, and a rejoining session refuses a state whose hash differs.
- **SC-003**: Web QA, with `pnpm relay` and `pnpm preview`, opens two Chromium contexts with `?debug=1` (host URL with `&seed=7&down=1`), one at 1280×720 with the keyboard and one at 390×844 with touch: after the host starts, both snapshots show player 1 at health 0 with `revive` rising while the host stands still; at the first poll at or after tick 181, player 1 (Dash or Orbit, since Brick regenerates) has health equal to half its max health on both and `revive` 0; while player 1 was down, `drawn().reviveRings` of both held one ring for player 1 with a rising share (issue scenario 1).
- **SC-004**: Web QA opens four Chromium contexts on one machine (host URL `?debug=1&seed=7&invulnerable=1`), creates a room, joins with the code in two contexts and the link in the third, picks heroes and starts: all four snapshots show `room.players` with tags P1 to P4 and the same seed; during the first 20 s every `hashCheck` has `local` equal to every `remote`; at the first poll at or after tick 1200, kills plus enemies alive is higher than in a two-player room with the same URL at its first poll at or after tick 1200; a fifth context trying the code sees "Room is full" (issue scenario 2).
- **SC-005**: Web QA opens three contexts (host URL `?debug=1&seed=7&invulnerable=1`, so no offer holds the run) and starts a run; after 10 s it calls `dropConnection()` in the third: the other two show its `status` `'gone'` and their ticks keep rising with that hero at health 0 and `away` true; the third rejoins by itself with `rejoin.matched` true, `connection` `'open'` and `status` `'here'`, and at the next three compared ticks all three `hashCheck`s agree; its hero came back down, with `away` false, so a friend can revive it. Reloading the third page during a run rejoins it the same way; closing a context entirely makes its `status` `'left'` on the others 60 s after it went gone (issue scenario 3).
- **SC-006**: Web QA checks layouts at 1280×720, 390×844, 844×390 and 640×280: the room screen with four players and the results screen with four rows have everything inside the screen, nothing overlapping, buttons of at least 44 × 44 px and text of at least 12 px; and the single-player smoke check of the project passes unchanged.

## Assumptions

- The nine clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- Revive progress is a per-tick counter in the run state, so reviving follows the same seed and commands on every browser; the ring is drawn from it. No grace period after a revive: half health is enough cover, and a period of no damage is listed under Later.
- A down player watches the living hero with the lowest id; choosing whom to watch is Later.
- Wave scaling counts living heroes at each spawn, so it eases while friends are down and grows back on a revive; the cap of 100 stays, so with four heroes late waves reach the cap sooner, which keeps the phone frame rate of constitution VII.
- Rejoin sends the run state rather than replaying inputs; the plan picks the state's encoding, which must keep every number exactly (the state hash proves it on arrival).
- The rejoin step is 60 steps (about 1 s of play) ahead, enough for the notice to reach every browser before they get there, since lockstep keeps them within 6 steps of each other; while the run is paused, steps do not advance and the rejoin completes after the pause.
- A reloaded page keeps nothing in storage: the room code in the page's address is enough to rejoin, and the seat goes back to the page that knows it, else the lowest held one; saved data stays as it is.
- Rejoining is only for a run in progress; a page whose run ended while it was gone goes to the character select and can join the room again with its code.
- The keep-alive of 1 s and the 5 s silence rule replace spec 021's browser-side 5 s rule, so every browser agrees on when a player is gone; spec 021's two-player behaviour is otherwise unchanged.
- Four browser contexts on one machine are practical for Web QA: the relay is local, the run is small plain data, and each context draws only its own view.
- All heroes start at (0, 0) (spec 001), so a hero started down by `?down=` lies next to its friends at tick 0.

## Later

Not in this feature; neither built nor tested here.

- From the issue: spectating other rooms, public matchmaking, cross-room leaderboards.
- Deploying the relay (owner-gated, its own issue) and the limits a public relay needs.
- A period without damage after a revive; reviving faster with several friends; a revive key or button.
- Choosing which friend a down player watches; an arrow to friends out of view; friends' health on the HUD.
- Raising the enemy cap with more players; enemy health per player; co-op runs in the balance lab.
- Joining a run in progress in a seat nobody held; more than four players; host handover on the room screen.
- Rejoining after a run ended straight to the room screen.
