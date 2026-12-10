# Blocky Survivors

[![CI](https://github.com/dudusotero/blocky-survivors/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dudusotero/blocky-survivors/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[▶ Play in your browser](https://blocky-survivors.dudusotero.workers.dev)** on a desktop or a phone, nothing to install.

![Blocky Survivors: the pixel-art heroes Dash, Brick and Orbit in front of a crowd of purple Cubes, orange Chips and stone Slabs](docs/images/title-card.png)

An original browser game in the survivor genre, with pixel-art robots and blocks. Your hero attacks on its own; you only move. Waves of enemies grow over time, defeated enemies drop experience, and every level-up offers a choice of three cards that grow your build of weapons and passive items. Survive as long as you can and beat your best time with each hero; best times are kept only in your browser.

> Work in progress: the core loop is playable with three heroes, and an autonomous team of AI agents builds the rest from the issues of this repository; the roadmap below shows what comes next.

## How to play

Choose a hero on the character select: move the highlight with the arrows or A/D and press Enter or Space, or tap or click a hero's card. Your hero's weapon attacks on its own; you only move. Touching enemies costs health; the timer at the top right shows how long the run has lasted. When the health bar runs out, the results screen shows your hero, the time you survived, the level you reached, the enemies you defeated and your best time with that hero (with "New best" when you just beat it), and offers Restart, which starts a new run with the same hero, and Change hero, which returns to the character select (arrows or A/D and Enter or Space, or a tap).

Three kinds of enemies come at you: purple Cubes, small orange Chips that are fast but fall to one hit, and Slabs, big stone monoliths with a magenta glare that are slow, hit hard and take several hits. Every character walks and idles, faces the way it goes and stands on its own shadow. The first minute brings only Cubes, Chips join after one minute and Slabs after two, and every minute more enemies arrive, up to 100 at once.

Defeated enemies drop green gems; walk near them and they fly to your hero. Gems left on the ground for about five seconds join nearby gems into bigger, lighter ones: a medium gem holds 2 to 9 gems and a large one 10 or more, worth all the experience of the gems they joined, so nothing is lost even when the field is crowded. Gems fill the experience bar under the health bar, and each full bar raises your hero's level. At each level-up the run stops and three cards are offered: a new weapon or passive item for your build (up to six of each), or the next level of one you already hold; when nothing is left to offer, a Breather card heals you a little. Choose one with 1, 2 or 3, with the arrows and Enter, or by tapping or clicking its card. The run goes on once you choose. When Breather is the only card, a checkbox under it, "Auto-pick Breather from now on" (B, a click or a tap), lets you take Breather with the box ticked so that every later Breather-only level-up of the run heals you at once without stopping; the level still goes up and the level-up sound still plays.

- Desktop: move with WASD or the arrow keys.
- Phone or tablet: touch the left half of the screen and drag; a virtual joystick appears under your thumb and hides when you let go.
- Pause: P or Escape, or the pause button at the top right on touch screens. Switching to another tab or app pauses too; while cards are offered the offer screen stays instead and accepts a choice again shortly after you return. Resume with P, Escape, Enter, Space or a tap. To end a run early, press Q or Give up on the pause screen and confirm with Y or the Give up button (N or Escape goes back); the results screen then reads "You gave up", and the time still counts for your best time.
- Sound: short synthesized sound effects play during a run. M mutes and unmutes at any time on desktop, and the pause screen has a quick Sound button. Options, opened with O or its button on the character select and on the pause screen, sets the effects volume (Left/Right or A/D, or the − and + buttons) and mute; Escape or Back returns. The volume and mute are kept for your next visit.
- Portrait and landscape both work, and rotating the phone does not interrupt the run.

## Heroes

| Hero | Look | Starting weapon | Passive |
|---|---|---|---|
| Dash | small cyan robot, fast | Bolt: small squares fired at the nearest enemy | faster movement and a larger pickup radius |
| Brick | big red armored robot, slow and sturdy | Pulse: a square area around the hero that hurts the enemies inside four times a second and nudges them back | armor and slow health regeneration |
| Orbit | yellow robot with a satellite dish | Satellites: two small squares circling the hero at a distance, joined to it by tethers that hit too | shorter weapon cooldowns and more experience per gem |

Every hero can add the other starting weapons and six more from level-up cards:

- Hopwire: a spark that leaps from enemy to enemy.
- Stamper: blocks that drop on enemies around you; a shadow marks where each one lands.
- Skimmer: a tile thrown the way you move that flies back to you, hitting enemies both ways.
- Swath: a wide bar swiped in front of you, the way you last moved, hitting every enemy it touches.
- Emberstep: your steps leave glowing floor tiles that burn the enemies standing on them; standing still keeps one tile under you.
- Tagalong: drones that float beside you and zap the toughest enemy in their range.

Passive items fill the other six slots: Hard Edge (more damage), Tight Spring (shorter cooldowns), Wide Grid (larger areas and reach), Spare Parts (more of every weapon, a stronger Pulse and longer-lasting embers), Quick Step (speed), Sturdy Frame (maximum health), Gem Pull (pickup radius), Thick Plating (armor), Self Repair (health regeneration) and Fast Learner (more experience).

The heroes, the enemies and the item icons on the level-up cards and the build slots are original pixel art; weapons, bolts, gems and effects are still drawn with flat shapes. Each entity refers to a key in the asset manifest (`src/assets/manifest.ts`), so art can replace the remaining shapes without changing game code.

## Roadmap

Done:

- The core loop: a hero, movement with keyboard and touch, an automatic weapon, game over and restart.
- Experience, levels and the level-up choice of three cards.
- Three heroes with their own weapons and passives, and a character select.
- Three kinds of enemies, growing waves, a run timer, a results screen and a best time per hero.
- Synthesized sound effects and an options screen.
- Crowds: enemies push each other apart and slow the hero down without trapping it.
- A build of up to six weapons and six passive items, balanced with a lab where a bot plays every hero.
- Giving up a run from the pause screen.
- Three new weapons: Hopwire, Stamper and Skimmer.
- Three more weapons: Swath, Emberstep and Tagalong.
- Pixel art for the heroes, the enemies and the item icons.
- An option to take Breather automatically when it is the only card.
- Gems that merge into bigger ones when left on the ground, so no experience is lost.

Next, in the order the team builds them:

1. Steering with a touch on either side of the screen, so right-handed players can use their right thumb ([#102](https://github.com/dudusotero/blocky-survivors/issues/102)).
2. Light and glow for the powers: the build lights up the arena ([#77](https://github.com/dudusotero/blocky-survivors/issues/77)).
3. Bosses whose attacks are marked on the ground before they land, so you can dodge them, starting with Anvil ([#82](https://github.com/dudusotero/blocky-survivors/issues/82)).
4. Two more bosses, Streak and Glyph, and stronger returns of all three ([#83](https://github.com/dudusotero/blocky-survivors/issues/83)).
5. Fusions: each weapon evolves with its partner passive ([#46](https://github.com/dudusotero/blocky-survivors/issues/46)).
6. Online co-op with a friend ([#5](https://github.com/dudusotero/blocky-survivors/issues/5)), then reviving a downed friend and up to four players ([#6](https://github.com/dudusotero/blocky-survivors/issues/6)).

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
pnpm balance      # balance lab: a bot plays every hero on seeds 1-20 and prints a report
```

### Debug and test mode

Open the game with `?debug=1` to get a debug API as `window.__blocky`, used by automated browser tests: `snapshot()` returns the scene, the seed and the run state (tick, phase, players with their hero, level, experience, build of weapons and passive items and pending offer cards and the auto-pick Breather setting, enemies in total and per kind, gems with each one's value and the last step's gem merges, kills and a state hash), `drawn()` describes what the screen draws (each character's frame, facing and animation, and the item icons shown), and `pause()`, `resume()` and `step(ticks)` control the run; `step` stops at a level-up whose offer holds the run until a choice (an auto-picked Breather level-up does not). In this mode every run starts paused at tick 0. Add `&seed=<number>` to give every run in the page the same seed, `&invulnerable=1` (only with `debug=1`) so the hero takes no damage and collects no gems (gems still merge), and `&build=<item:level,...>` (only with `debug=1`) to start every run with those items, for example `&build=swath:8,emberstep:8,tagalong:8`. The only data the game saves is one best time per hero and the sound settings (volume and mute), in the browser's local storage under `blocky-survivors.best` and `blocky-survivors.sound`.

## Architecture

- `src/core/`: the game rules, deterministic and engine-free (fixed ticks, a seeded random number generator, input commands per player), unit-tested with Vitest. The core supports several players, so online co-op can run the same simulation on every player's device.
- `src/scenes/`: Phaser 4 scenes that draw the state and collect input.
- `src/assets/manifest.ts`: visual keys, each mapped to a flat shape or to a sprite of the pixel-art atlases in `src/assets/sprites/`.
- `lab/`: the balance lab behind `pnpm balance`, for development only: a standard bot plays the core in Node and reports survival times and damage per weapon.
- `specs/`: feature specifications (GitHub Spec Kit); `.specify/memory/constitution.md` holds the project rules.

## Feedback and contributions

Bug reports and ideas are welcome: open an issue with one of the templates. The code is written by the project's agent team from issues the maintainer approves, so pull requests from outside the team are not merged; [CONTRIBUTING.md](CONTRIBUTING.md) explains how the game is made and how to help. Report security problems privately as described in [SECURITY.md](SECURITY.md), never in a public issue.

## License

[MIT](LICENSE). [CREDITS.md](CREDITS.md) records where the game's art and sounds come from.
