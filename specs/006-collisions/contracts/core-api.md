# Contract: core collision API

New module `src/core/collision.ts`, pure, imported only by core modules, the debug API and tests. Names are binding for tasks; bodies are not.

```ts
import type { Enemy, Player, RunState } from './types';

/** An enemy's share in a push: half × half of its kind's body. */
export function enemyWeight(enemy: Pick<Enemy, 'kind'>): number;

/** Whether an enemy touches a hero's body: overlapping or within CONTACT_MARGIN on both axes. */
export function touches(player: Pick<Player, 'hero' | 'x' | 'y'>, enemy: Pick<Enemy, 'kind' | 'x' | 'y'>): boolean;

/** Separates one enemy pair along the axis of least penetration, split by weight (research.md R1). No-op when they do not overlap. */
export function separatePair(a: Enemy, b: Enemy): void;

/**
 * Runs `passes` collision passes (default COLLISION_PASSES): enemy pairs through the spatial
 * grid in index order, then every enemy out of every living hero (heroes never move); an enemy
 * ahead of a moving hero's move is moved aside, across the move (research.md R2).
 */
export function resolveCollisions(state: RunState, passes?: number): void;

/** Crowd speed factor for `player` moving along (moveX, moveY), from current enemy positions; 1 when the move is (0, 0). */
export function crowdFactor(state: RunState, player: Player, moveX: number, moveY: number): number;

export interface CollisionStats {
  /** Per player in id order; both 0 for a fallen player. */
  readonly players: readonly { readonly touching: number; readonly overlapping: number }[];
  /** Enemy pairs overlapping beyond the tolerance. */
  readonly overlapPairs: number;
}

/** Read-only counts for test mode; ignores `state.invulnerable` (review note 6). */
export function collisionStats(state: RunState): CollisionStats;
```

Changed functions (behaviour only; signatures unchanged):

- `createRun` sets `crowd: 1` on every player.
- `stepRun` follows the tick order of data-model.md; `movePlayers` sets `player.crowd`.
- `applyContactDamage` counts enemies with `touches` instead of `overlaps`.
- `firePulse` applies the push in `PULSE_PUSH_STEPS` steps with `resolveCollisions(state, 1)` after each step.
- `moveEnemies` is unchanged; its doc comment says enemies stop against a hero's body through collisions.
