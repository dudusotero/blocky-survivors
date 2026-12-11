# Research: Co-op on the public site, put the relay online

Feature: [spec.md](./spec.md) (issue #156). Code on `main` at 6dc814b: `relay/rooms.ts`, `relay/server.ts`, `src/net/session.ts`, `src/net/coop.ts`, `wrangler.jsonc`, `.github/workflows/{ci,deploy}.yml`.

## R1. Where the relay Worker lives and how it is built

**Decision**: the Worker lives in `relay/` next to the local relay: `relay/worker.ts` (entry: the Worker's `fetch` and the Durable Object class `RelayRooms`), `relay/wrangler.jsonc` (its own Wrangler configuration) and `relay/cloudflare.d.ts` (the few Cloudflare runtime types it uses, as one ambient `declare module 'cloudflare:workers'` plus module-local declarations, so nothing leaks into the game's DOM types). Wrangler bundles `relay/worker.ts` and the pure `relay/rooms.ts` it imports with its own esbuild; nothing in `src/` imports `relay/` (lint, unchanged). The game's `wrangler.jsonc` stays static assets only.

**Rationale**: one folder holds both relays and the shared room table, as FR-001 asks ("the same rules as `pnpm relay`"); the Worker adds no game code to the game's bundle.

**Alternatives considered**: `@cloudflare/workers-types` as a dev dependency (a large type package for five declarations; constitution I asks to justify dependencies; `wrangler types` writes a generated file of thousands of lines into the repo); a `workers/relay/` package with its own `package.json` (a second workspace for three files); a Worker script in the game's `wrangler.jsonc` (FR-001 forbids it).

## R2. Durable Object: one object, in-memory rooms, standard WebSocket API

**Decision**: the Worker forwards every accepted upgrade to one object, `env.ROOMS.get(env.ROOMS.idFromName('rooms'), { locationHint: 'enam' })`. `RelayRooms extends DurableObject` holds one room table in memory (`createRooms` with a random source over `crypto.getRandomValues`) and accepts each socket with the standard API (`new WebSocketPair()`, `server.accept()`, `message`/`close`/`error` listeners), never the hibernation API, and never touches `ctx.storage`. Migration `v1` declares `new_sqlite_classes: ["RelayRooms"]` (Workers Free needs the SQLite backend; the storage stays empty).

**Rationale**: with hibernation the object can be evicted between messages and an in-memory room table would be lost; the standard API keeps the object alive while any socket is open, and rooms must live only in memory (FR-002). Duration is billed while sockets are open, which the spec's arithmetic already covers (one object, about 28 hours a day of the free 13,000 GB-s). The location hint pins the object to Eastern North America, the region the spec's latency figures measure, instead of wherever the first request after a restart comes from.

**Alternatives considered**: hibernatable WebSockets (state would need storage, against FR-002); one object per room (the 25-room and 100-connection limits would need a counter shared between objects, i.e. storage or another object); no location hint (placement would follow the first request after each deploy, so the measured trip would not hold for a room of Brazilian players if a release happened to be first reached from elsewhere; it would also be fine in practice, so the hint is a one-argument choice, not a requirement).

## R3. Origin check and the local mode

**Decision**: a pure `relay/origin.ts` exports `originAllowed(origin: string | null, mode: 'deployed' | 'local'): boolean`: exact match `https://blocky-survivors.dudusotero.workers.dev`, or `^https://pr-[0-9]+-blocky-survivors\.dudusotero\.workers\.dev$`, or, in local mode only, `^http://(localhost|127\.0\.0\.1):[0-9]{1,5}$`. The Worker's `fetch` reads `Origin` and answers `403` (empty body) before touching the object; a request without `Upgrade: websocket` gets `426`. The mode comes from the Wrangler variable `RELAY_MODE`: the committed `relay/wrangler.jsonc` sets `"vars": { "RELAY_MODE": "deployed" }`, and only the new script `pnpm relay:worker` (`wrangler dev --config relay/wrangler.jsonc --var RELAY_MODE:local --port 8787`) overrides it; any value other than `local` means deployed. The deploy workflow runs `wrangler deploy --config relay/wrangler.jsonc` with no `--var`, which the config test checks (SC-005).

**Rationale**: the spec's Assumptions ask for a committed deployed value overridden only for local development; a CLI flag in a dev-only script is the smallest such mechanism and cannot reach a release.

**Alternatives considered**: a committed `relay/.dev.vars` (also read only by `wrangler dev`, but `.dev.vars` is the conventional place for local secrets and `.env*` files are gitignored here, which invites confusion); detecting `wrangler dev` from the request URL's host (couples the rule to the URL the runtime passes; the explicit variable is clearer and testable in Node).

## R4. Limits in the shared room table

**Decision**: `relay/rooms.ts` gains `MAX_ROOMS = 25`, `MAX_CONNECTIONS = 100` and `MAX_FRAMES_PER_SECOND = 60`. `open(conn, now)` returns `false` (and keeps nothing) when 100 connections are open; the Worker's object then answers `503` without accepting a WebSocket, and `pnpm relay` closes the new socket at once. A `create` while 25 rooms live closes that connection (as gone, so nothing else changes). Each connection keeps the times of its last 60 frames in a ring; a frame whose 60th predecessor arrived less than 1000 ms earlier is the 61st within one second and closes the connection (as gone: during a run its seat is held, as for a dropped network). `receive` gets `now` from both adapters.

**Rationale**: one table, one count, tested once in Node for both relays (spec Assumptions allow the limits in `pnpm relay` too); a ring of 60 numbers is exact for "any one second" and bounded.

**Alternatives considered**: a fixed one-second window (lets up to 120 frames through across a window edge, so the "61st frame within one second" test would not hold); limits in `worker.ts` only (untestable in Node, and the local relay would differ).

## R5. The relay's once-a-second work without an alarm

**Decision**: a pure `relay/hub.ts` wraps the room table for the Worker: `open(conn, now): boolean`, `frame(conn, text, now)` (hands the frame to the table, then, when at least `BEAT_MS = 1000` passed since the last beat, sends `alive` to every open connection and calls `rooms.tick(now)`), and `close(conn, now)`. Outgoing frames are not billed; incoming frames are what every page sends at least once a second (its own `alive`), so the beat runs about once a second while any room is open and never while none is. No `setInterval`, no Durable Object alarm (FR-005).

**Rationale**: FR-005 forbids a repeating request of the relay's own; frames already arrive more often than once a second.

**Alternatives considered**: an alarm every second (3,600 billed requests an hour, ruled out by the spec); `setInterval` inside the object (keeps running without requests but is not guaranteed between events and still holds the object; the frame-driven beat is simpler and testable).

## R6. Presence without protocol pings (spec Assumptions)

**Decision**: a Worker cannot send WebSocket protocol pings, so the deployed relay hears a page only through its frames. Today a page sends `alive` from its once-a-second clock (`coop.tick`); a hidden desktop tab's timers slow to once a minute after five minutes, which would make it silent for 5 s and gone. The page therefore also answers the relay's `alive`: when a relay `alive` arrives and the page's last `alive` is at least `ALIVE_MS` old, it sends its `alive` from the message handler (network events are not throttled like timers). In normal play the timer has already sent one in the last second, so no extra frame is sent. While another page in the room is active the relay's beat runs every second, so a hidden page stays present. The local relay keeps its pings (unchanged).

**Rationale**: the spec asks the plan to record how the 5 s rule holds without pings; a reply on receipt keeps the rule with a few lines in `coop.ts` and no new message.

**Alternatives considered**: accept the fallback in the spec (a tab hidden over five minutes counts as gone and rejoins); it remains the behaviour when every page of a room is hidden, which is not normal play.

## R7. Batches of 3 and a fixed delay of 15

**Decision**: `INPUT_DELAY = 15` and `BATCH_STEPS = 3` in `src/net/session.ts`. Steps 0 to 14 hold empty commands for every player, as steps 0 to 5 did. `produce(input)` still fills the local horizon to `nextStep + 15` (one command per step run, read from that frame's input) and holds each command locally at once, but keeps them in an unsent list and returns a `cmds` batch only when the list holds at least 3 commands (the whole list: 3 at one step per frame, more only on a frame that ran several steps). `sentUpTo` keeps its meaning (first step without a local command sent); the new read-only `producedUpTo` is the first step without a local command. A new `flush()` returns the unsent commands as one batch (or null). `pause()` and `leave()` flush first: `pause()` returns `PeerMessage[]` (the flushed batch, if any, then `pause { step }` with `step = producedUpTo`), `leave()` appends the give-up to the unsent commands and returns them as one batch, so pause and give-up steps stay as spec 021 defines them. The coop service sends `flush()` before `over` when a run ends. Batch k covers steps 15+3k to 17+3k; the command for step s+15 is read after step s and leaves after step s+2, 13 steps ahead; s+17 leaves 15 ahead (14 on average). The relay sees about 20 `cmds`, 1 `alive` and 1 `hash` a second per page (SC-004 allows 25).

**Rationale**: the core and its hashes see the same commands at the same steps as before for the same inputs (only the delay moved), so determinism and the state hash are untouched; the remote session already accepts batches of any length (`MAX_BATCH = 64`) in step order, so receivers need no change.

**Alternatives considered**: a timer-based flush every 50 ms (ties messages to the clock, not steps); sending the flush inside the coop service only (an easy-to-forget order; the session owns the step numbers, so it owns the flush); adaptive delay (spec Later).

## R8. Effects on the existing lockstep rules

**Decision**: nothing else changes. The hash check's `HASH_AHEAD` (60 ticks) and the rejoin lead (`REJOIN_LEAD` 60 steps) stay well above a 15-step spread between pages; a rejoined session holds no prefilled commands and takes each other player's first batch whatever its `from` (unchanged); the "Waiting for your friend…" line still shows after 1 s of a missing command. The existing session, coop, scenario and debug-api tests that assume 6 or one batch per frame are updated to the constants, not rewritten.

## R9. Deploy and CI

**Decision**: `deploy.yml` (trigger unchanged: `release: published`) gets a step **Deploy relay** (`pnpm exec wrangler deploy --config relay/wrangler.jsonc`, same secrets and `WRANGLER_SEND_METRICS: 'false'`) right after the **Build** step, which gets `env: VITE_RELAY_URL: wss://blocky-survivors-relay.dudusotero.workers.dev`, so a failed build deploys nothing; the game's **Deploy** step is unchanged and runs only after both succeed (steps of one job stop at the first failure). `ci.yml`'s **Build** step gets the same `env`; its **Preview** step is unchanged. The relay address is a public URL, not a secret.

**Rationale**: FR-006 and FR-007 exactly; no new workflow, trigger or secret.

## R10. Tests of configurations and workflows (SC-005)

**Decision**: `tests/relay/config.test.ts` reads `relay/wrangler.jsonc` and `wrangler.jsonc` with a small comment and trailing-comma stripper in the test, and the two workflow files as text with line-anchored regular expressions (the step order in `deploy.yml`: Build before Deploy relay before Deploy; the `VITE_RELAY_URL` lines; `on:` holding only `release: types: [published]`; no `--var` in any workflow). No YAML or JSONC parser is added.

**Alternatives considered**: the `yaml` and `jsonc-parser` packages (dev dependencies for one test; regular expressions on two short, factory-owned files are enough at this stage).

## R11. Open notes from features #5 and #6

Only the relay Origin check is required by this spec (FR-003, R3). The rest are listed under Later in [plan.md](./plan.md): a seat token, the unbounded session command buffer, pong-only presence keeping a frozen page present (moot on the deployed relay, which hears no pongs, R6), the two-namer lock-out when two players drop 2-3 s apart, a pause over 60 s ending a rejoin, the first refused rejoin attempt being final, no timeout of its own for a connecting attempt, the narrow notice-before-session desync window, and `src/net` lint missing `location`, `self` and `globalThis`.
