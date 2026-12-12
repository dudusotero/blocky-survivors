import { SOUNDS, type SoundKey, type SynthSound } from '../assets/manifest';

/** Plays sound keys through the page's only audio context; silent and never throwing without one. */
export interface SoundPlayer {
  /** Creates the audio context on the first call; resumes it whenever it is not running. */
  unlock(): void;
  /** True once an audio context exists. */
  readonly ready: boolean;
  /**
   * False when the browser has no audio support or creating the context threw; true otherwise, also
   * before the first input (specs/032-opening-sound research.md R4).
   */
  usable(): boolean;
  /** The audio clock in seconds, 0 without a context. */
  now(): number;
  /** True while the context exists and runs (its clock advances). */
  running(): boolean;
  /** Sets the master gain, ramped over about 15 ms so a change also applies to sounds playing. */
  setLevel(level: number): void;
  /** Starts one sound; true when a source was started. */
  start(key: SoundKey): boolean;
  /** Stops every sound still playing, the opening theme included. */
  stopAll(): void;
  /** Decodes audio bytes with the page's context; null while there is none. */
  decode(bytes: ArrayBuffer): Promise<AudioBuffer> | null;
  /**
   * Starts the opening theme through the master gain, via its own gain node, stopping any theme
   * still playing (specs/025-title-opening research.md R8, R9). Returns its start time on the audio
   * clock, or null when nothing started (no context, or a context that is not running). `onEnded` is
   * called once when this theme stops: at its end, after a fade, or on `stopAll`.
   */
  startTheme(buffer: AudioBuffer, onEnded: () => void): number | null;
  /** Ramps the theme's own gain to silence over `seconds` and then stops it; 0 stops it at once. */
  fadeTheme(seconds: number): void;
  /** Whether a theme plays, fades or is off. */
  themeState(): ThemeState;
}

/** The opening theme's playback, as the player reports it. */
export type ThemeState = 'playing' | 'fading' | 'off';

interface ThemePlayback {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly onEnded: () => void;
  fading: boolean;
}

/** Seconds of the attack of every sound. */
const ATTACK = 0.005;
/** Time constant of the master gain ramp: about 95% of a change after 15 ms. */
const LEVEL_TIME_CONSTANT = 0.005;
/** Exponential ramps cannot reach 0; this is silent. */
const SILENT = 0.0001;

/**
 * Plays a burst of white noise from `t` for `duration` seconds at peak `gain`, decaying like the
 * tone (the attack impact's crunch, specs/019-bosses-anvil research.md R17).
 */
function startNoise(
  context: AudioContext,
  master: GainNode,
  t: number,
  duration: number,
  gain: number,
): AudioBufferSourceNode {
  const length = Math.max(1, Math.ceil(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(SILENT, t);
  envelope.gain.linearRampToValueAtTime(gain, t + ATTACK);
  envelope.gain.exponentialRampToValueAtTime(SILENT, t + duration);
  source.connect(envelope);
  envelope.connect(master);
  source.onended = () => envelope.disconnect();
  source.start(t);
  source.stop(t + duration);
  return source;
}

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | undefined {
  const scope = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

/**
 * A Web Audio player (research.md R4, R5): the context is created lazily by `unlock`, which the page
 * calls inside user gestures, so nothing can play before the first tap or key press. Without Web
 * Audio, or when any call throws, it does nothing; errors are swallowed without logging.
 */
export function createSoundPlayer(): SoundPlayer {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let level = 0;
  /** The last try to create the context threw. */
  let broken = false;
  const live = new Set<OscillatorNode>();
  const liveNoise = new Set<AudioBufferSourceNode>();
  let theme: ThemePlayback | null = null;

  /** Forgets `playback` (once) and tells its owner it has stopped. */
  const themeEnded = (playback: ThemePlayback): void => {
    if (theme !== playback) return;
    theme = null;
    try {
      playback.gain.disconnect();
    } catch {
      // Already disconnected.
    }
    playback.onEnded();
  };
  const stopTheme = (): void => {
    const playback = theme;
    if (playback === null) return;
    try {
      playback.source.stop();
    } catch {
      // Already stopped.
    }
    themeEnded(playback);
  };

  const player: SoundPlayer = {
    get ready() {
      return context !== null;
    },
    usable(): boolean {
      return context !== null || (!broken && audioContextConstructor() !== undefined);
    },
    unlock(): void {
      try {
        if (context === null) {
          const Context = audioContextConstructor();
          if (Context === undefined) return;
          const created = new Context();
          const gain = created.createGain();
          gain.gain.value = level;
          gain.connect(created.destination);
          context = created;
          master = gain;
        }
        if (context.state !== 'running') {
          // Older WebKit returns no promise; a refused resume stays silent until the next gesture.
          void context.resume()?.catch(() => undefined);
        }
      } catch {
        // No usable audio: stay silent.
        broken = context === null;
      }
    },
    now(): number {
      return context?.currentTime ?? 0;
    },
    running(): boolean {
      return context?.state === 'running';
    },
    setLevel(next: number): void {
      level = next;
      if (context === null || master === null) return;
      try {
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setTargetAtTime(level, context.currentTime, LEVEL_TIME_CONSTANT);
      } catch {
        // Keep the previous level.
      }
    },
    start(key: SoundKey): boolean {
      if (context === null || master === null) return false;
      try {
        const sound = SOUNDS[key];
        const t = context.currentTime;
        const end = t + sound.duration;
        const oscillator = context.createOscillator();
        oscillator.type = sound.wave;
        const notes: readonly number[] = sound.notes;
        const frequency = oscillator.frequency;
        frequency.setValueAtTime(notes[0] ?? 440, t);
        if (sound.glide) {
          for (let i = 1; i < notes.length; i++) {
            frequency.linearRampToValueAtTime(
              notes[i]!,
              t + (sound.duration * i) / (notes.length - 1),
            );
          }
        } else {
          for (let i = 1; i < notes.length; i++) {
            frequency.setValueAtTime(notes[i]!, t + (sound.duration * i) / notes.length);
          }
        }
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(SILENT, t);
        envelope.gain.linearRampToValueAtTime(sound.gain, t + ATTACK);
        envelope.gain.exponentialRampToValueAtTime(SILENT, end);
        oscillator.connect(envelope);
        envelope.connect(master);
        const noise = (sound as SynthSound).noise ?? 0;
        if (noise > 0) {
          const source = startNoise(context, master, t, sound.duration, noise);
          liveNoise.add(source);
          source.addEventListener('ended', () => liveNoise.delete(source));
        }
        oscillator.onended = () => {
          live.delete(oscillator);
          envelope.disconnect();
        };
        oscillator.start(t);
        oscillator.stop(end);
        live.add(oscillator);
        return true;
      } catch {
        return false;
      }
    },
    stopAll(): void {
      for (const oscillator of live) {
        try {
          oscillator.stop();
        } catch {
          // Already stopped.
        }
      }
      live.clear();
      for (const source of liveNoise) {
        try {
          source.stop();
        } catch {
          // Already stopped.
        }
      }
      liveNoise.clear();
      stopTheme();
    },
    decode(bytes: ArrayBuffer): Promise<AudioBuffer> | null {
      const current = context;
      if (current === null) return null;
      // The callback form also works on older WebKit, whose decodeAudioData returns no promise.
      return new Promise<AudioBuffer>((resolve, reject) => {
        const pending = current.decodeAudioData(bytes, resolve, reject) as
          Promise<AudioBuffer> | undefined;
        pending?.catch(reject);
      });
    },
    startTheme(buffer: AudioBuffer, onEnded: () => void): number | null {
      if (context === null || master === null || context.state !== 'running') return null;
      stopTheme();
      try {
        const t = context.currentTime;
        const source = context.createBufferSource();
        source.buffer = buffer;
        const gain = context.createGain();
        gain.gain.value = 1;
        source.connect(gain);
        gain.connect(master);
        const playback: ThemePlayback = { source, gain, onEnded, fading: false };
        source.onended = () => themeEnded(playback);
        source.start(t);
        theme = playback;
        return t;
      } catch {
        return null;
      }
    },
    fadeTheme(seconds: number): void {
      const playback = theme;
      if (playback === null) return;
      if (context === null || seconds <= 0) {
        stopTheme();
        return;
      }
      if (playback.fading) return;
      try {
        const t = context.currentTime;
        const gain = playback.gain.gain;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(gain.value, t);
        gain.linearRampToValueAtTime(0, t + seconds);
        playback.source.stop(t + seconds);
        playback.fading = true;
      } catch {
        stopTheme();
      }
    },
    themeState(): ThemeState {
      if (theme === null) return 'off';
      return theme.fading ? 'fading' : 'playing';
    },
  };
  return player;
}
