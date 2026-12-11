# Contract: deploy and CI workflows (FR-006, FR-007)

## `.github/workflows/deploy.yml`

- Trigger: only `release: types: [published]` (unchanged).
- Steps of the one `production` job, in order: checkout, pnpm, Node, Install, **Build** (`pnpm build` with env `VITE_RELAY_URL: wss://blocky-survivors-relay.dudusotero.workers.dev`), **Deploy relay** (`pnpm exec wrangler deploy --config relay/wrangler.jsonc`, env `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `WRANGLER_SEND_METRICS: 'false'`), **Deploy** (unchanged). A failed build deploys nothing, and a failed relay deploy stops the job, so the game is not deployed.
- No `--var` on any wrangler command; no new secret.

## `.github/workflows/ci.yml`

- **Build** step gets env `VITE_RELAY_URL: wss://blocky-survivors-relay.dudusotero.workers.dev`.
- **Preview** step unchanged (it uploads the game's preview only; the relay has no previews).

## `wrangler.jsonc` (game)

No `main`; static assets only; its comment says the relay is its own Worker in `relay/wrangler.jsonc`.
