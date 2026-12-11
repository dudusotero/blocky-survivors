import { describe, expect, it } from 'vitest';
import { createThemeLoader, openingTime, type DecodeBytes } from '../../src/audio/theme';

/** Lets every settled promise run its callbacks. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const fakeBuffer = { duration: 29.124 } as AudioBuffer;

describe('opening theme loader (specs/025-title-opening research.md R8)', () => {
  it('fetches the theme once for two loads', async () => {
    const urls: string[] = [];
    const loader = createThemeLoader(
      (url) => {
        urls.push(url);
        return Promise.resolve(new ArrayBuffer(8));
      },
      () => null,
    );
    expect(loader.state()).toBe('idle');
    loader.load('theme.mp3');
    loader.load('theme.mp3');
    expect(loader.state()).toBe('fetching');
    await settle();
    loader.load('theme.mp3');
    expect(urls).toEqual(['theme.mp3']);
    expect(loader.state()).toBe('fetched');
  });

  it('decodes only once an audio context exists, and only once', async () => {
    let context = false;
    let decodes = 0;
    const decode: DecodeBytes = () => {
      if (!context) return null;
      decodes += 1;
      return Promise.resolve(fakeBuffer);
    };
    const loader = createThemeLoader(() => Promise.resolve(new ArrayBuffer(8)), decode);
    loader.load('theme.mp3');
    await settle();
    loader.prepare();
    expect(decodes).toBe(0);
    expect(loader.state()).toBe('fetched');
    expect(loader.buffer()).toBeNull();
    context = true;
    loader.prepare();
    loader.prepare();
    await settle();
    loader.prepare();
    expect(decodes).toBe(1);
    expect(loader.state()).toBe('decoded');
    expect(loader.buffer()).toBe(fakeBuffer);
  });

  it('decodes right after the fetch when a context already exists', async () => {
    const loader = createThemeLoader(
      () => Promise.resolve(new ArrayBuffer(8)),
      () => Promise.resolve(fakeBuffer),
    );
    loader.load('theme.mp3');
    await settle();
    await settle();
    expect(loader.buffer()).toBe(fakeBuffer);
  });

  it('a failed fetch or decode leaves it silent without throwing', async () => {
    const offline = createThemeLoader(
      () => Promise.reject(new Error('offline')),
      () => Promise.resolve(fakeBuffer),
    );
    expect(() => offline.load('theme.mp3')).not.toThrow();
    await settle();
    expect(offline.state()).toBe('failed');
    expect(offline.buffer()).toBeNull();

    const throwing = createThemeLoader(
      () => {
        throw new Error('no fetch');
      },
      () => null,
    );
    expect(() => throwing.load('theme.mp3')).not.toThrow();
    expect(throwing.state()).toBe('failed');

    const broken = createThemeLoader(
      () => Promise.resolve(new ArrayBuffer(8)),
      () => Promise.reject(new Error('bad data')),
    );
    broken.load('theme.mp3');
    await settle();
    await settle();
    expect(broken.state()).toBe('failed');
    expect(broken.buffer()).toBeNull();
  });
});

describe('opening time (research.md R8)', () => {
  it('follows the theme position while it plays and the scene clock otherwise', () => {
    expect(openingTime(10, 17.3, 7.25, true, true)).toBeCloseTo(7.3, 9);
    expect(openingTime(10, 17.3, 7.25, false, true)).toBe(7.25);
    expect(openingTime(null, 17.3, 7.25, true, true)).toBe(7.25);
  });

  it('falls back to the scene clock while the audio context is not running (frozen clock)', () => {
    expect(openingTime(10, 17.3, 7.4, true, false)).toBe(7.4);
  });
});
