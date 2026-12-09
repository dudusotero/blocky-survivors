# Blocky Survivors

[![CI](https://github.com/dudusotero/blocky-survivors/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dudusotero/blocky-survivors/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[▶ Play in your browser](https://blocky-survivors.dudusotero.workers.dev)** on a desktop or a phone, nothing to install.

![Blocky Survivors: a red, a cyan and a yellow hero block surrounded by purple enemy blocks](docs/images/title-card.png)

An original browser game in the survivor genre, drawn with simple blocks. Your hero attacks on its own; you only move. Waves of enemies grow over time, defeated enemies drop experience, and every level-up offers a choice of three cards that grow your build of weapons and passive items. Survive as long as you can and beat your best time with each hero; best times are kept only in your browser.

> Work in progress: the core loop is playable with three heroes, and an autonomous team of AI agents builds the rest from the issues of this repository; the roadmap below shows what comes next.

## How to play

Choose a hero on the character select: move the highlight with the arrows or A/D and press Enter or Space, or tap or click a hero's card. Your hero's weapon attacks on its own; you only move. Touching enemies costs health; the timer at the top right shows how long the run has lasted. When the health bar runs out, the results screen shows your hero, the time you survived, the level you reached, the enemies you defeated and your best time with that hero (with "New best" when you just beat it), and offers Restart, which starts a new run with the same hero, and Change hero, which returns to the character select (arrows or A/D and Enter or Space, or a tap).

Three kinds of enemies come at you: purple Cubes, small orange Chips that are fast but fall to one hit, and big blue Slabs that are slow, hit hard and take several hits. The first minute brings only Cubes, Chips join after one minute and Slabs after two, and every minute more enemies arrive, up to 100 at once.

Defeated enemies drop green gems; walk near them and they fly to your hero. Gems fill the experience bar under the health bar, and each full bar raises your hero's level. At each level-up the run stops and three cards are offered: a new weapon or passive item for your build (up to six of each), or the next level of one you already hold; when nothing is left to offer, a Breather card heals you a little. Choose one with 1, 2 or 3, with the arrows and Enter, or by tapping or clicking its card. The run goes on once you choose.

- Desktop: move with WASD or the arrow keys.
- Phone or tablet: touch the left half of the screen and drag; a virtual joystick appears under your thumb and hides when you let go.
- Pause: P or Escape, or the pause button at the top right on touch screens. Switching to another tab or app pauses too; while cards are offered the offer screen stays instead and accepts a choice again shortly after you return. Resume with P, Escape, Enter, Space or a tap.
- Sound: short synthesized sound effects play during a run. M mutes and unmutes at any time on desktop, and the pause screen has a quick Sound button. Options, opened with O or its button on the character select and on the pause screen, sets the effects volume (Left/Right or A/D, or the − and + buttons) and mute; Escape or Back returns. The volume and mute are kept for your next visit.
- Portrait and landscape both work, and rotating the phone does not interrupt the run.

## Heroes

| Hero | Look | Starting weapon | Passive |
|---|---|---|---|
| Dash | small cyan square, fast | Bolt: small squares fired at the nearest enemy | faster movement and a larger pickup radius |
| Brick | big red square, slow and sturdy | Pulse: a square area around the hero that hurts the enemies inside four times a second and nudges them back | armor and slow health regeneration |
| Orbit | yellow square | Satellites: two small squares circling the hero at a distance, joined to it by tethers that hit too | shorter weapon cooldowns and more experience per gem |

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

Open the game with `?debug=1` to get a debug API as `window.__blocky`, used by automated browser tests: `snapshot()` returns the scene, the seed and the run state (tick, phase, players with their hero, level, experience, build of weapons and passive items and pending offer cards, enemies in total and per kind, gems, kills and a state hash), and `pause()`, `resume()` and `step(ticks)` control the run; `step` stops at a level-up, since a pending offer holds the run until a choice. In this mode every run starts paused at tick 0. Add `&seed=<number>` to give every run in the page the same seed, `&invulnerable=1` (only with `debug=1`) so the hero takes no damage and collects no gems, and `&build=<item:level,...>` (only with `debug=1`) to start every run with those items, for example `&build=bolt:8,pulse:8`. The only data the game saves is one best time per hero and the sound settings (volume and mute), in the browser's local storage under `blocky-survivors.best` and `blocky-survivors.sound`.

## Architecture

- `src/core/`: the game rules, deterministic and engine-free (fixed ticks, a seeded random number generator, input commands per player), unit-tested with Vitest. The core supports several players, so online co-op can run the same simulation on every player's device.
- `src/scenes/`: Phaser 4 scenes that draw the state and collect input.
- `src/assets/manifest.ts`: visual keys, mapped to shapes today and sprites later.
- `specs/`: feature specifications (GitHub Spec Kit); `.specify/memory/constitution.md` holds the project rules.

## Feedback and contributions

Bug reports and ideas are welcome: open an issue with one of the templates. The code is written by the project's agent team from issues the maintainer approves, so pull requests from outside the team are not merged; [CONTRIBUTING.md](CONTRIBUTING.md) explains how the game is made and how to help. Report security problems privately as described in [SECURITY.md](SECURITY.md), never in a public issue.

## License

[MIT](LICENSE)
