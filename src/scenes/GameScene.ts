import Phaser from 'phaser';
import { GRID_CELL_SIZE, TEXT_STYLE, UI_COLORS } from '../assets/manifest';
import { BOLT_COOLDOWN, BOLT_RANGE, BOLT_SPEED, CUBE_CAP } from '../core/balance';
import { createRun, stepRun } from '../core/run';
import { EMPTY_COMMAND, type InputCommand, type RunState } from '../core/types';
import { KeyboardInput } from '../input/keyboard';
import { cameraZoom } from '../render/view';
import { addVisual, interpolate, VisualPool, type VisualObject } from '../render/visuals';
import { TEXT } from '../ui/text';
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

const PLAYER_COUNT = 1;
/** Id of the player this browser controls and the camera follows. */
const LOCAL_PLAYER = 0;
/** At most this many Bolts per player are alive at once (range / speed / cooldown, rounded up). */
const BOLTS_PER_PLAYER = Math.ceil(BOLT_RANGE / BOLT_SPEED / BOLT_COOLDOWN) + 1;
const BOLT_POOL = Math.max(16, PLAYER_COUNT * BOLTS_PER_PLAYER);
const GRID_TEXTURE = 'grid';

/** Unsigned 32-bit seed from the browser's random source; the core only ever receives the seed. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * A run: steps the deterministic core at a fixed rate, feeds it the local player's input and draws
 * its state through visual keys. Game rules live in `src/core`; this scene never decides them.
 */
export class GameScene extends Phaser.Scene implements GameSession {
  static readonly KEY = 'game';

  /** The active session, or null while this scene is not running. */
  session: GameSession | null = null;

  state!: RunState;
  paused = false;

  private readonly options: GameOptions;
  private accumulator = 0;
  private keyboard!: KeyboardInput;
  private grid!: Phaser.GameObjects.TileSprite;
  private heroes: VisualObject[] = [];
  private cubes!: VisualPool;
  private bolts!: VisualPool;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private pausedLabel!: Phaser.GameObjects.Text;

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

    this.pausedLabel = this.add
      .text(0, 0, TEXT.paused, {
        fontFamily: TEXT_STYLE.fontFamily,
        fontStyle: 'bold',
        color: TEXT_STYLE.color,
        fontSize: '32px',
      })
      .setOrigin(0.5)
      .setVisible(false);

    // The world is drawn by the zoomed main camera, the interface by an unzoomed one on top.
    const worldObjects = [this.grid, ...this.heroes, ...this.cubes.objects, ...this.bolts.objects];
    const uiObjects = [this.pausedLabel];
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.ignore(worldObjects);
    this.cameras.main.ignore(uiObjects);

    this.keyboard = new KeyboardInput(this);
    // Key auto-repeat would flip pause on every repeat while P is held.
    this.input.keyboard?.on('keydown-P', (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (this.paused) this.resume();
      else this.pause();
    });

    this.layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => this.layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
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
    this.paused = this.options.debug;
    this.cubes.clear();
    this.bolts.clear();
    this.draw(1);
  }

  pause(): void {
    if (this.state.phase === 'over') return;
    this.paused = true;
    this.accumulator = 0;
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

  override update(_time: number, delta: number): void {
    let alpha = 1;
    if (!this.paused && this.state.phase === 'running') {
      const frame = advanceFixedStep(this.accumulator, delta);
      this.accumulator = frame.accumulator;
      const commands = this.localCommands(this.keyboard.command());
      for (let i = 0; i < frame.ticks && this.state.phase === 'running'; i++) {
        stepRun(this.state, commands);
      }
      alpha = this.state.phase === 'running' ? frame.alpha : 1;
    } else {
      this.accumulator = 0;
    }
    this.draw(alpha);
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

    this.pausedLabel.setVisible(this.paused && state.phase === 'running');
  }

  private layout(width: number, height: number): void {
    const camera = this.cameras.main;
    camera.setSize(width, height);
    camera.setZoom(cameraZoom(width, height));
    this.uiCamera.setSize(width, height);
    const cells = (side: number) =>
      (Math.ceil(side / camera.zoom / GRID_CELL_SIZE) + 2) * GRID_CELL_SIZE;
    this.grid.setSize(cells(width), cells(height));
    this.pausedLabel.setPosition(width / 2, height / 2);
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
