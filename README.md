# Blocky Survivors

[![CI](https://github.com/dudusotero/blocky-survivors/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/dudusotero/blocky-survivors/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[▶ Play in your browser](https://blocky-survivors.dudusotero.workers.dev)** on a desktop or a phone, nothing to install.

![Blocky Survivors: the pixel-art heroes Dash, Brick and Orbit in front of a crowd of purple Cubes, orange Chips and stone Slabs](docs/images/title-card.png)

An original browser game in the survivor genre, with pixel-art robots and blocks. Your hero attacks on its own; you move and use one skill at the right moment. Waves of enemies grow over time, defeated enemies drop experience, and every level-up offers a choice of three cards that grow your build of weapons and passive items. Survive as long as you can and beat your best time with each hero; best times are kept only in your browser.

| A run under way | A fused weapon |
|---|---|
| ![Orbit amid purple Cubes and stone Slabs, its Satellites and Pulse glowing around it, while the boss Anvil's health bar shows at the top](docs/images/run.png) | ![Brick inside a ring of green gems while Rivetstorm, the fused form of Bolt, fires a fan of rivets](docs/images/fusion.png) |
| **A boss** | **Level up** |
| ![Glyph, the crystal boss, sweeping a beam across the arena while rune tiles mark where its next attack lands](docs/images/boss.png) | ![The level-up offer: three cards, Satellites level 2, Fast Learner and Gem Pull](docs/images/level-up.png) |

An autonomous team of AI agents builds the game from the issues of this repository; the roadmap below lists what is done.

## How to play

The game opens on the title screen, which waits for you: "Tap or press a key to start". The first key, tap or click starts the animated opening with its music: the horde rushes in, Dash, Brick and Orbit slide in on their panels, fight the horde, the three bosses loom from below and the game's name slams in, cut to the game's own theme at your Options volume (silent when muted). Esc or Shift alone does not start it, because browsers do not let a page play sound after those keys. On a slow connection the title screen says "Loading the music…" for a moment, and after 5 seconds at most the opening starts without it. The next key, tap or click shows the character select, at once, whether the opening is playing or still waiting for its music. An opening you watch to the end returns to the title screen, now with "Tap or press a key to play": any key, tap or click there shows the character select, and leaving it alone for 15 seconds plays the opening again. If the browser has stopped the page's sound meanwhile, as phones may do after you switch apps, the title screen stays instead. Along the bottom edge the title screen shows the version you are playing and two links, "Source on GitHub" and "by Eduardo Sotero", which open in a new tab on a click or tap. A friend's room link skips the opening and the title screen and joins the room at once.

Choose a hero on the character select: move the highlight with the arrows or A/D and press Enter or Space, or tap or click a hero's card. Your hero's weapon attacks on its own; you move, and use your hero's skill with Space or the round button. Touching enemies costs health, and the health bar at the top left shows the health left out of the maximum, such as 450 / 600; the timer at the top right shows how long the run has lasted. When the health bar runs out, the results screen shows your hero, the time you survived, the level you reached, the enemies you defeated and your best time with that hero (with "New best" when you just beat it), and offers Restart, which starts a new run with the same hero, and Change hero, which returns to the character select (arrows or A/D and Enter or Space, or a tap).

Each hero has one skill of its own, ready from the start of a run: Dash's Zip jumps ahead over the enemies, Brick's Bulwark stops all damage for 3 seconds, and Orbit's Overclock makes its weapons work twice as fast for 5 seconds. After a use it recharges, 8 seconds for Zip and 20 for the other two, and its icon fills up until it is ready again, with a bright ring around it while the effect runs. The character select names each hero's skill on its card, and the [Heroes](#heroes) section has the details.

Three kinds of enemies come at you: purple Cubes, small orange Chips that are fast but weak, and Slabs, big stone monoliths with a magenta glare that are slow, hit hard and take several hits. Every character walks and idles, faces the way it goes and stands on its own shadow. The first minute brings only Cubes, Chips join after one minute and Slabs after two, and every minute more enemies arrive, up to 100 at once. From ten minutes on the enemies also grow tougher: each minute the new ones take more hits than those before, and all of them hurt more when they touch you. In co-op this starts at five minutes.

Defeated enemies drop green gems; walk near them and they fly to your hero. Gems left on the ground for about five seconds join nearby gems into bigger, lighter ones: a medium gem holds 2 to 9 gems and a large one 10 or more, worth all the experience of the gems they joined, so nothing is lost even when the field is crowded. Gems fill the experience bar under the health bar, which shows the experience gathered out of what the next level needs, such as 3 / 9, and each full bar raises your hero's level. At each level-up the run stops and three cards are offered: a new weapon or passive item for your build (up to six of each), or the next level of one you already hold; when nothing is left to offer, a Breather card heals you a little. Choose one with 1, 2 or 3, with the arrows and Enter, or by tapping or clicking its card. The run goes on once you choose. When Breather is the only card, a checkbox under it, "Auto-pick Breather from now on" (B, a click or a tap), lets you take Breather with the box ticked so that every later Breather-only level-up of the run heals you at once without stopping; the level still goes up and the level-up sound still plays.

Every three minutes a boss comes for you. Five seconds ahead an alarm sounds, a banner such as "BOSS · ANVIL" shows and the edge of the screen it comes from pulses; while it is out of view an arrow at the screen edge points to it, and while it lives its health bar shows at the top of the screen and fewer regular enemies arrive. Anvil, the first boss, is a huge iron block that walks after the nearest hero and hits hard on contact. Between walks it attacks, alternating Charge, where it rushes along a lane, and Slam, a shockwave around itself. Streak, at 6:00, is a sharp shard that circles you at a distance; it marks a zigzag path of three lines through where you stand, streaks along it in half a second and leaves it burning for a moment, hurting heroes and the enemies that wander in. Glyph, at 9:00, is a floating prism that keeps its distance and never touches you, so you must close in for your weapons to reach it; it alternates Runes, four circles around you with gaps between them, and Beam, a lane fired from its eye through you. Every attack is marked first: its exact area appears on the ground as a pulsing red outline that fills up, with a rising warning sound, and lands when the fill reaches the edge, so step out of the red in time. Red is kept for these warnings only. A defeated boss drops a gold chest; walk over it for an extra offer of three cards with the heading "Boss chest!", where a ready fusion comes first. The three then come back in turn (Anvil at 12:00, Streak at 15:00, Glyph at 18:00 and so on), each round tougher and quicker to attack, and from the second round Anvil shows its Charge and Slam together and Glyph its Runes and Beam together, always with a place you can reach in time. The results screen counts the bosses you defeated.

Every weapon has a partner passive item. Once a weapon reaches level 8 (its top level) while you hold its partner at any level, level-ups can offer a gold FUSION card naming the pair, such as "Bolt + Tight Spring"; taking it turns the weapon into its fused form in the same slot, shown as MAX, with a new look and a new behaviour, and you keep the partner. The pause screen lists each weapon with its partner, highlighted once you hold it, so you can plan a fusion.

- Desktop: move with WASD or the arrow keys.
- Phone or tablet: touch anywhere on the screen and drag; a virtual joystick appears under your thumb and hides when you let go.
- Skill: Space on a keyboard, shown beside the health and experience bars, or the round button at the bottom right on touch screens, also with a second finger while the first one steers.
- Pause: P or Escape, or the pause button at the top right on touch screens. Switching to another tab or app pauses too; while cards are offered the offer screen stays instead and accepts a choice again shortly after you return. Resume with P, Escape, Enter, Space or a tap. To end a run early, press Q or Give up on the pause screen and confirm with Y or the Give up button (N or Escape goes back); the results screen then reads "You gave up", and the time still counts for your best time.
- Sound: short synthesized sound effects play during a run. M mutes and unmutes on desktop (during the opening and on the title screen it only does what any other key does there), and the pause screen has a quick Sound button. Options, opened with O or its button on the character select and on the pause screen, sets the effects volume (Left/Right or A/D, or the − and + buttons) and mute, and has a Reduce effects switch (Up/Down to reach it and Enter or Space, or a tap) that turns off camera shake and light flashes and shows far fewer particles, for a calmer screen or a slower phone; Escape or Back returns. The volume, mute and Reduce effects are kept for your next visit.
- Quick chat, in a co-op room only: T or the speech-bubble button opens the messages; 1 to 8, the arrows and Enter, or a tap sends one.
- Portrait and landscape both work, and rotating the phone does not interrupt the run.

### Play together

Two to four players on their own devices can play the same run together. On the character select, press F or Play together, then Create room: the room screen shows a four-letter code and a Copy link button. Your friends press Play together, type the code and join, or simply open the copied link; a room holds up to four players, tagged P1 to P4 (the host is P1). Each of you picks a hero (several may pick the same one), marked with its tag and You on your own screen, and the host presses Start (Enter) once everyone has picked.

No friend online? Play together also lists the open rooms, the ones waiting for players right now, each with its code and how many are in it, such as "2 of 4 players". Click or tap one to join it, or highlight it with Up and Down and press Enter. A new room is private, reached only with its code or link; to let anyone join, the host turns on the switch "Open to everyone" (O) on the room screen, and can turn it off again at any time before the run. The list shows a room only while it has a free seat and no run is on.

The host of an open room does not have to wait for everybody: Start works once the host and one more player have picked a hero. Whoever has not picked by then, or is still looking at the last run's results, goes back to the list with "The run has already started." and can join again after the run. Nobody can hold up an open room's run for long either: a pause ends by itself after 30 seconds, and a level-up or boss chest left alone for 30 seconds takes the highlighted card, with the last 10 seconds counted down on every screen ("Player 2 paused… 10"). The 30 seconds start anew once the run has moved on. If yours are used up while another player is still choosing, the waiting screen has a Leave button (or press Q), so you do not have to stay for it. A player whose page stays hidden for 30 seconds, for example in another app, loses the connection and the others play on; going back to that same tab within a minute brings that player back. In private rooms a pause or a choice lasts as long as you like. In an open room the messages also name the player, "Player 2", where those of a private room for two say "your friend".

You all play in the same world: each screen follows its own hero and its HUD shows its own health, experience and build, everyone sees the same enemies, gems and bosses, and a tag above each other hero tells who is who. A gem anyone collects gives experience to all. The more heroes are standing, the faster the enemies come: with four living heroes about two and a half times as often as alone. Enemies also start to grow tougher at five minutes instead of ten, and gain health faster the more heroes are standing; when a hero falls, this eases to match the heroes still standing until a friend revives it. At a level-up each of you chooses from your own cards, and the run waits until everyone has chosen ("Waiting for your friends to choose…"). Pausing, or a phone hiding the page, pauses the run on every screen ("Player 3 paused"), and it goes on once whoever paused resumes.

Quick chat lets you talk without typing: press T, or tap the speech-bubble button (under the timer in a run, next to Copy link on the room screen), and pick one of eight messages such as "Help!", "Revive me!" or "Ready!" with 1 to 8, with the arrows and Enter, or with a tap or click. It shows for three seconds in a bubble such as "P1: Help!" over your hero on every screen, at the edge of the screen for a friend whose hero is out of view, and before the run on the card of the hero you picked. T or Escape closes the list without sending, WASD keep moving your hero while it is open, and each player can send one message a second.

A hero whose health runs out is down: it stays where it fell, faded, inside a ring, and its player watches the others play on ("You are down. A friend can revive you."). A living friend who stays close to it fills the ring; after three seconds in reach the hero stands up again with half its health, keeping its build and level, and the ring empties again when nobody is near. The run ends when every hero is down at once, and the results show every player's tag, hero and level with Back to room and Leave room (co-op runs keep no best time). In a room the pause screen's Give up is Leave (Q, then Y): you return to the character select and the others play on without you.

If your connection drops, or you reload the page, during a run, the page shows "Connection lost. Rejoining…" with the seconds left and takes your seat back by itself: within 60 seconds you are back in the same run. While another connected player is standing, the others play on: they see "Player 3 lost the connection" and then "Player 3 is back", and your hero is down where it fell, waiting for a friend to revive it. When nobody else connected is standing, the run stops for the friends still connected and waits for you with the seconds left ("Waiting for your friend… 57", or "Waiting for Player 3… 57" with three or four players), and once you are back it goes on from the same moment, your hero standing where it was with the same health; whoever does not want to wait can press Leave (Q, then Y). After 60 seconds the seat is given up: the others play on, or, if the run was waiting for you, it ends with "Game over". The games check every second that they are still identical; if they ever drift apart, the run ends on every screen with "Out of sync".

Co-op goes through a relay, a tiny server that forwards the players' inputs (and, for a rejoin, the run once to the returning player), keeps the list of open rooms in memory only, admits only pages of this game and stores and logs nothing. To try co-op on one computer, run `pnpm relay` (or `pnpm relay:worker`, the relay as it runs online) next to `pnpm dev` (or `pnpm preview`) and open the game in two to four browser windows.

## Heroes

| Hero | Look | Starting weapon | Passive |
|---|---|---|---|
| Dash | small cyan robot, fast | Bolt: small squares fired at the nearest enemy | faster movement and a larger pickup radius |
| Brick | big red armored robot, slow and sturdy | Pulse: a square area around the hero that hurts the enemies inside four times a second and nudges them back | armor and slow health regeneration |
| Orbit | yellow robot with a satellite dish | Satellites: two small squares circling the hero at a distance, joined to it by tethers that hit too | shorter weapon cooldowns and more experience per gem |

Each hero also has its own skill, used with Space or the round button:

| Hero | Skill | What it does | Recharge |
|---|---|---|---|
| Dash | Zip | jumps 120 units at once the way you are moving, or the way you last moved, over enemies and out of a boss's marked attack | 8 seconds |
| Brick | Bulwark | takes no damage for 3 seconds and pushes away the enemies that touch it, except bosses | 20 seconds |
| Orbit | Overclock | for 5 seconds its weapons attack twice as often and its satellites circle twice as fast | 20 seconds |

The recharge counts from the moment of use and stops while the run is paused or cards are offered. In a room every player has their own skill, and everyone sees and hears it; a hero that is down cannot use one.

Every hero can add the other starting weapons and six more from level-up cards:

- Hopwire: a spark that leaps from enemy to enemy.
- Stamper: blocks that drop on enemies around you; a shadow marks where each one lands.
- Skimmer: a tile thrown the way you move that flies back to you, hitting enemies both ways.
- Swath: a wide bar swiped in front of you, the way you last moved, hitting every enemy it touches.
- Emberstep: your steps leave glowing floor tiles that burn the enemies standing on them; standing still keeps one tile under you.
- Tagalong: drones that float beside you and zap the toughest enemy in their range.

Passive items fill the other six slots: Hard Edge (more damage), Tight Spring (shorter cooldowns), Wide Grid (larger areas and reach), Spare Parts (more of every weapon, a stronger Pulse and longer-lasting embers), Quick Step (speed), Sturdy Frame (maximum health), Gem Pull (pickup radius), Thick Plating (armor), Self Repair (health regeneration) and Fast Learner (more experience).

Each weapon fuses with one partner passive (Fast Learner is the only passive without a weapon) into a fused form that keeps its weapon's role and level 8 strength, still gains from every passive, and adds a new behaviour:

| Weapon + partner | Fused form | What it adds |
|---|---|---|
| Bolt + Tight Spring | Rivetstorm | nine white-hot rivets a shot that pierce up to 3 enemies each, weaker after the first |
| Pulse + Thick Plating | Plateshock | a steel-blue plated area; every third pulse is heavy and deals three times the damage |
| Satellites + Gem Pull | Lodestar | magenta magnet blocks on a second, wider ring turning the other way |
| Hopwire + Self Repair | Forkwire | a violet spark that forks to the two nearest enemies at every hit |
| Stamper + Sturdy Frame | Quakeblock | dark stone blocks whose landing also shakes a wide cracked square for a bit under half damage |
| Skimmer + Wide Grid | Scatterskim | teal tiles that split into three shards flying back in a fan |
| Swath + Hard Edge | Crosscut | a crimson cross of four bars around you at once, more with Spare Parts |
| Emberstep + Quick Step | Cinderpath | blue-white tiles that burn more often and last longer; an enemy they defeat leaves a new tile |
| Tagalong + Spare Parts | Entourage | three gold drones, more with Spare Parts, whose shots also splash the enemies touching their target |

The heroes, the enemies and the item icons on the level-up cards and the build slots are original pixel art; weapons, bolts and gems are blocky shapes that give off light. The build lights up the arena: the field is a little darker, each hero carries a soft light of its colour, and every weapon glows while it acts, so the bigger the build, the brighter the fight. Bolts spark where they hit, Pulse sends a square shockwave over the lit floor, and when its area grows (a Wide Grid pick, or Pulse reaching level 3, 5 or 7) a bright copy of its edge sweeps out from the old size to the new one and the edge glows brighter for a moment, Satellites glow gold with short afterimages, Hopwire leaps as a jagged electric arc, Stamper's blocks land with a flash, a ring of dust and a small shake, Skimmer's tiles spin with a trail, Swath sweeps a bright band, Emberstep's tiles flicker with rising embers and Tagalong's drones fire glowing tracers. Defeated enemies shatter into block fragments in their own colours, gems glow and leave a streak as they fly to you, a level-up raises a beam of light around your hero, and a hit enemy flashes bright. Effects stay square to match the pixel art, and Reduce effects in Options calms them down (Pulse's growth then shows only its brighter edge). Each entity refers to a key in the asset manifest (`src/assets/manifest.ts`), so art can replace the remaining shapes without changing game code.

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
- Steering with a touch anywhere on the screen, with either thumb.
- Light and glow: the build lights up the arena, with an option to reduce effects.
- Fusions: each weapon evolves into a fused form with its partner passive.
- Bosses whose attacks are marked on the ground before they land, so you can dodge them, starting with Anvil.
- Two more bosses, Streak and Glyph, and stronger returns of all three, with paired attacks from the second round.
- Pulse's area visibly grows when it gets bigger, so a Wide Grid pick shows.
- Online co-op with a friend through a room code or link.
- Co-op for up to four players, reviving a downed friend, and rejoining a run after a dropped connection or a reload.
- The co-op relay deployed with each release, so co-op works on the public site from the release that ships it.
- An animated opening on the title screen, with the cast in a cartoon-style intro cut to our own theme.
- Numbers on the health and experience bars, with slightly bigger bars.
- Quick chat in co-op: short preset messages in a bubble over your hero, also on the room screen.
- Opening first: the opening plays when the page opens and ends on a title screen that waits for a key, with the version and links to the project on GitHub, playing again while nobody touches it.
- Hero skills: one active skill for each hero on a single button, Zip for Dash, Bulwark for Brick and Overclock for Orbit.
- Harder runs: enemies grow tougher every minute in long runs, so they stay a challenge, alone and in co-op.
- Co-op waits for the last player standing: when they lose the connection for a moment, the run waits up to 60 seconds for them instead of ending for everyone.
- Opening with sound: the page opens on the title screen, and the first key, tap or click starts the opening with its music.
- Open rooms: see the rooms waiting for players and join one without needing a friend's code.

Next: nothing is queued right now.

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
pnpm relay        # local co-op relay at ws://localhost:8787
pnpm relay:worker # the relay Worker under wrangler dev, same address (run one relay at a time)
```

### Debug and test mode

Open the game with `?debug=1` to get a debug API as `window.__blocky`, used by automated browser tests: `snapshot()` returns the scene, the seed and the run state (tick, phase, players with their hero, level, experience, skill (ready or not, and the ticks left of its effect and recharge), build of weapons and passive items and pending offer cards and the auto-pick Breather setting, enemies in total and per kind, gems with each one's value and the last step's gem merges, kills and a state hash), `effects` (the Reduce effects setting, live, peak and limit counts of particles, trails and lights, and how many of each effect have started), `sound` (volume, mute, how many of each sound have started, and `running`, whether the browser lets the page play sound now, also true in a muted game) and `skillHud` (the skill's indicator or button as drawn), `drawn()` describes what the screen draws (each character's frame, facing and animation, the item icons shown and the weapon shapes on screen), and `pause()`, `resume()` and `step(ticks)` control the run; `step` stops at a level-up whose offer holds the run until a choice (an auto-picked Breather level-up does not). In this mode every run starts paused at tick 0. Add `&seed=<number>` to give every run in the page the same seed, `&invulnerable=1` (only with `debug=1`) so the hero takes no damage and collects no gems (gems still merge), and `&build=<item:level,...>` (only with `debug=1`) to start every run with those items, for example `&build=swath:8,emberstep:8,tagalong:8`; a fused form is given at level 1, as in `&build=rivetstorm:1,cinderpath:1`. `&boss=<kind>` or `&boss=<kind>:<round>` (only with `debug=1`; `anvil`, `streak` or `glyph`, round 1 to 9) brings that boss in that round at 0:10 instead of the 3:00 Anvil, for example `&boss=glyph:2` to see Glyph's paired attacks. In a room, `snapshot()` also gives `room` (code, link, role, players with their status (here, gone or left), the shared pause, the last compared state hashes, the last rejoin, `waitingForGone`, the players a stopped run waits for and the seconds left, or null, `open`, whether the room, or during a run the run, is open to everyone, and `hold`, the countdown of a pause or choice as drawn, or null) and, on the co-op menu and room screen, `roomScreen` (with `openRooms`, the list of open rooms, and `openSwitch`, the host's switch, as drawn), and `chat` (the quick chat button, list and bubbles as drawn, in a run or on the room screen); runs in a room do not start paused, and `pause()`, `resume()` and `step()` change nothing there, since one browser cannot step a shared run; `dropConnection()` drops the page's connection to the relay as a broken network would, so it rejoins by itself, and `&down=<ids>` (only with `debug=1`, on the host) starts those players' heroes down. In test mode the page opens on the character select, with no opening and no title screen; `&opening=1` (only with `debug=1`) opens it on the title screen, whose first key, tap or click starts the opening, as in normal play. `snapshot().opening` tells whether the opening plays, its shot, its time and whether the theme plays, and `snapshot().titleScreen` gives the title screen as drawn (the places of the name and the prompt, `promptText`, the prompt's text, the version, and each link with its address), or null when it is not shown. `?room=<code>` joins that room at once, also with `&opening=1`; while in a room the page's address carries it, so a reload rejoins. The only data the game saves is one best time per hero, the sound settings (volume and mute) and the Reduce effects setting, in the browser's local storage under `blocky-survivors.best`, `blocky-survivors.sound` and `blocky-survivors.effects`. During a run in a room the tab's own history entry also keeps the room code and the player's seat, so a reload asks for that seat; it is cleared when the run ends or the player leaves.

## Architecture

- `src/core/`: the game rules, deterministic and engine-free (fixed ticks, a seeded random number generator, input commands per player), unit-tested with Vitest. The core supports several players, so online co-op can run the same simulation on every player's device.
- `src/scenes/`: Phaser 4 scenes that draw the state and collect input.
- `src/net/`: online co-op without the engine: the wire protocol and its checks, the lockstep session (every browser steps the same commands, a quarter of a second after they are read, sent in batches of three steps), the run state codec for a rejoin, the 30-second clock of an open room's run and the room service; only `src/net/socket.ts` touches the WebSocket.
- `relay/`: the relay: rooms of up to four players, forwarding each player's messages to the others, and the list of open rooms, with limits on connections, rooms and messages, nothing logged or stored; `pnpm relay` runs it as a local server for development, and the same rooms run online as a Cloudflare Worker (`relay/worker.ts`, `relay/wrangler.jsonc`), deployed with each release and run locally with `pnpm relay:worker`.
- `src/render/effects/`: the light and glow effects, view-only: they read the run state after each tick and never change a run.
- `src/assets/manifest.ts`: visual keys, each mapped to a flat shape or to a sprite of the pixel-art atlases in `src/assets/sprites/`.
- `lab/`: the balance lab behind `pnpm balance`, for development only: a standard bot plays the core in Node, alone or in rooms of two to four bots, and reports survival times and damage per weapon.
- `specs/`: feature specifications (GitHub Spec Kit); `.specify/memory/constitution.md` holds the project rules.

## Feedback and contributions

Bug reports and ideas are welcome: open an issue with one of the templates. The code is written by the project's agent team from issues the maintainer approves, so pull requests from outside the team are not merged; [CONTRIBUTING.md](CONTRIBUTING.md) explains how the game is made and how to help. Report security problems privately as described in [SECURITY.md](SECURITY.md), never in a public issue.

## License

[MIT](LICENSE). [CREDITS.md](CREDITS.md) records where the game's art and sounds come from.
