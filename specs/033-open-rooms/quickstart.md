# Quickstart: checking open rooms

Fields: [contracts/debug-api.md](./contracts/debug-api.md). `S()` is `window.__blocky.snapshot()`.

## A. Rules (unit tests)

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. The relay is in `tests/relay/`, two to four pages on it in `tests/net/scenarios033.test.ts`, the clock in `tests/net/holdClock.test.ts`.

## B. Smoke check of slices 1 to 3 (nothing new on screen)

`pnpm relay:worker`, `pnpm build`, `pnpm preview`; two pages at `http://localhost:4173/?debug=1`. Create a private room, join it with the code, start, walk for 10 s, drop one page with `__blocky.dropConnection()`: it is back within 10 s with `S().room.rejoin.matched` true. The menu shows no list.

## C. Web QA of slice 4 (once each, about 30 minutes)

### Setup

```powershell
pnpm install
pnpm build
pnpm preview        # http://localhost:4173, in its own terminal
pnpm relay:worker   # ws://localhost:8787, in its own terminal
```

Use the relay Worker, not `pnpm relay`, which pings every page each second and so cannot show C3. Run one relay at a time.

**Pages.** Every page that gets hidden, and every page that plays with it, must be in its own browser window, or showing one hides the other. Playwright keeps its pages visible, so C3, C4 and C7 need plain CDP: start its Chromium headless with `channel: 'chromium'` and `--remote-debugging-port`, then for each page `Target.createTarget` with `newWindow: true`, right after it `Target.createTarget` with `newWindow: false` for a blank tab in that window, and `Target.activateTarget` on the page. `Target.activateTarget` on the blank tab hides the page, on the page shows it again. Check `document.hidden` each time. The other checks may use ordinary Playwright contexts.

**Addresses.** `?debug=1` on every page. Two flags are opposites: C7 needs `&invulnerable=1` on the host, or the waiting hero may die; C6 must not have it, because that flag stops gems, so no level-up would come. The host's flags decide a room's runs.

Let the long waits run side by side: C3 (in its own browser, with no other page on that relay) first and alone, C4 with C8, the private room of C6 with the open one.

### Checks

| # | Covers | Steps and result | About |
|---|---|---|---|
| C1 | SC-001, US1 scenarios 1, 2, 4 | B on the menu: the text is the invitation. A creates a room: 15 s later B's `S().roomScreen.openRooms.rows` is empty; A's link works for a third page, which leaves again. A presses O: within 15 s B has A's code with "1 of 4 players". B clicks the row: both pages show two players | 2 min |
| C2 | SC-002, US1 scenario 3 | An open room, a watcher on the menu. Once each, the row is gone within 15 s: three more pages join; A turns the switch off; the run starts; A closes its page. Right after the fill and right after the start, the watcher types the code: "Room is full", "The run has already started." | 5 min |
| C3 | SC-002, US1 scenario 5 | A opens a room, every other page closes, A is hidden for 100 s. Then B opens the menu: the room is listed; B joins: both are in it | 2.5 min |
| C4 | SC-003 | Count sockets and sent frames of a page on the menu for 60 s: at most 1 and 16. 10 s on the select, then 10 s hidden on the menu: none for the list | 1.5 min |
| C5 | SC-004, US2 | Three in an open room, A and B pick, A starts: both play; C is on the menu with "The run has already started." and the list. The same in a private room: Start does nothing | 2 min |
| C6 | SC-004, US3 scenarios 1, 2 | Open room, host `?debug=1&seed=7&boss=anvil&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8`. Leave alone, each once: a pause; a level-up; the chest of the Anvil (walk to it). Each ends 29 to 32 s after it began on the other page, with `S().room.hold` on both from 10 down, and the next `hashCheck` equal. The private room: a pause for 60 s, then a level-up for 60 s: still there, `hold` null | 5 min |
| C7 | SC-005, US3 scenario 3 | Open room with `&invulnerable=1`, both walked for 2 s. Hide B: within 32 s A plays on. 10 s later show B: within 5 s `S().room.rejoin.matched` is true, B's hero is down, the next hashes agree | 2 min |
| C8 | SC-006 | 1280×720, 390×844 and 844×390, a screenshot each: the menu with three or more rooms, the host's room screen with the switch, both countdowns on both pages. All inside the screen, nothing overlapping, rows, switch and buttons at least 44 px. The menu and the room screen once at 640×280. At 390×844 by touch: join from a row, turn the switch; at 1280×720 by keyboard: Down and Enter, O | 6 min |
| C9 | SC-006 | With the relay of `v0.26.0` (below): the menu and the room screen have no list, switch or message; create, join and start work; no console error | 2 min |

**The old relay** for C9, outside this folder: `git worktree add ../relay-v0.26.0 v0.26.0`, `pnpm install` there, stop the new relay, `pnpm relay:worker` there. Afterwards stop it and `git worktree remove ../relay-v0.26.0`.

Then the usual smoke check: one run alone, and no console error in any page.
