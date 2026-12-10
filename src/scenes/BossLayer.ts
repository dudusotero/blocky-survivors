import type Phaser from 'phaser';
import { DANGER_RED, WARNING_STYLE } from '../assets/manifest';
import type { RunState } from '../core/types';
import { warningCentre, warningContour, warningFill, warningPulse } from '../render/warningShape';
import type { PlacedLight } from './EffectsLayer';

/**
 * The bosses' warnings as drawn (specs/019-bosses-anvil research.md R17): one Graphics on the
 * floor, under the characters, redrawn every frame with each locked area's dashed danger-red
 * contour and its growing fill, both pulsing. Reads the run state only.
 */
export class BossLayer {
  readonly floor: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.floor = scene.add.graphics();
  }

  /**
   * Draws every warning of `state` at run time `at` (the tick plus the frame's share of the next
   * one) and appends one danger-red light per warning, at the area's centre, to `lights`.
   */
  draw(state: RunState, at: number, lights: PlacedLight[]): void {
    const g = this.floor;
    g.clear();
    const pulse = warningPulse(at);
    for (const warning of state.warnings) {
      const fill = warningFill(warning, at);
      g.fillStyle(DANGER_RED, WARNING_STYLE.fillAlpha * pulse);
      if (fill.kind === 'circle') {
        if (fill.radius > 0) g.fillCircle(fill.x, fill.y, fill.radius);
      } else {
        const [a, b, c, d] = fill.corners;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.lineTo(c.x, c.y);
        g.lineTo(d.x, d.y);
        g.closePath();
        g.fillPath();
      }
      g.lineStyle(WARNING_STYLE.contourWidth, DANGER_RED, WARNING_STYLE.contourAlpha * pulse);
      for (const dash of warningContour(warning)) g.lineBetween(dash.x1, dash.y1, dash.x2, dash.y2);
      const centre = warningCentre(warning);
      lights.push({
        x: centre.x,
        y: centre.y,
        radius: WARNING_STYLE.light.radius,
        color: DANGER_RED,
        intensity: WARNING_STYLE.light.intensity * pulse,
      });
    }
  }

  /** Clears the drawing (a new run). */
  clear(): void {
    this.floor.clear();
  }
}
