import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { CHIP_SPEED } from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import type { EnemyKind, HeroKind } from '../../src/core/types';
import {
  applyTick,
  createCharacterMemory,
  realTimeIdleFrame,
  shownFrame,
  type ViewState,
  walkRate,
} from '../../src/render/characterView';

type Hero = ViewState['players'][number];
type Foe = ViewState['enemies'][number];

function hero(id: number, x: number, px: number, opts: Partial<Hero> = {}): Hero {
  return { id, hero: 'dash' as HeroKind, x, y: 0, px, py: 0, health: 100, ...opts };
}

function foe(id: number, x: number, px: number, kind: EnemyKind = 'cube', y = 0): Foe {
  return { id, kind, x, y, px, py: y, health: 10 };
}

function state(tick: number, players: Hero[], enemies: Foe[] = []): ViewState {
  return { tick, players, enemies };
}

describe('walk and idle (spec US1 scenario 1, research.md R4)', () => {
  it('walks while moving and idles while standing, from frame id mod count', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 3, 0)], [foe(7, 50, 50), foe(9, 52, 51)]));
    expect(memory.heroes.get(0)).toMatchObject({ animation: 'walk', phase: 0 });
    // Standing enemies start their idle on different frames: 7 mod 4 and 9 mod 4.
    expect(memory.enemies.get(7)).toMatchObject({ animation: 'idle', phase: 3 });
    expect(memory.enemies.get(9)).toMatchObject({ animation: 'walk', phase: 3 });
    const cube = VISUALS['enemy.cube'];
    expect(shownFrame(cube, memory.enemies.get(7)!)).toBe('cube/idle/3');
    expect(shownFrame(cube, memory.enemies.get(9)!)).toBe('cube/walk/3');
    // The hero stops: idle from frame 0 (id 0).
    applyTick(memory, state(2, [hero(0, 3, 3)]));
    expect(memory.heroes.get(0)).toMatchObject({ animation: 'idle', phase: 0, frameRate: 5 });
  });

  it('advances phase by rate / 60 per tick, and nothing while the tick stands still', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 3, 0)]));
    applyTick(memory, state(2, [hero(0, 6, 3)]));
    expect(memory.heroes.get(0)!.phase).toBeCloseTo(12 / 60);
    applyTick(memory, state(2, [hero(0, 6, 3)]));
    applyTick(memory, state(2, [hero(0, 6, 3)]));
    expect(memory.heroes.get(0)!.phase).toBeCloseTo(12 / 60);
    // Several ticks at once advance once per tick.
    applyTick(memory, state(7, [hero(0, 9, 6)]));
    expect(memory.heroes.get(0)!.phase).toBeCloseTo(72 / 60);
  });

  it('rates walks by speed: Dash 12, Brick 8, Chip 13.2, Cube and Slab 6, capped at 14', () => {
    expect(walkRate(HERO_STATS.dash.speed)).toBeCloseTo(12);
    expect(walkRate(HERO_STATS.brick.speed)).toBeCloseTo(8);
    expect(walkRate(HERO_STATS.dash.speed)).toBeGreaterThan(walkRate(HERO_STATS.brick.speed));
    expect(walkRate(CHIP_SPEED)).toBeCloseTo(13.2);
    expect(walkRate(1)).toBe(6);
    expect(walkRate(1.2)).toBe(6);
    expect(walkRate(10)).toBe(14);
  });

  it('drops the memory of characters gone', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 0, 0)], [foe(4, 9, 9), foe(5, 9, 9)]));
    applyTick(memory, state(2, [hero(0, 0, 0)], [foe(5, 9, 9)]));
    expect([...memory.enemies.keys()]).toEqual([5]);
  });

  it('idles on real time on the pause screen at 5 fps', () => {
    const dash = VISUALS['hero.dash'];
    expect(realTimeIdleFrame(dash, 0)).toBe('dash/idle/0');
    expect(realTimeIdleFrame(dash, 199)).toBe('dash/idle/0');
    expect(realTimeIdleFrame(dash, 200)).toBe('dash/idle/1');
    expect(realTimeIdleFrame(dash, 800)).toBe('dash/idle/0');
  });
});

describe('facing (spec US1 scenario 2, research.md R4)', () => {
  it('turns a hero to its last sideways move and keeps it going straight up or down', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 0, 0)]));
    expect(memory.heroes.get(0)!.flipX).toBe(false);
    applyTick(memory, state(2, [hero(0, -3, 0)]));
    expect(memory.heroes.get(0)!.flipX).toBe(true);
    applyTick(memory, state(3, [hero(0, -3, -3, { y: 3, py: 0 })]));
    expect(memory.heroes.get(0)!.flipX).toBe(true);
    applyTick(memory, state(4, [hero(0, -3, -3)]));
    expect(memory.heroes.get(0)!.flipX).toBe(true);
    applyTick(memory, state(5, [hero(0, 0, -3)]));
    expect(memory.heroes.get(0)!.flipX).toBe(false);
  });

  it('turns an enemy toward the nearest living hero beyond the 4-unit dead zone', () => {
    const memory = createCharacterMemory();
    // The hero at x 0 is left of the enemy at 100: mirrored.
    applyTick(memory, state(1, [hero(0, 0, 0)], [foe(3, 100, 100)]));
    expect(memory.enemies.get(3)!.flipX).toBe(true);
    // Crowd shoves of under 4 units past the hero never flip it.
    for (let t = 2; t < 12; t++) {
      const x = t % 2 === 0 ? 3 : -3;
      applyTick(memory, state(t, [hero(0, 0, 0)], [foe(3, x, -x)]));
      expect(memory.enemies.get(3)!.flipX, `tick ${t}`).toBe(true);
    }
    // Past the dead zone it turns.
    applyTick(memory, state(12, [hero(0, 0, 0)], [foe(3, -5, -3)]));
    expect(memory.enemies.get(3)!.flipX).toBe(false);
  });

  it('faces the nearest living hero, ties to the lower id, and keeps its side with none alive', () => {
    const memory = createCharacterMemory();
    const left = hero(0, -50, -50);
    const right = hero(1, 50, 50);
    applyTick(memory, state(1, [left, right], [foe(5, 0, 0)]));
    expect(memory.enemies.get(5)!.flipX).toBe(true);
    applyTick(memory, state(2, [{ ...left, health: 0 }, right], [foe(5, 0, 0)]));
    expect(memory.enemies.get(5)!.flipX).toBe(false);
    applyTick(
      memory,
      state(
        3,
        [
          { ...left, health: 0 },
          { ...right, health: 0 },
        ],
        [foe(5, 0, 0)],
      ),
    );
    expect(memory.enemies.get(5)!.flipX).toBe(false);
  });
});
