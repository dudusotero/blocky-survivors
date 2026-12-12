# Quickstart: checking hero skills

**Plan**: [plan.md](./plan.md) | Fields: [contracts/debug-api.md](./contracts/debug-api.md), [contracts/command.md](./contracts/command.md), [contracts/lab-cli.md](./contracts/lab-cli.md)

Each check runs once. `pnpm install`, then `pnpm build` and `pnpm preview` (http://localhost:4173) for the browser parts; `pnpm relay` beside it for part D, with the game built with a relay address or served from `localhost`. A run in test mode starts paused: press Escape or P to resume, so that no Space is spent on it. Jump distance and recharges below are FR-001's starting numbers; use the ones in `src/core/balance.ts` if they were tuned.

## A. Rules (slice 1)

`pnpm test`: `tests/core/skills.test.ts` (recorded hashes without presses, Zip, Bulwark, Overclock, presses without effect), `tests/net/protocol.test.ts`, `tests/net/session.test.ts` and `tests/net/scenarios029.test.ts`. Then `pnpm balance`: until the bot's rules are in, the report is the same as on main, byte for byte.

## B. Lab (slice 2)

`pnpm balance` twice: both print the same report, and `Band` (Brick and Orbit), `Spread` and `Boss targets` pass. With FR-001's starting numbers expect the first row of the levers in research.md R12.

## C. One player in a browser (slice 4)

1. **Zip** (US1 AS1), 1280×720, `?debug=1&seed=7&invulnerable=1`, Dash: hold D before any enemy is near, take a snapshot, press Space, take another: `x` grew by 3 per tick + 117 (within 1), `skill.ready` is false, `rechargeLeft` is at most 479 and falls, `skillHud.fill` rises, `events` or `sound.started` and `effects.started` show `zip`. Space again: no jump. After `ready` is true again, Space jumps.
2. **Zip out of a Slam** (US1 AS2) is proven by the unit test in 8 directions.
3. **Bulwark** (US2 AS1), `?debug=1&seed=1&boss=anvil`, Brick: walk up against Anvil (it arrives at 0:10), press Space during a `slam` warning: until `effectLeft` is 0 no snapshot has a lower `health` than the one before, through the warning's `land` tick, and no `hurt` event names player 0. With one snapshot per step, an enemy that comes within 4 units of Brick's body is at least 12 units further away in a later step.
4. **Overclock** (US3 AS1), `?debug=1&seed=7&invulnerable=1&build=pulse:1,skimmer:1`, Orbit: Pulse's `interval` reads 11, then 7 during, then 11; Skimmer's highest `cooldown` is 67, then 33, then 67. Once more with `&build=bolt:8,stamper:8,skimmer:8,hopwire:8,tagalong:8` at 390×844 in a crowd: the frame rate during Overclock stays as steady as before it.
5. **Touch** (US4 AS1, AS2), 390×844 and 844×390, Brick: tap the centre of `skillHud.rect`: `effectLeft` is above 0, `x` and `y` are unchanged, `joystick` is null. Touch elsewhere and drag, then tap the button with a second finger when it is ready: the skill is used and the steering goes on.
6. **Closing a screen** (US4 AS3): pause with the skill ready, resume with a tap where the button sits (touch) and with Space (1280×720): `ready` stays true. Start a run from the select with Space, without `?debug=1`: the indicator stays full.
7. **Screens**: screenshots of play at 1280×720, 390×844 and 844×390, and at 640×280 with `&boss=anvil` while the boss bar shows: no HUD part under another. On an offer, the pause screen and the results neither button nor indicator shows.
8. **Reduce effects** on: Bulwark's shell and Overclock's glow do not pulse; `effects.started.flash` and `shake` do not rise from a skill.

## D. Two players (slice 4)

`pnpm relay`, two contexts, host Dash with `?debug=1&seed=7&invulnerable=1`, guest Brick (US5).

1. Each uses its skill once: within 1 s both snapshots show that player's `skill` recharging, its effect and sound counted, and the other player's `skill` unchanged. The next `room.hashCheck` has equal hashes and `room.desync` is null.
2. A new room with `&down=1` on the host: the host walks away first. The guest presses Space while its `health` is 0: neither snapshot's `skill` changes.

## E. Select and docs (slice 5)

1. The select at 1280×720, 390×844, 844×390 and 568×320: each card shows its skill line under the name, nothing overlaps, and the card rectangles at 1280×720 and 390×844 are those of spec 007.
2. README and CLAUDE.md name the skills, the keys and the debug fields; the Roadmap lists the feature under Done.
3. No console error in any part.
