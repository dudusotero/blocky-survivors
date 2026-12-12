import { describe, expect, it } from 'vitest';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import { xpToNext } from '../../src/core/stats';
import {
  EMPTY_COMMAND,
  type Card,
  type InputCommand,
  type Player,
  type RunState,
} from '../../src/core/types';
import { readUrlFlags } from '../../src/debug/flags';
import { INPUT_DELAY } from '../../src/net/session';
import {
  chooseCard,
  createAndJoin,
  createHarness,
  leave,
  pause,
  runFrames,
  runSteps,
  startRun,
  type Harness,
} from './harness';

// One test per acceptance scenario of specs/021-online-coop (tasks T018, T027, T033, T041), through two coop
// services, the pure relay and two cores (tests/net/harness.ts).

/** Runs frames until both browsers have run the same number of steps. */
function align(h: Harness): void {
  for (let n = 0; n < 100; n += 1) {
    if (h.host.coop.session!.nextStep === h.guest.coop.session!.nextStep) return;
    runFrames(h, 1);
  }
  throw new Error('the two browsers never ran the same number of steps');
}

/** Whether `player`'s build holds the item of `card` at the level it leads to. */
function holds(player: Player, card: Card): boolean {
  const slots = [...player.build.weapons, ...player.build.passives];
  return slots.some((slot) => slot.item === card.item && slot.level === card.level);
}

/** The same change on both cores keeps them equal: both heroes one gem short of a level, one gem dropped. */
function oneGemToLevel(state: RunState): void {
  for (const player of state.players) player.xp = xpToNext(player.level) - 1;
  dropGem(state, 0, 0);
}

describe('US1: create a room and start a run together', () => {
  it('AS1: create, join, both pick, host starts: both cores have the same seed and both heroes', () => {
    const h = createHarness();
    const code = createAndJoin(h);
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect(h.host.coop.view().players.map((p) => p.present)).toEqual([true, true, false, false]);
    expect(startRun(h, ['brick', 'orbit'], { seed: 7 })).toBe(true);
    for (const me of [h.host, h.guest]) {
      expect(me.state!.seed).toBe(7);
      expect(me.state!.players.map((p) => [p.id, p.hero])).toEqual([
        [0, 'brick'],
        [1, 'orbit'],
      ]);
    }
    expect(h.host.coop.view().local).toBe(0);
    expect(h.guest.coop.view().local).toBe(1);
    expect(hashState(h.host.state!)).toBe(hashState(h.guest.state!));
  });

  it('AS2: a room link (?room=<code>) parsed by readUrlFlags joins that room', () => {
    const h = createHarness();
    h.host.coop.createRoom();
    h.pump();
    const { code, link } = h.host.coop.view();
    const flags = readUrlFlags(new URL(link!.toLowerCase()).search);
    expect(flags.room).toBe(code);
    h.guest.coop.joinRoom(flags.room!);
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ code, role: 'guest' });
    expect(h.host.coop.view().players.map((p) => p.present)).toEqual([true, true, false, false]);
  });

  it('AS3: an unknown code gives the notice notFound and no room', () => {
    const h = createHarness();
    h.host.coop.createRoom();
    h.pump();
    const unknown = h.host.coop.view().code === 'ZZZZ' ? 'YYYY' : 'ZZZZ';
    h.guest.coop.joinRoom(unknown);
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ code: null, role: null, notice: 'notFound' });
    expect(h.host.coop.view().players[1]!.present).toBe(false);
  });
});

describe('US2: play in one world', () => {
  it('AS1: each side moves only its own hero; both cores are equal at the same step', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['dash', 'orbit']);
    h.host.axes = { moveX: 127, moveY: 0 };
    h.guest.axes = { moveX: 0, moveY: -127 };
    runSteps(h, 120);
    align(h);
    const [host, guest] = [h.host.state!, h.guest.state!];
    expect(host.tick).toBe(guest.tick);
    expect(hashState(host)).toBe(hashState(guest));
    const [p0, p1] = host.players;
    expect(p0!.x).toBeGreaterThan(0);
    expect(p0!.y).toBe(0);
    expect(p1!.x).toBe(0);
    expect(p1!.y).toBeLessThan(0);
    // Every step ran with the same two commands on both browsers.
    expect(h.host.taken).toEqual(h.guest.taken);
  });

  it('AS2 and AS3: a shared level-up holds both runs until both chose; each build gains its own choice', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['dash', 'brick']);
    runSteps(h, 30);
    align(h);
    oneGemToLevel(h.host.state!);
    oneGemToLevel(h.guest.state!);
    for (let n = 0; n < 600 && h.host.state!.players.some((p) => p.offer === null); n += 1) {
      runFrames(h, 1);
    }
    align(h);
    const offers = h.host.state!.players.map((p) => p.offer);
    expect(offers.every((offer) => offer !== null)).toBe(true);
    expect(h.guest.state!.players.map((p) => p.offer)).toEqual(offers);
    const tick = h.host.state!.tick;

    // Decision steps keep running and commands keep flowing, but no tick runs.
    runSteps(h, 30);
    expect([h.host.state!.tick, h.guest.state!.tick]).toEqual([tick, tick]);

    // The host chooses first: its choice is applied, the run stays held by the guest's offer.
    chooseCard(h, 'host', 0);
    expect(h.host.coop.sessionView()!.chosen).toBe(true);
    runSteps(h, 30);
    expect(h.host.state!.players[0]!.offer).toBeNull();
    expect([h.host.state!.tick, h.guest.state!.tick]).toEqual([tick, tick]);
    expect(h.host.coop.sessionView()!.chosen).toBe(false);

    chooseCard(h, 'guest', 1);
    runSteps(h, 30);
    align(h);
    expect(h.host.state!.tick).toBeGreaterThan(tick);
    for (const state of [h.host.state!, h.guest.state!]) {
      expect(holds(state.players[0]!, offers[0]![0]!)).toBe(true);
      expect(holds(state.players[1]!, offers[1]![1]!)).toBe(true);
    }
    expect(hashState(h.host.state!)).toBe(hashState(h.guest.state!));
  });
});

/** The same change on both cores at the same step keeps them equal: player `id` goes down. */
function down(h: Harness, id: number): void {
  for (const state of [h.host.state!, h.guest.state!]) state.players[id]!.health = 0;
}

describe('US3: going down, leaving and losing the connection', () => {
  it('AS1: one hero down, the other plays on; both down ends the run died on both cores', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['dash', 'brick']);
    runSteps(h, 30);
    align(h);
    down(h, 1);
    const tick = h.host.state!.tick;
    runSteps(h, 60);
    align(h);
    for (const state of [h.host.state!, h.guest.state!]) {
      expect(state.phase).toBe('running');
      expect(state.tick).toBeGreaterThan(tick);
      expect(state.players[1]!.health).toBe(0);
    }
    down(h, 0);
    runSteps(h, 10);
    for (const state of [h.host.state!, h.guest.state!]) {
      expect(state.phase).toBe('over');
      expect(state.endReason).toBe('died');
    }
    expect(h.host.state!.tick).toBe(h.guest.state!.tick);
    expect(hashState(h.host.state!)).toBe(hashState(h.guest.state!));
  });

  it('AS2: the guest leaves: its give-up downs its hero and the host plays on alone', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['dash', 'brick']);
    runSteps(h, 30);
    leave(h, 'guest');
    expect(h.guest.coop.view().role).toBeNull();
    const tick = h.host.state!.tick;
    runSteps(h, 60);
    const host = h.host.state!;
    expect(host.phase).toBe('running');
    expect(host.tick).toBeGreaterThan(tick + 30);
    expect(host.players[1]!.health).toBe(0);
    expect(host.players[0]!.health).toBeGreaterThan(0);
    expect(h.host.coop.sessionView()!.status).toEqual(['here', 'left']);
    // The room stays open for a new guest.
    expect(h.host.coop.view()).toMatchObject({ roomOpen: true });
    expect(h.host.coop.view().players[1]!.present).toBe(false);
  });

  it('AS2: the host leaves: the guest gets closed, stays connected and plays on alone', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['dash', 'brick']);
    runSteps(h, 30);
    leave(h, 'host');
    const tick = h.guest.state!.tick;
    runSteps(h, 60);
    const guest = h.guest.state!;
    expect(h.guest.coop.view()).toMatchObject({ roomOpen: false, connection: 'open' });
    expect(guest.phase).toBe('running');
    expect(guest.tick).toBeGreaterThan(tick + 30);
    expect(guest.players[0]!.health).toBe(0);
    expect(h.guest.coop.sessionView()!.status).toEqual(['left', 'here']);
  });

  it.each(['host', 'guest'] as const)(
    'AS3: a pause from the %s stops both at the same tick, and resuming goes on',
    (who) => {
      const h = createHarness();
      createAndJoin(h);
      startRun(h);
      runSteps(h, 30);
      pause(h, who);
      runFrames(h, 120);
      const tick = h.host.state!.tick;
      expect(h.guest.state!.tick).toBe(tick);
      const id = who === 'host' ? 0 : 1;
      expect(h.host.coop.sessionView()!.pausedBy).toEqual([id]);
      expect(h.guest.coop.sessionView()!.pausedBy).toEqual([id]);
      // Paused for longer than the silence timeout: nobody counts the other gone.
      h.now += 10_000;
      runFrames(h, 10);
      expect(h.host.state!.tick).toBe(tick);
      expect(h.host.coop.sessionView()!.status).toEqual(['here', 'here']);
      expect(h.guest.coop.sessionView()!.status).toEqual(['here', 'here']);
      pause(h, who, false);
      runSteps(h, 30);
      align(h);
      expect(h.host.state!.tick).toBeGreaterThan(tick);
      expect(hashState(h.host.state!)).toBe(hashState(h.guest.state!));
    },
  );
});

describe('US4: the same run on both screens', () => {
  it('AS1: a minute of two-player steps: every compared tick matches on both sides', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['orbit', 'brick']);
    h.host.axes = { moveX: 127, moveY: 127 };
    h.guest.axes = { moveX: -127, moveY: 0 };
    const seen: number[] = [];
    for (let n = 0; n < 4000 && h.host.state!.tick < 3600; n += 1) {
      runFrames(h, 1);
      for (const me of [h.host, h.guest]) {
        const view = me.coop.sessionView()!;
        expect(view.desync).toBeNull();
        if (view.hashCheck !== null) {
          expect(view.hashCheck.remote.map((r) => r.hash)).toEqual([view.hashCheck.local]);
          if (!seen.includes(view.hashCheck.tick)) seen.push(view.hashCheck.tick);
        }
      }
    }
    expect(h.host.state!.tick).toBeGreaterThanOrEqual(3600);
    expect(seen.length).toBeGreaterThanOrEqual(59);
    const [hostCheck, guestCheck] = [h.host, h.guest].map(
      (me) => me.coop.sessionView()!.hashCheck!,
    );
    expect([hostCheck!.tick, hostCheck!.local]).toEqual([guestCheck!.tick, guestCheck!.local]);
    // Longer than Vitest's 5 s: a loaded computer took more for these 3600 steps.
  }, 30_000);

  it('AS2: the two cores drift apart: both sessions end as desync at the next compared tick', () => {
    const h = createHarness();
    createAndJoin(h);
    startRun(h);
    runSteps(h, 70);
    expect(h.host.coop.sessionView()!.hashCheck?.tick).toBe(60);
    // The guest's core drifts (a change the host's core never sees): its next hash differs.
    h.guest.state!.kills += 1;
    runSteps(h, 70);
    for (const me of [h.host, h.guest]) {
      const view = me.coop.sessionView()!;
      expect(view.desync).toBe(120);
      expect(view.ended).toBe('desync');
    }
    const ticks = [h.host.state!.tick, h.guest.state!.tick];
    runFrames(h, 30);
    expect([h.host.state!.tick, h.guest.state!.tick]).toEqual(ticks);
  });
});

describe('batches of 3 and delay 15 keep the run (specs/023-relay-online T005, SC-001)', () => {
  it('gives the same state hash through two coop services as straight through stepRun', () => {
    const STEPS = 600;
    /** Player `id`'s command for step `s`: moving, and the first card of any offer. */
    const command = (id: number, s: number): InputCommand =>
      s < INPUT_DELAY
        ? EMPTY_COMMAND
        : { moveX: ((s * (id + 7)) % 255) - 127, moveY: ((s * 3 + id) % 9) - 4, choice: 0 };
    const direct = createRun({ seed: 7, heroes: ['orbit', 'brick'], invulnerable: false });
    for (let s = 0; s < STEPS; s += 1) stepRun(direct, [command(0, s), command(1, s)]);

    const h = createHarness();
    createAndJoin(h);
    startRun(h, ['orbit', 'brick'], { seed: 7 });
    for (let n = 0; n < STEPS * 2; n += 1) {
      if (h.browsers.every((me) => me.taken.length >= STEPS)) break;
      h.now += 16;
      h.browsers.forEach((me, id) => {
        const session = me.coop.session!;
        me.coop.beforeStep(me.state!);
        if (me.taken.length < STEPS && session.ready(h.now, [0, 1])) {
          const commands = session.take();
          me.taken.push(commands);
          stepRun(me.state!, commands);
          me.coop.send(session.afterTick(me.state!));
        }
        // One command per frame: the one for step `producedUpTo`.
        const { moveX, moveY } = command(id, session.producedUpTo);
        session.choose(0, false);
        me.coop.send(session.produce({ moveX, moveY }));
      });
      h.pump();
    }
    for (const me of h.browsers) {
      expect(me.taken).toHaveLength(STEPS);
      expect(me.taken.map((cs) => cs.map((c) => [c.moveX, c.moveY]))).toEqual(
        me.taken.map((_, s) => [0, 1].map((id) => [command(id, s).moveX, command(id, s).moveY])),
      );
      expect(hashState(me.state!)).toBe(hashState(direct));
    }
    expect(direct.tick).toBeGreaterThan(STEPS / 2);
  });
});
