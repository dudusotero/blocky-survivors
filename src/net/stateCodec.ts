import type { RunState } from '../core/types';

// The run state as text, for the state message of a rejoin (specs/022-coop-revive-four research.md
// R9, data-model.md `StateData.state`). JSON keeps the key order of the run state, whose one optional
// field (a player's `skill`, specs/029-hero-skills research.md R3) is either absent or set, never
// undefined, so a decoded copy hashes like the original; numbers JSON cannot write (-0, NaN,
// ±Infinity) travel as marked strings, so the copy is the same value for value.
// No core string starts with U+0000, so the markers cannot clash with game data.

const MARK = '\u0000';
const NEG_ZERO = `${MARK}-0`;
const NAN = `${MARK}NaN`;
const POS_INF = `${MARK}+Inf`;
const NEG_INF = `${MARK}-Inf`;

function replacer(_key: string, value: unknown): unknown {
  if (typeof value !== 'number') return value;
  if (Object.is(value, -0)) return NEG_ZERO;
  if (Number.isNaN(value)) return NAN;
  if (value === Infinity) return POS_INF;
  if (value === -Infinity) return NEG_INF;
  return value;
}

function reviver(_key: string, value: unknown): unknown {
  if (typeof value !== 'string' || !value.startsWith(MARK)) return value;
  switch (value) {
    case NEG_ZERO:
      return -0;
    case NAN:
      return NaN;
    case POS_INF:
      return Infinity;
    case NEG_INF:
      return -Infinity;
    default:
      throw new Error('unknown marker');
  }
}

/** The run state as text. */
export function encodeState(state: RunState): string {
  return JSON.stringify(state, replacer);
}

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * The run state of `text`, or null when it does not parse or its top-level structure is wrong
 * (tick, phase, players by id, the entity lists, the random state). With `players`, the run must
 * have exactly that many players.
 */
export function decodeState(text: string, players?: number): RunState | null {
  let value: unknown;
  try {
    value = JSON.parse(text, reviver);
  } catch {
    return null;
  }
  if (!isObject(value)) return null;
  if (!isInt(value.tick) || typeof value.phase !== 'string') return null;
  const list = value.players;
  if (!Array.isArray(list) || list.length < 1) return null;
  if (players !== undefined && list.length !== players) return null;
  if (!list.every((player, id) => isObject(player) && player.id === id)) return null;
  for (const key of [
    'enemies',
    'bolts',
    'gems',
    'bosses',
    'warnings',
    'burns',
    'chests',
    'events',
  ]) {
    if (!Array.isArray(value[key])) return null;
  }
  const rng = value.rng;
  if (!isObject(rng) || !isInt(rng.state) || rng.state >= 2 ** 32) return null;
  return value as unknown as RunState;
}
