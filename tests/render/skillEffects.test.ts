import { describe, expect, it } from 'vitest';
import { ZIP_DISTANCE } from '../../src/core/balance';
import { createRun, stepRun } from '../../src/core/run';
import type { HeroKind, InputCommand, RunState } from '../../src/core/types';
import { EffectsEngine } from '../../src/render/effects/engine';
import { createViewRandom } from '../../src/render/effects/random';
import { createEffects } from '../../src/render/effects/service';
import {
  detectSkills,
  paintOverclockHeroes,
  paintShells,
  shellAlpha,
  SKILL_BURST_TICKS,
  ZIP_STREAK_TICKS,
} from '../../src/render/effects/skills';
import type { Painter } from '../../src/render/effects/weapons';

const SKILL: InputCommand = { moveX: 0, moveY: 0, skill: true };
const IDLE: InputCommand = { moveX: 0, moveY: 0 };

function scene(heroes: HeroKind[], reduce = false) {
  const service = createEffects();
  service.setReduce(reduce);
  const fx = new EffectsEngine(service, createViewRandom(1));
  fx.register(detectSkills);
  const state = createRun({ seed: 7, heroes, invulnerable: true });
  const step = (command: InputCommand) => {
    if (
      stepRun(
        state,
        heroes.map(() => command),
      )
    )
      fx.tick(state);
  };
  const live = () => fx.frame(state.tick, 0).effects;
  return { service, fx, state, step, live };
}

describe('hero skill effects (specs/029-hero-skills FR-006, SC-001)', () => {
  it('draws Zip from where Dash left to where it landed, counted once, gone after its ticks', () => {
    const { service, state, step, live } = scene(['dash']);
    step(IDLE);
    const from = { x: state.players[0]!.x, y: state.players[0]!.y };
    step(SKILL);
    expect(live()).toHaveLength(1);
    expect(live()[0]).toMatchObject({
      kind: 'zip',
      ...from,
      toX: from.x + ZIP_DISTANCE,
      toY: from.y,
    });
    expect(service.live.particles).toBeGreaterThan(0);
    for (let i = 1; i < ZIP_STREAK_TICKS; i++) step(SKILL);
    expect(live()).toHaveLength(1);
    step(SKILL);
    expect(live()).toHaveLength(0);
    expect(service.live.particles).toBe(0);
    // Presses while it recharged started nothing.
    expect(service.started).toMatchObject({ zip: 1, bulwark: 0, overclock: 0 });
  });

  it('starts one burst per use of Bulwark and Overclock, gone after its ticks', () => {
    const { service, step, live } = scene(['brick', 'orbit']);
    step(SKILL);
    expect(live().map((e) => [e.kind, e.player])).toEqual([
      ['bulwark', 0],
      ['overclock', 1],
    ]);
    for (let i = 0; i < SKILL_BURST_TICKS; i++) step(IDLE);
    expect(live()).toHaveLength(0);
    expect(service.live.particles).toBe(0);
    expect(service.started).toMatchObject({ zip: 0, bulwark: 1, overclock: 1 });
  });

  it.each([
    [false, 256],
    [true, 64],
  ])(
    'holds the caps with four skills in one tick, without flash or shake (reduce %s)',
    (reduce, cap) => {
      for (const busy of [0, 250]) {
        const { service, fx, step } = scene(['dash', 'brick', 'orbit', 'dash'], reduce);
        // A crowded moment before the skills: other effects hold most of the particles.
        fx.register((state: RunState, _memory, start) => {
          if (state.tick !== 1) return;
          for (let i = 0; i < busy; i++) {
            const burst = { count: 1, life: 60, speed: [1, 2], size: 4 } as const;
            start({ kind: 'sparks', player: 0, x: 0, y: 0, duration: 60, colors: [1], burst });
          }
        });
        step(IDLE);
        step(SKILL);
        expect(service.started).toMatchObject({ zip: 2, bulwark: 1, overclock: 1 });
        expect(service.peak.particles).toBeLessThanOrEqual(cap);
        expect([service.peak.trails, service.peak.lights]).toEqual([0, 0]);
        expect([service.started.flash, service.started.shake]).toEqual([0, 0]);
      }
    },
  );

  it("draws neither Bulwark's shell nor Overclock's glow once a give-up ended the run", () => {
    for (const hero of ['brick', 'orbit'] as const) {
      const { state, step } = scene([hero]);
      let painted = 0;
      const count = () => void painted++;
      const painter: Painter = {
        fillStyle: count,
        fillRect: count,
        fillTriangle: count,
        lineStyle: count,
        lineBetween: count,
        strokeRect: count,
      };
      const paint = () => {
        painted = 0;
        paintShells(painter, state, state.tick, false, (id) => state.players[id]);
        paintOverclockHeroes(painter, state, (id) => state.players[id]);
        return painted;
      };
      step(SKILL);
      expect(paint()).toBeGreaterThan(0);
      step({ ...IDLE, giveUp: true });
      expect(state.phase).toBe('over');
      expect(paint()).toBe(0);
    }
  });

  it("draws Bulwark's shell for as long as the effect runs, at constant brightness under Reduce effects", () => {
    const { state, step } = scene(['brick', 'orbit']);
    let rings = 0;
    const nothing = () => undefined;
    const painter: Painter = {
      fillStyle: nothing,
      fillRect: nothing,
      fillTriangle: nothing,
      lineStyle: nothing,
      lineBetween: nothing,
      strokeRect: () => rings++,
    };
    const shown = () => {
      rings = 0;
      paintShells(painter, state, state.tick, false, (id) => state.players[id]);
      return rings > 0;
    };
    expect(shown()).toBe(false);
    step(SKILL);
    expect(shown()).toBe(true);
    while (state.players[0]!.skill!.effect > 1) step(IDLE);
    expect(shown()).toBe(true);
    step(IDLE);
    expect(shown()).toBe(false);
    const brightness = (reduce: boolean) =>
      new Set(Array.from({ length: 40 }, (_, at) => shellAlpha(at, reduce))).size;
    expect(brightness(true)).toBe(1);
    expect(brightness(false)).toBeGreaterThan(1);
  });
});
