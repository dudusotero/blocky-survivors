import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSoundPlayer } from '../../src/audio/player';

/** An audio context with only what `unlock` touches. */
class FakeContext {
  readonly state = 'running';
  readonly currentTime = 0;
  readonly destination = {};
  createGain(): object {
    return { gain: { value: 0 }, connect: () => undefined };
  }
}

class BrokenContext {
  constructor() {
    throw new Error('no audio device');
  }
}

describe('SoundPlayer.usable (specs/032-opening-sound data-model.md)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is false when the browser has no audio context', () => {
    vi.stubGlobal('window', {});
    const player = createSoundPlayer();
    expect(player.usable()).toBe(false);
    player.unlock();
    expect(player.usable()).toBe(false);
  });

  it('is true until creating the context throws', () => {
    vi.stubGlobal('window', { AudioContext: BrokenContext });
    const player = createSoundPlayer();
    expect(player.usable()).toBe(true);
    player.unlock();
    expect(player.ready).toBe(false);
    expect(player.usable()).toBe(false);
  });

  it('is true before the first input and with a context', () => {
    vi.stubGlobal('window', { AudioContext: FakeContext });
    const player = createSoundPlayer();
    expect(player.usable()).toBe(true);
    player.unlock();
    expect(player.ready).toBe(true);
    expect(player.usable()).toBe(true);
  });
});
