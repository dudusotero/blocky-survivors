import { describe, expect, it } from 'vitest';
import { HERO_MAX_HEALTH, HERO_SPEED, SPAWN_FIRST_TICK } from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState } from '../../src/core/types';

function newRun(playerCount = 1): RunState {
  return createRun({ seed: 1, playerCount, invulnerable: false });
}

/** Position of player 0 after one tick with `command`, starting from (0, 0). */
function moveOnce(command: InputCommand): { x: number; y: number } {
  const state = newRun();
  stepRun(state, [command]);
  const player = state.players[0]!;
  return { x: player.x, y: player.y };
}

describe('createRun', () => {
  it('starts every player as Dash at the origin with full health and an empty field', () => {
    const state = newRun(2);
    expect(state.players.map((p) => [p.id, p.hero, p.x, p.y, p.health])).toEqual([
      [0, 'dash', 0, 0, HERO_MAX_HEALTH],
      [1, 'dash', 0, 0, HERO_MAX_HEALTH],
    ]);
    expect(state).toMatchObject({
      tick: 0,
      phase: 'running',
      seed: 1,
      nextId: 1,
      nextSpawnTick: SPAWN_FIRST_TICK,
      cubes: [],
      bolts: [],
      kills: 0,
    });
  });
});

describe('hero movement', () => {
  it('moves at full speed in each direction', () => {
    expect(moveOnce({ moveX: 127, moveY: 0 })).toEqual({ x: HERO_SPEED, y: 0 });
    expect(moveOnce({ moveX: -127, moveY: 0 })).toEqual({ x: -HERO_SPEED, y: 0 });
    expect(moveOnce({ moveX: 0, moveY: 127 })).toEqual({ x: 0, y: HERO_SPEED });
    expect(moveOnce({ moveX: 0, moveY: -127 })).toEqual({ x: 0, y: -HERO_SPEED });
  });

  it('moves diagonally at the same speed as straight', () => {
    const { x, y } = moveOnce({ moveX: 127, moveY: -127 });
    expect(Math.sqrt(x * x + y * y)).toBeCloseTo(HERO_SPEED, 12);
    expect(x).toBeCloseTo(-y, 12);
  });

  it('stays still when the axes cancel out', () => {
    expect(moveOnce({ moveX: 0, moveY: 0 })).toEqual({ x: 0, y: 0 });
    expect(moveOnce({ moveX: 0, moveY: 127 }).x).toBe(0);
  });

  it('moves slower for a partial joystick offset', () => {
    expect(moveOnce({ moveX: 64, moveY: 0 }).x).toBeCloseTo((HERO_SPEED * 64) / 127, 12);
  });

  it('keeps the previous position for drawing between ticks', () => {
    const state = newRun();
    stepRun(state, [{ moveX: 127, moveY: 0 }]);
    stepRun(state, [{ moveX: 127, moveY: 0 }]);
    const player = state.players[0]!;
    expect([player.px, player.x]).toEqual([HERO_SPEED, 2 * HERO_SPEED]);
  });

  it('does not move a player without health', () => {
    const state = newRun(2);
    state.players[0]!.health = 0;
    stepRun(state, [
      { moveX: 127, moveY: 0 },
      { moveX: 127, moveY: 0 },
    ]);
    expect(state.players.map((p) => p.x)).toEqual([0, HERO_SPEED]);
  });
});

describe('game over', () => {
  it('ends the run when no player is living and then stops stepping', () => {
    const state = newRun();
    state.cubes.push({ id: 99, x: 0, y: 0, px: 0, py: 0, health: 2 });
    state.players[0]!.health = 1;
    stepRun(state, []);
    expect(state.players[0]!.health).toBe(0);
    expect(state.phase).toBe('over');
    const tick = state.tick;
    const frozen = JSON.stringify(state);
    stepRun(state, [{ moveX: 127, moveY: 0 }]);
    expect(state.tick).toBe(tick);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});
