import { hashState } from '../core/hash';
import { EMPTY_COMMAND, type InputCommand, type RunState } from '../core/types';
import { HASH_INTERVAL, type PeerMessage } from './protocol';

// The lockstep session of one co-op run (specs/021-online-coop data-model.md "Lockstep session",
// research.md R3 to R7). Steps are numbered per call of `stepRun` (ordinary ticks and decision
// steps alike); a step runs only when both players' commands for it are held. Pure: no engine, no
// page, no clock (time comes in as `now`, in milliseconds), so it runs in unit tests.

/** Input delay in steps (data-model.md `LockstepSession.delay`). */
export const INPUT_DELAY = 6;
/** The "Waiting for your friend…" line shows after this long without the friend's command. */
export const WAITING_MS = 1000;
/** The friend counts as gone after this long without a message while no pause is held. */
export const SILENCE_MS = 5000;

/** Hash ticks may run at most this far ahead of the local tick (the friend is at most 6 steps ahead). */
const HASH_AHEAD = HASH_INTERVAL;
const GONE_COMMAND: InputCommand = Object.freeze({ moveX: 0, moveY: 0, giveUp: true });

/** Why a session ended on its own (the run itself ends through the core). */
export type SessionEnd = 'desync' | 'connectionLost';

/** The local movement axes of one step. */
export interface MoveInput {
  readonly moveX: number;
  readonly moveY: number;
}

/** The last compared pair of hashes. */
export interface HashCheck {
  readonly tick: number;
  readonly local: number;
  readonly remote: number;
}

/** What the screens show (data-model.md "Operations" `view`). */
export interface SessionView {
  /** True after `WAITING_MS` of waiting for the friend's command. */
  readonly waiting: boolean;
  /** True while the next step waits for the friend's command, for any duration. */
  readonly stalled: boolean;
  /** Players holding a pause, in id order. */
  readonly pausedBy: readonly number[];
  readonly friendGone: boolean;
  readonly hashCheck: HashCheck | null;
  /** First tick whose hashes differed, or null. */
  readonly desync: number | null;
  /** The local player has chosen a card that is not applied yet. */
  readonly chosen: boolean;
  readonly ended: SessionEnd | null;
}

type CmdsMessage = Extract<PeerMessage, { kind: 'cmds' }>;

export interface LockstepSession {
  /** This browser's player id (host 0, guest 1). */
  readonly local: 0 | 1;
  readonly delay: number;
  /** Next step this browser runs. */
  readonly nextStep: number;
  /** First step without a local command sent. */
  readonly sentUpTo: number;
  /** Next step expected from the friend. */
  readonly remoteNext: number;
  /**
   * Fills the local horizon back to `nextStep + delay` (nothing while a local pause is held or once
   * the session is closed): one command per step, the input axes plus a pending card choice once.
   * Returns the batch to send, or null when nothing was produced or the friend is gone (nothing
   * goes to a gone friend, so they count this browser gone too, research.md R5).
   */
  produce(input: MoveInput): CmdsMessage | null;
  /** Stores a card choice (and the auto-pick flag) for the next produced command. */
  choose(choice: number, autoBreather: boolean): void;
  /** Whether `nextStep` can run now; updates the waiting time. */
  ready(now: number): boolean;
  /** The commands of `nextStep` by player id; advances `nextStep`. Call only when `ready`. */
  take(): InputCommand[];
  /** After each `stepRun`: on an ordinary tick reaching a multiple of 60, the local hash message. */
  afterTick(state: RunState): PeerMessage | null;
  /** Applies a parsed friend message; false (and the session ends as Connection lost) if invalid. */
  receive(message: PeerMessage, now: number): boolean;
  /** Holds a pause from the first unsent step; the message to send, or null if already held or the friend is gone. */
  pause(): PeerMessage | null;
  /** Releases the local pause; the message to send, or null if none was held or the friend is gone. */
  resume(now: number): PeerMessage | null;
  /**
   * Leave confirmed: the give-up command for `sentUpTo`, sent at once (null to a gone friend); then
   * the session is closed.
   */
  leave(): CmdsMessage | null;
  /** The relay said `left` or `closed` during the run. */
  friendLeft(): void;
  /** Counts the friend's silence (only while no pause is held). */
  tick(now: number): void;
  /** Ends the session (the coop service calls it when its socket closes). */
  end(reason: SessionEnd): void;
  view(now: number): SessionView;
}

/** A new session for player `local`, at clock time `now`; steps 0 to delay-1 hold empty commands. */
export function createSession(local: 0 | 1, now: number): LockstepSession {
  const friend = 1 - local;
  const commands = new Map<number, (InputCommand | undefined)[]>();
  for (let step = 0; step < INPUT_DELAY; step += 1) {
    commands.set(step, [EMPTY_COMMAND, EMPTY_COMMAND]);
  }
  const pauses = new Map<number, number>();
  const hashes = new Map<number, { local?: number; remote?: number }>();
  let nextStep = 0;
  let sentUpTo = INPUT_DELAY;
  let remoteNext = INPUT_DELAY;
  let pendingChoice: { choice: number; autoBreather: boolean } | null = null;
  /** Step whose local command carries the choice not applied yet, or -1. */
  let choiceStep = -1;
  let chosen = false;
  let lastHeard = now;
  let waitingSince: number | null = null;
  let friendGone = false;
  let hashCheck: HashCheck | null = null;
  let desync: number | null = null;
  let ended: SessionEnd | null = null;
  let closed = false;
  let lastTick = 0;
  let lastRemoteHashTick = 0;

  function hold(step: number, player: number, command: InputCommand): void {
    const entry = commands.get(step) ?? [undefined, undefined];
    entry[player] = command;
    commands.set(step, entry);
  }

  function fail(reason: SessionEnd): false {
    ended ??= reason;
    return false;
  }

  function compare(tick: number): void {
    const entry = hashes.get(tick);
    if (entry?.local === undefined || entry.remote === undefined) return;
    hashCheck = { tick, local: entry.local, remote: entry.remote };
    for (const held of [...hashes.keys()]) if (held <= tick) hashes.delete(held);
    if (entry.local !== entry.remote) {
      desync = tick;
      ended ??= 'desync';
    }
  }

  function goGone(): void {
    friendGone = true;
    pauses.delete(friend);
    hashes.clear();
  }

  return {
    local,
    delay: INPUT_DELAY,
    get nextStep() {
      return nextStep;
    },
    get sentUpTo() {
      return sentUpTo;
    },
    get remoteNext() {
      return remoteNext;
    },

    produce(input) {
      if (closed || ended !== null || pauses.has(local)) return null;
      const from = sentUpTo;
      const list: InputCommand[] = [];
      while (sentUpTo < nextStep + INPUT_DELAY) {
        let command: InputCommand = { moveX: input.moveX + 0, moveY: input.moveY + 0 };
        if (pendingChoice !== null) {
          command = { ...command, choice: pendingChoice.choice };
          if (pendingChoice.autoBreather) command = { ...command, autoBreather: true };
          choiceStep = sentUpTo;
          pendingChoice = null;
        }
        hold(sentUpTo, local, command);
        list.push(command);
        sentUpTo += 1;
      }
      return list.length === 0 || friendGone ? null : { kind: 'cmds', from, list };
    },

    choose(choice, autoBreather) {
      pendingChoice = { choice, autoBreather };
      chosen = true;
    },

    ready(now) {
      if (closed || ended !== null) return false;
      for (const step of pauses.values()) {
        if (nextStep >= step) {
          waitingSince = null;
          return false;
        }
      }
      const entry = commands.get(nextStep);
      if (entry?.[local] === undefined) return false;
      if (entry[friend] === undefined) {
        if (friendGone) {
          // From the first step the gone friend's command is missing: their give-up (research.md R5).
          entry[friend] = GONE_COMMAND;
        } else {
          waitingSince ??= now;
          return false;
        }
      }
      waitingSince = null;
      return true;
    },

    take() {
      const entry = commands.get(nextStep) ?? [];
      commands.delete(nextStep);
      if (nextStep === choiceStep) {
        choiceStep = -1;
        chosen = pendingChoice !== null;
      }
      nextStep += 1;
      return [entry[0] ?? EMPTY_COMMAND, entry[1] ?? EMPTY_COMMAND];
    },

    afterTick(state) {
      if (state.tick === lastTick) return null;
      lastTick = state.tick;
      if (state.tick % HASH_INTERVAL !== 0 || friendGone || ended !== null) return null;
      const hash = hashState(state);
      const entry = hashes.get(state.tick) ?? {};
      entry.local = hash;
      hashes.set(state.tick, entry);
      compare(state.tick);
      return { kind: 'hash', tick: state.tick, hash };
    },

    receive(message, now) {
      if (friendGone || closed || ended !== null) return true;
      lastHeard = now;
      switch (message.kind) {
        case 'cmds':
          if (message.from !== remoteNext) return fail('connectionLost');
          message.list.forEach((command, i) => hold(message.from + i, friend, command));
          remoteNext += message.list.length;
          return true;
        case 'pause':
          if (message.step !== remoteNext) return fail('connectionLost');
          pauses.set(friend, message.step);
          return true;
        case 'resume':
          pauses.delete(friend);
          return true;
        case 'hash': {
          if (message.tick <= lastRemoteHashTick || message.tick > lastTick + HASH_AHEAD) {
            return fail('connectionLost');
          }
          lastRemoteHashTick = message.tick;
          const entry = hashes.get(message.tick) ?? {};
          entry.remote = message.hash;
          hashes.set(message.tick, entry);
          compare(message.tick);
          return true;
        }
        default:
          // Room messages (pick, start, back) never reach a session.
          return fail('connectionLost');
      }
    },

    pause() {
      if (closed || ended !== null || pauses.has(local)) return null;
      pauses.set(local, sentUpTo);
      return friendGone ? null : { kind: 'pause', step: sentUpTo };
    },

    resume(now) {
      if (closed || ended !== null || !pauses.has(local)) return null;
      pauses.delete(local);
      lastHeard = now;
      return friendGone ? null : { kind: 'resume' };
    },

    leave() {
      if (closed || ended !== null) return null;
      closed = true;
      const command = GONE_COMMAND;
      hold(sentUpTo, local, command);
      const from = sentUpTo;
      sentUpTo += 1;
      return friendGone ? null : { kind: 'cmds', from, list: [command] };
    },

    friendLeft() {
      if (!friendGone) goGone();
    },

    tick(now) {
      if (friendGone || closed || ended !== null) return;
      if (pauses.size > 0) {
        lastHeard = now;
        return;
      }
      if (now - lastHeard >= SILENCE_MS) goGone();
    },

    end(reason) {
      ended ??= reason;
    },

    view(now) {
      return {
        waiting: waitingSince !== null && now - waitingSince >= WAITING_MS,
        stalled: waitingSince !== null,
        pausedBy: [...pauses.keys()].sort((a, b) => a - b),
        friendGone,
        hashCheck,
        desync,
        chosen,
        ended,
      };
    },
  };
}
