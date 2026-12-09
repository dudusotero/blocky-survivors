import { describe, expect, it } from 'vitest';
import { MOVE_AXIS_MAX } from '../../src/core/balance';
import {
  collisionStats,
  crowdFactor,
  enemyWeight,
  resolveCollisions,
  separatePair,
} from '../../src/core/collision';
import { ENEMY_KINDS, ENEMY_STATS } from '../../src/core/enemies';
import { createRng, nextFloat, nextInt } from '../../src/core/rng';
import { createRun } from '../../src/core/run';
import type { Enemy, EnemyKind, HeroKind, RunState } from '../../src/core/types';

function newRun(hero: HeroKind = 'dash', invulnerable = false): RunState {
  return createRun({ seed: 9, heroes: [hero], invulnerable });
}

function enemy(id: number, kind: EnemyKind, x: number, y: number): Enemy {
  return { id, kind, x, y, px: x, py: y, health: ENEMY_STATS[kind].health };
}

function addEnemy(state: RunState, kind: EnemyKind, x: number, y: number): Enemy {
  const added = enemy(state.nextId, kind, x, y);
  state.nextId += 1;
  state.enemies.push(added);
  return added;
}

describe('pair separation (research.md R1, R2, R4)', () => {
  it('separates a Slab and a Cube, the Cube moving farther in the ratio 484 : 144 (US1-2)', () => {
    expect(enemyWeight({ kind: 'slab' })).toBe(484);
    expect(enemyWeight({ kind: 'cube' })).toBe(144);
    const slab = enemy(1, 'slab', 0, 0);
    const cube = enemy(2, 'cube', 30, 5);
    separatePair(slab, cube);
    const slabMoved = Math.abs(slab.x);
    const cubeMoved = Math.abs(cube.x - 30);
    expect(cube.x - slab.x).toBeCloseTo(22 + 12, 9);
    expect(slab.y).toBe(0);
    expect(cube.y).toBe(5);
    expect(slab.x).toBeLessThan(0);
    expect(cubeMoved).toBeGreaterThan(slabMoved);
    expect(cubeMoved / slabMoved).toBeCloseTo(484 / 144, 9);
  });

  it('leaves a pair that does not overlap where it is', () => {
    const a = enemy(1, 'cube', 0, 0);
    const b = enemy(2, 'cube', 24, 0);
    separatePair(a, b);
    expect([a.x, a.y, b.x, b.y]).toEqual([0, 0, 24, 0]);
  });

  it('separates two Cubes on the same spot along x, in a direction fixed by their ids', () => {
    const once = (idA: number, idB: number) => {
      const a = enemy(idA, 'cube', 10, 10);
      const b = enemy(idB, 'cube', 10, 10);
      separatePair(a, b);
      return [a.x, a.y, b.x, b.y];
    };
    // Even id sum: a moves −x, b moves +x; odd: the other way round.
    expect(once(3, 5)).toEqual([-2, 10, 22, 10]);
    expect(once(2, 5)).toEqual([22, 10, -2, 10]);
    expect(once(3, 5)).toEqual(once(3, 5));
  });

  it('pushes an enemy out of a still hero to exactly the reach in one pass; the hero stays', () => {
    const state = newRun('dash');
    const cube = addEnemy(state, 'cube', 10, 3);
    resolveCollisions(state, 1);
    expect(cube.x).toBe(24);
    expect(cube.y).toBe(3);
    expect(state.players[0]).toMatchObject({ x: 0, y: 0 });
  });

  it('does not treat a fallen hero as an obstacle', () => {
    const state = newRun('dash');
    state.players[0]!.health = 0;
    const cube = addEnemy(state, 'cube', 5, 0);
    resolveCollisions(state);
    expect([cube.x, cube.y]).toEqual([5, 0]);
  });

  it('separates two overlapping enemies in the grid pass of resolveCollisions', () => {
    const state = newRun('dash');
    const a = addEnemy(state, 'cube', 200, 0);
    const b = addEnemy(state, 'cube', 210, 0);
    resolveCollisions(state, 1);
    expect([a.x, a.y, b.x, b.y]).toEqual([193, 0, 217, 0]);
    expect(collisionStats(state).overlapPairs).toBe(0);
  });

  it('separates along y when the y penetration is the smaller one', () => {
    const a = enemy(1, 'cube', 0, 0);
    const b = enemy(2, 'cube', 3, 20);
    separatePair(a, b);
    expect([a.x, a.y, b.x, b.y]).toEqual([0, -2, 3, 22]);
    const state = newRun('dash');
    const cube = addEnemy(state, 'cube', 3, 10);
    resolveCollisions(state, 1);
    expect([cube.x, cube.y]).toEqual([3, 24]);
  });

  it("pushes an enemy on a hero's exact centre along x, in a direction fixed by its id", () => {
    const pushed = (id: number) => {
      const state = newRun('dash');
      state.nextId = id;
      const cube = addEnemy(state, 'cube', 0, 0);
      resolveCollisions(state, 1);
      return [cube.x, cube.y];
    };
    expect(pushed(2)).toEqual([24, 0]);
    expect(pushed(3)).toEqual([-24, 0]);
  });

  it('counts the same overlapping pairs through the grid as by brute force', () => {
    const rng = createRng(4242);
    const state = newRun('dash');
    for (let i = 0; i < 100; i++) {
      const kind = ENEMY_KINDS[nextInt(rng, ENEMY_KINDS.length)]!;
      addEnemy(state, kind, nextFloat(rng) * 300 - 150, nextFloat(rng) * 300 - 150);
    }
    let brute = 0;
    const { enemies } = state;
    for (let i = 0; i < enemies.length; i++) {
      for (let j = i + 1; j < enemies.length; j++) {
        const halfA = ENEMY_STATS[enemies[i]!.kind].half;
        const halfB = ENEMY_STATS[enemies[j]!.kind].half;
        const reach = halfA + halfB;
        const pen = Math.min(
          reach - Math.abs(enemies[j]!.x - enemies[i]!.x),
          reach - Math.abs(enemies[j]!.y - enemies[i]!.y),
        );
        if (pen > Math.min(halfA, halfB) / 4) brute++;
      }
    }
    expect(brute).toBeGreaterThan(0);
    expect(collisionStats(state).overlapPairs).toBe(brute);
  });
});

describe('crowd speed factor (research.md R5, R8)', () => {
  // Dash (half 12) at (0, 0) moving right; a Cube (half 12) touches it within 24 + 1 on both axes.
  const FRONT: readonly [number, number][] = [
    [24, 0],
    [24, -20],
    [24, 20],
    [25, -8],
    [25, 8],
    [10, 25],
  ];

  it('loses 15 points per touching enemy ahead, down to 40 (US3-1)', () => {
    const expected: Record<number, number> = { 0: 1, 1: 0.85, 2: 0.7, 3: 0.55, 4: 0.4, 6: 0.4 };
    for (const [n, factor] of Object.entries(expected)) {
      const state = newRun('dash');
      for (const [x, y] of FRONT.slice(0, Number(n))) addEnemy(state, 'cube', x, y);
      expect(crowdFactor(state, state.players[0]!, MOVE_AXIS_MAX, 0)).toBe(factor);
    }
  });

  it('ignores enemies behind, exactly beside or beyond the margin, and a zero move', () => {
    const state = newRun('dash');
    addEnemy(state, 'cube', -24, 0);
    addEnemy(state, 'cube', 0, 24);
    addEnemy(state, 'cube', 0, -24);
    addEnemy(state, 'cube', 26, 0);
    const player = state.players[0]!;
    expect(crowdFactor(state, player, MOVE_AXIS_MAX, 0)).toBe(1);
    addEnemy(state, 'cube', 24, 0);
    expect(crowdFactor(state, player, MOVE_AXIS_MAX, 0)).toBe(0.85);
    expect(crowdFactor(state, player, 0, 0)).toBe(1);
  });

  it('counts touching and overlapping enemies even when invulnerable (review note 6)', () => {
    const state = newRun('dash', true);
    addEnemy(state, 'cube', 24, 0);
    addEnemy(state, 'cube', -5, 0);
    addEnemy(state, 'cube', 200, 0);
    expect(collisionStats(state)).toEqual({
      players: [{ touching: 2, overlapping: 1 }],
      overlapPairs: 0,
    });
    state.players[0]!.health = 0;
    expect(collisionStats(state).players).toEqual([{ touching: 0, overlapping: 0 }]);
  });
});
