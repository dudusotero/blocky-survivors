# Contract: debug API changes (spec FR-006)

Extends `specs/033-open-rooms/contracts/debug-api.md` and the earlier debug contracts; everything there holds unless changed here.

`snapshot().pause.screen` has the new value `waitingForChoice`, while the Leave button of the waiting screen for a choice is drawn: in an open room's run, with the own 30 s used up. The fields are those of `friendPaused`: `label` is the waiting line as drawn, `hint` the place of "Q to leave" (not drawn once the page has seen a touch), `buttons` the one button `leave`, `list` and `highlight` null and `rows` empty. In every other wait for a choice `pause` stays null. The confirmation opened from it is `confirm`, as everywhere.

`roomScreen.code` on the menu is null after a refused link, and `roomScreen.openRooms.highlighted` can name a room again that left the rows and came back (spec FR-002, FR-003).
