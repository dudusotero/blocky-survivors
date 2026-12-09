import { describe, expect, it } from 'vitest';
import {
  BOLT_COOLDOWN,
  BRICK_MAX_HEALTH,
  BOLT_RANGE,
  BOLT_SPEED,
  BRICK_DAMAGE_TAKEN,
  COOLDOWN_STEP,
  CUBE_CONTACT_DAMAGE,
  CUBE_HEALTH,
  DASH_MAX_HEALTH,
  SPREAD_TURNS,
  TARGET_HALF,
} from '../../src/core/balance';
import {
  applyContactDamage,
  applyRegeneration,
  findTargets,
  fireWeapons,
  updateBolts,
} from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { createRun } from '../../src/core/run';
import type { HeroKind, RunState } from '../../src/core/types';

function newRun(invulnerable = false, hero: HeroKind = 'dash'): RunState {
  return createRun({ seed: 9, heroes: [hero], invulnerable });
}

function addCube(state: RunState, x: number, y: number): void {
  state.enemies.push({ id: state.nextId, kind: 'cube', x, y, px: x, py: y, health: CUBE_HEALTH });
  state.nextId += 1;
}

function addBolt(state: RunState, x: number, y: number, dx: number, dy: number): void {
  state.bolts.push({ id: state.nextId, owner: 0, x, y, px: x, py: y, dx, dy, travelled: 0 });
  state.nextId += 1;
}

describe('Bolt targeting', () => {
  it('does not fire without a Cube and keeps its cooldown at 0', () => {
    const state = newRun();
    fireWeapons(state);
    expect(state.bolts).toHaveLength(0);
    expect(state.players[0]!.cooldown).toBe(0);
  });

  it('never targets a Cube outside the target square, even when it is the nearest', () => {
    const state = newRun();
    addCube(state, TARGET_HALF + 1, 0);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(0);

    addCube(state, TARGET_HALF - 10, TARGET_HALF - 10);
    expect(findTargets(state, state.players[0]!, 1)[0]?.id).toBe(2);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(1);
    expect(state.players[0]!.cooldown).toBe(BOLT_COOLDOWN);
  });

  it('fires at the nearest Cube from the hero, then waits for its cooldown', () => {
    const state = newRun();
    addCube(state, 200, 0);
    addCube(state, 0, -100);
    fireWeapons(state);
    expect(state.bolts[0]).toMatchObject({ owner: 0, x: 0, y: 0, dx: 0, dy: -1 });
    for (let i = 1; i < BOLT_COOLDOWN; i++) fireWeapons(state);
    expect(state.bolts).toHaveLength(1);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(2);
  });
});

describe('Bolt flight', () => {
  it('is removed when it leaves the target square', () => {
    const state = newRun();
    addBolt(state, 0, 0, 1, 0);
    let updates = 0;
    while (state.bolts.length > 0) {
      updateBolts(state);
      updates += 1;
    }
    expect(updates).toBe(Math.ceil((TARGET_HALF + 1) / BOLT_SPEED));
    expect(updates * BOLT_SPEED).toBeLessThan(BOLT_RANGE);
  });

  it('is removed at its range', () => {
    const state = newRun();
    const d = Math.sqrt(0.5);
    addBolt(state, 0, 0, d, d);
    const rangeUpdates = Math.ceil(BOLT_RANGE / BOLT_SPEED);
    for (let i = 1; i < rangeUpdates; i++) updateBolts(state);
    expect(state.bolts).toHaveLength(1);
    expect(state.bolts[0]!.x).toBeLessThan(TARGET_HALF);
    updateBolts(state);
    expect(state.bolts).toHaveLength(0);
  });

  it('kills a Cube with two hits and counts the kill', () => {
    const state = newRun();
    addCube(state, 100, 0);
    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.bolts).toHaveLength(0);
    expect(state.enemies[0]!.health).toBe(CUBE_HEALTH - 1);
    expect(state.kills).toBe(0);

    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
  });
});

describe('contact damage', () => {
  it('costs health for each touching Cube', () => {
    const state = newRun();
    addCube(state, 0, 0);
    addCube(state, 10, -10);
    addCube(state, -20, 5);
    addCube(state, 100, 0);
    applyContactDamage(state);
    expect(state.players[0]!.health).toBe(DASH_MAX_HEALTH - 3);
  });

  it('counts Cubes pressed at the reach and within the 1-unit margin, not beyond (US2-2, SC-005)', () => {
    for (const [hero, reach, maxHealth, factor] of [
      ['dash', 12 + 12, DASH_MAX_HEALTH, 1],
      ['brick', 20 + 12, BRICK_MAX_HEALTH, BRICK_DAMAGE_TAKEN],
    ] as const) {
      const state = newRun(false, hero);
      addCube(state, reach, 0);
      addCube(state, -reach, 0);
      addCube(state, 0, reach);
      addCube(state, 0, -(reach + 0.5));
      addCube(state, reach + 1.5, reach); // beyond the margin
      applyContactDamage(state);
      expect(maxHealth - state.players[0]!.health, hero).toBe(4 * CUBE_CONTACT_DAMAGE * factor);
    }
  });

  it('does not hurt an invulnerable hero', () => {
    const state = newRun(true);
    addCube(state, 0, 0);
    applyContactDamage(state);
    expect(state.players[0]!.health).toBe(DASH_MAX_HEALTH);
  });
});

describe("Brick's armor and regeneration (US2-2, SC-003)", () => {
  it('loses less health than Dash from the same touch, with its larger body', () => {
    const dash = newRun();
    const brick = newRun(false, 'brick');
    for (const state of [dash, brick]) {
      addCube(state, 0, 0);
      addCube(state, 28, 0); // touches Brick's body (half 20), not Dash's (half 12)
      applyContactDamage(state);
    }
    const dashLoss = DASH_MAX_HEALTH - dash.players[0]!.health;
    const brickLoss = BRICK_MAX_HEALTH - brick.players[0]!.health;
    expect(dashLoss).toBe(1);
    expect(brickLoss).toBe(2 * 0.625);
    expect(brickLoss / 2).toBeLessThan(dashLoss);
  });

  it('heals while untouched, never above its maximum, and not at 0 health', () => {
    const state = newRun(false, 'brick');
    const brick = state.players[0]!;
    brick.health = BRICK_MAX_HEALTH - 1;
    applyRegeneration(state);
    expect(brick.health).toBeGreaterThan(BRICK_MAX_HEALTH - 1);
    for (let i = 0; i < 100; i++) applyRegeneration(state);
    expect(brick.health).toBe(BRICK_MAX_HEALTH);
    brick.health = 0;
    applyRegeneration(state);
    expect(brick.health).toBe(0);
  });
});

describe('Bolt with upgrades', () => {
  it('kills a Cube in one hit with a Heavy Bolt level and drops its gem', () => {
    const state = newRun();
    state.players[0]!.upgrades.damage = 1;
    addCube(state, 100, 0);
    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
  });

  it('kills a Chip with one base Bolt, counts the kill and drops one gem', () => {
    const state = newRun();
    const health = ENEMY_STATS.chip.health;
    state.enemies.push({ id: state.nextId, kind: 'chip', x: 100, y: 0, px: 100, py: 0, health });
    state.nextId += 1;
    addBolt(state, 100 - BOLT_SPEED, 0, 1, 0);
    updateBolts(state);
    expect(state.enemies).toHaveLength(0);
    expect(state.kills).toBe(1);
    expect(state.gems).toHaveLength(1);
  });

  it('fires more often with a Rapid Charge level', () => {
    const state = newRun();
    state.players[0]!.upgrades.cooldown = 1;
    addCube(state, 200, 0);
    fireWeapons(state);
    expect(state.players[0]!.cooldown).toBe(BOLT_COOLDOWN - COOLDOWN_STEP);
    for (let i = 1; i < BOLT_COOLDOWN - COOLDOWN_STEP; i++) fireWeapons(state);
    expect(state.bolts).toHaveLength(1);
    fireWeapons(state);
    expect(state.bolts).toHaveLength(2);
  });

  it('aims two Bolts at the two nearest Cubes', () => {
    const state = newRun();
    state.players[0]!.upgrades.multishot = 1;
    addCube(state, 200, 0);
    addCube(state, 0, -100);
    fireWeapons(state);
    expect(state.bolts.map((b) => [b.id, b.dx, b.dy])).toEqual([
      [3, 0, -1],
      [4, 1, 0],
    ]);
  });

  it('turns the second Bolt by the first spread entry when only one Cube is in range', () => {
    const state = newRun();
    state.players[0]!.upgrades.multishot = 1;
    addCube(state, 100, 0);
    fireWeapons(state);
    const turn = SPREAD_TURNS[0]!;
    expect(state.bolts.map((b) => [b.dx, b.dy])).toEqual([
      [1, 0],
      [turn.cos, turn.sin],
    ]);
  });
});
