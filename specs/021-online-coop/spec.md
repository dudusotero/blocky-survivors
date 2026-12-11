# Feature Specification: Online co-op: play a run with a friend

**Feature Branch**: `dudusotero/spec-online-coop-5`

**Created**: 2026-12-10

**Status**: Draft

**Input**: GitHub issue #5, "Online co-op: play a run with a friend". The issue body is the source of truth: two players on different devices play the same run together, through a room with a short code or a link, in deterministic lockstep over a minimal WebSocket relay that only forwards input commands and stores nothing (constitution I and III). The issue predates most features since #4; the core they built is already multiplayer-ready (a list of players with small integer ids, one input command per player per tick with movement, upgrade choice, give-up and auto-pick fields, enemies and bosses targeting the nearest living hero, Anvil's health growing with the living heroes, offers and chest offers per player, a pending offer holding the run, a state hash), so this feature adds the room, the relay, the lockstep session and the screens around that core, plus two small core rules (shared experience and leaving a run with more than one player). Deploying the relay (planned as a Durable Object in the game's Worker) is owner-gated and not part of this feature.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 020 stays as written, and single-player runs give exactly the same states and state hashes as before.

- **Character select** (spec 003 FR-001; spec 007 FR-001 to FR-003; spec 005's Options button): the select gains a **Play with a friend** button and the F key whenever a relay address is known (FR-001, FR-002). Spec 007 FR-003 ("looks as it does in v0.6.0" at 1280×720 and 390×844) is relaxed so the new button fits; FR-001 and FR-002 of spec 007 still hold with it.
- **Experience** (spec 002 FR-003 and its assumption "co-op may revisit sharing later"): in a run with more than one player, a gem collected by a living hero gives its experience to every living hero (FR-004).
- **Give up** (spec 010 FR-005 and its Later item on runs with more than one player): a give-up request from some but not all living players downs those players' heroes and the run goes on; a request from every living player ends the run as before. In a room the pause screen's Give up is **Leave** and returns to the character select without results (FR-005, FR-006).
- **Pause** (spec 001 FR-006 and its test-mode start): in a room, pausing or hiding the page pauses the run on both screens; runs in a room do not start paused in test mode, and `pause()`, `resume()` and `step(ticks)` change nothing there (FR-005, FR-008).
- **Offer screen** (specs 002, 014 and 019): while the friend still chooses, the screen says so (FR-005).
- **Results screen** (spec 004 FR-005 and FR-006; spec 003 FR-007; spec 010 FR-003 and FR-004; spec 019's "Bosses defeated" row): a co-op run's results list both players' heroes and levels, offer Back to room and Leave room instead of Restart and Change hero, and neither show nor save best times (FR-006).
- **Fallen hero** (spec 006 FR-006; spec 013's characters): a down hero stays drawn where it fell, faded, and its player's camera follows the friend (FR-004).
- **Sound and effects** (spec 005's Later item "which players' events each browser plays"; specs 017 and 020): every browser plays the sounds and effects of every event of the run (FR-004).
- **Test mode** (the repo guide's debug section and the `debug-api.md` contracts of specs 001 to 020): `snapshot()` gains `room` and `roomScreen`; the host's `?seed`, `?build`, `?boss` and `?invulnerable` decide a room's runs (FR-003, FR-008).
- **Later items delivered**: spec 001's "Online co-op and more than one local player" (online only), spec 003's "Online co-op hero selection screens", spec 010's give-up rule for co-op.

## Clarifications

### Session 2026-12-10

- Q: What happens when one player pauses, or a phone hides the page, in a shared run? → A: The run pauses on both screens; the other screen shows "Your friend paused" with Leave, and the run goes on once every player who paused has resumed. A lockstep run cannot go on without both players' input, so a shared pause is the only honest choice, and it covers a phone backgrounding the tab. (auto-answered by agent)
- Q: What is the difference between leaving and losing the connection, and when does the other player stop waiting? → A: Leaving is the player's own choice (Leave on the pause screen, behind a confirmation) and returns them to the character select. The friend counts as gone when the relay reports their connection closed, or after 5 s without any message from them while the run is not paused; their hero then goes down, any pause they held ends, and the other keeps playing alone. A player whose own connection closes sees "Connection lost" and returns to the character select. (auto-answered by agent)
- Q: What does "Experience is shared" mean when Orbit and Fast Learner change the experience per gem? → A: Each player keeps their own experience bar and level; a gem collected by any living hero gives every living hero that gem's experience at that hero's own rate, so the passives keep their value and levels stay close. A down hero gains nothing. With one player this is today's rule. (auto-answered by agent)
- Q: May both players pick the same hero? → A: Yes; each screen's camera follows its own hero, which is enough to tell them apart, and blocking a pick would need conflict rules for no gain. (auto-answered by agent)
- Q: Which relay does the game use, locally and once the relay is deployed? → A: The relay address is a build setting. A build without one uses the local relay of `pnpm relay` (`ws://localhost:8787`) on a page served from `localhost` or `127.0.0.1`, and hides Play with a friend on every other page, so production and PR previews show no broken co-op button until the owner-gated deploy sets an address. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create a room and start a run together (Priority: P1)

On the character select a player picks Play with a friend, then Create room. A room screen shows a four-letter code and a Copy link button. The friend, on another device, picks Play with a friend, types the code and joins (or opens the shared link). Both see the three hero cards with each one's pick marked You or Friend; the host presses Start and the run begins on both screens.

**Why this priority**: without a room there is no co-op; it is the entry to everything else.

**Independent Test**: with `pnpm relay` running and the production build served, two browser contexts create and join a room, pick heroes and start; both snapshots show the same room, players, heroes and seed.

**Acceptance Scenarios**:

1. **Given** two browser windows on a local relay, **When** one creates a room and the other joins with its code, both pick heroes and the host starts, **Then** the run starts on both with both heroes on the field (issue scenario 1).
2. **Given** a room's link, **When** a second window opens it, **Then** it joins that room without typing the code.
3. **Given** the friend menu, **When** a player enters a code that matches no open room, **Then** "Room not found" shows and nothing is joined.

---

### User Story 2 - Play in one world (Priority: P1)

Each player moves their own hero with their own controls, keyboard on one device and touch on the other. Each screen follows its own hero; both see the other hero, the same enemies, gems and boss. A gem either hero collects fills both experience bars. On a level-up each player picks from their own cards, and the world waits until both have chosen.

**Why this priority**: it is what co-op is: two players in the same run.

**Independent Test**: two contexts, one at 1280×720 with the keyboard and one at 390×844 with touch, move their heroes and play to the first level-up; both snapshots agree at the same tick.

**Acceptance Scenarios**:

1. **Given** a co-op run, **When** each player moves with their own controls, **Then** both screens show both heroes moving and the same enemies (issue scenario 2).
2. **Given** a co-op run, **When** both heroes level up, **Then** the run waits on both screens until both have chosen, and each build gains that player's own choice (issue scenario 3).
3. **Given** one player has chosen and the other has not, **When** the first player looks at their screen, **Then** it shows "Waiting for your friend to choose…".

---

### User Story 3 - Going down, leaving and losing the connection (Priority: P1)

A hero at zero health is down: it stays where it fell, faded, and its player watches the friend play on. The run ends when both heroes are down, with results for both. A player who leaves from the pause screen returns to the character select, and the friend keeps playing alone; the same happens when a friend's phone loses the network or closes the tab.

**Why this priority**: runs end, and real devices drop out; a run that freezes forever for the other player would make co-op unplayable.

**Independent Test**: two contexts play until both heroes are down and read both results screens; in another run one player leaves, and in a third one context is closed, and the other keeps playing.

**Acceptance Scenarios**:

1. **Given** a co-op run, **When** one hero goes down, **Then** the other keeps playing and the down player's screen follows the friend's hero; **When** the second hero goes down, **Then** both screens show the results with both heroes and levels (issue scenario 4).
2. **Given** a co-op run, **When** one player confirms Leave, **Then** that player is back on the character select and the other keeps playing alone with the friend's hero down (issue scenario 4).
3. **Given** a co-op run, **When** one player's page is hidden or that player presses P, **Then** the run pauses on both screens, and it goes on once that player resumes.

---

### User Story 4 - The same run on both screens (Priority: P1)

Both browsers run the same simulation from the same inputs, and they check it: every second of run time they compare state hashes. If the hashes ever differ, the run ends on both screens with a clear message instead of two players silently playing different games.

**Why this priority**: lockstep only works if the two simulations stay identical; an unnoticed drift would show each player a different world.

**Independent Test**: two contexts play a minute of a co-op run; at every compared tick both report the same hash.

**Acceptance Scenarios**:

1. **Given** a co-op run, **When** both browsers reach the same tick, **Then** they report the same state hash (issue scenario 5).
2. **Given** the two hashes compared at a tick differ, **When** the comparison runs, **Then** both screens show "Out of sync" and the run ends.

### Edge Cases

- A phone backgrounds the tab or locks the screen: the run pauses on both screens (FR-005); if the OS closes the page, the relay reports the connection closed and the friend keeps playing alone (FR-006).
- A slow or uneven mobile network: commands arrive late, the run waits instead of guessing, and after 1 s of waiting the screen says so (FR-003); after 5 s of silence the friend counts as gone (FR-006).
- The friend joins with an older page after a new version was released: the join is refused with a message to reload (FR-001).
- A third player tries the code of a full room: "Room is full" (FR-001).
- A player rotates the phone or resizes the window on the friend menu or the room screen: it is laid out again for the new size (FR-001).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Rooms**: whenever a relay address is known (FR-002), the character select MUST show a **Play with a friend** button (also the F key) that opens the friend menu: **Create room**, **Join room** with a code field (typed on a desktop keyboard or the phone's on-screen keyboard, letters in any case) and **Back**. A room's code is 4 letters from A to Z without I and O. Creating a room shows the room screen with the code and a **Copy link** button that copies the page's address (origin and path, without other parameters) with `?room=<code>`; opening such a link starts joining that room at once. The room screen shows the three hero cards of the select, each player's pick marked **You** or **Friend** on both screens (both may pick the same hero), a **Leave** button (Escape) that returns to the character select, and, for the host only, a **Start** button (Enter) that works once a friend has joined and both have picked; the guest sees "Waiting for the host to start". The room closes when its host leaves it, from any screen, and a guest still on the room screen then returns to the character select with "The room was closed". A join MUST be refused with a short message on the friend menu when no open room has the code ("Room not found"), the room already has two players ("Room is full") or the two pages run different game versions ("Your friend has a different version of the game. Reload the page."). The friend menu, the room screen and the new screens of FR-005 to FR-007 MUST fit at 1280×720, 390×844, 844×390 and 640×280 as spec 010 FR-006 requires (everything inside the screen, nothing overlapping, buttons at least 44 × 44 px, text at least 12 px), and lay themselves out again when the screen is resized or rotated.
- **FR-002**: **Relay**: `pnpm relay` MUST start a local relay at `ws://localhost:8787` that needs no account and nothing outside the machine. It creates rooms with unique codes, admits at most two players per room, forwards each message of a player only to the other player of the same room, tells a player when the other's connection closes, closes a room when its host leaves or both have left, and refuses messages larger than 1 KB. It has no game rules, keeps nothing but the open rooms in memory, and writes no message, address or code to a log or to storage. The game MUST connect to the relay address set at build time; a build without one uses `ws://localhost:8787` on a page served from `localhost` or `127.0.0.1` and hides Play with a friend on every other page. This feature neither deploys the relay nor adds it to the Worker's configuration.
- **FR-003**: **Lockstep**: when the host starts, both browsers MUST create the same run from the host's setup: the seed (the host's `?seed`, else a new random seed), the heroes in player order (host player 0, guest player 1) and the host's honoured test flags `?build`, `?boss` and `?invulnerable` (the guest's own are ignored in a room). Each browser then sends only its own player's input commands, with the fields they already have (movement, upgrade choice, give-up, auto-pick), numbered by lockstep step, one step per call of the core's step (a tick, or a decision step while an offer holds the run, so steps keep counting and commands keep flowing while the run tick stands still), each for the step 6 steps (0.1 s) after the one it was read on, and runs a step only once it holds both players' commands for that step, so both browsers step it with exactly the same commands. While the friend's commands are late the run waits, and after 1 s of waiting the screen shows "Waiting for your friend…". Only input commands, the start setup, pause and leave notices and state hashes travel; the networking adapter lives outside `src/core/`, which never imports it.
- **FR-004**: **One world**: both screens MUST draw both heroes; each screen's camera follows its own player's hero and its HUD (health, experience, level, build, timer) shows its own player's values. Enemies, gems, bosses and chests follow the rules specs 001 to 019 already set for several players. **Shared experience** (core rule): in a run with more than one player, when a living hero collects a gem, every living hero gains that gem's experience at its own experience per gem (Orbit's passive and Fast Learner count for their holder); a down hero gains none. A hero at zero health is **down**: it stays drawn where it fell at half opacity and neither moves, fires, collects nor blocks; its player's camera follows the friend's hero while that one lives, with the line "You are down. Watching your friend." Every browser plays the sounds and effects of every event of the run.
- **FR-005**: **Waiting for both, and a shared pause**: a level-up or chest offer MUST hold the run on both screens until every player with a pending offer has chosen (the core's existing rule); each player chooses only from their own cards, auto-pick Breather stays per player (spec 014), and the screen of a player without a pending offer, or who has chosen, shows "Waiting for your friend to choose…". Pausing (P, Escape, the pause button, or the page being hidden) MUST pause the run on both screens at the same tick; the friend's screen shows "Your friend paused" with a **Leave** button, and the run goes on once every player who paused has resumed. In a room the pause screen's Give up button and its Q key become **Leave**, with the confirmation of spec 010 FR-002 headed "Leave this run?" and the hint "Y to leave · N or Esc to go back".
- **FR-006**: **Leaving, losing the connection and the end of the run**: confirming Leave MUST send the player's give-up request and return that player to the character select. **Core rule** (a change to spec 010 FR-005): in a run with more than one player, a give-up request from some but not all living players downs those heroes at once and drops their pending and owed offers, and the run goes on; a request from every living player ends the run as spec 010 says. The friend counts as **gone** when the relay reports their connection closed or when no message has come from them for 5 s while the run is not paused; from the first step whose command from them is missing, the remaining browser uses a give-up request as their command, ends any pause they held, shows "Your friend left" for 3 s and keeps playing alone. A player whose own connection to the relay closes sees "Connection lost" and returns to the character select. The run ends when every hero is down; each browser still in the run shows the results screen with the time survived, enemies defeated and bosses defeated, and for each player their hero and level reached, headed as spec 010 FR-003 says, with **Back to room** (shown while the room is open) and **Leave room** instead of Restart and Change hero; co-op runs neither show nor save best times.
- **FR-007**: **Same state, checked**: at every tick that is a multiple of 60 (each second of run time), each browser MUST send its state hash after that tick to the other and compare the friend's hash for that tick with its own. On a mismatch both browsers end the run at once on an **Out of sync** screen ("Your games drifted apart, so the run ended.") with Back to room and Leave room, instead of drifting apart silently. Comparing hashes never changes the run.
- **FR-008**: **Test mode**: `window.__blocky.snapshot()` MUST gain `room`, null outside a room, else `{ code, link, role: 'host' | 'guest', localPlayer, connection: 'connecting' | 'open' | 'closed', players, inputDelay, waiting, pausedBy, friendGone, hashCheck, desync }`: `players` each `{ id, hero, present }` (hero null until picked), `inputDelay` 6, `waiting` true while the run waits for the friend's commands, `pausedBy` the ids of the players holding the pause, `hashCheck` the last compared `{ tick, local, remote }` or null, `desync` the tick of a mismatch or null. While the friend menu or the room screen is the scene drawn on top (scene `room`), `roomScreen` MUST give which one (`'menu'` or `'room'`), the screen size, the shown code and the rectangles of each button, field and hero card with their names (null on any other scene). In a room, runs do not start paused, and `pause()`, `resume()` and `step(ticks)` change nothing and return the snapshot, since one browser cannot step a shared run. Every new player-facing string goes through `src/ui/text.ts`.

### Key Entities

- **Room**: a code, a host and at most one guest, each with a player id (host 0, guest 1), a hero pick and whether they are present; exists only in the relay's memory while open.
- **Relay**: the minimal server that creates rooms and forwards messages between the two players of a room; no game rules, nothing stored.
- **Lockstep session**: one browser's view of a shared run: the local player id, the commands of both players by lockstep step with the input delay, who holds the pause, whether the friend is gone, and the last compared hashes. View and network state, never part of the run state.
- **Down hero**: a hero at zero health in a run with another hero still living; part of the run state as today (health 0).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests of the core show: in a two-player run a gem collected by one living hero gives both living heroes its experience at their own rates (an Orbit and a Dash, with and without Fast Learner) and a down hero none; a give-up request from one of two living players downs that hero, drops its offers and lets the next tick run, while one from every living player ends the run with `endReason` `'gaveUp'`; the same seed, heroes and commands give the same state hash in a two-player run with offers, a boss and a leave; and single-player runs give the same state hashes as before this feature.
- **SC-002**: Unit tests of the lockstep session and the relay show: a command read at step s is used at step s + 6 on both sides, also while an offer holds the run; no step runs while a command for it is missing; a gone friend's give-up is used from the first step their command is missing; a hash mismatch at a compared tick ends the session as out of sync; and the relay admits two players per room, refuses a third, an unknown code and a message over 1 KB, forwards only within a room, and holds no room once both players have left.
- **SC-003**: Web QA, with `pnpm relay` and `pnpm preview`, opens two Chromium contexts with `?debug=1`, one at 1280×720 with the keyboard and one at 390×844 with touch: the first creates a room, the second joins with the code, they pick different heroes and the host starts; both snapshots show scene `game`, the same seed and `room.players` with both heroes. Holding a key in one and dragging the joystick in the other moves each hero; at the same tick both snapshots give the same positions for both players and the same enemy count, and each `drawn().characters` holds both heroes with its own hero near the screen centre. In a new room created by the first context, a third context joins by opening the copied link, and `room.players` then holds two players (issue scenarios 1 and 2).
- **SC-004**: Web QA plays SC-003's run to the first level-up: while either player has a pending offer, both snapshots keep the same tick; the player who chose first shows the waiting line; after both choose the run goes on and each player's build holds their own choice (issue scenario 3).
- **SC-005**: Web QA lets both heroes stand still: when the first goes down, the other's tick keeps rising and the down player's `drawn().characters` shows the friend's hero near the screen centre; when both are down, both show the results with both heroes and levels and no best time. In a new run, one player confirms Leave and is on the character select while the other's tick keeps rising with the friend's hero at health 0; in another run, hiding one page sets `pausedBy` on both and showing and resuming it goes on; closing one context lets the other keep playing within 5 s with `friendGone` true (issue scenario 4).
- **SC-006**: Web QA reads `room.hashCheck` in both contexts during the first minute of a co-op run, once with both in Chromium and once with the guest in WebKit: at every compared tick `local` equals `remote` and is the same on both sides, and `desync` stays null (issue scenario 5).

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- Input delay is a fixed 6 ticks (0.1 s at 60 ticks per second), enough for one trip through a relay on a typical home or mobile network; a shorter or adaptive delay is listed under Later.
- Hashes are compared once per second of run time (every 60 ticks): cheap, and a drift is caught within a second.
- The silence timeout is 5 s and applies only while the run is not paused, so a friend who paused (or whose phone hid the page) is never dropped for silence; the other player can always leave.
- The host's page decides the run setup, including the test flags honoured today, so Web QA can set a seed, a build or an early boss for both players from one URL; the guest's own flags are ignored in a room.
- Players have no names: the screens say You and Friend, so the relay never sees anything personal; the code is drawn by the relay, outside the core, and codes are unique among open rooms.
- When the host leaves, the room closes (no host handover); a guest already in a run keeps playing alone and at the end sees only Leave room.
- Back to room returns that player to the room screen with the heroes last picked, and the host can start the next run once both are back; a friend who left can be replaced by anyone with the code.
- Co-op runs neither read nor write best times; the saved data of the game stays as it is.
- Sounds and effects play for every event of the run on both screens, as in single play; the per-key voice limit (spec 005) keeps them bounded.
- The relay's runtime (a small Node server or the Worker run locally) is chosen in the plan, which also justifies any new dev dependency; it must be ready to deploy later as the Durable Object planned for the game's Worker, but this feature changes nothing that deploys.
- Pausing takes effect at the step the pause notice names, so the screen of the player who paused may run on for up to 6 ticks (0.1 s) after the key press; both screens stop at the same tick.
- A leave during a pending offer (the run held) drops the leaver's offer, so the run is never held by a player who is gone.

## Later

Not in this feature; neither built nor tested here.

- From the issue: reviving, up to four players, reconnecting, chat, matchmaking with strangers.
- Deploying the relay (owner-gated, its own issue) and the limits a public relay needs (connections and messages per address, rooms per minute).
- An adaptive input delay, rollback or prediction.
- Host handover when the host leaves, joining a run already in progress, spectators.
- Showing the friend's health or an arrow to the friend's hero on the HUD; a marker telling apart two heroes of the same kind.
- Co-op balance (spawn rates and enemy health per player) and co-op runs in the balance lab; best times for co-op runs.
- Player names.
