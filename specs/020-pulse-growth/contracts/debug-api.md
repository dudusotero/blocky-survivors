# Contract: `window.__blocky` (test mode) — changes

Extends `specs/017-power-glow/contracts/debug-api.md` and its later changes (latest: `specs/019-bosses-anvil/contracts/debug-api.md`). Everything not listed here is unchanged: every other field, `drawn()` and the run state hash keep their shape and values (FR-005).

## `snapshot().effects.started`

```ts
readonly started: {
  // ...existing keys...
  /**
   * Pulse growth moments started since the page loaded: one per growth of a player's Pulse or
   * Plateshock half side (specs/020-pulse-growth FR-002), counting those started inside
   * `step(ticks)`, on an offer-choice step and under Reduce effects. Never counted in `flash`.
   */
  readonly pulseGrowth: number;
  readonly flash: number;
  readonly shake: number;
};
```

`pulseGrowth` is listed before `flash` (the order of `STARTED_KEYS`). The size it compares is the `half` of the Pulse or Plateshock entry of `snapshot().run.players[i].weapons`, unchanged.
