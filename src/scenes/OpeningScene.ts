import Phaser from 'phaser';
import type { Sound } from '../audio/sound';
import { openingTime } from '../audio/theme';
import { BACKGROUND_COLOR, EFFECT_STYLE, OPENING_THEME, UI_COLORS } from '../assets/manifest';
import {
  EMPTY_DRAWN,
  type DrawnFrame,
  type OpeningSnapshot,
  type TitleScreenSnapshot,
} from '../debug/api';
import { pageActivated } from '../input/activation';
import { OpeningDrawing } from '../render/opening/draw';
import { holdPose, poseShot } from '../render/opening/poses';
import { OPENING_LENGTH, SHOTS, shotAt, type Shot, type ShotName } from '../render/opening/shots';
import type { Effects } from '../render/effects/service';
import { advanceIdle, createIdle, restartIdle } from '../ui/openingIdle';
import { openingLayout, type OpeningLayout } from '../ui/openingLayout';
import { nextPhase, promptFor, startsNow, type TitleEvent, type TitlePhase } from '../ui/titleFlow';
import { type LinkPress, pressLink, releaseLink, TITLE_LINKS } from '../ui/titleLinks';
import { loadAtlases } from './atlases';
import { TitleScene } from './TitleScene';
import { TitleScreenView } from './TitleScreenView';

/** The theme's state as the opening reports it (specs/025-title-opening data-model.md). */
export type OpeningMusic = OpeningSnapshot['music'];

/**
 * The status of the opening and its title screen, shared by the page (`src/main.ts`): the M listener
 * reads `playing` and `titleScreen`, and the debug API reports all of it (contracts/debug-api.md
 * `snapshot().opening`, `snapshot().titleScreen`).
 */
export interface OpeningStatus {
  playing: boolean;
  shot: ShotName | null;
  time: number | null;
  music: OpeningMusic;
  /** The title screen as drawn; null unless it is shown, so never while `playing` is true. */
  titleScreen: TitleScreenSnapshot | null;
}

export function createOpeningStatus(): OpeningStatus {
  return { playing: false, shot: null, time: null, music: 'off', titleScreen: null };
}

/** Seconds of the theme's fade when the opening is skipped (specs/032-opening-sound FR-004). */
export const THEME_FADE_SECONDS = 0.5;

/** A light flash of the opening (specs/025-title-opening research.md R10): when, and its strength at the start. */
interface FlashCue {
  readonly at: number;
  readonly strength: number;
  /** The logo's slam also shakes the camera. */
  readonly shake: boolean;
}

/** Seconds a flash takes to fade out. */
const FLASH_FADE = 0.15;
/** The logo's camera shake: milliseconds and intensity. */
const SHAKE_MS = 250;
const SHAKE_INTENSITY = 0.008;
/** The CRT look of the logo shot: a scanline every this many px, and the edge darkening's bands. */
const SCANLINE_STEP = 3;
const VIGNETTE_BANDS = 8;

/** The burst's flash, the logo's slam with its shake, and a flash per lightning strike. */
const FLASH_CUES: readonly FlashCue[] = SHOTS.flatMap((shot) =>
  shot.hits.flatMap((hit): FlashCue[] => {
    if (hit.kind === 'flash') return [{ at: hit.at, strength: 0.85, shake: false }];
    if (hit.kind === 'slam') return [{ at: hit.at, strength: 0.85, shake: true }];
    if (hit.kind === 'lightning') return [{ at: hit.at, strength: 0.35, shake: false }];
    return [];
  }),
);

/**
 * The title screen and the opening (specs/032-opening-sound): the first scene of a page load, except
 * in test mode or for a room link (`firstScreen`). The page opens on the title screen, the logo
 * shot's last frame held, and stays there until an input after which the browser lets the page play
 * sound. That input starts the opening with its music, its clock running through the ten shots of
 * `SHOTS`. At `OPENING_LENGTH`, or when the page is hidden, the title screen is back, and 15 s without
 * input there play the opening again. An input during the opening, or on the title screen after it,
 * starts the select, after which this scene never starts again in the page load.
 *
 * `nextPhase` holds those rules; this scene turns input, time and the page's state into its events
 * (`go`), applies what a change of phase does and draws. View only: it never creates or steps a run.
 */
export class OpeningScene extends Phaser.Scene {
  static readonly KEY = 'opening';

  /** The page's sound and effects, for the theme and the flashes. */
  readonly gameSound: Sound;
  readonly effects: Effects;
  private readonly status: OpeningStatus;
  /**
   * Seconds since the opening started: the theme's playback position while it plays, else the sum
   * of the scene's frame deltas (specs/025-title-opening research.md R8).
   */
  private clock = 0;
  private phase: TitlePhase = 'toStart';
  /** `performance.now()` of the input that asked for the opening, read only while `starting`. */
  private startedAt = 0;
  /** The pointer of the last press outside the links in `toStart`, whose release starts the opening. */
  private startPress: number | null = null;
  /** Time without input on the title screen after an opening (specs/032 R7). */
  private readonly idle = createIdle();
  /** Input older than this never acts: raised whenever a phase starts (specs/032 R5). */
  private ignoreBefore = 0;
  /** The theme's start time on the audio clock, null when the opening plays silent. */
  private themeStartAt: number | null = null;
  /** Counts openings, so a theme that stops late never changes a later opening's status. */
  private runs = 0;
  /** The objects of the current shot or held frame, the layout and which shot they belong to. */
  private drawing: OpeningDrawing | null = null;
  private layout: OpeningLayout | null = null;
  private builtShot: Shot | null = null;
  /** The title screen's version and links, and a press that started on a link (specs/028 R7). */
  private view: TitleScreenView | null = null;
  private linkPress: LinkPress | null = null;
  /** The full-screen additive flash, the CRT overlay of the logo shot, and the last time shown. */
  private flash: Phaser.GameObjects.Rectangle | null = null;
  private crt: Phaser.GameObjects.Graphics | null = null;
  private flashCue: FlashCue | null = null;
  private shownTime = -1;

  constructor(sound: Sound, effects: Effects, status: OpeningStatus) {
    super(OpeningScene.KEY);
    this.gameSound = sound;
    this.effects = effects;
    this.status = status;
  }

  /** The opening and the select draw the atlases, so they load before the title screen (FR-001). */
  preload(): void {
    loadAtlases(this);
  }

  create(): void {
    this.createDrawing();
    this.listenForInput();
    this.listenForPage();
    this.showTitleScreen();
    // Fetched once per page load, after the title screen is laid out, never delaying it (FR-001).
    this.gameSound.loadTheme(OPENING_THEME);
  }

  /**
   * Applies `event`: nothing when the phase stays, else what leaving the old phase and entering the
   * new one does (specs/032-opening-sound data-model.md `Title phase`).
   */
  private go(event: TitleEvent): void {
    const from = this.phase;
    const to = nextPhase(from, event);
    if (to === from) return;
    this.phase = to;
    this.ignoreBefore = performance.now();
    this.startPress = null;
    if (from === 'playing') this.stopTheme(to === 'left' ? THEME_FADE_SECONDS : 0);
    switch (to) {
      case 'starting':
        // The screen stays as drawn; `update` starts the opening once the music can play.
        this.startedAt = performance.now();
        break;
      case 'playing':
        this.play();
        break;
      case 'toPlay':
        this.endOpening();
        break;
      case 'toStart':
        this.showTitleScreen();
        break;
      case 'left':
        this.leave();
        break;
    }
  }

  /** Plays the opening from its start (FR-002, FR-005). */
  private play(): void {
    this.clock = 0;
    this.builtShot = null;
    this.flashCue = null;
    this.shownTime = -1;
    this.linkPress = null;
    this.view?.hide();
    this.status.titleScreen = null;
    this.status.playing = true;
    this.startTheme();
    this.status.time = 0;
    this.status.shot = shotAt(0)?.name ?? null;
    this.showTime(0);
  }

  /**
   * Fades the opening's theme out over `seconds` (`fading`, then `off` once it has stopped, also
   * after the select has taken over), or stops it at once for 0.
   */
  private stopTheme(seconds: number): void {
    const plays = this.status.music === 'playing';
    this.status.music = plays && seconds > 0 ? 'fading' : 'off';
    if (plays) this.gameSound.fadeTheme(seconds);
    this.themeStartAt = null;
  }

  /** The title screen after an opening that reached its end or whose page became hidden (FR-005). */
  private endOpening(): void {
    restartIdle(this.idle);
    this.linkPress = null;
    this.clearOpeningStatus();
    // A hidden page in the middle of the logo shot may leave a flash or its shake running.
    this.flashCue = null;
    this.flash?.setVisible(false);
    this.cameras.main.resetFX();
    this.showTitleScreen();
  }

  private clearOpeningStatus(): void {
    this.status.playing = false;
    this.status.shot = null;
    this.status.time = null;
  }

  /**
   * Draws the held frame with its prompt, the version and the links from the current layout and
   * reports them as drawn.
   */
  private showTitleScreen(): void {
    const { layout, drawing, view } = this;
    if (layout === null || drawing === null || view === null) return;
    const promptText = this.promptText();
    drawing.build(holdPose(layout, promptText));
    this.crt?.setVisible(true);
    const version = view.show(layout.footer);
    const [name, prompt] = drawing.textRects();
    if (name === undefined || prompt === undefined) return;
    this.status.titleScreen = {
      width: layout.width,
      height: layout.height,
      name,
      prompt,
      promptText,
      version,
      links: TITLE_LINKS.map((link, i) => ({ ...link, rect: layout.footer.links[i]! })),
    };
  }

  /** The prompt the title screen shows now (FR-007). */
  private promptText(): string {
    return promptFor(this.phase, performance.now() - this.startedAt);
  }

  /** Starts the select, as a fresh page load with `?debug=1` shows it (FR-004). */
  private leave(): void {
    // Kept until the select takes over in the next frame, so an M pressed before then never mutes
    // (specs/032-opening-sound research.md R6).
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.clearOpeningStatus();
      this.status.titleScreen = null;
    });
    this.scene.start(TitleScene.KEY);
  }

  /** The title screen is shown, so its links work. */
  private onTitleScreen(): boolean {
    return this.phase !== 'playing' && this.phase !== 'left';
  }

  /**
   * Turns key presses (not auto-repeats), taps and clicks into events of `go` (specs/032-opening-sound
   * research.md R5). Each takes one step and does nothing else: input older than the phase never
   * acts, and one event acts once, though Phaser replays its key queue and reports a two-finger tap
   * as two presses. Whether an input may start the opening is the browser's own report, read inside
   * the handler (`pageActivated`), never a list of keys.
   *
   * On the title screen of a page load a press outside the links only records its pointer, and its
   * release starts the opening, because phone browsers allow sound only then. A press on a link of
   * any title screen stays there; the link opens when that press is released on it, inside the real
   * input event, because phones block a new tab opened from the start of a touch
   * (specs/028-opening-first FR-004, research.md R7).
   */
  private listenForInput(): void {
    const handled = new WeakSet<Event>();
    const isNew = (event: Event): boolean => {
      if (event.timeStamp < this.ignoreBefore || handled.has(event)) return false;
      handled.add(event);
      return true;
    };
    // Every key, pointer press and pointer move counts as input for the idle count (FR-005).
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      restartIdle(this.idle);
      if (!event.repeat && isNew(event)) this.go({ kind: 'key', accepted: pageActivated() });
    });
    // The press's own time: Phaser keeps `downTime` stale after a lost mouse up (PR #185 review).
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      restartIdle(this.idle);
      if (!isNew(pointer.event)) return;
      // A new press of a pointer replaces its last one, whose release may never have been reported.
      if (this.startPress === pointer.id) this.startPress = null;
      if (this.linkPress?.pointerId === pointer.id) this.linkPress = null;
      if (this.onTitleScreen()) {
        const links = this.layout?.footer.links ?? [];
        const press = pressLink(links, pointer.id, pointer.x, pointer.y);
        if (press !== null) {
          this.linkPress = press;
          return;
        }
      }
      if (this.phase === 'toStart') this.startPress = pointer.id;
      this.go({ kind: 'press' });
    });
    const onRelease = (pointer: Phaser.Input.Pointer): void => {
      if (this.startPress === pointer.id) {
        this.startPress = null;
        if (!pointer.wasCanceled) this.go({ kind: 'release', accepted: pageActivated() });
        return;
      }
      const press = this.linkPress;
      if (!this.onTitleScreen() || press === null || press.pointerId !== pointer.id) return;
      this.linkPress = null;
      const links = this.layout?.footer.links ?? [];
      // Only a tap or the main mouse button follows a link; a touch's `button` is always 0.
      const canceled = pointer.wasCanceled || pointer.button !== 0;
      const url = releaseLink(press, links, pointer.id, pointer.x, pointer.y, canceled);
      if (url !== null) window.open(url, '_blank', 'noopener');
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onRelease);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onRelease);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, () => restartIdle(this.idle));
  }

  /**
   * Starts the theme with the opening: `playing` when it started, else `silent` (muted or at volume 0,
   * no audio support, or the music is not to be had yet; specs/032-opening-sound FR-006).
   */
  private startTheme(): void {
    const run = ++this.runs;
    this.themeStartAt = this.gameSound.startTheme(() => {
      // The theme stopped (its end, the skip's fade, or a hidden page): no theme plays any more.
      if (this.runs !== run) return;
      if (this.status.music === 'playing' || this.status.music === 'fading') {
        this.status.music = 'off';
      }
    });
    this.status.music = this.themeStartAt === null ? 'silent' : 'playing';
  }

  /**
   * A page that becomes hidden ends the opening at once and drops a waiting start; a page shown again
   * counts its 15 s from 0 (specs/032-opening-sound FR-003, FR-005). Neither asks the browser for
   * sound: only the input listeners of `src/main.ts` do (research.md R3).
   */
  private listenForPage(): void {
    const onHidden = (): void => this.go({ kind: 'hidden' });
    const onVisible = (): void => restartIdle(this.idle);
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
    });
  }

  /**
   * What the opening and the title screen draw with: an opaque background, the objects of the current
   * shot or of the held frame, the flash and the CRT look; a resize lays the current one out again
   * from the new size.
   */
  private createDrawing(): void {
    this.cameras.main.setBackgroundColor(BACKGROUND_COLOR);
    this.layout = openingLayout(this.scale.width, this.scale.height);
    this.drawing = new OpeningDrawing(this);
    this.view = new TitleScreenView(this);
    this.flash = this.add
      .rectangle(0, 0, 1, 1, EFFECT_STYLE.shatter.core)
      .setOrigin(0, 0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(300_000)
      .setVisible(false);
    this.crt = this.add.graphics().setDepth(200_000).setVisible(false);
    this.drawCrt();
    const onResize = (size: Phaser.Structs.Size): void => {
      this.layout = openingLayout(size.width, size.height);
      this.builtShot = null;
      this.drawCrt();
      if (this.phase === 'playing') this.showTime(this.clock);
      else if (this.onTitleScreen()) {
        // The links may have moved, so a press on one is dropped.
        this.linkPress = null;
        this.showTitleScreen();
      }
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.drawing?.destroy();
      this.drawing = null;
      this.view?.hide();
      this.view = null;
      this.layout = null;
      this.builtShot = null;
      this.flash = null;
      this.crt = null;
    });
  }

  /** Draws the opening at `time` seconds: the shot's pose, the flashes and the CRT look. */
  private showTime(time: number): void {
    const layout = this.layout;
    const drawing = this.drawing;
    if (layout === null || drawing === null) return;
    const shot = shotAt(time);
    if (shot !== null) {
      const pose = poseShot(shot, time, layout);
      if (shot !== this.builtShot) {
        drawing.build(pose);
        this.builtShot = shot;
      } else {
        drawing.apply(pose);
      }
    }
    this.crt?.setVisible(shot?.name === 'logo');
    this.showFlashes(this.shownTime, time);
    this.shownTime = time;
  }

  /**
   * Starts each flash (and the slam's shake) whose time passed since the last frame, unless Reduce
   * effects is on, counting each in `effects.started`; fades the current one over `FLASH_FADE`.
   */
  private showFlashes(from: number, to: number): void {
    if (!this.effects.reduce()) {
      for (const cue of FLASH_CUES) {
        if (cue.at <= from || cue.at > to) continue;
        this.flashCue = cue;
        this.effects.count('flash');
        if (cue.shake) {
          this.cameras.main.shake(SHAKE_MS, SHAKE_INTENSITY);
          this.effects.count('shake');
        }
      }
    }
    const flash = this.flash;
    const cue = this.flashCue;
    if (flash === null) return;
    const left = cue === null ? 0 : 1 - (to - cue.at) / FLASH_FADE;
    if (cue === null || left <= 0) {
      flash.setVisible(false);
      return;
    }
    flash
      .setSize(this.scale.width, this.scale.height)
      .setAlpha(cue.strength * left)
      .setVisible(true);
  }

  /**
   * The CRT look of the logo shot and the title screen: a dark scanline every few px and edges
   * darkened most at the corners.
   */
  private drawCrt(): void {
    const crt = this.crt;
    if (crt === null) return;
    const { width, height } = this.scale;
    crt.clear();
    crt.fillStyle(UI_COLORS.overlay, 0.22);
    for (let y = 0; y < height; y += SCANLINE_STEP) crt.fillRect(0, y, width, 1);
    const band = Math.ceil(Math.min(width, height) * 0.025);
    for (let i = 0; i < VIGNETTE_BANDS; i++) {
      const inset = i * band;
      crt.lineStyle(band, UI_COLORS.overlay, 0.3 * (1 - i / VIGNETTE_BANDS));
      crt.strokeRect(
        inset + band / 2,
        inset + band / 2,
        width - 2 * inset - band,
        height - 2 * inset - band,
      );
    }
  }

  override update(_time: number, delta: number): void {
    if (this.phase === 'starting') {
      // Not the frame's delta, which Phaser caps on a slow frame (specs/032-opening-sound R4).
      const waitedMs = performance.now() - this.startedAt;
      if (startsNow(this.gameSound.themeReadiness(), waitedMs)) this.go({ kind: 'start' });
      else if (this.promptText() !== this.status.titleScreen?.promptText) this.showTitleScreen();
      return;
    }
    if (this.phase === 'toPlay') {
      // Once due, it stays due until the sound runs: the game never asks for it here (R3, R7).
      if (advanceIdle(this.idle, delta) && this.gameSound.mayReplay()) this.go({ kind: 'replay' });
      return;
    }
    if (this.phase !== 'playing') return;
    // On the theme's beats while it plays; on the frame clock otherwise (specs/025 R8). A context
    // suspended or interrupted without a hidden page (a phone call) freezes the audio clock: the
    // opening then goes on silent on the frame clock, and the theme stops.
    const running = this.gameSound.running();
    this.clock = openingTime(
      this.themeStartAt,
      this.gameSound.now(),
      this.clock + delta / 1000,
      this.status.music === 'playing',
      running,
    );
    if (this.status.music === 'playing' && !running) {
      this.status.music = 'silent';
      this.themeStartAt = null;
      this.gameSound.fadeTheme(0);
    }
    if (this.clock >= OPENING_LENGTH) {
      this.go({ kind: 'end' });
      return;
    }
    this.status.time = this.clock;
    this.status.shot = shotAt(this.clock)?.name ?? null;
    this.showTime(this.clock);
  }

  /**
   * What the opening or the title screen draws, for test mode (contracts/debug-api.md `drawn()`):
   * the characters it shows now; the other fields are empty.
   */
  drawnFrame(): DrawnFrame {
    return { ...EMPTY_DRAWN, characters: this.drawing?.drawn() ?? [] };
  }
}
