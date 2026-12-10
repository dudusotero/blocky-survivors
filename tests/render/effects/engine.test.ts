import { describe, expect, it } from 'vitest';
import { createRun } from '../../../src/core/run';
import type { Enemy, EnemyKind, RunState } from '../../../src/core/types';
import { type Detector, EffectsEngine } from '../../../src/render/effects/engine';
import { createViewRandom } from '../../../src/render/effects/random';
import { createEffects } from '../../../src/render/effects/service';

function run(): RunState {
  return createRun({ seed: 7, heroes: ['dash'], invulnerable: false });
}

function enemy(id: number, kind: EnemyKind = 'cube'): Enemy {
  return { id, kind, x: id * 10, y: 0, px: id * 10, py: 0, health: 10 };
}

/** A shatter detector as slice 3 builds it: an enemy of the previous tick gone now. */
const shatter: Detector = (state, memory, start) => {
  const alive = new Set(state.enemies.map((e) => e.id));
  for (const [id, last] of memory.enemies) {
    if (!alive.has(id)) {
      start({
        kind: 'shatter',
        player: 0,
        x: last.x,
        y: last.y,
        duration: 20,
        colors: [0xffffff],
        burst: { count: 6, life: 20, speed: [1, 2], size: 4 },
      });
    }
  }
};

function engine() {
  const service = createEffects();
  const fx = new EffectsEngine(service, createViewRandom(1));
  return { service, fx };
}

describe('effects engine (specs/017-power-glow research.md R4, R15, FR-007)', () => {
  it('counts a start even when it ends before any frame is drawn', () => {
    const { service, fx } = engine();
    fx.register((state, _memory, start) => {
      if (state.tick % 2 === 0) {
        start({ kind: 'hopwireArc', player: 0, x: 0, y: 0, duration: 1, colors: [1], flash: true });
      }
    });
    const state = run();
    for (let t = 1; t <= 11; t++) {
      state.tick = t;
      fx.tick(state);
    }
    expect(service.started.hopwireArc).toBe(5);
    expect(service.started.flash).toBe(5);
    expect(service.live.lights).toBe(0);
  });

  it('keeps the highest live counts in peak after they fall', () => {
    const { service, fx } = engine();
    fx.register(shatter);
    const state = run();
    state.enemies.push(enemy(1), enemy(2), enemy(3));
    state.tick = 1;
    fx.tick(state);
    state.enemies.length = 0;
    state.tick = 2;
    fx.tick(state);
    expect(service.started.shatter).toBe(3);
    expect(service.live.particles).toBe(18);
    state.tick = 40;
    fx.tick(state);
    expect(service.live.particles).toBe(0);
    expect(service.peak.particles).toBe(18);
  });

  it("starts no shatter of the old run's enemies after reset (Restart, Change hero)", () => {
    const { service, fx } = engine();
    fx.register(shatter);
    const old = run();
    old.enemies.push(enemy(1), enemy(2, 'slab'));
    old.tick = 500;
    fx.tick(old);
    fx.setFrameLights(1);
    expect(service.live.lights).toBe(1);
    const fresh = run();
    fx.reset(fresh);
    fresh.enemies.push(enemy(40), enemy(41, 'chip'));
    fresh.tick = 1;
    fx.tick(fresh);
    expect(service.started.shatter).toBe(0);
    expect(service.live.particles).toBe(0);
    // Leaving the run scene: nothing of the run is on screen.
    fx.reset();
    fx.setFrameLights(0);
    expect(service.live).toEqual({ particles: 0, trails: 0, lights: 0 });
    // Without the reset the same states would shatter both old enemies.
    const control = engine();
    control.fx.register(shatter);
    control.fx.tick(old);
    control.fx.tick(fresh);
    expect(control.service.started.shatter).toBe(2);
  });
});
