import Phaser from 'phaser';
import { GRID_CELL_SIZE, TEXT_STYLE, UI_COLORS } from '../assets/manifest';
import { BOLT_COOLDOWN, BOLT_RANGE, BOLT_SPEED, CUBE_CAP, HERO_MAX_HEALTH } from '../core/balance';
import { createRun, stepRun } from '../core/run';
import { EMPTY_COMMAND, type InputCommand, type RunState } from '../core/types';
import { JOYSTICK_RADIUS } from '../input/command';
import { TouchJoystick } from '../input/joystick';
import { KeyboardInput } from '../input/keyboard';
import { cameraZoom } from '../render/view';
import { addVisual, interpolate, VisualPool, type VisualObject } from '../render/visuals';
import { formatTime, TEXT } from '../ui/text';
import { advanceFixedStep } from './fixedStep';

/** How runs are set up in this page load (from the URL flags). */
export interface GameOptions {
  /** Test mode (`?debug=1`): every run starts paused at tick 0. */
  readonly debug: boolean;
  /** Seed for every run (`?seed=<n>`); without it each run gets a new random seed. */
  readonly seed: number | undefined;
  /** Test mode only: heroes take no contact damage. */
  readonly invulnerable: boolean;
}

/** The running game as the debug API sees it: the run state and exact pause and step control. */
export interface GameSession {
  readonly state: RunState;
  readonly paused: boolean;
  pause(): void;
  resume(): void;
  /** Runs exactly `ticks` core ticks with no input while paused, stopping at game over. */
  step(ticks: number): void;
}

/** Game registry key set once a touch has been seen in the page (the Play tap counts). */
export const TOUCH_SEEN = 'touchSeen';

const PLAYER_COUNT = 1;
/** Id of the player this browser controls and the camera follows. */
const LOCAL_PLAYER = 0;
/** At most this many Bolts per player are alive at once (range / speed / cooldown, rounded up). */
const BOLTS_PER_PLAYER = Math.ceil(BOLT_RANGE / BOLT_SPEED / BOLT_COOLDOWN) + 1;
const BOLT_POOL = Math.max(16, PLAYER_COUNT * BOLTS_PER_PLAYER);
const GRID_TEXTURE = 'grid';

/** Real time the game-over screen ignores input, so keys held at the moment of death do not skip it. */
const RESTART_DELAY_MS = 500;
/** Interface layout, in CSS pixels. */
const MARGIN = 16;
/** Side of the pause button and least height of the Restart button: large enough for a thumb. */
const THUMB = 56;
const HEALTH_BAR_HEIGHT = 12;
const HEALTH_BAR_MAX_WIDTH = 240;
const JOYSTICK_KNOB_RADIUS = 24;
const OVERLAY_ALPHA = 0.75;

const KEY = Phaser.Input.Keyboard.KeyCodes;

/** Unsigned 32-bit seed from the browser's random source; the core only ever receives the seed. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * A run: steps the deterministic core at a fixed rate, feeds it the local player's input and draws
 * its state through visual keys. Game rules live in `src/core`; this scene never decides them.
 * Pausing, the game-over screen and Restart are view concerns: they only stop stepping the core or
 * replace the run state.
 */
export class GameScene extends Phaser.Scene implements GameSession {
  static readonly KEY = 'game';

  /** The active session, or null while this scene is not running. */
  session: GameSession | null = null;

  state!: RunState;
  paused = false;

  private readonly options: GameOptions;
  private accumulator = 0;
  /** Scene time when the game-over screen appeared, or null while the run goes on. */
  private overAt: number | null = null;
  /** Key events already handled: Phaser replays its queued events when several land in a frame. */
  private handledKeys = new WeakSet<KeyboardEvent>();
  private keyboard!: KeyboardInput;
  private readonly joystick = new TouchJoystick();
  private grid!: Phaser.GameObjects.TileSprite;
  private heroes: VisualObject[] = [];
  private cubes!: VisualPool;
  private bolts!: VisualPool;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private healthBack!: Phaser.GameObjects.Rectangle;
  private healthFill!: Phaser.GameObjects.Rectangle;
  private pauseButton!: Phaser.GameObjects.Container;
  private pausedOverlay!: Phaser.GameObjects.Container;
  private pausedLabel!: Phaser.GameObjects.Text;
  private resumeHint!: Phaser.GameObjects.Text;
  private gameOverOverlay!: Phaser.GameObjects.Container;
  private dim!: Phaser.GameObjects.Rectangle;
  private gameOverLabel!: Phaser.GameObjects.Text;
  private timeLabel!: Phaser.GameObjects.Text;
  private timeValue!: Phaser.GameObjects.Text;
  private restartButton!: Phaser.GameObjects.Rectangle;
  private restartLabel!: Phaser.GameObjects.Text;
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickKnob!: Phaser.GameObjects.Arc;

  constructor(options: GameOptions) {
    super(GameScene.KEY);
    this.options = options;
  }

  create(): void {
    this.createGridTexture();
    this.grid = this.add.tileSprite(0, 0, 1, 1, GRID_TEXTURE).setOrigin(0, 0);
    this.cubes = new VisualPool(this, 'enemy.cube', CUBE_CAP);
    this.bolts = new VisualPool(this, 'projectile.bolt', BOLT_POOL);
    this.heroes = [];
    for (let id = 0; id < PLAYER_COUNT; id++) this.heroes.push(addVisual(this, 'hero.dash', 0, 0));

    const uiObjects = this.createInterface();

    // The world is drawn by the zoomed main camera, the interface by an unzoomed one on top.
    const worldObjects = [this.grid, ...this.heroes, ...this.cubes.objects, ...this.bolts.objects];
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.ignore(worldObjects);
    this.cameras.main.ignore(uiObjects);

    this.keyboard = new KeyboardInput(this);
    // One handler for every key that pauses, resumes or restarts, so a key never acts twice.
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);

    // Switching apps or tabs pauses the run; it stays paused until the player resumes.
    const onHidden = (): void => this.pause();
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);

    this.layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => this.layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.session = null;
    });

    this.startRun();
    this.session = this;
  }

  /** A fresh run; in test mode it waits, paused at tick 0, for `resume()` or `step()`. */
  private startRun(): void {
    this.state = createRun({
      seed: this.options.seed ?? randomSeed(),
      playerCount: PLAYER_COUNT,
      invulnerable: this.options.debug && this.options.invulnerable,
    });
    this.accumulator = 0;
    this.overAt = null;
    this.paused = this.options.debug;
    this.joystick.reset();
    this.cubes.clear();
    this.bolts.clear();
    this.draw(1);
  }

  pause(): void {
    if (this.state.phase === 'over') return;
    this.paused = true;
    this.accumulator = 0;
    this.joystick.reset();
  }

  resume(): void {
    if (this.state.phase === 'over') return;
    this.paused = false;
    this.accumulator = 0;
  }

  step(ticks: number): void {
    const commands = this.emptyCommands();
    for (let i = 0; i < ticks && this.state.phase === 'running'; i++) stepRun(this.state, commands);
    this.draw(1);
  }

  override update(time: number, delta: number): void {
    let alpha = 1;
    if (!this.paused && this.state.phase === 'running') {
      const frame = advanceFixedStep(this.accumulator, delta);
      this.accumulator = frame.accumulator;
      const local = this.joystick.active ? this.joystick.command() : this.keyboard.command();
      const commands = this.localCommands(local);
      // TODO(T021): temporary stand-in until the offer screen lands: take the first offered upgrade.
      if (this.state.players[LOCAL_PLAYER]?.offer) {
        stepRun(this.state, this.localCommands({ ...EMPTY_COMMAND, choice: 0 }));
      }
      for (let i = 0; i < frame.ticks && this.state.phase === 'running'; i++) {
        stepRun(this.state, commands);
      }
      alpha = this.state.phase === 'running' ? frame.alpha : 1;
    } else {
      this.accumulator = 0;
    }
    if (this.state.phase === 'over' && this.overAt === null) {
      this.overAt = time;
      this.joystick.reset();
    }
    this.draw(alpha);
  }

  /** P and Escape pause and resume; Enter and Space resume, or restart on the game-over screen. */
  private onKeyDown(event: KeyboardEvent): void {
    // Auto-repeat of a held key (for example Enter still held from the title) never acts, and an
    // event Phaser replays from its queue acts only once.
    if (event.repeat || this.handledKeys.has(event)) return;
    this.handledKeys.add(event);
    const code = event.keyCode;
    const pauseKey = code === KEY.P || code === KEY.ESC;
    const confirmKey = code === KEY.ENTER || code === KEY.SPACE;
    if (this.state.phase === 'over') {
      if (confirmKey) this.tryRestart();
    } else if (this.paused) {
      if (pauseKey || confirmKey) this.resume();
    } else if (pauseKey) {
      this.pause();
    }
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.wasTouch) this.registry.set(TOUCH_SEEN, true);
    if (this.state.phase === 'over') {
      if (this.restartButton.getBounds().contains(pointer.x, pointer.y)) this.tryRestart();
      return;
    }
    // A tap anywhere on the paused screen (the pause button included) resumes.
    if (this.paused) {
      this.resume();
      return;
    }
    if (pointer.wasTouch && this.pauseButtonShown() && this.pauseButtonContains(pointer)) {
      this.pause();
      return;
    }
    this.joystick.press(pointer, this.scale.width);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    this.joystick.move(pointer);
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.joystick.release(pointer);
  }

  /** Restart, once the game-over screen has been up long enough. */
  private tryRestart(): void {
    if (this.restartReady()) this.startRun();
  }

  private restartReady(): boolean {
    return this.overAt !== null && this.time.now - this.overAt >= RESTART_DELAY_MS;
  }

  private pauseButtonShown(): boolean {
    return this.registry.get(TOUCH_SEEN) === true && this.state.phase === 'running';
  }

  private pauseButtonContains(pointer: Phaser.Input.Pointer): boolean {
    const half = THUMB / 2;
    return (
      Math.abs(pointer.x - this.pauseButton.x) <= half &&
      Math.abs(pointer.y - this.pauseButton.y) <= half
    );
  }

  private emptyCommands(): InputCommand[] {
    return this.state.players.map(() => EMPTY_COMMAND);
  }

  /** One command per player: the local player's input, no input for the others. */
  private localCommands(local: InputCommand): InputCommand[] {
    return this.state.players.map((p) => (p.id === LOCAL_PLAYER ? local : EMPTY_COMMAND));
  }

  private draw(alpha: number): void {
    const state = this.state;
    state.players.forEach((player, i) => {
      const { x, y } = interpolate(player, alpha);
      this.heroes[i]?.setPosition(x, y);
    });
    this.cubes.sync(state.cubes, alpha);
    this.bolts.sync(state.bolts, alpha);

    // The main camera follows the local hero exactly (no camera lag, so Dash stays centred).
    const local = this.heroes[LOCAL_PLAYER];
    const cx = local?.x ?? 0;
    const cy = local?.y ?? 0;
    const camera = this.cameras.main;
    camera.centerOn(cx, cy);

    // The grid covers the visible area plus one cell, snapped to whole cells so it stays fixed in
    // the world while the camera moves.
    const halfW = camera.width / 2 / camera.zoom;
    const halfH = camera.height / 2 / camera.zoom;
    const left = Math.floor((cx - halfW) / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    const top = Math.floor((cy - halfH) / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    this.grid.setPosition(left, top);

    this.drawInterface();
  }

  private drawInterface(): void {
    const state = this.state;
    const over = state.phase === 'over';
    const health = state.players[LOCAL_PLAYER]?.health ?? 0;
    this.healthFill.setScale(Math.max(0, Math.min(1, health / HERO_MAX_HEALTH)), 1);

    this.pauseButton.setVisible(this.pauseButtonShown());
    this.pausedOverlay.setVisible(this.paused && !over);

    const steering = this.joystick.active && !this.paused && !over;
    this.joystickBase
      .setVisible(steering)
      .setPosition(this.joystick.originX, this.joystick.originY);
    this.joystickKnob.setVisible(steering).setPosition(this.joystick.knobX, this.joystick.knobY);

    this.gameOverOverlay.setVisible(over);
    if (over) {
      this.timeValue.setText(formatTime(state.tick));
      this.restartButton.setAlpha(this.restartReady() ? 1 : 0.5);
    }
  }

  /** Health bar, pause button, joystick and overlays, all drawn by the unzoomed UI camera. */
  private createInterface(): Phaser.GameObjects.GameObject[] {
    const style = (size: number, color: string = TEXT_STYLE.color, bold = true) => ({
      fontFamily: TEXT_STYLE.fontFamily,
      fontStyle: bold ? 'bold' : 'normal',
      color,
      fontSize: `${size}px`,
      align: 'center',
    });

    this.healthBack = this.add.rectangle(0, 0, 1, HEALTH_BAR_HEIGHT, UI_COLORS.healthBarBack);
    this.healthBack.setOrigin(0, 0);
    this.healthFill = this.add.rectangle(0, 0, 1, HEALTH_BAR_HEIGHT, UI_COLORS.healthBarFill);
    this.healthFill.setOrigin(0, 0);

    // Two bars on a square: the pause symbol, no text needed.
    const bar = THUMB / 8;
    this.pauseButton = this.add.container(0, 0, [
      this.add.rectangle(0, 0, THUMB, THUMB, UI_COLORS.button),
      this.add.rectangle(-bar, 0, bar, THUMB / 2, UI_COLORS.buttonText),
      this.add.rectangle(bar, 0, bar, THUMB / 2, UI_COLORS.buttonText),
    ]);

    this.joystickBase = this.add.circle(0, 0, JOYSTICK_RADIUS, UI_COLORS.joystickBase, 0.15);
    this.joystickKnob = this.add.circle(0, 0, JOYSTICK_KNOB_RADIUS, UI_COLORS.joystickKnob, 0.7);

    // The paused screen sits in the upper part of the screen, so it never covers the hero.
    this.pausedLabel = this.add.text(0, 0, TEXT.paused, style(32)).setOrigin(0.5);
    this.resumeHint = this.add
      .text(0, 0, TEXT.resumeHint, style(16, TEXT_STYLE.mutedColor, false))
      .setOrigin(0.5, 0);
    this.pausedOverlay = this.add.container(0, 0, [this.pausedLabel, this.resumeHint]);

    this.dim = this.add.rectangle(0, 0, 1, 1, UI_COLORS.overlay, OVERLAY_ALPHA).setOrigin(0, 0);
    this.gameOverLabel = this.add.text(0, 0, TEXT.gameOver, style(40)).setOrigin(0.5);
    this.timeLabel = this.add
      .text(0, 0, TEXT.timeSurvived, style(18, TEXT_STYLE.mutedColor, false))
      .setOrigin(0.5);
    this.timeValue = this.add.text(0, 0, formatTime(0), style(32)).setOrigin(0.5);
    this.restartButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    this.restartLabel = this.add.text(0, 0, TEXT.restart, style(24)).setOrigin(0.5);
    this.gameOverOverlay = this.add.container(0, 0, [
      this.dim,
      this.gameOverLabel,
      this.timeLabel,
      this.timeValue,
      this.restartButton,
      this.restartLabel,
    ]);

    this.pauseButton.setVisible(false);
    this.pausedOverlay.setVisible(false);
    this.gameOverOverlay.setVisible(false);
    this.joystickBase.setVisible(false);
    this.joystickKnob.setVisible(false);
    return [
      this.healthBack,
      this.healthFill,
      this.pauseButton,
      this.joystickBase,
      this.joystickKnob,
      this.pausedOverlay,
      this.gameOverOverlay,
    ];
  }

  /** Lays the view out for the current screen size; the run state is never touched. */
  private layout(width: number, height: number): void {
    const camera = this.cameras.main;
    camera.setSize(width, height);
    camera.setZoom(cameraZoom(width, height));
    this.uiCamera.setSize(width, height);
    const cells = (side: number) =>
      (Math.ceil(side / camera.zoom / GRID_CELL_SIZE) + 2) * GRID_CELL_SIZE;
    this.grid.setSize(cells(width), cells(height));

    // Health bar top left; pause button top right, out of the joystick's half.
    const barWidth = Math.min(HEALTH_BAR_MAX_WIDTH, width - 3 * MARGIN - THUMB);
    const barY = MARGIN + (THUMB - HEALTH_BAR_HEIGHT) / 2;
    this.healthBack.setPosition(MARGIN, barY).setSize(barWidth, HEALTH_BAR_HEIGHT);
    this.healthFill.setPosition(MARGIN, barY).setSize(barWidth, HEALTH_BAR_HEIGHT);
    this.pauseButton.setPosition(width - MARGIN - THUMB / 2, MARGIN + THUMB / 2);

    const textWidth = Math.max(1, width - 2 * MARGIN);
    const pausedY = Math.max(MARGIN + THUMB + 32, height * 0.25);
    this.pausedLabel.setPosition(width / 2, pausedY);
    this.resumeHint.setWordWrapWidth(textWidth).setPosition(width / 2, pausedY + 28);

    const cy = height / 2;
    this.dim.setSize(width, height);
    this.gameOverLabel.setPosition(width / 2, cy - 100);
    this.timeLabel.setPosition(width / 2, cy - 44);
    this.timeValue.setPosition(width / 2, cy - 12);
    this.restartLabel.setPosition(width / 2, cy + 70);
    this.restartButton
      .setSize(Math.max(180, this.restartLabel.width + 64), THUMB)
      .setPosition(width / 2, cy + 70);

    // A touch that started before the resize no longer matches the screen.
    this.joystick.reset();
  }

  /** One grid cell with its top and left lines, baked once into a texture the TileSprite repeats. */
  private createGridTexture(): void {
    if (this.textures.exists(GRID_TEXTURE)) return;
    const g = this.make.graphics({}, false);
    g.fillStyle(UI_COLORS.gridLine, 1);
    g.fillRect(0, 0, GRID_CELL_SIZE, 2);
    g.fillRect(0, 0, 2, GRID_CELL_SIZE);
    g.generateTexture(GRID_TEXTURE, GRID_CELL_SIZE, GRID_CELL_SIZE);
    g.destroy();
  }
}
