import { hashState } from '../core/hash';
import { EMPTY_COMMAND, type InputCommand, type RunState } from '../core/types';
import { HASH_INTERVAL, type PeerMessage } from './protocol';

// The lockstep session of one co-op run (specs/021-online-coop data-model.md "Lockstep session",
// research.md R3 to R7; specs/022-coop-revive-four data-model.md "Lockstep session", research.md
// R7). Steps are numbered per call of `stepRun` (ordinary ticks and decision steps alike); a step
// runs only when every player's command for it is held, a give-up standing in for a player the relay
// said is gone or left. Pure: no engine, no page, no clock (time comes in as `now`, in
// milliseconds), so it runs in unit tests. Local commands leave in batches of `BATCH_STEPS` steps
// (specs/023-relay-online data-model.md "Lockstep session", research.md R7).

/** Input delay in steps (data-model.md `LockstepSession.delay`; 15 since specs/023-relay-online). */
export const INPUT_DELAY = 15;
/** `produce` returns a batch only once this many local commands are unsent (specs/023 research.md R7). */
export const BATCH_STEPS = 3;
/** The "Waiting for your friend…" line shows after this long without a player's command. */
export const WAITING_MS = 1000;

/** Hash ticks may run at most this far ahead of the local tick (others are at most `INPUT_DELAY` steps ahead). */
const HASH_AHEAD = HASH_INTERVAL;
/** Compared hash ticks are kept this long behind the local tick for late remote hashes. */
const HASH_KEEP = 10 * HASH_INTERVAL;
const GONE_COMMAND: InputCommand = Object.freeze({ moveX: 0, moveY: 0, giveUp: true });

/** Why a session ended on its own (the run itself ends through the core). */
export type SessionEnd = 'desync' | 'connectionLost';

/** Whether a player is in the run, gone (the relay lost them) or left (chose Leave). */
export type PlayerStatus = 'here' | 'gone' | 'left';

/** The local movement axes of one step. */
export interface MoveInput {
  readonly moveX: number;
  readonly moveY: number;
}

/** The last compared hashes: the local one and every other player's that had arrived for the tick. */
export interface HashCheck {
  readonly tick: number;
  readonly local: number;
  readonly remote: readonly { readonly id: number; readonly hash: number }[];
}

/** What the screens show (data-model.md "Operations" `view`). */
export interface SessionView {
  /** True after `WAITING_MS` of waiting for another player's command. */
  readonly waiting: boolean;
  /** The players whose command for the next step is missing, in id order (empty when not stalled). */
  readonly waitingFor: readonly number[];
  /** True while the next step waits for another player's command, for any duration. */
  readonly stalled: boolean;
  /** Players holding a pause, in id order. */
  readonly pausedBy: readonly number[];
  /** Each player's status by id (the local player is always `here`). */
  readonly status: readonly PlayerStatus[];
  readonly hashCheck: HashCheck | null;
  /** First tick whose hashes differed, or null. */
  readonly desync: number | null;
  /** The local player has chosen a card that is not applied yet. */
  readonly chosen: boolean;
  readonly ended: SessionEnd | null;
}

type CmdsMessage = Extract<PeerMessage, { kind: 'cmds' }>;

export interface LockstepSession {
  /** This browser's player id (0 is the host). */
  readonly local: number;
  /** Players of the run, 2 to 4. */
  readonly count: number;
  readonly delay: number;
  /** Next step this browser runs. */
  readonly nextStep: number;
  /** First step without a local command sent. */
  readonly sentUpTo: number;
  /** First step without a local command (sent or unsent); `nextStep + delay` after `produce`. */
  readonly producedUpTo: number;
  /**
   * Fills the local horizon back to `nextStep + delay` (nothing while a local pause is held or once
   * the session is closed): one command per step, the input axes plus a pending card choice once,
   * each held locally at once. `skill` is a skill press: the first command made carries it, and a
   * call that makes none drops it, so the caller keeps the press until `producedUpTo` grew
   * (specs/029-hero-skills research.md R7). Returns the unsent commands as one batch once at least
   * `BATCH_STEPS` are unsent, else null.
   */
  produce(input: MoveInput, skill?: boolean): CmdsMessage | null;
  /** The unsent local commands as one batch, or null when none are unsent. */
  flush(): CmdsMessage | null;
  /** Stores a card choice (and the auto-pick flag) for the next produced command. */
  choose(choice: number, autoBreather: boolean): void;
  /**
   * Whether `nextStep` can run now; updates the waiting time. `standing` lists the ids of the heroes
   * with health above 0 in the state before that step. Writes nothing into the step.
   */
  ready(now: number, standing: readonly number[]): boolean;
  /**
   * The commands of `nextStep` by player id, a give-up for each gone or left player without one;
   * advances `nextStep`. Call only when `ready`.
   */
  take(): InputCommand[];
  /** After each `stepRun`: on an ordinary tick reaching a multiple of 60, the local hash message. */
  afterTick(state: RunState): PeerMessage | null;
  /**
   * Applies a parsed message from player `from`; false (and the session ends as Connection lost) if
   * it breaks the step order. Messages from a gone or left player are ignored.
   */
  receive(from: number, message: PeerMessage, now: number): boolean;
  /**
   * Holds a pause from `producedUpTo`: the messages to send in order (the flushed batch, if any,
   * then the pause), or none if already held, closed or ended.
   */
  pause(): PeerMessage[];
  /** Releases the local pause; the message to send, or null if none was held. */
  resume(now: number): PeerMessage | null;
  /**
   * Leave confirmed: the unsent commands plus the give-up command for `producedUpTo`, as one batch
   * sent at once; then the session is closed.
   */
  leave(): CmdsMessage | null;
  /**
   * The relay said player `id` is gone (its connection closed or went silent): its give-up stands
   * in from the first step its command is missing, its pause ends at once, its hashes are dropped.
   */
  playerGone(id: number): void;
  /** The relay said player `id` left (Leave): as `playerGone`, for good. */
  playerLeft(id: number): void;
  /**
   * Player `id` took its seat back and plays again from `step` (the namer's `rejoinAt`,
   * specs/022-coop-revive-four research.md R8): give-ups stand in before `step`, its commands from
   * `step` on are waited for.
   */
  playerBack(id: number, step: number): void;
  /** Each player's rejoin step, or null (data-model.md "Lockstep session" `backAt`). */
  readonly backAt: readonly (number | null)[];
  /** Ends the session (the coop service calls it when its socket closes). */
  end(reason: SessionEnd): void;
  view(now: number): SessionView;
}

/**
 * A new session for player `local` of `count` players, at clock time `now`; steps 0 to delay-1 hold
 * empty commands for every player.
 */
export function createSession(local: number, count: number, now: number): LockstepSession {
  return makeSession(local, count, now, null);
}

/**
 * The session of a page that rejoined a run (specs/022-coop-revive-four research.md R8 step 5):
 * it starts at `step` (the state it got is the run before that step, at `tick`), holds no prefilled
 * commands, takes each other player's first batch as that player's start whatever its `from` and
 * drops commands for steps before `step`; players not in `present` are gone.
 */
export function createRejoinSession(
  local: number,
  count: number,
  step: number,
  present: readonly number[],
  now: number,
  tick = 0,
): LockstepSession {
  return makeSession(local, count, now, { step, present, tick });
}

function makeSession(
  local: number,
  count: number,
  now: number,
  rejoin: { step: number; present: readonly number[]; tick: number } | null,
): LockstepSession {
  void now;
  const commands = new Map<number, (InputCommand | undefined)[]>();
  if (rejoin === null) {
    for (let step = 0; step < INPUT_DELAY; step += 1) {
      commands.set(
        step,
        Array.from({ length: count }, () => EMPTY_COMMAND),
      );
    }
  }
  const pauses = new Map<number, number>();
  /** Hashes by tick, then by player (the local one included). */
  const hashes = new Map<number, Map<number, number>>();
  const status: PlayerStatus[] = Array.from({ length: count }, (_, id) =>
    rejoin === null || id === local || rejoin.present.includes(id) ? 'here' : 'gone',
  );
  /** Next step expected from each player; -1: its first batch is taken whatever its `from`. */
  const remoteNext: number[] = Array.from({ length: count }, () =>
    rejoin === null ? INPUT_DELAY : -1,
  );
  const backAt: (number | null)[] = Array.from({ length: count }, () => null);
  const lastRemoteHashTick: number[] = Array.from({ length: count }, () => 0);
  let nextStep = rejoin?.step ?? 0;
  let sentUpTo = rejoin?.step ?? INPUT_DELAY;
  /** The local commands from `sentUpTo` to `producedUpTo - 1`, held but not sent yet. */
  let unsent: InputCommand[] = [];
  let pendingChoice: { choice: number; autoBreather: boolean } | null = null;
  /** Step whose local command carries the choice not applied yet, or -1. */
  let choiceStep = -1;
  let chosen = false;
  let waitingSince: number | null = null;
  let waitingFor: number[] = [];
  let hashCheck: HashCheck | null = null;
  let desync: number | null = null;
  let ended: SessionEnd | null = null;
  let closed = false;
  let lastTick = rejoin?.tick ?? 0;

  function hold(step: number, player: number, command: InputCommand): void {
    const entry = commands.get(step) ?? Array.from({ length: count }, () => undefined);
    entry[player] = command;
    commands.set(step, entry);
  }

  function producedUpTo(): number {
    return sentUpTo + unsent.length;
  }

  /** The unsent commands as one batch (they count as sent from here), or null when none. */
  function flush(): CmdsMessage | null {
    if (unsent.length === 0) return null;
    const batch: CmdsMessage = { kind: 'cmds', from: sentUpTo, list: unsent };
    sentUpTo += unsent.length;
    unsent = [];
    return batch;
  }

  function fail(reason: SessionEnd): false {
    ended ??= reason;
    return false;
  }

  /** Compares every hash known for `tick` with the local one; a difference ends the session. */
  function compare(tick: number): void {
    const entry = hashes.get(tick);
    const localHash = entry?.get(local);
    if (entry === undefined || localHash === undefined) return;
    const remote = [...entry]
      .filter(([id]) => id !== local && status[id] === 'here')
      .sort(([a], [b]) => a - b)
      .map(([id, hash]) => ({ id, hash }));
    if (remote.length === 0) return;
    if (hashCheck === null || tick >= hashCheck.tick)
      hashCheck = { tick, local: localHash, remote };
    if (remote.some(({ hash }) => hash !== localHash)) {
      desync ??= tick;
      ended ??= 'desync';
    }
  }

  /** Whether player `id` is out at `nextStep`: gone or left, or back only from a later step. */
  function isOut(id: number): boolean {
    const back = backAt[id] ?? null;
    return back !== null ? nextStep < back : status[id] !== 'here';
  }

  function goAway(id: number, next: PlayerStatus): void {
    if (id === local || id < 0 || id >= count || status[id] === 'left') return;
    status[id] = next;
    backAt[id] = null;
    pauses.delete(id);
    for (const entry of hashes.values()) entry.delete(id);
  }

  return {
    local,
    count,
    delay: INPUT_DELAY,
    get nextStep() {
      return nextStep;
    },
    get sentUpTo() {
      return sentUpTo;
    },
    get producedUpTo() {
      return producedUpTo();
    },

    produce(input, skill = false) {
      if (closed || ended !== null || pauses.has(local)) return null;
      let press = skill;
      while (producedUpTo() < nextStep + INPUT_DELAY) {
        const step = producedUpTo();
        let command: InputCommand = { moveX: input.moveX + 0, moveY: input.moveY + 0 };
        if (pendingChoice !== null) {
          command = { ...command, choice: pendingChoice.choice };
          if (pendingChoice.autoBreather) command = { ...command, autoBreather: true };
          choiceStep = step;
          pendingChoice = null;
        }
        if (press) {
          command = { ...command, skill: true };
          press = false;
        }
        hold(step, local, command);
        unsent.push(command);
      }
      return unsent.length >= BATCH_STEPS ? flush() : null;
    },

    flush,

    choose(choice, autoBreather) {
      pendingChoice = { choice, autoBreather };
      chosen = true;
    },

    ready(now, standing) {
      void standing;
      if (closed || ended !== null) return false;
      for (const step of pauses.values()) {
        if (nextStep >= step) {
          waitingSince = null;
          waitingFor = [];
          return false;
        }
      }
      const entry = commands.get(nextStep);
      if (entry?.[local] === undefined) return false;
      const missing: number[] = [];
      for (let id = 0; id < count; id += 1) {
        if (entry[id] !== undefined) continue;
        // From the first step a gone or left player's command is missing `take` puts their give-up
        // in (R7), until the step they rejoin at (specs/022-coop-revive-four research.md R8).
        if (!isOut(id)) missing.push(id);
      }
      if (missing.length > 0) {
        waitingSince ??= now;
        waitingFor = missing;
        return false;
      }
      waitingSince = null;
      waitingFor = [];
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
      // Only here, never in `ready`: a give-up exists only for a step that runs
      // (specs/031-coop-wait-reconnect research.md R2).
      return Array.from({ length: count }, (_, id) => entry[id] ?? GONE_COMMAND);
    },

    afterTick(state) {
      if (state.tick === lastTick) return null;
      lastTick = state.tick;
      if (state.tick % HASH_INTERVAL !== 0 || ended !== null) return null;
      const hash = hashState(state);
      const entry = hashes.get(state.tick) ?? new Map<number, number>();
      entry.set(local, hash);
      hashes.set(state.tick, entry);
      for (const held of [...hashes.keys()]) if (held < state.tick - HASH_KEEP) hashes.delete(held);
      compare(state.tick);
      return { kind: 'hash', tick: state.tick, hash };
    },

    receive(from, message) {
      if (closed || ended !== null) return true;
      if (from === local || from < 0 || from >= count) return fail('connectionLost');
      if (status[from] !== 'here') return true;
      switch (message.kind) {
        case 'cmds': {
          const expected = remoteNext[from]!;
          if (expected >= 0 && message.from !== expected) return fail('connectionLost');
          message.list.forEach((command, i) => {
            // A rejoined session drops what came before its first step.
            if (message.from + i >= nextStep || expected >= 0)
              hold(message.from + i, from, command);
          });
          remoteNext[from] = message.from + message.list.length;
          return true;
        }
        case 'pause':
          if (remoteNext[from]! >= 0 && message.step !== remoteNext[from]) {
            return fail('connectionLost');
          }
          pauses.set(from, message.step);
          return true;
        case 'resume':
          pauses.delete(from);
          return true;
        case 'hash': {
          if (message.tick <= lastRemoteHashTick[from]! || message.tick > lastTick + HASH_AHEAD) {
            return fail('connectionLost');
          }
          lastRemoteHashTick[from] = message.tick;
          const entry = hashes.get(message.tick) ?? new Map<number, number>();
          entry.set(from, message.hash);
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
      if (closed || ended !== null || pauses.has(local)) return [];
      const batch = flush();
      pauses.set(local, sentUpTo);
      const message: PeerMessage = { kind: 'pause', step: sentUpTo };
      return batch === null ? [message] : [batch, message];
    },

    resume() {
      if (closed || ended !== null || !pauses.has(local)) return null;
      pauses.delete(local);
      return { kind: 'resume' };
    },

    leave() {
      if (closed || ended !== null) return null;
      closed = true;
      const command = GONE_COMMAND;
      hold(producedUpTo(), local, command);
      unsent.push(command);
      return flush();
    },

    playerGone(id) {
      if (status[id] === 'here') goAway(id, 'gone');
    },

    playerLeft(id) {
      goAway(id, 'left');
    },

    playerBack(id, step) {
      if (id === local || id < 0 || id >= count || status[id] === 'left') return;
      status[id] = 'here';
      backAt[id] = step;
      remoteNext[id] = step;
    },

    get backAt() {
      return [...backAt];
    },

    end(reason) {
      ended ??= reason;
    },

    view(now) {
      const stalled = waitingSince !== null;
      return {
        waiting: stalled && now - waitingSince! >= WAITING_MS,
        waitingFor: stalled ? [...waitingFor] : [],
        stalled,
        pausedBy: [...pauses.keys()].sort((a, b) => a - b),
        status: [...status],
        hashCheck,
        desync,
        chosen,
        ended,
      };
    },
  };
}
