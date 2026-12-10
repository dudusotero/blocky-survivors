import { describe, expect, it } from 'vitest';
import { stepUntil } from '../bounded';
import { CUBE_HEALTH, MAX_SATELLITES, ORBIT_HALF, SATELLITE_HALF } from '../../src/core/balance';
import { fireWeapons } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { WEAPON_LEVELS, WEAPON_TOP_LEVEL } from '../../src/core/items';
import { giveItem } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import {
  rehitTicks,
  satelliteCount,
  satelliteDamage,
  satelliteRing,
  satelliteSpeed,
} from '../../src/core/stats';
import { TURN, turnCosSin } from '../../src/core/trig';
import type { EnemyKind, HeroKind, RunState, WeaponSlot } from '../../src/core/types';
import {
  fireSatellites,
  outerSatellitePositions,
  satelliteGap,
  satellitePositions,
  segmentHitsSquare,
} from '../../src/core/weapons';

/** Upper bound for the calls before a Cube on Orbit is first hit (1 today). */
const MAX_CALLS_TO_FIRST_HIT = 60;

function orbitRun(): RunState {
  return createRun({ seed: 21, heroes: ['orbit'], invulnerable: false });
}

/** A run of `hero` holding the Satellites (Orbit's own, the others' as a start item). */
function satellitesRun(hero: HeroKind): RunState {
  const startItems = hero === 'orbit' ? [] : [{ item: 'satellites' as const, level: 1 }];
  return createRun({ seed: 21, heroes: [hero], invulnerable: false, startItems });
}

/** Player 0's Satellites slot. */
function slotOf(state: RunState): WeaponSlot {
  return state.players[0]!.build.weapons.find((slot) => slot.item === 'satellites')!;
}

/** Lowest level of the Satellites with `count` satellites, if any level has it. */
function levelWithCount(count: number): number | undefined {
  const index = WEAPON_LEVELS.satellites.findIndex((row) => row.count === count);
  return index < 0 ? undefined : index + 1;
}

/**
 * Smallest Chebyshev gap between `hero`'s body and `count` satellite squares on its ring at
 * `angle`, computed from the ring rule alone (45 past the body half, evenly spaced).
 */
function ringGap(hero: HeroKind, count: number, angle: number): number {
  const body = HERO_STATS[hero].half;
  const ring = 45 + body;
  let gap = Infinity;
  for (let i = 0; i < count; i++) {
    const { cos, sin } = turnCosSin(angle + (i * TURN) / count);
    gap = Math.min(
      gap,
      Math.max(Math.abs(ring * cos), Math.abs(ring * sin)) - body - SATELLITE_HALF,
    );
  }
  return gap;
}

function addCube(
  state: RunState,
  x: number,
  y: number,
  health = CUBE_HEALTH,
  kind: EnemyKind = 'cube',
): void {
  state.enemies.push({ id: state.nextId, kind, x, y, px: x, py: y, health });
  state.nextId += 1;
}

describe('Satellites (Orbit, spec 003 US3-1; specs/008-balance-lab US2, SC-003)', () => {
  it('stay on the ring, evenly spaced, and follow Orbit', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    orbit.x = 100;
    orbit.y = -40;
    for (let tick = 0; tick < 30; tick++) {
      fireWeapons(state);
      const positions = satellitePositions(orbit, slotOf(state));
      expect(positions).toHaveLength(2);
      for (const p of positions) {
        expect(Math.hypot(p.x - orbit.x, p.y - orbit.y)).toBeCloseTo(60, 9);
      }
      // Two satellites sit on opposite sides of Orbit.
      expect(positions[0]!.x + positions[1]!.x).toBeCloseTo(2 * orbit.x, 9);
      expect(positions[0]!.y + positions[1]!.y).toBeCloseTo(2 * orbit.y, 9);
    }
  });

  it('hit at the half of the kind: a Slab at (90, 0) is hit on the first call, a Cube there is not', () => {
    // A satellite on the ring of 60 reaches 60 + 12 + 22 = 94 into a Slab's centre but only
    // 60 + 12 + 12 = 84 into a Cube's; the tether stops at the satellite's centre.
    for (const [kind, hit] of [
      ['slab', true],
      ['cube', false],
    ] as const) {
      const state = orbitRun();
      const health = ENEMY_STATS[kind].health;
      addCube(state, 90, 0, health, kind);
      fireSatellites(state, state.players[0]!, slotOf(state));
      expect(state.enemies[0]!.health < health, kind).toBe(hit);
    }
  });

  it('sit on a ring 45 past the holder’s body: Dash 57, Brick 65, Orbit 60 (spec "Satellite ring")', () => {
    expect(
      HERO_KINDS.map((hero) => [hero, satelliteRing(satellitesRun(hero).players[0]!)]),
    ).toEqual([
      ['dash', 57],
      ['brick', 65],
      ['orbit', 60],
    ]);
    for (const hero of HERO_KINDS) {
      const state = satellitesRun(hero);
      const p = state.players[0]!;
      p.x = -30;
      p.y = 70;
      for (let tick = 0; tick < 20; tick++) {
        fireWeapons(state);
        for (const s of satellitePositions(p, slotOf(state))) {
          expect(Math.hypot(s.x - p.x, s.y - p.y), hero).toBeCloseTo(45 + HERO_STATS[hero].half, 9);
        }
      }
    }
  });

  it('keep a gap of at least 12 from every hero’s body for every count 2 to 8 at every angle (US2-1)', () => {
    expect(MAX_SATELLITES).toBe(8);
    for (const hero of HERO_KINDS) {
      for (let count = 2; count <= MAX_SATELLITES; count++) {
        let smallest = Infinity;
        for (let angle = 0; angle < TURN; angle++) {
          smallest = Math.min(smallest, ringGap(hero, count, angle));
        }
        expect(smallest, `${hero}, count ${count}`).toBeGreaterThanOrEqual(12);
      }
    }
  });

  it('report the same gap as the ring rule at every level the table reaches, for every hero', () => {
    for (const hero of HERO_KINDS) {
      const state = satellitesRun(hero);
      const p = state.players[0]!;
      const slot = slotOf(state);
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        slot.level = level;
        const count = WEAPON_LEVELS.satellites[level - 1]!.count;
        expect(levelWithCount(count)).toBeLessThanOrEqual(level);
        for (let angle = 0; angle < TURN; angle += 7) {
          slot.angle = angle;
          const gap = satelliteGap(p, slot);
          expect(gap).toBeCloseTo(ringGap(hero, count, angle), 9);
          for (const s of satellitePositions(p, slot)) {
            const distance = Math.max(Math.abs(s.x - p.x), Math.abs(s.y - p.y));
            expect(distance - HERO_STATS[hero].half - SATELLITE_HALF).toBeGreaterThanOrEqual(gap);
          }
        }
      }
    }
  });

  it.each<EnemyKind>(['cube', 'chip', 'slab'])(
    'hit a %s pressed against Orbit’s body within one turn at every Satellites level (US2-2)',
    (kind) => {
      const health = ENEMY_STATS[kind].health;
      const reach = ORBIT_HALF + ENEMY_STATS[kind].half;
      const sides = [-1, 0, 1].flatMap((sx) =>
        [-1, 0, 1].filter((sy) => sx !== 0 || sy !== 0).map((sy) => [sx * reach, sy * reach]),
      );
      // Every angle the weapon can reach: every speed of the table is even, so the angle is even.
      for (const row of WEAPON_LEVELS.satellites) expect(row.speed % 2).toBe(0);
      for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
        const state = orbitRun();
        const orbit = state.players[0]!;
        const slot = slotOf(state);
        slot.level = level;
        const damage = satelliteDamage(orbit, slot);
        const turn = Math.ceil(TURN / satelliteSpeed(orbit, slot));
        for (let phase = 0; phase < TURN; phase += 2) {
          for (const [x, y] of sides) {
            state.enemies = [];
            state.kills = 0;
            slot.rehits = [];
            slot.angle = phase;
            addCube(state, x!, y!, health, kind);
            let ticks = 0;
            while (state.kills === 0 && state.enemies[0]!.health === health && ticks < turn) {
              fireSatellites(state, orbit, slot);
              ticks += 1;
            }
            const after = state.enemies[0]?.health ?? 0;
            expect(after, `level ${level}, phase ${phase}, at ${x}, ${y}`).toBe(
              Math.max(0, health - damage),
            );
          }
        }
      }
    },
  );

  it('hit an enemy touched by a satellite and a tether in the same tick once', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    // After this call's advance, satellite 0 sits at (60, 0): a Cube at (50, 0) overlaps it and
    // the tether from (0, 0) to (60, 0) crosses it.
    const slot = slotOf(state);
    slot.angle = (TURN - satelliteSpeed(orbit, slot)) % TURN;
    addCube(state, 50, 0, 100);
    fireSatellites(state, orbit, slot);
    expect(state.enemies[0]!.health).toBe(100 - satelliteDamage(orbit, slot));
    expect(slot.rehits).toHaveLength(1);
    expect(state.events).toEqual([{ kind: 'hit', player: 0, enemy: 'cube', count: 1 }]);
  });

  it('test a tether against a square: crossing, touching a corner and missing', () => {
    // Crossing: through the middle, along an axis and straight down.
    expect(segmentHitsSquare(0, 0, 100, 0, 50, 5, 10)).toBe(true);
    expect(segmentHitsSquare(50, -100, 50, 100, 50, 0, 10)).toBe(true);
    expect(segmentHitsSquare(0, 0, 60, 60, 30, 30, 1)).toBe(true);
    // Ending inside the square.
    expect(segmentHitsSquare(0, 0, 45, 0, 50, 0, 10)).toBe(true);
    // Touching a corner (the square is closed): the corner (10, 10) of the square around (20, 20).
    expect(segmentHitsSquare(0, 20, 20, 0, 20, 20, 10)).toBe(true);
    expect(segmentHitsSquare(0, 0, 10, 10, 20, 20, 10)).toBe(true);
    // Missing: passing the corner, beside the square, stopping short and a parallel line outside.
    expect(segmentHitsSquare(0, 19, 19, 0, 20, 20, 10)).toBe(false);
    expect(segmentHitsSquare(0, 0, 100, 0, 50, 20, 10)).toBe(false);
    expect(segmentHitsSquare(0, 0, 30, 0, 50, 0, 10)).toBe(false);
    expect(segmentHitsSquare(70, -100, 70, 100, 50, 0, 10)).toBe(false);
  });

  it.each<EnemyKind>(['cube', 'slab'])(
    'do not hit the same %s again before the re-hit interval',
    (kind) => {
      const state = orbitRun();
      const orbit = state.players[0]!;
      const slot = slotOf(state);
      const damage = satelliteDamage(orbit, slot);
      addCube(state, 0, 0, 100, kind);
      const hitTicks: number[] = [];
      for (let tick = 0; tick < 300; tick++) {
        const before = state.enemies[0]!.health;
        fireSatellites(state, orbit, slot);
        if (state.enemies[0]!.health < before) hitTicks.push(state.tick);
        // At most one hit per tick; the tolerance only absorbs floating-point drift of the health.
        expect(before - state.enemies[0]!.health).toBeLessThanOrEqual(damage + 1e-9);
        state.tick += 1;
      }
      expect(hitTicks.length).toBeGreaterThan(2);
      for (let i = 1; i < hitTicks.length; i++) {
        expect(hitTicks[i]! - hitTicks[i - 1]!).toBeGreaterThanOrEqual(rehitTicks(orbit, slot));
      }
    },
  );

  it('forget killed Cubes the next tick and never remember more than the live Cubes', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    const slot = slotOf(state);
    addCube(state, 0, 0);
    stepUntil(
      () => slot.rehits.length > 0,
      () => fireSatellites(state, orbit, slot),
      MAX_CALLS_TO_FIRST_HIT,
      'first satellite hit',
    );
    const id = slot.rehits[0]!.enemy;
    state.enemies = []; // killed by another weapon
    fireSatellites(state, orbit, slot);
    expect(slot.rehits.some((entry) => entry.enemy === id)).toBe(false);

    const run = orbitRun();
    for (let tick = 0; tick < 3600 && run.phase === 'running'; tick++) {
      const player = run.players[0]!;
      const command =
        player.offer === null ? { moveX: 0, moveY: 0 } : { moveX: 0, moveY: 0, choice: 0 };
      stepRun(run, [command]);
      expect(slotOf(run).rehits.length).toBeLessThanOrEqual(run.enemies.length);
      expect(run.bolts).toHaveLength(0);
    }
  });

  it('gain satellites with their levels: 2 at level 1, 3 at level 2, as the table says', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    const slot = slotOf(state);
    expect(satellitePositions(orbit, slot)).toHaveLength(2);
    slot.level = 2;
    expect(satellitePositions(orbit, slot)).toHaveLength(3);
    for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
      slot.level = level;
      expect(satellitePositions(orbit, slot)).toHaveLength(
        WEAPON_LEVELS.satellites[level - 1]!.count,
      );
    }
  });

  it('kill a Cube within 30 s of a run without input, and never fire Bolts', () => {
    const state = orbitRun();
    for (let i = 0; i < 1800 && state.kills === 0; i++) {
      stepRun(state, [{ moveX: 0, moveY: 0 }]);
      expect(state.bolts).toHaveLength(0);
    }
    expect(state.kills).toBeGreaterThanOrEqual(1);
  });
});

describe('Satellites with passive items (specs/009-build-slots US3)', () => {
  it('reach 8 evenly spaced satellites at level 8 with Spare Parts 2', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    const slot = slotOf(state);
    slot.level = WEAPON_TOP_LEVEL;
    giveItem(orbit, 'spareParts', 2);
    expect(satelliteCount(orbit, slot)).toBe(
      WEAPON_LEVELS.satellites[WEAPON_TOP_LEVEL - 1]!.count + 2,
    );
    expect(satelliteCount(orbit, slot)).toBe(MAX_SATELLITES);
    orbit.x = 40;
    orbit.y = -25;
    const ring = satelliteRing(orbit);
    for (let tick = 0; tick < 40; tick++) {
      fireWeapons(state);
      const positions = satellitePositions(orbit, slot);
      expect(positions).toHaveLength(8);
      for (let i = 0; i < positions.length; i++) {
        const p = positions[i]!;
        const next = positions[(i + 1) % positions.length]!;
        const opposite = positions[(i + 4) % positions.length]!;
        expect(Math.hypot(p.x - orbit.x, p.y - orbit.y)).toBeCloseTo(ring, 9);
        // Equal chords between neighbours (an eighth of a turn) and opposite pairs through Orbit.
        expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeCloseTo(
          2 * ring * Math.sin(Math.PI / 8),
          9,
        );
        expect(p.x + opposite.x).toBeCloseTo(2 * orbit.x, 9);
        expect(p.y + opposite.y).toBeCloseTo(2 * orbit.y, 9);
      }
    }
  });

  it('keep a gap of at least 12 from every hero’s body with Wide Grid 0 and 5, at every count', () => {
    for (const hero of HERO_KINDS) {
      for (const wideGrid of [0, 5]) {
        for (const spareParts of [0, 1, 2]) {
          const state = satellitesRun(hero);
          const p = state.players[0]!;
          const slot = slotOf(state);
          if (wideGrid > 0) giveItem(p, 'wideGrid', wideGrid);
          if (spareParts > 0) giveItem(p, 'spareParts', spareParts);
          for (let level = 1; level <= WEAPON_TOP_LEVEL; level++) {
            slot.level = level;
            let smallest = Infinity;
            for (let angle = 0; angle < TURN; angle += 7) {
              slot.angle = angle;
              smallest = Math.min(smallest, satelliteGap(p, slot));
            }
            expect(
              smallest,
              `${hero}, Wide Grid ${wideGrid}, Spare Parts ${spareParts}, level ${level}`,
            ).toBeGreaterThanOrEqual(12);
          }
        }
      }
    }
  });
});

describe('Lodestar (specs/018-fusions research.md R8, SC-002)', () => {
  function lodestarRun(): RunState {
    const state = createRun({
      seed: 21,
      heroes: ['orbit'],
      invulnerable: true,
      startItems: [{ item: 'lodestar', level: 1 }],
    });
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    return state;
  }

  it('has an outer ring outerGap farther out that turns the other way', () => {
    const state = lodestarRun();
    const player = state.players[0]!;
    const slot = state.players[0]!.build.weapons[0]!;
    expect(slot.item).toBe('lodestar');
    const outerRing = satelliteRing(player) + 48;
    for (const angle of [0, 92, 1000]) {
      slot.angle = angle;
      const inner = satellitePositions(player, slot);
      const outer = outerSatellitePositions(player, slot);
      expect(outer).toHaveLength(inner.length);
      const { cos, sin } = turnCosSin(TURN - angle);
      expect(outer[0]!.x).toBeCloseTo(outerRing * cos, 9);
      expect(outer[0]!.y).toBeCloseTo(outerRing * sin, 9);
      for (const s of outer) expect(Math.hypot(s.x, s.y)).toBeCloseTo(outerRing, 9);
    }
    // The inner ring's angle grows (clockwise on screen), the outer ring's shrinks.
    slot.angle = 0;
    fireSatellites(state, player, slot);
    expect(slot.angle).toBe(satelliteSpeed(player, slot));
    const after = outerSatellitePositions(player, slot)[0]!;
    expect(after.y).toBeLessThan(0);
  });

  it('hits an enemy touched by both rings in one tick once, and the outer ring hits on its own', () => {
    const state = lodestarRun();
    const player = state.players[0]!;
    const slot = player.build.weapons[0]!;
    const ring = satelliteRing(player);
    const outerRing = ring + 48;
    // After the next advance satellite 0 of both rings lies on the x axis.
    slot.angle = TURN - satelliteSpeed(player, slot);
    state.enemies.push(
      { id: 500, kind: 'cube', x: ring, y: 0, px: ring, py: 0, health: 1e6 },
      { id: 501, kind: 'cube', x: outerRing, y: 0, px: outerRing, py: 0, health: 1e6 },
    );
    const damage = satelliteDamage(player, slot);
    fireSatellites(state, player, slot);
    expect(1e6 - state.enemies[0]!.health).toBeCloseTo(damage, 6);
    expect(slot.rehits.filter((entry) => entry.enemy === 500)).toHaveLength(1);
    // Cube 501's square starts 24 past the inner satellite's, under the outer satellite only.
    expect(outerRing - 12 - (ring + 12)).toBe(24);
    expect(1e6 - state.enemies[1]!.health).toBeCloseTo(damage, 6);
  });
});
