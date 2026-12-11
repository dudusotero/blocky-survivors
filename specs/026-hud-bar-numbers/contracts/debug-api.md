# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 025 (latest: `specs/025-title-opening/contracts/debug-api.md`); everything there still holds unless changed here (FR-006). No URL flag is added.

## `snapshot().run.players[i]`

Each player gains:

```ts
maxHealth: number; // the hero's maximum health with Sturdy Frame: maxHealth(p) of src/core/stats.ts
```

For example 600 for Dash, 620 for Dash with Sturdy Frame at level 1, 1000 for Brick with Sturdy Frame at level 5. It is read from the core and adds nothing to the run state or its hash.

## `snapshot().hudBars` (only while scene `game` is on top; otherwise null)

```ts
type Rect = { x: number; y: number; width: number; height: number }; // CSS px

hudBars: {
  health: { text: string; fontSize: number; bar: Rect }; // text `⌈health⌉ / maxHealth`, fontSize 14
  xp: { text: string; fontSize: number; bar: Rect };     // text `⌊xp⌋ / xpToNext(level)`, fontSize 12
} | null;
```

- `text` is the string drawn in the bar at that moment (the Text object's own text), for the local player (`room.localPlayer` in a room, player 0 otherwise).
- `bar` is the bar's full rectangle from the HUD layout: `{ x: 16, y: 20, width: 240, height: 16 }` for health and `{ x: 16, y: 40, width: 240, height: 14 }` for experience at every supported size.
- The object and its parts are frozen, like `bossHud`.

Examples (Dash, `?debug=1&seed=1`, tick 0): `hudBars.health.text === '600 / 600'`, `hudBars.xp.text === '0 / 5'`, `run.players[0].maxHealth === 600`.
