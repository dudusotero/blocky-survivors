import { describe, expect, it } from 'vitest';
import { BOLT_RANGE, BOLT_SPEED, STAMPER_FALL_TICKS } from '../../../src/core/balance';
import { createRun } from '../../../src/core/run';
import { emberstepTicks, pulseTicks, weaponSlot } from '../../../src/core/stats';
import type { Bolt, Enemy, ItemKind, RunState, WeaponKind } from '../../../src/core/types';
import { jaggedArc, ARC_JITTER } from '../../../src/render/effects/arcs';
import { EffectsEngine } from '../../../src/render/effects/engine';
import { createViewRandom } from '../../../src/render/effects/random';
import { createEffects } from '../../../src/render/effects/service';
import { SHAKE_MAX, SHAKE_TICKS, shakeOffset } from '../../../src/render/effects/shake';
import { detectWeaponEffects, stamperShadowSide } from '../../../src/render/effects/weapons';

function run(...items: ItemKind[]): RunState {
  return createRun({
    seed: 7,
    heroes: ['dash'],
    invulnerable: true,
    startItems: items.map((item) => ({ item, level: 1 })),
  });
}

function setup(...items: ItemKind[]) {
  const service = createEffects();
  const fx = new EffectsEngine(service, createViewRandom(1));
  fx.register(detectWeaponEffects);
  const state = run(...items);
  fx.reset(state);
  return { service, fx, state };
}

function slot(state: RunState, weapon: WeaponKind) {
  const found = weaponSlot(state.players[0]!, weapon);
  if (found === undefined) throw new Error(`no ${weapon}`);
  return found;
}

function enemy(id: number, x: number, y: number): Enemy {
  return { id, kind: 'cube', x, y, px: x, py: y, health: 10 };
}

function bolt(id: number, x: number, travelled: number): Bolt {
  return {
    id,
    owner: 0,
    x,
    y: 0,
    px: x,
    py: 0,
    dx: 1,
    dy: 0,
    travelled,
    pierce: 1,
    hit: [],
    rivet: false,
  };
}

/** Moves the run to `tick` (as a step does) and lets the engine see it. */
function advance(fx: EffectsEngine, state: RunState, tick: number): void {
  state.tick = tick;
  fx.tick(state);
}

describe('weapon effect starts (specs/017-power-glow US1 AS1, research.md R6)', () => {
  it('starts boltSparks on a Bolt gone next to a hit enemy, none on one that reached its range', () => {
    const { service, fx, state } = setup();
    state.players[0]!.x = 0;
    state.enemies.push(enemy(50, 40, 0), enemy(51, 900, 0));
    state.bolts.push(bolt(60, 30, 100), bolt(61, 880, BOLT_RANGE - BOLT_SPEED));
    advance(fx, state, 1);
    expect(service.started.boltSparks).toBe(0);
    // The muzzle flash starts once for the owner's new Bolts of the tick.
    expect(service.started.flash).toBe(1);
    // Both Bolts are gone; the owner hit something this tick.
    state.bolts = [];
    state.events = [{ kind: 'hit', player: 0, enemy: 'cube', count: 2 }];
    advance(fx, state, 2);
    expect(service.started.boltSparks).toBe(1);
  });

  it('starts no boltSparks on a Bolt gone without a hit', () => {
    const { service, fx, state } = setup();
    state.enemies.push(enemy(50, 40, 0));
    state.bolts.push(bolt(60, 30, 100));
    advance(fx, state, 1);
    state.bolts = [];
    state.events = [];
    advance(fx, state, 2);
    expect(service.started.boltSparks).toBe(0);
  });

  it('starts boltSparks on a Rivetstorm rivet that hits and flies on (specs/018-fusions FR-005)', () => {
    const { service, fx, state } = setup();
    state.enemies.push(enemy(50, 40, 0));
    const rivet = { ...bolt(60, 30, 100), pierce: 3, rivet: true };
    state.bolts.push(rivet);
    advance(fx, state, 1);
    expect(service.started.boltSparks).toBe(0);
    rivet.hit.push(50);
    rivet.pierce = 2;
    advance(fx, state, 2);
    expect(service.started.boltSparks).toBe(1);
    // No new hit, no new sparks.
    advance(fx, state, 3);
    expect(service.started.boltSparks).toBe(1);
  });

  it("starts pulseWave from the Pulse slot's timer, none on an Emberstep-only pulse event", () => {
    const { service, fx, state } = setup('pulse', 'emberstep');
    const player = state.players[0]!;
    const pulse = slot(state, 'pulse');
    const interval = pulseTicks(player, pulse);
    // Emberstep burned (its `pulse` event) while the Pulse is mid-wait.
    pulse.timer = interval - 3;
    state.events = [{ kind: 'pulse', player: 0, enemy: null, count: 1 }];
    advance(fx, state, interval + 3);
    expect(service.started.pulseWave).toBe(0);
    pulse.timer = interval;
    state.events = [];
    advance(fx, state, 2 * interval);
    expect(service.started.pulseWave).toBe(1);
  });

  it('counts the Pulse grid light-up with its warm flash once, and starts neither under Reduce effects', () => {
    const { service, fx, state } = setup('pulse');
    const player = state.players[0]!;
    const pulse = slot(state, 'pulse');
    const interval = pulseTicks(player, pulse);
    pulse.timer = interval;
    advance(fx, state, interval);
    expect(service.started.pulseWave).toBe(1);
    expect(service.started.flash).toBe(1);
    expect(fx.frame(interval, 0).effects.map((e) => e.kind)).toEqual(['pulseWave', 'pulseGrid']);
    service.setReduce(true);
    advance(fx, state, 2 * interval);
    expect(service.started.pulseWave).toBe(2);
    expect(service.started.flash).toBe(1);
    expect(fx.frame(2 * interval, 0).effects.some((e) => e.kind === 'pulseGrid')).toBe(false);
  });

  it('starts hopwireArc on the tick after the strike, once, not again on a decision step', () => {
    const { service, fx, state } = setup('hopwire');
    slot(state, 'hopwire').strike = {
      tick: 41,
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 0 },
        { x: 90, y: 10 },
      ],
      from: [0, 1],
    };
    advance(fx, state, 42);
    // A choice re-runs the engine on the same tick.
    fx.tick(state);
    advance(fx, state, 43);
    expect(service.started.hopwireArc).toBe(1);
  });

  it('starts stamperImpact and one shake when blocks land', () => {
    const { service, fx, state } = setup('stamper');
    const stamper = slot(state, 'stamper');
    stamper.blocks.push({ x: 10, y: 10, landsIn: 1 }, { x: 80, y: 10, landsIn: 1 });
    advance(fx, state, 10);
    expect(service.started.stamperImpact).toBe(0);
    stamper.blocks.length = 0;
    advance(fx, state, 11);
    expect(service.started.stamperImpact).toBe(2);
    expect(service.started.shake).toBe(1);
    expect(service.started.flash).toBe(2);
    expect(fx.frame(11, 0).shakeStart).toBe(11);
  });

  it('starts swathSweep and tagalongTracer on their tick, one tracer per shot', () => {
    const { service, fx, state } = setup('swath', 'tagalong');
    slot(state, 'swath').swipe = { tick: 99, directions: [{ x: 1, y: 0 }], hits: [] };
    const target = { id: 5, kind: 'cube' as const, health: 3, x: 40, y: 0 };
    slot(state, 'tagalong').volley = {
      tick: 99,
      shots: [
        { drone: 0, target, splash: [] },
        { drone: 1, target: { ...target, id: 6 }, splash: [] },
      ],
    };
    advance(fx, state, 100);
    advance(fx, state, 101);
    expect(service.started.swathSweep).toBe(1);
    expect(service.started.tagalongTracer).toBe(2);
  });

  it("flares Emberstep's newest tile when its timer restarts", () => {
    const { service, fx, state } = setup('emberstep');
    const ember = slot(state, 'emberstep');
    ember.embers.push({ x: 5, y: 5, half: 20, left: 50 });
    ember.timer = emberstepTicks(state.players[0]!, ember);
    advance(fx, state, 30);
    expect(service.started.flash).toBe(1);
    expect(fx.frame(30, 0).effects.find((e) => e.kind === 'emberFlare')).toMatchObject({
      x: 5,
      y: 5,
      light: 'flash',
    });
  });
});

describe('effects engine limits and reset (FR-006, research.md R5, R15)', () => {
  it('forgets live effects, particles, trails and the shake on reset', () => {
    const { service, fx, state } = setup('stamper');
    slot(state, 'stamper').blocks.push({ x: 10, y: 10, landsIn: 1 });
    advance(fx, state, 5);
    slot(state, 'stamper').blocks.length = 0;
    advance(fx, state, 6);
    fx.setFrameTrails(3);
    expect(service.live.particles).toBeGreaterThan(0);
    expect(service.live.trails).toBe(3);
    expect(fx.frame(6, 0).effects.length).toBe(1);
    fx.reset(run());
    expect(service.live).toEqual({ particles: 0, trails: 0, lights: 0 });
    expect(fx.frame(6, 0).effects).toEqual([]);
    expect(fx.frame(6, 0).shakeStart).toBeNull();
    expect(fx.frame(6, 0).particles.some((p) => p.active)).toBe(false);
  });

  it('keeps particles at their cap, normal and reduced, while shapes still start', () => {
    for (const reduce of [false, true]) {
      const { service, fx, state } = setup('swath');
      service.setReduce(reduce);
      const caps = service.caps();
      // Besides Swath's own sparks, a burst asking more than the limit every tick.
      fx.register((_s, _m, start) =>
        start({
          kind: 'sparks',
          player: 0,
          x: 0,
          y: 0,
          duration: 10,
          colors: [1],
          burst: { count: 100, life: 10, speed: [1, 2], size: 2 },
        }),
      );
      // Many hit sparks in one tick: 8 per swipe, 3 particles each (at most 2 reduced).
      for (let t = 1; t <= 40; t++) {
        slot(state, 'swath').swipe = {
          tick: t - 1,
          directions: [{ x: 1, y: 0 }],
          hits: [1, 2, 3, 4, 5, 6, 7, 8],
        };
        state.enemies = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => enemy(id, id * 10, 0));
        advance(fx, state, t);
        expect(service.live.particles).toBeLessThanOrEqual(caps.particles);
      }
      expect(service.peak.particles).toBe(caps.particles);
      expect(service.started.swathSweep).toBe(40);
      expect(fx.frame(40, 0).effects.filter((e) => e.kind === 'swathSweep').length).toBe(10);
    }
  });

  it('starts flash lights only from the reserve, and counts flashes past it without a light', () => {
    const { service, fx, state } = setup('stamper');
    fx.setFrameLights(8);
    const stamper = slot(state, 'stamper');
    for (let k = 0; k < 6; k++) stamper.blocks.push({ x: k * 40, y: 0, landsIn: 1 });
    advance(fx, state, 1);
    stamper.blocks.length = 0;
    advance(fx, state, 2);
    const lit = fx.frame(2, 0).effects.filter((e) => e.light === 'flash');
    expect(lit.length).toBe(4);
    expect(service.started.flash).toBe(6);
    expect(service.live.lights).toBe(12);
    expect(service.live.lights).toBeLessThanOrEqual(service.caps().lights);
  });
});

describe('arcs, shake and the Stamper shadow (research.md R11–R13)', () => {
  it('keeps arc ends fixed, jitters corners within reach, and holds for one tick', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 120, y: 0 };
    const a = jaggedArc(from, to, 10, 1).map((p) => ({ ...p }));
    expect(a[0]).toEqual(from);
    expect(a[a.length - 1]).toEqual(to);
    for (const p of a) expect(Math.abs(p.y)).toBeLessThanOrEqual(ARC_JITTER);
    expect(jaggedArc(from, to, 10, 1)).toEqual(a);
    expect(jaggedArc(from, to, 11, 1)).not.toEqual(a);
  });

  it('shakes at most SHAKE_MAX for SHAKE_TICKS ticks', () => {
    for (let age = -2; age < SHAKE_TICKS + 3; age++) {
      const o = shakeOffset(age);
      expect(Math.max(Math.abs(o.x), Math.abs(o.y))).toBeLessThanOrEqual(SHAKE_MAX);
      if (age < 0 || age >= SHAKE_TICKS) expect(o).toEqual({ x: 0, y: 0 });
    }
    expect(shakeOffset(0)).not.toEqual({ x: 0, y: 0 });
  });

  it('grows the Stamper shadow from a quarter of the impact side to the impact side', () => {
    expect(stamperShadowSide(STAMPER_FALL_TICKS, 40)).toBe(10);
    expect(stamperShadowSide(0, 40)).toBe(40);
    expect(stamperShadowSide(STAMPER_FALL_TICKS / 2, 40)).toBe(25);
  });
});
