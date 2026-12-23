# Changelog

All notable changes to Blocky Survivors, newest first.
## v0.30.1

A patch with nothing new on screen: the page head now carries a claim line so the owner can claim the game on playfou.com.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### For players

- Nothing changes on screen.

### Under the hood

- A `playfou-claim` meta tag in the page head of `index.html` lets the owner claim the game on playfou.com (#255, #257). No scene, text, run rule or debug field changes.


## v0.30.0

The pause screen and the give-up confirmation now lay out cleanly on small and short landscape screens.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### For players

- On small and short landscape screens, the pause screen and the give-up confirmation no longer overlap: the hint no longer crosses the hero, the build list is no longer cut, and the buttons never cover the list (#99, #253).

### Under the hood

- `pauseLayout` and `giveUpLayout` in `src/ui/pauseLayout.ts` keep main's layout where it already meets the rules and otherwise let the hero art yield step by step. No scene, text, run rule or debug field changes.

## v0.29.2

A fix for online co-op: in a room of three or four, the run no longer ends when the one player it waits for returns twice quickly. No screen, text or control changes.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### For players

- Co-op rooms of three or four no longer lose the run with "Connection lost" when the one player the run waits for returns twice quickly (#245, #251).

### Under the hood

- Pages now send a `seen` count with each state, and the relay compares it with the returned notices it sent to that connection, so of two returns answered at the same stopped step only the latest run reaches play (`relay/rooms.ts`, `src/net/coop.ts`, `src/net/protocol.ts`). Old pages send no `seen` and keep the earlier step rule.
- The README shows the game in play and no longer carries the work-in-progress note (#247).

## v0.29.1

A fix for online co-op: a player who reloads twice in a row now comes back in step. No screen, text or control changes.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### For players

- A co-op player who reloads twice within about a second now comes back in step with the others, and the other players no longer lose the run (#237, #244).

### Under the hood

- The fix is in `relay/rooms.ts`, which both relays share, so it reaches players only when the Worker is deployed with this release; the PR preview does not show it because the preview plays through the released relay. Released pages work with the new relay, so no page change was needed.
- Known and left for later: #245.

## v0.29.0

Small cases of the open rooms list, polished. The game rules and the relay did not change.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### For players

- Swiping over the list of open rooms (for example to scroll it on a phone) no longer joins the room under your finger; only a press that stays in place joins (#236, #242).
- A dead room link no longer gets in the way: the code field is emptied after a refused link, so you can type another code or pick a room from the list at once (#236, #242).
- Enter no longer creates a new room when the room you had chosen has just gone from the list; it says "Room not found", and the highlight comes back if the room returns (#236, #242).
- Options closes by itself when your 30 seconds in an open room's run end (#236, #242).
- While you wait for another player's pause or choice after your own 30 seconds are used up, the screen has a Leave button (#236, #242).

### Under the hood

- Spec 034 (open room small cases) and the follow-up spec for a second return soon after the first in co-op (#240, #241), which are specs only.
- Spec Kit upgraded to v1.5.1 (#239).

## v0.28.0

Open rooms: you no longer need a friend's code to play together. "Play together" lists the rooms that are open to everyone, and a host can open theirs with one switch.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Open rooms

- "Play with a friend" is now "Play together". The co-op menu lists the open rooms, such as "ABCD · 2 of 4 players", fullest first. A tap or click joins one, and so do Up, Down and Enter. The list is asked every 4 seconds while the menu is on screen; a room is listed only while it has a free seat and no run is on (#214, #232, #233, #235).
- A new room is private, as before, reached only with its code or link. The host's room screen has the switch "Open to everyone" (tap, click or O), which can be turned on and off until the run starts and keeps its position for the next run (#235).
- In an open room the host does not wait for everybody: Start works once the host and at least one more player have picked a hero. The others go back to the menu with "The run has already started." (#233, #235).
- In an open room's run nobody holds the others for more than 30 seconds at a time. A pause ends by itself, a level-up or boss chest left alone takes the highlighted card, and the last 10 seconds count down on every screen. A page left hidden (another tab or app) for 30 seconds drops its connection, the others play on, and it can come back by returning to the same tab while its seat is held, for 60 seconds more. Pausing again before the run has moved on ends at once with "Your 30 s are used up." (#234, #235).
- The lines about other players name them in an open room ("Player 2 paused"), also with two players (#235).

### What strangers can see

- The list shows only the code and the number of players of each open room, and only to pages of the same game version on the same site. No names, heroes or anything else: the game has no player names and no typed chat.
- An open room lets anybody who sees it take a free seat: they play with you, as "Player 2" to "Player 4", with their hero, and can send the preset quick chat messages. There is no kick or block. Turning the switch off takes the room off the list; it does not remove who is already in, and somebody who has read the code can still use it.
- During an open room's run, nobody new gets in: only a page that names its own held seat does. The relay takes the page's word for that seat, so a modified client that knows the code could take the seat of a player who is disconnected at that moment.

### Private rooms are steadier

- A player who drops and returns during a long pause keeps the seat; before, the page read "Connection lost" after about 60 seconds (#234).
- A page left alone with the run in a hidden tab no longer loses it (#234).
- A create or join that gets no answer for 10 seconds ends as "Connection lost" and the menu works again, instead of waiting forever (#234).
- A player who comes back now gets their own hero, also when two are away at once. A reload while the relay still holds the old connection shows "Rejoining…" for up to 8 seconds instead of "The run has already started." at once (#233).

A private room is otherwise as before: Start still waits for everybody, and a pause or a choice lasts as long as the player likes. The game rules did not change.

### Relay and versions

- The relay changes too and is deployed by this release together with the page: it keeps the list of open rooms (in memory only; it still stores and logs nothing) and the host's switch, gives a returning page the seat it asks for or none, counts a page as gone only when it leaves a question unanswered for 5 seconds (so a quiet hidden page keeps its room; a dead one is noticed about 1 second later than before), and lets a new connection take the place of the oldest one without a seat instead of refusing it at 100 (#232, #233, #234).
- A page of this version with the old relay plays private rooms as usual and shows no list and no switch. This is what a pull request preview shows until the release, since previews use the released relay (#235).
- A page loaded before this release keeps working with the new relay and gets no new message; the new rules for a quiet or returning page apply to it too.
- A v0.27.0 page and a v0.28.0 page cannot share a room: the join is refused with "Your friend has a different version of the game. Reload the page." Reload both pages.

### Known limits

- In the list, a swipe over a full list joins the room where the press began; after a link to a room that is gone, its code stays in the field, so Enter tries it again; and if the highlighted room leaves the list just before Enter, Enter creates a private room (#236).
- In an open room's run, Options and "Leave this run?" show no countdown and close without warning when the 30 seconds end, and once your own 30 seconds are used up there is no Leave button until another player's choice ends. Options opened in the very frame the 30 seconds end may stay open (read in the code, never reproduced) (#236).
- The 30 seconds are per player and per hold: two players pausing can hold a run for about 60 seconds, a player can pause again once the run has moved on, and waiting for a lost last standing player still lasts up to 60 seconds.
- During a long pause the returning player's countdown jumps back to 60 about every 7 seconds, and the others see them leave and return.
- A second reload about one second after the first can break a co-op run (#237). This is older than open rooms.
- A hidden page whose network is away can notice too late and read "Connection lost"; also older than this release.
- On very small landscape screens (640×280) no hint names the O key.
- **Not verified:** the deployed relay, real phones (including the on-screen keyboard over the list, real tab switches and screen locks) and real network loss. Web QA and the reviews played the production build in Chromium with the local relay, with emulated touch; WebKit had only a short tour in the last review (menu, joining, the switch and one run of two). Frame rate was not measured for the screens of the list and the countdowns.

### Under the hood

- Spec 033 (`specs/033-open-rooms/`) is built in four slices: the relay (#232, with the plan documents), the page's side (#233), the 30 seconds and the hidden page (#234) and the screens (#235).
- Test mode: `snapshot().roomScreen.openRooms` and `openSwitch`, `room.open` and `room.hold` (#235).
- README and `CLAUDE.md` describe open rooms (#232 to #235).

## v0.27.0

The opening now always has its music: the page opens on the title screen, and your first key, tap or click starts the animated opening with sound.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### The opening with its music

- The page now opens on the title screen, "Tap or press a key to start", and stays there, silent and with no timer, until you act. Before, the opening played by itself as soon as the page loaded, without sound because browsers allow none until you interact (#213, #229).
- The first key, tap or click starts the opening with its music from the first second. A tap or click counts when you lift the finger or release the button. Esc, Shift or another modifier key pressed alone does nothing at first, and the two links still just open (#229).
- The next key, tap or click shows the character select, and the music fades out in half a second (#229).
- An opening watched to the end returns to the title screen, now "Tap or press a key to play", where an input shows the select and 15 seconds without input play the opening again with its music. If the browser has stopped the page's sound, it stays on the title screen instead of replaying silently (#229).
- If the music is not ready yet, the title screen shows "Loading the music…" and the opening starts as soon as it is, or without it after 5 seconds. Another input during that wait goes to the select. With the sound muted or at volume 0, without audio support or after a failed download, the opening starts at once, silent (#229).
- M still does not mute on the title screen or during the opening, where it only does what any other key does. To start silent, mute once on a later screen or in Options: the setting is kept (#229).
- Hiding the page (another tab or app) ends the opening on the title screen, or cancels a start still waiting for its music (#229).

### What does not change

- A co-op invite link still opens the friend menu joining that room, with no title screen or opening, and so does a reload during a co-op run. A reload alone now lands on the title screen (#229).
- The character select, runs and Options play and sound as before. The game rules did not change (#227, #229).

### Known limits

- Co-op and versions: the relay lets pages into one room only when their game version strings match, so a page of v0.27.0 and a page of v0.26.0, such as an old tab left open, are refused with the "version" error. Reload both pages. The relay and the netcode did not change since v0.26.0 (no file under `relay/` or `src/net/` differs); the release workflow still deploys the relay with the game, as for every release.
- **Not verified:** sound in Safari on iPhone, iPad and Mac, in Firefox and in Chrome on a real Android phone, an iPhone's silent mode and a locked phone. Real-device touch feel, frame rate on a phone and how the music sounds by ear were not checked either (only the signal level was measured). Web QA and the review played the production build in Chromium on a computer, with emulated touch, and WebKit on Windows only for the case without audio support (#229).
- One of the author's runs of the check script had two WebKit timing lines fail after a slow first launch; they passed in reruns and in Web QA and the review, and the cause is not proven. Web QA also saw the Chromium tab crash once while scripted taps and test-mode steps hammered a paused level-up; it did not happen again and the cause is not known (#229).

### Under the hood

- Spec 032 (`specs/032-opening-sound/`) is now built, in two slices: the rules as tested code the page did not call yet (#227), then the new start of the page (#229).
- Test mode: `snapshot().titleScreen.promptText` and `snapshot().sound.running` (#227).
- README and `CLAUDE.md` describe the new start (#229).
- Spec 033 for open rooms, to see the rooms waiting for players and join one (#214, #228): documents only, it is not in the game.
- Constitution 1.0.4 (#230): principle I and the technical constraints now say the co-op relay may also list the rooms open to everyone. A clarification (PATCH), no principle added or removed, and the relay does not do it yet.

## v0.26.0

Online co-op forgives a dropped connection: when the last player standing loses it, the run now waits for them instead of ending for everyone.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### The run waits for the last player standing

- When no other connected player has a hero standing and the last one standing loses the connection or reloads the page, the run stops on the other screens with "Waiting for your friend… 57" ("Waiting for Player 3… 57" with three or four players) and a Leave button. Once that player is back, the run goes on from the same moment, with their hero where it stood and the same health, build and cards on offer (#199, #224, #225).
- If nobody comes back within the 60 seconds their seat is held, the run ends where it stopped, with "Game over". Who does not want to wait presses Leave (Q, then Y) and is on the character select at once; the others keep waiting (#225).
- While another connected player's hero stands, nothing waits: the run goes on, and the player who dropped comes back down, as before (#225).

### Getting back into a run

- A reloaded page now asks for its own seat, also when nobody is waiting. Before, it took the lowest held seat, which with two players gone could be the other one's. For this the tab's history entry keeps the room code and the seat during the run, and it is cleared when the run ends or you leave (#225).
- A reloaded page whose seat is still held, but whose run ended while it was away, now reads "The run has ended." instead of landing on the room screen (#225).
- After a switch of network the relay can still hold the old connection for up to 5 seconds and refuse the seat. The page used to give up with "Connection lost" at that refusal; it now tries again every 2 seconds for its 60 seconds (#225).

### Also in co-op

- One cause of "Out of sync" in rooms of three or four is fixed: a returning page ignored the last moves of a player who was lost while it waited for the run, and now plays them (#225).
- The results of a run in a room are now always headed "Game over" ("Out of sync" stays as it was). Alone, giving up still reads "You gave up" (#225).
- "Waiting for your friend to choose…" no longer shows under the "Leave this run?" confirmation (#225).
- The game rules did not change: runs play as in v0.25.0, alone and together, apart from the wait (#224, #225).

### Known limits

- Co-op and versions: the relay lets pages into one room only when their game version strings match, so a page of v0.26.0 and a page of v0.25.0, such as an old tab left open, are refused with the "version" error and never play together. The message that carries the run to a returning player gained an optional field (`wait`), which a v0.25.0 page refuses. That matters only for two pages with the same version string but different code, such as a preview built from `main` before this release (still numbered 0.25.0) beside v0.25.0 in production: they can join one room, but the older one does not wait and cannot be sent a waiting run (`src/net/protocol.ts`, `relay/rooms.ts`).
- The relay did not change since v0.25.0 (no file under `relay/` differs). The release workflow still deploys it with the game, as it does for every release.
- If the waiting player loses the connection too and nobody else is connected, the run is lost, as before: only a connected page can send the run to the one who comes back (#225).
- When two standing players drop and both come back during one open pause, the second one's hero may fall where the run stopped and come back down, with every page still in step (#224, #225).
- In a run of three or four, when the player who has to send the run to a returning player loses the connection within about a second of that return, and is back while the other still waits, neither gets an answer from the rest. They try until "Connection lost" at the end of their own 60 seconds, or until the other has given up. It was so before and is rare (6 of 1300 random runs in the review) (#225).
- In a run of three or four, when two players are lost at once, the relay can give a returning page the other one's seat if it does not hold the page's own seat yet, as before (#225).
- If the page that answers drops before it sends the run, the returning page waits 5 seconds and tries again. A page that has stopped running frames before reaching the stopped moment, or has just rejoined, answers a return only once it runs frames again (#224, #225).
- A second reload made in the instant before the seat is back can still open the character select although the seat is held. A downed player who still owes a card choice sees the cards, with no waiting screen or Leave button, until choosing one (review notes on #225).
- **Not verified:** real phones, a real switch between Wi-Fi and mobile data, a phone that suspends the page, the deployed relay, Safari and Firefox. Web QA and the review played in Chromium on a computer, with the local relay and emulated touch; a network switch was imitated with a proxy. Four players and two players awaited at once were not played in a browser (in-memory relay tests only) (#224, #225).

### Under the hood

- Spec 031 (`specs/031-coop-wait-reconnect/`) is now built, in two slices: the netcode in `src/net/`, switched off (#224), then the waiting screen, the held seat (`src/net/heldSeat.ts`) and switching it on (#225). No file under `src/core/` or `relay/` changes.
- Test mode: `snapshot().room` gains `waitingForGone` and `pause` the screen of that name (#225).
- README and `CLAUDE.md` describe the wait (#225).
- Spec 032 for an opening with sound, started by the first input on the title screen (#213, #222): spec only, it is not in the game yet.
- Constitution 1.0.3 (#223): principle I (Simplicity) now says an attract animation may skip "to the title screen or to the step after it". A clarification (PATCH), no principle added or removed.

## v0.25.0

Long runs get harder: after a few minutes the enemies grow tougher every minute, alone and in co-op, so a strong build meets its end.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Harder runs

- Once the growth starts, each new regular enemy (Cube, Chip and Slab) appears with more health than the ones before, and every enemy, a boss's body included, takes more health from your hero when it touches. Both rise again every minute, for as long as the run lasts. An enemy keeps the health it appeared with; the stronger touch applies at once to those already on the field (#219).
- **Alone** it starts at 10:00. A solo run before that plays exactly as in v0.24.0 (#219).
- **In co-op** it starts at 5:00 while two or more heroes are standing, and new enemies gain health faster the more are standing. Only standing heroes count: when a friend falls or leaves, new enemies and contact damage ease to the numbers for those still up, until a revive. With one hero standing they are the solo numbers, so before 10:00 there is no growth (#219, #220).
- How much, by minute of growth (the first starts at 10:00 alone and at 5:00 in co-op):

| Minute of growth | Health, 1 or 2 standing | Health, 3 standing | Health, 4 standing | Contact damage |
|---|---|---|---|---|
| 1st | ×3 | ×7 | ×13 | ×2 |
| 2nd | ×7 | ×19 | ×37 | ×3 |
| 3rd | ×13 | ×37 | ×73 | ×4 |
| 6th | ×43 | ×127 | ×253 | ×7 |

- For example, alone, a Slab that appears at 10:00 has 18 health instead of 6, so it takes more hits; how many more depends on your weapons (#219).
- Not changed: enemy speed, the waves, the limit of 100 regular enemies, the bosses' health and attacks, the damage of boss attacks and burning paths, the co-op spawn rate, weapons and heroes. Boss attacks and Streak's burning path still do a fixed amount to enemies, so tougher enemies can now survive them. Nothing new appears on screen, and the enemies look the same (#219, #220).
- How long runs last, as **measured by the balance lab's bot, not by people** (seeds 1 to 20, 20 minute limit, cards picked at random; median run time in minutes):

| Hero | Alone before | Alone now | Two bots | Three bots | Four bots |
|---|---|---|---|---|---|
| Dash | 20.00 | 11.22 | 7.49 | 6.79 | 7.00 |
| Brick | 20.00 | 11.20 | 7.56 | 7.52 | 7.20 |
| Orbit | 13.25 | 9.32 | 8.67 | 8.33 | 8.16 |

- A median of 20.00 means more than half of the runs reached the limit: before, 11, 13 and 10 of 20 solo runs of Dash, Brick and Orbit did; now 0, 0 and 2 do. The room columns are rooms of bots of one hero, and have no "before" figure (#219, #220).

### Known limits

- Co-op and versions: the relay lets pages into one room only when their game version strings match, so a page of v0.25.0 and a page of v0.24.0, such as an old tab left open, are refused with the "version" error and never play together. This matters here because the rules of the core changed. Two pages with the same version string but different code, such as a preview built between the two releases (still numbered 0.24.0) beside v0.24.0 in production, would go out of sync once the growth starts (`src/net/protocol.ts`, `relay/rooms.ts`).
- The relay did not change since v0.24.0 (no file under `relay/` differs). The release workflow still deploys it with the game, as it does for every release.
- A short connection drop by the last player standing still ends the run for everyone (#199, specified in #217 and not built yet).
- Best times saved before this version are kept, so a long one from an easier run may never be beaten (spec 030).
- Late in a run a new regular enemy can have more health than a boss, and Tagalong, which aims at the enemy with the most health left, then shoots it instead of the boss (#219, #220).
- No long run was played in real time in a browser. Solo, Web QA stepped a run with an invulnerable Dash to 11:00 and played 10 seconds from there, at 1280×720 and at 390×844 with touch, with no errors. The desktop size ran at 33 frames a second in a headless browser without a graphics card, the same as before the change (#219).
- In a room, Web QA played about a minute with two pages and the local relay, so the growth at 5:00 was never reached in a browser, and rooms of three or four were not played in one. Their numbers come from the lab and from unit tests (#220).
- Web QA played in Chromium only, on a computer. It could not check a real phone (touch feel, frame rate), audio, a real GPU or WebKit (Safari) (#219, #220).

### Under the hood

- Spec 030 (`specs/030-harder-runs/`, #216) ships in three slices. The numbers are one table, `GROWTH_BY_LIVING` in `src/core/balance.ts`, and `src/core/growth.ts` computes both multipliers from the tick and the number of living heroes. They are never stored, so the run state has no new field and nothing new travels between players (#219, #220).
- Balance lab (#218, nothing in the game changes): `pnpm balance --players 2` to `4` plays rooms of bots that revive each other, the per-hero table gains `Ended before 3:00`, and a `Difficulty` line checks the solo targets. With a limit above 10 minutes the `Band` line now reads its shares at 10:00. The PR also brings the feature's plan documents.
- The damage bench is the same as before the feature (#219, #220).
- Spec 031 (`specs/031-coop-wait-reconnect/`, #217) is a specification only: the run does not wait for a dropped player yet.
- README and `CLAUDE.md` describe the growth and the lab's rooms; the README Roadmap moves Harder runs to Done and lists the co-op connection fix (#199), the opening with sound (#213) and open rooms (#214) as next, none of them in the game yet (#211, #215, #220).

## v0.24.0

Every hero now has a skill of its own, used with Space or a round button on a phone. The game also opens on its animated opening, which ends on a title screen that shows the version and links to the project and its author on GitHub.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Hero skills

- Each hero has one skill, ready from the start of a run: Dash's Zip, Brick's Bulwark and Orbit's Overclock. Use it with Space on a keyboard, or with the round button at the bottom right on a touch screen (#180, #206, #209).
- **Zip** (Dash): jumps 120 units at once, the way you are moving or, standing still, the way you last moved (right if Dash has not moved yet). The jump goes over enemies, nothing on the way is hurt or collected, and it can take Dash out of a boss's marked attack before it lands. It recharges in 8 seconds (#206).
- **Bulwark** (Brick): no damage at all for 3 seconds, from touching enemies, boss attacks and Streak's burning paths, and the enemies that touch Brick are pushed away, bosses excepted. It recharges in 20 seconds (#206).
- **Overclock** (Orbit): for 5 seconds every weapon attacks twice as often and the satellites circle twice as fast. It recharges in 20 seconds (#206).
- The recharge counts from the moment of use. A hero that goes down loses a running effect, but its recharge goes on, and a hero that is down cannot use its skill (#206).
- The HUD shows your skill beside the health and experience bars: its icon fills up while it recharges, is bright when ready and has a ring while the effect runs, and "Space" is written under it. After the first touch on the page the indicator becomes the round button, 72 px wide. A touch that starts on the button uses the skill and never steers; a second finger on the button works while the first one steers. The boss bar, the boss arrow and the chat bubbles keep clear of both (#208, #209).
- Each use has its own look and sound: Zip draws a fading streak from where Dash left to where it landed, Bulwark a shell around Brick and Overclock a glow on Orbit and its weapons, the last two for exactly as long as the effect runs. They take each hero's colours, never the red kept for danger warnings. Under Reduce effects there is no flash, shake or pulsing and far fewer particles (#208).
- The pause screen, a level-up offer or a boss chest stop the recharge and the effect with the run, and they go on afterwards. Space never uses the skill while an offer or the pause screen is up (on the pause screen it resumes the run), and the press that resumes the run or starts it never also uses the skill. While the chat list is open Space still uses the skill, and only the round button hides (#206, #209).
- Online co-op: everyone has their own skill, and every screen sees and hears each player's use of it. Only your own skill is in your HUD. A press travels inside the command players send each other, so all pages stay in step (#206, #209).
- On the character select each hero's card says what its skill does: "Zip: jump ahead over enemies", "Bulwark: no damage for 3 s" and "Overclock: faster weapons for 5 s". The cards keep their size (#210).
- A run in which nobody presses a skill plays exactly as before, and the balance numbers of waves, enemies, bosses, weapons and heroes did not change (#206, #207).

### Opening first, then a title screen

- When the page loads, the opening plays at once (about 29 seconds). Press any key, tap or click to skip it: you land on the title screen, the opening's last shot held still, with the game's name, the three heroes and "Tap or press a key to play". If the page is hidden during the opening, it comes back on the title screen, silent (#191, #203).
- On the title screen, a key press, tap or click shows the character select with nothing picked, so a run still starts within three inputs. Each input does one step only: key repeats and releases never carry on to the next screen, and M does not change mute on the opening or the title screen (#203, #204).
- After 15 seconds on the title screen with no key, press or mouse movement, the opening plays again. Its theme plays once the page has had an input; the very first opening is silent, because the browser does not allow sound before one (#203).
- The select never starts the opening: coming back from a run, Options or a room works as before. A co-op invite link (`?room=<code>`) still goes straight to the room, with no opening or title screen. With `?debug=1` the page still opens on the select (#203).
- The title screen shows the version you are playing and two links along its bottom edge: "Source on GitHub" (the project) and "by Eduardo Sotero" (the author's GitHub page). Each opens in a new tab and the title screen stays; the next click or tap elsewhere shows the select. A link opens when a press that starts on it is released on it, so dragging off it opens nothing. Each has a touch area of at least 44 px, and where the row does not fit beside the prompt, the prompt moves above it (#204).
- Reduce effects works in the opening as before: its flashes and shake stay off (#204).

### Known limits

- Co-op and versions: a skill press is a new part of the command that players send each other (`s: 1`), and the relay's check is by game version string. A page of v0.24.0 and a page of v0.23.0, such as an old tab left open, are refused when they try to join the same room ("version" error), so they never play together. A page that does not know skills and receives a command with the skill part refuses the command and ends its session, the same way other unknown fields are refused; that can only happen when two pages share the same version string but run different code, for example a PR preview of a later change beside the production site. Nothing was built to bridge it (`src/net/protocol.ts`, `relay/rooms.ts`).
- The relay Worker did not change since v0.23.0 (no file under `relay/` differs). The release workflow still deploys it with the game, as it does for every release.
- In a room, a skill press made up to about 0.25 s before a friend's pause, or just after it before their message arrives, can be used after the resume. A press made on the pause screen never carries over. Dropping it would mean editing commands already sent, so the plan accepts it. In the QA runs both pages stayed in sync every time (#209, #210).
- Web QA played in Chromium only, on a computer, with keyboard and mouse at 1280×720 and touch emulation at 390×844, 844×390, 640×280 and 360×640. It could not check WebKit (Safari), a real phone (touch feel, the round button under a thumb, the links opening in a phone's browser, a real tab switch), audio heard by a person (it read the sound counters), or the frame rate on a real GPU (#203, #204, #209, #210).
- Frame rate with Overclock in a crowd was measured with up to 43 enemies in one QA run (60 Hz, no slow frames, with 4× CPU throttling), and with 69 enemies by the reviewer, with no slowdown. A full crowd of 100 enemies was not measured. Bulwark's push distance was not measured in the browser (enemy positions are not in the test-mode snapshot; only that the touching enemies were pushed apart), and whether the shell and glow stop pulsing under Reduce effects was checked by code and counters, not by comparing frames (#209).
- Not played in a browser: the touch button in a room with a stall or a rejoin, the Out of sync screen, a press during a stall. Taps on the select cards and the select after Options were played in a browser. The room screen shows hero names only, with no skill line (#209, #210).
- The links were tried with the popup blocker on, in full Chromium (mouse and emulated touch). The check that a hidden page lands on the title screen ran in a full Chromium started for it, since the default headless shell never reports a hidden page. Reduce effects was turned on by its saved setting, not through the Options screen (#203, #204).
- Known quirks: a downed player's skill indicator still shows full while the skill is not ready (#209). A key pressed on the opening or the title screen only moves to the next screen, so someone pressing Space twice to start lands on the select, not in a run (#210).

### Under the hood

- Spec 029 (`specs/029-hero-skills/`, #202 spec, #206 plan documents) ships with the feature in five slices: rules, the command and the wire in `src/core/skills.ts`, `skillStep.ts` and `src/net/` (#206); the balance lab's bot using the skills (#207); effects, sounds and HUD layout in `src/render/effects/skills.ts` and `src/ui/skillLayout.ts` (#208); the press rule `src/input/skillPress.ts`, the HUD `src/scenes/SkillView.ts` and touch (#209); the select cards, README and guide (#210).
- The state hash of a run without a skill press is unchanged: a player has no `skill` entry before the first use. Bolt, rivet, Stamper and Skimmer pools were enlarged so no projectile is left undrawn under Overclock (#206, #208).
- Balance lab (#207): `pnpm balance` plays with the skills (the bot presses when 5 or more enemies are close, or in a boss's marked area, or near a boss for Orbit). Every balance target passes (tightest: the Spread line at 0.82 against 0.80), and the bench is byte-identical.
- Test mode: `players[i].skill` and `skillHud` in `snapshot()`; the effect kinds `zip`, `bulwark` and `overclock` in `effects.started`, and the sound keys are now 21 (#208, #209).
- Spec 028 (`specs/028-opening-first/`): plan, tasks and contracts of the opening-first flow. The opening and the title screen are two phases of one scene (`OpeningScene`), and the atlases load through a helper shared with the select. `snapshot().titleScreen` shows the title screen as drawn (size, `name` and `prompt` rectangles, `version`, `links` with their addresses and touch rectangles), null when it is not shown. `?debug=1&opening=1` follows the new start and plain `?debug=1` opens on the select (#203, #204).
- README and `CLAUDE.md` describe the new start of the page, the skills (how to play, controls, a table of the three skills with their numbers) and the new test-mode fields; the README Roadmap moves both features to Done (#204, #210).

## v0.23.0

Co-op players can now talk with quick chat: a button and eight preset messages, in a run and on the room screen. Each message shows as a short bubble over the sender's hero.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Quick chat

- In a co-op room there is a chat button (56 px). Press T or tap it to open a list of eight messages: "Help!", "Revive me!", "Follow me!", "Wait for me!", "Ready!", "Nice!", "Thanks!" and "Good game!". Pick one with the keys 1 to 8, or with the arrow keys and Enter; tap a message on a touch screen. Escape, or a press or tap anywhere else, closes the list (#171, #198, #200).
- A sent message shows for 3 seconds as a bubble such as "P1: Help!" over the sender's hero, on every player's screen, the sender's included. A new message from the same player replaces their bubble. If a hero is off screen, the bubble sits at the screen edge on the side of that hero, clear of the timer, the pause button and the chat button (#198).
- You can send one message a second; the list only offers the eight presets, so no free text travels and nobody can type anything (#196, #198).
- In a run, the arrow keys move the list's highlight instead of your hero while it is open. A touch on the button or the list never starts the joystick; a touch elsewhere closes the list and steers. The button is hidden while a level-up offer, the pause screen or the friend's offer is up (#198).
- On the room screen the button sits beside the room code and the list opens over the hero cards. While it is open, A, D and Space neither pick a hero nor start the run, and Escape closes the list instead of leaving the room. A bubble shows at the top of the card of the hero its sender picked (above the status line when they have not picked) and does not carry over into the run (#200).
- Chat is view and network only: it never enters the lockstep session or the run state, so runs and state hashes are the same with and without chat, and no file under `src/core/` or `relay/` changed. Reduce effects does not change chat, and there is no option to turn it off (#196, #198, #200).
- Single-player runs have no chat button and T does nothing (#198).

### Known limits

- Mixed versions: pages pair in a room by game version, and a PR preview and the production site have shared the version 0.22.0 until this release. A chat sent from a preview of this change makes a production page that does not know chat end its session with "Connection lost". It needs someone to open a preview and the production page in one room; once v0.23.0 is live both sides know chat and it does not happen. Nothing was built for it (#196, spec 027 research R13).
- Web QA played both chat PRs in Chromium only, on a computer, with two pages (keyboard and mouse, and touch emulation at 390×844, 375×548, 844×390 and 640×248). It could not check WebKit (Safari), two real phones on different networks, touch latency and feel, the frame rate or audio (#198, #200).
- Part C of the quickstart (the room screen) was not re-run together with the long hash-equality run of part B; each was run once on its own PR (#198, #200).

### Under the hood

- Spec 027 and its plan docs (`specs/027-coop-quick-chat/`) ship with the feature. Slice 1 (#196) adds the `chat` peer message with exact parsing, the send rule and bubble table (`src/net/chat.ts`) and `Coop.sendChat` and `Coop.setChatListener`; slice 2 (#198) adds `src/ui/chatInput.ts`, `chatLayout.ts` and `chatBubbleLayout.ts` and the run's wiring; slice 3 (#200) adds the room screen's chat and `src/scenes/ChatView.ts`, which draws it for both scenes.
- Test mode: `snapshot().chat` shows the chat as drawn (`open`, `highlight`, the `button` and `list` rectangles and each bubble) in a run in a room or on the room screen, else null. Unit tests cover the keys, the layouts at several sizes, the send rule and the protocol check (#198, #200).
- The README describes the quick chat in how to play and controls and moves it from Next to Done on the Roadmap; `CLAUDE.md` lists the architecture and debug fields (#200).
- Spec 028 for the opening-first title flow (#191, #195): spec only, it is not in the game yet. The opening would play when the page opens, end on a title screen and play again while it waits.
- Constitution 1.0.2 (#197): principle I (Simplicity) now says an attract animation that one input at any moment skips to the title screen counts as the title screen's own animation. A clarification (PATCH), no principle added or removed.

## v0.22.0

The health and experience bars now show numbers: your health out of its maximum and the experience gathered out of what the next level needs. The bars are a little bigger to make room for them.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Numbers on the bars

- The health bar reads, for example, `450 / 600`: the health you have left out of your maximum, which includes Sturdy Frame (Dash, with 600 health, starts a run with Sturdy Frame at level 1 at `620 / 620`; Brick has 900 and Orbit 700 before Sturdy Frame). Health is shown rounded up, and a downed hero shows `0 / max` (#170, #193).
- The experience bar reads, for example, `3 / 9`: the experience you have gathered (whole numbers, rounded down) out of what the next level needs. It starts at `0 / 5`, goes to `0 / 9` after the first level-up (#170, #193).
- The numbers are bold, near-white with a dark outline, centred in their bars and drawn above the fill. When a hit flashes the health bar white, the number stays readable. In a co-op run the bars show the local player (#170, #193).
- The bars are taller to fit them: health 16 px (was 12) and experience 14 px (was 8). The level label and the build slots below them moved 10 px down. The timer and the pause button did not move; the boss name and health bar on narrow screens and the pause screen's labels moved with the HUD so nothing overlaps (#170, #189).
- Nothing changes in the game's rules: no file under `src/core/` changed, so runs and state hashes are the same as in v0.21.0. (#189, #193).

### Known limits

- Web QA played both changes in Chromium only, on a computer at 1280×720 with keyboard and at 390×844 and 844×390 with touch emulation (the review of #193 also used 375×548 and 640×280). It could not check WebKit (Safari), a real phone (feel and GPU) or the frame rate (#189, #193).
- Not checked, and a change from v0.21.0: on landscape screens about 248 to 277 px tall (268 to 277 px at 640 to 667 px wide, 248 to 257 px at 740 px and wider) the taller HUD makes the pause screen lose its side-by-side arrangement, which v0.21.0 kept there, and fall back to the centred one, where the hint can cross the hero and the build list can show no rows. The review of #189 measured this; Web QA did not look at it (about 640×272) and it is recorded in the spec 026 plan, not fixed here. A boss run on a real device and game over and restart with the new bars were not checked either (#189, #193).
- The dark outline of the numbers reaches about 2 px into the gaps between the bars; QA did not measure it (#193).

### Under the hood

- Spec 026 and its plan docs (`specs/026-hud-bar-numbers/`) ship with the feature. `src/ui/hudLayout.ts` holds the new sizes and exports `HEALTH_TEXT_SIZE`, `XP_TEXT_SIZE`, `LEVEL_BOTTOM` and `SLOTS_BOTTOM`, which the boss HUD and pause layouts now use instead of hard-coded numbers; `src/ui/text.ts` formats the numbers; `GameScene` draws them (#189, #193).
- Test mode: `snapshot().hudBars` gives each bar's drawn `text`, `fontSize` and `bar` rectangle, only while scene `game` is on top, and `run.players[i].maxHealth` gives the maximum health with Sturdy Frame. Unit tests cover the format, the layouts at five sizes and the new snapshot fields (#189, #193).
- The README says what the two numbers mean and moves the feature from Next to Done on the Roadmap; `CLAUDE.md` lists the new debug fields and contract (#193).
- Spec for a co-op quick chat with eight preset messages (spec 027, #171, #190): spec only, it is not in the game yet.
- The README Roadmap adds the opening-first title flow (#191): the opening plays when the page opens, ends on a title screen and plays again while it waits. Docs only, it is not in the game yet (#192).

## v0.21.0

The title screen now has an animated opening: leave the character select alone for 15 seconds and a short trailer plays over it, with its own music.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### The opening

- After 15 seconds without input on the character select, a 29-second opening plays: ten shots (the horde, a burst, Dash, Brick, Orbit, the three heroes side by side, a chase, Pulse and Orbit clearing the horde, the three bosses rising with their "BOSS · …" banners and dashed warnings, and the logo with the three heroes under it and the prompt "Tap or press a key to play"). Every character is drawn at a whole multiple of its pixel-art size and the shots fit phone and desktop screens, in portrait and landscape (#132, #185, #186, #187).
- Any key press, tap or click ends it at once and the select comes back as it was: the highlighted hero is kept, nothing is muted by the press, and no run starts. The next input then works as usual. Hiding the page (switching tab or locking the phone) also ends it. The opening starts again after another 15 seconds of idle (#132, #185, #186, #187).
- The opening has a theme whose cuts follow its beat. Browsers only allow sound after you have touched the page, so the music is silent until your first key or tap and the first opening of a fresh page is silent; after that the opening plays it. The Options volume and mute apply, a skip fades the music out over half a second, and if the theme cannot load the opening just stays silent (#132, #187).
- Reduce effects turns off the opening's flashes and the logo's camera shake (#132, #186).
- On portrait phones the bosses are drawn larger (about a third of the screen height) and the logo's shadow is no longer cut off (#187).

### Known limits

- Web QA played the opening in Chromium only, on a computer, at 1280×720 with keyboard and at phone sizes with touch emulation. It could not check WebKit (Safari), a real phone (feel, GPU, frame rate: the 4× CPU throttling run in Chromium kept a median of 16.7 ms per frame), or how the music sounds: it was checked only through the game's own status (`playing`, `fading`, `off`), not by ear (#186, #187).
- Autoplay rules of real browsers were not checked either; the first opening being silent is the design, and the hidden page was simulated with a `visibilitychange` event, not a real tab switch or phone lock (#187).
- Not run in #187's Web QA: Options open over the select and the case of a pointer that keeps moving (the latter was checked in #186) (#186, #187).
- Known and accepted: on landscape the bottom of Anvil's and Glyph's dashed warning ellipses is cut by a few pixels, and on portrait the bosses reach about a third of the height, not the 60 % the research note aimed for (#186, #187).

### Under the hood

- The opening is view and input only: no file under `src/core/` changes, so runs and state hashes are unchanged. It adds `src/render/opening/` (shot list and hit times, poses, drawing), `src/ui/openingLayout.ts`, `src/ui/openingIdle.ts`, `src/scenes/OpeningScene.ts`, `src/audio/theme.ts` and the theme in the asset manifest (spec 025, #132, #185, #186, #187).
- Test mode: `?opening=1` with `?debug=1` starts the opening at once on the first select of the page load (without it the select never starts one in test mode), and `snapshot().opening` reports `playing`, `shot`, `time` and `music` (`silent`, `playing`, `fading`, `off`); `drawn().characters` lists the opening's characters; its flashes and shake count in `effects.started` (spec 025, #185, #186, #187).
- Unit tests pin the shot hit times and the reveal order; the select and the opening compare each press's own timestamp, so the first left click after a right click is no longer dropped (#186).
- The README, `CLAUDE.md` and `CREDITS.md` describe the opening, and the README Roadmap moves it from Next to Done (#187).
- Spec for numbers on the health and experience bars (spec 026, #170, #184): spec only, they are not in the game yet.

## v0.20.0

Anvil is no longer alone: two new bosses join it, Streak at 6:00 and Glyph at 9:00, each with its own way of attacking and its own pixel art. After Glyph the three come back in turn, tougher and quicker every round, and from the second round Anvil and Glyph show two attacks at once.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Streak and Glyph

- The bosses now come in order every three minutes: Anvil at 3:00, Streak at 6:00 and Glyph at 9:00, each announced as before by the alarm, the "BOSS · …" banner, the pulsing screen edge and the arrow to it while it is out of view (#83, #177, #178).
- Streak is a sharp orange shard that circles you at a distance. It marks a zigzag path of three lines through where you stand, streaks along it in half a second and leaves the path burning for about two and a half seconds: the burn hurts heroes who stand in it and defeats the enemies that wander in, and those kills drop gems and count as yours. Step off the marked path before it lands and stay off the burn (#83, #177).
- Glyph is a floating violet prism that keeps 200 to 260 units away from its target and never touches you, so you must close in or use weapons that reach far (Bolt, Tagalong, Hopwire or Stamper) to hurt it. It alternates Runes, four circles around you with gaps between them, and Beam, a lane fired from its eye through you; four rune tiles orbit it and fly to the circles while they warn. In co-op it keeps chasing the same hero unless another one is clearly nearer (#83, #178, #182).
- As with Anvil, every attack is first marked on the ground with its exact area and a rising warning sound, and lands when the fill reaches the edge; Streak's and Glyph's warnings and impacts have their own sounds, and Streak's dash leaves an orange trail with fading afterimages (#83, #179).
- Each defeated boss drops a gold chest with a "Boss chest!" offer of three cards, as Anvil's does, and counts on the results screen. While a boss lives, fewer regular enemies arrive and no later boss comes, so a Glyph your build cannot reach stays until you defeat it (#83, #177, #178, #182).

### Stronger return rounds

- After Glyph the three come back: Anvil at 12:00, Streak at 15:00, Glyph at 18:00 and so on. Each round a boss has more health (two and a half times its first-round health in round 2, four times in round 3, and so on) and rests less between attacks (two seconds in round 1, down to one second) (#83, #177).
- From the second round Anvil and Glyph repeat their two attacks and then both together: Charge with Slam, and Runes with Beam. Both areas appear at the same moment, warn as long as a single attack and land together, always leaving a place you can reach in time; each hits on its own. Streak and the first round never pair (#83, #179).
- In co-op a boss's health grows with the number of living heroes, as Anvil's already did (#83, #177).
- Streak and Glyph were tuned with the balance lab so that the standard bot defeats a 6:00 Streak in about 14 to 38 seconds and a 9:00 Glyph in about 25 to 52 seconds, depending on the hero; the 3:00 Anvil is unchanged (#83, #182).

### Known limits

- Web QA played the bosses in Chromium on a computer with test aids (`?boss=`, stepping). It could not check WebKit (Safari), how the effects and afterimages look on a real phone GPU, how the new sounds actually sound (only that they start), Glyph's target rule in co-op (it needs two heroes; unit tests cover it), or how long a fight lasts unaided in the browser: fight times come from the balance lab (#177, #178, #179, #182).

### Under the hood

- Boss kinds, per-kind health and growth, the round schedule, Streak's path and burn, Glyph's distance keeping, the pair attacks and Glyph's retarget rule (`GLYPH_RETARGET` 40) are core rules (`src/core/bosses.ts`, `src/core/balance.ts`: base health Anvil 90, Streak 75, Glyph 160, growth 1.5 per round); burns travel in the co-op state codec, and ordinary runs keep their old state hashes (spec 024, #83, #177, #178, #179, #182).
- The pixel art for Streak and Glyph, with Glyph's rune tile drawn pixel by pixel in code, is a second row of the bosses atlas (`src/assets/sprites/bosses.png`); Anvil's row is unchanged and `CREDITS.md` records the art's origin (#126, #167).
- Test mode adds `?boss=<kind>[:<round>]` (`anvil`, `streak` or `glyph`, round 1 to 9, at 0:10), each boss's `kind` and `round`, Streak's `burns`, the path warnings, `drawn().runes`, four sound keys (18 in all) and the `streakDash` effect (spec 024, #177, #178, #179).
- The balance lab reports Streak and Glyph fight medians in its Bosses table and checks them against a boss target; its standard bot no longer walks back into burning paths. `pnpm balance` passes the band and the spread again (spread 0.63 → 0.94) (spec 024, #182).
- The README explains Streak, Glyph and the return rounds; the Roadmap adds the HUD numbers (#170), quick chat (#171), difficulty (#172) and hero skills (#180) to Next (#174, #181, #182).
- Spec for bosses part 2 (spec 024, #83, #173), and spec for an animated opening on the title screen (spec 025, #132, #176): spec only, the opening is not in the game yet.

## v0.19.0

Co-op comes to the public site: this release puts the co-op relay online, so **Play with a friend now shows on the public site** and two to four players on their own devices and networks can play the same run together. Co-op also grows up: a downed hero can be revived by a friend, a room takes up to four players, enemy waves grow with the number of living heroes, and a player whose connection drops or who reloads the page gets back into the same run. The relay goes live with this release for the first time, so co-op over the internet has not been played on real devices before it.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### Co-op on the public site

- On the character select, press F or Play with a friend, then Create room and share the four-letter code or the copied link; friends join from any browser that opens the public site. Single-player plays exactly as before (#156, #163).
- The relay is a tiny server that only forwards the players' inputs and keeps nothing: no logs, no stored messages, addresses or room codes. It accepts pages from the public site and its pull request previews only, and holds at most 25 rooms and 100 connections at a time; normal play never reaches these limits, and a refused connection shows "Connection lost" (#156, #162).
- Your own hero now answers your input about a quarter of a second later in co-op (15 steps instead of 6), so commands have time to cross the internet before they are needed; commands travel in batches of 3 steps to keep the relay within its free allowance. Single-player runs are unchanged (#156, #161).

### What you can do in co-op

- Revive a downed friend: stand next to their hero for three seconds and they are back with half of their max health. A ring around the downed hero shows the progress on every screen, and it falls back when you walk off. The downed player sees "You are down. A friend can revive you."; the run ends when every hero is down (#6, #155).
- Play with up to four players: rooms take four seats, and each player is tagged P1 to P4 on the room cards and above their hero in the run. A fifth player trying to join sees "Room is full", and a join while the room's run is on sees "The run has already started." With more than two players the lines about others name them ("Player 3 paused", "Player 3 left") (#6, #155, #159).
- Enemy waves scale with the living heroes: about 1.5, 2 and 2.5 times as many enemies per minute with two, three and four heroes alive. The 100-enemy cap is unchanged, and single-player runs are exactly as before (#6, #155).
- The co-op results list every player with their tag, hero and level reached, one row each (#6, #155, #159).
- Rejoin after a dropped connection or a reload: the page shows "Connection lost. Rejoining…" with the seconds left and takes your seat back by itself within 60 seconds. You are back in the same run with your hero down where it fell, ready to be revived, while the others see "Player 3 lost the connection" (or "Your friend…" with two players) and then "Player 3 is back". After 60 seconds the seat is given up and the others play on; a page that comes back after the run ended sees "The run has ended." The room code stays in the page address, so a reload rejoins without the room screen (#6, #159).

### Known limits

- The deployed relay did not exist before this release: Web QA played co-op in Chromium on one computer against the local relay (`pnpm relay` and the relay Worker under `wrangler dev`). It could not check the deployed relay, real phones, real network drops (drops were simulated by closing the page's connection) or WebKit (Safari). The owner checks co-op on two phones on different networks after the release (#155, #159, #161, #162, #163).
- A few narrow rejoin races are known and left for later: a gone or left notice arriving in the ~0.1-0.2 s before the rejoin starts can end the run as out of sync, and a friend's pause during the rejoin step makes the rejoin wait until the pause ends (#159).

### Under the hood

- The release workflow (`.github/workflows/deploy.yml`, still run only when a release is published) now builds the game with `VITE_RELAY_URL=wss://blocky-survivors-relay.dudusotero.workers.dev`, deploys the relay as its own Worker `blocky-survivors-relay` (`relay/wrangler.jsonc`), then deploys the game; a failed relay deploy stops the job before the game is deployed. CI builds with the same address, so pull request previews show Play with a friend too (spec 023, #156, #163).
- The relay Worker (`relay/worker.ts`) keeps the room table of `pnpm relay` in memory in one Durable Object (SQLite backend for Workers Free, `v1` migration, nothing written to storage), checks each page's Origin, and closes a connection that sends more than 60 frames a second; observability and logs are off. `pnpm relay:worker` runs it locally at `ws://localhost:8787` (spec 023, #156, #162, #163).
- The lockstep session sends commands in batches of 3 steps with an input delay of 15 (`src/net/session.ts`); pause, Leave and the end of a run send the unsent commands first, so runs stay identical on every screen (spec 023, #156, #161).
- Reviving, the revive ring and wave scaling are core rules (`src/core/revive.ts`, `REVIVE_TICKS` 180, `REVIVE_HEALTH_SHARE` 0.5); `pnpm balance` reports are byte-identical to v0.18.0, so single-player balance is unchanged (spec 022, #6, #155, #159).
- The relay decides when a player is gone (5 s without a frame or a closed connection), holds their seat for 60 s and forwards a run state (up to 256 KB, never kept) from a present player to the rejoining one; `src/net/stateCodec.ts` carries the run state as text, and the rejoined page must report the same state hash as the others (spec 022, #6, #155, #159).
- Test mode adds each player's `revive` and `away`, the room's player `status`, `rejoin`, `drawn().reviveRings` and `tags`, `__blocky.dropConnection()` and the host's `?down=` flag; `snapshot().room.inputDelay` is now 15 (specs 022 and 023, #155, #159, #161).
- The README explains reviving, four players and rejoining, and co-op on the public site; both features move to Done in the Roadmap (#6, #156, #157, #159, #163).
- Spec for co-op on the public site (spec 023, #156, #158).

## v0.18.0

Online co-op is here for two players: create a room, share its code or link, and play the same run together, each on your own screen. **Co-op needs a relay, a tiny server that forwards the players' inputs, and it is not deployed yet, so co-op is not playable on the public site in this release.** It works only on a page served from `localhost` with the local relay (`pnpm relay`) running; on the public site the Play with a friend button does not show, and the F key and `?room=` links do nothing, so single-player plays exactly as before.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do (with a local relay)

- On the character select, press F or Play with a friend, then Create room: the room screen shows a four-letter code and a Copy link button. Your friend presses Play with a friend and types the code (a pasted code or room link works too), or simply opens the copied link. Each of you picks a hero (you may both pick the same one), marked You or Friend on both screens, and the host presses Start (Enter) (#5, #152, #153).
- Both of you play in the same world: each screen follows its own hero and its HUD shows its own health, experience and build, and both see the same enemies, gems and bosses. A gem either of you collects gives experience to both (#5, #151, #152).
- At a level-up each of you chooses from your own cards, and the run waits until both have chosen ("Waiting for your friend to choose…"); "Waiting for your friend…" shows if the friend's inputs stop arriving for a moment (#5, #152).
- Pausing (P, Esc, the pause button, or a phone hiding the page) pauses the run on both screens; your friend sees "Your friend paused" with Leave, and the run goes on once whoever paused resumes (#5, #153).
- A hero whose health runs out is down: it stays where it fell, faded and without weapons, and its player watches the friend play on ("You are down. Watching your friend."). The run ends when both are down (#5, #153).
- In a room, Give up becomes Leave (Q, then Y on "Leave this run?"): you return to the character select and your friend plays on alone and sees "Your friend left", as they do when your connection drops (#5, #151, #153).
- The co-op results show the time, enemies, bosses and each player's hero and level, with Back to room and Leave room; co-op runs keep no best time. The host can start again once the friend is back in the room (#5, #153).
- The two games check every second that they are still identical; if they ever drift apart, the run ends on both screens with "Your games drifted apart, so the run ended." and Back to room or Leave room (#5, #151, #153).

### Under the hood

- Co-op is deterministic lockstep: both browsers run the same simulation and only player inputs travel. `src/net/` holds the wire protocol with strict message checks, the lockstep session (input delay of 6 steps, shared pause, gone friend, state hash check every 60 ticks), the room service and the only WebSocket user; the core adds shared experience and a one-player give-up, which change nothing with one player (spec 021, #5, #151, #152, #153).
- To try co-op on one computer: run `pnpm relay` (the local relay at `ws://localhost:8787`, loopback only, nothing logged or stored) next to `pnpm dev` or `pnpm preview`, and open the game in two browser windows. Deploying the relay is owner-gated and not part of this release (#5, #151, #153).
- Test mode adds `snapshot().room`, `roomScreen` and the `friendPaused` pause screen; in a room `pause()`, `resume()` and `step()` change nothing (spec 021, #152, #153).
- The README explains how to play with a friend and moves online co-op ahead of the bosses in the Roadmap, then to Done (#147, #153).
- Spec Kit is upgraded to v1.5.0 (#148).
- Specs for online co-op (spec 021, #149) and for the next co-op step, reviving a downed friend, up to four players and rejoining (#6, #150).

## v0.17.0

Pulse now shows when it grows: picking Wide Grid or a Pulse level that widens its area plays a short moment where the edge expands to the new size and glows brighter, so you can see the pick pay off.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can see

- When your Pulse or Plateshock area grows, a bright copy of its edge expands from the old size to the new one, then the edge glows brighter for half a second and fades back to its faint glow. It plays for a Wide Grid pick or level while Pulse or Plateshock is held and for Pulse's levels 3, 5 and 7, and never when the size stays the same; Plateshock's moment follows its double plated edge (#128, #145).
- With Reduce effects on, the moment keeps only the brighter edge (#128, #145).
- This is a view-only effect: weapons, passives, enemies, heroes and bosses are unchanged, and runs play exactly as before (#128, #145).

### Under the hood

- The growth moment lives in the effects engine (`src/render/effects/growth.ts`) with no change under `src/core/`; unit tests cover its start rule and the moment through a real effects engine, under Reduce effects too, and test mode adds `snapshot().effects.started.pulseGrowth` (spec 020, #128, #145).
- The README describes the growth moment and moves it to Done in the Roadmap (#128, #145).

## v0.16.0

The first boss is here: every three minutes Anvil, a huge iron block, comes for you. An alarm and an arrow tell you where it comes from, every attack is marked in red on the ground before it lands so you can step out of it, and defeating it drops a gold chest with an extra offer of three cards.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you meet

- A boss arrives at 3:00, 6:00 and every three minutes after. Five seconds ahead an alarm sounds (two falling tones), a "BOSS · ANVIL" banner shows and the screen edge it comes from pulses; while it is out of view an arrow at the screen edge points to it (#82, #137, #140).
- **Anvil** walks after the nearest hero and hits hard on contact. While it lives, its magenta health bar shows at the top of the screen and regular enemies arrive half as often (#82, #137, #140).
- Between walks Anvil attacks, alternating **Charge** (a rush along a lane as wide as its body) and **Slam** (a shockwave in a circle around itself). Before a Charge it shakes and its eyes glow; before a Slam it rises (#82, #137, #140).
- Every attack is marked first: its exact area appears on the ground as a pulsing red outline that fills up over about a second, with a rising warning sound, and lands with a thud, a red burst and a small camera shake when the fill reaches the edge. Step out of the red in time. Attacks also hurt regular enemies caught in them, and a boss defeated during a warning cancels the attack (#82, #137, #140).
- Each later Anvil arrives with 50% more of its first health per cycle and pauses less between attacks. Its health also grows with the number of living heroes, ready for co-op (#82, #137, #143).

### What you can do

- Defeat Anvil and it drops a gold chest where it fell. Walk over it for an extra offer of three cards headed "Boss chest!", where a ready fusion comes first; the auto-pick Breather setting applies to it as well (#82, #139).
- The results screen counts the bosses you defeated in a new "Bosses defeated" row (#82, #139).

### What you can see and hear

- Red is now kept for danger: Pulse's area and wave are warm orange, and Crosscut's bars steel blue (#82, #140).
- Three new sounds: the boss alarm, the rising attack warning and the attack impact (#82, #140).

### Balance

- Anvil's base health was tuned from 600 to 90 so a fight lasts well under a minute (median 3:00 defeat in the lab: Dash 38 s, Brick 44 s, Orbit 35 s); with 600 it took about three to four minutes, and the halved enemy arrivals during that long fight held back experience and levels. Weapons, passives, regular enemies and heroes are unchanged (#82, #143).

### Under the hood

- The boss system is deterministic core logic (`src/core/bosses.ts`): Anvil is an enemy with a boss record, so weapons, targeting and hit flash work on it unchanged. Test mode adds `?boss=anvil` (first boss at 0:10) and boss, warning, chest and HUD fields in `snapshot()` (spec 019, #82, #137, #139, #140, #143).
- The balance lab adds a Bosses table and a `Boss targets` line to its report, and the standard bot dodges warnings and picks up chests; CI checks the boss fight length per hero (spec 019, #82, #143).
- The opening theme music for the coming animated opening (#132) is in the repo; nothing plays it yet (#131, #138).
- A weekly Audit workflow runs `pnpm audit --audit-level high` on the lockfile every Monday and after lockfile changes on main, and `CLAUDE.md` notes the repository's CodeQL and Dependabot alert settings (#141, #142).
- The README explains bosses in How to play and moves bosses part 1 to Done in the Roadmap (#82, #143).

## v0.15.0

Weapons can now fuse: take a weapon to level 8 while its partner passive is in your build, and a gold FUSION card turns it into a stronger fused form with its own look and a new trick. All nine weapons have one, and the pause screen shows which passive each weapon needs.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Each weapon has a partner passive. When a weapon is at level 8 and its partner is in your build at any level, a level-up can offer a gold **FUSION** card naming the pair; taking it (key, click or tap, like any card) replaces the weapon with its fused form in the same slot, and the passive stays (#46, #122).
- The nine fused forms, each with its own colours and shapes (#46, #122, #123, #125):
  - **Rivetstorm** (Bolt + Tight Spring): 9 rivets that pierce up to 3 enemies, 20% damage past the first.
  - **Plateshock** (Pulse + Thick Plating): a steel-blue plated area where every third pulse hits three times as hard.
  - **Lodestar** (Satellites + Gem Pull): a second, outer ring of magnet blocks turning the other way.
  - **Forkwire** (Hopwire + Self Repair): the spark forks to the two nearest enemies at each jump.
  - **Quakeblock** (Stamper + Sturdy Frame): full damage where the block lands and a wider cracked square around it dealing 45% damage.
  - **Scatterskim** (Skimmer + Wide Grid): a tile at the end of its reach splits into 3 shards flying back in a fan.
  - **Crosscut** (Swath + Hard Edge): 4 crimson bars around you, plus one per Spare Parts level, up to 6.
  - **Cinderpath** (Emberstep + Quick Step): blue-white tiles that burn more often, and an enemy burnt to defeat leaves a new tile where it stood.
  - **Entourage** (Tagalong + Spare Parts): 3 gold drones, plus one per Spare Parts level up to 5, whose shots splash enemies next to the target.
- The pause screen lists each weapon's partner passive next to it, highlighted when you hold it, and a full build of 6 weapons and 6 passives fits on every phone size, landscape or portrait (#46, #123, #125, #130).

### Balance

- Each fused form deals about 1.5 to 1.75 times the damage per second of its level 8 weapon in its role, and the nine stay close to each other in a crowd. Base weapons, passives, enemies and heroes are unchanged, and the per-hero balance report is identical to v0.14.0 (#46, #130).

### Under the hood

- Fusion is deterministic core logic (`src/core/fusions.ts`); a fusion card is an ordinary card choice through the existing input commands, and runs with no ready fusion draw offers exactly as before. The balance lab reports a "Fused forms" bench and checks the fusion targets (spec 018, #116, #122, #123, #125, #130).
- Test mode lists the weapon keys on screen in `drawn().weaponKeys`, each weapon's partner in `snapshot().pause.rows`, and `?build=` accepts fused forms (#122, #123).
- The license and package.json name Eduardo Sotero as copyright holder and package author (#124).
- Pixel art sprites for the first boss, Anvil, are in the repo, ready for the bosses feature; Anvil is not playable yet (#81, #127).
- The README Roadmap adds Pulse's growing area (#128) and the opening (#132) to Next (#129, #133), and moves fusions to Done (#130).
- Specs written: weapon fusions (spec 018, #116) and bosses part 1, the boss system and Anvil (spec 019, #82, #134).

## v0.14.0

The powers now shine: the arena is a little darker, each hero walks in a pool of its own coloured light, every weapon lights up the floor with its own glow and sparks, defeated enemies shatter, gems glow, and a beam of light marks every level-up; a new Reduce effects switch in Options tones it down. Experience gems no longer vanish: gems left on the ground join into bigger gems worth more, so a crowded floor turns into a few medium and large gems instead of losing experience at the cap. On touch screens the joystick now starts under your thumb wherever it lands, on either side of the screen.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can see

- The field is drawn a little darker, and each hero walks in a soft pool of its own colour (Dash cyan, Brick red-orange, Orbit gold) that lights the floor around it and the enemies near it; the HUD and every menu and overlay stay unlit (#77, #114).
- Every weapon has its own light and particles (#77, #117):
  - Bolt: a glowing white-cyan dart with a short trail, a muzzle flash on the hero and square sparks where it hits.
  - Pulse: a square shockwave runs out to the area's edge, the floor grid inside lights up with a warm flash, and the edge glows faintly between pulses.
  - Satellites: gold halos, short afterimage trails and shimmering tethers.
  - Hopwire: flickering jagged arcs with sparks at each hit.
  - Stamper: the shadow grows as the block falls, then an impact flash, a ring of square dust and a small camera shake.
  - Skimmer: spinning tiles with a motion trail and a soft glow.
  - Swath: a bright sweep that fades back from its leading edge, with sparks on the enemies it hit.
  - Emberstep: flickering tiles, rising embers, a warm light at the newest tile and a flare on each burn.
  - Tagalong: blinking drones and a thin glowing tracer with sparks for each shot.
- A defeated enemy breaks into spinning square fragments in its own colours; the Slab breaks into more and larger ones (#77, #118).
- Every gem has a soft glow that pulses slowly, stronger for merged gems, and a gem flying to a hero leaves a short streak (#77, #118).
- A level-up sends a vertical beam of light and a spreading square ring through the hero; with an offer on screen the beam waits and plays once you choose (#77, #118).
- The enemy hit flash is a bright white that fades over a tenth of a second, and the hero's red hurt tint is full red again (#77, #118).
- Gems that wait on the ground for 5 seconds join nearby resting gems into one gem worth the sum of their experience; picking it up gives all of it at once (#89, #109).
- No experience is ever lost: when the floor already holds 200 gems, a new drop makes the oldest resting gem join its nearest neighbour instead of deleting a gem (#89, #109).
- Gems come in three sizes: small (worth 1), medium (2 to 9) and large (10 or more), in lighter greens that never look like a weapon (#89, #110).
- When gems join, each absorbed gem slides into the one that remains over a fifth of a second while that gem pulses (#89, #110).

### What you can do

- Options has a new **Reduce effects** switch between Mute and Back (keyboard, click or tap). While it is on, no camera shake and no light flash start and particle bursts are much smaller; the shapes, trails, shockwaves, arcs and beams stay. The setting is kept in the browser (#77, #119).
- On a phone or tablet, the touch joystick appears wherever your first finger lands on the game screen, on the left or the right, instead of only on the left half, so left-handed and right-handed players both get it under their thumb (#102, #113).

### Balance

- Pulse level 2 and level 3 damage goes from 0.21 to 0.2075, which keeps Brick inside the spec 008 balance band with merging gems (its cap share would otherwise rise from 65% to 80%); level 3 still raises only the area (#109).

### Under the hood

- Light and glow are view only: a new effects engine in `src/render/effects/` reads the run state and each step's events after every tick and draws additive blocky shapes, particles, trails and lights within fixed caps (particles 256, 64 under Reduce effects; trails 64; lights 12), with its own view-only random numbers. No file under `src/core/` changed, and the state hash is the same with effects on, with Reduce effects on and before the feature (spec 017, #114, #117, #118, #119, #120).
- Lighting is a hybrid: Phaser point lights light only the heroes and enemies, and each light lays an additive glow on an unlit floor, because per-pixel lighting of the whole floor doubled the frame time on phones. With every effect on, the frame-rate target of spec 012 is still met (median 16.7 ms at 390×844 with 4× CPU throttling, no frame above 50 ms) (#114, #120).
- The Reduce effects setting is saved in `localStorage['blocky-survivors.effects']` (`{"reduce":false}`), separate from the best times and the sound settings; a missing, damaged or blocked entry reads as off (#119).
- Test mode shows `snapshot().effects` (`reduce`, live, peak and cap counts of particles, trails and lights, and how many of each effect kind started), present before any run (#114, #117, #118, #119).
- Each gem in the run state has a `value` and a `waited` counter, merges run every 30 ticks in id order and the step's merge records are kept in `merges`; all of it is deterministic and in the state hash. The slide and pulse are view only (spec 015, #109, #110).
- Test mode shows `gemList` (each gem's id, position, value, waited and flying) and the last step's `merges` in `snapshot().run` (#109).
- Test mode shows the touch joystick as drawn in `snapshot().joystick` (base and knob centres in CSS px) while it is on screen; the joystick is view and input only, so the run state and its hash are unchanged (spec 016, #106, #113).
- Constitution principle VII now lets the joystick start anywhere on the screen (v1.0.1, #107).
- Spec 017 for light and glow on the powers is written and built (#112, #114, #117, #118, #119, #120).
- The README explains merging gems, the joystick anywhere on the screen, the new look and Reduce effects, and moves all three from Next to Done in the Roadmap (#110, #113, #120); its Roadmap also moves fusions (#46) ahead of the bosses in Next (#115).

## v0.13.0

Late in a long run, once every item is at its top level, a level-up that offers only Breather no longer has to stop the game each time: tick one box and Breather is taken for you for the rest of the run.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- When a level-up offers only Breather, the level-up screen shows an "Auto-pick Breather from now on" checkbox under the card. Tick it (tap or click the box, or press B) and take Breather: every later Breather-only level-up of that run heals your hero at once and play goes on without a screen (#72, #104).
- You still see and hear each auto-picked level-up: the HUD level goes up, the health bar shows the heal, and the level-up sound plays together with the upgrade-chosen sound, as when you take Breather by hand (#72, #104).
- Level-ups that offer any item card are unchanged and always wait for your choice (#72, #104).
- The setting lasts one run: Restart and Change hero start with the box unticked, and nothing new is saved in the browser (#72, #104).

### Under the hood

- Each player in the run state has an `autoBreather` flag, set by an input command and included in the state hash; an auto-picked Breather goes through the same path as choosing it by hand and does not touch the RNG, so a run with the box ticked ends in the same state as one taking Breather by hand each time (spec 014, #104).
- Test mode shows `autoBreather` on each player and the checkbox's touch rectangle in `offerScreen`, and `step(ticks)` no longer stops at an auto-picked level-up (#104).
- Spec 015 for merging gems (#89) is written, not built yet (#101).
- The README Roadmap moves the auto-pick Breather checkbox to Done and adds the touch joystick on either side of the screen (#102) to Next (#103, #104).

## v0.12.0

Blocky Survivors gets its pixel art: heroes and enemies are now animated pixel-art characters, and every weapon and passive item has its own icon on the level-up cards and in the build slots.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can see

- Dash, Brick and Orbit, and the Cubes, Chips and Slabs they face, are drawn as pixel-art characters that walk when they move and idle when they stand, face the way they are going (enemies face the nearest hero), stand on shadows and overlap front to back by where their feet are (#76, #96).
- Hits read at a glance: an enemy flashes white when it loses health, your hero turns red and fades back, and the health bar flashes white (#76, #97).
- Each weapon and passive item has a pixel-art icon, shown on the level-up cards beside its name and level and in the build slots of the HUD; the slots hide while level-up cards are shown, so the cards never cover them on short landscape screens (#76, #98).
- The character select shows each hero's idle animation on its card instead of a spinning shape (#76, #96, #98).
- The pause screen and the give-up confirmation show your hero's art clear of the buttons and the build list at every screen size (#76, #98).

### Under the hood

- The art is drawn only by the renderer: no game rule, `snapshot()` field or state hash changes. The world draws in ground, character and air layers, and weapons now draw over every hero and enemy (spec 013, #96).
- Test mode gains `window.__blocky.drawn()`, listing the characters, icons and health bar flash the scene on top draws (#96, #97, #98).
- The README shows a new title card, the heroes' look and the enemy descriptions, and the Roadmap moves the pixel art to Done (#98).
- Spec 014 for the auto-pick Breather checkbox (#72) is written, not built yet (#95).

## v0.11.0

Three more weapons for every hero's build: a wide swipe, burning footsteps and drones that zap the toughest enemy. Chips are a little faster, so even the fastest hero can no longer outrun them without Quick Step.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Take **Swath** from the level-up cards: a wide swipe ahead of your hero, along the way it faces, hits every enemy in it once. Spare Parts adds up to two more swipes. It levels up to 8 (#45, #88).
- Take **Emberstep**: your steps leave burning tiles that hurt enemies standing on them for a while. It levels up to 8 (#45, #91).
- Take **Tagalong**: drones fly beside your hero and zap the toughest enemy in range, up to four drones. It levels up to 8 (#45, #92).
- Any hero can take all three, and the passive items apply to them: Spare Parts adds swipes and drones and makes embers last longer, and Wide Grid makes areas and ranges bigger.

### What changed

- Chips are a little faster (speed 3.3, up from 3), now faster than every hero at base speed, so runs stay hard with nine weapons in the offer pool (#93).
- Spare Parts and Wide Grid describe what they do for every weapon: Spare Parts reads "More of every weapon; longer embers." and Wide Grid "Bigger areas and ranges for every weapon." (#88, #91, #92).
- The pulse sound plays at most once per 0.1 s, so Pulse and Emberstep together do not crowd the sound (#91).
- Gems lying on Emberstep's burning tiles stay green instead of turning orange, and Tagalong's icon is pink like its tracers, so it is easy to tell apart from Bolt's in the build slots (#93).

### Under the hood

- Weapon foundations for spec 012: weapon slots gain swipe, ember and volley state, and the damage bench checks every single-target weapon (#88).
- The balance lab covers all nine weapons and the full band is restored with the Chip speed change; `BAND_SEEDS` re-picked (#93). The README lists the new weapons and the Roadmap moves the feature to Done (#93); the Roadmap also adds merging gems (#90).

## v0.10.0

Three new weapons for every hero's build, and your hero now remembers which way it is facing. Runs are harder: Chips are faster, hit harder and show up more.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Take **Hopwire** from the level-up cards: a spark hits the nearest enemy and chains on from each defeated enemy's spot, up to 14 hits. It levels up to 8 (#44, #73).
- Take **Stamper**: blocks fall on enemies in view and hit everything under them when they land. It levels up to 8 (#44, #74).
- Take **Skimmer**: tiles fly out in the direction you are moving, turn and come back, hitting enemies both ways. It levels up to 8 (#44, #78).
- Any hero can take all three, and the passive items apply to them: Spare Parts adds a hop, a block or a tile, and Wide Grid makes them bigger.
- Your hero keeps facing the way it last moved, and Skimmer throws along it (#78).

### What changed

- Chips now run as fast as Dash, hit for 2 instead of 0.5 and are twice as common, so runs are harder. With six weapons in the offer pool, runs had become too easy (#85).

### Under the hood

- Pixel art for the characters: a sprite atlas for Dash, Brick, Orbit, Cube, Chip and Slab, made with PixelLab, and `CREDITS.md` (#75). Pixel art icons for the weapons and passive items (#79). The game does not draw them yet; #76 will.
- Specs for the new weapons (#70, #71) and the shared weapon foundations in the core (#73). The balance lab covers all six weapons and the full band is restored (#85).
- `facing` joins the player state and the state hash, so the pinned per-hero hashes in the bench test changed (#78).
- README roadmap catches up and adds the bosses (#80, #84).

## v0.9.0

You can now give up a run from the pause screen and see your results without reloading the page.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Press **Give up** (or Q) on the pause screen. A confirmation asks "Give up this run?" with Give up and Back. Back is highlighted at first, and keys and presses are ignored for half a second so a stray press cannot end the run. Y gives up; N, Esc and P go back; the arrow keys, A and D move the highlight, and Enter or Space follow it.
- Giving up plays the game-over sound and shows the results screen headed **You gave up**. Your time counts toward your best time like any other run that ends.

### What changed

- The pause hint no longer covers the hero square on a short landscape screen such as 640x280 (#50).
- The pause buttons narrow before they wrap to a new row, so the build list still fits on small screens.

### Under the hood

- Give up a run from the pause screen (#62, spec #64): the deterministic give-up step in the core with the confirmation key mapping #67, and the pause screen, confirmation panel, results screen and layouts #68. Closes #62 and #50.
- `RunState.endReason` (`died`, `gaveUp` or `null`) joins the state hash, so the pinned per-hero hashes in the bench test changed; the simulation itself is unchanged.
- The test mode's `snapshot()` gains `run.endReason` and a top-level `pause` field (`specs/010-give-up/contracts/debug-api.md`).
- Tests that wait for a state change now go through a bounded helper that fails instead of looping forever, and CI gets job and step timeouts (#66).

## v0.8.0

Every hero now builds a loadout during a run: up to six weapons and six passive items, and any hero can pick up the other heroes' weapons.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Collect up to **six weapons and six passive items** in build slots. You start with your hero's own weapon, and any hero can take Bolt, Pulse or Satellites from the level-up cards.
- Each level-up offers three cards: a NEW weapon, a NEW passive item, or the next level of something you already hold. When you hold something that can level up, the first card is always such a level card. When fewer than three cards are left, a **Breather** card fills in and heals 5% of your health.
- Weapons grow to level 8 and passive items to level 5. Ten passive items are available: Hard Edge, Tight Spring, Wide Grid, Spare Parts, Quick Step, Sturdy Frame, Gem Pull, Thick Plating, Self Repair and Fast Learner. Passives apply to every weapon in your build.
- See your build all the time: two rows of six slots in the HUD show each item's icon and its level, or MAX. The pause screen lists your weapons and passives, and it also fits short and narrow screens.
- Offer cards show the item name, NEW or its level, and what the level changes.

### What changed

- The early game is harder than before: in the balance lab, runs now end from about 2.7 minutes, and 4 to 8 of 20 runs per hero end before 10 minutes.
- A hero standing still dies again: Orbit in about 27 seconds, Brick in about a minute, Dash in about 2 minutes 17 seconds.
- Weapons grow slowly from level 2 to 7 and jump at level 8.
- Card texts follow the new numbers, for example Sturdy Frame reads "+20 max health, and heal 20 now." and Breather reads "Heal 5% of your health".

### Known issues

- The early game is harder than before for a moving player (see above).
- Level 8 is a big power spike: Bolt goes from about 28 to 142 damage per second against one dummy, and Pulse from about 25 to 119 against 30.
- Self Repair (+0.12 health per second per level) and Thick Plating (-2% damage taken per level) are weak.
- Pulse level 2 to 3 adds no damage (only a bigger area).
- Some card lines start with a lowercase letter, such as "weapons fire more often" (Tight Spring) and "move faster" (Quick Step).

### Under the hood

- Build slots (#43): spec #58, build state, card offers and other heroes' weapons #59, passive items #60, HUD slots, pause list and the `?build=` debug flag #61, balance lab per level, tuning and polish #63.
- Spec only, no code: give up from the pause screen (#62, #50), spec #64.
- The upgrade list is replaced by build state in the core (`src/core/items.ts`, `src/core/stats.ts`); level-up choices still enter the core as input commands, and offers are drawn from the run's seeded random numbers.
- The balance lab measures every weapon at levels 1 to 8 and the passive items, and its report gains a mean time column, a spread line and a targets line. State hashes differ from v0.7.0 for the same seed and inputs.
- The test mode's `snapshot()` now includes the build, the offer cards and a per-weapon summary, and `?debug=1&build=<item:level,...>` starts every run with given items.

## v0.7.0

Brick and Orbit now play as strong as Dash: Brick's Pulse is a constant area with its own sound, and Orbit's satellites circle farther out and are joined to the hero by tethers.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Play **Brick** with a Pulse that is always there: a constant area around the hero, drawn faintly all the time and flashing on every pulse. It pulses four times a second, hits every enemy inside for a small amount of damage and pushes them back through the crowd. Wide Pulse and Heavy Pulse still make it bigger and stronger.
- Hear the Pulse: it has its own short, soft sound, and enemy hits of any weapon now play at most ten times a second, so a crowd is less noisy.
- Play **Orbit** with satellites on a far ring, with a clear gap from the hero at every satellite count. A thin tether joins each satellite to the hero and also hits enemies, so enemies pressed against Orbit are hit too.
- Dash is unchanged.

### What changed

- Orbit is retuned: satellite damage 1.25 and speed 72, with Swift Orbit and the re-hit interval adjusted. Orbit can now last as long as Dash and Brick in the balance lab runs.
- An idle Orbit may now survive up to 5 minutes before game over (spec 001 SC-003, an owner decision); an idle Dash or Brick still ends sooner.
- Brick's weapon line on the hero select reads "Pulse: an area that hurts every enemy around you", and Heavy Pulse reads "Pulse hits harder."

### Under the hood

- Balance lab and Brick and Orbit as strong as Dash (#42): spec #53, the balance lab #54, Brick's constant Pulse area, pulse sound and hit-sound gap #55, Orbit's far satellites with tethers and the full balance band #56.
- `pnpm balance` is a new dev-only tool: it plays every hero with a standard bot on seeds 1-20 and prints a Markdown report (survival time, cap share, kills and damage per minute, the balance band check and a damage bench). The same code always prints the same report, and it is never part of the production build.
- Dash's play and state hashes do not change; Brick's and Orbit's state hashes differ from those of v0.6.1 for the same seed and inputs.
- The test mode's `snapshot()` now includes a `weapon` summary per player and the minimum gap of rate-limited sound keys.
- A PR that changes balance numbers now pastes the lab's before and after tables.
- Hero weapon lines in the README are updated.

## v0.6.1

The hero select screen now fits short screens: phones turned sideways and small windows no longer cut off or overlap the hero cards, the title or the Options button.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Choose your hero on **short landscape screens** (such as 640x250, 568x320 and 640x280) and **short portrait screens** (about 375x548) with every card, the title and the Options button fully on screen.
- Nothing changes on other screens: 1280x720 and 390x844 look exactly as before.

### Known issue

- The pause screen still overlaps at 640x280 (#50).

### Under the hood

- Hero select fits short screens (#32): spec #49, layout module `src/ui/selectLayout.ts` that keeps the previous layout wherever it fits and otherwise switches to a compact landscape layout, with unit tests, #51.
- The test mode's `snapshot()` now includes `select`, the character select as drawn (screen size, highlighted hero, title, hint, and the rectangles of Options and the cards).


## v0.6.0

Enemies now take up room: they push each other and form a crowd around your hero instead of stacking on one spot, and walking through that crowd takes some effort.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Face a real **crowd**: enemies push each other apart and press against your hero without covering it, and bigger enemies move smaller ones more than the other way round.
- **Push your way through**: each enemy touching your hero on the side you move toward slows you down, but never below 40% of your speed. Enemies never push your hero, so a crowd can slow you but not stop you.
- Walk into an enemy **head-on** and it slides aside, out of your path, instead of being carried ahead of you. On an exact diagonal it may be nudged ahead or to the side instead.
- Use Brick's **Pulse** to push through the crowd: the enemies it pushes shove the ones behind them.

### What changed

- Enemies pressed against your hero still deal contact damage, as does any enemy within a hair of its body. Since enemies no longer stack, only those with room around your hero can hurt it at once.
- Orbit's satellites mostly reach only the enemies pressed against Orbit, not the rows behind them.

### Under the hood

- Collisions between enemies and crowds slowing the hero (#15): spec #39, collision module, tests and snapshot fields #40, enemies colliding and pressing against the hero #41, crowd slowdown and head-on enemies moving aside #47.
- Collision is part of the deterministic core, with a fixed order and a spatial grid so the work per tick stays bounded, ready for online co-op later.
- Positions and the crowd speed factor differ from before, so state hash values differ from those of v0.5.0 for the same seed and inputs.
- The test mode's `snapshot()` now includes each player's crowd speed factor and the enemies touching and overlapping it, and the number of overlapping enemy pairs.

## v0.5.0

Blocky Survivors now has sound: short synthesized effects play during your run, and a new Options screen sets their volume or mutes them.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- **Hear your run**: original sound effects, synthesized in your browser, play when your Bolt or Pulse fires, when an enemy is hit or defeated, when your hero takes damage or collects a gem, when you level up and choose an upgrade, when a run starts and at game over. Orbit's satellites are heard when they hit or defeat an enemy.
- Hear a crowded field without a pile-up of noise: only a few sounds of one kind play at once, and the damage sound plays one at a time.
- Set the effects **volume** and **mute** on the new **Options** screen, opened with its button or the **O** key on the character select and on the pause screen. Change the volume with the − and + buttons or Left/Right (or A/D), and hear a short sample of the new level unless muted. With the keyboard, Up/Down (or W/S) move the highlight, Enter or Space toggles mute or picks Back, and Escape returns.
- **Mute quickly** with the **M** key on any screen, or with the new **Sound** button on the pause screen.
- Find your **settings kept** on your next visit. Sound starts on at a moderate volume, and the settings are saved only in your browser's local storage; if the browser blocks it, they last until you reload the page.

### What changed

- Sound starts with your first tap, click or key press, because browsers block audio before that.
- Pausing or leaving the page stops the sounds still playing.
- The pause screen has two new buttons, Options and Sound: tapping them does not resume the run, while a tap anywhere else still does. Back from Options returns to the screen you came from, with the run still paused.
- The hints on the character select and the pause screen mention the new keys.

### Under the hood

- Sound effects and an options screen with volume and mute (#14): spec #34, game events in the core #35, sounds in the run with saved volume and mute #36, options screen #37.
- The core never plays sound: it records each step's game events in the run state, and a separate audio adapter turns them into sounds by sound keys in the asset manifest, so recorded sounds can replace the synthesized ones later. No audio files are shipped.
- The events are part of the state hash, so hash values differ from those of v0.4.0 for the same seed and inputs.
- The test mode's `snapshot()` now includes the last step's events and the sound state: volume, mute, output level and sounds started per key.

## v0.4.0

Runs now get harder minute by minute: two new enemies join the Cubes, a timer counts your run, and a results screen keeps your best time with each hero.

**Play it in the browser:** https://blocky-survivors.dudusotero.workers.dev

### What you can do

- Face two new enemies besides the purple Cubes: **Chips**, small orange squares that move twice as fast as Cubes but fall to one hit and hurt half as much to touch, and **Slabs**, big blue squares that move half as fast, have three times a Cube's health and hurt twice as much to touch.
- Survive **growing waves**: the first minute brings only Cubes, Chips join at 1:00 and Slabs at 2:00, and enemies arrive faster every minute until the tenth, which then keeps repeating. At most 100 enemies are on the field at once.
- Follow your run on the new **timer** at the top right, which stops while the game is paused or an upgrade offer is waiting.
- Check the new **results screen** when your health runs out: your hero, time survived, level reached, enemies defeated and best time, with **Restart** and **Change hero** as before.
- Beat your **best time** with each hero: a longer run (counted in whole seconds), or your first run with a hero, shows **New best**. Best times are saved only in your browser's local storage; if the browser blocks it, they last until you reload the page.

### What changed

- The results screen replaces the old game-over screen.
- Enemies now arrive following the minute-by-minute schedule, often several at a time, instead of one Cube at a time on a smooth ramp, and later minutes are busier than before. The limit of 100 now counts all enemy kinds together.
- Every weapon, passive and gem rule that applied to Cubes applies to Chips and Slabs too: each defeated enemy drops one gem worth the same.
- The character select cards for Dash and Brick now say "enemy" instead of "Cube".

### Under the hood

- Enemy variety, growing waves, run timer, results screen and best times (#4): spec #28, enemy kinds in the core #29, growing waves with Chips and Slabs #30, run timer, results screen and best times #31.
- The wave schedule and the kind of each enemy come from the core and the run's seed, and each enemy's kind is part of the state hash, ready for online co-op later.
- The test mode's `snapshot()` now counts the enemies of each kind.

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
