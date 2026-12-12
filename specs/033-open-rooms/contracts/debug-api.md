# Contract: debug API changes (spec FR-008)

Extends `specs/031-coop-wait-reconnect/contracts/debug-api.md` and the earlier debug contracts; everything there holds unless changed here. All rectangles in CSS px, as drawn.

## `snapshot().roomScreen`

```ts
openRooms: {
  rows: { code: string; players: number; text: string; rect: Rect }[];
  highlighted: string | null;   // a room code
  text: string | null;          // "Looking for rooms…" or the invitation, instead of rows
} | null;                       // null on the room screen and with a relay without open rooms
openSwitch: { on: boolean; rect: Rect } | null;   // null on the menu, for guests and with such a relay
```

`rows` has only the rows drawn, in their order.

On the menu, `notice` is "Rejoining…" and the buttons `create` and `join` have `enabled` false while a reloaded page asks for its saved seat, up to 8 s, also in a private room.

## `snapshot().room`

```ts
open: boolean;   // in a run: the run is an open room's; else: the room is open now
hold: { players: number[]; seconds: number; text: string } | null;
```

`hold` is null unless a countdown is drawn. `players`: the holders the line is about, in id order; on the holder's own screen the local player. `text`: the line as drawn.

Nothing else changes: the run's state, its hash and `history.state.coopSeat` stay.
