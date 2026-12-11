import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { CHIP_SPEED } from '../../src/core/balance';
import { HERO_STATS } from '../../src/core/heroes';
import type { EnemyKind, HeroKind } from '../../src/core/types';
import {
  applyTick,
  barFlash,
  createCharacterMemory,
  FLOAT_BOB,
  floatOffset,
  HIT_STRENGTH,
  realTimeIdleFrame,
  shownFrame,
  tintOf,
  type ViewState,
  walkRate,
} from '../../src/render/characterView';

type Hero = ViewState['players'][number];
type Foe = ViewState['enemies'][number];

function hero(id: number, x: number, px: number, opts: Partial<Hero> = {}): Hero {
  return { id, hero: 'dash' as HeroKind, x, y: 0, px, py: 0, health: 100, ...opts };
}

function foe(id: number, x: number, px: number, kind: EnemyKind = 'cube', y = 0, health = 10): Foe {
  return { id, kind, x, y, px, py: y, health };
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

  it('starts again from frame id mod count on every animation change', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 0, 0)], [foe(6, 50, 49)]));
    for (let t = 2; t < 20; t++) applyTick(memory, state(t, [hero(0, 0, 0)], [foe(6, 50, 49)]));
    const cube = VISUALS['enemy.cube'];
    const walkStart = 6 % cube.walk!.frames.length;
    expect(memory.enemies.get(6)!.phase).toBeGreaterThan(walkStart + 1);
    // walk → idle → walk: each start is id mod count, so a crowd never falls back in step.
    applyTick(memory, state(20, [hero(0, 0, 0)], [foe(6, 50, 50)]));
    expect(memory.enemies.get(6)).toMatchObject({
      animation: 'idle',
      phase: 6 % cube.idle!.frames.length,
    });
    applyTick(memory, state(21, [hero(0, 0, 0)], [foe(6, 51, 50)]));
    expect(memory.enemies.get(6)).toMatchObject({ animation: 'walk', phase: walkStart });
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
    // Facing right, shoves of under 4 units to the hero's right never turn it back.
    for (let t = 13; t < 23; t++) {
      const x = t % 2 === 0 ? 3 : -3;
      applyTick(memory, state(t, [hero(0, 0, 0)], [foe(3, x, -x)]));
      expect(memory.enemies.get(3)!.flipX, `tick ${t}`).toBe(false);
    }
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

  it('keeps a mirrored enemy mirrored when no hero lives', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, -50, -50)], [foe(5, 0, 0)]));
    expect(memory.enemies.get(5)!.flipX).toBe(true);
    applyTick(memory, state(2, [hero(0, 50, 50, { health: 0 })], [foe(5, 0, 0)]));
    expect(memory.enemies.get(5)!.flipX).toBe(true);
  });
});

describe('Streak turns instead of mirroring (specs/024-bosses-streak-glyph research.md R12)', () => {
  /** Streak (id 5) moving from (px, py) to (x, y); the hero stands far to its left. */
  function streak(
    tick: number,
    x: number,
    y: number,
    px: number,
    py: number,
    warnings: ViewState['warnings'] = [],
  ): ViewState {
    return {
      tick,
      players: [hero(0, -500, -500)],
      enemies: [{ id: 5, kind: 'streak', x, y, px, py, health: 60 }],
      warnings,
    };
  }

  it('turns toward its movement, keeps the last angle while still, and never flips', () => {
    const memory = createCharacterMemory();
    applyTick(memory, streak(1, 0, 2, 0, 0));
    expect(memory.enemies.get(5)!.angle).toBeCloseTo(90, 10);
    applyTick(memory, streak(2, -2, 2, 0, 2));
    expect(memory.enemies.get(5)!.angle).toBeCloseTo(180, 10);
    applyTick(memory, streak(3, -2, 2, -2, 2));
    expect(memory.enemies.get(5)!.angle).toBeCloseTo(180, 10);
    for (const t of [1, 2, 3]) expect(memory.enemies.get(5)!.flipX, `tick ${t}`).toBe(false);
  });

  it("faces its path's first lane while it warns", () => {
    const memory = createCharacterMemory();
    applyTick(memory, streak(1, 0, 0, 0, 0, [{ boss: 5, shape: 'path', angle: 630 }]));
    expect(memory.enemies.get(5)!.angle).toBe(45);
    expect(memory.enemies.get(5)!.flipX).toBe(false);
  });

  it('leaves every other character at angle 0', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 5, 0)], [foe(3, 100, 90)]));
    expect([memory.heroes.get(0)!.angle, memory.enemies.get(3)!.angle]).toEqual([0, 0]);
  });
});

describe('Glyph floats and is never mirrored (specs/024-bosses-streak-glyph research.md R12)', () => {
  it('never flips Glyph whichever side the hero is on, and bobs ±3 px over 90 ticks', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, -500, -500)], [foe(5, 0, 0, 'glyph')]));
    expect(memory.enemies.get(5)!.flipX).toBe(false);
    applyTick(memory, state(2, [hero(0, 500, 500)], [foe(5, 0, 0, 'glyph')]));
    expect(memory.enemies.get(5)!.flipX).toBe(false);
    expect(floatOffset(0)).toBeCloseTo(0, 10);
    expect(floatOffset(22.5)).toBeCloseTo(FLOAT_BOB, 10);
    expect(floatOffset(67.5)).toBeCloseTo(-FLOAT_BOB, 10);
    expect(floatOffset(90)).toBeCloseTo(0, 10);
  });
});

describe('hit feedback (spec US2 scenarios 1 and 2, research.md R4)', () => {
  it('tints an enemy hit for exactly 6 ticks after its last drop, renewed by a new drop', () => {
    const memory = createCharacterMemory();
    const tintAt = (t: number, health: number) => {
      applyTick(memory, state(t, [hero(0, 0, 0)], [foe(2, 9, 9, 'cube', 0, health)]));
      return tintOf(memory.enemies.get(2)!, t, false);
    };
    expect(tintAt(1, 10)).toBeNull();
    expect(tintAt(2, 8)).toEqual({ kind: 'hit', strength: HIT_STRENGTH[0] });
    let last = 1;
    for (let t = 3; t <= 7; t++) {
      const tint = tintAt(t, 8);
      expect(tint?.kind, `tick ${t}`).toBe('hit');
      // The additive flash is strongest first and falls every tick (specs/017-power-glow R8).
      expect(tint!.strength, `tick ${t}`).toBeLessThan(last);
      expect(tint!.strength, `tick ${t}`).toBeGreaterThan(0);
      last = tint!.strength;
    }
    expect(tintAt(8, 8)).toBeNull();
    expect(tintAt(9, 6)).toEqual({ kind: 'hit', strength: HIT_STRENGTH[0] });
    expect(tintAt(14, 6)).toEqual({ kind: 'hit', strength: HIT_STRENGTH[5] });
    expect(tintAt(15, 6)).toBeNull();
  });

  it('tints a hero hurt without a gap while hit every tick, full for 12 ticks then fading', () => {
    const memory = createCharacterMemory();
    const at = (t: number, health: number) => {
      applyTick(memory, state(t, [hero(0, 0, 0, { health })]));
      const drawn = memory.heroes.get(0)!;
      return { tint: tintOf(drawn, t, true), flash: barFlash(drawn, t) };
    };
    at(1, 100);
    for (let t = 2; t <= 40; t++) {
      expect(at(t, 100 - t), `tick ${t}`).toEqual({
        tint: { kind: 'hurt', strength: 1 },
        flash: true,
      });
    }
    // The last drop was at tick 40.
    for (let t = 41; t <= 51; t++) expect(at(t, 60), `tick ${t}`).toMatchObject({ flash: true });
    const fading: number[] = [];
    for (let t = 52; t <= 63; t++) {
      const { tint, flash } = at(t, 60);
      expect(flash, `tick ${t}`).toBe(false);
      expect(tint?.kind, `tick ${t}`).toBe('hurt');
      fading.push(tint!.kind === 'hurt' ? tint!.strength : NaN);
    }
    expect(fading[0]).toBeLessThan(1);
    for (let k = 1; k < fading.length; k++) expect(fading[k]).toBeLessThan(fading[k - 1]!);
    expect(fading[fading.length - 1]).toBeGreaterThan(0);
    expect(at(64, 60)).toEqual({ tint: null, flash: false });
  });

  it('never flashes on regeneration, and holds while the tick stands still', () => {
    const memory = createCharacterMemory();
    applyTick(memory, state(1, [hero(0, 0, 0, { health: 50 })]));
    applyTick(memory, state(2, [hero(0, 0, 0, { health: 51 })]));
    expect(tintOf(memory.heroes.get(0)!, 2, true)).toBeNull();
    expect(barFlash(memory.heroes.get(0)!, 2)).toBe(false);
    applyTick(memory, state(3, [hero(0, 0, 0, { health: 40 })]));
    // The run stands at tick 3 (paused, an offer): the tint and the flash stay as they are.
    for (let k = 0; k < 5; k++) applyTick(memory, state(3, [hero(0, 0, 0, { health: 40 })]));
    expect(memory.heroes.get(0)!.lastDrop).toBe(3);
    expect(tintOf(memory.heroes.get(0)!, 3, true)).toEqual({ kind: 'hurt', strength: 1 });
  });
});
