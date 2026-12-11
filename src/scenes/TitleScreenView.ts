import Phaser from 'phaser';
import { TEXT_STYLE } from '../assets/manifest';
import type { TitleScreenSnapshot } from '../debug/api';
import { GAME_VERSION } from '../net/version';
import type { FooterPlace } from '../ui/openingLayout';
import { TITLE_LINKS } from '../ui/titleLinks';

/** Above the CRT look, so its scanlines and dark corners never dim the small text. */
const DEPTH = 250_000;

/**
 * The version and the two links along the title screen's bottom edge (specs/028-opening-first FR-004,
 * research.md R8), at the places of `openingLayout`'s footer. `OpeningScene` shows them only while
 * the title screen is held and handles the presses.
 */
export class TitleScreenView {
  private readonly scene: Phaser.Scene;
  private objects: Phaser.GameObjects.GameObject[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Draws them at the footer's places, replacing the previous ones; gives the version as drawn. */
  show(footer: FooterPlace): TitleScreenSnapshot['version'] {
    this.hide();
    const middle = footer.version.y + footer.version.height / 2;
    const version = this.text(
      footer.version.x,
      middle,
      `v${GAME_VERSION}`,
      footer.size,
      TEXT_STYLE.mutedColor,
    ).setOrigin(0, 0.5);
    TITLE_LINKS.forEach((link, i) => {
      const rect = footer.links[i]!;
      // Each link keeps to its side of the row, so the version and the link by it read as a group.
      const right = i > 0;
      const label = this.text(
        right ? rect.x + rect.width : rect.x,
        middle,
        link.text,
        footer.size,
        TEXT_STYLE.color,
      ).setOrigin(right ? 1 : 0, 0.5);
      const { left, bottom, width } = label.getBounds();
      const color = Phaser.Display.Color.HexStringToColor(TEXT_STYLE.color).color;
      this.objects.push(
        this.scene.add
          .rectangle(Math.round(left), Math.round(bottom), Math.round(width), 1, color)
          .setOrigin(0, 0)
          .setDepth(DEPTH),
      );
    });
    const { x, y, width, height } = version.getBounds();
    return { text: version.text, rect: { x, y, width, height } };
  }

  /** Removes them: the opening plays, or the select takes over. */
  hide(): void {
    for (const object of this.objects) object.destroy();
    this.objects = [];
  }

  private text(
    x: number,
    y: number,
    text: string,
    size: number,
    color: string,
  ): Phaser.GameObjects.Text {
    const object = this.scene.add
      .text(x, y, text, { fontFamily: TEXT_STYLE.fontFamily, fontSize: `${size}px`, color })
      .setDepth(DEPTH);
    this.objects.push(object);
    return object;
  }
}
