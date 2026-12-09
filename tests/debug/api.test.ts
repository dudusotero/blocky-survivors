import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { dropGem } from '../../src/core/gems';
import { createRun, stepRun } from '../../src/core/run';
import type { HeroKind, RunState } from '../../src/core/types';
import { satelliteGap, satellitePositions } from '../../src/core/weapons';
import type { SoundKey } from '../../src/assets/manifest';
import type { SoundPlayer } from '../../src/audio/player';
import { createSound } from '../../src/audio/sound';
import { createDebugApi, type SelectSnapshot } from '../../src/debug/api';
import { createSoundSettingsStore } from '../../src/save/soundSettings';
import type { GameSession } from '../../src/scenes/GameScene';

/** A player with an audio context that starts every sound. */
function fakePlayer(): SoundPlayer {
  return { ready: true, unlock() {}, now: () => 0, setLevel() {}, start: () => true, stopAll() {} };
}

/** A session like GameScene's in test mode: the run starts paused at tick 0. */
function fakeSession(
  seed: number,
  heroes: readonly HeroKind[] = ['dash'],
): GameSession & { state: RunState; paused: boolean } {
  const session = {
    state: createRun({ seed, heroes, invulnerable: false }),
    paused: true,
    pause() {
      if (session.state.phase !== 'over') session.paused = true;
    },
    resume() {
      if (session.state.phase !== 'over') session.paused = false;
    },
    step(ticks: number) {
      for (let i = 0; i < ticks && session.state.phase === 'running'; i++) {
        stepRun(session.state, []);
      }
    },
  };
  return session;
}

describe('debug API (contracts/debug-api.md)', () => {
  it("reports each player's hero (spec 003)", () => {
    const session = fakeSession(3, ['orbit', 'brick']);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run!.players.map((p) => p.hero)).toEqual(['orbit', 'brick']);
  });

  it('reports the events of the last step as a frozen copy (spec 005)', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run!.events).toEqual([]);
    dropGem(session.state, 0, 0);
    api.step(1);
    const { events } = api.snapshot().run!;
    expect(events).toEqual([{ kind: 'gem', player: 0, enemy: null, count: 1 }]);
    expect(Object.isFrozen(events) && Object.isFrozen(events[0])).toBe(true);
    expect(events).not.toBe(session.state.events);
  });

  it('reports no run before a run exists, with the page seed', () => {
    const api = createDebugApi(
      () => 'title',
      () => null,
      7,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot()).toMatchObject({ scene: 'title', seed: 7, run: null });
    expect(Object.isFrozen(api) && Object.isFrozen(api.snapshot())).toBe(true);
    expect(() => api.step(1)).toThrow();
  });

  it('steps a paused run exactly and reports its seed, phase and hash', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run).toMatchObject({ tick: 0, phase: 'paused', enemies: 0, kills: 0 });
    const after = api.step(600);
    expect(after.seed).toBe(12345);
    expect(after.run?.tick).toBe(600);
    expect(after.run?.phase).toBe('paused');
    expect(after.run?.hash).toBe(hashState(session.state));
    expect(Object.isFrozen(after.run) && Object.isFrozen(after.run?.players)).toBe(true);
  });

  it('counts the enemies of each kind, adding up to the total', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run?.enemiesByKind).toEqual({ cube: 0, chip: 0, slab: 0 });
    for (const [id, kind] of [
      [900, 'cube'],
      [901, 'chip'],
      [902, 'slab'],
      [903, 'slab'],
    ] as const) {
      session.state.enemies.push({ id, kind, x: 900, y: 900, px: 900, py: 900, health: 1 });
    }
    const run = api.snapshot().run!;
    expect(run.enemiesByKind).toEqual({ cube: 1, chip: 1, slab: 2 });
    expect(run.enemies).toBe(4);
    expect(Object.isFrozen(run.enemiesByKind)).toBe(true);
  });

  it('refuses to step a running run or a non-positive-integer count', () => {
    const session = fakeSession(1);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    for (const bad of [0, -1, 1.5, Number.NaN]) expect(() => api.step(bad)).toThrow();
    api.resume();
    expect(api.snapshot().run?.phase).toBe('running');
    expect(() => api.step(1)).toThrow();
  });

  it('stops stepping at game over and reports over', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    // A hero about to die, so no level-up offer holds the run before game over.
    session.state.players[0]!.health = 1;
    session.state.enemies.push({ id: 999, kind: 'cube', x: 0, y: 0, px: 0, py: 0, health: 2 });
    const end = api.step(10800);
    expect(end.run?.phase).toBe('over');
    expect(end.run?.tick).toBeLessThan(10800);
    expect(api.step(1)).toEqual(end);
  });

  it('returns the snapshot without advancing when the run ended in real time', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    api.resume();
    while (session.state.phase === 'running') {
      stepRun(session.state, [{ moveX: 0, moveY: 0, choice: 0 }]);
    }
    expect(session.paused).toBe(false);
    const before = api.snapshot();
    expect(before.run?.phase).toBe('over');
    expect(api.step(5)).toEqual(before);
  });

  it('reports gems, levels, experience, upgrades and the pending offer', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run).toMatchObject({
      gems: 0,
      players: [
        {
          hero: 'dash',
          level: 1,
          xp: 0,
          xpToNext: 5,
          upgrades: {
            damage: 0,
            cooldown: 0,
            multishot: 0,
            speed: 0,
            vitality: 0,
            reach: 0,
            pulseSize: 0,
            pulseDamage: 0,
            satelliteCount: 0,
            satelliteSpeed: 0,
          },
          offer: null,
        },
      ],
    });
    expect(Object.keys(api.snapshot().run!.players[0]!.upgrades)).toHaveLength(10);
    const player = session.state.players[0]!;
    player.xp = 4;
    player.upgrades.reach = 2;
    dropGem(session.state, 0, 0);
    dropGem(session.state, 500, 0);
    const after = api.step(1);
    expect(after.run?.gems).toBe(1);
    const view = after.run!.players[0]!;
    expect([view.level, view.xp, view.xpToNext]).toEqual([2, 0, 9]);
    expect(view.offer).toEqual(
      player.offer!.map((kind) => ({ kind, level: kind === 'reach' ? 3 : 1 })),
    );
    // A step with an offer pending never advances nor chooses.
    expect(api.step(5).run).toMatchObject({ tick: 1, players: [{ offer: view.offer }] });
  });

  it('reports the sound settings, level and sounds started, also before a run (spec 005)', () => {
    const sound = createSound(fakePlayer(), createSoundSettingsStore(null));
    const api = createDebugApi(
      () => 'title',
      () => null,
      7,
      sound,
    );
    const before = api.snapshot().sound;
    expect(before).toMatchObject({ volume: 6, muted: false, level: 0.36 });
    expect(Object.values(before.started)).toEqual(Array(11).fill(0));
    sound.playEvents([{ kind: 'defeat', player: 0, enemy: 'cube', count: 2 }]);
    sound.toggleMute();
    const after = api.snapshot().sound;
    expect(after).toMatchObject({ volume: 6, muted: true, level: 0 });
    expect(after.started['sound.defeat' satisfies SoundKey]).toBe(2);
    expect(Object.isFrozen(after) && Object.isFrozen(after.started)).toBe(true);
  });
  it('reports the collision fields: crowd factor, touching, overlapping and pairs (spec 006)', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run).toMatchObject({
      players: [{ crowdFactor: 1, touching: 0, overlapping: 0 }],
      overlapPairs: 0,
    });
    session.state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: true });
    // Dash (half 12) and a Cube (half 12) pressed together at exactly the reach.
    session.state.enemies.push({ id: 900, kind: 'cube', x: 24, y: 0, px: 24, py: 0, health: 2 });
    expect(api.snapshot().run).toMatchObject({
      players: [{ crowdFactor: 1, touching: 1, overlapping: 0 }],
      overlapPairs: 0,
    });
  });
  it('reports the select layout only while scene title is on top (spec 007)', () => {
    const rect = { x: 16, y: 80, width: 170, height: 140 };
    const layout: SelectSnapshot = {
      width: 568,
      height: 320,
      highlight: 'brick',
      title: { x: 100, y: 20, width: 220, height: 36 },
      hint: { x: 50, y: 230, width: 460, height: 16 },
      options: { x: 412, y: 16, width: 140, height: 44 },
      cards: [
        { hero: 'dash', rect, content: { x: 24, y: 88, width: 140, height: 120 } },
        {
          hero: 'brick',
          rect: { ...rect, x: 199 },
          content: { x: 207, y: 88, width: 150, height: 125 },
        },
        {
          hero: 'orbit',
          rect: { ...rect, x: 381 },
          content: { x: 389, y: 88, width: 150, height: 120 },
        },
      ],
    };
    const sound = createSound(fakePlayer(), createSoundSettingsStore(null));
    let scene = 'title';
    const api = createDebugApi(
      () => scene,
      () => null,
      1,
      sound,
      () => layout,
    );
    const select = api.snapshot().select;
    expect(select).toEqual(layout);
    expect(Object.isFrozen(select)).toBe(true);
    for (const other of ['options', 'game']) {
      scene = other;
      expect(api.snapshot().select).toBeNull();
    }
    expect(
      createDebugApi(
        () => 'title',
        () => null,
        1,
        sound,
      ).snapshot().select,
    ).toBeNull();
  });

  it('reports each player’s weapon and the hit-sound gap (specs/008-balance-lab)', () => {
    const session = fakeSession(4, ['dash', 'brick', 'orbit']);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    api.step(5);
    const players = api.snapshot().run!.players;
    expect(players[0]!.weapon).toEqual({
      kind: 'bolt',
      cooldown: session.state.players[0]!.cooldown,
    });
    expect(players[1]!.weapon).toEqual({
      kind: 'pulse',
      half: 60,
      interval: 15,
      damage: 0.21,
      push: 8,
      nextPulse: 10,
    });
    expect(Object.isFrozen(players[1]!.weapon)).toBe(true);
    const orbit = session.state.players[2]!;
    expect(players[2]!.weapon).toEqual({
      kind: 'satellites',
      count: 2,
      ring: 60,
      gap: satelliteGap(orbit),
      satellites: satellitePositions(orbit),
    });
    const satellites = players[2]!.weapon;
    if (satellites.kind !== 'satellites') throw new Error('Orbit has Satellites');
    expect(satellites.gap).toBeGreaterThanOrEqual(12);
    expect(Object.isFrozen(satellites.satellites)).toBe(true);
    expect(api.snapshot().sound.minGap).toEqual({ 'sound.hit': 0.1 });
    expect(Object.keys(api.snapshot().sound.started)).toHaveLength(11);
  });
});
