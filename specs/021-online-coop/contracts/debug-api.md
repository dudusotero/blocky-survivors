# Contract: debug API changes (spec FR-008)

Extends `specs/001-core-loop/contracts/debug-api.md` through `specs/020-pulse-growth/contracts/debug-api.md`; everything there still holds outside a room.

## `snapshot().room`

`null` outside a room, else:

```ts
{
  code: string | null;                // 'ABCD'; null while a create or join is on its way
  link: string | null;                // origin + pathname + '?room=ABCD'
  role: 'host' | 'guest';
  localPlayer: 0 | 1;
  connection: 'connecting' | 'open' | 'closed';
  players: { id: 0 | 1; hero: HeroKind | null; present: boolean }[];
  inputDelay: 15; // 15 since specs/023-relay-online
  waiting: boolean;                   // the run waits for the friend's commands (any duration)
  pausedBy: number[];                 // player ids holding the shared pause
  friendGone: boolean;
  hashCheck: { tick: number; local: number; remote: number } | null;
  desync: number | null;              // tick of the first mismatch
}
```

`waiting` is true as soon as a step waits; the on-screen "Waiting for your friend…" line appears after 1 s of it.

## `snapshot().roomScreen`

Non-null only while scene `room` is on top:

```ts
{
  screen: 'menu' | 'room';
  width: number; height: number;      // CSS px
  code: string | null;                // shown code (room) or field text (menu)
  notice: string | null;              // e.g. 'Room not found'
  buttons: { name: 'create' | 'join' | 'back' | 'copy' | 'start' | 'leave'; rect: Rect; enabled: boolean }[];
  field: Rect | null;                 // the code field (menu)
  cards: { hero: HeroKind; rect: Rect; tags: ('You' | 'Friend')[] }[];   // room only
}
```

## `snapshot().select`

Gains `friend`, the Play with a friend button's rectangle (null when no relay address is known), and `notice`, the line shown after a room ended or was refused ("Connection lost", "The room was closed") or null.

## Changed behaviour in a room

- Runs do not start paused in test mode.
- `pause()`, `resume()` and `step(ticks)` change nothing and return `snapshot()`.
- The host's `?seed`, `?build`, `?boss` and `?invulnerable` decide the room's runs; the guest's are ignored.
- `?room=<code>` (any page, debug or not, when a relay address is known) opens the friend menu joining that code.
- `scene` is `'room'` on the friend menu and room screen; `'game'` during a run, the co-op results and the Out of sync screen.
- `snapshot().pause` gains `screen: 'friendPaused'` for the friend's pause screen (button `leave`, `highlight` null); in a room the pause screen's Give up button is named `leave`, and the confirmation's buttons are named `leave` and `back` (its `highlight` is `'leave'` or `'back'`).
- The co-op results and the Out of sync screen are drawn by scene `game`: `run.phase` is `'over'` on the results; on the Out of sync screen `room.desync` holds the tick and `run.phase` stays as the run left it.
