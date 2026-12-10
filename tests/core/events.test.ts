import { describe, expect, it } from 'vitest';
import { BOLT_SPEED, CUBE_HEALTH, SLAB_HEALTH } from '../../src/core/balance';
import { updateBolts } from '../../src/core/combat';
import { dropGem } from '../../src/core/gems';
import { createRun, stepRun } from '../../src/core/run';
import { TURN } from '../../src/core/trig';
import type { EnemyKind, HeroKind, RunState } from '../../src/core/types';
import { pulseTicks, satelliteSpeed, weaponSlot, xpToNext } from '../../src/core/stats';
import { firePulse, fireSatellites } from '../../src/core/weapons';

function newRun(hero: HeroKind = 'dash', invulnerable = false): RunState {
  return createRun({ seed: 9, heroes: [hero], invulnerable });
}

function addEnemy(state: RunState, kind: EnemyKind, x: number, y: number, health: number): void {
  state.enemies.push({ id: state.nextId, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
}

/** A Bolt of player 0 that reaches (x, y) on its next move. */
function addBolt(state: RunState, x: number, y: number): void {
  const start = x - BOLT_SPEED;
  state.bolts.push({
    id: state.nextId,
    owner: 0,
    x: start,
    y,
    px: start,
    py: y,
    dx: 1,
    dy: 0,
    travelled: 0,
    pierce: 1,
    hit: [],
    rivet: false,
  });
  state.nextId += 1;
}

describe('game events (FR-002, data-model.md step order)', () => {
  it('records a Bolt hit on a Slab that survives as hit, with owner and enemy kind', () => {
    const state = newRun();
    addEnemy(state, 'slab', 50, 0, SLAB_HEALTH);
    addBolt(state, 50, 0);
    updateBolts(state);
    expect(state.events).toEqual([{ kind: 'hit', player: 0, enemy: 'slab', count: 1 }]);
  });

  it('records a Bolt kill of a Chip as defeat only', () => {
    const state = newRun();
    addEnemy(state, 'chip', 50, 0, 1);
    addBolt(state, 50, 0);
    updateBolts(state);
    expect(state.events).toEqual([{ kind: 'defeat', player: 0, enemy: 'chip', count: 1 }]);
  });

  it('records nothing when a Pulse fires with no enemy near', () => {
    const state = newRun('brick');
    const brick = state.players[0]!;
    const pulse = weaponSlot(brick, 'pulse')!;
    pulse.timer = 1;
    expect(stepRun(state, [])).toBe(true);
    expect(pulse.timer).toBe(pulseTicks(brick, pulse));
    expect(state.events).toEqual([]);
  });

  it('aggregates a Pulse defeating 5 Cubes into one defeat entry with count 5', () => {
    const state = newRun('brick');
    for (let i = 0; i < 5; i++) addEnemy(state, 'cube', 10 * i, 0, 0.2);
    const brick = state.players[0]!;
    const pulse = weaponSlot(brick, 'pulse')!;
    pulse.timer = 1;
    firePulse(state, brick, pulse);
    expect(state.events).toEqual([
      { kind: 'defeat', player: 0, enemy: 'cube', count: 5 },
      { kind: 'pulse', player: 0, enemy: null, count: 1 },
    ]);
  });

  it('records hit when the Satellites touch a Cube that survives', () => {
    const state = newRun('orbit');
    const orbit = state.players[0]!;
    // After this call's advance, satellite 0 sits on the ring at (45 + 15, 0) = (60, 0).
    const satellites = weaponSlot(orbit, 'satellites')!;
    satellites.angle = (TURN - satelliteSpeed(orbit, satellites)) % TURN;
    addEnemy(state, 'cube', 60, 0, CUBE_HEALTH);
    fireSatellites(state, orbit, satellites);
    expect(state.events).toEqual([{ kind: 'hit', player: 0, enemy: 'cube', count: 1 }]);
  });

  it('records hurt once per tick however many enemies touch the hero', () => {
    const state = newRun();
    addEnemy(state, 'slab', 0, 0, 1000);
    addEnemy(state, 'slab', 1, 0, 1000);
    stepRun(state, []);
    expect(state.events.filter((event) => event.kind === 'hurt')).toEqual([
      { kind: 'hurt', player: 0, enemy: null, count: 1 },
    ]);
  });

  it('records gem and levelUp when a collected gem crosses a level, then a tick replaces them', () => {
    const state = newRun();
    state.players[0]!.xp = xpToNext(1) - 1;
    dropGem(state, 0, 0);
    expect(stepRun(state, [])).toBe(true);
    expect(state.events).toEqual([
      { kind: 'gem', player: 0, enemy: null, count: 1 },
      { kind: 'levelUp', player: 0, enemy: null, count: 1 },
    ]);
    // The offer holds the run; the choice replaces the events, then a quiet tick empties them.
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])).toBe(true);
    expect(stepRun(state, [])).toBe(true);
    expect(state.events).toEqual([]);
  });

  it('records gameOver (player -1) when the last hero dies; a step after it returns false', () => {
    const state = newRun();
    state.players[0]!.health = 1;
    addEnemy(state, 'slab', 0, 0, 1000);
    stepRun(state, []);
    expect(state.phase).toBe('over');
    expect(state.events).toContainEqual({ kind: 'hurt', player: 0, enemy: null, count: 1 });
    expect(state.events.at(-1)).toEqual({ kind: 'gameOver', player: -1, enemy: null, count: 1 });
    const events = state.events;
    expect(stepRun(state, [])).toBe(false);
    expect(state.events).toBe(events);
  });

  it('records no hurt and no gem in an invulnerable run', () => {
    const state = newRun('dash', true);
    addEnemy(state, 'slab', 0, 0, 1000);
    dropGem(state, 0, 0);
    const kinds = new Set<string>();
    for (let i = 0; i < 10; i++) {
      stepRun(state, []);
      for (const event of state.events) kinds.add(event.kind);
    }
    expect(kinds).toContain('fire');
    expect(kinds).not.toContain('hurt');
    expect(kinds).not.toContain('gem');
  });
});
