# Contract: `window.__blocky` (test mode)

Installed only with `?debug=1`. The object and every returned snapshot are frozen. Extends the existing API in `src/debug/api.ts`.

## URL flags

| Flag | Effect |
|---|---|
| `debug=1` | installs `window.__blocky`; every run (first and after Restart) starts **paused at tick 0** |
| `seed=<n>` | unsigned 32-bit seed for every run in this page load; without it each run gets a new random seed |
| `invulnerable=1` | only with `debug=1`: heroes take no contact damage (for the SC-006 frame-rate check) |

## `snapshot(): DebugSnapshot`

```ts
interface DebugSnapshot {
  readonly scene: string | undefined; // 'title' | 'game'
  readonly seed: number; // seed of the current run (or the page seed before a run)
  readonly run: RunSnapshot | null; // null until a run exists
}

interface RunSnapshot {
  readonly tick: number;
  readonly phase: 'running' | 'paused' | 'over';
  readonly players: readonly { id: number; x: number; y: number; health: number }[];
  readonly enemies: number; // Cubes alive
  readonly kills: number;
  readonly hash: number; // hashState(core state), unsigned 32-bit
}
```

## `pause(): void` / `resume(): void`

Same effect as the player's pause and resume; no-op without a run or after game over.

## `step(ticks: number): DebugSnapshot`

Only while the run is paused: runs exactly `ticks` core ticks (integer ≥ 1) with an empty command for every player, stopping early if the run reaches `over`; the run stays paused. Returns the new snapshot. After game over it returns the current snapshot without advancing, whether the run ended during `step()` or in real time. Throws if `ticks` is not a positive integer, or if there is no run or the run is running.
