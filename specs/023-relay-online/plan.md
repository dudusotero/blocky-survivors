# Implementation Plan: Co-op on the public site, put the relay online

**Branch**: `023-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/023-relay-online/spec.md` (GitHub issue #156, spec PR #158 merged as ca7c2ec), the relay and lockstep code of specs 021 and 022 on `main` (6dc814b: `relay/`, `src/net/`, `wrangler.jsonc`, `.github/workflows/{ci,deploy}.yml`)

## Summary

The relay becomes a Cloudflare Worker, `blocky-survivors-relay`, in `relay/` beside the local relay: a thin `worker.ts` checks the `Origin` (pure `origin.ts`) and hands each WebSocket to one SQLite-class Durable Object that holds the existing pure room table in memory through a pure `hub.ts`, which runs the once-a-second keep-alive and silence check when frames arrive (no alarm). The room table gains three limits (25 rooms, 100 connections, 60 frames a second per connection), shared with `pnpm relay`. The lockstep session sends its commands in batches of 3 steps with a fixed input delay of 15 steps, flushing waiting commands before a pause notice, a Leave and the end of a run; the core and its hashes see the same commands at the same steps. A page answers the relay's `alive` so a hidden tab stays present without protocol pings. The release-gated deploy workflow builds the game with `VITE_RELAY_URL=wss://blocky-survivors-relay.dudusotero.workers.dev`, deploys the relay, then the game; CI builds previews with the same address. Agents only ever run the Worker under `wrangler dev` (`pnpm relay:worker`).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict); Node.js 22.12+ (CI Node 26); the Worker runs on the Cloudflare Workers runtime (`workerd`, locally through `wrangler dev`)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5, `ws` and `wrangler` (both dev only, already present). No new dependency: the Worker's few runtime types are declared in `relay/cloudflare.d.ts` (research.md R1).

**Storage**: none. Rooms live in the Durable Object's memory only; its SQLite storage is declared (Workers Free requires it) and never used. No browser storage change.

**Testing**: Vitest in Node: session (delay 15, batches of 3, flush before pause/Leave/end, same hash), coop service (flush order, `alive` answer), room table limits with a manual clock, origin rule, hub beat, config and workflow checks (SC-005); the existing 021/022 relay, session and scenario tests updated to the new constants. Web QA per [quickstart.md](./quickstart.md) with `pnpm relay:worker` and `pnpm preview`.

**Target Platform**: browsers as before; the relay on Cloudflare Workers Free (deployed only by the release workflow)

**Project Type**: static single-page browser game plus the relay (local `ws` server and Cloudflare Worker sharing one pure room table)

**Performance Goals**: about 22 frames a second per page (20 `cmds`, 1 `alive`, 1 `hash`; SC-004 allows 25), so a two-player hour is about 7,920 of the 100,000 daily requests; the relay does constant work per frame plus one beat a second over at most 100 connections

**Constraints**: no game rules in the relay; nothing stored or logged; Origin checked before the object is reached; deployed config cannot admit `localhost` (committed `RELAY_MODE=deployed`); no repeating request of the relay's own; no deploy outside `deploy.yml`; agents never run `wrangler deploy`, `wrangler versions upload`, `wrangler login` or read secrets

**Scale/Scope**: new files `relay/{worker,hub,origin}.ts`, `relay/cloudflare.d.ts`, `relay/wrangler.jsonc`, tests `tests/relay/{origin,hub,config}.test.ts`. Changed: `relay/{rooms,server}.ts`, `src/net/{session,coop}.ts`, `tests/net/*`, `tests/relay/rooms.test.ts`, `tests/debug/api.test.ts`, `wrangler.jsonc` (comment), `.github/workflows/{ci,deploy}.yml`, `package.json` (script), `CLAUDE.md`, `README.md`, the `inputDelay` line of specs 021/022 debug contracts

## Key Decisions

Details and alternatives in [research.md](./research.md), shapes in [data-model.md](./data-model.md), Worker rules in [contracts/relay-worker.md](./contracts/relay-worker.md), workflows in [contracts/workflows.md](./contracts/workflows.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Worker in `relay/`** (R1): `worker.ts`, `wrangler.jsonc`, `cloudflare.d.ts`; no new dependency; the game's Worker stays static assets.
2. **One in-memory object** (R2): `idFromName('rooms')`, location hint `enam`, standard WebSocket API (no hibernation), SQLite class declared, storage unused.
3. **Origin and local mode** (R3): pure `originAllowed(origin, mode)`; `RELAY_MODE` committed as `deployed`, `local` only through `pnpm relay:worker`'s `--var`; 403 before the object.
4. **Limits in the room table** (R4): 100 connections (`open` returns false → 503), 25 rooms, a ring of 60 frame times per connection; both relays.
5. **Beat on frames** (R5): `hub.ts` sends `alive` and ticks the table when a frame arrives ≥ 1 s after the last beat; no alarm, no timer.
6. **Presence without pings** (R6): a page answers a relay `alive` when its own is ≥ 1 s old.
7. **Batches of 3, delay 15** (R7): `produce` holds commands at once and sends every third; `flush`; `pause()` returns `[batch, pause]`; `leave()` sends unsent commands with the give-up; `endRun` flushes before `over`.
8. **Deploy and CI** (R9): Build, then Deploy relay, then Deploy in `deploy.yml` (a failed build deploys nothing); `VITE_RELAY_URL` on both builds; Preview unchanged.
9. **Config test** (R10): text and comment-stripped JSON checks, no parser dependency.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | This is the relay the constitution allows ("a minimal relay for online co-op that forwards player inputs … introduced by its own spec, with no game rules and no stored personal data"): the Worker reuses the pure forwarding table, stores nothing, logs nothing, has observability off. No new dependency (R1, R10); one new dev script. No new screen, account or setting. |
| II. Original content | PASS | No assets or strings added. |
| III. Deterministic core | PASS | `src/core/` is untouched; the session feeds the same commands at the same steps for the same inputs, only 15 steps later instead of 6; a test shows the same seed, heroes and commands give the same state hash as before (SC-001). The relay holds no rule. |
| IV. Spec-driven factory | PASS | Issue #156, spec merged (#158). The production gate holds: the relay is deployed only by `deploy.yml` on a published release; agents run only `wrangler dev`; no new workflow, trigger or secret. Spending money: Workers Free only. |
| V. Proof of Done | PASS | Slice 1 changes how co-op feels (delay) and slice 3 makes Play with a friend show on the public site and previews, so both are `ui` with Web QA; slice 2 is checked by unit tests plus Web QA against `wrangler dev` (SC-002, SC-003). |
| VI. Proportionate rigor | PASS | Unit tests for the session, relay limits, origin rule, hub and configs; one check per acceptance scenario (US1 AS1 by Web QA SC-002, US1 AS2 and SC-006 by the owner, US2 AS1 by SC-003, US3 AS1 by SC-005). No tests for Later items; the open notes of #5 and #6 stay Later except the Origin check the spec requires. |
| VII. Desktop and touch | PASS | No layout change; Web QA plays one desktop and one phone context. Relay work per frame is constant. |

Post-design re-check (after data-model and contracts): PASS.

## Project Structure

### Documentation (this feature)

```text
specs/023-relay-online/
├── spec.md
├── plan.md                    # This file
├── research.md                # Phase 0 (R1–R11)
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1 (CI and Web QA guide, per slice)
├── contracts/
│   ├── relay-worker.md        # connection answers, Origin rule, limits, keep-alive
│   ├── workflows.md           # deploy.yml, ci.yml, wrangler.jsonc
│   └── debug-api.md           # inputDelay 15
├── checklists/
│   └── requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
relay/
├── rooms.ts           # + MAX_ROOMS, MAX_CONNECTIONS, MAX_FRAMES_PER_SECOND; open() returns boolean
├── server.ts          # pnpm relay: closes a refused connection at once
├── cli.mjs            # unchanged
├── hub.ts             # new, pure: room table + beat on frames (the Worker object's core)
├── origin.ts          # new, pure: originAllowed(origin, mode)
├── worker.ts          # new: Worker fetch (426/403) + Durable Object RelayRooms (503/101)
├── cloudflare.d.ts    # new: the runtime types worker.ts uses
└── wrangler.jsonc     # new: blocky-survivors-relay, DO + sqlite migration, vars, observability off
src/net/
├── session.ts         # INPUT_DELAY 15, BATCH_STEPS 3, producedUpTo, flush, pause() → array
└── coop.ts            # sends pause batches in order, flush before over, answers relay alive
tests/
├── net/{session,coop,scenarios,scenarios022}.test.ts, harness.ts   # updated constants, new cases
├── relay/{rooms,origin,hub,config}.test.ts
└── debug/api.test.ts  # inputDelay 15
.github/workflows/{deploy,ci}.yml
wrangler.jsonc, package.json, CLAUDE.md, README.md
```

**Structure Decision**: both relays live in `relay/` and share `rooms.ts`; the Worker's testable parts (`hub.ts`, `origin.ts`) are pure modules loaded by Vitest in Node, and `worker.ts` only binds them to the Workers runtime.

## Slices

| Slice | Phases (tasks.md) | Content | Risk | `ui` |
|---|---|---|---|---|
| 1 | 1–2 | Plan docs; batches of 3 and delay 15 in the session and coop service; alive answer; tests; debug contract lines; CLAUDE.md `src/net` line | high (co-op netcode, input timing) | yes (own hero answers after 0.25 s in co-op; `inputDelay` 15) |
| 2 | 3–4 | Room table limits; origin rule; hub; Worker and its config; `pnpm relay:worker`; tests; CLAUDE.md relay section | high (relay) | no (nothing a player sees until slice 3 sets the address); Web QA still runs SC-002 and SC-003 against `wrangler dev` |
| 3 | 5 | Deploy and CI workflows, game `wrangler.jsonc` comment, config test, README, CLAUDE.md Deploy section | high (relay deployment, workflows with secrets) | yes (Play with a friend shows on previews and, after the release, on the public site) |

## Later

Not built here (spec Later, and the open notes of features #5 and #6 that the spec does not require):

- Spec Later: a custom domain, relays in several regions, public matchmaking, limits per network address, rate limiting outside the Worker, a paid plan, a message of its own for a full relay or a used-up allowance, an adaptive input delay, keeping rooms across a relay deploy.
- Seat token for a rejoin (a page can claim any held seat of a room whose code it knows).
- The session's command buffer is unbounded (a page that sends commands far ahead grows the receiver's map).
- Pong-only presence keeps a frozen page present on `pnpm relay` (moot on the Worker, which sends no pings, research.md R6).
- Two-namer lock-out when two players drop 2–3 s apart.
- A pause held over 60 s ends a rejoin.
- The first refused rejoin attempt is final.
- A connecting attempt has no timeout of its own.
- The narrow window where a notice arrives before the session exists and can desync.
- `src/net` lint does not forbid `location`, `self` and `globalThis`.
- When every page of a room is hidden for over five minutes, the deployed relay hears none of them and counts them gone (research.md R6); they rejoin as spec 022 provides.

## Complexity Tracking

No violations. The Worker, its configuration and a type declaration file are the minimum the spec's deployment asks for; no dependency is added.
