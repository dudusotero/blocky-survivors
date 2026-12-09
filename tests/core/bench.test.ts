import { describe, expect, it } from 'vitest';
import { BENCH_DUMMY_HEALTH, BENCH_RADIUS } from '../../src/core/balance';
import { createBench } from '../../src/core/bench';
import { hashState } from '../../src/core/hash';
import { HERO_KINDS } from '../../src/core/heroes';
import { createRun, stepRun } from '../../src/core/run';
import { EMPTY_COMMAND, type HeroKind } from '../../src/core/types';

describe('createBench (specs/008-balance-lab/research.md R4)', () => {
  it('places the dummies on the circle of BENCH_RADIUS with ids from nextId', () => {
    const state = createBench({ hero: 'dash', levels: {}, dummies: 5 });
    expect(state.enemies.map((e) => e.id)).toEqual([1, 2, 3, 4, 5]);
    expect(state.nextId).toBe(6);
    for (const enemy of state.enemies) {
      expect(enemy.kind).toBe('cube');
      expect(enemy.health).toBe(BENCH_DUMMY_HEALTH);
      expect(Math.sqrt(enemy.x * enemy.x + enemy.y * enemy.y)).toBeCloseTo(BENCH_RADIUS, 9);
    }
  });

  it('applies the chosen upgrade levels and leaves the others at 0', () => {
    const state = createBench({
      hero: 'brick',
      levels: { pulseSize: 5, pulseDamage: 5 },
      dummies: 1,
    });
    const upgrades = state.players[0]!.upgrades;
    expect(upgrades.pulseSize).toBe(5);
    expect(upgrades.pulseDamage).toBe(5);
    expect(upgrades.damage).toBe(0);
  });

  it('spawns nothing, never draws from the generator, never hurts the hero or defeats a dummy over 1800 ticks', () => {
    for (const hero of HERO_KINDS) {
      for (const dummies of [1, 5, 30]) {
        const state = createBench({ hero, levels: {}, dummies });
        const rng = state.rng.state;
        const health = state.players[0]!.health;
        const ids = state.enemies.map((e) => e.id);
        for (let tick = 0; tick < 1800; tick += 1) stepRun(state, [EMPTY_COMMAND]);
        expect(state.tick, `${hero} ${dummies}`).toBe(1800);
        expect(state.rng.state, `${hero} ${dummies}`).toBe(rng);
        expect(state.players[0]!.health, `${hero} ${dummies}`).toBe(health);
        expect(
          state.enemies.map((e) => e.id),
          `${hero} ${dummies}`,
        ).toEqual(ids);
        expect(state.kills).toBe(0);
        expect(
          state.enemies.some((e) => e.health < BENCH_DUMMY_HEALTH),
          `${hero} ${dummies}`,
        ).toBe(true);
      }
    }
  });
});

describe('ordinary runs keep their hashes (the bench adds no state)', () => {
  // Values pinned when the bench landed; an ordinary run must not change.
  const PINNED: Record<HeroKind, { start: number; after600: number }> = {
    dash: { start: 126945212, after600: 3147458961 },
    brick: { start: 1249523652, after600: 472539557 },
    orbit: { start: 1474097035, after600: 3617529080 }, // re-pinned for the ring of 60 and the tethers (slice 3)
  };

  it('gives the same hash at the start and after 600 still ticks for every hero', () => {
    const hashes = Object.fromEntries(
      HERO_KINDS.map((hero) => {
        const state = createRun({ seed: 7, heroes: [hero], invulnerable: false });
        const start = hashState(state);
        for (let tick = 0; tick < 600; tick += 1) stepRun(state, [EMPTY_COMMAND]);
        return [hero, { start, after600: hashState(state) }];
      }),
    );
    expect(hashes).toEqual(PINNED);
  });
});
