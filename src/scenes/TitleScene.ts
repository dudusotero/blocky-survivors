import Phaser from 'phaser';
import type { VisualKey } from '../assets/manifest';
import { addVisual } from '../render/visuals';
import { TEXT } from '../ui/text';

const HEROES: readonly VisualKey[] = ['hero.brick', 'hero.dash', 'hero.orbit'];
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Placeholder title screen: the game's name and its three heroes, until a run is playable. */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';

  constructor() {
    super(TitleScene.KEY);
  }

  create(): void {
    const title = this.add
      .text(0, 0, TEXT.title, { fontFamily: FONT, fontStyle: 'bold', color: '#f5f7fa' })
      .setOrigin(0.5);
    const subtitle = this.add
      .text(0, 0, TEXT.comingSoon, { fontFamily: FONT, color: '#9aa4b2' })
      .setOrigin(0.5);
    const heroes = HEROES.map((key, i) => {
      const hero = addVisual(this, key, 0, 0);
      this.tweens.add({ targets: hero, angle: 360, duration: 3200 + i * 400, repeat: -1 });
      return hero;
    });

    // Lay out from the current size, so portrait and landscape both fit.
    const layout = (width: number, height: number): void => {
      const unit = Math.min(width, height);
      const cx = width / 2;
      const cy = height / 2;
      title.setFontSize(Math.round(Math.max(28, Math.min(64, width * 0.08))));
      subtitle.setFontSize(Math.round(Math.max(14, Math.min(22, width * 0.035))));
      title.setPosition(cx, cy - unit * 0.2);
      heroes.forEach((hero, i) => hero.setPosition(cx + (i - 1) * Math.max(64, unit * 0.15), cy));
      subtitle.setPosition(cx, cy + unit * 0.2);
    };

    layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
  }
}
