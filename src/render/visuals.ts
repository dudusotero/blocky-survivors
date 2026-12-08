import type Phaser from 'phaser';
import { VISUALS, type VisualKey } from '../assets/manifest';

/** Game object that draws a visual key: a flat shape today, a sprite once art replaces it. */
export type VisualObject = Phaser.GameObjects.Rectangle;

/** Adds the game object for `key` at (x, y). Scenes draw entities only through this helper. */
export function addVisual(scene: Phaser.Scene, key: VisualKey, x: number, y: number): VisualObject {
  const visual = VISUALS[key];
  return scene.add.rectangle(x, y, visual.size, visual.size, visual.color);
}
