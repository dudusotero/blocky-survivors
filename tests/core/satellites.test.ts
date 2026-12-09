import { describe, expect, it } from 'vitest';
import {
  CUBE_HEALTH,
  ORBIT_HALF,
  SATELLITE_DAMAGE,
  SATELLITE_RING,
  SATELLITE_SPEED_STEP,
} from '../../src/core/balance';
import { fireWeapons } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { createRun, stepRun } from '../../src/core/run';
import { TURN } from '../../src/core/trig';
import type { EnemyKind, RunState } from '../../src/core/types';
import { rehitInterval, satelliteSpeed, UPGRADE_MAX_LEVEL } from '../../src/core/upgrades';
import {
  fireSatellites,
  satelliteGap,
  satellitePositions,
  segmentHitsSquare,
} from '../../src/core/weapons';

function orbitRun(): RunState {
  return createRun({ seed: 21, heroes: ['orbit'], invulnerable: false });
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
      const positions = satellitePositions(orbit);
      expect(positions).toHaveLength(2);
      for (const p of positions) {
        expect(Math.hypot(p.x - orbit.x, p.y - orbit.y)).toBeCloseTo(SATELLITE_RING, 9);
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
      fireSatellites(state, state.players[0]!);
      expect(state.enemies[0]!.health < health, kind).toBe(hit);
    }
  });

  it('keep a gap of at least 12 from Orbit’s body for every count 2 to 7 at every angle (US2-1)', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    for (let extra = 0; extra <= UPGRADE_MAX_LEVEL; extra++) {
      orbit.upgrades.satelliteCount = extra;
      let smallest = Infinity;
      for (let angle = 0; angle < TURN; angle++) {
        orbit.orbitAngle = angle;
        const gap = satelliteGap(orbit);
        smallest = Math.min(smallest, gap);
        for (const s of satellitePositions(orbit)) {
          const distance = Math.max(Math.abs(s.x - orbit.x), Math.abs(s.y - orbit.y));
          expect(distance - ORBIT_HALF - 12).toBeGreaterThanOrEqual(gap);
        }
      }
      expect(smallest, `count ${2 + extra}`).toBeGreaterThanOrEqual(12);
    }
  });

  it.each<EnemyKind>(['cube', 'chip', 'slab'])(
    'hit a %s pressed against Orbit’s body within one turn at every Swift Orbit level and satellite count (US2-2)',
    (kind) => {
      const health = ENEMY_STATS[kind].health;
      const reach = ORBIT_HALF + ENEMY_STATS[kind].half;
      const sides = [-1, 0, 1].flatMap((sx) =>
        [-1, 0, 1].filter((sy) => sx !== 0 || sy !== 0).map((sy) => [sx * reach, sy * reach]),
      );
      // Every angle the weapon can reach: speeds are multiples of SATELLITE_SPEED_STEP from 0.
      for (let speed = 0; speed <= UPGRADE_MAX_LEVEL; speed++) {
        for (let extra = 0; extra <= UPGRADE_MAX_LEVEL; extra++) {
          const state = orbitRun();
          const orbit = state.players[0]!;
          orbit.upgrades.satelliteSpeed = speed;
          orbit.upgrades.satelliteCount = extra;
          const turn = Math.ceil(TURN / satelliteSpeed(orbit));
          for (let phase = 0; phase < TURN; phase += SATELLITE_SPEED_STEP) {
            for (const [x, y] of sides) {
              state.enemies = [];
              state.kills = 0;
              orbit.rehits = [];
              orbit.orbitAngle = phase;
              addCube(state, x!, y!, health, kind);
              let ticks = 0;
              while (state.kills === 0 && state.enemies[0]!.health === health && ticks < turn) {
                fireSatellites(state, orbit);
                ticks += 1;
              }
              const after = state.enemies[0]?.health ?? 0;
              expect(after, `speed ${speed}, extra ${extra}, phase ${phase}, at ${x}, ${y}`).toBe(
                Math.max(0, health - SATELLITE_DAMAGE),
              );
            }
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
    orbit.orbitAngle = (TURN - satelliteSpeed(orbit)) % TURN;
    addCube(state, 50, 0, 100);
    fireSatellites(state, orbit);
    expect(state.enemies[0]!.health).toBe(100 - SATELLITE_DAMAGE);
    expect(orbit.rehits).toHaveLength(1);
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
      addCube(state, 0, 0, 100, kind);
      const hitTicks: number[] = [];
      for (let tick = 0; tick < 300; tick++) {
        const before = state.enemies[0]!.health;
        fireSatellites(state, orbit);
        if (state.enemies[0]!.health < before) hitTicks.push(state.tick);
        expect(before - state.enemies[0]!.health).toBeLessThanOrEqual(SATELLITE_DAMAGE);
        state.tick += 1;
      }
      expect(hitTicks.length).toBeGreaterThan(2);
      for (let i = 1; i < hitTicks.length; i++) {
        expect(hitTicks[i]! - hitTicks[i - 1]!).toBeGreaterThanOrEqual(rehitInterval(orbit));
      }
    },
  );

  it('forget killed Cubes the next tick and never remember more than the live Cubes', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    addCube(state, 0, 0);
    while (orbit.rehits.length === 0) fireSatellites(state, orbit);
    const id = orbit.rehits[0]!.enemy;
    state.enemies = []; // killed by another weapon
    fireSatellites(state, orbit);
    expect(orbit.rehits.some((entry) => entry.enemy === id)).toBe(false);

    const run = orbitRun();
    for (let tick = 0; tick < 3600 && run.phase === 'running'; tick++) {
      const player = run.players[0]!;
      const command =
        player.offer === null ? { moveX: 0, moveY: 0 } : { moveX: 0, moveY: 0, choice: 0 };
      stepRun(run, [command]);
      expect(run.players[0]!.rehits.length).toBeLessThanOrEqual(run.enemies.length);
      expect(run.bolts).toHaveLength(0);
    }
  });

  it('gain a third satellite with Extra Satellite', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    expect(satellitePositions(orbit)).toHaveLength(2);
    orbit.upgrades.satelliteCount = 1;
    expect(satellitePositions(orbit)).toHaveLength(3);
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
