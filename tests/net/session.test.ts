import { describe, expect, it } from 'vitest';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState } from '../../src/core/types';
import type { PeerMessage } from '../../src/net/protocol';
import {
  createSession,
  INPUT_DELAY,
  SILENCE_MS,
  WAITING_MS,
  type LockstepSession,
} from '../../src/net/session';

// specs/021-online-coop SC-002, data-model.md "Lockstep session", research.md R3 to R7.

interface Side {
  readonly session: LockstepSession;
  readonly state: RunState;
  /** Commands taken per step. */
  readonly taken: InputCommand[][];
  /** Messages on the way to the other side. */
  readonly outbox: PeerMessage[];
  /** The axes this side reads in the frame that runs step s. */
  axes: (step: number) => number;
}

function side(local: 0 | 1, axes: (step: number) => number): Side {
  return {
    session: createSession(local, 0),
    state: createRun({ seed: 11, heroes: ['orbit', 'dash'], invulnerable: false }),
    taken: [],
    outbox: [],
    axes,
  };
}

/** One frame of one side: runs at most one step, then fills its horizon; returns whether it ran. */
function frame(me: Side, now: number): boolean {
  const ran = me.session.ready(now);
  const step = me.session.nextStep;
  if (ran) {
    const commands = me.session.take();
    me.taken.push(commands);
    stepRun(me.state, commands);
    const hash = me.session.afterTick(me.state);
    if (hash !== null) me.outbox.push(hash);
  }
  const axis = me.axes(step);
  const batch = me.session.produce({ moveX: axis, moveY: 0 });
  if (batch !== null) me.outbox.push(batch);
  return ran;
}

function deliver(from: Side, to: Side, now: number): boolean[] {
  const results = from.outbox.map((message) => to.session.receive(message, now));
  from.outbox.length = 0;
  return results;
}

/** Runs frames on both sides (delivering after each) until both have run `steps` steps. */
function play(a: Side, b: Side, steps: number, start = 0, onFrame?: (n: number) => void) {
  let now = start;
  for (let n = 0; n < steps * 4 && (a.taken.length < steps || b.taken.length < steps); n += 1) {
    onFrame?.(n);
    now += 16;
    frame(a, now);
    frame(b, now);
    deliver(a, b, now);
    deliver(b, a, now);
  }
  return now;
}

/** Gives both players exactly one offer on step 0: a gem of value 5 on player 0. */
function offerAtStart(me: Side): void {
  const { x, y } = me.state.players[0]!;
  me.state.gems.push({ id: 999, x, y, px: x, py: y, target: -1, value: 5, waited: 0 });
}

describe('lockstep session', () => {
  it('uses a command read at step s at step s + 6 on both sides, also during decision steps', () => {
    const a = side(0, (step) => (step % 50) + 1);
    const b = side(1, (step) => -((step % 50) + 1));
    offerAtStart(a);
    offerAtStart(b);
    play(a, b, 40, 0, () => {
      if (a.session.nextStep === 2 && !a.session.view(0).chosen) a.session.choose(0, false);
      if (b.session.nextStep === 3 && !b.session.view(0).chosen) b.session.choose(1, false);
    });
    expect(a.taken).toEqual(b.taken);
    for (let s = INPUT_DELAY; s < 40; s += 1) {
      expect(a.taken[s]![0]!.moveX).toBe(((s - INPUT_DELAY) % 50) + 1);
      expect(a.taken[s]![1]!.moveX).toBe(-(((s - INPUT_DELAY) % 50) + 1));
    }
    // The choices ride with the commands of steps 2 + 6 and 3 + 6.
    expect(a.taken[8]![0]!.choice).toBe(0);
    expect(a.taken[9]![1]!.choice).toBe(1);
    expect(a.state).toEqual(b.state);
    // Steps 1 to 9 were decision steps: the run ticked once (step 0), then again from step 10.
    expect(a.state.tick).toBe(1 + (40 - 10));
    expect(a.session.view(0).chosen).toBe(false);
  });

  it('shows chosen from the press until the choice is applied', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    offerAtStart(a);
    offerAtStart(b);
    play(a, b, 2);
    a.session.choose(0, false);
    expect(a.session.view(0).chosen).toBe(true);
    play(a, b, 7);
    expect(a.session.view(0).chosen).toBe(true);
    play(a, b, 9);
    expect(a.session.view(0).chosen).toBe(false);
    expect(a.state.players[0]!.offer).toBeNull();
    expect(a.state.players[1]!.offer).not.toBeNull();
  });

  it('runs no step while a command for it is missing, and shows waiting after 1 s', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    for (let n = 0; n < 20; n += 1) frame(a, 100);
    expect(a.session.nextStep).toBe(INPUT_DELAY);
    expect(a.session.ready(100)).toBe(false);
    expect(a.session.view(100 + WAITING_MS - 1).waiting).toBe(false);
    expect(a.session.view(100 + WAITING_MS).waiting).toBe(true);
    // B catches up: its commands arrive and A runs on.
    for (let n = 0; n < INPUT_DELAY; n += 1) frame(b, 0);
    deliver(b, a, 2000);
    expect(a.session.ready(2000)).toBe(true);
    expect(a.session.view(2000).waiting).toBe(false);
  });

  it('stops both before the same step on a pause from either side, until both resume', () => {
    for (const pauser of [0, 1] as const) {
      const a = side(0, () => 0);
      const b = side(1, () => 0);
      play(a, b, 20);
      const [p, other] = pauser === 0 ? [a, b] : [b, a];
      p.outbox.push(p.session.pause()!);
      // The other side pauses too, a little later.
      play(a, b, 60);
      other.outbox.push(other.session.pause()!);
      deliver(other, p, 0);
      play(a, b, 60);
      expect(a.taken.length).toBe(b.taken.length);
      const held = a.taken.length;
      expect(held).toBe(20 + INPUT_DELAY);
      expect(a.session.view(0).pausedBy).toEqual([0, 1]);
      expect(b.session.view(0).pausedBy).toEqual([0, 1]);
      // One resume is not enough: both run on only up to the other's pause step.
      p.outbox.push(p.session.resume(0)!);
      play(a, b, held + 10 + INPUT_DELAY);
      expect(a.taken.length).toBe(held + INPUT_DELAY);
      expect(b.taken.length).toBe(held + INPUT_DELAY);
      expect(a.session.view(0).pausedBy).toEqual([1 - pauser]);
      other.outbox.push(other.session.resume(0)!);
      play(a, b, held + 20);
      expect(a.taken.length).toBe(held + 20);
      expect(a.taken).toEqual(b.taken);
    }
  });

  it("uses a gone friend's give-up from the first missing step and ignores later messages", () => {
    const a = side(0, () => 10);
    const b = side(1, () => 20);
    play(a, b, 12);
    // B's commands stop arriving: B is gone for the relay.
    b.outbox.length = 0;
    a.session.friendLeft();
    const first = b.session.nextStep + INPUT_DELAY;
    for (let n = 0; n < 30; n += 1) frame(a, 0);
    expect(a.session.view(0).friendGone).toBe(true);
    expect(a.taken.length).toBeGreaterThan(first + 5);
    expect(a.taken[first - 1]![1]).toEqual({ moveX: 20, moveY: 0 });
    for (const commands of a.taken.slice(first)) {
      expect(commands[1]).toEqual({ moveX: 0, moveY: 0, giveUp: true });
    }
    // A later message from B changes nothing, even a malformed one.
    expect(a.session.receive({ kind: 'cmds', from: 999, list: [{ moveX: 1, moveY: 1 }] }, 0)).toBe(
      true,
    );
    expect(a.session.receive({ kind: 'pause', step: 5 }, 0)).toBe(true);
    expect(a.session.view(0).pausedBy).toEqual([]);
    expect(a.session.view(0).ended).toBeNull();
  });

  it('drops the pause of a friend who goes gone', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    play(a, b, 10);
    b.outbox.push(b.session.pause()!);
    deliver(b, a, 0);
    expect(a.session.view(0).pausedBy).toEqual([1]);
    a.session.friendLeft();
    expect(a.session.view(0).pausedBy).toEqual([]);
    const before = a.taken.length;
    for (let n = 0; n < 10; n += 1) frame(a, 0);
    expect(a.taken.length).toBe(before + 10);
  });

  it('counts 5 s of silence only while no pause is held', () => {
    const a = side(0, () => 0);
    expect(a.session.receive({ kind: 'pause', step: INPUT_DELAY }, 0)).toBe(true);
    a.session.tick(60_000);
    expect(a.session.view(60_000).friendGone).toBe(false);
    expect(a.session.receive({ kind: 'resume' }, 60_000)).toBe(true);
    a.session.tick(60_000 + SILENCE_MS - 1);
    expect(a.session.view(0).friendGone).toBe(false);
    a.session.tick(60_000 + SILENCE_MS);
    expect(a.session.view(0).friendGone).toBe(true);
  });

  it('sends nothing more once the friend is gone by silence, so the friend counts it gone too', () => {
    const a = side(0, () => 1);
    const b = side(1, () => 1);
    let now = play(a, b, 10);
    // A hears nothing from B for 5 s (B's messages are lost) and counts B gone.
    for (const end = now + SILENCE_MS; now < end;) {
      now += 16;
      a.session.tick(now);
      frame(a, now);
      b.outbox.length = 0;
    }
    expect(a.session.view(now).friendGone).toBe(true);
    a.outbox.length = 0;
    // A plays on alone, pauses and resumes: nothing goes out to B any more.
    const before = a.taken.length;
    for (let n = 0; n < 70; n += 1) {
      now += 16;
      a.session.tick(now);
      frame(a, now);
    }
    expect(a.taken.length).toBe(before + 70);
    expect(a.session.pause()).toBeNull();
    expect(a.session.resume(now)).toBeNull();
    expect(a.outbox).toEqual([]);
    // B therefore hears nothing from A either and counts A gone after 5 s.
    const quiet = now;
    for (; now < quiet + SILENCE_MS; now += 16) {
      b.session.tick(now);
      frame(b, now);
      deliver(a, b, now);
    }
    b.session.tick(now);
    expect(b.session.view(now).friendGone).toBe(true);
    expect(b.session.view(now).ended).toBeNull();
  });

  it('ends as desync when the hashes of a compared tick differ', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    play(a, b, 70);
    expect(a.session.view(0).hashCheck?.tick).toBe(60);
    expect(a.session.view(0).desync).toBeNull();
    // B's state drifts: its next hash differs.
    b.state.kills += 1;
    play(a, b, 130);
    expect(a.session.view(0).desync).toBe(120);
    expect(b.session.view(0).desync).toBe(120);
    expect(a.session.view(0).ended).toBe('desync');
    expect(b.session.view(0).ended).toBe('desync');
    expect(a.session.ready(0)).toBe(false);
  });

  it('ends as connectionLost on a message that breaks the step order', () => {
    const a = side(0, () => 0);
    expect(a.session.receive({ kind: 'cmds', from: 7, list: [{ moveX: 0, moveY: 0 }] }, 0)).toBe(
      false,
    );
    expect(a.session.view(0).ended).toBe('connectionLost');
    const b = side(1, () => 0);
    expect(b.session.receive({ kind: 'pause', step: 3 }, 0)).toBe(false);
    expect(b.session.view(0).ended).toBe('connectionLost');
    const c = side(0, () => 0);
    expect(c.session.receive({ kind: 'hash', tick: 600, hash: 1 }, 0)).toBe(false);
    expect(c.session.view(0).ended).toBe('connectionLost');
  });

  it('sends a give-up at once on leave, even while paused', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    play(a, b, 10);
    a.outbox.push(a.session.pause()!);
    const leave = a.session.leave();
    expect(leave).toEqual({
      kind: 'cmds',
      from: a.session.sentUpTo - 1,
      list: [{ moveX: 0, moveY: 0, giveUp: true }],
    });
    a.outbox.push(leave!);
    expect(deliver(a, b, 0)).toEqual([true, true]);
    expect(a.session.produce({ moveX: 1, moveY: 0 })).toBeNull();
    expect(a.session.ready(0)).toBe(false);
  });
});
