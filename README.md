# Blocky Survivors

An original browser game in the survivor genre, drawn with simple blocks. Your hero attacks on its own; you only move. Waves of enemies grow over time, defeated enemies drop experience, and every level-up offers a choice of three upgrades. Survive as long as you can.

> Work in progress: today the game shows a placeholder title screen. It is built by an autonomous team of AI agents that turn the issues of this repository into specs, code, reviews and browser tests.

## How to play

- Desktop: move with WASD or the arrow keys.
- Phone or tablet: touch the left half of the screen and drag; a virtual joystick appears under your thumb.
- Portrait and landscape both work.

## Heroes (planned)

| Hero | Look | Starting weapon | Passive |
|---|---|---|---|
| Brick | big red square, slow and sturdy | Pulse: a square shockwave around the hero every few seconds | extra armor and slow health regeneration |
| Dash | small cyan square, fast | Bolt: small squares fired at the nearest enemy | faster movement and a larger pickup radius |
| Orbit | yellow square | Satellites: two small squares circling the hero | shorter weapon cooldowns and more experience per gem |

Everything is drawn with geometric shapes for now. Each entity refers to a key in the asset manifest (`src/assets/manifest.ts`), so original pixel art can replace the shapes later without changing game code.

## Roadmap

1. Core loop: one hero, movement with keyboard and touch, one enemy type, an automatic weapon, game over and restart.
2. Experience, levels and the level-up choice of three upgrades.
3. All three heroes with their weapons and passives, and character select.
4. Enemy variety, growing waves, a run timer and a results screen.
5. Online co-op with friends.

## Development

Requirements: Node.js 22.12 or newer and pnpm 12.

```sh
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # unit tests (Vitest)
pnpm lint         # ESLint and Prettier check
pnpm typecheck    # TypeScript, strict
pnpm build        # production bundle in dist/
pnpm preview      # serve dist/ at http://localhost:4173
```

### Debug and test mode

Open the game with `?debug=1` to get a read-only debug API as `window.__blocky` (for example `__blocky.snapshot()`), used by automated browser tests. Add `&seed=<number>` to make the game's randomness reproducible.

## Architecture

- `src/core/`: the game rules, deterministic and engine-free (fixed ticks, a seeded random number generator, input commands per player), unit-tested with Vitest. The core supports several players, so online co-op can run the same simulation on every player's device.
- `src/scenes/`: Phaser 4 scenes that draw the state and collect input.
- `src/assets/manifest.ts`: visual keys, mapped to shapes today and sprites later.
- `specs/`: feature specifications (GitHub Spec Kit); `.specify/memory/constitution.md` holds the project rules.

## License

[MIT](LICENSE)
