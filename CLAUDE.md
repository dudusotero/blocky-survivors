# blocky-survivors — agent guide

Project rules live in `.specify/memory/constitution.md`; read it first. Everything written to the repo or GitHub is in English. This repository is PUBLIC: never commit or post secrets, tokens, personal data, machine-specific paths, or anything from other projects.

## Autonomous mode (Software House factory)

This repo is worked on by unattended Orca agents. There is usually no human watching the session, so a prompt that waits for an answer stalls the factory. When a Spec Kit command would stop and ask the user, decide yourself and record the decision instead:

- `/speckit-specify` — `[NEEDS CLARIFICATION]` questions: pick the option that best fits the issue and the constitution (simplicity first, original content only, deterministic core); write it into the spec's Assumptions section. Do not wait for choices.
- `/speckit-clarify` — answer each question yourself with the recommended option and apply it to the spec, as the command does after an answer; list every self-answered question in the `## Clarifications` session with the note `(auto-answered by agent)`.
- `/speckit-analyze` — do not ask whether to suggest remediation: apply fixes for every CRITICAL and HIGH finding to spec/plan/tasks, then re-run analyze once.
- `/speckit-implement` — on unchecked checklist items: complete the items that the spec and plan already satisfy; if blocking items remain, stop and escalate to `bot:Coordinator` (workers) or the owner (Coordinator) with the list. Never wait for a yes/no.
- Only a product decision that cannot reasonably be defaulted goes to the owner, as a comment on the issue plus an Orca chat message, and the agent ends its turn.

## Feature resolution in fresh worktrees

`.specify/feature.json` is machine-local (gitignored), so a new worktree does not know the current feature. Before `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` or `/speckit-implement`, point Spec Kit at the feature directory, e.g. in PowerShell:

```powershell
$env:SPECIFY_FEATURE_DIRECTORY = 'specs/001-some-feature'
```

The scripts persist it to `.specify/feature.json` for later commands in the same worktree. Workers receive the feature directory from the Coordinator in their task spec.

## Commands

| Command | What it does |
|---|---|
| `pnpm install` | Install dependencies (also links Phaser's agent skills into `.claude/skills/`) |
| `pnpm dev` | Dev server with hot reload at http://localhost:5173 |
| `pnpm build` | Production bundle in `dist/` |
| `pnpm preview` | Serve `dist/` at http://localhost:4173 (what Web QA plays) |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm typecheck` | TypeScript, strict |
| `pnpm lint` | ESLint and the Prettier check |
| `pnpm format` | Apply Prettier |
| `pnpm balance` | Balance lab: plays every hero with the standard bot on seeds 1-20 and prints the Markdown balance report (options in `specs/008-balance-lab/contracts/lab-cli.md`, `specs/009-build-slots/contracts/lab-cli.md`, `specs/011-new-weapons-1/contracts/lab-cli.md`, `specs/012-new-weapons-2/contracts/lab-cli.md`, `specs/018-fusions/contracts/lab-cli.md` and `specs/019-bosses-anvil/contracts/lab-cli.md`) |
| `pnpm relay` | Local online co-op relay at `ws://localhost:8787` (loopback only, `--port <n>` to change it; `relay/`): prints one line and nothing about rooms or messages; a page served from `localhost` or `127.0.0.1` shows Play with a friend and connects to it |

CI runs lint, typecheck, test and build on every PR; run them locally before opening one. A PR that changes balance numbers (hero, weapon, upgrade, enemy or wave constants) pastes the `pnpm balance` per-hero table and damage bench from before and after the change in its description.

GitHub also runs CodeQL code scanning (default setup: the GitHub Actions workflows and the JavaScript/TypeScript code) on every PR and push to main; its check is advisory, not one of the ruleset's required checks. Dependabot alerts are on, and GitHub's dependency graph lists every package in `pnpm-lock.yaml` and the actions in the workflows, although its documentation says it cannot read the two-document lockfile that pnpm 12 writes; Dependabot's own pull requests (security and version updates) are off. As a check that does not depend on GitHub reading the lockfile, the Audit workflow (`.github/workflows/audit.yml`) runs `pnpm audit --audit-level high` every Monday and after each push to main that changes the lockfile; it never runs on pull requests.

## Architecture

- `src/core/` — game rules: deterministic TypeScript with no Phaser, DOM, clock, randomness, storage or network (lint-enforced). The seeded RNG is `src/core/rng.ts`. Unit-tested in `tests/`.
- `src/scenes/` — Phaser scenes: they step the core, draw its state and collect input; they never decide game rules.
- `src/render/` — draws visual keys (`addVisual`); scenes never set colors or sizes of entities themselves. `src/render/effects/` is the view-only effects engine of light and glow: it reads the run state and each step's events after every tick (also inside `step(ticks)`), starts weapon effects and the shared moments (shatter, gem streak, level-up beam) as tick-aged additive blocky shapes, particles, trails and lights within fixed caps (`budget.ts`: particles 256, 64 under Reduce effects, trails 64, lights 12), with its own view-only random numbers; `src/scenes/EffectsLayer.ts` draws it and holds the light pool. Never imported by the core, so effects never change a run or its state hash.
- `src/assets/manifest.ts` — visual key → flat shape or sprite of the pixel-art atlases in `src/assets/sprites/` (heroes, enemies and item icons are sprites); sound key → synthesized sound today, recorded sound later (constitution II).
- `src/input/` — keyboard and touch joystick adapters that turn devices into per-player input commands (created by the first playable feature).
- `src/debug/` — URL flags and the `window.__blocky` debug API.
- `src/audio/` — sound adapter: turns each step's game events into synthesized sounds through one Web Audio context (`player.ts`), with the per-key voice limit as a pure, unit-tested rule (`select.ts`) and the shared `Sound` service (`sound.ts`) holding volume and mute; never imported by the core.
- `src/save/` — browser storage adapters (best time per hero, sound settings, effects settings); never imported by the core.
- `src/ui/` — every player-facing string (`text.ts`) and pure layout helpers for menus and overlays, unit-tested at phone and desktop sizes.
- `tests/` — Vitest unit tests for pure modules; Phaser is never loaded in tests.
- `src/net/` — online co-op (spec 021), no Phaser, DOM, clock or storage (lint-enforced): the wire protocol and its validation (`protocol.ts`), the lockstep session (`session.ts`: commands numbered by `stepRun` call, input delay 6, shared pause, gone friend, hash check every 60 ticks), the room service that outlives the scenes (`coop.ts`, created once in `main.ts` only when a relay address is known, `relayAddress.ts`) and the only `WebSocket` user (`socket.ts`); never imported by the core.
- `relay/` — the local relay behind `pnpm relay`, dev only: the pure room table (`rooms.ts`: two seats per room, forwarding within a room, 1 KB message limit, nothing logged or stored) and its `ws` server (`server.ts`); never imported by `src/` (lint-enforced), and nothing deploys it (owner-gated).
- `lab/` — the balance lab behind `pnpm balance`, dev only: a standard bot, the run and bench measures and the report, run in Node on the core (`src/core/bench.ts` builds the damage bench). Never imported by `src/` (lint-enforced), so the bundle never contains it; `lab/cli.mjs` loads its TypeScript with Vite's `runnerImport` and spreads runs over worker threads. The report is the same for the same code and options.

Phaser 4 is the engine. Its official agent skills (scenes, input, scale, graphics, cameras, tweens, `v3-to-v4-migration`, `v4-new-features`, …) are linked into `.claude/skills/` by `pnpm install`; check them before using an API you know from Phaser 3, since some APIs changed.

### Multiplayer-ready core

Online co-op is planned for after the single-player features, as deterministic lockstep: every browser runs the same simulation and only player inputs travel, through a small relay that forwards them. To keep that possible, the core follows these rules from the first feature on:

- The run state holds a list of players, never a single global player; a player is identified by a small integer id. Which player this browser controls is a view concern.
- The simulation advances in fixed ticks; each tick consumes one input command per player. Commands are small plain values (for example movement axes quantized to integers, an upgrade choice), so they can be sent over the network unchanged and every browser simulates exactly the same values.
- Choices a player makes during a run (such as a level-up upgrade) enter the core as input commands, never as UI code changing the state.
- No rule depends on screen size, orientation or frame rate: spawn distances, arena and camera rules are core constants.
- State is plain serializable data (no class instances, no Phaser objects); entity ids come from a counter in the state, so a state hash can detect a desync.
- Only deterministic math in `src/core/` (lint-enforced): no `Math.random`, clock, `Math.sin`/`cos`/`atan2`/`pow`/`exp`/`log` or `**`. Trigonometry, if needed, goes through deterministic helpers in `src/core/`.

## Debug and test mode

- `?debug=1` installs `window.__blocky`, a frozen API: `snapshot()` returns the current scene, the current run's seed and the run state (tick, phase, `endReason` (`null`, `'died'` or `'gaveUp'`), players with their hero, level, experience, `facing` (integer axes of the last non-zero move), `build` (weapons and passives with their levels, in slot order), pending `offer` cards (NEW, level, fusion or Breather) with their `offerSource` (`'level'`, `'chest'` or null), `autoBreather` (the auto-pick Breather setting), `crowdFactor`, `touching`, `overlapping` and a `weapons` summary of each weapon in the build (each with its `item`, a fused form with its own fields; Hopwire's last strike, Stamper's falling blocks, Skimmer's tiles in flight, Swath's `lastSwipe`, Emberstep's burning `tiles` and Tagalong's `drones` and `lastVolley` among them), enemies with `enemiesByKind`, `overlapPairs`, gems (the count, and `gemList` with each gem's id, position, `value`, `waited` and `flying`), the last step's gem `merges` (absorbed id, position and the id it joined, in order), kills, state hash, the last step's game `events` and the bosses: `bosses` (each with its kind, cycle, position, health, `maxHealth`, target, `attack`, `phase` and `phaseEnd`; a boss is listed in `enemies` too), the locked `warnings` (circle or lane, with `start` and `land` ticks), `bossNext` (the next boss's due tick, alarm, arrival and side), `chests` and `bossesDefeated`) `sound` (volume, mute, applied output level, sounds started for each of the 14 sound keys and the `minGap` of rate-limited keys, `sound.hit`, `sound.fire` and `sound.pulse`, present before any run) and `effects` (the effects of light and glow: `reduce` (the Reduce effects setting), `live`, `peak` and `caps` of particles, trails and lights, and `started`, how many of each effect kind (`boltSparks`, `pulseWave`, `hopwireArc`, `stamperImpact`, `swathSweep`, `tagalongTracer`, `shatter`, `gemStreak`, `levelUpBeam`, `attackWarn`, `attackImpact`, `pulseGrowth`, `flash`, `shake`) started since the page loaded, counting those `step(ticks)` started; present before any run) and `select` (the character select as drawn: screen size, highlighted hero, title, hint, Options and card rectangles with each card's content, only while scene `title` is on top) and `pause` (the pause screen or the give-up confirmation as drawn: which one, screen size, label or heading, hint, button rectangles with their names, build list, `rows` (each item with its fusion `partner` and `partnerHeld`), hero square and the confirmation's highlight, only while one of them is shown and scene `game` is on top) and `offerScreen` (the level-up or boss chest offer screen as drawn: screen size, its `heading` ("Level up!" or "Boss chest!"), card rectangles and the auto-pick checkbox's touch rectangle with `ticked`, or null for an offer with an item card, only while the local offer is shown and scene `game` is on top) and `joystick` (the touch joystick as drawn: base and knob centres in CSS px as `baseX`, `baseY`, `knobX`, `knobY`, only while it is drawn and scene `game` is on top) and `bossHud` (the alarm `banner` with its text and side, the boss health `bar` with its rectangle, name and share, the edge `arrow` to a boss out of view, each null when not shown, and the `timer` and `pauseButton` rectangles in CSS px, only while scene `game` is on top); `drawn()` returns what the scene on top draws, outside the run state: `characters` back to front (the boss among them with key `boss.anvil`) (key, entity id or null on the select, atlas frame, `flipX`, walk or idle and its frame rate, tint, feet point and size in CSS px), `icons` (offer `card` and HUD `slot` icons with their frame, size and `fused`), `weaponKeys` (the weapon shape keys on screen with their counts, a fused form's own keys among them), `pickups` (the pickup keys on screen with their counts, `{ 'pickup.chest': n }`) and `healthBarFlash`; `pause()`, `resume()` and `step(ticks)` let Web QA verify runs exactly; `step` stops at a level-up whose offer holds the run until a choice (an auto-picked Breather-alone level-up does not hold it) (`specs/001-core-loop/contracts/debug-api.md`, `specs/002-xp-levels/contracts/debug-api.md`, `specs/003-heroes/contracts/debug-api.md`, `specs/004-waves/contracts/debug-api.md`, `specs/005-sound/contracts/debug-api.md`, `specs/006-collisions/contracts/debug-api.md`, `specs/007-select-short-landscape/contracts/debug-api.md`, `specs/008-balance-lab/contracts/debug-api.md`, `specs/009-build-slots/contracts/debug-api.md`, `specs/010-give-up/contracts/debug-api.md`, `specs/011-new-weapons-1/contracts/debug-api.md`, `specs/012-new-weapons-2/contracts/debug-api.md`, `specs/013-pixel-art/contracts/debug-api.md`, `specs/014-auto-pick-breather/contracts/debug-api.md`, `specs/015-merging-gems/contracts/debug-api.md`, `specs/016-joystick-either-side/contracts/debug-api.md`, `specs/017-power-glow/contracts/debug-api.md`, `specs/018-fusions/contracts/debug-api.md`, `specs/019-bosses-anvil/contracts/debug-api.md`, `specs/020-pulse-growth/contracts/debug-api.md`, `specs/021-online-coop/contracts/debug-api.md`). No flag picks a hero: tests choose one on the character select (scene `title`) with a key or a tap. In test mode every run, the first, each Restart and each run after Change hero, starts paused at tick 0.
- Saved data: one best time per hero in `localStorage['blocky-survivors.best']` (JSON of hero to whole seconds, `src/save/bestTimes.ts`) and the sound settings in `localStorage['blocky-survivors.sound']` (`{"volume":6,"muted":false}`, `src/save/soundSettings.ts`) and the effects settings in `localStorage['blocky-survivors.effects']` (`{"reduce":false}`, `src/save/effectsSettings.ts`); nothing else is saved. A fresh browser context starts with no best times, the default sound settings and Reduce effects off, and blocked or damaged storage falls back to an in-memory copy.
- `?seed=<n>` (unsigned 32-bit integer) fixes the seed of every run in the page load; without it each run gets a new random seed. An invalid seed is ignored, so compare `snapshot().seed` with the requested one.
- In a room (spec 021): `snapshot()` gains `room` (null outside a room; code, link, role, `localPlayer`, connection, players with hero and presence, `inputDelay`, `waiting`, `pausedBy`, `friendGone`, `hashCheck`, `desync`) and `roomScreen` (the friend menu or room screen as drawn, only while scene `room` is on top), and `pause` gains the screen `friendPaused` (button `leave`), with Give up named `leave` in a room; runs in a room do not start paused, and `pause()`, `resume()` and `step(ticks)` change nothing there and return the snapshot. The host's `?seed`, `?build`, `?boss` and `?invulnerable` decide a room's runs. `?room=<code>` (with or without `?debug=1`, when a relay address is known) opens the friend menu joining that room ([contract](specs/021-online-coop/contracts/debug-api.md)). Web QA runs `pnpm relay` next to `pnpm preview` and plays two browser contexts.
- `?boss=anvil`, honoured only with `?debug=1`: the first boss of every run in the page load is due at 0:10 (tick 600, alarm from tick 300) instead of 3:00; later bosses keep the schedule (the second at 6:00); any other value is ignored.
- `?invulnerable=1`, honoured only with `?debug=1`: heroes take no contact damage and collect no gems, but gems still wait, ripen and merge (for frame-rate checks with the maximum number of enemies of every kind and gems).
- `?build=<item:level,...>`, honoured only with `?debug=1`: every run of the page load starts with these items given to every player after the hero's own weapon (for example `?debug=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,swath:8,emberstep:8,tagalong:8,spareParts:2`; a build holds at most six weapons, so the last three are ignored there); fused forms are given at level 1 (for example `?debug=1&build=rivetstorm:1,tightSpring:5`; a fused form takes its base weapon's place); invalid entries are ignored, so compare `snapshot().run.players[0].build` with the request.
- Web QA builds with `pnpm build`, serves with `pnpm preview` and drives the game with Playwright (Chromium; WebKit for Safari checks), at 1280×720 with keyboard and 390×844 with touch. On a new machine, install the browsers once with `pnpm exec playwright install chromium webkit`.

## Deploy

The game is served by Cloudflare Workers as static assets (`wrangler.jsonc`), deployed only from GitHub Actions:

- Preview: CI uploads every pull request from a branch of this repo as a preview version at `https://pr-<number>-blocky-survivors.<account subdomain>.workers.dev` and links it once in a PR comment, so the owner can play the PR on a phone. The preview never fails CI and is not a gate; Web QA still plays the local production build.
- Production: `.github/workflows/deploy.yml` deploys when a GitHub release is published, and releases are published only after the owner approves the version (constitution IV).
- The secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` belong to the owner. Agents never read, set or print them, never run `wrangler deploy`, `wrangler versions upload` or `wrangler login` locally, and never add other deploy triggers.

## Writing style

- Never hard-wrap prose. Commit messages, PR/issue/review text and Markdown files use one line per paragraph; keep line breaks only for real structure (lists, headings, tables, code). Code follows its formatter (Prettier).
- Squash merges use the PR title and description as the commit message, so write the PR description as the final commit body.

## Tooling

- Windows; Spec Kit scripts are PowerShell (`.specify/scripts/powershell/`).
- Package manager: pnpm 12 (`packageManager` in `package.json`, committed `pnpm-lock.yaml`). pnpm holds back versions published very recently (minimum release age); pick a slightly older version rather than adding `minimumReleaseAgeExclude` entries.
- Node.js 22.12 or newer (CI uses Node 26).
- Line endings are LF everywhere (`.gitattributes`).
