# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 016 (latest: `specs/016-joystick-either-side/contracts/debug-api.md`). Everything not listed here is unchanged: `drawn()` keeps its shape and values (the hit tint is still reported as `'hit'` for 6 ticks), and run state hash values are unchanged (FR-007).

## `snapshot()`

```ts
interface EffectCounts {
  readonly particles: number;
  readonly trails: number;
  readonly lights: number;
}

interface DebugSnapshot {
  // ...existing fields...
  /** Present on every scene, before any run (FR-007). */
  readonly effects: {
    /** The Reduce effects setting. */
    readonly reduce: boolean;
    /** Counts on screen now (lights include the heroes' and the steady lights). */
    readonly live: EffectCounts;
    /** Highest live counts since the page loaded or since Reduce effects last changed. */
    readonly peak: EffectCounts;
    /** Limits in force: particles 256 (64 while `reduce`), trails 64, lights 12. */
    readonly caps: EffectCounts;
    /** Effects started since the page loaded, per kind, counting those started inside `step(ticks)`. */
    readonly started: {
      readonly boltSparks: number;
      readonly pulseWave: number;
      readonly hopwireArc: number;
      readonly stamperImpact: number;
      readonly swathSweep: number;
      readonly tagalongTracer: number;
      readonly shatter: number;
      readonly gemStreak: number;
      readonly levelUpBeam: number;
      /** Any light flash: Bolt muzzle, Pulse warm flash, Stamper impact flash, Emberstep flare, level-up beam flash. */
      readonly flash: number;
      readonly shake: number;
    };
  };
}
```

Notes:

- Pulse's grid light-up and its warm flash are one moment (research.md R9): each pulse adds 1 to `pulseWave` and, while `reduce` is false, 1 to `flash` (the warm flash, carried by the grid light-up); the grid light-up never counts on its own, and under `reduce` neither starts, so `flash` stays unchanged while `pulseWave` keeps rising.
- An effect counts in `started` when it starts, even when it starts without particles, trail or light at a cap (its shape still shows). `flash` and `shake` count only flashes and shakes that actually start, so they stay unchanged while `reduce` is true.
- `started` and `peak` are not reset by Restart or Change hero; the view memory that detects starts is (no shatter of the old run's enemies).
- The camera shake moves only the world camera; `drawn()` positions are computed from the unshaken camera centre (a shake is at most 3 world units for 6 ticks).

## Storage

`localStorage['blocky-survivors.effects']` = `{"reduce":false}` or `{"reduce":true}`. A missing entry, unreadable JSON, a wrong type or blocked storage loads as `reduce: false` without a console error; a failed write keeps an in-memory copy until reload.

## Input (not part of the API, used by Web QA)

- Options rows, in keyboard order: Volume, Mute, Reduce effects, Back. Up/Down (or W/S) move the highlight; Enter or Space toggles Reduce effects when it is highlighted. The button reads "Reduce effects: On" or "Reduce effects: Off" and is 56 px tall.
- On screens where four stacked rows do not fit (for example 640×280), Mute and Reduce effects sit side by side in one row.
