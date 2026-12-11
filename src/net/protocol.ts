import { MOVE_AXIS_MAX, OFFER_SIZE } from '../core/balance';
import { HERO_KINDS } from '../core/heroes';
import type { HeroKind, InputCommand, StartItem } from '../core/types';
import { parseBuild, TEST_BOSS_DUE } from '../debug/flags';

// The wire protocol of online co-op (specs/021-online-coop/contracts/relay-protocol.md). Every
// message the relay or the friend sends is parsed here with exact checks before anything reaches
// the session or the core (research.md R6): a message that does not match the contract exactly
// parses as null, and the caller ends the session as Connection lost.

/** Largest message in UTF-8 bytes (data-model.md `Message.text`). */
export const MAX_MESSAGE_BYTES = 1024;
/** Most commands in one `cmds` batch (data-model.md `Batch.list`). */
export const MAX_BATCH = 64;
/** Ticks between two hash messages (research.md R7). */
export const HASH_INTERVAL = 60;
/** Longest game version string (data-model.md `Room.version`). */
export const MAX_VERSION_LENGTH = 32;
/** Letters of a room code: A to Z without I and O (data-model.md `Room.code`). */
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const STEP_LIMIT = 2 ** 31;
const U32_LIMIT = 2 ** 32;
const CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;

/** What both browsers create a co-op run from (data-model.md "RunSetup"); index = player id. */
export interface RunSetup {
  readonly seed: number;
  readonly heroes: readonly [HeroKind, HeroKind];
  readonly build: readonly StartItem[];
  readonly firstBossDue?: number;
  readonly invulnerable: boolean;
}

/** Browser ↔ browser messages, carried inside the relay's `fwd`. */
export type PeerMessage =
  | { readonly kind: 'pick'; readonly hero: HeroKind }
  | { readonly kind: 'start'; readonly setup: RunSetup }
  | { readonly kind: 'back' }
  | { readonly kind: 'cmds'; readonly from: number; readonly list: readonly InputCommand[] }
  | { readonly kind: 'pause'; readonly step: number }
  | { readonly kind: 'resume' }
  | { readonly kind: 'hash'; readonly tick: number; readonly hash: number };

/** Browser → relay messages. */
export type ClientMessage =
  | { readonly kind: 'create'; readonly version: string }
  | { readonly kind: 'join'; readonly code: string; readonly version: string }
  | { readonly kind: 'leave' }
  | { readonly kind: 'fwd'; readonly data: PeerMessage };

/** Reasons of a relay `error`. */
export type RelayError = 'notFound' | 'full' | 'version' | 'tooLarge' | 'bad';

/** Relay → browser messages. */
export type RelayMessage =
  | { readonly kind: 'created'; readonly code: string }
  | { readonly kind: 'joined'; readonly code: string; readonly player: 1 }
  | { readonly kind: 'left' }
  | { readonly kind: 'closed' }
  | { readonly kind: 'fwd'; readonly data: PeerMessage }
  | { readonly kind: 'error'; readonly reason: RelayError };

const RELAY_ERRORS: readonly string[] = ['notFound', 'full', 'version', 'tooLarge', 'bad'];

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
}

function commandToWire(command: InputCommand): WireCommand {
  const wire: WireCommand = { x: command.moveX, y: command.moveY };
  if (command.choice !== undefined) wire.c = command.choice;
  if (command.giveUp === true) wire.g = 1;
  if (command.autoBreather === true) wire.a = 1;
  return wire;
}

function peerToWire(message: PeerMessage): Record<string, unknown> {
  switch (message.kind) {
    case 'start': {
      const { seed, heroes, build, firstBossDue, invulnerable } = message.setup;
      const wire: Record<string, unknown> = {
        kind: 'start',
        seed,
        heroes,
        build: build.map(({ item, level }) => ({ item, level })),
        invulnerable,
      };
      if (firstBossDue !== undefined) wire.firstBossDue = firstBossDue;
      return wire;
    }
    case 'cmds':
      return { kind: 'cmds', from: message.from, list: message.list.map(commandToWire) };
    default:
      return { ...message };
  }
}

/** The text frame of a message the browser sends to the relay. */
export function encode(message: ClientMessage): string {
  if (message.kind === 'fwd')
    return JSON.stringify({ kind: 'fwd', data: peerToWire(message.data) });
  return JSON.stringify(message);
}

/** The text frame of a relay message (what the relay sends; used by tests and the harness). */
export function encodeRelay(message: RelayMessage): string {
  if (message.kind === 'fwd')
    return JSON.stringify({ kind: 'fwd', data: peerToWire(message.data) });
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
  if (!isObject(value) || !hasFields(value, ['x', 'y'], ['c', 'g', 'a'])) return null;
  const { x, y, c, g, a } = value;
  if (!isIntIn(x, -MOVE_AXIS_MAX, MOVE_AXIS_MAX + 1)) return null;
  if (!isIntIn(y, -MOVE_AXIS_MAX, MOVE_AXIS_MAX + 1)) return null;
  if (x * x + y * y > MOVE_AXIS_MAX * MOVE_AXIS_MAX) return null;
  if (c !== undefined && !isIntIn(c, 0, OFFER_SIZE)) return null;
  if (g !== undefined && g !== 1) return null;
  if (a !== undefined && a !== 1) return null;
  // `+ 0` turns a -0 into 0, so both browsers step exactly the same values.
  const command: { -readonly [K in keyof InputCommand]: InputCommand[K] } = {
    moveX: x + 0,
    moveY: y + 0,
  };
  if (c !== undefined) command.choice = c;
  if (g === 1) command.giveUp = true;
  if (a === 1) command.autoBreather = true;
  return command;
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

function parseSetup(value: Fields): RunSetup | null {
  const required = ['kind', 'seed', 'heroes', 'build', 'invulnerable'];
  if (!hasFields(value, required, ['firstBossDue'])) return null;
  const { seed, heroes, firstBossDue, invulnerable } = value;
  if (!isIntIn(seed, 0, U32_LIMIT)) return null;
  if (!Array.isArray(heroes) || heroes.length !== 2) return null;
  const [host, guest] = heroes as unknown[];
  if (!isHero(host) || !isHero(guest)) return null;
  const build = parseBuildList(value.build);
  if (build === null) return null;
  if (firstBossDue !== undefined && firstBossDue !== TEST_BOSS_DUE) return null;
  if (typeof invulnerable !== 'boolean') return null;
  const setup: RunSetup = { seed, heroes: [host, guest], build, invulnerable };
  return firstBossDue === undefined ? setup : { ...setup, firstBossDue: TEST_BOSS_DUE };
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
    case 'cmds': {
      if (!hasFields(value, ['kind', 'from', 'list'])) return null;
      const { from, list } = value;
      if (!isIntIn(from, 0, STEP_LIMIT)) return null;
      if (expectedFrom !== undefined && from !== expectedFrom) return null;
      if (!Array.isArray(list) || list.length < 1 || list.length > MAX_BATCH) return null;
      if (from + list.length > STEP_LIMIT) return null;
      const commands: InputCommand[] = [];
      for (const entry of list) {
        const command = parseCommand(entry);
        if (command === null) return null;
        commands.push(command);
      }
      return { kind: 'cmds', from, list: commands };
    }
    default:
      return null;
  }
}

/**
 * A text frame from the relay checked exactly against contracts/relay-protocol.md, or null: at most
 * `MAX_MESSAGE_BYTES`, one JSON object of a known kind with exactly the expected fields; a `fwd`
 * carries a valid peer message (`expectedFrom` as in `parsePeerMessage`).
 */
export function parseRelayMessage(text: string, expectedFrom?: number): RelayMessage | null {
  if (text.length > MAX_MESSAGE_BYTES || byteLength(text) > MAX_MESSAGE_BYTES) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  switch (value.kind) {
    case 'created':
      return hasFields(value, ['kind', 'code']) && isRoomCode(value.code)
        ? { kind: 'created', code: value.code }
        : null;
    case 'joined':
      return hasFields(value, ['kind', 'code', 'player']) &&
        isRoomCode(value.code) &&
        value.player === 1
        ? { kind: 'joined', code: value.code, player: 1 }
        : null;
    case 'left':
      return hasFields(value, ['kind']) ? { kind: 'left' } : null;
    case 'closed':
      return hasFields(value, ['kind']) ? { kind: 'closed' } : null;
    case 'error':
      return hasFields(value, ['kind', 'reason']) &&
        typeof value.reason === 'string' &&
        RELAY_ERRORS.includes(value.reason)
        ? { kind: 'error', reason: value.reason as RelayError }
        : null;
    case 'fwd': {
      if (!hasFields(value, ['kind', 'data'])) return null;
      const data = parsePeerMessage(value.data, expectedFrom);
      return data === null ? null : { kind: 'fwd', data };
    }
    default:
      return null;
  }
}
