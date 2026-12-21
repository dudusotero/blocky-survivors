import { MOVE_AXIS_MAX, OFFER_SIZE } from '../core/balance';
import { BOSS_KINDS } from '../core/enemies';
import { HERO_KINDS } from '../core/heroes';
import type { BossKind, FirstBoss, HeroKind, InputCommand, StartItem } from '../core/types';
import { parseBuild, TEST_BOSS_DUE } from '../debug/flags';

// The wire protocol of online co-op (specs/021-online-coop/contracts/relay-protocol.md). Every
// message the relay or the friend sends is parsed here with exact checks before anything reaches
// the session or the core (research.md R6): a message that does not match the contract exactly
// parses as null, and the caller ends the session as Connection lost.

/** Largest message in UTF-8 bytes (data-model.md `Message.text`). */
export const MAX_MESSAGE_BYTES = 1024;
/** Largest `state` message in UTF-8 bytes (specs/022-coop-revive-four data-model.md `Message.text`). */
export const MAX_STATE_BYTES = 262144;
/** Most commands in one `cmds` batch (data-model.md `Batch.list`). */
export const MAX_BATCH = 64;
/** Ticks between two hash messages (research.md R7). */
export const HASH_INTERVAL = 60;
/** Longest game version string (data-model.md `Room.version`). */
export const MAX_VERSION_LENGTH = 32;
/** Longest site of a page (specs/033-open-rooms data-model.md `Room.site`). */
export const MAX_SITE_LENGTH = 64;
/** Most rows of the list of open rooms: the relay holds no more rooms (relay-protocol.md `rooms`). */
export const MAX_LISTED = 25;
/** Letters of a room code: A to Z without I and O (data-model.md `Room.code`). */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const STEP_LIMIT = 2 ** 31;
const U32_LIMIT = 2 ** 32;
const CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;

/** Most players of a room (specs/022-coop-revive-four FR-002); ids 0 to 3. */
export const MAX_PLAYERS = 4;
/** Preset chat messages (specs/027-coop-quick-chat data-model.md `Chat peer message`); ids 0 to 7. */
export const CHAT_IDS = 8;

/**
 * What every browser creates a co-op run from (data-model.md "RunSetup"); index = player id, 2 to
 * `MAX_PLAYERS` heroes. `down` (test mode, specs/022-coop-revive-four research.md R12) lists the
 * players whose hero starts down: distinct ids of the run, never all of them; empty when unused.
 */
export interface RunSetup {
  readonly seed: number;
  readonly heroes: readonly HeroKind[];
  readonly build: readonly StartItem[];
  /**
   * Test mode (`?boss=<kind>[:<round>]` on the host, specs/024-bosses-streak-glyph research.md R11):
   * the first boss's due tick, kind and round, all three or none.
   */
  readonly firstBossDue?: number;
  readonly firstBossKind?: BossKind;
  readonly firstBossRound?: number;
  readonly invulnerable: boolean;
  readonly down: readonly number[];
  /**
   * The seats in the run, in id order (seat 0 always); a seat of `heroes` not listed was empty when
   * the host started, so it counts as a player who left at once on every browser (PR #155 review).
   */
  readonly present: readonly number[];
}

/** Browser ↔ browser messages, carried inside the relay's `fwd`. */
export type PeerMessage =
  | { readonly kind: 'pick'; readonly hero: HeroKind }
  | { readonly kind: 'start'; readonly setup: RunSetup }
  | { readonly kind: 'back' }
  | { readonly kind: 'cmds'; readonly from: number; readonly list: readonly InputCommand[] }
  | { readonly kind: 'pause'; readonly step: number }
  | { readonly kind: 'resume' }
  | { readonly kind: 'hash'; readonly tick: number; readonly hash: number }
  | { readonly kind: 'rejoinAt'; readonly player: number; readonly step: number }
  | { readonly kind: 'chat'; readonly msg: number };

/**
 * The run state for a rejoining page (specs/022-coop-revive-four data-model.md `StateData`): the
 * step it is taken before, its hash and the state as `encodeState` text.
 */
export interface StateData {
  readonly step: number;
  readonly hash: number;
  readonly state: string;
  /** Only when the run waits at `step` for the last player standing. */
  readonly wait?: WaitData;
  /**
   * The ids that started, as `RunSetup.present`; only when a seat of the run was empty at Start
   * (specs/033-open-rooms data-model.md). Whether they fit the run's players is the receiver's check.
   */
  readonly present?: readonly number[];
}

/**
 * What a page that is sent the run at the step it waits at cannot know (specs/031-coop-wait-reconnect
 * data-model.md `WaitData`, contracts/peer-messages.md).
 */
export interface WaitData {
  /** Each player's commands from `StateData.step` on, without gaps; the receiver's own list is empty. */
  readonly cmds: readonly (readonly InputCommand[])[];
  readonly pauses: readonly { readonly player: number; readonly step: number }[];
  /** The gone players, with the whole ms since the sender was told. */
  readonly gone: readonly { readonly player: number; readonly ms: number }[];
  /** The players out for good. */
  readonly left: readonly number[];
}

/** A row of the list of open rooms (specs/033-open-rooms data-model.md "List entry"). */
export interface ListedRoom {
  readonly code: string;
  /** Connected players, 1 to 3. */
  readonly players: number;
}

/**
 * Browser → relay messages (specs/022-coop-revive-four contracts/relay-protocol.md): `begin` (host,
 * right before its `start`) and `over` (a run ended) set the room's phase; `alive` is the page's
 * keep-alive; `join.seat` names the seat a rejoining page held. `site` marks a page that knows open
 * rooms; `list` asks for them and `open` (host) is the switch (specs/033-open-rooms).
 */
export type ClientMessage =
  | { readonly kind: 'create'; readonly version: string; readonly site?: string }
  | {
      readonly kind: 'join';
      readonly code: string;
      readonly version: string;
      readonly seat?: number;
      readonly site?: string;
    }
  | { readonly kind: 'list'; readonly version: string; readonly site: string }
  | { readonly kind: 'open'; readonly open: boolean }
  | { readonly kind: 'leave' }
  /** `present`: who is in the run, so nobody else can end it; only from an open room. */
  | { readonly kind: 'begin'; readonly present?: readonly number[] }
  | { readonly kind: 'over' }
  | { readonly kind: 'alive' }
  | { readonly kind: 'fwd'; readonly data: PeerMessage }
  /**
   * `seen`: how many `returned` notices for `to` arrived on this socket, read by the relay alone and
   * never forwarded (specs/036-quick-returns-three contracts/relay-protocol.md).
   */
  | {
      readonly kind: 'state';
      readonly to: number;
      readonly data: StateData;
      readonly seen?: number;
    };

/** Reasons of a relay `error`. */
export type RelayError = 'notFound' | 'full' | 'version' | 'started' | 'ended' | 'tooLarge' | 'bad';

/**
 * Relay → browser messages. `joined.present` lists the ids in the room, the joiner's included;
 * `arrived`, `gone` and `left` name a player; `fwd.from` is the sender's id. `created` and `joined`
 * carry `open` (on a rejoin: whether the run began open) only from a relay that knows open rooms.
 */
export type RelayMessage =
  | { readonly kind: 'created'; readonly code: string; readonly player: 0; readonly open?: boolean }
  | {
      readonly kind: 'joined';
      readonly code: string;
      readonly player: number;
      readonly present: readonly number[];
      /** A held seat taken back during a run (specs/022-coop-revive-four FR-005). */
      readonly rejoin?: true;
      readonly open?: boolean;
    }
  | { readonly kind: 'rooms'; readonly list: readonly ListedRoom[] }
  | { readonly kind: 'open'; readonly open: boolean }
  | { readonly kind: 'arrived'; readonly player: number }
  /** `namer`: who sends the run, when it is not the lowest other id in the room. */
  | { readonly kind: 'returned'; readonly player: number; readonly namer?: number }
  | { readonly kind: 'state'; readonly data: StateData }
  | { readonly kind: 'gone'; readonly player: number }
  | { readonly kind: 'left'; readonly player: number }
  | { readonly kind: 'closed' }
  | { readonly kind: 'alive' }
  | { readonly kind: 'fwd'; readonly from: number; readonly data: PeerMessage }
  | { readonly kind: 'error'; readonly reason: RelayError };

const RELAY_ERRORS: readonly string[] = [
  'notFound',
  'full',
  'version',
  'started',
  'ended',
  'tooLarge',
  'bad',
];

/** Whether `code` is a valid room code. */
export function isRoomCode(code: unknown): code is string {
  return typeof code === 'string' && CODE_PATTERN.test(code);
}

/** UTF-8 length of `text` in bytes. */
export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** A command on the wire: short field names (contracts/relay-protocol.md, `Command`). */
interface WireCommand {
  x: number;
  y: number;
  c?: number;
  g?: 1;
  a?: 1;
  s?: 1;
}

function commandToWire(command: InputCommand): WireCommand {
  const wire: WireCommand = { x: command.moveX, y: command.moveY };
  if (command.choice !== undefined) wire.c = command.choice;
  if (command.giveUp === true) wire.g = 1;
  if (command.autoBreather === true) wire.a = 1;
  if (command.skill === true) wire.s = 1;
  return wire;
}

function peerToWire(message: PeerMessage): Record<string, unknown> {
  switch (message.kind) {
    case 'start': {
      const { seed, heroes, build, invulnerable, down, present } = message.setup;
      const { firstBossDue, firstBossKind, firstBossRound } = message.setup;
      const wire: Record<string, unknown> = {
        kind: 'start',
        seed,
        heroes,
        build: build.map(({ item, level }) => ({ item, level })),
        invulnerable,
        down,
        present,
      };
      if (firstBossDue !== undefined) wire.firstBossDue = firstBossDue;
      if (firstBossKind !== undefined) wire.firstBossKind = firstBossKind;
      if (firstBossRound !== undefined) wire.firstBossRound = firstBossRound;
      return wire;
    }
    case 'cmds':
      return { kind: 'cmds', from: message.from, list: message.list.map(commandToWire) };
    default:
      return { ...message };
  }
}

/** A state message's data on the wire: the held commands of a wait as in `cmds` (031 contract). */
function stateToWire(data: StateData): Record<string, unknown> {
  const { wait } = data;
  if (wait === undefined) return { ...data };
  return { ...data, wait: { ...wait, cmds: wait.cmds.map((list) => list.map(commandToWire)) } };
}

/** The text frame of a message the browser sends to the relay. */
export function encode(message: ClientMessage): string {
  if (message.kind === 'fwd')
    return JSON.stringify({ kind: 'fwd', data: peerToWire(message.data) });
  if (message.kind === 'state')
    return JSON.stringify({
      kind: 'state',
      to: message.to,
      data: stateToWire(message.data),
      seen: message.seen,
    });
  return JSON.stringify(message);
}

/** The text frame of a relay message (what the relay sends; used by tests and the harness). */
export function encodeRelay(message: RelayMessage): string {
  if (message.kind === 'fwd')
    return JSON.stringify({ kind: 'fwd', from: message.from, data: peerToWire(message.data) });
  if (message.kind === 'state')
    return JSON.stringify({ kind: 'state', data: stateToWire(message.data) });
  return JSON.stringify(message);
}

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether `value` has every `required` key, and no key outside `required` and `optional`. */
function hasFields(value: Fields, required: readonly string[], optional: readonly string[] = []) {
  for (const key of required) if (!Object.hasOwn(value, key)) return false;
  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key)) return false;
  }
  return true;
}

function isIntIn(value: unknown, min: number, limit: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value < limit;
}

function isHero(value: unknown): value is HeroKind {
  return typeof value === 'string' && (HERO_KINDS as readonly string[]).includes(value);
}

/** A wire command rebuilt field by field into an `InputCommand`, or null (research.md R6). */
function parseCommand(value: unknown): InputCommand | null {
  if (!isObject(value) || !hasFields(value, ['x', 'y'], ['c', 'g', 'a', 's'])) return null;
  const { x, y, c, g, a, s } = value;
  if (!isIntIn(x, -MOVE_AXIS_MAX, MOVE_AXIS_MAX + 1)) return null;
  if (!isIntIn(y, -MOVE_AXIS_MAX, MOVE_AXIS_MAX + 1)) return null;
  if (c !== undefined && !isIntIn(c, 0, OFFER_SIZE)) return null;
  if (g !== undefined && g !== 1) return null;
  if (a !== undefined && a !== 1) return null;
  if (s !== undefined && s !== 1) return null;
  // `+ 0` turns a -0 into 0, so both browsers step exactly the same values.
  const command: { -readonly [K in keyof InputCommand]: InputCommand[K] } = {
    moveX: x + 0,
    moveY: y + 0,
  };
  if (c !== undefined) command.choice = c;
  if (g === 1) command.giveUp = true;
  if (a === 1) command.autoBreather = true;
  if (s === 1) command.skill = true;
  return command;
}

/** The wire commands of `value` rebuilt, or null when it is no list of at most `MAX_BATCH` of them. */
function parseCommands(value: unknown): InputCommand[] | null {
  if (!Array.isArray(value) || value.length > MAX_BATCH) return null;
  const commands: InputCommand[] = [];
  for (const entry of value) {
    const command = parseCommand(entry);
    if (command === null) return null;
    commands.push(command);
  }
  return commands;
}

function parseBuildList(value: unknown): StartItem[] | null {
  if (!Array.isArray(value)) return null;
  const items: { item: string; level: number }[] = [];
  for (const entry of value) {
    if (!isObject(entry) || !hasFields(entry, ['item', 'level'])) return null;
    if (typeof entry.item !== 'string' || !isIntIn(entry.level, 1, 100)) return null;
    items.push({ item: entry.item, level: entry.level });
  }
  const parsed = parseBuild(items.map(({ item, level }) => `${item}:${level}`).join(','));
  if (parsed.length !== items.length) return null;
  for (let i = 0; i < items.length; i += 1) {
    if (parsed[i]!.item !== items[i]!.item || parsed[i]!.level !== items[i]!.level) return null;
  }
  return parsed;
}

/** The seats that started: increasing ids below `limit`, at least two, seat 0 first. */
function isPresentList(value: unknown, limit: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value[0] === 0 &&
    value.every((id, i) => isIntIn(id, i === 0 ? 0 : value[i - 1] + 1, limit))
  );
}

function parseSetup(value: Fields): RunSetup | null {
  const required = ['kind', 'seed', 'heroes', 'build', 'invulnerable', 'down', 'present'];
  if (!hasFields(value, required, ['firstBossDue', 'firstBossKind', 'firstBossRound'])) return null;
  const { seed, heroes, firstBossDue, firstBossKind, firstBossRound, invulnerable, down } = value;
  if (!isIntIn(seed, 0, U32_LIMIT)) return null;
  if (!Array.isArray(heroes) || heroes.length < 2 || heroes.length > MAX_PLAYERS) return null;
  if (!heroes.every(isHero)) return null;
  const build = parseBuildList(value.build);
  if (build === null) return null;
  // The test-mode first boss: all three fields or none (research.md R11).
  const testBoss = firstBossDue !== undefined;
  if ((firstBossKind !== undefined) !== testBoss || (firstBossRound !== undefined) !== testBoss) {
    return null;
  }
  if (testBoss && firstBossDue !== TEST_BOSS_DUE) return null;
  const bossKind = BOSS_KINDS.find((kind) => kind === firstBossKind);
  if (testBoss && (bossKind === undefined || !isIntIn(firstBossRound, 1, 10))) return null;
  if (typeof invulnerable !== 'boolean') return null;
  // Distinct ids of the run, never every player (data-model.md `RunSetup.down`).
  if (!Array.isArray(down) || down.length >= heroes.length) return null;
  if (!down.every((id) => isIntIn(id, 0, heroes.length))) return null;
  if (new Set(down).size !== down.length) return null;
  // Seats in the run: increasing ids of the run, seat 0 and the last one included, at least two.
  const { present } = value;
  if (!isPresentList(present, heroes.length) || present.at(-1) !== heroes.length - 1) return null;
  const setup: RunSetup = {
    seed,
    heroes: [...(heroes as HeroKind[])],
    build,
    invulnerable,
    down: [...(down as number[])],
    present: [...present],
  };
  if (!testBoss || bossKind === undefined) return setup;
  return {
    ...setup,
    firstBossDue: TEST_BOSS_DUE,
    firstBossKind: bossKind,
    firstBossRound: firstBossRound as number,
  };
}

/** The run's test-mode first boss from `setup`, or undefined (research.md R11). */
export function setupFirstBoss(setup: RunSetup): FirstBoss | undefined {
  const { firstBossDue, firstBossKind, firstBossRound } = setup;
  if (firstBossDue === undefined || firstBossKind === undefined || firstBossRound === undefined) {
    return undefined;
  }
  return { due: firstBossDue, kind: firstBossKind, round: firstBossRound };
}

function isPlayer(value: unknown): value is number {
  return isIntIn(value, 0, MAX_PLAYERS);
}

/**
 * A peer message (the `data` of a relay `fwd`) checked exactly, or null. With `expectedFrom`, a
 * `cmds` batch must start at that step (data-model.md `Batch.from`: contiguous, no gaps, no repeats).
 */
export function parsePeerMessage(value: unknown, expectedFrom?: number): PeerMessage | null {
  if (!isObject(value)) return null;
  switch (value.kind) {
    case 'pick':
      return hasFields(value, ['kind', 'hero']) && isHero(value.hero)
        ? { kind: 'pick', hero: value.hero }
        : null;
    case 'start': {
      const setup = parseSetup(value);
      return setup === null ? null : { kind: 'start', setup };
    }
    case 'back':
      return hasFields(value, ['kind']) ? { kind: 'back' } : null;
    case 'resume':
      return hasFields(value, ['kind']) ? { kind: 'resume' } : null;
    case 'pause':
      return hasFields(value, ['kind', 'step']) && isIntIn(value.step, 0, STEP_LIMIT)
        ? { kind: 'pause', step: value.step }
        : null;
    case 'hash': {
      if (!hasFields(value, ['kind', 'tick', 'hash'])) return null;
      const { tick, hash } = value;
      if (!isIntIn(tick, 1, STEP_LIMIT) || tick % HASH_INTERVAL !== 0) return null;
      if (!isIntIn(hash, 0, U32_LIMIT)) return null;
      return { kind: 'hash', tick, hash };
    }
    case 'rejoinAt':
      return hasFields(value, ['kind', 'player', 'step']) &&
        isPlayer(value.player) &&
        isIntIn(value.step, 0, STEP_LIMIT)
        ? { kind: 'rejoinAt', player: value.player, step: value.step }
        : null;
    case 'chat':
      return hasFields(value, ['kind', 'msg']) && isIntIn(value.msg, 0, CHAT_IDS)
        ? { kind: 'chat', msg: value.msg }
        : null;
    case 'cmds': {
      if (!hasFields(value, ['kind', 'from', 'list'])) return null;
      const { from, list } = value;
      if (!isIntIn(from, 0, STEP_LIMIT)) return null;
      if (expectedFrom !== undefined && from !== expectedFrom) return null;
      const commands = parseCommands(list);
      if (commands === null || commands.length < 1) return null;
      if (from + commands.length > STEP_LIMIT) return null;
      return { kind: 'cmds', from, list: commands };
    }
    default:
      return null;
  }
}

/** A list of `{ player, <field> }` with distinct players and whole numbers, or null. */
function parsePlayerList<F extends string>(
  value: unknown,
  field: F,
): ({ player: number } & Record<F, number>)[] | null {
  if (!Array.isArray(value)) return null;
  const list: ({ player: number } & Record<F, number>)[] = [];
  for (const entry of value) {
    if (!isObject(entry) || !hasFields(entry, ['player', field])) return null;
    const { player, [field]: amount } = entry;
    if (!isPlayer(player) || !isIntIn(amount, 0, STEP_LIMIT)) return null;
    if (list.some((other) => other.player === player)) return null;
    list.push({ player, [field]: amount } as { player: number } & Record<F, number>);
  }
  return list;
}

/** The `wait` of a state message (specs/031-coop-wait-reconnect/contracts/peer-messages.md), or null. */
function parseWait(value: unknown): WaitData | null {
  if (!isObject(value) || !hasFields(value, ['cmds', 'pauses', 'gone', 'left'])) return null;
  const { cmds, left } = value;
  if (!Array.isArray(cmds) || cmds.length < 2 || cmds.length > MAX_PLAYERS) return null;
  const lists: InputCommand[][] = [];
  for (const entry of cmds) {
    const list = parseCommands(entry);
    if (list === null) return null;
    lists.push(list);
  }
  const pauses = parsePlayerList(value.pauses, 'step');
  const gone = parsePlayerList(value.gone, 'ms');
  if (pauses === null || gone === null) return null;
  if (!Array.isArray(left) || !left.every(isPlayer)) return null;
  if (new Set(left).size !== left.length) return null;
  return { cmds: lists, pauses, gone, left: [...left] };
}

/** A state message's data checked exactly (the state text itself is checked by `decodeState`). */
export function parseStateData(value: Fields): StateData | null {
  if (!hasFields(value, ['step', 'hash', 'state'], ['wait', 'present'])) return null;
  const { step, hash, state } = value;
  if (!isIntIn(step, 0, STEP_LIMIT) || !isIntIn(hash, 0, U32_LIMIT)) return null;
  if (typeof state !== 'string') return null;
  let data: StateData = { step, hash, state };
  if (Object.hasOwn(value, 'wait')) {
    const wait = parseWait(value.wait);
    if (wait === null) return null;
    data = { ...data, wait };
  }
  if (Object.hasOwn(value, 'present')) {
    if (!isPresentList(value.present, MAX_PLAYERS)) return null;
    data = { ...data, present: [...value.present] };
  }
  return data;
}

/** The rows of a `rooms` message checked exactly, or null. */
function parseRooms(value: unknown): ListedRoom[] | null {
  if (!Array.isArray(value) || value.length > MAX_LISTED) return null;
  const list: ListedRoom[] = [];
  for (const entry of value) {
    if (!isObject(entry) || !hasFields(entry, ['code', 'players'])) return null;
    const { code, players } = entry;
    if (!isRoomCode(code) || !isIntIn(players, 1, MAX_PLAYERS)) return null;
    if (list.some((other) => other.code === code)) return null;
    list.push({ code, players });
  }
  return list;
}

/**
 * A text frame from the relay checked exactly against contracts/relay-protocol.md, or null: at most
 * `MAX_MESSAGE_BYTES`, one JSON object of a known kind with exactly the expected fields; a `fwd`
 * carries a valid peer message (`expectedFrom` as in `parsePeerMessage`).
 */
export function parseRelayMessage(text: string, expectedFrom?: number): RelayMessage | null {
  if (text.length > MAX_STATE_BYTES) return null;
  const bytes = byteLength(text);
  if (bytes > MAX_STATE_BYTES) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  // Only a `state` message may be larger than 1 KB.
  if (bytes > MAX_MESSAGE_BYTES && value.kind !== 'state') return null;
  switch (value.kind) {
    case 'created': {
      if (!hasFields(value, ['kind', 'code', 'player'], ['open'])) return null;
      const { code, player, open } = value;
      if (!isRoomCode(code) || player !== 0) return null;
      if (open !== undefined && typeof open !== 'boolean') return null;
      return { kind: 'created', code, player, ...(open === undefined ? {} : { open }) };
    }
    case 'joined': {
      if (!hasFields(value, ['kind', 'code', 'player', 'present'], ['rejoin', 'open'])) {
        return null;
      }
      const { code, player, present, rejoin, open } = value;
      if (rejoin !== undefined && rejoin !== true) return null;
      if (open !== undefined && typeof open !== 'boolean') return null;
      // A rejoin may take any held seat (the host's too) while the host is away.
      if (!isRoomCode(code) || !isPlayer(player) || (player === 0 && rejoin !== true)) return null;
      if (!Array.isArray(present) || present.length < 2 || present.length > MAX_PLAYERS) {
        return null;
      }
      if (!present.every(isPlayer) || new Set(present).size !== present.length) return null;
      if (!present.includes(player) || (!present.includes(0) && rejoin !== true)) return null;
      return {
        kind: 'joined',
        code,
        player,
        present: [...(present as number[])],
        ...(rejoin === true ? { rejoin } : {}),
        ...(open === undefined ? {} : { open }),
      };
    }
    case 'rooms': {
      const list = hasFields(value, ['kind', 'list']) ? parseRooms(value.list) : null;
      return list === null ? null : { kind: 'rooms', list };
    }
    case 'open':
      return hasFields(value, ['kind', 'open']) && typeof value.open === 'boolean'
        ? { kind: 'open', open: value.open }
        : null;
    case 'state': {
      if (!hasFields(value, ['kind', 'data']) || !isObject(value.data)) return null;
      const data = parseStateData(value.data);
      return data === null ? null : { kind: 'state', data };
    }
    case 'returned': {
      if (!hasFields(value, ['kind', 'player'], ['namer']) || !isPlayer(value.player)) return null;
      const { player, namer } = value;
      if (namer === undefined) return { kind: 'returned', player };
      return isPlayer(namer) && namer !== player ? { kind: 'returned', player, namer } : null;
    }
    case 'arrived':
    case 'gone':
    case 'left':
      return hasFields(value, ['kind', 'player']) && isPlayer(value.player)
        ? { kind: value.kind, player: value.player }
        : null;
    case 'closed':
      return hasFields(value, ['kind']) ? { kind: 'closed' } : null;
    case 'alive':
      return hasFields(value, ['kind']) ? { kind: 'alive' } : null;
    case 'error':
      return hasFields(value, ['kind', 'reason']) &&
        typeof value.reason === 'string' &&
        RELAY_ERRORS.includes(value.reason)
        ? { kind: 'error', reason: value.reason as RelayError }
        : null;
    case 'fwd': {
      if (!hasFields(value, ['kind', 'from', 'data']) || !isPlayer(value.from)) return null;
      const data = parsePeerMessage(value.data, expectedFrom);
      return data === null ? null : { kind: 'fwd', from: value.from, data };
    }
    default:
      return null;
  }
}
