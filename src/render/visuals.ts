import type Phaser from 'phaser';
import { VISUALS, type Visual, type VisualKey } from '../assets/manifest';
import { PULSE_COOLDOWN } from '../core/balance';
import { HERO_STATS } from '../core/heroes';
import type { HeroKind, Player } from '../core/types';
import { pulseHalf } from '../core/upgrades';

/** Game object that draws a visual key: a flat shape today, a sprite once art replaces it. */
export type VisualObject = Phaser.GameObjects.Rectangle;

/** Adds the game object for `key` at (x, y). Scenes draw entities only through this helper. */
export function addVisual(scene: Phaser.Scene, key: VisualKey, x: number, y: number): VisualObject {
  const visual: Visual = VISUALS[key];
  return scene.add.rectangle(x, y, visual.size, visual.size, visual.color, visual.alpha ?? 1);
}

/** Visual key of a hero kind. */
export function heroVisual(hero: HeroKind): VisualKey {
  return `hero.${hero}`;
}

/** Ticks a Pulse shockwave stays on screen after it fires (a view constant, research.md R2). */
export const PULSE_SHOW_TICKS = 12;

/**
 * Side of the Pulse shockwave `age + alpha` ticks after it fired: it grows from the hero's side to
 * the full side of Pulse's reach (`2 × half`) over `PULSE_SHOW_TICKS`, then is gone (null).
 */
export function pulseWaveSide(
  age: number,
  alpha: number,
  heroSide: number,
  half: number,
): number | null {
  const t = age + alpha;
  if (age < 0 || t > PULSE_SHOW_TICKS) return null;
  return heroSide + (2 * half - heroSide) * (t / PULSE_SHOW_TICKS);
}

/**
 * Shows `wave` (an `effect.pulse` object) around `player` drawn at (x, y) while its latest Pulse is
 * on screen, sized from the core's `pulseHalf`; hides it otherwise (and for heroes without Pulse).
 * The wave's age comes from the weapon's cooldown: 0 on the tick Pulse fired.
 */
export function drawPulse(
  wave: VisualObject,
  player: Player,
  x: number,
  y: number,
  alpha: number,
): void {
  const side =
    HERO_STATS[player.hero].weapon === 'pulse' && player.health > 0
      ? pulseWaveSide(
          PULSE_COOLDOWN - player.cooldown,
          alpha,
          2 * HERO_STATS[player.hero].half,
          pulseHalf(player),
        )
      : null;
  if (side === null) {
    wave.setVisible(false);
    return;
  }
  wave
    .setPosition(x, y)
    .setScale(side / VISUALS['effect.pulse'].size)
    .setVisible(true);
}

/** An entity with an id, its position at this tick and at the previous one. */
export interface Positioned {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly py: number;
}

/** Position to draw `entity` at, `alpha` (0..1) of the way from its previous to its current tick. */
export function interpolate(entity: Positioned, alpha: number): { x: number; y: number } {
  return {
    x: entity.px + (entity.x - entity.px) * alpha,
    y: entity.py + (entity.y - entity.py) * alpha,
  };
}

interface Slot {
  readonly object: VisualObject;
  /** Id of the entity this object draws, or -1 while free. */
  id: number;
  /** Frame number of the last `sync` that drew this slot. */
  seen: number;
}

/**
 * A fixed number of game objects for one visual key, created once and reused, so drawing never
 * creates or destroys objects. Each frame `sync` matches the objects to entities by id: an entity
 * keeps its object for as long as it lives, unused objects are hidden.
 */
export class VisualPool {
  readonly objects: readonly VisualObject[];
  private readonly slots: Slot[];
  private readonly byId = new Map<number, Slot>();
  private frame = 0;

  constructor(scene: Phaser.Scene, key: VisualKey, capacity: number) {
    this.slots = [];
    for (let i = 0; i < capacity; i++) {
      const object = addVisual(scene, key, 0, 0).setVisible(false);
      this.slots.push({ object, id: -1, seen: -1 });
    }
    this.objects = this.slots.map((slot) => slot.object);
  }

  /** Draws `entities` (at most the pool capacity) at their interpolated positions. */
  sync(entities: readonly Positioned[], alpha: number): void {
    this.frame += 1;
    const frame = this.frame;
    // Mark the slots whose entity still exists, release the others, then draw.
    for (const entity of entities) {
      const slot = this.byId.get(entity.id);
      if (slot !== undefined) slot.seen = frame;
    }
    for (const slot of this.slots) {
      if (slot.id >= 0 && slot.seen !== frame) {
        this.byId.delete(slot.id);
        slot.id = -1;
        slot.object.setVisible(false);
      }
    }
    let free = 0;
    for (const entity of entities) {
      let slot = this.byId.get(entity.id);
      if (slot === undefined) {
        while (free < this.slots.length && this.slots[free]!.id >= 0) free += 1;
        slot = this.slots[free];
        if (slot === undefined) continue; // more entities than the pool holds: not drawn
        slot.id = entity.id;
        slot.seen = frame;
        this.byId.set(entity.id, slot);
      }
      const { x, y } = interpolate(entity, alpha);
      slot.object.setPosition(x, y).setVisible(true);
    }
  }

  /** Hides every object and forgets all entities. */
  clear(): void {
    this.byId.clear();
    for (const slot of this.slots) {
      slot.id = -1;
      slot.seen = -1;
      slot.object.setVisible(false);
    }
  }
}
