# Contract: debug API changes (spec FR-007)

Extends `specs/022-coop-revive-four/contracts/debug-api.md` and the earlier debug contracts; everything there holds unless changed here.

## `snapshot().room`

Gains:

```ts
waitingForGone: { players: number[]; seconds: number } | null;
```

Null unless the run waits. `players`: the ids of the gone players whose heroes stand, in id order. `seconds`: the number in the heading, 0 to 60. Null again as soon as an awaited player has been named for the stopped step, also before their first commands arrive.

`waiting` is true during the wait.

## `snapshot().pause`

Gains `screen: 'waitingForGone'`, with `seconds`, `label` and `hint` as drawn, the one button `leave`, and `list` null, `highlight` null, `rows` empty as on `friendPaused`. `rejoining` takes precedence over it, and it over `friendPaused` and `pause`. An open Leave confirmation shows as `confirm`, as today.

## Page reload

While the page plays a run in a room, `history.state.coopSeat` is `{ room, seat }`. The address does not change.
