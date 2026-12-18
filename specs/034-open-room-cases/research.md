# Research: Open rooms: small cases

## R1. The swipe (FR-001)

**Decision**: the press on a row keeps the point where it went down; a pointer move, or the release itself, more than 8 px from that point drops the press for good (`keepPress` in `src/ui/openListInput.ts`). **Why**: the rule "at any moment" needs the moves, not only the two ends, and a dropped press cannot come back. **Not chosen**: comparing the row under the finger at both ends, since the rows move under a still finger.

## R2. The lost highlight (FR-003, with the first note of the spec's review)

**Decision**: the menu's selection is `{ code, lost }`: the highlighted room, and the room whose highlight went with its row. `keepSelection` runs on every drawing: a highlighted room that is not drawn becomes `lost`; a lost room that is drawn again is highlighted again. Highlighting a room, typing, an enabled button and the Enter that says "Room not found" end `lost`. Up and Down that highlight nothing (an empty list) leave it as it is. Outside the menu there is no selection. **Why**: the review's note holds. `RoomScene.drawList` gets no rooms from `coop.view()` once the list is older than 15 s, which is what a page hidden that long has on its first frame, and `keepHighlight` then forgets the room for good although the next answer lists it again. **The message**: `Coop.joinRoom` with an empty code already gives the notice "Room not found" without sending anything, as a partly typed code does today, so the room service does not change.

## R3. The dead link (FR-002)

**Decision**: the scene remembers the link's code until the player changes the field or the first notice shows on the menu, and then empties the field (`linkRefused`). Every way back to the menu with a message counts, so the five refusals need no list of reasons. A reloaded page that asks again for its seat is still busy and keeps the code meanwhile. **Beyond the five refusals** the same rule empties the field after "Could not rejoin." and when the host starts without a player who came by a link: there too the menu offers a fresh start, as after every later run, whose menu opens with an empty field.

## R4. Options at the end of the 30 s (FR-004)

**Decision**: `GameScene` remembers that it asked for Options until its own `RESUME` event, and `endHold` closes Options whenever that is so. **Why**: Phaser queues `pause`, `launch`, `resume` and `stop` and carries them out in order at the next frame. Until then the scene does not count as paused, so today's check `isPaused()` misses an Options opened in the same frame. With the requests in order, Options opens and closes within one queue and is never drawn. **Not chosen**: closing without any check, which would queue scene requests at every reading of the clock.

"Leave this run?" needs nothing: it opens at once, and `resume()` closes it.

## R5. Leave while waiting (FR-005, FR-006)

**Decision**: the offer panel, which already draws "Waiting for Player 2 to choose…", also draws the button and the hint; the scene says in each drawing whether they show: an open room's run, the own 30 s used up (`hold().usedUp`), the waiting screen with somebody to wait for, and no pause, other player's pause or confirmation over it. Keys, taps and test mode read what was drawn. The confirmation stays open while the waiting screen would offer Leave and closes when that ends, by the rule that already closes it when a pause ends. While it is open the line "Your 30 s are used up." is hidden, as on every pause screen. **Place**: the button, 160 × 56 px, 16 px under the waiting line's box of two lines, with the hint under it. The boss's arrow stays clear of it at the three sizes without a new rule, which a unit test checks. **Not chosen**: the panel of "Player 2 paused", whose heading would replace the waiting line and move it.
