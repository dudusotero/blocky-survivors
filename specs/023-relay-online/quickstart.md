# Quickstart: Co-op on the public site, put the relay online

How to check this feature locally: CI checks, then Web QA against the production build with the relay Worker under `wrangler dev`. Worker rules in [contracts/relay-worker.md](./contracts/relay-worker.md), workflows in [contracts/workflows.md](./contracts/workflows.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

Never run `wrangler deploy`, `wrangler versions upload` or `wrangler login`; locally only `wrangler dev` (through `pnpm relay:worker`). Nothing here needs Cloudflare credentials.

## CI checks

```powershell
pnpm lint
pnpm typecheck
pnpm test        # tests/net/session.test.ts (delay 15, batches of 3, flush), tests/relay/{rooms,origin,hub,config}.test.ts, existing 021/022 tests
pnpm build
```

## Web QA setup

```powershell
$env:WRANGLER_SEND_METRICS = 'false'
pnpm relay:worker                                  # terminal 1: relay Worker at ws://localhost:8787, local mode
$env:VITE_RELAY_URL = 'ws://localhost:8787'; pnpm build
pnpm preview                                       # terminal 2: http://localhost:4173
```

`pnpm relay` and `pnpm relay:worker` use the same port; run one at a time. Desktop contexts: Chromium 1280×720 with the keyboard; phone contexts: 390×844 with `hasTouch: true`.

## Slice 1: batches and delay (with `pnpm relay`)

1. Two contexts with `?debug=1&seed=7` (one desktop, one phone): create, join with the code, both pick, host starts. Expect scene `game`, the same seed, `room.inputDelay` 15, and during the first 20 s every `hashCheck` with `local` equal to every `remote`; each hero moves with its own controls.
2. SC-004: count Playwright `framesent` events per page for 60 s of that run: at most 25 a second on average (expected about 22).
3. Pause on one page, resume; Leave on one page: the other plays on (spec 021/022 behaviour unchanged).

## Slice 2: relay Worker (with `pnpm relay:worker`)

1. SC-002: the two-context run of slice 1 step 1 against the Worker; then four contexts join one room (code, code, link), a fifth gets "Room is full", the four start a run with the same seed.
2. SC-003: from Node (`ws` package), connect to `ws://localhost:8787` with `Origin: http://example.com` and with no Origin: both get HTTP 403 (`unexpected-response`) and never open; with `Origin: http://localhost:4173` the socket opens.
3. Smoke: `__blocky.dropConnection()` on the guest during a run: it rejoins (spec 022) through the Worker.

## Slice 3: deploy wiring

1. `pnpm test` covers SC-005 (`tests/relay/config.test.ts`).
2. The PR's CI shows the Preview step green with its preview URL comment; on the preview with `?debug=1`, `snapshot().select.friend` is not null (connecting gives "Connection lost" until the first release with the relay is published; spec Assumptions).
3. After the owner publishes the release (not an agent's step): the Deploy run is green with both Deploy relay and Deploy; `snapshot().select.friend` is not null on the production site; the owner plays on two phones on different networks (SC-006).
