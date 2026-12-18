import { describe, expect, it } from 'vitest';
import { stepUntil } from '../bounded';
import { hashState } from '../../src/core/hash';
import { dropGem } from '../../src/core/gems';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { createRun, stepRun } from '../../src/core/run';
import { BREATHER } from '../../src/core/offers';
import { TEXT } from '../../src/ui/text';
import { EMBERSTEP_BURN_TICKS, SWATH_REACH } from '../../src/core/balance';
import { FUSED_STATS, WEAPON_LEVELS } from '../../src/core/items';
import { SKILL_STATS } from '../../src/core/skills';
import { xpToNext } from '../../src/core/stats';
import type { HeroKind, RunState } from '../../src/core/types';
import { satelliteGap, satellitePositions } from '../../src/core/weapons';
import type { SoundKey } from '../../src/assets/manifest';
import type { SoundPlayer } from '../../src/audio/player';
import { createSound } from '../../src/audio/sound';
import {
  createDebugApi,
  type DrawnCharacterEntry,
  type DrawnFrame,
  type BossHudSnapshot,
  type ChatSnapshot,
  type RoomSnapshot,
  type HudBarsSnapshot,
  type JoystickSnapshot,
  type OfferScreenSnapshot,
  type PauseSnapshot,
  roomSnapshot,
  type HoldSnapshot,
  type RoomScreenSnapshot,
  type RoomSource,
  type SelectSnapshot,
} from '../../src/debug/api';
import { readUrlFlags } from '../../src/debug/flags';
import { createEffects } from '../../src/render/effects/service';
import { createSoundSettingsStore } from '../../src/save/soundSettings';
import type { GameSession } from '../../src/scenes/GameScene';
import { type SkillHud, skillHud } from '../../src/ui/skillLayout';
import {
  createAndJoin,
  createHarness,
  dropConnection,
  runFrames,
  runSteps,
  startRun,
} from '../net/harness';

/** A player with an audio context that starts every sound. */
function fakePlayer(): SoundPlayer {
  return {
    ready: true,
    usable: () => true,
    unlock() {},
    now: () => 0,
    running: () => true,
    setLevel() {},
    start: () => true,
    stopAll() {},
    decode: () => null,
    startTheme: () => null,
    fadeTheme() {},
    themeState: () => 'off',
  };
}

/** Upper bound for a run standing still to end (about 8,230 ticks today). */
const MAX_TICKS_TO_RUN_END = 100_000;

/** A session like GameScene's in test mode: the run starts paused at tick 0. */
function fakeSession(
  seed: number,
  heroes: readonly HeroKind[] = ['dash'],
): GameSession & {
  state: RunState;
  paused: boolean;
  view: PauseSnapshot | null;
  offerView: OfferScreenSnapshot | null;
  stick: JoystickSnapshot | null;
  hud: BossHudSnapshot;
  bars: HudBarsSnapshot;
  skill: SkillHud | null;
  chat: ChatSnapshot | null;
} {
  const session = {
    state: createRun({ seed, heroes, invulnerable: false }),
    paused: true,
    view: null as PauseSnapshot | null,
    offerView: null as OfferScreenSnapshot | null,
    stick: null as JoystickSnapshot | null,
    hud: {
      banner: null,
      bar: null,
      arrow: null,
      timer: { x: 1200, y: 80, width: 64, height: 24 },
      pauseButton: null,
    } as BossHudSnapshot,
    bars: {
      health: { text: '600 / 600', fontSize: 14, bar: { x: 16, y: 20, width: 240, height: 16 } },
      xp: { text: '0 / 5', fontSize: 12, bar: { x: 16, y: 40, width: 240, height: 14 } },
    } as HudBarsSnapshot,
    skill: null as SkillHud | null,
    skillHud: () => session.skill,
    chat: null as ChatSnapshot | null,
    chatView: () => session.chat,
    joystickView: () => session.stick,
    bossHud: () => session.hud,
    hudBars: () => session.bars,
    pauseView: () => session.view,
    offerScreen: () => session.offerView,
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

  it('reports the opening on every scene, not playing before any opening (spec 025)', () => {
    const api = createDebugApi(
      () => 'title',
      () => null,
      7,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const { opening } = api.snapshot();
    expect(opening).toEqual({ playing: false, shot: null, time: null, music: 'off' });
    expect(Object.isFrozen(opening)).toBe(true);
    const status = { playing: true, shot: 'chase' as const, time: 14.2, music: 'silent' as const };
    const during = createDebugApi(
      () => 'opening',
      () => null,
      7,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
      undefined,
      undefined,
      undefined,
      undefined,
      () => status,
    ).snapshot();
    expect(during).toMatchObject({ scene: 'opening', select: null, opening: status });
    expect(during.opening).not.toBe(status);
  });

  it('reports the title screen as a frozen copy, null on every scene by default (spec 028)', () => {
    const sound = createSound(fakePlayer(), createSoundSettingsStore(null));
    const plain = createDebugApi(
      () => 'title',
      () => null,
      7,
      sound,
    );
    expect(plain.snapshot().titleScreen).toBeNull();
    const screen = {
      width: 1280,
      height: 720,
      name: { x: 64, y: 58, width: 1152, height: 120 },
      prompt: { x: 440, y: 636, width: 400, height: 41 },
      promptText: 'Tap or press a key to play',
      version: { text: 'v0.22.0', rect: { x: 16, y: 688, width: 52, height: 20 } },
      links: [
        {
          text: 'Source on GitHub',
          url: 'https://github.com/dudusotero/blocky-survivors',
          rect: { x: 99, y: 676, width: 154, height: 44 },
        },
        {
          text: 'by Eduardo Sotero',
          url: 'https://github.com/dudusotero',
          rect: { x: 1100, y: 676, width: 164, height: 44 },
        },
      ],
    };
    const held = createDebugApi(
      () => 'opening',
      () => null,
      7,
      sound,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      () => screen,
    ).snapshot();
    expect(held).toMatchObject({ scene: 'opening', select: null, run: null, titleScreen: screen });
    expect(held.titleScreen).not.toBe(screen);
    const { name, prompt, version, links } = held.titleScreen!;
    const parts = [held.titleScreen, name, prompt, version, version.rect, links];
    for (const part of [...parts, ...links, ...links.map((link) => link.rect)]) {
      expect(Object.isFrozen(part)).toBe(true);
    }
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
    stepUntil(
      () => session.state.phase !== 'running',
      () => stepRun(session.state, [{ moveX: 0, moveY: 0, choice: 0 }]),
      MAX_TICKS_TO_RUN_END,
      'end of the run',
    );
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
          build: {
            weapons: [{ item: 'bolt', level: 1 }],
            passives: [],
            weaponSlots: 6,
            passiveSlots: 6,
          },
          offer: null,
          autoBreather: false,
          revive: 0,
          away: false,
        },
      ],
    });
    const player = session.state.players[0]!;
    player.xp = 4;
    player.build.weapons[0]!.level = 2;
    dropGem(session.state, 0, 0);
    dropGem(session.state, 500, 0);
    const after = api.step(1);
    expect(after.run?.gems).toBe(1);
    const far = session.state.gems[0]!;
    expect(after.run?.gemList).toEqual([
      { id: far.id, x: 500, y: 0, value: 1, waited: 1, flying: false },
    ]);
    expect(Object.isFrozen(after.run?.gemList) && Object.isFrozen(after.run?.gemList[0])).toBe(
      true,
    );
    expect(after.run?.merges).toEqual([]);
    const view = after.run!.players[0]!;
    expect([view.level, view.xp, view.xpToNext]).toEqual([2, 0, 9]);
    expect(view.build.weapons).toEqual([{ item: 'bolt', level: 2 }]);
    expect(view.offer).toEqual(player.offer);
    expect(view.offer).not.toBe(player.offer);
    expect(Object.isFrozen(view.offer) && Object.isFrozen(view.offer![0])).toBe(true);
    for (const card of view.offer!) {
      expect(card).toEqual(
        card.item === 'bolt'
          ? { item: 'bolt', card: 'level', level: 3 }
          : { item: card.item, card: 'new', level: 1 },
      );
    }
    // A step with an offer pending never advances nor chooses.
    expect(api.step(5).run).toMatchObject({ tick: 1, players: [{ offer: view.offer }] });
  });

  it('reports the merges of the last step (specs/015-merging-gems FR-007)', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    session.state.tick = 29;
    dropGem(session.state, 1000, 0);
    dropGem(session.state, 1030, 0);
    for (const gem of session.state.gems) gem.waited = 300;
    const [a, b] = session.state.gems;
    const run = api.step(1).run!;
    expect(run.merges).toEqual([{ id: b!.id, x: 1030, y: 0, into: a!.id }]);
    expect(Object.isFrozen(run.merges) && Object.isFrozen(run.merges[0])).toBe(true);
    expect(run.gemList).toEqual([
      { id: a!.id, x: 1000, y: 0, value: 2, waited: 301, flying: false },
    ]);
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
    expect(before).toMatchObject({ volume: 6, muted: false, level: 0.36, running: true });
    expect(Object.values(before.started)).toEqual(Array(21).fill(0));
    sound.playEvents([{ kind: 'defeat', player: 0, enemy: 'cube', count: 2 }]);
    sound.toggleMute();
    const after = api.snapshot().sound;
    // A muted game's sound runs too (spec 032).
    expect(after).toMatchObject({ volume: 6, muted: true, level: 0, running: true });
    expect(after.started['sound.defeat' satisfies SoundKey]).toBe(2);
    expect(Object.isFrozen(after) && Object.isFrozen(after.started)).toBe(true);
    const stopped = createDebugApi(
      () => 'title',
      () => null,
      7,
      createSound({ ...fakePlayer(), running: () => false }, createSoundSettingsStore(null)),
    );
    expect(stopped.snapshot().sound.running).toBe(false);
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
      friend: null,
      notice: null,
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

  it('reports each player’s weapon summaries and the hit-sound gap (specs 008 and 009)', () => {
    const session = fakeSession(4, ['dash', 'brick', 'orbit']);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    api.step(5);
    const players = api.snapshot().run!.players;
    expect(players[0]!.weapons).toEqual([
      { item: 'bolt', kind: 'bolt', cooldown: session.state.players[0]!.build.weapons[0]!.timer },
    ]);
    expect(players[1]!.weapons).toEqual([
      {
        item: 'pulse',
        kind: 'pulse',
        half: 60,
        interval: 15,
        damage: 0.2025,
        push: 8,
        nextPulse: 10,
      },
    ]);
    expect(Object.isFrozen(players[1]!.weapons) && Object.isFrozen(players[1]!.weapons[0])).toBe(
      true,
    );
    const orbit = session.state.players[2]!;
    const slot = orbit.build.weapons[0]!;
    expect(players[2]!.weapons).toEqual([
      {
        item: 'satellites',
        kind: 'satellites',
        count: 2,
        ring: 60,
        gap: satelliteGap(orbit, slot),
        satellites: satellitePositions(orbit, slot),
      },
    ]);
    const satellites = players[2]!.weapons[0]!;
    if (satellites.kind !== 'satellites') throw new Error('Orbit has Satellites');
    expect(satellites.gap).toBeGreaterThanOrEqual(12);
    expect(Object.isFrozen(satellites.satellites)).toBe(true);
    expect(api.snapshot().sound.minGap).toEqual({
      'sound.hit': 0.1,
      'sound.fire': 0.1,
      'sound.pulse': 0.1,
    });
    expect(Object.keys(api.snapshot().sound.started)).toHaveLength(21);
  });

  it('lists every weapon of the build in slot order, with the snapshot fields removed (spec 009)', () => {
    const session = fakeSession(4, ['dash']);
    session.state = createRun({
      seed: 4,
      heroes: ['dash'],
      invulnerable: false,
      startItems: [
        { item: 'pulse', level: 1 },
        { item: 'quickStep', level: 2 },
      ],
    });
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = api.snapshot().run!.players[0]!;
    expect(view.build).toEqual({
      weapons: [
        { item: 'bolt', level: 1 },
        { item: 'pulse', level: 1 },
      ],
      passives: [{ item: 'quickStep', level: 2 }],
      weaponSlots: 6,
      passiveSlots: 6,
    });
    expect(view.weapons.map((w) => w.kind)).toEqual(['bolt', 'pulse']);
    expect(Object.isFrozen(view.build) && Object.isFrozen(view.build.weapons[0])).toBe(true);
    expect(view).not.toHaveProperty('upgrades');
    expect(view).not.toHaveProperty('weapon');
  });

  it.each(HERO_KINDS)(
    'starts %s with only its weapon at level 1 and a first offer of 3 item cards (SC-001)',
    (hero) => {
      const session = fakeSession(12345, [hero]);
      const api = createDebugApi(
        () => 'game',
        () => session,
        1,
        createSound(fakePlayer(), createSoundSettingsStore(null)),
      );
      expect(api.snapshot().run!.players[0]!.build).toEqual({
        weapons: [{ item: HERO_STATS[hero].weapon, level: 1 }],
        passives: [],
        weaponSlots: 6,
        passiveSlots: 6,
      });
      // One gem short of level 2, then a gem on the hero: the first level-up draws the first offer.
      session.state.players[0]!.xp = xpToNext(1) - 1;
      dropGem(session.state, session.state.players[0]!.x, session.state.players[0]!.y);
      const offer = api.step(1).run!.players[0]!.offer;
      expect(offer).toHaveLength(3);
      const items = offer!.map((card) => card.item);
      expect(new Set(items).size).toBe(3);
      for (const card of offer!) {
        if (card.item === HERO_STATS[hero].weapon) {
          expect(card).toEqual({ item: card.item, card: 'level', level: 2 });
        } else {
          expect(card).toEqual({ item: card.item, card: 'new', level: 1 });
        }
      }
    },
  );

  it('reports the end reason and the pause layout while scene game is on top (spec 010)', () => {
    const session = fakeSession(12345);
    let scene = 'game';
    const api = createDebugApi(
      () => scene,
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run!.endReason).toBeNull();
    expect(api.snapshot().pause).toBeNull();
    const view: PauseSnapshot = {
      screen: 'confirm',
      width: 640,
      height: 280,
      label: { x: 20, y: 72, width: 280, height: 40 },
      hint: { x: 30, y: 120, width: 260, height: 20 },
      buttons: [
        { name: 'giveUp', rect: { x: 16, y: 156, width: 136, height: 56 } },
        { name: 'back', rect: { x: 168, y: 156, width: 136, height: 56 } },
      ],
      list: null,
      hero: { x: 310.7, y: 130.7, width: 18.7, height: 18.7 },
      highlight: 'back',
      rows: [],
    };
    session.view = view;
    const pause = api.snapshot().pause;
    expect(pause).toEqual(view);
    expect(Object.isFrozen(pause)).toBe(true);
    expect(Object.isFrozen(pause!.buttons[0]!.rect)).toBe(true);
    // The pause screen lists its rows with each partner (specs/018-fusions contracts/debug-api.md).
    const rows = [
      { item: 'bolt', partner: 'tightSpring', partnerHeld: true },
      { item: 'tightSpring', partner: null, partnerHeld: false },
    ] as const;
    session.view = { ...view, screen: 'pause', highlight: null, rows };
    const paused = api.snapshot().pause!;
    expect(paused.rows).toEqual(rows);
    expect(Object.isFrozen(paused.rows[0])).toBe(true);
    // Leave on the waiting screen for a choice (specs/034-open-room-cases contracts/debug-api.md).
    const buttons = [{ name: 'leave', rect: { x: 560, y: 408, width: 160, height: 56 } }] as const;
    session.view = { ...view, screen: 'waitingForChoice', highlight: null, buttons };
    expect(api.snapshot().pause).toEqual(session.view);
    // Options (or any other scene) on top: no pause layout.
    scene = 'options';
    expect(api.snapshot().pause).toBeNull();
    scene = 'game';
    // An over run given up: the snapshot says so and stepping changes nothing.
    stepRun(session.state, [{ moveX: 0, moveY: 0, giveUp: true }]);
    session.view = null;
    const over = api.snapshot();
    expect(over.run!.phase).toBe('over');
    expect(over.run!.endReason).toBe('gaveUp');
    expect(over.pause).toBeNull();
    expect(api.step(10).run!.tick).toBe(over.run!.tick);
  });

  it('reports the auto-pick setting and the offer screen while scene game is on top (spec 014)', () => {
    const session = fakeSession(12345);
    let scene = 'game';
    const api = createDebugApi(
      () => scene,
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run!.players[0]!.autoBreather).toBe(false);
    expect(api.snapshot().offerScreen).toBeNull();
    session.state.players[0]!.autoBreather = true;
    expect(api.snapshot().run!.players[0]!.autoBreather).toBe(true);
    const view: OfferScreenSnapshot = {
      width: 640,
      height: 280,
      heading: 'Level up!',
      cards: [{ x: 80, y: 62, width: 480, height: 120 }],
      checkbox: { x: 80, y: 190, width: 480, height: 44, ticked: true },
    };
    session.offerView = view;
    const shown = api.snapshot().offerScreen;
    expect(shown).toEqual(view);
    expect(Object.isFrozen(shown) && Object.isFrozen(shown!.cards[0])).toBe(true);
    expect(Object.isFrozen(shown!.checkbox)).toBe(true);
    scene = 'options';
    expect(api.snapshot().offerScreen).toBeNull();
  });

  it('reports the heading of a boss chest offer (specs/019-bosses-anvil US2 AS1)', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    session.state.players[0]!.offer = [BREATHER];
    session.state.players[0]!.offerSource = 'chest';
    session.offerView = {
      width: 1280,
      height: 720,
      heading: TEXT.bossChest,
      cards: [{ x: 400, y: 300, width: 480, height: 120 }],
      checkbox: null,
    };
    const snap = api.snapshot();
    expect(snap.offerScreen!.heading).toBe('Boss chest!');
    expect(snap.run!.players[0]!.offerSource).toBe('chest');
  });

  it('reports the touch joystick as drawn only while scene game is on top (spec 016 FR-006)', () => {
    const session = fakeSession(12345);
    let scene = 'game';
    const api = createDebugApi(
      () => scene,
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().joystick).toBeNull();
    const stick: JoystickSnapshot = { baseX: 300, baseY: 600, knobX: 364, knobY: 600 };
    session.stick = stick;
    const shown = api.snapshot().joystick;
    expect(shown).toEqual(stick);
    expect(shown).not.toBe(stick);
    expect(Object.isFrozen(shown)).toBe(true);
    scene = 'title';
    expect(api.snapshot().joystick).toBeNull();
  });

  it('reports a Hopwire given by ?build=hopwire:3 and its last strike (specs/011-new-weapons-1 FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=hopwire:3').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    session.state.enemies.push({ id: 99, kind: 'slab', x: 200, y: 0, px: 200, py: 0, health: 1e6 });
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'hopwire', level: 3 },
    ]);
    expect(view().weapons[1]).toEqual({
      item: 'hopwire',
      kind: 'hopwire',
      cooldown: 60,
      hits: 4,
      jump: 80,
      damage: 2.5,
      lastStrike: null,
    });
    api.step(60);
    const hopwire = view().weapons[1]!;
    if (hopwire.kind !== 'hopwire') throw new Error('slot 2 holds Hopwire');
    expect(hopwire.cooldown).toBe(60);
    expect(hopwire.lastStrike!.tick).toBe(59);
    expect(hopwire.lastStrike!.points).toHaveLength(2);
    expect(hopwire.lastStrike!.points[0]).toEqual({ x: 0, y: 0 });
    expect(Object.isFrozen(hopwire.lastStrike)).toBe(true);
  });

  it('reports a Stamper given by ?build=stamper:2 and its falling blocks (specs/011-new-weapons-1 FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=stamper:2').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    session.state.enemies.push({ id: 99, kind: 'slab', x: 250, y: 0, px: 250, py: 0, health: 1e6 });
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'stamper', level: 2 },
    ]);
    expect(view().weapons[1]).toEqual({
      item: 'stamper',
      kind: 'stamper',
      cooldown: 75,
      blocks: 2,
      half: 26,
      damage: 2,
      falling: [],
    });
    api.step(76);
    const stamper = view().weapons[1]!;
    if (stamper.kind !== 'stamper') throw new Error('slot 2 holds Stamper');
    // One enemy in the target square: one block, dropped on its centre at tick 74, one tick fallen.
    expect(stamper.cooldown).toBe(74);
    expect(stamper.falling).toHaveLength(1);
    expect(stamper.falling[0]!.landsIn).toBe(23);
    expect(Object.isFrozen(stamper.falling)).toBe(true);
  });

  it('reports a Skimmer given by ?build=skimmer:2, its tiles and the facing (specs/011-new-weapons-1 FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=skimmer:2').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    expect(view().facing).toEqual({ x: 1, y: 0 });
    expect(Object.isFrozen(view().facing)).toBe(true);
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'skimmer', level: 2 },
    ]);
    expect(view().weapons[1]).toEqual({
      item: 'skimmer',
      kind: 'skimmer',
      cooldown: 90,
      tiles: 2,
      speed: 7,
      damage: 2,
      facing: { x: 1, y: 0 },
      active: [],
    });
    api.step(91);
    const skimmer = view().weapons[1]!;
    if (skimmer.kind !== 'skimmer') throw new Error('slot 2 holds Skimmer');
    // Thrown on step 90 from the hero's centre: ahead and behind, one tick flown.
    expect(skimmer.cooldown).toBe(89);
    expect(skimmer.active).toHaveLength(2);
    expect(skimmer.active[0]).toEqual({ x: 7, y: 0, back: false, shard: false });
    expect(skimmer.active[1]!.x).toBeCloseTo(-7, 9);
    expect(Object.isFrozen(skimmer.active)).toBe(true);
  });

  it('reports a Swath given by ?build=swath:3 and its last swipe with the ids hit (specs/012-new-weapons-2 FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=swath:3').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    const row = WEAPON_LEVELS.swath[2]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'swath', level: 3 },
    ]);
    expect(view().weapons[1]).toEqual({
      item: 'swath',
      kind: 'swath',
      cooldown: row.ticks,
      swipes: 1,
      reach: SWATH_REACH,
      width: row.width,
      damage: row.damage,
      lastSwipe: null,
    });
    const state = session.state;
    const id = state.nextId;
    const player = state.players[0]!;
    state.enemies.push({
      id,
      kind: 'slab',
      x: player.x + 40,
      y: player.y,
      px: player.x + 40,
      py: player.y,
      health: 100,
    });
    state.nextId += 1;
    api.step(row.ticks);
    const swath = view().weapons[1]!;
    if (swath.kind !== 'swath') throw new Error('slot 2 holds Swath');
    expect(swath.cooldown).toBe(row.ticks);
    expect(swath.lastSwipe).toEqual({
      tick: row.ticks - 1,
      directions: [{ x: 1, y: 0 }],
      hits: [id],
    });
    expect(Object.isFrozen(swath.lastSwipe!.hits)).toBe(true);
  });

  it('reports a Tagalong given by ?build=tagalong:3, its drones and its last volley (specs/012-new-weapons-2 FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=tagalong:3').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    const row = WEAPON_LEVELS.tagalong[2]!;
    const state = session.state;
    const player = state.players[0]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'tagalong', level: 3 },
    ]);
    expect(view().weapons[1]).toEqual({
      item: 'tagalong',
      kind: 'tagalong',
      cooldown: row.ticks,
      range: row.range,
      damage: row.damage,
      drones: [{ x: player.x, y: player.y - 40 }],
      lastVolley: null,
    });
    const id = state.nextId;
    state.enemies.push({
      id,
      kind: 'slab',
      x: player.x,
      y: player.y - 150,
      px: player.x,
      py: player.y - 150,
      health: 100,
    });
    state.nextId += 1;
    api.step(row.ticks);
    const tagalong = view().weapons[1]!;
    if (tagalong.kind !== 'tagalong') throw new Error('slot 2 holds Tagalong');
    expect(tagalong.cooldown).toBe(row.ticks);
    const volley = tagalong.lastVolley!;
    expect(volley.tick).toBe(row.ticks - 1);
    expect(volley.shots).toHaveLength(1);
    const shot = volley.shots[0]!;
    expect(shot.drone).toBe(0);
    expect(shot.target.id).toBe(id);
    expect(shot.target.kind).toBe('slab');
    // Health just before the shot, and the slab's centre when it was shot.
    const slab = state.enemies.find((enemy) => enemy.id === id)!;
    expect(shot.target.health - row.damage).toBe(slab.health);
    expect(shot.target.x).toBeCloseTo(slab.x, 0);
    expect(shot.target.y).toBeLessThan(player.y - 40);
    expect(Object.isFrozen(volley.shots)).toBe(true);
    expect(Object.isFrozen(shot.target)).toBe(true);
  });

  it('reports an Emberstep given by ?build=emberstep:3 and its live tiles (specs/012-new-weapons-2 FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=emberstep:3').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    const row = WEAPON_LEVELS.emberstep[2]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'emberstep', level: 3 },
    ]);
    expect(view().weapons[1]).toEqual({
      item: 'emberstep',
      kind: 'emberstep',
      cooldown: EMBERSTEP_BURN_TICKS,
      half: row.half,
      life: row.life,
      damage: row.damage,
      tiles: [],
    });
    const player = session.state.players[0]!;
    api.step(5);
    const ember = view().weapons[1]!;
    if (ember.kind !== 'emberstep') throw new Error('slot 2 holds Emberstep');
    expect(ember.cooldown).toBe(EMBERSTEP_BURN_TICKS - 5);
    expect(ember.tiles).toEqual([{ x: player.x, y: player.y, left: row.life - 4 }]);
    expect(Object.isFrozen(ember.tiles)).toBe(true);
    expect(api.snapshot().sound.minGap['sound.pulse']).toBe(0.1);
  });
});

describe('bosses in the snapshot (specs/019-bosses-anvil/contracts/debug-api.md)', () => {
  it('reports the schedule, the boss, its warnings, chests, the count and each offer source', () => {
    const session = fakeSession(4);
    session.state = createRun({
      seed: 4,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: { due: 600, kind: 'anvil', round: 1 },
    });
    const api = createDebugApi(
      () => 'game',
      () => session,
      4,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const start = api.snapshot().run!;
    expect(start.bossNext).toEqual({
      kind: 'anvil',
      cycle: 1,
      round: 1,
      due: 600,
      alarm: null,
      arrive: null,
      side: null,
    });
    expect([start.bosses, start.warnings, start.chests, start.bossesDefeated]).toEqual([
      [],
      [],
      [],
      0,
    ]);
    expect(start.players[0]!.offerSource).toBeNull();

    api.step(301);
    const alarm = api.snapshot().run!.bossNext;
    expect(alarm).toMatchObject({ alarm: 300, arrive: 600 });
    expect(['top', 'right', 'bottom', 'left']).toContain(alarm.side);

    // Invulnerable heroes collect no gems, so no offer holds the run.
    const run = api.step(300).run!;
    const boss = run.bosses[0]!;
    expect(boss).toMatchObject({ kind: 'anvil', cycle: 1, phase: 'walk', attack: 'charge' });
    expect(Object.keys(boss)).toEqual([
      'id',
      'kind',
      'cycle',
      'round',
      'x',
      'y',
      'health',
      'maxHealth',
      'target',
      'attack',
      'attacks',
      'phase',
      'phaseEnd',
    ]);
    expect(run.enemies).toBe(
      run.enemiesByKind.cube + run.enemiesByKind.chip + run.enemiesByKind.slab + 1,
    );
    const body = session.state.enemies.find((e) => e.kind === 'anvil')!;
    body.x = session.state.players[0]!.x + 100;
    body.y = session.state.players[0]!.y;
    session.state.bosses[0]!.phaseEnd = session.state.tick;
    api.step(1);
    const [warning] = api.snapshot().run!.warnings;
    expect(warning).toMatchObject({
      boss: boss.id,
      attack: 'charge',
      shape: 'lane',
      radius: null,
      halfWidth: 30,
      length: 240,
    });
    expect(warning!.land - warning!.start).toBe(66);
    expect(warning).toMatchObject({ side: null, points: null });
    expect(Object.isFrozen(warning)).toBe(true);
    expect(run.burns).toEqual([]);
  });

  it('reports a Streak path warning, its round and move counter, and its burn (specs/024-bosses-streak-glyph/contracts/debug-api.md)', () => {
    const session = fakeSession(4);
    session.state = createRun({
      seed: 4,
      heroes: ['dash'],
      invulnerable: true,
      firstBoss: { due: 600, kind: 'streak', round: 2 },
    });
    const api = createDebugApi(
      () => 'game',
      () => session,
      4,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run!.bossNext).toMatchObject({ kind: 'streak', round: 2 });
    const boss = api.step(601).run!.bosses[0]!;
    expect(boss).toMatchObject({ kind: 'streak', round: 2, attack: 'path', attacks: 0 });
    const body = session.state.enemies.find((e) => e.kind === 'streak')!;
    body.x = session.state.players[0]!.x + 180;
    body.y = session.state.players[0]!.y;
    session.state.bosses[0]!.phaseEnd = session.state.tick;
    const [warning] = api.step(1).run!.warnings;
    expect(warning).toMatchObject({
      attack: 'path',
      shape: 'path',
      radius: null,
      halfWidth: 24,
      side: 1,
      length: 260,
    });
    expect(warning!.points).toHaveLength(4);
    expect(Object.isFrozen(warning!.points)).toBe(true);
    const run = api.step(61).run!;
    expect(run.burns).toEqual([
      { boss: boss.id, points: warning!.points, halfWidth: 24, end: warning!.land + 150 },
    ]);
    expect(Object.isFrozen(run.burns[0]!.points)).toBe(true);
    expect(run.bosses[0]).toMatchObject({ phase: 'strike', attack: 'path', attacks: 0 });
  });
});

describe('bossHud (specs/019-bosses-anvil/contracts/debug-api.md)', () => {
  it('reports the boss HUD frozen while scene game is on top, and null on any other scene', () => {
    const session = fakeSession(4);
    session.hud = {
      banner: { text: 'BOSS · ANVIL', side: 'left' },
      bar: { rect: { x: 544, y: 36, width: 360, height: 10 }, name: 'ANVIL', share: 0.5 },
      arrow: { x: 24, y: 360 },
      timer: { x: 1200, y: 80, width: 64, height: 24 },
      pauseButton: null,
    };
    let scene = 'game';
    const api = createDebugApi(
      () => scene,
      () => session,
      4,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const hud = api.snapshot().bossHud!;
    expect(hud).toEqual(session.hud);
    expect(Object.keys(hud)).toEqual(['banner', 'bar', 'arrow', 'timer', 'pauseButton']);
    expect(Object.isFrozen(hud) && Object.isFrozen(hud.bar!.rect)).toBe(true);
    scene = 'title';
    expect(api.snapshot().bossHud).toBeNull();
  });
});

describe('hero skills (specs/029-hero-skills/contracts/debug-api.md)', () => {
  function skillApi(heroes: readonly HeroKind[]) {
    const session = fakeSession(1, heroes);
    const page = { scene: 'game' };
    const api = createDebugApi(
      () => page.scene,
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const press = { moveX: 0, moveY: 0, skill: true } as const;
    return {
      session,
      page,
      api,
      press,
      skills: () => api.snapshot().run!.players.map((p) => p.skill),
    };
  }

  it("reports each player's skill before a use, during it, while recharging and ready again", () => {
    const { session, api, press, skills } = skillApi(['dash', 'brick', 'orbit']);
    const idle = { ready: true, effectLeft: 0, rechargeLeft: 0 };
    expect(skills()).toEqual([
      { name: 'zip', ...idle },
      { name: 'bulwark', ...idle },
      { name: 'overclock', ...idle },
    ]);
    expect(Object.isFrozen(skills()[0])).toBe(true);

    const zip = SKILL_STATS.dash.rechargeTicks;
    const bulwark = SKILL_STATS.brick;
    stepRun(session.state, [press, press]);
    expect(api.snapshot().run!.events.map((e) => e.kind)).toEqual(['zip', 'bulwark']);
    expect(skills()).toEqual([
      { name: 'zip', ready: false, effectLeft: 0, rechargeLeft: zip - 1 },
      {
        name: 'bulwark',
        ready: false,
        effectLeft: bulwark.effectTicks - 1,
        rechargeLeft: bulwark.rechargeTicks - 1,
      },
      { name: 'overclock', ...idle },
    ]);

    api.step(bulwark.effectTicks - 1);
    expect(skills()[1]).toEqual({
      name: 'bulwark',
      ready: false,
      effectLeft: 0,
      rechargeLeft: bulwark.rechargeTicks - bulwark.effectTicks,
    });

    api.step(zip - bulwark.effectTicks);
    expect(skills()[0]).toEqual({ name: 'zip', ...idle });
  });

  it('is never ready while the hero is down, recharging or not', () => {
    const { session, skills } = skillApi(['dash', 'brick']);
    session.state.players[0]!.health = 0;
    expect(skills()[0]).toEqual({ name: 'zip', ready: false, effectLeft: 0, rechargeLeft: 0 });
    session.state.players[0]!.skill = { effect: 0, recharge: 7 };
    expect(skills()[0]).toEqual({ name: 'zip', ready: false, effectLeft: 0, rechargeLeft: 7 });
  });

  it('reports the HUD part frozen while scene game shows it, and null otherwise', () => {
    const { session, page, api, press } = skillApi(['dash']);
    const dash = session.state.players[0]!;
    expect(api.snapshot().skillHud).toBeNull();
    session.skill = skillHud('indicator', dash, 1280, 720);
    const ready = api.snapshot().skillHud!;
    expect(ready).toEqual({
      kind: 'indicator',
      rect: { x: 264, y: 20, width: 36, height: 36 },
      fill: 1,
      hint: 'Space',
    });
    expect(Object.isFrozen(ready) && Object.isFrozen(ready.rect)).toBe(true);

    stepRun(session.state, [press]);
    session.skill = skillHud('button', dash, 390, 844);
    expect(api.snapshot().skillHud).toEqual({
      kind: 'button',
      rect: { x: 294, y: 748, width: 72, height: 72 },
      fill: 1 - dash.skill!.recharge / SKILL_STATS.dash.rechargeTicks,
      hint: null,
    });
    page.scene = 'title';
    expect(api.snapshot().skillHud).toBeNull();
  });
});

describe('hudBars and maxHealth (specs/026-hud-bar-numbers/contracts/debug-api.md)', () => {
  it('reports the bar numbers frozen while scene game is on top, and null on any other scene', () => {
    const session = fakeSession(1);
    let scene = 'game';
    const api = createDebugApi(
      () => scene,
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const bars = api.snapshot().hudBars!;
    expect(bars).toEqual(session.bars);
    expect(Object.isFrozen(bars) && Object.isFrozen(bars.health.bar)).toBe(true);
    expect(Object.isFrozen(bars.xp) && Object.isFrozen(bars.xp.bar)).toBe(true);
    scene = 'title';
    expect(api.snapshot().hudBars).toBeNull();
  });

  it('gives each player its maximum health with Sturdy Frame', () => {
    const session = fakeSession(1);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    expect(api.snapshot().run!.players[0]!.maxHealth).toBe(600);
    const startItems = readUrlFlags('?debug=1&build=sturdyFrame:1').build;
    session.state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false, startItems });
    expect(api.snapshot().run!.players[0]!.maxHealth).toBe(620);
  });
});

describe('drawn() (specs/013-pixel-art/contracts/debug-api.md)', () => {
  it('returns a frozen copy of what the scene on top draws, empty without one', () => {
    const session = fakeSession(1);
    const sound = createSound(fakePlayer(), createSoundSettingsStore(null));
    const empty = createDebugApi(
      () => 'options',
      () => session,
      1,
      sound,
    ).drawn();
    expect(empty).toEqual({
      characters: [],
      icons: [],
      healthBarFlash: false,
      weaponKeys: [],
      pickups: {},
      runes: 0,
      reviveRings: [],
      tags: [],
    });
    const entry: DrawnCharacterEntry = {
      key: 'enemy.chip',
      id: 4,
      texture: 'characters',
      frame: 'chip/walk/3',
      flipX: true,
      angle: 0,
      animation: 'walk',
      frameRate: 13.2,
      tint: null,
      x: 100,
      y: 200,
      width: 32,
      height: 32,
    };
    const frame: DrawnFrame = {
      characters: [entry],
      icons: [],
      healthBarFlash: false,
      weaponKeys: [{ key: 'weapon.rivet', count: 9 }],
      pickups: { 'pickup.chest': 1 },
      runes: 4,
      reviveRings: [{ player: 1, share: 0.5 }],
      tags: [{ player: 1, text: 'P2' }],
    };
    const drawn = createDebugApi(
      () => 'game',
      () => session,
      1,
      sound,
      () => null,
      () => frame,
    ).drawn();
    expect(drawn).toEqual(frame);
    expect(drawn.characters[0]).not.toBe(entry);
    expect(Object.isFrozen(drawn)).toBe(true);
    expect(Object.isFrozen(drawn.characters) && Object.isFrozen(drawn.characters[0])).toBe(true);
    expect(Object.isFrozen(drawn.icons)).toBe(true);
    expect(Object.isFrozen(drawn.weaponKeys) && Object.isFrozen(drawn.weaponKeys[0])).toBe(true);
    expect(Object.isFrozen(drawn.pickups)).toBe(true);
    // The run state and its hash are not touched.
    expect(
      createDebugApi(
        () => 'game',
        () => session,
        1,
        sound,
      ).snapshot().run!.hash,
    ).toBe(hashState(session.state));
  });
});

describe('effects in the snapshot (specs/017-power-glow/contracts/debug-api.md)', () => {
  it('reports the effects on the title scene, before any run, as frozen copies', () => {
    const effects = createEffects();
    const api = createDebugApi(
      () => 'title',
      () => null,
      7,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
      () => null,
      undefined,
      effects,
    );
    const snapshot = api.snapshot().effects;
    expect(snapshot).toEqual({
      reduce: false,
      live: { particles: 0, trails: 0, lights: 0 },
      peak: { particles: 0, trails: 0, lights: 0 },
      caps: { particles: 256, trails: 64, lights: 12 },
      started: {
        boltSparks: 0,
        pulseWave: 0,
        hopwireArc: 0,
        stamperImpact: 0,
        swathSweep: 0,
        tagalongTracer: 0,
        shatter: 0,
        gemStreak: 0,
        levelUpBeam: 0,
        attackWarn: 0,
        attackImpact: 0,
        pulseGrowth: 0,
        streakDash: 0,
        zip: 0,
        bulwark: 0,
        overclock: 0,
        flash: 0,
        shake: 0,
      },
    });
    expect(Object.isFrozen(snapshot.started) && Object.isFrozen(snapshot.live)).toBe(true);
    effects.count('shatter');
    effects.setLive({ particles: 5, trails: 1, lights: 2 });
    const later = api.snapshot().effects;
    expect(later.started.shatter).toBe(1);
    expect(later.peak).toEqual({ particles: 5, trails: 1, lights: 2 });
    expect(snapshot.started.shatter).toBe(0);
  });

  it('reports fused forms given by ?build= and a fusion card in the offer (specs/018-fusions FR-008)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags(
      '?debug=1&build=bolt:8,rivetstorm:1,plateshock:1,lodestar:1',
    ).build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    session.state.enemies.push({ id: 99, kind: 'slab', x: 150, y: 0, px: 150, py: 0, health: 1e6 });
    session.state.players[0]!.offer = [
      { item: 'rivetstorm', card: 'fusion', level: 1 },
      { item: 'breather', card: 'fallback', level: null },
    ];
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    expect(view().offer).toEqual([
      { item: 'rivetstorm', card: 'fusion', level: 1 },
      { item: 'breather', card: 'fallback', level: null },
    ]);
    session.state.players[0]!.offer = null;
    expect(view().build.weapons).toEqual([
      { item: 'rivetstorm', level: 1 },
      { item: 'plateshock', level: 1 },
      { item: 'lodestar', level: 1 },
    ]);
    expect(view().weapons[0]).toEqual({
      item: 'rivetstorm',
      kind: 'bolt',
      cooldown: 0,
      count: 9,
      pierce: 3,
      rivets: [],
    });
    expect(view().weapons[1]).toMatchObject({
      item: 'plateshock',
      kind: 'pulse',
      nextHeavy: 2,
      heavyFactor: 3,
    });
    const lodestar = view().weapons[2]!;
    if (lodestar.kind !== 'satellites') throw new Error('slot 3 holds Lodestar');
    expect(lodestar.item).toBe('lodestar');
    expect(lodestar.outerRing).toBe(lodestar.ring + 48);
    expect(lodestar.outer).toHaveLength(lodestar.count);
    api.step(1);
    const rivetstorm = view().weapons[0]!;
    if (rivetstorm.kind !== 'bolt') throw new Error('slot 1 holds Rivetstorm');
    expect(rivetstorm.rivets).toHaveLength(9);
    expect(rivetstorm.rivets!.every((rivet) => rivet.pierce === 3)).toBe(true);
  });

  it('reports Forkwire, Quakeblock and Scatterskim given by ?build= with their own fields (specs/018-fusions contracts/debug-api.md)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=forkwire:1,quakeblock:1,scatterskim:1').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    session.state.enemies.push(
      { id: 98, kind: 'slab', x: 120, y: 0, px: 120, py: 0, health: 1e6 },
      { id: 99, kind: 'slab', x: 180, y: 0, px: 180, py: 0, health: 1e6 },
    );
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'forkwire', level: 1 },
      { item: 'quakeblock', level: 1 },
      { item: 'scatterskim', level: 1 },
    ]);
    expect(view().weapons[1]).toMatchObject({ item: 'forkwire', kind: 'hopwire', forks: 2 });
    expect(view().weapons[2]).toMatchObject({
      item: 'quakeblock',
      kind: 'stamper',
      wideHalf: FUSED_STATS.quakeblock.wideHalf,
      shock: FUSED_STATS.quakeblock.shock,
    });
    expect(view().weapons[3]).toMatchObject({ item: 'scatterskim', kind: 'skimmer', shards: 3 });
    const forkwire = view().weapons[1]!;
    if (forkwire.kind !== 'hopwire') throw new Error('slot 2 holds Forkwire');
    api.step(forkwire.cooldown);
    const strike = view().weapons[1]!;
    if (strike.kind !== 'hopwire') throw new Error('slot 2 holds Forkwire');
    expect(strike.lastStrike!.from).toEqual([0, 1]);
    expect(Object.isFrozen(strike.lastStrike!.from)).toBe(true);
    const scatterskim = view().weapons[3]!;
    if (scatterskim.kind !== 'skimmer') throw new Error('slot 4 holds Scatterskim');
    api.step(scatterskim.cooldown + 26);
    const split = view().weapons[3]!;
    if (split.kind !== 'skimmer') throw new Error('slot 4 holds Scatterskim');
    expect(split.active.some((tile) => tile.shard)).toBe(true);
  });

  it('reports Crosscut, Cinderpath and Entourage given by ?build= with their own fields (specs/018-fusions contracts/debug-api.md)', () => {
    const session = fakeSession(4, ['dash']);
    const startItems = readUrlFlags('?debug=1&build=crosscut:1,cinderpath:1,entourage:1').build;
    session.state = createRun({ seed: 4, heroes: ['dash'], invulnerable: true, startItems });
    session.state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    session.state.enemies.push(
      { id: 98, kind: 'slab', x: 120, y: 0, px: 120, py: 0, health: 1e6 },
      { id: 99, kind: 'cube', x: 120, y: 30, px: 120, py: 30, health: 1e6 },
    );
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
    );
    const view = () => api.snapshot().run!.players[0]!;
    expect(view().build.weapons).toEqual([
      { item: 'bolt', level: 1 },
      { item: 'crosscut', level: 1 },
      { item: 'cinderpath', level: 1 },
      { item: 'entourage', level: 1 },
    ]);
    expect(view().weapons[1]).toMatchObject({ item: 'crosscut', kind: 'swath', swipes: 4 });
    expect(view().weapons[2]).toMatchObject({
      item: 'cinderpath',
      kind: 'emberstep',
      interval: 13,
    });
    expect(view().weapons[3]).toMatchObject({
      item: 'entourage',
      kind: 'tagalong',
      splashHalf: FUSED_STATS.entourage.splashHalf,
      splash: FUSED_STATS.entourage.splash,
    });
    const entourage = view().weapons[3]!;
    if (entourage.kind !== 'tagalong') throw new Error('slot 4 holds Entourage');
    expect(entourage.drones).toHaveLength(3);
    api.step(entourage.cooldown);
    const volley = view().weapons[3]!;
    if (volley.kind !== 'tagalong') throw new Error('slot 4 holds Entourage');
    const shots = volley.lastVolley!.shots;
    expect(shots).toHaveLength(3);
    // The Slab's shot splashes the Cube 30 below it, and the Cube's shot the Slab.
    expect(shots.find((shot) => shot.target.id === 98)!.splash).toEqual([99]);
    expect(Object.isFrozen(shots[0]!.splash)).toBe(true);
  });
});

describe('debug API in a room (specs/021-online-coop T026)', () => {
  const sound = (): ReturnType<typeof createSound> =>
    createSound(fakePlayer(), createSoundSettingsStore(null));

  it('drops the connection in a room only, and reports rejoining and the rejoin (specs/022-coop-revive-four T042)', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h);
    runSteps(h, 12);
    let drops = 0;
    const rooms: RoomSource = {
      room: () =>
        roomSnapshot(h.guest.coop.view(), h.guest.coop.sessionView(), h.guest.coop.roster()),
      screen: () => null,
      drop: () => {
        drops += 1;
        h.guest.coop.dropConnection();
      },
    };
    const api = createDebugApi(
      () => 'game',
      () => null,
      1,
      sound(),
      undefined,
      undefined,
      undefined,
      rooms,
    );
    expect(api.snapshot().room!.rejoin).toBeNull();
    expect(api.dropConnection().room!.connection).toBe('rejoining');
    expect(drops).toBe(1);
    runFrames(h, 300);
    expect(api.snapshot().room).toMatchObject({ connection: 'open', rejoin: { matched: true } });
    const alone = createDebugApi(
      () => 'title',
      () => null,
      1,
      sound(),
      undefined,
      undefined,
      undefined,
      {
        room: () => null,
        screen: () => null,
        drop: () => {
          drops += 1;
        },
      },
    );
    expect(alone.dropConnection().room).toBeNull();
    expect(drops).toBe(1);
  });

  it('reports the wait for the last player standing and its screen (specs/031-coop-wait-reconnect FR-007)', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, undefined, { down: [1], invulnerable: true });
    // The standing hero walks away, so no revive runs.
    h.host.axes = { moveX: 127, moveY: 0 };
    runSteps(h, 60);
    const session = fakeSession(7);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      sound(),
      undefined,
      undefined,
      undefined,
      {
        room: () =>
          roomSnapshot(h.guest.coop.view(), h.guest.coop.sessionView(), h.guest.coop.roster()),
        screen: () => null,
      },
    );
    expect(api.snapshot().room).toMatchObject({ waiting: false, waitingForGone: null });
    dropConnection(h, 'host');
    runFrames(h, 20);
    const room = api.snapshot().room!;
    expect(room).toMatchObject({ waiting: true, waitingForGone: { players: [0], seconds: 60 } });
    expect(Object.isFrozen(room.waitingForGone)).toBe(true);
    expect(Object.isFrozen(room.waitingForGone!.players)).toBe(true);
    session.view = {
      screen: 'waitingForGone',
      seconds: 60,
      width: 1280,
      height: 720,
      label: { x: 440, y: 200, width: 400, height: 40 },
      hint: { x: 600, y: 250, width: 80, height: 20 },
      buttons: [{ name: 'leave', rect: { x: 560, y: 300, width: 160, height: 56 } }],
      list: null,
      hero: { x: 626, y: 346, width: 28, height: 28 },
      highlight: null,
      rows: [],
    };
    const pause = api.snapshot().pause!;
    expect(pause).toEqual(session.view);
    expect(Object.isFrozen(pause) && Object.isFrozen(pause.buttons[0]!.rect)).toBe(true);
    runFrames(h, 300);
    expect(h.host.coop.view().connection).toBe('open');
    expect(api.snapshot().room!.waitingForGone).toBeNull();
  });

  it('reports the room and leaves a shared run alone: pause, resume and step change nothing', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h);
    runSteps(h, 12);
    const session = fakeSession(7);
    session.paused = false;
    const rooms: RoomSource = {
      room: () =>
        roomSnapshot(h.guest.coop.view(), h.guest.coop.sessionView(), h.guest.coop.roster()),
      screen: () => null,
    };
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
      sound(),
      undefined,
      undefined,
      undefined,
      rooms,
    );
    const room = api.snapshot().room!;
    expect(room).toMatchObject({
      role: 'guest',
      localPlayer: 1,
      connection: 'open',
      inputDelay: 15,
      waiting: false,
      pausedBy: [],
      desync: null,
    });
    expect(room).not.toHaveProperty('friendGone');
    expect(room.code).toMatch(/^[A-Z]{4}$/);
    expect(room.link).toBe(`http://localhost/?room=${room.code}`);
    expect(room.players).toEqual([
      { id: 0, tag: 'P1', hero: 'dash', status: 'here' },
      { id: 1, tag: 'P2', hero: 'orbit', status: 'here' },
    ]);
    expect(Object.isFrozen(room) && Object.isFrozen(room.players)).toBe(true);
    api.pause();
    expect(session.paused).toBe(false);
    session.paused = true;
    api.resume();
    expect(session.paused).toBe(true);
    const before = session.state.tick;
    expect(api.step(60).run!.tick).toBe(before);
    expect(api.snapshot().roomScreen).toBeNull();
  });

  it('reports no room outside one, and the room screen only while scene room is on top', () => {
    const h = createHarness();
    let scene = 'room';
    const screen: RoomScreenSnapshot = {
      screen: 'menu',
      width: 390,
      height: 844,
      code: null,
      notice: 'Room not found',
      buttons: [{ name: 'create', rect: { x: 16, y: 300, width: 358, height: 56 }, enabled: true }],
      field: { x: 16, y: 372, width: 202, height: 56 },
      cards: [
        {
          hero: 'dash',
          rect: { x: 16, y: 500, width: 100, height: 80 },
          tags: ['P1', 'P3', 'You'],
        },
      ],
      openRooms: {
        rows: [
          {
            code: 'ABCD',
            players: 1,
            text: 'ABCD · 1 of 4 players',
            rect: { x: 16, y: 600, width: 358, height: 44 },
          },
        ],
        highlighted: 'ABCD',
        text: null,
      },
      openSwitch: { on: true, rect: { x: 16, y: 80, width: 358, height: 44 } },
    };
    const rooms: RoomSource = {
      room: () => roomSnapshot(h.host.coop.view(), h.host.coop.sessionView(), h.host.coop.roster()),
      screen: () => screen,
    };
    const api = createDebugApi(
      () => scene,
      () => null,
      1,
      sound(),
      undefined,
      undefined,
      undefined,
      rooms,
    );
    expect(api.snapshot().room).toBeNull();
    expect(api.snapshot().roomScreen).toEqual(screen);
    expect(Object.isFrozen(api.snapshot().roomScreen!.buttons[0]!.rect)).toBe(true);
    expect(Object.isFrozen(api.snapshot().roomScreen!.cards[0]!.tags)).toBe(true);
    const { openRooms, openSwitch } = api.snapshot().roomScreen!;
    expect(Object.isFrozen(openRooms) && Object.isFrozen(openRooms!.rows)).toBe(true);
    expect(Object.isFrozen(openRooms!.rows[0]) && Object.isFrozen(openRooms!.rows[0]!.rect)).toBe(
      true,
    );
    expect(Object.isFrozen(openSwitch) && Object.isFrozen(openSwitch!.rect)).toBe(true);
    scene = 'title';
    expect(api.snapshot().roomScreen).toBeNull();
  });

  it('reports whether the room or its run is open, and the countdown as drawn (specs/033-open-rooms FR-008)', () => {
    const h = createHarness();
    createAndJoin(h);
    const { coop } = h.guest;
    let hold: HoldSnapshot | null = null;
    const api = createDebugApi(
      () => 'game',
      () => null,
      1,
      sound(),
      undefined,
      undefined,
      undefined,
      {
        room: () => roomSnapshot(coop.view(), coop.sessionView(), coop.roster(), hold),
        screen: () => null,
      },
    );
    expect(api.snapshot().room).toMatchObject({ open: false, hold: null });
    h.host.coop.setOpen(true);
    runFrames(h, 20);
    expect(api.snapshot().room!.open).toBe(true);
    startRun(h);
    expect(api.snapshot().room).toMatchObject({ open: true, hold: null });
    hold = { players: [0], seconds: 10, text: 'Player 1 paused… 10' };
    const shown = api.snapshot().room!.hold!;
    expect(shown).toEqual(hold);
    expect(Object.isFrozen(shown) && Object.isFrozen(shown.players)).toBe(true);
  });
});

describe('chat (specs/027-coop-quick-chat/contracts/debug-api.md)', () => {
  it('reports the chat frozen in a run or on the room screen, and null outside a room or on other scenes', () => {
    const session = fakeSession(7);
    const rect = { x: 318, y: 112, width: 56, height: 56 };
    session.chat = {
      open: false,
      highlight: null,
      button: rect,
      list: null,
      bubbles: [
        {
          player: 0,
          tag: 'P1',
          message: 0,
          text: 'P1: Help!',
          timeLeft: 2.5,
          place: 'hero',
          rect: { x: 140, y: 380, width: 110, height: 29 },
        },
      ],
    };
    let scene = 'game';
    let room: RoomSnapshot | null = null;
    let roomChat: ChatSnapshot | null = null;
    const api = createDebugApi(
      () => scene,
      () => session,
      7,
      createSound(fakePlayer(), createSoundSettingsStore(null)),
      undefined,
      undefined,
      undefined,
      { room: () => room, screen: () => null, chat: () => roomChat },
    );
    expect(api.snapshot().chat).toBeNull();
    room = {
      code: 'ABCD',
      players: [],
      waitingForGone: null,
      pausedBy: [],
      rejoin: null,
      hashCheck: null,
      hold: null,
    } as unknown as RoomSnapshot;
    const chat = api.snapshot().chat!;
    expect(chat).toEqual(session.chat);
    expect(Object.isFrozen(chat) && Object.isFrozen(chat.button)).toBe(true);
    expect(Object.isFrozen(chat.bubbles) && Object.isFrozen(chat.bubbles[0]!.rect)).toBe(true);
    scene = 'title';
    expect(api.snapshot().chat).toBeNull();
    // The friend menu shows no chat; the room screen gives its own.
    scene = 'room';
    expect(api.snapshot().chat).toBeNull();
    roomChat = {
      ...session.chat,
      open: true,
      highlight: 0,
      list: [{ id: 0, text: 'Help!', rect }],
    };
    expect(api.snapshot().chat).toEqual(roomChat);
    expect(Object.isFrozen(api.snapshot().chat!.list![0]!.rect)).toBe(true);
  });
});
