import { describe, expect, it } from 'vitest';
import {
  encode,
  encodeRelay,
  parsePeerMessage,
  parseRelayMessage,
  type PeerMessage,
  type RelayMessage,
} from '../../src/net/protocol';

// specs/021-online-coop/contracts/relay-protocol.md and research.md R6.

const PEER: readonly PeerMessage[] = [
  { kind: 'pick', hero: 'orbit' },
  {
    kind: 'start',
    setup: { seed: 4294967295, heroes: ['dash', 'brick'], build: [], invulnerable: false },
  },
  {
    kind: 'start',
    setup: {
      seed: 0,
      heroes: ['orbit', 'orbit'],
      build: [
        { item: 'pulse', level: 8 },
        { item: 'spareParts', level: 2 },
      ],
      firstBossDue: 600,
      invulnerable: true,
    },
  },
  { kind: 'back' },
  {
    kind: 'cmds',
    from: 6,
    list: [
      { moveX: 0, moveY: 0 },
      { moveX: -127, moveY: 0, choice: 2, autoBreather: true },
      { moveX: 90, moveY: -89, giveUp: true },
    ],
  },
  { kind: 'pause', step: 0 },
  { kind: 'resume' },
  { kind: 'hash', tick: 120, hash: 4294967295 },
];

const RELAY: readonly RelayMessage[] = [
  { kind: 'created', code: 'ABCD' },
  { kind: 'joined', code: 'ZYXW', player: 1 },
  { kind: 'left' },
  { kind: 'closed' },
  { kind: 'error', reason: 'notFound' },
  { kind: 'error', reason: 'full' },
  { kind: 'error', reason: 'version' },
  { kind: 'error', reason: 'tooLarge' },
  { kind: 'error', reason: 'bad' },
];

/** The relay forwards a `fwd` frame unchanged in content: what the friend's browser parses. */
function relayed(message: PeerMessage): string {
  const sent = JSON.parse(encode({ kind: 'fwd', data: message })) as { data: unknown };
  return JSON.stringify({ kind: 'fwd', data: sent.data });
}

/** A `fwd` frame holding `data` as written. */
function fwd(data: unknown): string {
  return JSON.stringify({ kind: 'fwd', data });
}

describe('round trips', () => {
  it.each(PEER.map((message) => [message.kind, message] as const))('peer %s', (_kind, message) => {
    expect(parseRelayMessage(relayed(message))).toEqual({ kind: 'fwd', data: message });
  });

  it.each(RELAY.map((message) => [message.kind, message] as const))(
    'relay %s',
    (_kind, message) => {
      expect(parseRelayMessage(encodeRelay(message))).toEqual(message);
    },
  );

  it('encodes browser → relay messages per the contract', () => {
    expect(JSON.parse(encode({ kind: 'create', version: '0.17.0' }))).toEqual({
      kind: 'create',
      version: '0.17.0',
    });
    expect(JSON.parse(encode({ kind: 'join', code: 'ABCD', version: '1' }))).toEqual({
      kind: 'join',
      code: 'ABCD',
      version: '1',
    });
    expect(JSON.parse(encode({ kind: 'leave' }))).toEqual({ kind: 'leave' });
    const cmds = JSON.parse(
      encode({
        kind: 'fwd',
        data: { kind: 'cmds', from: 3, list: [{ moveX: 1, moveY: 2, choice: 0, giveUp: true }] },
      }),
    );
    expect(cmds).toEqual({
      kind: 'fwd',
      data: { kind: 'cmds', from: 3, list: [{ x: 1, y: 2, c: 0, g: 1 }] },
    });
  });

  it('keeps a diagonal keyboard command at 127 on both axes', () => {
    const message: PeerMessage = {
      kind: 'cmds',
      from: 0,
      list: [
        { moveX: 127, moveY: 127 },
        { moveX: -127, moveY: 127 },
      ],
    };
    expect(parseRelayMessage(relayed(message))).toEqual({ kind: 'fwd', data: message });
  });

  it('turns -0 axes into 0', () => {
    const parsed = parseRelayMessage(
      '{"kind":"fwd","data":{"kind":"cmds","from":0,"list":[{"x":-0,"y":0}]}}',
    );
    expect(
      parsed?.kind === 'fwd' &&
        parsed.data.kind === 'cmds' &&
        Object.is(parsed.data.list[0]!.moveX, 0),
    ).toBe(true);
  });
});

describe('rejections', () => {
  const cmd = (command: unknown, extra: Record<string, unknown> = {}) =>
    fwd({ kind: 'cmds', from: 0, list: [command], ...extra });

  it.each([
    ['not JSON', '{kind'],
    ['an array', '[]'],
    ['an unknown relay kind', '{"kind":"hello"}'],
    ['an unknown peer kind', fwd({ kind: 'teleport' })],
    ['an extra relay field', '{"kind":"left","why":"x"}'],
    ['a missing relay field', '{"kind":"created"}'],
    ['a bad code', '{"kind":"created","code":"ABIO"}'],
    ['a joined player other than 1', '{"kind":"joined","code":"ABCD","player":0}'],
    ['an unknown error reason', '{"kind":"error","reason":"nope"}'],
    ['an extra peer field', fwd({ kind: 'back', x: 1 })],
    ['a missing peer field', fwd({ kind: 'pause' })],
    ['a string axis', cmd({ x: '1', y: 0 })],
    ['a fractional axis', cmd({ x: 0.5, y: 0 })],
    ['an out-of-range axis', cmd({ x: 128, y: 0 })],
    ['a missing axis', cmd({ x: 0 })],
    ['an extra command field', cmd({ x: 0, y: 0, z: 1 })],
    ['choice 3', cmd({ x: 0, y: 0, c: 3 })],
    ['choice -1', cmd({ x: 0, y: 0, c: -1 })],
    ['giveUp false', cmd({ x: 0, y: 0, g: false })],
    ['giveUp 0', cmd({ x: 0, y: 0, g: 0 })],
    ['autoBreather true as a boolean', cmd({ x: 0, y: 0, a: true })],
    ['an empty batch', fwd({ kind: 'cmds', from: 0, list: [] })],
    [
      'a 65-command batch',
      fwd({ kind: 'cmds', from: 0, list: Array.from({ length: 65 }, () => ({ x: 0, y: 0 })) }),
    ],
    ['a negative from', fwd({ kind: 'cmds', from: -1, list: [{ x: 0, y: 0 }] })],
    ['a hash tick not a multiple of 60', fwd({ kind: 'hash', tick: 61, hash: 1 })],
    ['a hash tick 0', fwd({ kind: 'hash', tick: 0, hash: 1 })],
    ['a hash over 32 bits', fwd({ kind: 'hash', tick: 60, hash: 2 ** 32 })],
    ['an unknown hero pick', fwd({ kind: 'pick', hero: 'wizard' })],
    [
      'an unknown hero in start',
      fwd({ kind: 'start', seed: 1, heroes: ['dash', 'x'], build: [], invulnerable: false }),
    ],
    [
      'one hero in start',
      fwd({ kind: 'start', seed: 1, heroes: ['dash'], build: [], invulnerable: false }),
    ],
    [
      'a seed over 32 bits',
      fwd({
        kind: 'start',
        seed: 2 ** 32,
        heroes: ['dash', 'dash'],
        build: [],
        invulnerable: false,
      }),
    ],
    [
      'a build that parseBuild changes (repeated item)',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [
          { item: 'pulse', level: 1 },
          { item: 'pulse', level: 2 },
        ],
        invulnerable: false,
      }),
    ],
    [
      'a build level above the top',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [{ item: 'pulse', level: 99 }],
        invulnerable: false,
      }),
    ],
    [
      'a firstBossDue other than 600',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [],
        firstBossDue: 60,
        invulnerable: false,
      }),
    ],
    [
      'a non-boolean invulnerable',
      fwd({ kind: 'start', seed: 1, heroes: ['dash', 'dash'], build: [], invulnerable: 1 }),
    ],
  ])('%s', (_name, text) => {
    expect(parseRelayMessage(text)).toBeNull();
  });

  it('rejects a batch that does not start at the expected step', () => {
    const text = fwd({ kind: 'cmds', from: 7, list: [{ x: 0, y: 0 }] });
    expect(parseRelayMessage(text, 7)).not.toBeNull();
    expect(parseRelayMessage(text, 6)).toBeNull();
    expect(parseRelayMessage(text, 8)).toBeNull();
    expect(parsePeerMessage({ kind: 'cmds', from: 5, list: [{ x: 0, y: 0 }] }, 6)).toBeNull();
  });

  it('rejects text over 1024 bytes', () => {
    const base = { kind: 'pick', hero: 'dash' };
    const padded = (bytes: number) => {
      const text = fwd(base);
      return text.slice(0, -1) + ' '.repeat(bytes - text.length) + '}';
    };
    expect(padded(1024).length).toBe(1024);
    expect(parseRelayMessage(padded(1024))).not.toBeNull();
    expect(parseRelayMessage(padded(1025))).toBeNull();
  });
});
