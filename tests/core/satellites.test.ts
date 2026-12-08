import { describe, expect, it } from 'vitest';
import { CUBE_HEALTH, SATELLITE_RING, SATELLITE_SPEED_STEP } from '../../src/core/balance';
import { fireWeapons } from '../../src/core/combat';
import { ENEMY_STATS } from '../../src/core/enemies';
import { createRun, stepRun } from '../../src/core/run';
import { TURN } from '../../src/core/trig';
import type { EnemyKind, RunState } from '../../src/core/types';
import { rehitInterval, satelliteSpeed, UPGRADE_MAX_LEVEL } from '../../src/core/upgrades';
import { fireSatellites, satellitePositions } from '../../src/core/weapons';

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

describe('Satellites (Orbit, US3-1, SC-002, SC-004)', () => {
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

  it('hit at the half of the kind: a Slab at (60, 0) is hit on the first call, a Cube there is not', () => {
    // A satellite reaches 12 + 22 = 34 into a Slab's centre but only 12 + 12 = 24 into a Cube's.
    for (const [kind, hit] of [
      ['slab', true],
      ['cube', false],
    ] as const) {
      const state = orbitRun();
      const health = ENEMY_STATS[kind].health;
      addCube(state, 60, 0, health, kind);
      fireSatellites(state, state.players[0]!);
      expect(state.enemies[0]!.health < health, kind).toBe(hit);
    }
  });

  it.each<EnemyKind>(['cube', 'chip'])(
    'hit a %s on Orbit’s centre within one turn at every Swift Orbit level and satellite count (review note b)',
    (kind) => {
      const health = ENEMY_STATS[kind].health;
      // Every angle the weapon can reach: speeds are multiples of SATELLITE_SPEED_STEP from 0.
      for (let speed = 0; speed <= UPGRADE_MAX_LEVEL; speed++) {
        for (let extra = 0; extra <= UPGRADE_MAX_LEVEL; extra++) {
          for (let phase = 0; phase < TURN; phase += SATELLITE_SPEED_STEP) {
            const state = orbitRun();
            const orbit = state.players[0]!;
            orbit.upgrades.satelliteSpeed = speed;
            orbit.upgrades.satelliteCount = extra;
            orbit.orbitAngle = phase;
            addCube(state, 0, 0, health, kind);
            const turn = Math.ceil(TURN / satelliteSpeed(orbit));
            let ticks = 0;
            while (state.kills === 0 && state.enemies[0]!.health === health && ticks < turn) {
              fireSatellites(state, orbit);
              ticks += 1;
            }
            // A Chip falls to the hit; a Cube loses one health.
            const after = state.enemies[0]?.health ?? 0;
            expect(after, `speed ${speed}, extra ${extra}, phase ${phase}`).toBe(health - 1);
          }
        }
      }
    },
  );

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
        expect(before - state.enemies[0]!.health).toBeLessThanOrEqual(1);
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
