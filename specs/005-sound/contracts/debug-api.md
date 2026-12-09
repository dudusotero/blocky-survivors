# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 004; everything there still holds unless changed here.

## `snapshot()`

```ts
interface DebugSnapshot {
  // ... scene, seed, run as before
  /** New: sound as the game applies it; present before any run exists. */
  readonly sound: {
    /** Volume step, 0 (silent) .. 10 (full). */
    readonly volume: number;
    readonly muted: boolean;
    /** Output level applied to every sound: 0 while muted or at step 0, otherwise (volume / 10)², rising with each step. */
    readonly level: number;
    /** Sounds actually started since the page loaded, per sound key; all ten keys, 0 when never started. */
    readonly started: Readonly<Record<SoundKey, number>>;
  };
}

interface RunSnapshot {
  // ... all fields of specs 001 to 004
  /** New: game events of the last step that changed the run (copy of state.events). */
  readonly events: readonly {
    readonly kind: 'fire' | 'hit' | 'defeat' | 'hurt' | 'gem' | 'levelUp' | 'upgrade' | 'gameOver';
    readonly player: number;
    readonly enemy: 'cube' | 'chip' | 'slab' | null;
    readonly count: number;
  }[];
}
```

Sound keys: `sound.fire`, `sound.hit`, `sound.defeat`, `sound.hurt`, `sound.gem`, `sound.levelUp`, `sound.upgrade`, `sound.start`, `sound.gameOver`, `sound.sample`.

- A `started` count rises only when the game really starts a sound: after the first gesture created the audio context, with `level > 0`, within the limit of sounds of one key at once (4, or 1 for `sound.hurt`). Before the first tap or key press every count stays 0.
- `hash` now also covers `events`, so its values differ from spec 004's for the same seed and inputs; it never depends on the sound settings.
- `scene` is `options` while the Options screen is open.

## `pause()`, `resume()`, `step(ticks)`, URL flags

Unchanged. `step(ticks)` plays no sound (no `started` count rises through it); `events` after it are those of its last tick. Runs in test mode start paused and do not play `sound.start`. The sound settings are saved in every mode; there is no flag for them: Web QA uses a fresh context (defaults) or sets `localStorage['blocky-survivors.sound']` before loading the page.
