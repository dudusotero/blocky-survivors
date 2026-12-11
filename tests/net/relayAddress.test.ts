import { describe, expect, it } from 'vitest';
import { relayAddress } from '../../src/net/relayAddress';

// specs/021-online-coop research.md R11.

describe('relayAddress', () => {
  it('uses the configured value first', () => {
    expect(relayAddress('wss://relay.example', 'localhost')).toBe('wss://relay.example');
    expect(relayAddress('wss://relay.example', 'blocky.example')).toBe('wss://relay.example');
  });

  it('uses the local relay on localhost and 127.0.0.1', () => {
    expect(relayAddress(undefined, 'localhost')).toBe('ws://localhost:8787');
    expect(relayAddress('', '127.0.0.1')).toBe('ws://localhost:8787');
  });

  it('gives null on any other host', () => {
    expect(relayAddress(undefined, 'blocky-survivors.workers.dev')).toBeNull();
    expect(relayAddress('', '192.168.0.2')).toBeNull();
    expect(relayAddress(undefined, '')).toBeNull();
  });
});
