import { describe, expect, it } from 'vitest';
import { createRun } from '../../../src/core/run';
import { emberstepTicks, pulseTicks, weaponSlot } from '../../../src/core/stats';
import type { Enemy, EnemyKind, ItemKind, RunState } from '../../../src/core/types';
import { REDUCED_BURST } from '../../../src/render/effects/budget';
import { type Detector, EffectsEngine } from '../../../src/render/effects/engine';
import { createViewRandom } from '../../../src/render/effects/random';
import { createEffects } from '../../../src/render/effects/service';
import { detectWeaponEffects } from '../../../src/render/effects/weapons';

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

describe('Reduce effects (specs/017-power-glow US3 AS2, FR-005, research.md R9)', () => {
  function weaponsRun(...items: ItemKind[]) {
    const service = createEffects();
    service.setReduce(true);
    const fx = new EffectsEngine(service, createViewRandom(1));
    fx.register(detectWeaponEffects);
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: items.map((item) => ({ item, level: 1 })),
    });
    fx.reset(state);
    return { service, fx, state };
  }

  it('starts Stamper impacts and Pulse waves with no flash, no shake and few particles', () => {
    const { service, fx, state } = weaponsRun('stamper', 'pulse');
    const player = state.players[0]!;
    const stamper = weaponSlot(player, 'stamper')!;
    const pulse = weaponSlot(player, 'pulse')!;
    const interval = pulseTicks(player, pulse);
    for (let k = 1; k <= 40; k++) {
      // A crowd of landings every tick, and a pulse every few ticks.
      stamper.blocks = Array.from({ length: 6 }, (_, i) => ({ x: i * 40, y: k, landsIn: 1 }));
      pulse.timer = interval;
      state.tick = k * interval;
      fx.tick(state);
      expect(service.live.particles).toBeLessThanOrEqual(64);
    }
    expect(service.started.stamperImpact).toBeGreaterThan(0);
    expect(service.started.pulseWave).toBe(40);
    expect(service.started.flash).toBe(0);
    expect(service.started.shake).toBe(0);
    expect(fx.frame(state.tick, 0).shakeStart).toBeNull();
    expect(service.peak.particles).toBeLessThanOrEqual(64);
    expect(service.caps().particles).toBe(64);
    // Each burst asks for at most 2 particles.
    for (const effect of fx.frame(state.tick, 0).effects) {
      expect(effect.particles).toBeLessThanOrEqual(REDUCED_BURST);
      expect(effect.light).toBeNull();
    }
  });

  it("starts neither Bolt's muzzle flash nor Emberstep's flare", () => {
    const { service, fx, state } = weaponsRun('emberstep');
    const player = state.players[0]!;
    const ember = weaponSlot(player, 'emberstep')!;
    ember.embers.push({ x: 5, y: 5, half: 20, left: 50 });
    ember.timer = emberstepTicks(player, ember);
    state.bolts.push({
      id: 90,
      owner: 0,
      x: 0,
      y: 0,
      px: 0,
      py: 0,
      dx: 1,
      dy: 0,
      travelled: 0,
      pierce: 1,
      hit: [],
      rivet: false,
    });
    state.tick = 30;
    fx.tick(state);
    expect(service.started.flash).toBe(0);
    const kinds = fx.frame(30, 0).effects.map((e) => e.kind);
    expect(kinds).not.toContain('boltMuzzle');
    expect(kinds).not.toContain('emberFlare');
  });

  it('reads the setting from its store at start and writes every change, resetting the peak', () => {
    let saved = { reduce: true };
    const store = {
      read: () => ({ ...saved }),
      write: (s: { reduce: boolean }) => void (saved = s),
    };
    const service = createEffects(store);
    expect(service.reduce()).toBe(true);
    expect(service.caps().particles).toBe(64);
    service.setLive({ particles: 40, trails: 2, lights: 1 });
    service.setLive({ particles: 10, trails: 1, lights: 1 });
    service.toggle();
    expect(saved).toEqual({ reduce: false });
    expect(service.caps().particles).toBe(256);
    expect(service.peak).toEqual({ particles: 10, trails: 1, lights: 1 });
    expect(createEffects(store).reduce()).toBe(false);
  });
});
