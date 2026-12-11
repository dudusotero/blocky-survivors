import { describe, expect, it } from 'vitest';
import { DANGER_RED, SHATTER_COLORS, STREAK_ORANGE } from '../../../src/assets/manifest';
import { createRun } from '../../../src/core/run';
import type { Enemy, EnemyKind, Gem, RunState, Warning } from '../../../src/core/types';
import { EffectsEngine } from '../../../src/render/effects/engine';
import {
  gemTrailSource,
  IMPACT_FRAGMENTS,
  IMPACT_MORE_FRAGMENTS,
  registerMoments,
  streakTrailSource,
} from '../../../src/render/effects/moments';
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

describe('impacts and afterimages by kind (specs/024-bosses-streak-glyph research.md R12, R13)', () => {
  const area = (attack: Warning['attack'], fields: Partial<Warning>): Warning => ({
    boss: 0,
    attack,
    shape: 'circle',
    x: 0,
    y: 0,
    radius: 56,
    angle: null,
    length: null,
    halfWidth: null,
    side: null,
    points: null,
    start: 10,
    land: 76,
    ...fields,
  });
  const path = (boss: number): Warning =>
    area('path', {
      boss,
      shape: 'path',
      radius: null,
      angle: 0,
      length: 100,
      halfWidth: 24,
      side: 1,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 160 },
        { x: 260, y: 160 },
      ],
      land: 70,
    });

  /** Lands `warnings` of a boss of `kind` (id 500): seen at tick 10, gone at tick `land + 1`. */
  function land(kind: 'anvil' | 'streak' | 'glyph', warnings: Warning[], reduce = false) {
    const { service, fx, state } = setup();
    service.setReduce(reduce);
    const id = 500;
    state.enemies.push({ ...enemy(id, kind), x: 0, y: 0, px: 0, py: 0 });
    state.bosses.push({
      id,
      kind,
      cycle: 1,
      round: 2,
      maxHealth: 10,
      target: 0,
      attack: kind === 'streak' ? 'path' : kind === 'glyph' ? 'runes+beam' : 'charge+slam',
      attacks: 2,
      phase: 'warn',
      phaseEnd: warnings[0]!.land,
      rushTo: null,
      dash: null,
    });
    state.warnings.push(...warnings.map((w) => ({ ...w, boss: id })));
    at(fx, state, 10);
    expect(service.started.attackWarn).toBe(1);
    state.warnings.length = 0;
    const boss = state.bosses[0]!;
    boss.phase = 'strike';
    if (kind === 'streak') boss.dash = warnings[0]!.points!.map((p) => ({ ...p }));
    at(fx, state, warnings[0]!.land + 1);
    const effects = fx.frame(warnings[0]!.land + 1, 0).effects;
    return {
      service,
      fx,
      state,
      bursts: effects.filter((e) => e.kind === 'attackImpact' || e.kind === 'impactBurst'),
    };
  }

  it('bursts at each Runes circle, one flash and one shake for the landing', () => {
    const circles = [0, 1, 2, 3].map((i) => area('runes', { x: i * 100 }));
    const { service, bursts } = land('glyph', circles);
    expect(bursts.map((b) => b.x)).toEqual([0, 100, 200, 300]);
    expect(bursts.map((b) => b.particles)).toEqual([
      IMPACT_FRAGMENTS,
      IMPACT_MORE_FRAGMENTS,
      IMPACT_MORE_FRAGMENTS,
      IMPACT_MORE_FRAGMENTS,
    ]);
    expect(service.started).toMatchObject({ attackImpact: 1, flash: 1, shake: 1, streakDash: 0 });
  });

  it("bursts at a path's three segment midpoints", () => {
    const { service, bursts } = land('streak', [path(0)]);
    expect(bursts.map((b) => [b.x, b.y])).toEqual([
      [50, 0],
      [100, 80],
      [180, 160],
    ]);
    expect(bursts[0]!.colors).toContain(STREAK_ORANGE);
    expect(bursts[0]!.colors).not.toContain(DANGER_RED);
    expect(service.started).toMatchObject({ attackImpact: 1, flash: 1, shake: 1 });
  });

  it('bursts at both areas of a pair, with one impact, flash and shake', () => {
    const slam = area('slam', { radius: 64 });
    const charge = area('charge', {
      shape: 'lane',
      radius: null,
      angle: 0,
      length: 300,
      halfWidth: 30,
    });
    const { service, bursts } = land('anvil', [charge, slam]);
    expect(bursts.map((b) => [b.x, b.y])).toEqual([
      [150, 0],
      [0, 0],
    ]);
    expect(service.started).toMatchObject({
      attackWarn: 1,
      attackImpact: 1,
      flash: 1,
      shake: 1,
      streakDash: 0,
    });
  });

  it('starts no flash and no shake under Reduce effects', () => {
    const circles = [0, 1, 2, 3].map((i) => area('runes', { x: i * 100 }));
    const { service, bursts } = land('glyph', circles, true);
    expect(bursts).toHaveLength(4);
    expect(service.started).toMatchObject({ attackImpact: 1, flash: 0, shake: 0 });
  });

  it("starts one orange trail following Streak's dash per path, within the trail cap", () => {
    const { service, fx, state } = land('streak', [path(0)]);
    expect(service.started.streakDash).toBe(1);
    const trail = fx.frame(71, 0).effects.find((e) => e.kind === 'streakDash');
    expect(trail).toMatchObject({ trail: true, colors: [STREAK_ORANGE] });
    const body = state.enemies[0]!;
    for (let tick = 72; tick < 75; tick++) {
      body.x += 10;
      at(fx, state, tick);
    }
    expect(fx.frame(74, 0).trails.get(streakTrailSource(body.id))?.points.length).toBe(3);
    expect(fx.frame(74, 0).trails.live).toBeLessThanOrEqual(service.caps().trails);
    // The dash over, the trail ends.
    state.bosses[0]!.dash = null;
    at(fx, state, 75);
    expect(fx.frame(75, 0).trails.get(streakTrailSource(body.id))).toBeUndefined();
  });

  it("keeps the boss's own halo when it is defeated in the step its attack lands", () => {
    const circles = [0, 1, 2, 3].map((i) => area('runes', { x: i * 100 }));
    const alive = land('glyph', circles).bursts[0]!.colors;
    const anvil = land('anvil', [area('slam', {})]).bursts[0]!.colors;
    const { service, fx, state } = setup();
    state.enemies.push({ ...enemy(500, 'glyph'), x: 0, y: 0, px: 0, py: 0 });
    state.warnings.push(...circles.map((w) => ({ ...w, boss: 500 })));
    at(fx, state, 10);
    state.warnings.length = 0;
    state.enemies.length = 0;
    at(fx, state, 77);
    const impact = fx.frame(77, 0).effects.find((e) => e.kind === 'attackImpact');
    expect(service.started.attackImpact).toBe(1);
    expect(impact?.colors).toEqual(alive);
    expect(impact?.colors).not.toEqual(anvil);
  });

  it('starts no afterimages and no impact when Streak dies before land', () => {
    const { service, fx, state } = setup();
    state.enemies.push({ ...enemy(500, 'streak'), x: 0, y: 0, px: 0, py: 0 });
    state.warnings.push({ ...path(0), boss: 500 });
    at(fx, state, 10);
    state.warnings.length = 0;
    state.enemies.length = 0;
    at(fx, state, 40);
    expect(service.started).toMatchObject({ streakDash: 0, attackImpact: 0 });
  });
});
