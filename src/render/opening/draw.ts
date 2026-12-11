import Phaser from 'phaser';
import { type SpriteVisual, TEXT_STYLE, VISUALS } from '../../assets/manifest';
import type { DrawnCharacterEntry } from '../../debug/api';
import type { Rect } from '../../ui/selectLayout';
import { addCharacter } from '../visuals';
import type { Pose, ShapePose, TextPose } from './poses';

/** Depths of the opening's layers: shapes under the characters, characters by feet, then the rest. */
const DEPTH_BACK = 0;
const DEPTH_CHARACTERS = 10;
const DEPTH_FRONT = 100_000;
const DEPTH_TEXT = 100_001;

function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/**
 * Draws one shot of the opening (specs/025-title-opening research.md R6): at the shot's cut it
 * builds the shot's fixed set of Phaser objects from its first pose (character images from their
 * atlas frames with the origin on the manifest's feet point, two graphics for the flat shapes, the
 * texts), then applies each frame's pose to them; at the next cut they are destroyed.
 */
export class OpeningDrawing {
  private readonly scene: Phaser.Scene;
  private images: Phaser.GameObjects.Image[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private back: Phaser.GameObjects.Graphics | null = null;
  private front: Phaser.GameObjects.Graphics | null = null;
  private last: Pose | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Builds the objects of a new shot from its first pose, removing the previous shot's. */
  build(pose: Pose): void {
    this.destroy();
    const scene = this.scene;
    this.back = scene.add.graphics().setDepth(DEPTH_BACK);
    this.front = scene.add.graphics().setDepth(DEPTH_FRONT);
    this.images = pose.characters.map((c) => addCharacter(scene, c.key));
    this.texts = pose.texts.map((t) =>
      scene.add
        .text(0, 0, t.text, {
          fontFamily: TEXT_STYLE.fontFamily,
          fontStyle: t.bold ? 'bold' : 'normal',
          fontSize: `${t.size}px`,
          color: css(t.color),
          align: t.align,
          ...(t.wrap > 0 ? { wordWrap: { width: t.wrap } } : {}),
          ...(t.stroke ? { stroke: css(t.stroke.color), strokeThickness: t.stroke.width } : {}),
          ...(t.shadow
            ? {
                // Room for the offset shadow on both sides, so it is never cut by the text's own
                // canvas and the text stays centred (PR #186 Web QA note).
                padding: { x: t.shadow.offset, y: t.shadow.offset },
                shadow: {
                  offsetX: t.shadow.offset,
                  offsetY: t.shadow.offset,
                  color: css(t.shadow.color),
                  fill: true,
                  stroke: true,
                },
              }
            : {}),
        })
        .setDepth(DEPTH_TEXT),
    );
    this.apply(pose);
  }

  /** Applies a frame's pose to the shot's objects. */
  apply(pose: Pose): void {
    this.last = pose;
    pose.characters.forEach((c, i) => {
      const image = this.images[i];
      if (image === undefined) return;
      image
        .setFrame(c.frame)
        .setScale(c.scale)
        .setPosition(c.x, c.y)
        .setFlipX(c.flipX)
        .setAlpha(c.alpha)
        .setVisible(c.visible)
        .setDepth(DEPTH_CHARACTERS + c.y);
    });
    pose.texts.forEach((t, i) => this.applyText(this.texts[i], t));
    this.back?.clear();
    this.front?.clear();
    for (const shape of pose.shapes) {
      const g = shape.layer === 'back' ? this.back : this.front;
      if (g !== null) drawShape(g, shape);
    }
  }

  private applyText(object: Phaser.GameObjects.Text | undefined, t: TextPose): void {
    if (object === undefined) return;
    object
      .setOrigin(t.originX, t.originY)
      .setPosition(t.x, t.y)
      .setScale(t.scale)
      .setAlpha(t.alpha)
      .setVisible(t.visible);
  }

  /** The characters drawn now, for test mode (contracts/debug-api.md `drawn()`). */
  drawn(): DrawnCharacterEntry[] {
    const pose = this.last;
    if (pose === null) return [];
    const entries: DrawnCharacterEntry[] = [];
    pose.characters.forEach((c, i) => {
      const image = this.images[i];
      if (image === undefined || !c.visible || c.alpha <= 0) return;
      const visual: SpriteVisual = VISUALS[c.key];
      entries.push({
        key: c.key,
        id: null,
        texture: visual.texture,
        frame: c.frame,
        flipX: c.flipX,
        angle: 0,
        animation: c.animation,
        frameRate: c.frameRate,
        tint: null,
        x: c.x,
        y: c.y,
        width: image.displayWidth,
        height: image.displayHeight,
      });
    });
    return entries;
  }

  /** The shot's texts as drawn, in pose order: on the logo shot the name, then the prompt. */
  textRects(): Rect[] {
    return this.texts.map((t) => {
      const { x, y, width, height } = t.getBounds();
      return { x, y, width, height };
    });
  }

  /** Removes the shot's objects. */
  destroy(): void {
    this.images.forEach((image) => image.destroy());
    this.texts.forEach((t) => t.destroy());
    this.back?.destroy();
    this.front?.destroy();
    this.images = [];
    this.texts = [];
    this.back = null;
    this.front = null;
    this.last = null;
  }
}

function drawShape(g: Phaser.GameObjects.Graphics, shape: ShapePose): void {
  if (shape.alpha <= 0) return;
  if (shape.kind === 'rect') {
    g.fillStyle(shape.color, shape.alpha);
    g.fillRect(shape.x, shape.y, shape.width, shape.height);
    return;
  }
  // Phaser reads only x and y of each point.
  const points = shape.points as Phaser.Math.Vector2[];
  if (shape.lineWidth === 0) {
    g.fillStyle(shape.color, shape.alpha);
    g.fillPoints(points, true);
  } else {
    g.lineStyle(shape.lineWidth, shape.color, shape.alpha);
    g.strokePoints(points, shape.closed);
  }
}
