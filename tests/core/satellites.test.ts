import { describe, expect, it } from 'vitest';
import { CUBE_HEALTH, SATELLITE_RING, SATELLITE_SPEED_STEP } from '../../src/core/balance';
import { fireWeapons } from '../../src/core/combat';
import { createRun, stepRun } from '../../src/core/run';
import { TURN } from '../../src/core/trig';
import type { RunState } from '../../src/core/types';
import { rehitInterval, satelliteSpeed, UPGRADE_MAX_LEVEL } from '../../src/core/upgrades';
import { fireSatellites, satellitePositions } from '../../src/core/weapons';

function orbitRun(): RunState {
  return createRun({ seed: 21, heroes: ['orbit'], invulnerable: false });
}

function addCube(state: RunState, x: number, y: number, health = CUBE_HEALTH): void {
  state.cubes.push({ id: state.nextId, x, y, px: x, py: y, health });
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

  it('hit a Cube on Orbit’s centre within one turn at every Swift Orbit level and satellite count (review note b)', () => {
    // Every angle the weapon can reach: speeds are multiples of SATELLITE_SPEED_STEP from 0.
    for (let speed = 0; speed <= UPGRADE_MAX_LEVEL; speed++) {
      for (let extra = 0; extra <= UPGRADE_MAX_LEVEL; extra++) {
        for (let phase = 0; phase < TURN; phase += SATELLITE_SPEED_STEP) {
          const state = orbitRun();
          const orbit = state.players[0]!;
          orbit.upgrades.satelliteSpeed = speed;
          orbit.upgrades.satelliteCount = extra;
          orbit.orbitAngle = phase;
          addCube(state, 0, 0);
          const turn = Math.ceil(TURN / satelliteSpeed(orbit));
          let ticks = 0;
          while (state.cubes[0]!.health === CUBE_HEALTH && ticks < turn) {
            fireSatellites(state, orbit);
            ticks += 1;
          }
          expect(state.cubes[0]!.health, `speed ${speed}, extra ${extra}, phase ${phase}`).toBe(
            CUBE_HEALTH - 1,
          );
        }
      }
    }
  });

  it('do not hit the same Cube again before the re-hit interval', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    addCube(state, 0, 0, 100);
    const hitTicks: number[] = [];
    for (let tick = 0; tick < 300; tick++) {
      const before = state.cubes[0]!.health;
      fireSatellites(state, orbit);
      if (state.cubes[0]!.health < before) hitTicks.push(state.tick);
      expect(before - state.cubes[0]!.health).toBeLessThanOrEqual(1);
      state.tick += 1;
    }
    expect(hitTicks.length).toBeGreaterThan(2);
    for (let i = 1; i < hitTicks.length; i++) {
      expect(hitTicks[i]! - hitTicks[i - 1]!).toBeGreaterThanOrEqual(rehitInterval(orbit));
    }
  });

  it('forget killed Cubes the next tick and never remember more than the live Cubes', () => {
    const state = orbitRun();
    const orbit = state.players[0]!;
    addCube(state, 0, 0);
    while (orbit.rehits.length === 0) fireSatellites(state, orbit);
    const id = orbit.rehits[0]!.cube;
    state.cubes = []; // killed by another weapon
    fireSatellites(state, orbit);
    expect(orbit.rehits.some((entry) => entry.cube === id)).toBe(false);

    const run = orbitRun();
    for (let tick = 0; tick < 3600 && run.phase === 'running'; tick++) {
      const player = run.players[0]!;
      const command =
        player.offer === null ? { moveX: 0, moveY: 0 } : { moveX: 0, moveY: 0, choice: 0 };
      stepRun(run, [command]);
      expect(run.players[0]!.rehits.length).toBeLessThanOrEqual(run.cubes.length);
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
