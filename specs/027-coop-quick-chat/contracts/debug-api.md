# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 026 (latest: `specs/026-hud-bar-numbers/contracts/debug-api.md`); everything there still holds unless changed here (FR-008). No URL flag is added; `__blocky.pause()`, `resume()` and `step()` stay without effect in a room.

## `snapshot().chat`

Null outside a room (`snapshot().room === null`), and in a room while neither scene `game` nor the room screen of scene `room` (not the friend menu) is on top. Otherwise:

```ts
type Rect = { x: number; y: number; width: number; height: number }; // CSS px

chat: {
  open: boolean;                 // the list is open
  highlight: number | null;      // highlighted preset id 0..7, null when closed
  button: Rect | null;           // the chat button as drawn, null while hidden (offer, friend's offer waiting line, pause screens, results)
  list: { id: number; text: string; rect: Rect }[] | null; // the eight items in id order, null when closed
  bubbles: {
    player: number;              // sender's player id 0..3
    tag: string;                 // "P1".."P4"
    message: number;             // preset id 0..7
    text: string;                // as drawn, for example "P1: Help!"
    timeLeft: number;            // seconds left, 0..3
    place: 'hero' | 'edge' | 'card' | 'status';
    rect: Rect;                  // the bubble's box as drawn
  }[];                           // in player id order
} | null;
```

- In a run `place` is `'hero'` while the sender's hero's feet point (as `drawn().characters` gives it) lies inside the screen, else `'edge'`; on the room screen it is `'card'` (the card of the hero the sender picked) or `'status'` (no pick yet).
- `button` in a run is `{ x: width − 72, y: 112, width: 56, height: 56 }` during play; on the room screen it is the top band's chat button.
- The object and its parts are frozen, like `bossHud`.

Examples (two keyboard contexts in a run, host URL `?debug=1&seed=7&invulnerable=1`): after context 1 presses T, `chat.open === true` and `chat.highlight === 0`; after it presses 1, `chat.open === false` and both contexts list `{ player: 0, tag: 'P1', message: 0, text: 'P1: Help!', place: 'hero', … }` with `timeLeft <= 3`. In a single-player run `snapshot().chat === null`.
