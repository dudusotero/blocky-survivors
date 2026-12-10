import { describe, expect, it } from 'vitest';
import {
  assignSteadyLights,
  burstSize,
  capsFor,
  FLASH_RESERVE,
  grant,
  LIGHT_CAP,
  PARTICLE_CAP,
  type SteadySource,
  TRAIL_CAP,
} from '../../../src/render/effects/budget';

const CAPS = capsFor(false);
const idle = { particles: 0, trails: 0, lights: 1, flashes: 0 };

describe('effect limits (specs/017-power-glow FR-006, SC-006)', () => {
  it('grants particles partly up to the limit and none at the limit', () => {
    const request = { particles: 12, trail: false, light: null };
    expect(grant(request, idle, CAPS).particles).toBe(12);
    expect(grant(request, { ...idle, particles: PARTICLE_CAP - 5 }, CAPS).particles).toBe(5);
    expect(grant(request, { ...idle, particles: PARTICLE_CAP }, CAPS).particles).toBe(0);
  });

  it('refuses a trail at the trail limit, after the particles', () => {
    const request = { particles: 4, trail: true, light: null };
    expect(grant(request, { ...idle, trails: TRAIL_CAP - 1 }, CAPS).trail).toBe(true);
    const full = grant(request, { ...idle, particles: PARTICLE_CAP, trails: TRAIL_CAP }, CAPS);
    expect(full).toEqual({ particles: 0, trail: false, light: false });
  });

  it('grants a flash light only while fewer than the reserve are live', () => {
    const flash = { particles: 0, trail: false, light: 'flash' as const };
    const live = (flashes: number) => ({ ...idle, lights: 1 + flashes, flashes });
    expect(grant(flash, live(FLASH_RESERVE - 1), CAPS).light).toBe(true);
    expect(grant(flash, live(FLASH_RESERVE), CAPS).light).toBe(false);
  });

  it("always grants a hero's light", () => {
    const hero = { particles: 0, trail: false, light: 'hero' as const };
    const full = { particles: PARTICLE_CAP, trails: TRAIL_CAP, lights: LIGHT_CAP, flashes: 4 };
    expect(grant(hero, full, CAPS).light).toBe(true);
  });

  it('gives steady lights what the heroes and the reserve leave, in priority order', () => {
    const sources: SteadySource[] = [
      { kind: 'ember', distance: 1 },
      ...Array.from({ length: 8 }, (_, i) => ({ kind: 'satellite' as const, distance: 100 - i })),
      { kind: 'drone', distance: 4 },
    ];
    const lit = assignSteadyLights(sources, 1);
    expect(lit).toHaveLength(LIGHT_CAP - 1 - FLASH_RESERVE);
    expect(lit.every((s) => s.kind === 'satellite')).toBe(true);
    expect(lit.map((s) => s.distance)).toEqual([93, 94, 95, 96, 97, 98, 99]);
    const few = assignSteadyLights(sources.slice(0, 1).concat(sources.slice(-1)), 1);
    expect(few.map((s) => s.kind)).toEqual(['drone', 'ember']);
  });

  it('cuts the particle limit to a quarter and a burst to 2 under Reduce effects', () => {
    expect(capsFor(true).particles).toBe(64);
    expect(capsFor(true).particles).toBe(PARTICLE_CAP / 4);
    expect(burstSize(10, true)).toBe(2);
    expect(burstSize(10, false)).toBe(10);
  });
});
