# Feature Specification: Opening with sound: the page opens on the title screen and the first input starts the opening

**Feature Branch**: `dudusotero/spec-213-opening-sound`

**Created**: 2026-12-12

**Status**: Draft

**Input**: GitHub issue #213, "Opening with sound: the page opens on the title screen and the first input starts the opening". The issue body is the source of truth. Browsers keep a page silent until the player's first input, and today that input also skips the opening, so almost nobody hears its music (measured in #212). This feature puts the title screen first: the first input starts the opening, with its music from the first second. It changes the flow of spec 028 (opening first, then the title screen) and the music rules of spec 025 (the opening).

## Terms

- **Title screen**: the held last frame of the opening's logo shot, as spec 028 made it: the game's name, the three heroes, a prompt, the version and the two links. **The select**: the character select (scene `title`).
- **Input**: a key press (never its auto-repeat), or a tap or click that began outside the links, where they are shown (during the opening they are hidden). **Accepted input**: an input after which the browser reports that the player has interacted with the page (`navigator.userActivation.hasBeenActive`). Only then do browsers let a page play sound. In a browser without that report every input counts as accepted, and the 5 s of FR-003 still apply.
- **The sound runs**: the page's audio context is in the state `running`. This is how the game, and the tests, know that the browser lets the page play sound now. It is not the same as being audible: a muted game's sound runs too.
- **The music is ready**: the opening's theme is downloaded and decoded.

Measured in Playwright's Chromium 159 on the production build of main (d1b50f6): Enter, Space, Tab, letters, arrows, F2 and a mouse click are accepted, and the sound runs about 0.15 s later. Esc, Shift, Control, Alt and Meta alone are not accepted, and the sound does not run. A touch is accepted when the finger lifts, never while it is down. Mouse movement is not accepted.

## The flow

| On screen | Prompt | Input | Without input | Page hidden |
|---|---|---|---|---|
| Title screen, after the page load | "Tap or press a key to start" | accepted: starts the opening (FR-002); not accepted: nothing | stays, no timer | stays |
| Title screen, the start waits for the sound or the music | the same, and after 0.5 s "Loading the music…" | the select, and the start is dropped | 5 s after the starting input at the latest, the opening starts (FR-003) | the start is dropped: back to the first row |
| The opening (29.124 s) | in its logo shot, as today | the select | at its end: the last row | at once: the last row |
| Title screen, after an opening | "Tap or press a key to play" | the select | after 15 s, the opening again if the sound runs (FR-005) | stays; the 15 s start again when the page is shown |

| Address | The page opens on |
|---|---|
| normal play, and `?debug=1&opening=1` | the title screen, first row above |
| `?debug=1` alone | the select, as today; no title screen or opening in that page load |
| `?room=<code>` with a known relay address, with any of the above | the friend menu joining that room, as today; no title screen or opening in that page load |

## Changes to earlier specs

Everything not named here stays as written.

- **Spec 028 FR-001** (the page opens on the opening): replaced by FR-001; its rule for room links stays.
- **Spec 028 FR-002** (an input during the opening shows the title screen): replaced by FR-004, since the input now shows the select. The 0.5 s fade and the rule that the input does nothing else stay.
- **Spec 028 FR-003** (the title screen): stays, also before any opening has played, except that its prompt is now one of three texts (FR-007).
- **Spec 028 FR-004** (version and links): stays whole.
- **Spec 028 FR-005** (an input on the title screen shows the select): stays for the title screen after an opening and while a start waits; on the title screen of a page load, FR-002 replaces it.
- **Spec 028 FR-006** (the 15 s loop and a hidden page): stays for the title screen after an opening, with the condition of FR-005 added. No timer runs before the first opening.
- **Spec 028 FR-007** (sound and effects): the silent first opening and the download "once the first opening has started" are replaced by FR-003 and FR-006. At most one download per page load, the Options volume and Reduce effects stay.
- **Spec 028 FR-008** (test mode): stays, with the fields of FR-008 added.
- **Spec 028 User Stories 1 and 2, SC-001, SC-002, SC-003 and SC-006**: replaced by the ones here, where they describe the flow above. User Story 4 and SC-005 (the links) stay, and their "a click elsewhere shows the select" now holds on the title screen after an opening.
- **Spec 025 FR-005** (the opening plays silently before the first input or while the theme is loading): replaced by FR-002, FR-003 and FR-006. **User Story 3**, the music part of **SC-005** and `silent` "before the first input" in **FR-008** go with it: no opening plays before the first input, and a skip no longer leads to a replay.

## Clarifications

### Session 2026-12-12

- Q: How does the game know that the browser already lets the page play sound? → A: By what the browser reports, never by a list of keys: an input counts when the browser says that the player has interacted with the page, and an opening with music starts only while the sound runs. The same rule holds whatever the volume or mute (FR-002, FR-005). (auto-answered by agent)
- Q: What does a further input do while the start waits for the music? → A: The same as during the opening: it shows the select. So the second input always leads to the select, a run stays within three inputs on any connection, and nobody has to sit through the wait (FR-003, FR-004). (auto-answered by agent)
- Q: From when do the "about 5 s" for missing music count? → A: From the input that starts the opening, however long the page has been open, since that is the only moment at which the player waits. A download that has already failed is not waited for (FR-003). (auto-answered by agent)
- Q: What does the title screen say while it waits? → A: "Loading the music…" in the prompt's place, once the opening has not started within 0.5 s of the input. A start with the music at hand takes a few tenths of a second, and the text would only flash (FR-003, FR-007). (auto-answered by agent)
- Q: What happens when the page is hidden while the start waits? → A: The start is dropped and the title screen is back to "Tap or press a key to start", because phones may stop the sound of a hidden page and the opening must not begin without the player (FR-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The first input starts the opening with its music (Priority: P1)

A player opens the game and sees the title screen with "Tap or press a key to start". Nothing moves until they press a key or tap. Then the opening plays from its beginning, and they hear its music from the first second. Pressing again takes them to the character select, and once more starts a run.

**Why this priority**: it is the feature: the opening finally has its music, and a run still starts within three inputs.

**Independent Test**: Web QA with `?debug=1&opening=1` at 1280×720 with the keyboard and at 390×844 with touch, measuring the sound that the page puts out.

**Acceptance Scenarios**:

1. **Given** `?debug=1&opening=1` at 1280×720, **When** the page opens, **Then** the title screen shows "Tap or press a key to start"; **When** 60 s pass without input, **Then** it is still there and nothing has played (issue scenario 1).
2. **Given** that title screen, **When** the player presses Enter, **Then** the opening starts and the page puts out its music from the first second; **When** they press Enter during it, **Then** the select shows with nothing picked; **When** they press Enter a third time, **Then** a run starts with the highlighted hero (issue scenario 2).
3. **Given** a phone at 390×844 with touch, **When** the player taps, **Then** the opening starts with music as the finger lifts; **When** they tap again, **Then** the select shows; **When** they tap a hero card, **Then** that hero's run starts (issue scenario 3).
4. **Given** the title screen of a page load, **When** Esc is the first key, **Then** the title screen stays as it is with nothing playing; **When** Enter follows, **Then** the opening starts with music (issue scenario 5).

---

### User Story 2 - The opening comes back with its music while nobody plays (Priority: P2)

A player watches the opening to its end and leaves the title screen alone. After 15 s the opening plays again, with music. On a phone whose sound the browser has stopped, the title screen stays instead of playing a silent opening.

**Why this priority**: it keeps the attract loop of spec 028, now always with its music.

**Independent Test**: Web QA lets an opening end at 1280×720 and waits; in a second page load it stops the page's sound first.

**Acceptance Scenarios**:

1. **Given** an opening that nobody skips, **When** it ends, **Then** the title screen shows "Tap or press a key to play"; **When** 15 s pass there without input, **Then** the opening plays again with music; **When** the player presses a key on that title screen, **Then** the select shows (issue scenario 4).
2. **Given** that title screen with the page's sound stopped by the browser, **When** 15 s pass without input, **Then** the opening does not play (issue scenario 6).

---

### User Story 3 - Nobody gets stuck, and the other ways in stay (Priority: P2)

A player who muted the game gets the same steps without sound. A player on a slow connection reads "Loading the music…" and gets the opening a moment later, without music if it takes too long. A friend with an invite link joins the room at once.

**Why this priority**: waiting for the music must never stand between a player and the game.

**Independent Test**: Web QA with mute saved, with the music's download held back or failed, with `?debug=1` alone and with a room link.

**Acceptance Scenarios**:

1. **Given** the game muted on an earlier visit, **When** the player goes through the steps of User Story 1, **Then** they work the same and the opening is silent (issue scenario 7).
2. **Given** the music not downloaded yet, **When** the player starts, **Then** the title screen says "Loading the music…" and the opening starts with music when it arrives, or without it after 5 s (issue, Constraints).
3. **Given** a `?room=<code>` link, or `?debug=1` alone, **When** the page opens, **Then** it opens as today, on the friend menu or on the select (issue scenario 8).

### Edge Cases

- A phone is locked or the player switches apps during the opening: back on the page they find the title screen with "Tap or press a key to play". If the browser has stopped the sound, the opening does not come back by itself; an input shows the select (FR-005).
- A key is held down, or the finger rests on the screen: one press takes one step only, so the press that starts the opening never skips it (FR-002, FR-004).
- A link opened before any start: the title screen stays at "Tap or press a key to start" (FR-001).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **The page opens on the title screen**: the page MUST open as the address table says. The title screen MUST show as soon as the art has loaded, with the prompt "Tap or press a key to start", and stay until an input of FR-002, however long that takes. No timer runs, nothing plays, and neither mouse movement nor a press that began on a link starts anything. The music's download MUST begin once the title screen is shown and never delay it; a page load that opens on the select or the friend menu downloads no music.
- **FR-002**: **Starting**: the first accepted input on that title screen MUST start the opening from its beginning. A key starts it when it goes down; a tap or click starts it when the finger or button is released, because phone browsers allow sound only then, and a touch that the browser cancels starts nothing. An input that is not accepted, such as Esc or Shift alone, MUST leave the title screen as it is. The starting input does nothing else: its auto-repeat, its release and the click that a browser adds after a tap never skip the opening or reach the select, and M does not change mute, as today.
- **FR-003**: **Waiting for the music**: unless FR-006 makes it silent from the start, the opening MUST start as soon as the sound runs and the music is ready, with the music from its first second and the opening's time on the music as today. If it has not started 0.5 s after the input, the prompt MUST read "Loading the music…". It MUST start without music as soon as the music turns out not to be had (FR-006), and 5 s after the input at the latest. Music that arrives after a silent start is kept for the next opening. An input while the start waits shows the select (FR-004), a link opens as today, its press changing nothing, and a page that becomes hidden, as it usually does when the link's tab opens, drops the start.
- **FR-004**: **Skipping**: an input during the opening, accepted or not, MUST end it at once and show the select as a fresh page load with `?debug=1` shows it: Dash highlighted, nothing picked, no Options open. As today it acts when the key, finger or button goes down, the music fades over 0.5 s, and the input does nothing else on the select. The same holds for an input while a start waits and on the title screen after an opening.
- **FR-005**: **The end, the replay and a hidden page**: an opening that ends by itself, or because the page became hidden, MUST leave the title screen with "Tap or press a key to play". There the opening MUST play again once 15 s have passed since the title screen was shown, the last key press, pointer press or pointer movement, or the page being shown again, and the sound runs. While the browser has stopped the sound the title screen stays, whatever the volume or mute. The game asks the browser for sound only inside an input, as today, never by itself when the 15 s end or the page is shown again. A browser without any audio support replays the opening silently. The select never starts the opening, and coming back from a run, from Options or from a room leads to the select, as today.
- **FR-006**: **When an opening is silent**: an opening MUST start without music only if the game is muted or at volume 0 (it then waits for nothing), the browser has no audio support, the download or decoding failed, the music is still missing 5 s after the starting input, or an accepted input has not made the sound run within those 5 s. A replay never waits: if the music is still missing then, it plays without it. The player's volume and mute apply as today.
- **FR-007**: **The title screen's prompts**: the prompt MUST be one of "Tap or press a key to start", "Loading the music…" and "Tap or press a key to play", all from the text module and drawn in the same place and size. With each of them the title screen MUST fit 1280×720, 390×844 and 844×390: name, prompt, version and links inside the screen, none overlapping another, the prompt at 16 px or more. Nothing else on the title screen or in the opening changes, and Reduce effects works as today.
- **FR-008**: **Test mode and what stays**: `snapshot().titleScreen` MUST gain `promptText`, the prompt as drawn, and `snapshot().sound` MUST gain `running`, whether the sound runs. `opening` keeps its four fields: `music` is `playing` from the start of an opening with music and `silent` during one without it, and while a start waits `playing` is false and `music` `off`. After a skip `music` goes from `fading` to `off` while the select is shown. Nothing under `src/core/` changes, no run exists before a hero is picked, and nothing new is saved.

### Key Entities

- **Start**: the accepted input that asked for the opening and the time since then, while the opening waits for the sound and the music. It belongs to the page and is never saved.

## Success Criteria *(mandatory)*

### How the sound is measured

Web QA measures the signal in front of `AudioContext.destination`, as #212 did. A script added before the page's own (`addInitScript`) routes every connection to the destination through an analyser, and every 100 ms writes the signal's level and `__blocky.snapshot()` to the console, where the test reads them. **Music** means a level above −60 dBFS RMS; **silence** means exactly zero, or no audio context. Until the first input of a page load the test MUST NOT call `page.evaluate()`, take a screenshot or use anything else that runs in the page, since Chrome counts that as an input and would let Esc pass. Unless a criterion says otherwise the checks run in Chromium with `?debug=1&opening=1`, a fresh browser context and the default sound settings, each once, with no console error.

### Measurable Outcomes

- **SC-001**: At 1280×720 (issue scenarios 1 and 8): within 5 s of the page load `titleScreen.promptText` is "Tap or press a key to start". In every sample of the next 60 s it is still that, `opening.playing` and `sound.running` are false and there is silence, also while the mouse moves over the screen in the 2 s that follow. A click on each link then opens its tab, and 2 s later the prompt is the same, `opening.playing` false and silence (the click may have let the sound run). With `?debug=1` alone, and with `?debug=1&opening=1&room=<code>` next to the local relay, `titleScreen` stays null and `opening.playing` false for 20 s, with `select` in the first and `roomScreen` in the second non-null. A unit test of the layout helpers checks FR-007 at the three sizes with each prompt, and Web QA takes a screenshot of "to start" and "to play" at each size after its checks.
- **SC-002**: At 1280×720 with the keyboard (issue scenario 2), 5 s or more after the page load: within 1 s of Enter `opening.playing` is true and `music` `playing`, and every sample with `opening.time` from 0.2 to 1 s has music. Enter 3 s later brings, within 0.5 s, `select` non-null with `highlight` `dash`, `run` null and `titleScreen` null, and from 1 s after it `music` is `off` and there is silence. A third Enter starts a run with `dash`. In a second page load M starts the opening, M skips it, and `sound.muted` stays false throughout.
- **SC-003**: At 390×844 with touch (issue scenario 3): while a finger has been down for 1 s outside the links, `opening.playing` is false; within 1 s of lifting it `opening.playing` is true, with music as in SC-002. A tap on the place of a hero card during the opening shows the select with `run` null; a tap on a card then starts that hero's run.
- **SC-004**: At 1280×720 (issue scenarios 4 and 6): 29.1 to 30.5 s after an opening started, `titleScreen.promptText` is "Tap or press a key to play" (with music the opening follows the audio clock, which runs up to 2% slow in Playwright's Chromium); 14.5 to 16 s later `opening.playing` is true again, with music as in SC-002; after that opening's end, Enter shows the select. In a second page load the test suspends the page's audio context once that title screen shows, as a browser does when it stops the sound: for 20 s `opening.playing` and `sound.running` stay false and the title screen stays. In a third one another tab hides the page during the opening (the way of spec 028's quickstart, check B4): shown again, it is on that title screen with `music` `off`, and the opening plays 14.5 to 16 s later.
- **SC-005**: At 1280×720 (issue scenario 5), with nothing run in the page before the last key: 2 s after Esc as the first key, `titleScreen.promptText` is "Tap or press a key to start", `opening.playing` and `sound.running` are false and there is silence; within 1 s of Enter the opening plays with music as in SC-002. Chrome's own console warning that the audio context was not allowed to start is expected here.
- **SC-006**: At 1280×720 (issue scenario 7 and the music's constraints), Enter starts each opening. With mute saved before the page load, the steps of SC-002 work, with `music` `silent` and silence throughout the opening. With the music's download held back by the test, the title screen shows as in SC-001 and "Loading the music…" shows within 1 s of Enter; an answer 3 s after Enter starts the opening with music within 1 s of it; no answer at all starts it 4.5 to 6 s after Enter, with `music` `silent`; and Enter during the wait shows the select, with no opening in the next 6 s. With the download failed, the opening starts within 1 s of Enter with `music` `silent`; the browser's own console error for the download is expected. In Playwright's WebKit on Windows, which has no audio support, Enter starts a silent opening, Enter skips it and Enter starts a run. Afterwards the browser storage holds only the entries it held before, and the existing state hash tests pass unchanged.

## Constitution, principle I

The principle's purpose is that "a run should start in seconds on any device" with no extra screen in front of the title screen. This feature meets it: the game now opens on the title screen itself, the opening plays only when the player asks for it or leaves the title screen alone, the second input always leads to the select, also while the music loads, and a run starts within three inputs, as today.

**Conclusion**: the feature complies with the principle as written, so the plan did not depend on a constitution change. Since v1.0.3 (#223, merged by the owner) its sentence on the attract animation also names "the step after" the title screen, which is where this opening is skipped to, so the wording describes the game too.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- **"About" in the issue**: the music's 5 s is exactly 5 s in the rules and 4.5 to 6 s in the check; "from the first second" is music in every sample from 0.2 to 1 s of the opening. Measured today on a replay at the default volume: the first sample with signal at 0.14 s, then −44 to −33 dBFS.
- **Esc** is the issue's example of an input that browsers do not accept, so what decides is the browser's answer, not the key. Once the player has interacted with the page in another way (a press on a link, for example), Esc starts the opening like any key, with music. Esc and the modifier keys skip the opening and leave the title screen after it as today, since those steps need no sound.
- **A click** starts the opening on release, like a tap, although browsers already accept the press of a mouse button: one rule for both. A press that began outside the links counts wherever it is released and never opens a link, as today.
- **An accepted input whose sound does not run within 5 s** (for example during a phone call) is treated as missing audio support. The issue asks that nobody gets stuck on the title screen, and the player has interacted, so the owner's rule against an opening that is silent for lack of interaction holds. The current versions of Chrome, Edge, Firefox and Safari have `navigator.userActivation`.
- **Sound stopped in the middle of an opening** without hiding the page (a phone call, for example) lets the opening go on in silence to its end, as today.
- If the sound comes back by itself after the 15 s have passed, the opening plays then; there is no second count.
- The prompt inside the opening's logo shot stays "Tap or press a key to play": an input there shows the select.
- The three prompts fit the room of today's prompt. Measured in Chromium on Windows with the game's font at 18 px (phones) and 28 px (1280×720), of 258 and 401 px: "to play" 201 and 312, "to start" 203 and 316, "Loading the music…" 159 and 247.
- **Tried on today's production build** with a throwaway script, not committed: the measurement above reads the snapshot and the level through the console without counting as an input, while `page.evaluate()` and a screenshot both do count; Esc and then Enter give a stopped and then a running sound; a suspended audio context stays suspended for a replay; holding back or failing the download works in the test, and Playwright's WebKit on Windows has no `AudioContext` and reports Esc as not accepted.
- **Not verified**: Safari on iPhone, iPad and Mac, Chrome on a real Android phone, and Firefox. No Playwright build here can measure sound in Safari, so nothing in the success criteria says that the music plays there, and the phone's silent mode and a locked phone's sound are seen only on a real device.

## Later

Not in this feature; neither built nor tested here.

- From the issue: a sound button on the title screen, a Skip button, remembering between visits that the player has seen the opening, and changes to the opening's shots or music.
- A second try after a failed download, and music that joins an opening already playing.
- Playing the music in an iPhone's silent mode.
