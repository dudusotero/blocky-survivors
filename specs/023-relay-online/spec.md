# Feature Specification: Co-op on the public site: put the relay online

**Feature Branch**: `dudusotero/spec-156-coop-relay`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #156, "Co-op on the public site: put the relay online". The issue body is the source of truth: online co-op (specs 021 and 022) works today only on a page served from `localhost` with the local relay (`pnpm relay`); this feature puts the relay online on the owner's Cloudflare account as its own Worker with a Durable Object built on the pure room table (`relay/rooms.ts`), on the Workers Free plan, so Play with a friend shows on the public site and two to four players on any devices and networks play a run together. The relay forwards game inputs only, holds no game rules, stores nothing and keeps logs off; it accepts connections only from the game's own pages and keeps limits per connection and on the number of rooms. Deploying it is a production gate (constitution IV): it goes live only when the owner publishes a release, through the existing `.github/workflows/deploy.yml`.

## Changes to earlier specs

Everything else in specs 001 to 022 stays as written; single-player runs and the rules of a co-op run do not change.

- **Relay** (spec 021 FR-002 and its clarification on relay addresses, research R1 and R11; spec 022 FR-006): the relay is also deployed, as the Worker `blocky-survivors-relay` (FR-001), and production and PR preview builds know its address, so they show Play with a friend (FR-006). `pnpm relay` stays as it is for local play and Web QA. The relay gains an Origin check (FR-003) and three limits (FR-004).
- **Lockstep** (spec 021 FR-003 and FR-008, research R3; spec 022 research R7): commands go to the relay in batches of 3 steps instead of one message per frame, and the input delay becomes 8 steps (0.133 s) instead of 6, so `snapshot().room.inputDelay` is 8 (FR-005).
- **Later items delivered**: spec 021's and spec 022's "Deploying the relay (owner-gated, its own issue) and the limits a public relay needs".
- **Repository texts**: the comment in `wrangler.jsonc` that expects the relay to add a script to the game's Worker, the repo guide's `relay/` and Deploy sections and the README change accordingly (FR-007, FR-008).

## Clarifications

### Session 2026-12-11

- Q: Should a page send its commands in batches of several steps, and how many? → A: Yes, in batches of 3 steps, with the input delay raised from 6 to 8 steps so every command keeps today's 83 ms to cross the network; this cuts a two-player hour from about 22,320 to about 7,920 of the 100,000 daily requests (arithmetic in Assumptions). Single-step messages leave only about 4.5 two-player hours a day; larger batches would make the player's own hero feel late. (auto-answered by agent)
- Q: Do PR previews use the deployed relay? → A: Yes: CI builds previews with the relay's address, and the Origin check admits the preview hostnames `https://pr-<n>-blocky-survivors.dudusotero.workers.dev`, so the owner can play co-op on a phone in every PR as for single-player. (auto-answered by agent)
- Q: What are the per-connection and room-count limits? → A: At most 25 open rooms, 100 open connections (25 rooms of four) and 60 frames from one connection in any one second (about three times what a page sends after batching); beyond them the connection is refused or closed, and the page shows the existing "Connection lost". (auto-answered by agent)
- Q: What is the relay Worker called, and how many Durable Objects does it use? → A: `blocky-survivors-relay` (the name the issue suggests), at `wss://blocky-survivors-relay.dudusotero.workers.dev`, with one Durable Object holding every room, as `pnpm relay` holds them in one process. (auto-answered by agent)
- Q: Does the deployed relay accept pages served from `localhost`? → A: No; `http://localhost:<port>` and `http://127.0.0.1:<port>` are accepted only when the relay Worker runs locally under `wrangler dev`, for Web QA. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play with a friend from the public site (Priority: P1)

Two to four friends open the public site on their own phones or computers, on any networks. One picks Play with a friend and creates a room; the others join with the code or the link; they play a run together exactly as they can today on a local relay. Nobody signs up, logs in or sets anything up.

**Why this priority**: it is the whole point of the issue; without it co-op is a developer-only feature.

**Independent Test**: with the relay Worker running locally under `wrangler dev` and the production build served by `pnpm preview`, two and then four browser contexts create, join and play a room.

**Acceptance Scenarios**:

1. **Given** the relay Worker running locally and the game built with its address, **When** two browser contexts create and join a room and the host starts, **Then** they play a run as they do with `pnpm relay`; **and When** four contexts join one room, **Then** the room is full and their run starts (issue scenario 1).
2. **Given** a published release, **When** the owner opens the public site on two phones on different networks, **Then** Play with a friend shows and they play a run together (issue scenario 4, the owner's device check).

---

### User Story 2 - Only the game can use the relay (Priority: P1)

The relay runs on free allowances that a stranger could use up. Pages of other sites cannot open a connection to it, and a connection that sends far more than a game page would is cut off, so the allowance goes to people playing the game.

**Why this priority**: an open relay on a free plan would stop co-op for everyone as soon as someone else found it.

**Independent Test**: against the local relay Worker, a page served from another origin tries to connect and is refused, while the game's page connects.

**Acceptance Scenarios**:

1. **Given** the relay Worker running locally, **When** a page that is not the game's opens a connection to it, **Then** the connection is refused and never opens (issue scenario 2).

---

### User Story 3 - Releases deploy the relay with the game, previews keep working (Priority: P1)

When the owner publishes a release, the existing deploy workflow puts the relay online first and then the game built with the relay's address. Every pull request still gets its preview URL, and previews also show Play with a friend.

**Why this priority**: the relay must reach players through the owner's release gate only, without breaking the preview the owner uses to play every PR on a phone.

**Independent Test**: automated checks of the configurations and workflows before merge, the PR's own preview, and the deploy run of the release once the owner publishes it.

**Acceptance Scenarios**:

1. **Given** a published release, **When** the deploy workflow runs, **Then** it deploys the relay Worker and the game built with the relay's address; **and Given** a pull request from a branch of this repo, **When** CI runs, **Then** it still gets its preview URL (issue scenario 3).

### Edge Cases

- The day's free allowance runs out during play: the relay's connections fail, the players see what they see today when the relay is unreachable ("Connection lost", after spec 022's 60 s of rejoining during a run), single-player keeps working, and co-op works again after the daily reset at 00:00 UTC.
- The owner publishes a release while friends play: the relay restarts and its open rooms are lost; the players see "Connection lost" as above and create a new room.
- A phone switches between Wi-Fi and mobile data during a run: the connection drops and the player rejoins as spec 022 FR-005 provides; nothing new here.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Relay Worker**: the relay MUST run as its own Cloudflare Worker named `blocky-survivors-relay`, served at `wss://blocky-survivors-relay.dudusotero.workers.dev` and accepting WebSocket connections at its root path, with one Durable Object holding the whole room table of `relay/rooms.ts` as it is on `main` when this feature is built (spec 022's rooms of four, held seats, rejoin and 256 KB state frames included). It MUST apply the same rules as `pnpm relay` (seats, the 1 KB and 256 KB message limits, the 5 s silence rule, keep-alives) with the same protocol, so the game needs no change to talk to it. It runs on the Workers Free plan, so its Durable Object class uses the SQLite storage backend; it has no preview URLs (Cloudflare creates none for a Worker that implements a Durable Object). Locally it runs with `wrangler dev` at `ws://localhost:8787`, the address `pnpm relay` uses. The game's Worker (`wrangler.jsonc`) stays static assets only.
- **FR-002**: **Nothing recorded**: the relay Worker MUST hold no game rules and store nothing: rooms live only in the Durable Object's memory, it never writes to the Durable Object's storage, and it writes nothing to the console. Its Wrangler configuration MUST turn observability and its logs off, so no address, code or message is recorded.
- **FR-003**: **Origin check**: the relay MUST accept a connection only when its `Origin` header equals one of: `https://blocky-survivors.dudusotero.workers.dev` (production), `https://pr-<n>-blocky-survivors.dudusotero.workers.dev` with `<n>` one or more digits (PR previews), and, only when run locally with `wrangler dev`, `http://localhost:<port>` or `http://127.0.0.1:<port>` with any port. Any other origin, or no `Origin` header, is refused with HTTP status 403 before the Durable Object is reached, and no WebSocket opens.
- **FR-004**: **Limits**: besides the room table's own limits, the relay MUST hold at most 25 open rooms and 100 open connections (25 rooms of four), and accept at most 60 frames from one connection in any one second (about three times what a game page sends, FR-005). A connection beyond 100 is refused before it opens; a `create` beyond 25 rooms and a connection's 61st frame within one second close that connection. Normal play never reaches these limits, so they have no message of their own: the page shows "Connection lost" as it does for any closed connection.
- **FR-005**: **Fewer messages**: a page in a co-op run MUST send its commands in batches of 3 steps, one `cmds` message for every 3 steps it runs (about 20 a second instead of 60), and the input delay MUST be 8 steps, so each command still leaves its page at least 5 steps (83 ms) before the step that uses it, as today with a delay of 6 and one message per frame. Commands still enter the core as before, the same for every page, so runs and state hashes do not change for the same commands. The relay MUST add no request of its own that repeats while rooms are open (for example no alarm every second, which would cost 3,600 requests an hour): its once-a-second work runs when frames arrive, and every page in a room sends at least one frame a second.
- **FR-006**: **The game's address**: the deploy workflow and CI's build MUST build the game with `VITE_RELAY_URL=wss://blocky-survivors-relay.dudusotero.workers.dev`, so the production site and every PR preview show Play with a friend and use the deployed relay. A local `pnpm build` or `pnpm dev` without the setting stays as today: on `localhost` or `127.0.0.1` it uses `ws://localhost:8787`, served by `pnpm relay` or by the relay Worker under `wrangler dev`. Nothing else in the game changes: no account, login or setting.
- **FR-007**: **Deploy only on release**: `.github/workflows/deploy.yml` MUST, on a published release (its only trigger, unchanged), deploy the relay Worker first and then build and deploy the game with the relay's address, with the existing secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; if the relay's deploy fails, the game is not deployed. No other workflow, trigger or secret is added, and CI's preview step keeps uploading the game's preview as today. Agents never run `wrangler deploy`, `wrangler versions upload` or `wrangler login` and never read the secrets; locally they run only `wrangler dev`.
- **FR-008**: **Documents**: the repo guide (`CLAUDE.md`) MUST describe the relay Worker (where it lives, how to run it locally with `wrangler dev`, that only the release workflow deploys it) and keep `pnpm relay`; `wrangler.jsonc`'s comment MUST say the game's Worker stays static assets only and the relay is its own Worker; the debug contract MUST give `inputDelay` 8; and the README MUST say co-op works on the public site and move this feature to Done in its Roadmap.

### Key Entities

- **Relay Worker**: the Worker `blocky-survivors-relay`; checks the Origin, then hands each connection to the Durable Object.
- **Room table object**: the one Durable Object holding every open room in memory, wrapping `relay/rooms.ts`; stores nothing.
- **Relay address**: `wss://blocky-survivors-relay.dudusotero.workers.dev` in production and PR preview builds, `ws://localhost:8787` locally.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests (run in Node, without Cloudflare) show: the Origin check accepts the production origin, `https://pr-157-blocky-survivors.dudusotero.workers.dev` and, in local mode only, `http://localhost:4173` and `http://127.0.0.1:5173`, and refuses `https://example.com`, `https://pr-x-blocky-survivors.dudusotero.workers.dev`, `https://blocky-survivors.dudusotero.workers.dev.example.com`, `http://localhost:4173` in deployed mode and a missing Origin; the relay refuses a 101st connection and a 26th room and closes a connection at its 61st frame within one second but not at 60; a command read at step s is used at step s + 8 on every page, a page sends one `cmds` message per 3 steps run, and the same seed, heroes and commands give the same state hash as before; and the existing relay and session tests of specs 021 and 022 still pass with the new delay.
- **SC-002**: Web QA, with the relay Worker under `wrangler dev` and the game built with `VITE_RELAY_URL=ws://localhost:8787` and served by `pnpm preview`, opens two Chromium contexts with `?debug=1&seed=7`, one at 1280×720 with the keyboard and one at 390×844 with touch: the host creates a room, the other joins with the code, both pick and the host starts; both snapshots show scene `game`, the same seed, `room.inputDelay` 8 and, during the first 20 s, every `hashCheck` with `local` equal to every `remote`; each hero moves with its own controls. Then four contexts join one room (code, code, link), a fifth gets "Room is full", and the four start a run with the same seed (issue scenario 1).
- **SC-003**: Web QA, against the same local relay Worker, opens WebSocket connections to `ws://localhost:8787` from a Node client sending the header a page of another site sends, `Origin: http://example.com`, and from one sending no Origin: both get HTTP status 403 and never open, while one sending `Origin: http://localhost:4173`, the game's page under `pnpm preview`, opens (issue scenario 2). A Node client is used because a browser page served from another site would also meet the browser's own rules on reaching `localhost`, which could refuse it before the relay does.
- **SC-004**: Web QA counts the frames each page sends to the local relay Worker during 60 s of a two-player run (Playwright's WebSocket `framesent` events): each page sends at most 25 frames a second on average, so a two-player hour stays under about 9,000 of the 100,000 daily requests (at 20 messages per request).
- **SC-005**: Before merge, a unit test reads the configurations and workflows and shows: the relay's Wrangler configuration has the name `blocky-survivors-relay`, a Durable Object class with the SQLite backend, observability and logs off and no preview URLs; the game's `wrangler.jsonc` has no Worker script; `deploy.yml` is triggered only by a published release and deploys the relay before building the game with `VITE_RELAY_URL=wss://blocky-survivors-relay.dudusotero.workers.dev`; CI's build sets the same address and its preview step is unchanged. The feature's own PR gets its preview URL from CI. After the owner publishes the release, the Deploy run is green and, on the production site with `?debug=1`, `snapshot().select.friend` is not null (issue scenario 3).
- **SC-006**: After the owner publishes the release, the owner plays a co-op run on two phones on different networks from the public site (issue scenario 4; the owner's device check, not an agent's).

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- Request budget (issue: incoming WebSocket messages count at 20 to 1 against 100,000 requests a day). Today a page sends about 62 messages a second (60 `cmds`, 1 keep-alive, 1 hash): 223,200 an hour, 11,160 requests per player-hour, 22,320 for a two-player hour (about 4.5 two-player hours or 2.2 four-player hours a day). In batches of 3 steps a page sends about 22 a second: 79,200 an hour, 3,960 requests per player-hour, 7,920 for a two-player hour (about 12.6 two-player hours or 6.3 four-player hours a day). Batches of 2 would give about 8.7 two-player hours with a delay of 7; batches of 6 about 23 hours but a delay of 11 steps (0.183 s), which would make the player's own hero feel late. Batches of 3 with a delay of 8 are the simplest choice that triples the room while every command keeps today's 83 ms to cross the network; the player's own moves take effect 33 ms later than today.
- One Durable Object holds every room, as `pnpm relay` holds them in one process: the room and connection limits are counts in one table, and the free 13,000 GB-s a day of duration (about 28 hours of one object at 128 MB) can never be used up by one object. Relays in several regions are Later (issue).
- The Origin check keeps other sites' pages off the relay; a program outside a browser can still fake the header. The limits bound what one connection can do, and going over a free limit only stops co-op until the daily reset (issue), so stronger protection is Later.
- PR previews use the deployed relay so the owner can play co-op on a phone in every PR, as for single-player. Until the first release with this feature is published, a preview's Play with a friend shows but connecting gives "Connection lost"; a PR that changes the relay or its protocol is played in co-op by Web QA on the local relay Worker, since its preview talks to the released relay.
- The existing deploy token (Cloudflare's "Edit Cloudflare Workers" template, whole account) can deploy a second Worker with a Durable Object; if the first release's deploy is refused for a missing permission, only the owner changes the token.
- `pnpm relay` stays the quick local relay and keeps its tests; the relay Worker reuses the same pure room table, so both behave alike. Where the Worker lacks something the local relay does (the local relay sends a protocol ping every second, spec 022 research R6), the plan records how the same rule holds; if it cannot, a desktop tab hidden for over five minutes may count as gone on the deployed relay and rejoins as spec 022 provides.
- Releasing restarts the relay and drops its open rooms; releases are rare and owner-approved, so no handover is needed.
- The limits (25 rooms, 100 connections, 60 frames a second) apply to `pnpm relay` too if the plan puts them in the shared room table; that changes nothing in local play.

## Later

Not in this feature; neither built nor tested here.

- From the issue: a custom domain, relays in several regions, public matchmaking.
- Limits per network address, rate limiting outside the Worker, a paid plan.
- A message of its own for a full relay or a used-up daily allowance; an adaptive input delay.
- Keeping open rooms across a relay deploy.
