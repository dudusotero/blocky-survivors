import { describe, expect, it } from 'vitest';
import { SHATTER_COLORS } from '../../../src/assets/manifest';
import { createRun } from '../../../src/core/run';
import type { Enemy, EnemyKind, Gem, RunState, Warning } from '../../../src/core/types';
import { EffectsEngine } from '../../../src/render/effects/engine';
import { gemTrailSource, registerMoments } from '../../../src/render/effects/moments';
import { createViewRandom } from '../../../src/render/effects/random';
import { createEffects } from '../../../src/render/effects/service';

function run(): RunState {
  return createRun({ seed: 7, heroes: ['dash'], invulnerable: false });
}

function enemy(id: number, kind: EnemyKind): Enemy {
  return { id, kind, x: id * 10, y: 5, px: id * 10, py: 5, health: 10 };
}

function gem(id: number, target: number): Gem {
  return { id, x: 50, y: 50, px: 50, py: 50, target, value: 1, waited: 0 };
}

function setup() {
  const service = createEffects();
  const fx = new EffectsEngine(service, createViewRandom(3));
  registerMoments(fx);
  const state = run();
  fx.reset(state);
  return { service, fx, state };
}

/** Runs one tick of the view on `state` at run tick `tick`. */
function at(fx: EffectsEngine, state: RunState, tick: number): void {
  state.tick = tick;
  fx.tick(state);
}

describe('shared moments (specs/017-power-glow US2, FR-003)', () => {
  it('AS1: starts one shatter per defeated enemy, in its kind’s colours at its last position', () => {
    const { service, fx, state } = setup();
    state.enemies.push(enemy(1, 'cube'), enemy(2, 'slab'), enemy(3, 'chip'));
    at(fx, state, 1);
    expect(service.started.shatter).toBe(0);
    state.enemies.splice(0, 2);
    at(fx, state, 2);
    expect(service.started.shatter).toBe(2);
    const shatters = fx.frame(2, 0).effects.filter((e) => e.kind === 'shatter');
    expect(shatters.map((e) => [e.x, e.y, e.colors])).toEqual([
      [10, 5, SHATTER_COLORS.cube],
      [20, 5, SHATTER_COLORS.slab],
    ]);
    const colours = new Set(
      fx
        .frame(2, 0)
        .particles.filter((p) => p.active)
        .map((p) => p.color),
    );
    expect([...colours].sort()).toEqual([...SHATTER_COLORS.cube, ...SHATTER_COLORS.slab].sort());
    at(fx, state, 3);
    expect(service.started.shatter).toBe(2);
  });

  it('AS2: starts one gem streak when a gem starts flying, with a trail ended when it is gone', () => {
    const { service, fx, state } = setup();
    state.gems.push(gem(1, -1), gem(2, -1));
    at(fx, state, 1);
    state.gems[0]!.target = 0;
    at(fx, state, 2);
    expect(service.started.gemStreak).toBe(1);
    expect(fx.frame(2, 0).trails.has(gemTrailSource(1))).toBe(true);
    state.gems[0]!.x = 40;
    at(fx, state, 3);
    // Still flying: no new streak, its trail keeps the positions it flew through.
    expect(service.started.gemStreak).toBe(1);
    expect(fx.frame(3, 0).trails.get(gemTrailSource(1))?.points).toEqual([{ x: 40, y: 50 }]);
    state.gems.splice(0, 1);
    at(fx, state, 4);
    expect(fx.frame(4, 0).trails.has(gemTrailSource(1))).toBe(false);
    expect(service.live.trails).toBe(0);
  });

  it('AS2: starts a gem streak for a gem already flying the tick it drops (inside a pickup radius)', () => {
    const { service, fx, state } = setup();
    at(fx, state, 1);
    state.gems.push(gem(5, 0));
    at(fx, state, 2);
    expect(service.started.gemStreak).toBe(1);
    expect(fx.frame(2, 0).trails.has(gemTrailSource(5))).toBe(true);
  });

  it('AS3: starts one level-up beam, held while an offer is pending and started when the run advances', () => {
    const { service, fx, state } = setup();
    const player = state.players[0]!;
    at(fx, state, 1);
    player.level += 1;
    player.offer = [{ kind: 'breather' }] as unknown as NonNullable<typeof player.offer>;
    at(fx, state, 2);
    expect(service.started.levelUpBeam).toBe(0);
    expect(service.started.flash).toBe(0);
    // The choice is a decision step at the same tick; the beam starts once no offer holds the run.
    player.offer = null;
    at(fx, state, 2);
    expect(service.started.levelUpBeam).toBe(1);
    expect(service.started.flash).toBe(1);
    at(fx, state, 3);
    expect(service.started.levelUpBeam).toBe(1);
  });

  it('AS3: an auto-picked level-up (no offer held) starts its beam at once', () => {
    const { service, fx, state } = setup();
    at(fx, state, 1);
    state.players[0]!.level += 1;
    at(fx, state, 2);
    expect(service.started.levelUpBeam).toBe(1);
  });
});

describe('revive beam (specs/022-coop-revive-four FR-001)', () => {
  it('starts a level-up beam on a revived hero', () => {
    const { service, fx, state } = setup();
    at(fx, state, 1);
    expect(service.started.levelUpBeam).toBe(0);
    state.events = [{ kind: 'revive', player: 0, enemy: null, count: 1 }];
    at(fx, state, 2);
    expect(service.started.levelUpBeam).toBe(1);
    state.events = [];
    at(fx, state, 3);
    expect(service.started.levelUpBeam).toBe(1);
  });
});

describe('boss attack effects (specs/019-bosses-anvil research.md R17, FR-004)', () => {
  const slam = (start: number, land: number): Warning => ({
    boss: 99,
    attack: 'slam',
    shape: 'circle',
    x: 100,
    y: 200,
    radius: 64,
    angle: null,
    length: null,
    halfWidth: null,
    side: null,
    points: null,
    start,
    land,
  });

  /** A warning from tick 10 landing during tick 76 (gone once the tick is 77); Reduce effects as given. */
  function play(reduce: boolean) {
    const { service, fx, state } = setup();
    service.setReduce(reduce);
    state.warnings.push(slam(10, 76));
    at(fx, state, 10);
    at(fx, state, 40);
    state.warnings.length = 0;
    at(fx, state, 77);
    return { service, fx };
  }

  it('counts one attackWarn and one attackImpact, the impact with a flash and a shake', () => {
    const { service, fx } = play(false);
    expect(service.started.attackWarn).toBe(1);
    expect(service.started.attackImpact).toBe(1);
    expect(service.started.flash).toBe(1);
    expect(service.started.shake).toBe(1);
    const impact = fx.frame(77, 0).effects.find((e) => e.kind === 'attackImpact');
    expect(impact).toMatchObject({ x: 100, y: 200, light: 'flash' });
    expect(fx.frame(77, 0).shakeStart).toBe(77);
  });

  it('starts no flash and no shake under Reduce effects, but still counts the impact', () => {
    const { service, fx } = play(true);
    expect(service.started.attackImpact).toBe(1);
    expect(service.started.flash).toBe(0);
    expect(service.started.shake).toBe(0);
    expect(fx.frame(77, 0).shakeStart).toBeNull();
  });

  it('starts no impact for a warning removed before it lands (its boss defeated)', () => {
    const { service, fx, state } = setup();
    state.warnings.push(slam(10, 76));
    at(fx, state, 10);
    state.warnings.length = 0;
    at(fx, state, 76);
    expect(service.started.attackImpact).toBe(0);
  });
});
