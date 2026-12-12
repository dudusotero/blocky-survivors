/**
 * The opening theme's loader (specs/025-title-opening research.md R8; data-model.md `Theme.state`):
 * the bytes are fetched at most once per page load, once the title screen is shown, and decoded as
 * soon as they are here and the page's audio context exists, which the first input creates. An
 * opening waits up to 5 s for that (specs/032-opening-sound FR-003; `Sound.themeReadiness`).
 * Any failure leaves the theme silent, without throwing or logging.
 */
export type ThemeState = 'idle' | 'fetching' | 'fetched' | 'decoded' | 'failed';

/** Fetches a URL's bytes; rejects on any failure. */
export type FetchBytes = (url: string) => Promise<ArrayBuffer>;
/** Decodes bytes with the page's audio context; null while there is none. */
export type DecodeBytes = (bytes: ArrayBuffer) => Promise<AudioBuffer> | null;

export interface ThemeLoader {
  state(): ThemeState;
  /** Fetches `url` on the first call; later calls do nothing. */
  load(url: string): void;
  /** Decodes the fetched bytes when an audio context exists; does nothing otherwise or once started. */
  prepare(): void;
  /** The decoded theme, null until decoded. */
  buffer(): AudioBuffer | null;
}

export function createThemeLoader(fetchBytes: FetchBytes, decodeBytes: DecodeBytes): ThemeLoader {
  let state: ThemeState = 'idle';
  let bytes: ArrayBuffer | null = null;
  let decoding = false;
  let decoded: AudioBuffer | null = null;

  const fail = (): void => {
    state = 'failed';
    bytes = null;
  };

  const loader: ThemeLoader = {
    state: () => state,
    load(url: string): void {
      if (state !== 'idle') return;
      state = 'fetching';
      let pending: Promise<ArrayBuffer>;
      try {
        pending = fetchBytes(url);
      } catch {
        fail();
        return;
      }
      pending.then((fetched) => {
        bytes = fetched;
        state = 'fetched';
        loader.prepare();
      }, fail);
    },
    prepare(): void {
      if (state !== 'fetched' || decoding || bytes === null) return;
      let pending: Promise<AudioBuffer> | null;
      try {
        pending = decodeBytes(bytes);
      } catch {
        fail();
        return;
      }
      if (pending === null) return;
      decoding = true;
      // decodeAudioData detaches the bytes: they are never decoded a second time.
      bytes = null;
      pending.then((buffer) => {
        decoded = buffer;
        state = 'decoded';
      }, fail);
    },
    buffer: () => decoded,
  };
  return loader;
}

/**
 * The opening's time in seconds (research.md R8): the theme's playback position while it plays on a
 * running audio context (`now - startAt` on the audio clock), so the cuts stay on its beats; the
 * scene clock otherwise, also when the context is suspended or interrupted and its clock stands still.
 */
export function openingTime(
  startAt: number | null,
  now: number,
  clockSeconds: number,
  playing: boolean,
  running: boolean,
): number {
  if (!playing || !running || startAt === null) return clockSeconds;
  return Math.max(0, now - startAt);
}
