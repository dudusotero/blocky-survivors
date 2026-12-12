# Research: the run waits for the last player standing

Read on main at d1b50f6: `src/net/{session,coop,protocol,stateCodec}.ts`, `relay/{rooms,hub}.ts`, `stepRun` in `src/core/run.ts`, `src/core/growth.ts` and the co-op parts of `src/scenes/GameScene.ts`. X is the stopped step.

## R1. Who decides, and from what

**Decision**: `LockstepSession.ready(now, standing)` gets the ids of the heroes with health above 0 in the state before this step. The session keeps them, reads them again from the state after each step (R6), and a private function `awaited()` computes the wait from them each time it is asked (by `ready`, `view` and the coop service). The exact rule is in data-model.md "The rule". An open pause at this step comes first: the run is paused, not waiting.

**Rationale**: FR-001 reads the standing heroes, the commands and the relay's notices. The relay handles a player's frames in order and sends every page the same sequence, so at X all pages miss the same command. Nothing local (frame rate, clock, hidden) enters the rule. Because it is computed, a `left` or `rejoinAt` that arrives on a hidden page takes effect without a frame. A required second parameter makes a caller that forgets it a type error.

"Still counts as gone" (a player back in the seat but not sent the run) needs no new state: it is today's condition in `ready`, "`backAt` is set and this step is before it, or `backAt` is null and the status is not `here`".

**Alternatives considered**: a wait flag set and cleared by events (one more thing that can differ between pages); deciding in the core (it knows no connections, and FR-008 forbids it).

## R2. When a give-up is written into a step (review note, first point)

**Decision**: `ready` only looks. `take` puts the give-up in for every player without a command; `ready` returned true only if all of those are gone or left.

**Rationale**: today `ready` writes it as soon as a command is missing, even when the step does not run because another player is late. If that player then drops too, page A (which had called `ready` in between) holds a give-up for the first player and waits for one player, while page B waits for both. After a return of the first, A would run the step with the give-up and B would not. Written in `take`, a give-up never exists for a step that has not run.

**Alternatives considered**: removing written give-ups when a wait starts (the page cannot tell them from the real give-up of a Leave).

## R3. Which held commands travel with the run (review note, second point)

**Decision**: the run's message gains the optional field `wait` (contracts/peer-messages.md), sent only for an answer at the stopped step: per player the commands from X on that the sender holds, the pauses held, for each gone player the ms since the loss, and the players who left.

- **Every other player's commands, also of gone and left players.** A down player who drops has up to 15 commands past X on every page. Without them the returning page would give up for that player some steps too early, and the give-up is in the state (`away`). A player who leaves during the wait has the give-up of the Leave there.
- **The sender's own list ends at `sentUpTo`**: the commands after it have not left the page and arrive as its next batch.
- **The returning player's own list is empty.** Their old commands past X are dropped on every page by `playerBack` (R4).
- **`left` must travel**: a page that only knows who is present would treat a left player with a standing hero as gone, and would go on waiting for them when the others have ended the run.
- The step of each player's next batch follows from the list: X plus its length. A player with an empty list is as today: the first batch is taken whatever its start.

**Rationale**: the relay forwards `state` data unread up to 256 KB, and the lists add at most about 1 KB (four players, 16 commands each).

**Alternatives considered**: naming a step 60 ahead as today (no step runs during a wait, so nobody ever gets there); each page sending its own commands again (more messages, and a gone player cannot).

## R4. Answering a return

**Decision**: the page that names the step (today's rule: the lowest present id but the returned one) answers in one function, called on `returned` and before each step:

1. Nothing to do unless the session waits and some returned player has not been sent the run.
2. For all of them in id order: `playerBack(id, X)`, and tell the others with `rejoinAt { player, step: X }`.
3. Then build the message once and send it to each.

`playerBack(id, step)` also deletes the commands held from that player for `step` and later. Step 2 finishes for all before step 3 starts: otherwise the message for the first would carry the second one's old commands, and that page would play them while the others play the new ones.

Cases:

- **Back during the wait**: answered at once, at X.
- **Back before X** (a quick reload, or a pause that holds the run): today's answer is given, a step 60 ahead. If the run gets to wait first, the player is named again for X. Every page still counts them as gone before their step, so all stop at X. If no wait comes, today's path runs unchanged, with no `wait` field.
- **The first awaited player is back, a second one comes later, before the step runs**: the session no longer waits, so the later one gets today's 60 steps ahead, and the hero falls at X (spec Assumptions).
- **Two awaited players back before X**: both were in their seats when the run reached X, so both are answered there and both stand, when the same page names both. The namer counts a player who is back but has no run yet (today's rule, the same on every page), so when the first one back has the lowest id of all, only that one can name the second: the second is then answered 60 steps ahead and their hero falls at X, with equal hashes on every page. It needs three or four players and an open pause during which two standing players drop and come back. Found while building slice 1; accepted as a limit, since no page can tell the others' state of waiting for a run.
- **A down player back during the wait**: answered at X; that page computes the same wait.
- **The returned player drops again before the first command**: the status is `gone` again and the run waits again, with a new 60 s.
- **The returned page itself is the lowest id for a later return**: it heard the notice while waiting for its run and replays it, as today. Its first answer is 60 ahead; its next frame sees the wait and names X.

- **Two returned players who name each other** (accepted limit, found in the review of PR #224): a player who is back but still waits for the run counts as present, so it can be the lowest id for another return. In a run of three, when P1 is lost just after naming P2 and both come back without the run, each is the one to answer the other, and P3, who has the run, names nobody. Both try again until "Connection lost" at 60 s, and P3 then waits out the last hold. It was so before this feature too, and is rare (3 of 700 random runs with the wait on).
- **Notices that reach the returning page before its run**: it keeps them and applies them, to the seats as well, only when it replays them into its new session. Until slice 2 the seats changed at once, so a player lost in that time was already gone when the session was made and their last commands were ignored, which every other page plays; the replay also chose the page that answers a return from seats later than the notice. With the wait on, a run of three or four could then stop at two different steps for good; without it, it could end as Out of sync (found in the review of PR #224).

Accepted as it is: the sender drops between `rejoinAt` and the run's message. The returning page gets no run for 5 s, closes and tries again, and the next page answers (spec 022 R8).

## R5. How the returning page skips repeats (review note, third point)

**Decision**: from the run's message the session notes per player the step its list ends at (`given`; none for an empty list). In `receive`, a `cmds` batch that ends at or before `given` is ignored, and so is a `pause` at a step before `given`. Everything else goes through today's order check. `playerBack` clears the player's `given`.

**Rationale**: repeats exist only when the answer came later than the return. From the relay's `returned` on, every message goes both to the sender, who puts its commands into `wait`, and to the returning page, which holds it. The relay forwards whole batches, so `given` always falls between two batches, and a batch is either a repeat or the next one. Commands sent before the return reached the sender before `returned` did, so nothing is missing either. Repeated `resume`, `gone`, `left` and `rejoinAt` messages are harmless: the whole tail is replayed in order in one go, so the last one wins, and hashes are compared only for ticks this page has run.

**Alternatives considered**: dropping the messages held so far when the run arrives (it loses those the sender had not read yet); cutting any overlap out of any batch (it would hide real order errors).

## R6. A page that runs no frame

**Decision**: `beforeStep(state)` keeps the state it was given, and `stateArrived` keeps the decoded one. The answer on `returned` is built from that, with no scene. `afterTick(state)` reads the standing heroes again, so a page that runs no frame after its last step before X knows that it waits.

**Rationale**: the scene changes that same object only inside a step, and no step runs during a wait. Hiding the page during the wait adds the shared pause at `producedUpTo`, which is after X, so it does not stop the wait and travels in `wait.pauses`: the friend comes back, plays up to 15 steps and sees "Your friend paused".

**Limit**: a page that stops running frames before it has run every step up to X has not reached the wait, and answers once it runs frames again. The same holds for a page that has just rejoined and has run no frame yet: nothing has told its new session who stands, so it does not know that it waits, and answers a return only once it runs frames.

## R7. A retry the relay refuses

**Decision**: while rejoining, `error started` starts the next attempt (`startRejoin`): close, 2 s, join again, until the page's own 60 s end in "Connection lost". `ended`, `notFound`, `version` and `full` stay final.

**Rationale**: after a switch of network the relay keeps the old connection until 5 s of silence, so the seat is not held yet and the first retry gets `started`. With a try every 2 s, one of the next finds it held. `rejoinDeadline` is set once, so the retries do not extend it.

**Limit**: a fresh page refused with `started` still shows "The run has already started.", also after a reload. A reload closes the old connection before the page asks again, so this is not expected in normal play, and the player can join again by hand.

## R8. The seat of a reloaded page

**Finding**: a reloaded page sends `join` without a seat, and the relay gives the lowest held one. In the prototype, with P1 standing and gone, P2, down and reloading during the wait, got P1's seat: the wait ended with P2 playing P1's hero, and P1 came back as P2, down. FR-003, the edge case and SC-002 ask for their own seats. It needs a run of three or four and an awaited player with a lower id than the reloading one.

**Decision** (with the Coordinator, 2026-12-12): while the page plays a run in a room, the tab's history entry holds `{ coopSeat: { room, seat } }` in `history.state`. A reloaded page reads it and sends the seat in `join.seat`, which the relay already knows. Spec 022 FR-005 already says "its own seat when it still knows it"; its research R11 said a reloaded page names none.

- **Written and cleared**: `main.ts` already keeps `?room=` in step with the room four times a second (`syncAddress`). The same function keeps the entry in step with `CoopView.runSeat`: the local id while a run is live or the page is rejoining, else null. So it is tied to the room and the run, and cleared when the player leaves, the run ends, the room is lost or another room is joined.
- **Read**: once, when the page loads, before the first write, and only if its `room` equals the `?room=` of the address and the seat is 0 to 3. It is used for that one join; a code typed in the menu names no seat.
- **Missing or damaged**: no seat is sent and the relay gives the lowest held one, as today.
- **A duplicated tab** copies `history.state`. If the named seat is still connected, `held()` in `relay/rooms.ts` is false for it, so the relay never gives it away: the player who holds it hears nothing and plays on, and the new tab reads "The run has already started.". If another player is gone at that moment, the relay gives the tab that held seat, as it does today for any page with the code; changing that needs the relay.
- **A stale entry** needs a tab that was closed during the run and restored after it. The relay then finds the seat free or taken and answers as without a seat, or finds it still held after the run and answers `ended`. Only if the same room is in a new run whose player of that seat is gone at that moment does the tab get it, as any page with the code could today.
- **Side effect, accepted**: if the run ends during the second a page reloads, that page reads "The run has ended." instead of landing on the room screen. It is true and an existing text.

**Alternatives considered**: the seat in the address (it would travel with a copied address); `sessionStorage` (the project saves only the keys listed in CLAUDE.md); leaving it (it breaks FR-003).

## R9. What the prototype showed

Session, message, coop service and harness changed as above in about 100 lines, reverted. The existing tests of `tests/net/` passed with it. These cases went on with equal hashes: both drops of a run of two, each twice in a row; a quick reload before X; a return during a pause, with more pauses in between; a refused first retry; an answer from a hidden page; two of four dropping together with one back and the other later; both back at their first retry. A down player came back during the wait and waited with the same players and seconds, another left, and after 60 s the run ended at the same tick. Two more cases showed R8, without and with the seat.

Not tried: real browsers, real phones and the deployed relay. Web QA covers Chromium (quickstart C); the review of PR #217 ran its own prototype there.

## R10. Switched off in slice 1

**Decision**: the scene passes an empty list as `standing` until T018. With nobody standing the rule never waits, so the answer at X and the `wait` field are never reached in the game, while the tests pass the real list.

**Rationale**: the run must not stop on a screen that does not say why. One argument in one call is the whole switch, so there is no flag to remove later.

## R11. The waiting screen

**Decision**: the friend's pause panel (`friendPanel`) with one more heading, like the rejoining screen. Order when several apply: rejoining, waiting, friend paused. Today the panel's texts are set when it appears or when the rejoining seconds change; they must now follow the wanted heading each frame, since a wait can turn straight into a friend's pause (R6). A confirmation open when the wait ends closes, also when this page holds its own pause.

The waiting page never has an offer of its own: its hero is down, down heroes gain no experience, and a give-up clears their offers. So the offer rule of the panel needs no change; "Waiting for your friend to choose…" already gives way to the panel.

"Player 3 is back" uses the step noted when the status changed; it must follow `backAt`, since a player can be named again for X (R4).
