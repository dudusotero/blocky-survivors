import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS, type VisualKey } from '../assets/manifest';
import { addVisual } from '../render/visuals';
import { TEXT } from '../ui/text';
import { GameScene, TOUCH_SEEN } from './GameScene';

const HEROES: readonly VisualKey[] = ['hero.brick', 'hero.dash', 'hero.orbit'];

/** Title screen: the game's name, its heroes and Play. Enter, Space, a click or a tap starts a run. */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';

  constructor() {
    super(TitleScene.KEY);
  }

  create(): void {
    const title = this.add
      .text(0, 0, TEXT.title, {
        fontFamily: TEXT_STYLE.fontFamily,
        fontStyle: 'bold',
        color: TEXT_STYLE.color,
      })
      .setOrigin(0.5);
    const heroes = HEROES.map((key, i) => {
      const hero = addVisual(this, key, 0, 0);
      this.tweens.add({ targets: hero, angle: 360, duration: 3200 + i * 400, repeat: -1 });
      return hero;
    });
    const playButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    const playLabel = this.add
      .text(0, 0, TEXT.play, {
        fontFamily: TEXT_STYLE.fontFamily,
        fontStyle: 'bold',
        color: TEXT_STYLE.color,
      })
      .setOrigin(0.5);

    // Lay out from the current size, so portrait and landscape both fit.
    const layout = (width: number, height: number): void => {
      const unit = Math.min(width, height);
      const cx = width / 2;
      const cy = height / 2;
      title.setFontSize(Math.round(Math.max(28, Math.min(64, width * 0.08))));
      title.setPosition(cx, cy - unit * 0.2);
      heroes.forEach((hero, i) => hero.setPosition(cx + (i - 1) * Math.max(64, unit * 0.15), cy));
      playLabel.setFontSize(Math.round(Math.max(20, Math.min(32, width * 0.05))));
      playLabel.setPosition(cx, cy + unit * 0.22);
      // At least 56 px tall and wide enough for a thumb.
      playButton.setSize(Math.max(160, playLabel.width + 64), Math.max(56, playLabel.height + 24));
      playButton.setPosition(cx, cy + unit * 0.22);
    };

    layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    let started = false;
    const play = (): void => {
      if (started) return;
      started = true;
      this.scene.start(GameScene.KEY);
    };
    this.input.keyboard?.once('keydown-ENTER', play);
    this.input.keyboard?.once('keydown-SPACE', play);
    this.input.once(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // A Play tap is the first sign of a touch screen: the run then shows its pause button.
      if (pointer.wasTouch) this.registry.set(TOUCH_SEEN, true);
      play();
    });
  }
}
