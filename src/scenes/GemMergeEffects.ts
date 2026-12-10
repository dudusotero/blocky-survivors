import type Phaser from 'phaser';
import { GEM_CAP } from '../core/balance';
import { GEM_KEYS, type GemKey } from '../render/gems';
import type { MergeSlide } from '../render/gemMerges';
import { addVisual, type VisualObject } from '../render/visuals';

/** Real time of a merge's slide and of the joined gem's pulse (FR-006: about 0.2 s). */
export const MERGE_EFFECT_MS = 200;

/** Largest scale of a pulsing gem, halfway through its pulse. */
const PULSE_SCALE = 1.4;

interface SlideSlot {
  active: boolean;
  fromX: number;
  fromY: number;
  target: number;
  key: GemKey;
  start: number;
}

/**
 * The view-only merge effects (specs/015-merging-gems research.md R8, data-model.md View state):
 * each absorbed gem slides from its last position into the gem that remains, which pulses. At most
 * `GEM_CAP` slides (a new one replaces the oldest), drawn from three hidden pools of `GEM_CAP`
 * objects, one per gem key; at most one pulse per target gem. Times are the scene's real time, so
 * the core never waits for them.
 */
export class GemMergeEffects {
  private readonly slots: SlideSlot[] = Array.from({ length: GEM_CAP }, () => ({
    active: false,
    fromX: 0,
    fromY: 0,
    target: -1,
    key: 'pickup.xp' as GemKey,
    start: 0,
  }));
  private readonly pools: Record<GemKey, VisualObject[]>;
  /** Slot written next: the oldest one once all are in use. */
  private next = 0;
  /** Target gem id → pulse start time. */
  private readonly pulses = new Map<number, number>();

  constructor(scene: Phaser.Scene) {
    const pool = (key: GemKey) =>
      Array.from({ length: GEM_CAP }, () => addVisual(scene, key, 0, 0).setVisible(false));
    this.pools = {
      'pickup.xp': pool('pickup.xp'),
      'pickup.xpMedium': pool('pickup.xpMedium'),
      'pickup.xpLarge': pool('pickup.xpLarge'),
    };
  }

  /** Every slide object, for the display layers. */
  get objects(): VisualObject[] {
    return GEM_KEYS.flatMap((key) => this.pools[key]);
  }

  /**
   * Starts a slide per resolved merge, drawn with the absorbed gem's key of the last draw (small
   * when it was never drawn), and a pulse of each target gem.
   */
  start(slides: readonly MergeSlide[], keys: ReadonlyMap<number, GemKey>, now: number): void {
    for (const slide of slides) {
      const index = this.next;
      this.next = (this.next + 1) % GEM_CAP;
      const slot = this.slots[index]!;
      if (slot.active) this.pools[slot.key][index]!.setVisible(false);
      slot.active = true;
      slot.fromX = slide.x;
      slot.fromY = slide.y;
      slot.target = slide.target;
      slot.key = keys.get(slide.id) ?? 'pickup.xp';
      slot.start = now;
      this.pulses.set(slide.target, now);
    }
  }

  /** Scale of the gem `id` now: 1 → 1.4 → 1 over its pulse, 1 without one. */
  pulseScale(id: number, now: number): number {
    const start = this.pulses.get(id);
    if (start === undefined) return 1;
    const t = (now - start) / MERGE_EFFECT_MS;
    if (t >= 1 || t < 0) return 1;
    return 1 + (PULSE_SCALE - 1) * (1 - Math.abs(2 * t - 1));
  }

  /**
   * Draws each active slide linearly from its start to its target gem's drawn object, and drops the
   * expired slides and pulses and those whose target is no longer drawn.
   */
  draw(now: number, drawn: ReadonlyMap<number, VisualObject>): void {
    for (let i = 0; i < GEM_CAP; i++) {
      const slot = this.slots[i]!;
      if (!slot.active) continue;
      const object = this.pools[slot.key][i]!;
      const target = drawn.get(slot.target);
      const t = (now - slot.start) / MERGE_EFFECT_MS;
      if (target === undefined || t >= 1) {
        slot.active = false;
        object.setVisible(false);
        continue;
      }
      const f = Math.max(0, t);
      object
        .setPosition(
          slot.fromX + (target.x - slot.fromX) * f,
          slot.fromY + (target.y - slot.fromY) * f,
        )
        .setVisible(true);
    }
    for (const [id, start] of this.pulses) {
      if (now - start >= MERGE_EFFECT_MS || !drawn.has(id)) this.pulses.delete(id);
    }
  }

  /** Hides every slide and forgets every pulse (Restart, Change hero). */
  clear(): void {
    for (let i = 0; i < GEM_CAP; i++) {
      const slot = this.slots[i]!;
      if (slot.active) this.pools[slot.key][i]!.setVisible(false);
      slot.active = false;
    }
    this.next = 0;
    this.pulses.clear();
  }
}
