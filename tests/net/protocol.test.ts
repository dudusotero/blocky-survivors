import { describe, expect, it } from 'vitest';
import {
  encode,
  encodeRelay,
  parsePeerMessage,
  parseRelayMessage,
  type PeerMessage,
  type RelayMessage,
  type StateData,
} from '../../src/net/protocol';

// specs/021-online-coop/contracts/relay-protocol.md and research.md R6, with the changes of
// specs/022-coop-revive-four/contracts/relay-protocol.md (four players, `fwd.from`, `down`).

const PEER: readonly PeerMessage[] = [
  { kind: 'pick', hero: 'orbit' },
  {
    kind: 'start',
    setup: {
      seed: 4294967295,
      heroes: ['dash', 'brick'],
      build: [],
      invulnerable: false,
      down: [],
      present: [0, 1],
    },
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
      firstBossKind: 'glyph',
      firstBossRound: 2,
      invulnerable: true,
      down: [1],
      present: [0, 1],
    },
  },
  {
    kind: 'start',
    setup: {
      seed: 7,
      heroes: ['dash', 'brick', 'orbit', 'dash'],
      build: [],
      invulnerable: false,
      down: [3, 0, 2],
      present: [0, 2, 3],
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
      { moveX: 127, moveY: 0, skill: true },
    ],
  },
  { kind: 'pause', step: 0 },
  { kind: 'resume' },
  { kind: 'hash', tick: 120, hash: 4294967295 },
  { kind: 'rejoinAt', player: 3, step: 1266 },
  { kind: 'chat', msg: 0 },
  { kind: 'chat', msg: 7 },
];

const RELAY: readonly RelayMessage[] = [
  { kind: 'created', code: 'ABCD', player: 0 },
  { kind: 'joined', code: 'ZYXW', player: 1, present: [0, 1] },
  { kind: 'joined', code: 'ZYXW', player: 3, present: [0, 2, 3] },
  { kind: 'joined', code: 'ZYXW', player: 0, present: [0, 2], rejoin: true },
  { kind: 'joined', code: 'ZYXW', player: 3, present: [1, 3], rejoin: true },
  { kind: 'arrived', player: 2 },
  { kind: 'returned', player: 2 },
  { kind: 'state', data: { step: 60, hash: 4294967295, state: '{"tick":0}' } },
  { kind: 'gone', player: 3 },
  { kind: 'left', player: 1 },
  { kind: 'closed' },
  { kind: 'alive' },
  { kind: 'error', reason: 'started' },
  { kind: 'error', reason: 'ended' },
  { kind: 'error', reason: 'notFound' },
  { kind: 'error', reason: 'full' },
  { kind: 'error', reason: 'version' },
  { kind: 'error', reason: 'tooLarge' },
  { kind: 'error', reason: 'bad' },
];

/** The relay forwards a `fwd` frame unchanged in content: what the friend's browser parses. */
function relayed(message: PeerMessage): string {
  const sent = JSON.parse(encode({ kind: 'fwd', data: message })) as { data: unknown };
  return JSON.stringify({ kind: 'fwd', from: 2, data: sent.data });
}

/** A `fwd` frame from player 1 holding `data` as written. */
function fwd(data: unknown, from: unknown = 1): string {
  return JSON.stringify({ kind: 'fwd', from, data });
}

describe('round trips', () => {
  it.each(PEER.map((message) => [message.kind, message] as const))('peer %s', (_kind, message) => {
    expect(parseRelayMessage(relayed(message))).toEqual({ kind: 'fwd', from: 2, data: message });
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
    expect(JSON.parse(encode({ kind: 'join', code: 'ABCD', version: '1', seat: 2 }))).toEqual({
      kind: 'join',
      code: 'ABCD',
      version: '1',
      seat: 2,
    });
    expect(JSON.parse(encode({ kind: 'leave' }))).toEqual({ kind: 'leave' });
    for (const kind of ['begin', 'over', 'alive'] as const) {
      expect(JSON.parse(encode({ kind }))).toEqual({ kind });
    }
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

  it('writes a skill press as s: 1 and a command without one as before (specs/029-hero-skills)', () => {
    const text = encode({
      kind: 'fwd',
      data: {
        kind: 'cmds',
        from: 3,
        list: [
          { moveX: 127, moveY: 0, skill: true },
          { moveX: 127, moveY: 0 },
        ],
      },
    });
    expect(text).toContain('"list":[{"x":127,"y":0,"s":1},{"x":127,"y":0}]');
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
    expect(parseRelayMessage(relayed(message))).toEqual({ kind: 'fwd', from: 2, data: message });
  });

  it('turns -0 axes into 0', () => {
    const parsed = parseRelayMessage(
      '{"kind":"fwd","from":1,"data":{"kind":"cmds","from":0,"list":[{"x":-0,"y":0}]}}',
    );
    expect(
      parsed?.kind === 'fwd' &&
        parsed.data.kind === 'cmds' &&
        Object.is(parsed.data.list[0]!.moveX, 0),
    ).toBe(true);
  });
});

describe('chat (specs/027-coop-quick-chat T002)', () => {
  it.each([0, 1, 2, 3, 4, 5, 6, 7])('accepts preset id %i and encodes it inside fwd', (msg) => {
    expect(encode({ kind: 'fwd', data: { kind: 'chat', msg } })).toBe(
      `{"kind":"fwd","data":{"kind":"chat","msg":${msg}}}`,
    );
    expect(parsePeerMessage({ kind: 'chat', msg })).toEqual({ kind: 'chat', msg });
    expect(parseRelayMessage(fwd({ kind: 'chat', msg }))).toEqual({
      kind: 'fwd',
      from: 1,
      data: { kind: 'chat', msg },
    });
  });

  it.each([
    ['id 8', { kind: 'chat', msg: 8 }],
    ['id -1', { kind: 'chat', msg: -1 }],
    ['id 1.5', { kind: 'chat', msg: 1.5 }],
    ['a string id', { kind: 'chat', msg: '1' }],
    ['a missing msg', { kind: 'chat' }],
    ['an extra field', { kind: 'chat', msg: 1, text: 'hi' }],
  ])('refuses %s', (_name, data) => {
    expect(parsePeerMessage(data)).toBeNull();
    expect(parseRelayMessage(fwd(data))).toBeNull();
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
    ['an extra relay field', '{"kind":"left","player":1,"why":"x"}'],
    ['a missing relay field', '{"kind":"created","player":0}'],
    ['a bad code', '{"kind":"created","code":"ABIO","player":0}'],
    ['a joined player 0', '{"kind":"joined","code":"ABCD","player":0,"present":[0,1]}'],
    ['a joined player 4', '{"kind":"joined","code":"ABCD","player":4,"present":[0,4]}'],
    ['a joined player not present', '{"kind":"joined","code":"ABCD","player":2,"present":[0,1]}'],
    [
      'a present list without the host',
      '{"kind":"joined","code":"ABCD","player":1,"present":[1,2]}',
    ],
    ['a repeated present id', '{"kind":"joined","code":"ABCD","player":1,"present":[0,1,1]}'],
    ['a left without a player', '{"kind":"left"}'],
    ['a gone player out of range', '{"kind":"gone","player":4}'],
    ['a fwd without from', JSON.stringify({ kind: 'fwd', data: { kind: 'back' } })],
    ['a fwd from out of range', fwd({ kind: 'back' }, 4)],
    ['a fwd from a string', fwd({ kind: 'back' }, '1')],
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
    ['a skill press as 0', cmd({ x: 0, y: 0, s: 0 })],
    ['a skill press as a boolean', cmd({ x: 0, y: 0, s: true })],
    ['a skill press as a string', cmd({ x: 0, y: 0, s: '1' })],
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
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'x'],
        build: [],
        invulnerable: false,
        down: [],
      }),
    ],
    [
      'one hero in start',
      fwd({ kind: 'start', seed: 1, heroes: ['dash'], build: [], invulnerable: false, down: [] }),
    ],
    [
      'a seed over 32 bits',
      fwd({
        kind: 'start',
        seed: 2 ** 32,
        heroes: ['dash', 'dash'],
        build: [],
        invulnerable: false,
        down: [],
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
        down: [],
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
        down: [],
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
        down: [],
      }),
    ],
    [
      'an unknown first boss kind',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [],
        firstBossDue: 600,
        firstBossKind: 'hammer',
        firstBossRound: 1,
        invulnerable: false,
        down: [],
        present: [0, 1],
      }),
    ],
    [
      'a first boss round of 10',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [],
        firstBossDue: 600,
        firstBossKind: 'streak',
        firstBossRound: 10,
        invulnerable: false,
        down: [],
        present: [0, 1],
      }),
    ],
    [
      'a firstBossDue without its kind and round',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [],
        firstBossDue: 600,
        invulnerable: false,
        down: [],
        present: [0, 1],
      }),
    ],
    [
      'five heroes in start',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash', 'dash', 'dash', 'dash'],
        build: [],
        invulnerable: false,
        down: [],
      }),
    ],
    [
      'a start without down',
      fwd({ kind: 'start', seed: 1, heroes: ['dash', 'dash'], build: [], invulnerable: false }),
    ],
    [
      'a down listing every player',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [],
        invulnerable: false,
        down: [0, 1],
      }),
    ],
    [
      'a down id outside the run',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash', 'dash'],
        build: [],
        invulnerable: false,
        down: [3],
      }),
    ],
    [
      'a repeated down id',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash', 'dash'],
        build: [],
        invulnerable: false,
        down: [1, 1],
      }),
    ],
    [
      'a non-boolean invulnerable',
      fwd({
        kind: 'start',
        seed: 1,
        heroes: ['dash', 'dash'],
        build: [],
        invulnerable: 1,
        down: [],
      }),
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

  it('accepts a state message up to 256 KB and nothing else over 1 KB', () => {
    const frame = (bytes: number) => {
      const text = JSON.stringify({ kind: 'state', data: { step: 1, hash: 2, state: '' } });
      return text.replace('"state":""', `"state":"${'x'.repeat(bytes - text.length)}"`);
    };
    expect(frame(262144).length).toBe(262144);
    expect(parseRelayMessage(frame(262144))).not.toBeNull();
    expect(parseRelayMessage(frame(262145))).toBeNull();
    const big = JSON.stringify({ kind: 'returned', player: 1, pad: 'x'.repeat(2000) });
    expect(parseRelayMessage(big)).toBeNull();
  });

  it('rejects malformed rejoin messages', () => {
    const bad = [
      { kind: 'joined', code: 'ABCD', player: 0, present: [0, 1] },
      { kind: 'joined', code: 'ABCD', player: 2, present: [1, 2] },
      { kind: 'joined', code: 'ABCD', player: 2, present: [0, 2], rejoin: false },
      { kind: 'returned', player: 4 },
      { kind: 'state', data: { step: -1, hash: 0, state: '' } },
      { kind: 'state', data: { step: 0, hash: 2 ** 32, state: '' } },
      { kind: 'state', data: { step: 0, hash: 0, state: 5 } },
      { kind: 'state', data: { step: 0, hash: 0, state: '', extra: 1 } },
    ];
    for (const message of bad) expect(parseRelayMessage(JSON.stringify(message))).toBeNull();
    expect(parsePeerMessage({ kind: 'rejoinAt', player: 4, step: 0 })).toBeNull();
    expect(parsePeerMessage({ kind: 'rejoinAt', player: 1, step: 2 ** 31 })).toBeNull();
    expect(parsePeerMessage({ kind: 'rejoinAt', player: 1 })).toBeNull();
  });

  it('encodes a state message to the relay', () => {
    const data = { step: 66, hash: 9, state: '{}' };
    expect(JSON.parse(encode({ kind: 'state', to: 2, data }))).toEqual({
      kind: 'state',
      to: 2,
      data,
    });
  });
});

describe('the wait of a state message (specs/031-coop-wait-reconnect/contracts/peer-messages.md)', () => {
  const still = { x: 0, y: 0 };
  const wait = {
    cmds: [[], [still], []],
    pauses: [{ player: 1, step: 75 }],
    gone: [{ player: 2, ms: 1500 }],
    left: [0],
  };

  function parsed(value: unknown) {
    const data = { step: 60, hash: 9, state: '{}', wait: value };
    return parseRelayMessage(JSON.stringify({ kind: 'state', data }));
  }

  it('makes a round trip with a give-up and a skill among the commands', () => {
    const data: StateData = {
      step: 60,
      hash: 9,
      state: '{}',
      wait: {
        cmds: [
          [],
          [
            { moveX: 127, moveY: -127 },
            { moveX: 1, moveY: 0, choice: 2, autoBreather: true },
            { moveX: 0, moveY: 5, skill: true },
            { moveX: 0, moveY: 0, giveUp: true },
          ],
        ],
        pauses: [{ player: 1, step: 64 }],
        gone: [{ player: 0, ms: 0 }],
        left: [],
      },
    };
    const sent = JSON.parse(encode({ kind: 'state', to: 0, data })) as { data: unknown };
    expect(sent.data).toMatchObject({ wait: { cmds: [[], [{ x: 127, y: -127 }, {}, {}, {}]] } });
    const relayedState = JSON.stringify({ kind: 'state', data: sent.data });
    expect(parseRelayMessage(relayedState)).toEqual({ kind: 'state', data });
    expect(encodeRelay({ kind: 'state', data })).toBe(relayedState);
  });

  it('leaves a state without it as before', () => {
    const data = { step: 60, hash: 9, state: '{}' };
    const message = parseRelayMessage(JSON.stringify({ kind: 'state', data }));
    expect(message).toEqual({ kind: 'state', data });
    expect(message?.kind === 'state' && 'wait' in message.data).toBe(false);
  });

  it.each([
    ['not an object', null],
    ['a missing field', { cmds: wait.cmds, pauses: [], gone: [] }],
    ['another field', { ...wait, extra: 1 }],
    ['one list', { ...wait, cmds: [[]] }],
    ['five lists', { ...wait, cmds: [[], [], [], [], []] }],
    ['a list of 65 commands', { ...wait, cmds: [[], Array.from({ length: 65 }, () => still)] }],
    ['a bad command', { ...wait, cmds: [[], [{ x: 128, y: 0 }]] }],
    ['a pause by player 4', { ...wait, pauses: [{ player: 4, step: 0 }] }],
    ['two pauses of one player', { ...wait, pauses: [wait.pauses[0], wait.pauses[0]] }],
    ['a pause at a step past the limit', { ...wait, pauses: [{ player: 1, step: 2 ** 31 }] }],
    ['a pause with another field', { ...wait, pauses: [{ player: 1, step: 0, ms: 0 }] }],
    ['a gone player 4', { ...wait, gone: [{ player: 4, ms: 0 }] }],
    ['a player gone twice', { ...wait, gone: [wait.gone[0], wait.gone[0]] }],
    ['a fraction of a ms', { ...wait, gone: [{ player: 2, ms: 0.5 }] }],
    ['a negative ms', { ...wait, gone: [{ player: 2, ms: -1 }] }],
    ['a left player 4', { ...wait, left: [4] }],
    ['a player left twice', { ...wait, left: [0, 0] }],
  ])('refuses %s', (_rule, value) => {
    expect(parsed(wait)).not.toBeNull();
    expect(parsed(value)).toBeNull();
  });
});
