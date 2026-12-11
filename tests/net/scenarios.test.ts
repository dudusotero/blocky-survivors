import { describe, expect, it } from 'vitest';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import { xpToNext } from '../../src/core/stats';
import type { Card, Player, RunState } from '../../src/core/types';
import { readUrlFlags } from '../../src/debug/flags';
import {
  chooseCard,
  createAndJoin,
  createHarness,
  runFrames,
  runSteps,
  startRun,
  type Harness,
} from './harness';

// One test per acceptance scenario of specs/021-online-coop (tasks T018, T027), through two coop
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
    expect(h.host.coop.view().players.map((p) => p.present)).toEqual([true, true]);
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
    expect(h.host.coop.view().players.map((p) => p.present)).toEqual([true, true]);
  });

  it('AS3: an unknown code gives the notice notFound and no room', () => {
    const h = createHarness();
    h.host.coop.createRoom();
    h.pump();
    const unknown = h.host.coop.view().code === 'ZZZZ' ? 'YYYY' : 'ZZZZ';
    h.guest.coop.joinRoom(unknown);
    h.pump();
    expect(h.guest.coop.view()).toMatchObject({ code: null, role: null, notice: 'notFound' });
    expect(h.host.coop.view().players[1].present).toBe(false);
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
