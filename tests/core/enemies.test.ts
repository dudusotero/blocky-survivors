import { describe, expect, it } from 'vitest';
import { BOLT_SPEED, BRICK_DAMAGE_TAKEN } from '../../src/core/balance';
import { applyContactDamage, moveEnemies, updateBolts } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { createRun } from '../../src/core/run';
import type { EnemyKind, HeroKind, RunState } from '../../src/core/types';

function newRun(hero: HeroKind = 'dash'): RunState {
  return createRun({ seed: 4, heroes: [hero], invulnerable: false });
}

function addEnemy(state: RunState, kind: EnemyKind, x: number, y: number): void {
  const health = ENEMY_STATS[kind].health;
  state.enemies.push({ id: state.nextId, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
}

/** Fires one base Bolt at the enemy at index 0 from just in front of it. */
function hitFirstEnemy(state: RunState): void {
  const target = state.enemies[0]!;
  state.bolts.push({
    id: state.nextId,
    owner: 0,
    x: target.x - BOLT_SPEED,
    y: target.y,
    px: target.x - BOLT_SPEED,
    py: target.y,
    dx: 1,
    dy: 0,
    travelled: 0,
    pierce: 1,
    hit: [],
    rivet: false,
  });
  state.nextId += 1;
  updateBolts(state);
}

describe('enemy kinds (research.md R1)', () => {
  it('a Chip covers more distance than a Cube over 60 ticks, a Slab less', () => {
    const state = newRun();
    addEnemy(state, 'cube', 1000, 0);
    addEnemy(state, 'chip', 0, 1000);
    addEnemy(state, 'slab', -1000, 0);
    for (let tick = 0; tick < 60; tick++) moveEnemies(state);
    const [cube, chip, slab] = state.enemies.map((e) => 1000 - Math.hypot(e.x, e.y));
    expect(chip!).toBeGreaterThan(cube!);
    expect(slab!).toBeLessThan(cube!);
    expect(slab!).toBeGreaterThan(0);
  });

  it('a Chip falls to one base Bolt, a Slab survives five', () => {
    const chipRun = newRun();
    addEnemy(chipRun, 'chip', 100, 0);
    hitFirstEnemy(chipRun);
    expect(chipRun.enemies).toHaveLength(0);
    expect(chipRun.kills).toBe(1);

    const slabRun = newRun();
    addEnemy(slabRun, 'slab', 100, 0);
    for (let hit = 0; hit < 5; hit++) hitFirstEnemy(slabRun);
    expect(slabRun.enemies).toHaveLength(1);
    expect(slabRun.kills).toBe(0);
  });

  it.each<[HeroKind, number]>([
    ['dash', 1],
    ['brick', BRICK_DAMAGE_TAKEN],
  ])(
    '%s touched by one Chip, Cube or Slab loses 2, 1 or 2 per tick times its factor',
    (hero, factor) => {
      for (const [kind, loss] of [
        ['chip', 2],
        ['cube', 1],
        ['slab', 2],
      ] as const) {
        const state = newRun(hero);
        addEnemy(state, kind, 0, 0);
        const before = state.players[0]!.health;
        applyContactDamage(state);
        expect(before - state.players[0]!.health, kind).toBe(loss * factor);
      }
    },
  );

  it('a Bolt hits at the half of the kind: one flying 20 off centre hits a Slab but passes a Cube', () => {
    // Bolt half 4: a Slab reaches 22 + 4 = 26 from its centre line, a Cube 12 + 4 = 16.
    const hits = (kind: EnemyKind) => {
      const state = newRun();
      addEnemy(state, kind, 100, 0);
      state.bolts.push({
        id: state.nextId,
        owner: 0,
        x: 100 - BOLT_SPEED,
        y: 20,
        px: 100 - BOLT_SPEED,
        py: 20,
        dx: 1,
        dy: 0,
        travelled: 0,
        pierce: 1,
        hit: [],
        rivet: false,
      });
      state.nextId += 1;
      updateBolts(state);
      return state.enemies[0]!.health < ENEMY_STATS[kind].health;
    };
    expect(hits('slab')).toBe(true);
    expect(hits('cube')).toBe(false);
  });

  it('a Slab touches a hero from farther away than a Cube (US1-2)', () => {
    // Dash's half is 12: a Cube reaches 24 from its centre, a Slab 34.
    const cubeRun = newRun();
    addEnemy(cubeRun, 'cube', 30, 0);
    const cubeBefore = cubeRun.players[0]!.health;
    applyContactDamage(cubeRun);
    expect(cubeRun.players[0]!.health).toBe(cubeBefore);

    const slabRun = newRun();
    addEnemy(slabRun, 'slab', 30, 0);
    const slabBefore = slabRun.players[0]!.health;
    applyContactDamage(slabRun);
    expect(slabRun.players[0]!.health).toBe(slabBefore - ENEMY_STATS.slab.contactDamage);
  });
});
