import { describe, expect, it } from 'vitest';
import { DASH_MAX_HEALTH, SPAWN_FIRST_TICK } from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import { PASSIVE_STATS, WEAPON_LEVELS } from '../../src/core/items';
import { createRun, stepRun } from '../../src/core/run';
import type { HeroKind, InputCommand, RunState } from '../../src/core/types';

/** Dash's speed without upgrades. */
const HERO_SPEED = HERO_STATS.dash.speed;

function newRun(playerCount = 1): RunState {
  const heroes: HeroKind[] = Array.from({ length: playerCount }, () => 'dash');
  return createRun({ seed: 1, heroes, invulnerable: false });
}

/** Position of player 0 after one tick with `command`, starting from (0, 0). */
function moveOnce(command: InputCommand): { x: number; y: number } {
  const state = newRun();
  stepRun(state, [command]);
  const player = state.players[0]!;
  return { x: player.x, y: player.y };
}

describe('createRun', () => {
  it('starts one player per hero at the origin with full health and an empty field', () => {
    const state = createRun({ seed: 1, heroes: ['dash', 'brick', 'orbit'], invulnerable: false });
    expect(state.players.map((p) => [p.id, p.hero, p.x, p.y, p.health])).toEqual([
      [0, 'dash', 0, 0, DASH_MAX_HEALTH],
      [1, 'brick', 0, 0, HERO_STATS.brick.maxHealth],
      [2, 'orbit', 0, 0, HERO_STATS.orbit.maxHealth],
    ]);
    const start = (item: 'bolt' | 'pulse' | 'satellites', timer: number) => ({
      weapons: [
        {
          item,
          level: 1,
          timer,
          angle: 0,
          rehits: [],
          strike: null,
          blocks: [],
          tiles: [],
          swipe: null,
          embers: [],
          volley: null,
          beats: 0,
        },
      ],
      passives: [],
    });
    expect(state.players.map((p) => p.build)).toEqual([
      start('bolt', 0),
      start('pulse', WEAPON_LEVELS.pulse[0]!.ticks),
      start('satellites', 0),
    ]);
    for (const player of state.players) {
      expect([player.level, player.xp, player.offersOwed, player.offer]).toEqual([1, 0, 0, null]);
      // Auto-pick Breather starts off in every run (specs/014-auto-pick-breather FR-006).
      expect(player.autoBreather).toBe(false);
    }
    expect(state).toMatchObject({
      tick: 0,
      phase: 'running',
      endReason: null,
      seed: 1,
      nextId: 1,
      nextSpawnTick: SPAWN_FIRST_TICK,
      enemies: [],
      bolts: [],
      kills: 0,
    });
  });

  it('gives start items after the hero weapon, skips invalid levels and fills health after them', () => {
    const state = createRun({
      seed: 1,
      heroes: ['dash'],
      invulnerable: false,
      startItems: [
        { item: 'pulse', level: 3 },
        { item: 'bolt', level: 8 },
        { item: 'sturdyFrame', level: 2 },
        { item: 'satellites', level: 9 },
        { item: 'gemPull', level: 0 },
      ],
    });
    const player = state.players[0]!;
    expect(player.build.weapons.map((s) => [s.item, s.level, s.timer])).toEqual([
      ['bolt', 8, 0],
      ['pulse', 3, WEAPON_LEVELS.pulse[2]!.ticks],
    ]);
    expect(player.build.passives).toEqual([{ item: 'sturdyFrame', level: 2 }]);
    expect(player.health).toBe(DASH_MAX_HEALTH + 2 * PASSIVE_STATS.sturdyFrame.step);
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
    state.enemies.push({ id: 99, kind: 'cube', x: 0, y: 0, px: 0, py: 0, health: 2 });
    state.players[0]!.health = 1;
    stepRun(state, []);
    expect(state.players[0]!.health).toBe(0);
    expect(state.phase).toBe('over');
    expect(state.endReason).toBe('died');
    const tick = state.tick;
    const frozen = JSON.stringify(state);
    stepRun(state, [{ moveX: 127, moveY: 0 }]);
    expect(state.tick).toBe(tick);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});
