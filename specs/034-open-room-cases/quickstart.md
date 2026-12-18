# Quickstart: checking the small cases of open rooms

Rules: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

Browser, once each, about 10 minutes: `pnpm build`, then `pnpm preview` and `pnpm relay:worker` in their own terminals, every page with `?debug=1`. How to make each case is in "Setups for the checks" of [spec.md](./spec.md); the fields are in [contracts/debug-api.md](./contracts/debug-api.md).

| # | Covers | Steps and result |
|---|---|---|
| C1 | SC-001 | Three open rooms. At 390×844 by touch and at 1280×720 with the mouse: a swipe from row to row and one that comes back to its start leave the page on the menu; a press that moves 6 px joins |
| C2 | SC-002 | A link to a closed room, and one to an open room whose run has started: the message, `code` null, then Down and Enter join a listed room. A typed dead code stays in `code` |
| C3 | SC-003 | Down, the room closes, Enter: "Room not found", still on the menu; Enter: a new room |
| C4 | SC-004 | Options opened and the 30 s ended before the next frame: within 1 s the run goes on on both pages, the next hashes agree |
| C5 | SC-005 | The own 30 s used up while the other chooses: `waitingForChoice` at 1280×720, 390×844 and 844×390, a screenshot each; Leave by Q and by tap; the other chooses with the confirmation open: it closes. Before the 30 s are used up and in a private room `pause` is null and P opens the pause screen |
