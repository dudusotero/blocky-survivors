import { describe, expect, it } from 'vitest';
import { giveItem } from '../../../src/core/offers';
import { createRun } from '../../../src/core/run';
import type { ItemKind, Player, RunState, StartItem } from '../../../src/core/types';
import { EffectsEngine } from '../../../src/render/effects/engine';
import {
  detectPulseGrowth,
  GROWTH_EDGE_TICKS,
  GROWTH_TICKS,
  growthCopyHalf,
  pulseGrowths,
  pulseHalfOf,
} from '../../../src/render/effects/growth';
import { createViewRandom } from '../../../src/render/effects/random';
import { createEffects } from '../../../src/render/effects/service';
import { detectWeaponEffects } from '../../../src/render/effects/weapons';

function brick(startItems: readonly StartItem[] = []): RunState {
  return createRun({ seed: 7, heroes: ['brick'], invulnerable: false, startItems });
}

/** A Brick whose build is changed by `items`, given in order, as offer choices would. */
function heroWith(items: readonly [ItemKind, number][]): Player {
  const player = brick().players[0]!;
  for (const [item, level] of items) giveItem(player, item, level);
  return player;
}

function half(items: readonly [ItemKind, number][]): number | undefined {
  return pulseHalfOf(heroWith(items));
}

function setup(state: RunState, reduce = false) {
  const service = createEffects();
  service.setReduce(reduce);
  const fx = new EffectsEngine(service, createViewRandom(3));
  fx.register(detectWeaponEffects);
  fx.register(detectPulseGrowth);
  fx.reset(state);
  return { service, fx };
}

/** A decision step (an offer choice): the build changes and the view processes the same run tick. */
function choose(fx: EffectsEngine, state: RunState, item: ItemKind, level: number): void {
  giveItem(state.players[0]!, item, level);
  fx.tick(state);
}

function growths(fx: EffectsEngine, tick: number) {
  return fx.frame(tick, 0).effects.filter((e) => e.kind === 'pulseGrowth');
}

describe('pulseGrowths (specs/020-pulse-growth SC-001)', () => {
  it('starts one moment with the old and new half side when the size grew', () => {
    const wide = pulseGrowths([half([])], [half([['wideGrid', 1]])]);
    expect(wide).toHaveLength(1);
    expect(wide[0]!.player).toBe(0);
    expect(wide[0]!.from).toBe(60);
    expect(wide[0]!.to).toBeCloseTo(64.8);
    const level3 = pulseGrowths([half([['pulse', 2]])], [half([['pulse', 3]])]);
    expect(level3).toEqual([{ player: 0, from: 60, to: 62 }]);
  });

  it('starts none when the size stayed', () => {
    expect(pulseGrowths([half([])], [half([['pulse', 2]])])).toEqual([]);
    // Pulse level 8 to Plateshock: 66 to 66 today, from the current rows.
    const top = half([['pulse', 8]]);
    const fused = half([
      ['pulse', 8],
      ['plateshock', 1],
    ]);
    expect(fused).toBe(top);
    expect(pulseGrowths([top], [fused])).toEqual([]);
    expect(pulseGrowths([half([])], [half([['hardEdge', 1]])])).toEqual([]);
    // Breather changes no build: the size is the same.
    expect(pulseGrowths([half([])], [half([])])).toEqual([]);
  });

  it('starts none for a player with no earlier size', () => {
    // Pulse taken NEW: a Dash with no Pulse before.
    const dash = createRun({ seed: 7, heroes: ['dash'], invulnerable: false }).players[0]!;
    const before = pulseHalfOf(dash);
    expect(before).toBeUndefined();
    giveItem(dash, 'pulse', 1);
    expect(pulseGrowths([before], [pulseHalfOf(dash)])).toEqual([]);
    // A run's first state: nothing remembered yet.
    expect(pulseGrowths([], [half([])])).toEqual([]);
  });

  it('eases the copy from the old size to the new one over 18 ticks', () => {
    expect(growthCopyHalf(60, 70, 0)).toBe(60);
    expect(growthCopyHalf(60, 70, 9)).toBeCloseTo(67.5);
    expect(growthCopyHalf(60, 70, 18)).toBe(70);
    expect(growthCopyHalf(60, 70, 40)).toBe(70);
  });
});

describe('Pulse growth moment (specs/020-pulse-growth US1)', () => {
  it('scenario 1: a Wide Grid choice on a decision step starts exactly one moment, no flash', () => {
    const state = brick();
    const { service, fx } = setup(state);
    state.tick = 1;
    fx.tick(state);
    const flashes = service.started.flash;
    choose(fx, state, 'wideGrid', 1);
    expect(service.started.pulseGrowth).toBe(1);
    expect(service.started.flash).toBe(flashes);
    const [moment] = growths(fx, 1);
    expect(moment?.growth?.from).toBe(60);
    expect(moment?.growth?.to).toBeCloseTo(64.8);
    expect(moment?.growth?.plated).toBe(false);
    expect(moment?.reduced).toBe(false);
    expect(moment?.duration).toBe(GROWTH_TICKS);
    expect(moment?.particles).toBe(0);
    expect(moment?.light).toBeNull();
    // The run advances: the moment plays on and nothing more starts.
    state.tick = 2;
    fx.tick(state);
    expect(service.started.pulseGrowth).toBe(1);
    state.tick = 1 + GROWTH_TICKS;
    fx.tick(state);
    expect(growths(fx, state.tick)).toEqual([]);
  });

  it('scenario 1 under Reduce effects: still counted, edge only for 30 ticks', () => {
    const state = brick();
    const { service, fx } = setup(state, true);
    state.tick = 1;
    fx.tick(state);
    const flashes = service.started.flash;
    choose(fx, state, 'wideGrid', 1);
    expect(service.started.pulseGrowth).toBe(1);
    expect(service.started.flash).toBe(flashes);
    const [moment] = growths(fx, 1);
    expect(moment?.reduced).toBe(true);
    expect(moment?.duration).toBe(GROWTH_EDGE_TICKS);
  });

  it('scenario 2: a Pulse level 2 choice starts none', () => {
    const state = brick();
    const { service, fx } = setup(state);
    state.tick = 1;
    fx.tick(state);
    choose(fx, state, 'pulse', 2);
    expect(service.started.pulseGrowth).toBe(0);
    expect(growths(fx, 1)).toEqual([]);
  });
});

describe('Pulse growth moment (specs/020-pulse-growth US2)', () => {
  it('scenario 1: start items play none; a later Wide Grid level on Plateshock plays a plated one', () => {
    const state = brick([
      { item: 'plateshock', level: 1 },
      { item: 'wideGrid', level: 1 },
    ]);
    expect(state.players[0]!.build.weapons[0]!.item).toBe('plateshock');
    const { service, fx } = setup(state);
    state.tick = 1;
    fx.tick(state);
    expect(service.started.pulseGrowth).toBe(0);
    choose(fx, state, 'wideGrid', 2);
    expect(service.started.pulseGrowth).toBe(1);
    expect(growths(fx, 1)[0]?.growth?.plated).toBe(true);
  });

  it('scenario 2: with two players only the one that grew starts, each with its own sizes', () => {
    expect(pulseGrowths([60, 60], [60, 62])).toEqual([{ player: 1, from: 60, to: 62 }]);
    expect(pulseGrowths([60, 62], [64, 66])).toEqual([
      { player: 0, from: 60, to: 64 },
      { player: 1, from: 62, to: 66 },
    ]);
    expect(pulseGrowths([undefined, 60], [60, 60])).toEqual([]);
  });

  it('two growths on one tick count twice and leave one moment over the whole growth', () => {
    const state = brick();
    const { service, fx } = setup(state);
    state.tick = 1;
    fx.tick(state);
    choose(fx, state, 'wideGrid', 1);
    const first = growths(fx, 1)[0]!.growth!;
    choose(fx, state, 'pulse', 3);
    expect(service.started.pulseGrowth).toBe(2);
    const live = growths(fx, 1);
    expect(live).toHaveLength(1);
    expect(live[0]!.growth!.from).toBe(growthCopyHalf(first.from, first.to, 0));
    expect(live[0]!.growth!.to).toBe(pulseHalfOf(state.players[0]!));
  });
});
