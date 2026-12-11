---

description: "Task list for spec 023: co-op on the public site, put the relay online"
---

# Tasks: Co-op on the public site, put the relay online

**Input**: Design documents from `specs/023-relay-online/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: requested by the spec (SC-001, SC-005) and the constitution (principle VI: unit tests for logic, one test per acceptance scenario). Acceptance scenarios that need a browser or the owner are Web QA or owner checks, listed as tasks so slices carry them.

**Organization**: phases map to slice PRs (plan.md "Slices"): slice 1 = Phases 1–2, slice 2 = Phases 3–4, slice 3 = Phase 5. The plan documents ship in slice 1.

**Hard rule for every task**: never run `wrangler deploy`, `wrangler versions upload` or `wrangler login`, never read or set the Cloudflare secrets; locally only `wrangler dev` (through `pnpm relay:worker`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1, US2 or US3 of spec.md

---

## Phase 1: Setup (slice 1)

**Purpose**: the documents slice 1 carries.

- [x] T001 [P] Change the `inputDelay: 6` line to `inputDelay: 15` with a note "(15 since specs/023-relay-online)" in `specs/021-online-coop/contracts/debug-api.md` and `specs/022-coop-revive-four/contracts/debug-api.md` (FR-008; contracts/debug-api.md)
- [x] T002 [P] In `CLAUDE.md`, change the `src/net/` line's "input delay 6" to "input delay 15, commands sent in batches of 3 steps" and add `specs/023-relay-online/contracts/debug-api.md` to the debug contract list (FR-008)

---

## Phase 2: Foundational — batches of 3 and a delay of 15 (slice 1)

**Purpose**: the lockstep change every co-op run needs before the deployed relay is usable (FR-005). Blocks Web QA of US1 (SC-002 checks `inputDelay` 15).

**Independent test**: `pnpm test` (SC-001's session parts) and quickstart.md "Slice 1" with `pnpm relay`.

### Tests

- [x] T003 [P] Add session tests in `tests/net/session.test.ts`: a command read after step s is taken at step s + 15 on both pages; at one step per frame `produce` returns one `cmds` batch of 3 commands every 3 steps and null otherwise, the first batch starting at step 15; every command leaves 13 to 15 steps before its step; `flush()` returns the unsent commands; `pause()` returns `[batch, pause]` with `pause.step` equal to `producedUpTo` and `[]` when held; `leave()` returns one batch of the unsent commands plus the give-up (data-model.md "Lockstep session": `delay`, `BATCH_STEPS`, `producedUpTo`, unsent list)
- [x] T004 [P] Add coop service tests in `tests/net/coop.test.ts`: `pause()` sends the flushed batch before `pause`; `endRun()` sends the flushed batch before `over`; a relay `alive` is answered with an `alive` when the page's last one is at least 1 s old and not otherwise (data-model.md "Coop service"; research.md R6)
- [x] T005 [P] Add a test in `tests/net/scenarios.test.ts` that the same seed, heroes and per-step commands give the same state hash run directly through `stepRun` and through two coop services with sessions (delay 15, batches of 3) after 600 steps (SC-001 "same state hash as before")

### Implementation

- [x] T006 Set `INPUT_DELAY = 15`, add `BATCH_STEPS = 3`, the unsent list and the read-only `producedUpTo`, and make `produce` hold each new command at once but return a batch only when 3 or more are unsent, in `src/net/session.ts` (data-model.md "Lockstep session": `delay`, `BATCH_STEPS`, prefilled steps, `producedUpTo`, unsent list; research.md R7)
- [x] T007 Add `flush()`, make `pause()` return `PeerMessage[]` (flushed batch, then `pause { step: producedUpTo }`) and make `leave()` send the unsent commands plus the give-up as one batch, in `src/net/session.ts`, updating the `LockstepSession` interface docs (data-model.md "Lockstep session" operations)
- [x] T008 In `src/net/coop.ts`: send every message of `session.pause()` in order (in `pause()` and in `beginRun` for a hidden page), send `session.flush()` before `over` in `endRun()`, and answer a relay `alive` with the page's own when `now - lastAlive >= ALIVE_MS` (data-model.md "Coop service"; research.md R6)
- [x] T009 Update the existing tests to the new constants and batching without changing what they check: `tests/net/session.test.ts`, `tests/net/coop.test.ts`, `tests/net/harness.ts`, `tests/net/scenarios.test.ts`, `tests/net/scenarios022.test.ts`, and `inputDelay: 15` in `tests/debug/api.test.ts` (SC-001 "existing relay and session tests still pass with the new delay")
- [x] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then Web QA quickstart.md "Slice 1" with `pnpm relay` (two contexts, desktop and phone: `room.inputDelay` 15, matching `hashCheck`, each hero moves; pause, resume and Leave as before) — local checks done in slice 1; the Web QA part is left to the Web QA bot

**Checkpoint**: slice 1 PR (risk high, label `ui`).

---

## Phase 3: User Story 1 — the relay Worker (slice 2, Priority P1)

**Goal**: the relay runs as the Worker `blocky-survivors-relay` with one Durable Object holding the room table, locally under `wrangler dev` (FR-001, FR-002, FR-005 relay side).

**Independent test**: quickstart.md "Slice 2" step 1 (SC-002) with `pnpm relay:worker`.

### Tests

- [x] T011 [P] [US1] Add `tests/relay/hub.test.ts` with in-memory connections and a manual clock: frames reach the room table; `alive` goes to every open connection and silence is counted only when a frame arrives at least 1000 ms after the last beat; no beat without frames; a seated connection silent 5 s is gone at the next beat (data-model.md "Relay hub"; research.md R5)

### Implementation

- [x] T012 [US1] Make `receive(conn, text, now)` take `now` always and `open(conn, now)` return `boolean` (true for now) in `relay/rooms.ts`, and adapt `relay/server.ts` and `tests/relay/rooms.test.ts` (data-model.md "Relay room table")
- [x] T013 [P] [US1] Create `relay/hub.ts`, pure: `createHub(rooms)` with `open`, `frame` (receive, then beat when `now - lastBeat >= BEAT_MS`) and `close` (data-model.md "Relay hub")
- [x] T014 [P] [US1] Create `relay/cloudflare.d.ts` declaring `module 'cloudflare:workers'` (`DurableObject` with `ctx` and `env`) and the minimal Durable Object namespace and state types `relay/worker.ts` uses, without augmenting global DOM types (research.md R1)
- [x] T015 [US1] Create `relay/worker.ts`: default `fetch` answering 426 without `Upgrade: websocket` and forwarding upgrades to `env.ROOMS.get(env.ROOMS.idFromName('rooms'), { locationHint: 'enam' })`; class `RelayRooms extends DurableObject` holding one `createHub(createRooms(randomIndex))` with `randomIndex` over `crypto.getRandomValues`, accepting each socket with `new WebSocketPair()` and `accept()` (no hibernation, no storage, no console) and binding `message` (a binary frame is passed as an empty text, as `relay/server.ts` does), `close` and `error` to the hub with `Date.now()` (data-model.md "Relay Worker"; research.md R2)
- [x] T016 [P] [US1] Create `relay/wrangler.jsonc`: `name: "blocky-survivors-relay"`, `main: "worker.ts"`, `compatibility_date` as the game's, `workers_dev: true`, `preview_urls: false`, `observability: { enabled: false, logs: { enabled: false } }`, Durable Object binding `ROOMS` → `RelayRooms`, migration `v1` with `new_sqlite_classes: ["RelayRooms"]`, `vars: { RELAY_MODE: "deployed" }`, and a comment that only `.github/workflows/deploy.yml` deploys it (data-model.md "Relay Worker": Worker name, Durable Object, `vars.RELAY_MODE`, Observability)
- [x] T017 [US1] Add the script `"relay:worker": "wrangler dev --config relay/wrangler.jsonc --var RELAY_MODE:local --port 8787"` to `package.json`, and check that `pnpm relay:worker` serves `ws://localhost:8787` and that the game on `pnpm preview` creates and joins a room through it (data-model.md "Relay Worker": Address, `vars.RELAY_MODE`; research.md R3)
- [x] T018 [US1] In `CLAUDE.md`: add `pnpm relay:worker` to the Commands table (relay Worker under `wrangler dev`, local mode, same port as `pnpm relay`, run one at a time) and describe in the `relay/` architecture line the Worker (`worker.ts`, `hub.ts`, `origin.ts`, `wrangler.jsonc`), its one in-memory Durable Object, nothing stored or logged, and that only the release workflow deploys it; keep `pnpm relay` (FR-008)

**Checkpoint**: the Worker plays a room locally.

---

## Phase 4: User Story 2 — only the game can use the relay (slice 2, Priority P1)

**Goal**: Origin check and the three limits (FR-003, FR-004).

**Independent test**: quickstart.md "Slice 2" step 2 (SC-003).

### Tests

- [x] T019 [P] [US2] Add `tests/relay/origin.test.ts`: accepts `https://blocky-survivors.dudusotero.workers.dev` and `https://pr-157-blocky-survivors.dudusotero.workers.dev` in both modes, `http://localhost:4173` and `http://127.0.0.1:5173` in local mode only; refuses `https://example.com`, `https://pr-x-blocky-survivors.dudusotero.workers.dev`, `https://blocky-survivors.dudusotero.workers.dev.example.com`, `http://localhost:4173` in deployed mode and `null` (SC-001; data-model.md "Origin rule")
- [x] T020 [P] [US2] Add limit tests to `tests/relay/rooms.test.ts`: the 101st `open` returns false while 100 are open and true again after one closes; the 26th `create` closes that connection while 25 rooms live; 60 frames within one second keep the connection and the 61st closes it, and 61 frames spread over more than one second do not (SC-001; data-model.md "Relay room table": `MAX_CONNECTIONS`, `MAX_ROOMS`, `MAX_FRAMES_PER_SECOND`)

### Implementation

- [x] T021 [P] [US2] Create `relay/origin.ts`, pure: `originAllowed(origin: string | null, mode: 'deployed' | 'local'): boolean` (data-model.md "Origin rule"; research.md R3)
- [x] T022 [US2] Add `MAX_CONNECTIONS = 100`, `MAX_ROOMS = 25` and `MAX_FRAMES_PER_SECOND = 60` to `relay/rooms.ts`: `open` refuses the 101st, a `create` while 25 rooms live makes the connection gone, and a ring of the last 60 frame times per connection makes the 61st frame within 1000 ms gone (data-model.md "Relay room table"; research.md R4)
- [x] T023 [US2] In `relay/worker.ts`, answer 403 with no body before reaching the object when `originAllowed(request.headers.get('Origin'), env.RELAY_MODE === 'local' ? 'local' : 'deployed')` is false, and in `RelayRooms` answer 503 without accepting a socket when the hub's `open` returns false (data-model.md "Relay Worker": Requests; contracts/relay-worker.md "Connection")
- [x] T024 [US2] In `relay/server.ts`, close a new socket at once when the room table's `open` returns false, and update its header comment and the `relay/rooms.ts` header (limits; both relays) (contracts/relay-worker.md "Limits")
- [x] T025 [US2] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then Web QA quickstart.md "Slice 2" with `pnpm relay:worker` and the game built with `VITE_RELAY_URL=ws://localhost:8787`: SC-002 (two contexts, then four plus a refused fifth), SC-003 (Node clients: `Origin: http://example.com` and no Origin get 403, `Origin: http://localhost:4173` opens), SC-004 (Playwright `framesent` count over 60 s of a two-player run: at most 25 a second per page) and the `dropConnection()` rejoin smoke (local checks done in slice 2: lint, typecheck, build, and with slice 1 merged locally the full test suite, Origin 403/101, two contexts through the Worker with matching hashes and about 20 frames a second per page, and the `dropConnection()` rejoin; the four-plus-fifth contexts check is left to Web QA)

**Checkpoint**: slice 2 PR (risk high, label `ui`).

---

## Phase 5: User Story 3 — releases deploy the relay with the game, previews keep working (slice 3, Priority P1)

**Goal**: FR-006, FR-007, FR-008 documents.

**Independent test**: `tests/relay/config.test.ts` (SC-005 pre-merge part) and the PR's own preview.

### Tests

- [x] T026 [P] [US3] Add `tests/relay/config.test.ts` (comment and trailing-comma stripping for JSONC, line regular expressions for YAML, no new dependency): `relay/wrangler.jsonc` has name `blocky-survivors-relay`, a Durable Object class in `new_sqlite_classes`, observability and logs off, `preview_urls: false`, `vars.RELAY_MODE` `deployed`; `wrangler.jsonc` has no `main`; `deploy.yml` is triggered only by `release: types: [published]`, runs the Build step, whose env sets `VITE_RELAY_URL: wss://blocky-survivors-relay.dudusotero.workers.dev`, then `wrangler deploy --config relay/wrangler.jsonc`, then the game's Deploy (order changed in slice 3 so a failed build deploys nothing); `ci.yml`'s Build sets the same address and its Preview step still runs `wrangler versions upload --preview-alias "pr-$PR"`; no workflow passes `--var` (SC-005; contracts/workflows.md; research.md R10)

### Implementation

- [x] T027 [US3] In `.github/workflows/deploy.yml`, give the Build step `env: VITE_RELAY_URL: wss://blocky-survivors-relay.dudusotero.workers.dev`, add the step "Deploy relay" (`pnpm exec wrangler deploy --config relay/wrangler.jsonc` with `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `WRANGLER_SEND_METRICS: 'false'`) after Build, and update the header comment (build, then relay, then game; trigger unchanged) (data-model.md "Relay address in builds"; contracts/workflows.md)
- [x] T028 [P] [US3] In `.github/workflows/ci.yml`, give the Build step `env: VITE_RELAY_URL: wss://blocky-survivors-relay.dudusotero.workers.dev` with a comment that previews use the released relay; leave the Preview step unchanged (data-model.md "Relay address in builds"; contracts/workflows.md)
- [x] T029 [P] [US3] Replace the comment in `wrangler.jsonc` that expects the relay to add a Worker script with one saying the game's Worker stays static assets only and the relay is its own Worker in `relay/wrangler.jsonc` (FR-008)
- [x] T030 [P] [US3] In `README.md`, say co-op works on the public site (two to four players with a room code or link) and move putting the relay online (#156) to Done in the Roadmap (FR-008)
- [x] T031 [P] [US3] In `CLAUDE.md`'s Deploy section, add that `deploy.yml` deploys the relay Worker (`relay/wrangler.jsonc`) before the game and builds the game with the relay's address, that CI's build uses the same address so previews show Play with a friend, and that agents run the relay Worker only with `pnpm relay:worker`; update the `pnpm relay` row and the debug section's "Web QA runs `pnpm relay`" to name `pnpm relay:worker` as the alternative (FR-008)
- [x] T032 [US3] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; after pushing, check the PR's Preview step is green with its URL comment and, on the preview with `?debug=1`, `snapshot().select.friend` is not null (quickstart.md "Slice 3" steps 1–2); record in the PR that the post-release checks (Deploy run green, production `select.friend`, SC-006 on two phones) belong to the owner's release (US1 AS2, US3 AS1) (local checks done in slice 3: lint, typecheck, test (109 files, 1295 tests, the config test among them) and build, plus a build with `VITE_RELAY_URL` set that carries the relay address; the PR's Preview step and `select.friend` on the preview are checked once the PR exists)

**Checkpoint**: slice 3 PR (risk high, label `ui`). The feature is done when it merges; the release and SC-006 are the owner's.

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 (slice 1). T006 → T007 → T008; T009 after T006–T008; T003–T005 can be written first and fail until T006–T008 land.
- Phase 3 needs Phase 2 only for Web QA (SC-002 checks `inputDelay` 15); its code is independent. T012 → T013 → T015; T014 and T016 in parallel with T013.
- Phase 4 needs T012 and T015. T021 and T022 in parallel; T023 after both; T024 after T022.
- Phase 5 needs Phase 3 (the relay config it tests and deploys) and Phase 4 (a public relay must check origins before it is deployable). T026 can be written first; T027–T031 are different files.

## Parallel Examples

- Slice 1: T001, T002, T003, T004, T005 together; then T006–T008 in order.
- Slice 2: T011, T013, T014, T016, T019, T020, T021 together after T012.
- Slice 3: T026, T028, T029, T030, T031 together; T027 alongside.

## Implementation Strategy

MVP is slices 1 and 2: the Worker plays rooms locally with the new lockstep timing and refuses other origins. Slice 3 wires the release and previews; nothing reaches players until the owner publishes a release.
