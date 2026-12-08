# Changelog

All notable changes to Blocky Survivors, newest first.

## v0.3.0

Dash has company: choose between three heroes, each with its own weapon and passive.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- **Choose your hero** on the new character select, which replaces the Play button: move the highlight with the arrows or A/D and press Enter or Space, or tap or click a card to start at once.
- Play as **Brick**, a big, slow, sturdy red square with 900 health. Its **Pulse** is a square shockwave every 2.5 seconds that damages the Cubes it reaches and pushes the survivors back. Its passive is armor (Cube contact hurts 37.5% less) and slow healing.
- Play as **Orbit**, a yellow square with 700 health. Its **Satellites** are two small squares that circle it and damage the Cubes they touch. Its passive makes them able to hit the same Cube again sooner and gives 50% more experience per gem.
- Grow the new weapons with four upgrades, each up to level 5: **Wide Pulse** (Pulse reaches farther), **Heavy Pulse** (more damage), **Extra Satellite** (one more satellite) and **Swift Orbit** (satellites circle faster).
- At game over, **Restart** with the same hero or **Change hero**, with the arrows or A/D and Enter or Space, or by tapping or clicking the button.

### What changed for Dash and the controls

- **Dash** now has a passive: it moves 20% faster than before and pulls gems from 50% farther away. Its health and Bolt are unchanged.
- **Upgrades** now depend on the hero: **Quick Step**, **Sturdy Frame** and **Gem Pull** are offered to everyone, while **Heavy Bolt**, **Rapid Charge** and **Split Bolt** are offered only to Dash.
- The game-over buttons now act when you release a tap or click on them, not when you press.

### Under the hood

- Heroes Brick and Orbit and the character select (#3): spec #23, hero kinds, Dash passive and per-weapon upgrades #24, Brick and Orbit weapons and passives #25, character select, hero visuals, Restart and Change hero #26.
- Each player's hero is part of the run setup and the state hash, and the satellites circle using deterministic math, ready for online co-op later.
- The test mode's `snapshot()` now includes each player's hero.

## v0.2.0

Defeating Cubes now makes Dash stronger: collect experience gems, level up and pick one of three upgrades.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Collect **experience gems**: every defeated Cube leaves a small green square, and it flies to Dash when you come close. The field holds up to 200 gems; beyond that the oldest one disappears.
- **Level up**: a new experience bar and level number sit under the health bar, and each level needs more experience than the one before.
- **Pick an upgrade** at every level-up: the run holds still while you choose from three cards. Press 1, 2 or 3, use the arrows and Enter, or tap or click a card.
- Build Dash from six upgrades, each up to level 5: **Heavy Bolt** (more damage), **Rapid Charge** (fires more often), **Split Bolt** (one more Bolt per shot), **Quick Step** (move faster), **Sturdy Frame** (more max health and a heal) and **Gem Pull** (gems come from farther away).
- Choose without hurry or accidents: the cards accept input after half a second, a thumb already on the joystick does not pick one, and rotating the phone or switching tabs or apps keeps the offer waiting.
- See the **level you reached** next to your time on the game-over screen.

### Under the hood

- Experience gems, levels and upgrades (#2): spec #16, deterministic core #17, gems, XP bar and keyboard offer #20, tap and click choice, rotation, hidden page and level on game over #21.
- Offers are drawn from the run's seed and each choice is a player input command, so the same seed and inputs give the same run.
- The test mode's `snapshot()` now includes gems and each player's level, experience, upgrades and pending offer.
- Project upkeep: the README links the live game (#13), the review and QA gates count only the owner's verdicts (#18), and new community issues are marked for triage (#19).

## v0.1.0

The first playable version of Blocky Survivors: survive as Dash against a growing horde of Cubes.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Play as **Dash**, a small, fast cyan block: on desktop with WASD or the arrow keys, on a phone with a virtual joystick that appears under your thumb on the left half of the screen.
- **Cubes** close in from every side, and Dash's **Bolt** fires at the nearest one on its own.
- Watch your health bar, survive as long as you can, then see your time on the game-over screen and **Restart**.
- Pause with P or Esc, with the pause button on phones, or just by switching tabs or apps.
- Portrait and landscape both work on phones.

### Under the hood

- Deterministic, engine-free game rules (a seeded random generator, fixed ticks and input commands per player), unit-tested and ready for online co-op later.
- A test mode (`?debug=1&seed=<n>`) for automated browser tests on desktop and phone sizes.
- Hosted on Cloudflare Workers; every pull request now gets its own preview.

### Changes

- Core loop as Dash (#1): spec #7, deterministic core #8, desktop run with test mode #9, game over, pause and touch #12.
- Deploy to Cloudflare with previews per pull request #10.
- Community files, issue forms and a README title card #11.
