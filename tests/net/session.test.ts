import { describe, expect, it } from 'vitest';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState } from '../../src/core/types';
import type { PeerMessage } from '../../src/net/protocol';
import {
  BATCH_STEPS,
  createSession,
  GONE_HOLD_MS,
  INPUT_DELAY,
  WAITING_MS,
  type LockstepSession,
} from '../../src/net/session';

// specs/021-online-coop SC-002, data-model.md "Lockstep session", research.md R3 to R7, with
// specs/022-coop-revive-four SC-002 (two to four players, the relay deciding who is gone).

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

const HEROES = ['orbit', 'dash', 'brick', 'dash'] as const;

function side(local: number, axes: (step: number) => number, count = 2): Side {
  return {
    session: createSession(local, count, 0),
    state: createRun({ seed: 11, heroes: HEROES.slice(0, count), invulnerable: false }),
    taken: [],
    outbox: [],
    axes,
  };
}

/** The ids of the heroes with health above 0. */
function standing(state: RunState): number[] {
  return state.players.filter((player) => player.health > 0).map((player) => player.id);
}

/** One frame of one side: runs at most one step, then fills its horizon; returns whether it ran. */
function frame(me: Side, now: number): boolean {
  const ran = me.session.ready(now, standing(me.state));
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
  const results = from.outbox.map((message) =>
    to.session.receive(from.session.local, message, now),
  );
  from.outbox.length = 0;
  return results;
}

/** Delivers every side's outbox to every other side (as the relay's broadcast does). */
function broadcast(sides: readonly Side[], now: number): void {
  for (const from of sides) {
    for (const message of from.outbox) {
      for (const to of sides) {
        if (to !== from) expect(to.session.receive(from.session.local, message, now)).toBe(true);
      }
    }
    from.outbox.length = 0;
  }
}

/** Runs frames on every side, broadcasting after each, until each has run `steps` steps. */
function playAll(sides: readonly Side[], steps: number, onFrame?: (n: number) => void): void {
  let now = 0;
  for (let n = 0; n < steps * 4 && sides.some((me) => me.taken.length < steps); n += 1) {
    onFrame?.(n);
    now += 16;
    for (const me of sides) frame(me, now);
    broadcast(sides, now);
  }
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
  it('uses a command read at step s at step s + INPUT_DELAY on both sides, also during decision steps', () => {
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
    // The choices ride with the commands of steps 2 + INPUT_DELAY and 3 + INPUT_DELAY.
    expect(a.taken[2 + INPUT_DELAY]![0]!.choice).toBe(0);
    expect(a.taken[3 + INPUT_DELAY]![1]!.choice).toBe(1);
    expect(a.state).toEqual(b.state);
    // Steps 1 to 3 + INPUT_DELAY were decision steps: the run ticked once (step 0), then again from
    // step 4 + INPUT_DELAY.
    expect(a.state.tick).toBe(1 + (40 - (4 + INPUT_DELAY)));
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
    play(a, b, INPUT_DELAY + 1);
    expect(a.session.view(0).chosen).toBe(true);
    play(a, b, INPUT_DELAY + 3);
    expect(a.session.view(0).chosen).toBe(false);
    expect(a.state.players[0]!.offer).toBeNull();
    expect(a.state.players[1]!.offer).not.toBeNull();
  });

  it('runs no step while a command for it is missing, and shows waiting after 1 s', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    for (let n = 0; n < 20; n += 1) frame(a, 100);
    expect(a.session.nextStep).toBe(INPUT_DELAY);
    expect(a.session.ready(100, [0, 1])).toBe(false);
    expect(a.session.view(100 + WAITING_MS - 1).waiting).toBe(false);
    expect(a.session.view(100 + WAITING_MS).waiting).toBe(true);
    // B catches up: its commands arrive and A runs on.
    for (let n = 0; n < INPUT_DELAY; n += 1) frame(b, 0);
    deliver(b, a, 2000);
    expect(a.session.ready(2000, [0, 1])).toBe(true);
    expect(a.session.view(2000).waiting).toBe(false);
  });

  it('stops both before the same step on a pause from either side, until both resume', () => {
    for (const pauser of [0, 1] as const) {
      const a = side(0, () => 0);
      const b = side(1, () => 0);
      play(a, b, 20);
      const [p, other] = pauser === 0 ? [a, b] : [b, a];
      p.outbox.push(...p.session.pause());
      // The other side pauses too, a little later.
      play(a, b, 60);
      other.outbox.push(...other.session.pause());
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
    a.session.playerGone(1, 0);
    const first = b.session.nextStep + INPUT_DELAY;
    for (let n = 0; n < 30; n += 1) frame(a, 0);
    expect(a.session.view(0).status).toEqual(['here', 'gone']);
    expect(a.taken.length).toBeGreaterThan(first + 5);
    expect(a.taken[first - 1]![1]).toEqual({ moveX: 20, moveY: 0 });
    for (const commands of a.taken.slice(first)) {
      expect(commands[1]).toEqual({ moveX: 0, moveY: 0, giveUp: true });
    }
    // A later message from B changes nothing, even a malformed one.
    expect(
      a.session.receive(1, { kind: 'cmds', from: 999, list: [{ moveX: 1, moveY: 1 }] }, 0),
    ).toBe(true);
    expect(a.session.receive(1, { kind: 'pause', step: 5 }, 0)).toBe(true);
    expect(a.session.view(0).pausedBy).toEqual([]);
    expect(a.session.view(0).ended).toBeNull();
  });

  it('drops the pause of a friend who goes gone', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    play(a, b, 10);
    b.outbox.push(...b.session.pause());
    deliver(b, a, 0);
    expect(a.session.view(0).pausedBy).toEqual([1]);
    a.session.playerGone(1, 0);
    expect(a.session.view(0).pausedBy).toEqual([]);
    const before = a.taken.length;
    for (let n = 0; n < 10; n += 1) frame(a, 0);
    expect(a.taken.length).toBe(before + 10);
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
    expect(a.session.ready(0, [0, 1])).toBe(false);
  });

  it('ends as connectionLost on a message that breaks the step order', () => {
    const a = side(0, () => 0);
    expect(a.session.receive(1, { kind: 'cmds', from: 7, list: [{ moveX: 0, moveY: 0 }] }, 0)).toBe(
      false,
    );
    expect(a.session.view(0).ended).toBe('connectionLost');
    const b = side(1, () => 0);
    expect(b.session.receive(0, { kind: 'pause', step: 3 }, 0)).toBe(false);
    expect(b.session.view(0).ended).toBe('connectionLost');
    const c = side(0, () => 0);
    expect(c.session.receive(1, { kind: 'hash', tick: 600, hash: 1 }, 0)).toBe(false);
    expect(c.session.view(0).ended).toBe('connectionLost');
  });

  it('sends a give-up at once on leave, even while paused', () => {
    const a = side(0, () => 0);
    const b = side(1, () => 0);
    play(a, b, 10);
    a.outbox.push(...a.session.pause());
    const leave = a.session.leave();
    expect(leave).toEqual({
      kind: 'cmds',
      from: a.session.sentUpTo - 1,
      list: [{ moveX: 0, moveY: 0, giveUp: true }],
    });
    a.outbox.push(leave!);
    const accepted = a.outbox.map(() => true);
    expect(deliver(a, b, 0)).toEqual(accepted);
    expect(a.session.produce({ moveX: 1, moveY: 0 })).toBeNull();
    expect(a.session.ready(0, [0, 1])).toBe(false);
  });
});

describe('lockstep session of three and four players (specs/022-coop-revive-four SC-002)', () => {
  it.each([3, 4])('%i sessions fed the same messages run the same commands and states', (count) => {
    const sides = Array.from({ length: count }, (_, id) =>
      side(id, (step) => ((step * (id + 3)) % 255) - 127, count),
    );
    playAll(sides, 200);
    for (const me of sides.slice(1)) {
      expect(me.taken.slice(0, 200)).toEqual(sides[0]!.taken.slice(0, 200));
      expect(me.taken[0]).toHaveLength(count);
    }
    const check = sides[0]!.session.view(0).hashCheck!;
    expect(check.tick).toBe(180);
    expect(check.remote.map((r) => r.id)).toEqual([1, 2, 3].slice(0, count - 1));
    expect(check.remote.every((r) => r.hash === check.local)).toBe(true);
  });

  it("substitutes a gone player's give-up from the same step on every session", () => {
    const sides = [0, 1, 2, 3].map((id) => side(id, () => 5 + id, 4));
    playAll(sides, 30);
    // Player 2's messages stop: everything it sent was delivered, then the relay says gone.
    const gone = sides[2]!;
    const rest = [sides[0]!, sides[1]!, sides[3]!];
    for (const me of rest) me.session.playerGone(2, 0);
    let now = 10_000;
    for (let n = 0; n < 60; n += 1) {
      now += 16;
      for (const me of rest) frame(me, now);
      broadcast(rest, now);
    }
    const first = gone.session.sentUpTo;
    for (const me of rest) {
      expect(me.session.view(now).status).toEqual(['here', 'here', 'gone', 'here']);
      expect(me.taken[first - 1]![2]).toEqual({ moveX: 7, moveY: 0 });
      expect(me.taken[first]![2]).toEqual({ moveX: 0, moveY: 0, giveUp: true });
      expect(me.taken).toEqual(rest[0]!.taken);
    }
  });

  it("ends a gone player's pause at once on every session", () => {
    const sides = [0, 1, 2].map((id) => side(id, () => 0, 3));
    playAll(sides, 10);
    sides[1]!.outbox.push(...sides[1]!.session.pause());
    broadcast(sides, 0);
    expect(sides[0]!.session.view(0).pausedBy).toEqual([1]);
    for (const me of [sides[0]!, sides[2]!]) me.session.playerGone(1, 0);
    expect(sides[0]!.session.view(0).pausedBy).toEqual([]);
    expect(sides[2]!.session.view(0).pausedBy).toEqual([]);
  });

  it('ends as desync on a mismatch with any one player, and waits for every missing player', () => {
    const sides = [0, 1, 2].map((id) => side(id, () => 0, 3));
    playAll(sides, 70);
    sides[2]!.state.kills += 1;
    playAll(sides, 130);
    for (const me of sides)
      expect(me.session.view(0)).toMatchObject({ desync: 120, ended: 'desync' });
    const lone = side(0, () => 0, 3);
    for (let n = 0; n < INPUT_DELAY + 5; n += 1) frame(lone, 0);
    expect(lone.session.view(0).waitingFor).toEqual([1, 2]);
  });
});

describe('batches of 3 steps and input delay 15 (specs/023-relay-online T003)', () => {
  type Sent = { lastRun: number; message: PeerMessage | null };

  /** Two sessions at one step per frame for `frames` frames; what each `produce` returned. */
  function lockstep(frames: number, axes = (step: number) => step + 1) {
    const sessions = [createSession(0, 2, 0), createSession(1, 2, 0)];
    const taken: InputCommand[][][] = [[], []];
    const sent: Sent[][] = [[], []];
    for (let n = 0; n < frames; n += 1) {
      sessions.forEach((me, id) => {
        const step = me.nextStep;
        if (me.ready(n * 16, [0, 1])) taken[id]!.push(me.take());
        const message = me.produce({ moveX: (id === 0 ? 1 : -1) * axes(step), moveY: 0 });
        sent[id]!.push({ lastRun: me.nextStep - 1, message });
        if (message !== null) expect(sessions[1 - id]!.receive(id, message, n * 16)).toBe(true);
      });
    }
    return { sessions, taken, sent };
  }

  it('puts a skill press in one command only, and in none when the call makes none (specs/029)', () => {
    const me = createSession(0, 2, 0);
    const run = (steps: number): void => {
      for (let i = 0; i < steps; i += 1) {
        expect(me.ready(0, [0, 1])).toBe(true);
        me.take();
      }
    };
    run(4);
    expect(me.produce({ moveX: 1, moveY: 0 }, true)).toEqual({
      kind: 'cmds',
      from: INPUT_DELAY,
      list: [
        { moveX: 1, moveY: 0, skill: true },
        { moveX: 1, moveY: 0 },
        { moveX: 1, moveY: 0 },
        { moveX: 1, moveY: 0 },
      ],
    });
    const { producedUpTo } = me;
    expect(me.produce({ moveX: 1, moveY: 0 }, true)).toBeNull();
    expect(me.producedUpTo).toBe(producedUpTo);
    run(3);
    const { list } = me.produce({ moveX: 1, moveY: 0 })!;
    expect(list).toHaveLength(3);
    expect(list.some((command) => 'skill' in command)).toBe(false);
  });

  it('takes a command read after step s at step s + 15 on both pages', () => {
    expect(INPUT_DELAY).toBe(15);
    const { taken } = lockstep(80);
    expect(taken[0]).toEqual(taken[1]);
    expect(taken[0]!.length).toBeGreaterThanOrEqual(70);
    for (let s = 15; s < 70; s += 1) {
      // Read in the frame that ran step s - 15.
      expect(taken[0]![s]!.map((c) => c.moveX)).toEqual([s - 15 + 1, -(s - 15 + 1)]);
    }
  });

  it('returns one batch of 3 commands every 3 steps, the first from step 15, and null otherwise', () => {
    expect(BATCH_STEPS).toBe(3);
    const { sent } = lockstep(30);
    for (const [n, { message }] of sent[0]!.entries()) {
      // Frame n ran step n and produced the command of step n + 15.
      if ((n + 1) % 3 === 0) {
        expect(message).toMatchObject({ kind: 'cmds', from: 15 + n - 2 });
        expect(message?.kind === 'cmds' && message.list.length).toBe(3);
      } else expect(message).toBeNull();
    }
  });

  it('sends every command 13 to 15 steps before its step', () => {
    const { sent } = lockstep(60);
    const leads: number[] = [];
    for (const { lastRun, message } of sent[0]!) {
      if (message?.kind !== 'cmds') continue;
      message.list.forEach((_, i) => leads.push(message.from + i - lastRun));
    }
    expect(leads.length).toBeGreaterThan(40);
    expect(Math.min(...leads)).toBe(13);
    expect(Math.max(...leads)).toBe(15);
  });

  it('flushes the unsent commands', () => {
    const { sessions } = lockstep(4);
    const me = sessions[0]!;
    // Frames 0 to 2 sent steps 15 to 17; frame 3 holds step 18 unsent.
    expect(me.sentUpTo).toBe(18);
    expect(me.producedUpTo).toBe(19);
    expect(me.flush()).toEqual({ kind: 'cmds', from: 18, list: [{ moveX: 4, moveY: 0 }] });
    expect(me.sentUpTo).toBe(19);
    expect(me.flush()).toBeNull();
  });

  it('pauses with the flushed batch then the pause at producedUpTo, and nothing when held', () => {
    const { sessions } = lockstep(5);
    const me = sessions[0]!;
    expect(me.producedUpTo).toBe(20);
    expect(me.pause()).toEqual([
      {
        kind: 'cmds',
        from: 18,
        list: [
          { moveX: 4, moveY: 0 },
          { moveX: 5, moveY: 0 },
        ],
      },
      { kind: 'pause', step: 20 },
    ]);
    expect(me.pause()).toEqual([]);
    // With nothing unsent the pause goes alone.
    const other = sessions[1]!;
    other.flush();
    expect(other.pause()).toEqual([{ kind: 'pause', step: 20 }]);
  });

  it('leaves with one batch of the unsent commands plus the give-up', () => {
    const { sessions } = lockstep(4);
    expect(sessions[0]!.leave()).toEqual({
      kind: 'cmds',
      from: 18,
      list: [
        { moveX: 4, moveY: 0 },
        { moveX: 0, moveY: 0, giveUp: true },
      ],
    });
  });
});

describe('the wait for the last player standing (specs/031-coop-wait-reconnect FR-001, SC-001)', () => {
  const GIVE_UP: InputCommand = { moveX: 0, moveY: 0, giveUp: true };

  /** Player `local`'s page of a run of `count` with the heroes of `down` down. */
  function page(local: number, count: number, down: readonly number[]): Side {
    const me = side(local, () => 0, count);
    for (const id of down) me.state.players[id]!.health = 0;
    return me;
  }

  /** Player `from`'s commands from its first one up to the step before `end` reach `me`. */
  function feed(me: Side, from: number, end: number, last: InputCommand[] = []): void {
    const still = Array.from({ length: end - INPUT_DELAY - last.length }, () => ({
      moveX: 0,
      moveY: 0,
    }));
    const list = [...still, ...last];
    expect(me.session.receive(from, { kind: 'cmds', from: INPUT_DELAY, list }, 0)).toBe(true);
  }

  /** Runs `me` until no step can run. */
  function runOut(me: Side, now = 0): void {
    for (let n = 0; n < 200; n += 1) if (!frame(me, now)) return;
    throw new Error('the run never stopped');
  }

  function waits(me: Side, now = 0) {
    return me.session.view(now).waitingForGone;
  }

  it('waits when the only standing player is gone, with the seconds left from the loss', () => {
    const me = page(0, 2, [0]);
    feed(me, 1, 20);
    me.session.playerGone(1, 1000);
    runOut(me, 1200);
    expect(me.session.nextStep).toBe(20);
    expect(waits(me, 1200)).toEqual({ players: [1], seconds: 60 });
    expect(waits(me, 1000 + 2500)).toEqual({ players: [1], seconds: 58 });
    expect(waits(me, 1000 + GONE_HOLD_MS + 500)).toEqual({ players: [1], seconds: 0 });
    // It is not the wait for a late command.
    expect(me.session.view(5000)).toMatchObject({ stalled: false, waiting: false });
  });

  it('does not wait once that player has left: the run ends at the stopped step', () => {
    const me = page(0, 2, [0]);
    feed(me, 1, 20);
    me.session.playerGone(1, 0);
    runOut(me);
    const { tick } = me.state;
    me.session.playerLeft(1);
    expect(waits(me)).toBeNull();
    frame(me, 0);
    expect(me.taken[20]![1]).toEqual(GIVE_UP);
    expect(me.state).toMatchObject({ phase: 'over', endReason: 'gaveUp', tick });
  });

  it('does not wait while another standing player has a command', () => {
    const me = page(0, 2, []);
    feed(me, 1, 20);
    me.session.playerGone(1, 0);
    for (let n = 0; n < 30; n += 1) expect(frame(me, 0)).toBe(true);
    expect(waits(me)).toBeNull();
    expect(me.taken[20]![1]).toEqual(GIVE_UP);
  });

  it('does not wait while another standing player is only late', () => {
    const me = page(0, 3, [0]);
    feed(me, 1, 20);
    feed(me, 2, 20);
    me.session.playerGone(1, 0);
    runOut(me);
    expect(waits(me)).toBeNull();
    expect(me.session.view(0).waitingFor).toEqual([2]);
  });

  it('does not wait when nobody is gone', () => {
    const me = page(0, 2, [0]);
    feed(me, 1, 20);
    runOut(me);
    expect(waits(me)).toBeNull();
    expect(me.session.view(0).waitingFor).toEqual([1]);
  });

  it("waits when one standing player is gone and the other's command is a give-up", () => {
    const me = page(0, 3, [0]);
    feed(me, 1, 20);
    feed(me, 2, 21, [GIVE_UP]);
    me.session.playerGone(1, 0);
    me.session.playerLeft(2);
    runOut(me);
    expect(me.session.nextStep).toBe(20);
    expect(waits(me)).toEqual({ players: [1], seconds: 60 });
  });

  it("with two standing players gone from different steps, waits at the second's for that one only", () => {
    const me = page(0, 3, [0]);
    feed(me, 1, 20);
    feed(me, 2, 24);
    me.session.playerGone(1, 0);
    me.session.playerGone(2, 0);
    runOut(me);
    expect(me.session.nextStep).toBe(24);
    expect(standing(me.state)).toEqual([2]);
    expect(waits(me)).toEqual({ players: [2], seconds: 60 });
  });

  it('stops two pages at the same step, with ready called on only one of them between the losses (R2)', () => {
    // P3 and P4 stand and drop one after the other, both before step 20.
    const pages = [page(0, 4, [0, 1]), page(1, 4, [0, 1])];
    for (const me of pages) for (const id of [2, 3]) feed(me, id, 20);
    const bring = (): void => {
      for (let n = 0; n < 40; n += 1) {
        for (const me of pages) frame(me, 0);
        broadcast(pages, 0);
      }
    };
    bring();
    for (const me of pages) me.session.playerGone(2, 0);
    expect(pages[0]!.session.ready(0, standing(pages[0]!.state))).toBe(false);
    for (const me of pages) me.session.playerGone(3, 0);
    bring();
    for (const me of pages) {
      expect(me.session.nextStep).toBe(20);
      expect(waits(me)).toEqual({ players: [2, 3], seconds: 60 });
    }
    // P3 is back at the stopped step: the run goes on with its commands, never with a give-up.
    for (const me of pages) {
      me.session.playerBack(2, 20);
      const list = [{ moveX: 9, moveY: 0 }];
      expect(me.session.receive(2, { kind: 'cmds', from: 20, list }, 0)).toBe(true);
    }
    bring();
    expect(pages[0]!.taken[20]!.map((command) => command.moveX)).toEqual([0, 0, 9, 0]);
    expect(pages[0]!.taken[20]![3]).toEqual(GIVE_UP);
    expect(pages[1]!.taken).toEqual(pages[0]!.taken);
    expect(pages[1]!.state).toEqual(pages[0]!.state);
  });

  it('does not play the old commands of a down player who is back during the wait (R4)', () => {
    const me = page(0, 3, [0, 2]);
    const list = [{ moveX: 9, moveY: 0 }];
    feed(me, 1, 20);
    feed(me, 2, 27);
    me.session.playerGone(2, 0);
    me.session.playerGone(1, 0);
    runOut(me);
    expect(waits(me)).toEqual({ players: [1], seconds: 60 });
    for (const id of [1, 2]) me.session.playerBack(id, 20);
    // The awaited player's commands are here first: the step still waits for the down player's new one.
    me.session.receive(1, { kind: 'cmds', from: 20, list }, 0);
    expect(frame(me, 0)).toBe(false);
    expect(me.session.view(0).waitingFor).toEqual([2]);
    me.session.receive(2, { kind: 'cmds', from: 20, list }, 0);
    expect(frame(me, 0)).toBe(true);
    expect(me.taken[20]!.map((command) => command.moveX)).toEqual([0, 9, 9]);
  });
});
