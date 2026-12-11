import type Phaser from 'phaser';
import {
  type CharacterKey,
  type IconKey,
  type ShapeKey,
  type ShapeVisual,
  type SpriteVisual,
  TINTS,
  VISUALS,
  FUSED_FRAME,
  ICON_SIZE,
} from '../assets/manifest';
import type { Tint } from './characterView';
import { pulseHalf, pulseTicks, weaponSlot } from '../core/stats';
import { STAMPER_FALL_TICKS } from '../core/balance';
import type {
  FallingBlock,
  HeroKind,
  HopwireStrike,
  ItemKind,
  Player,
  Point,
  Tile,
} from '../core/types';

/** Game object that draws a shape key: a rectangle or an ellipse by the manifest's `kind`. */
export type VisualObject = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Ellipse;

/** Adds the game object for the shape `key` at (x, y). Scenes draw entities only through these helpers. */
export function addVisual(scene: Phaser.Scene, key: ShapeKey, x: number, y: number): VisualObject {
  const visual: ShapeVisual = VISUALS[key];
  const alpha = visual.alpha ?? 1;
  if (visual.kind === 'ellipse') {
    return scene.add.ellipse(x, y, visual.size, visual.height ?? visual.size, visual.color, alpha);
  }
  return scene.add.rectangle(x, y, visual.size, visual.size, visual.color, alpha);
}

/**
 * Adds the image of the character `key` showing its still frame, with its origin on the feet point
 * of the manifest's anchor (specs/013-pixel-art research.md R2, R3): placed at the middle of the
 * entity square's bottom edge, the feet rest on that edge. Frames are set by the caller.
 */
export function addCharacter(
  scene: Phaser.Scene,
  key: CharacterKey | 'boss.glyphRune',
): Phaser.GameObjects.Image {
  const visual: SpriteVisual = VISUALS[key];
  const height = visual.frameHeight ?? visual.frameSize;
  const anchor = visual.anchor ?? { x: visual.frameSize / 2, y: height };
  return scene.add
    .image(0, 0, visual.texture, visual.still)
    .setOrigin(anchor.x / visual.frameSize, anchor.y / height);
}

/** `Phaser.TintModes.MULTIPLY`, `FILL` and `ADD`, as numbers so this module loads without Phaser in tests. */
const TINT_MODE_MULTIPLY = 0;
const TINT_MODE_FILL = 1;
export const TINT_MODE_ADD = 2;

/** `TINTS.hit` scaled channel by channel to `strength` (0..1): the colour an additive hit flash adds. */
export function hitFlashColor(strength: number): number {
  const s = Math.min(1, Math.max(0, strength));
  const scale = (shift: number): number => Math.round(((TINTS.hit >> shift) & 0xff) * s) << shift;
  return scale(16) | scale(8) | scale(0);
}

/**
 * The multiply colour of a hurt tint fading at `strength` (1 down to 0): `TINTS.hurt` mixed towards
 * white, channel by channel.
 */
export function hurtFadeColor(strength: number): number {
  const mix = (shift: number): number => {
    const c = (TINTS.hurt >> shift) & 0xff;
    return Math.round(255 + (c - 255) * strength) << shift;
  };
  return mix(16) | mix(8) | mix(0);
}

/**
 * Tints a character image (specs/013-pixel-art research.md R5, specs/017-power-glow R8): an additive
 * white falling with its strength for `hit`, so the sprite's outline still shows through; a red fill
 * for `hurt` at full strength, a multiply fading from red to white while it fades; none for null. A
 * tinted character is drawn unlit, so the field's dim light never dulls the flash; it is lit again
 * once the tint ends.
 */
export function applyTint(image: Phaser.GameObjects.Image, tint: Tint | null): void {
  image.setLighting(tint === null);
  if (tint === null) {
    image.clearTint().setTintMode(TINT_MODE_MULTIPLY);
  } else if (tint.kind === 'hit') {
    image.setTint(hitFlashColor(tint.strength)).setTintMode(TINT_MODE_ADD);
  } else if (tint.strength >= 1) {
    image.setTint(TINTS.hurt).setTintMode(TINT_MODE_FILL);
  } else {
    image.setTint(hurtFadeColor(tint.strength)).setTintMode(TINT_MODE_MULTIPLY);
  }
}

/** Visual key of a hero kind. */
export function heroVisual(hero: HeroKind): CharacterKey {
  return `hero.${hero}`;
}

/** Visual key of an item's icon, or of Breather's. */
export function iconVisual(item: ItemKind | 'breather'): IconKey {
  return `icon.${item}`;
}

/**
 * Adds the image of the icon `key` centred on (x, y), at its art size (specs/013-pixel-art
 * research.md R2): icons are drawn on the unzoomed interface camera, one art pixel per CSS pixel.
 */
export function addIcon(
  scene: Phaser.Scene,
  key: IconKey,
  x: number,
  y: number,
): Phaser.GameObjects.Image {
  const visual: SpriteVisual = VISUALS[key];
  return scene.add.image(x, y, visual.texture, visual.still);
}

/** Whether the icon `key` is a fused form's: its base weapon's art in the gold fused frame. */
export function isFusedIcon(key: IconKey): boolean {
  const visual: SpriteVisual = VISUALS[key];
  return visual.fused === true;
}

/**
 * Adds the gold fused frame of a fused form's icon centred on (x, y) (specs/018-fusions research.md
 * R14): a `FUSED_FRAME.width` px square outline inside the icon's 32 px box, drawn over the art.
 */
export function addFusedFrame(
  scene: Phaser.Scene,
  x: number,
  y: number,
): Phaser.GameObjects.Rectangle {
  const side = ICON_SIZE - FUSED_FRAME.width;
  return scene.add
    .rectangle(x, y, side, side)
    .setFillStyle()
    .setStrokeStyle(FUSED_FRAME.width, FUSED_FRAME.color);
}

/**
 * One place that shows an item icon or the faint empty-slot square (research.md R2): an icon image
 * and a `slot.empty` shape created together, one of them visible at a time, so scenes switch a slot
 * by key without knowing which is a sprite.
 */
export class ItemIcon {
  readonly image: Phaser.GameObjects.Image;
  readonly empty: VisualObject;
  /** The gold fused frame, shown over a fused form's icon. */
  readonly frame: Phaser.GameObjects.Rectangle;
  /** The icon shown, or null while the slot is empty. */
  key: IconKey | null = null;
  private visible = true;

  constructor(scene: Phaser.Scene) {
    this.image = addIcon(scene, 'icon.bolt', 0, 0);
    this.empty = addVisual(scene, 'slot.empty', 0, 0);
    this.frame = addFusedFrame(scene, 0, 0);
    this.show(null);
  }

  /** Shows the icon `key`, or the empty square for null. */
  show(key: IconKey | null): this {
    this.key = key;
    if (key !== null) this.image.setFrame(VISUALS[key].still);
    return this.setVisible(this.visible);
  }

  /** Centres both on (x, y). */
  setPosition(x: number, y: number): this {
    this.image.setPosition(x, y);
    this.empty.setPosition(x, y);
    this.frame.setPosition(x, y);
    return this;
  }

  /** Shows or hides the slot; when shown, only the icon or only the empty square is drawn. */
  setVisible(visible: boolean): this {
    this.visible = visible;
    this.image.setVisible(visible && this.key !== null);
    this.empty.setVisible(visible && this.key === null);
    this.frame.setVisible(visible && this.key !== null && isFusedIcon(this.key));
    return this;
  }

  /** Whether the icon shown is a fused form's (drawn in the gold frame). */
  get fused(): boolean {
    return this.key !== null && isFusedIcon(this.key);
  }

  /** Whether an icon (not the empty square) is drawn. */
  get iconShown(): boolean {
    return this.visible && this.key !== null;
  }
}

/**
 * Draws the Pulse area around `player` drawn at (x, y): `area` (an `effect.pulse` object) shows
 * while the hero lives, sized to the core's `2 × pulseHalf`; hidden while the hero holds no Pulse and
 * once the hero is down. Each pulse is marked by its shockwave (specs/017-power-glow FR-002).
 */
export function drawPulse(area: VisualObject, player: Player, x: number, y: number): void {
  const slot = weaponSlot(player, 'pulse');
  // Plateshock draws its own area (`drawPlateshock`), never Pulse's.
  if (slot === undefined || slot.item !== 'pulse' || player.health <= 0) {
    area.setVisible(false);
    return;
  }
  const side = 2 * pulseHalf(player, slot);
  area
    .setPosition(x, y)
    .setScale(side / VISUALS['effect.pulse'].size)
    .setVisible(true);
}

/**
 * Adds a square outline of the shape `key` centred on (x, y): no fill, a line of the key's `size` in
 * its color and opacity. Plateshock's plated edge is drawn this way.
 */
export function addOutline(
  scene: Phaser.Scene,
  key: ShapeKey,
  x: number,
  y: number,
): Phaser.GameObjects.Rectangle {
  const visual: ShapeVisual = VISUALS[key];
  return scene.add
    .rectangle(x, y, 1, 1)
    .setFillStyle()
    .setStrokeStyle(visual.size, visual.color, visual.alpha ?? 1);
}

/** Ticks Plateshock's area stays brighter after a heavy pulse (specs/018-fusions FR-005). */
export const PLATESHOCK_FLASH_TICKS = 6;
/** Gap between the two plates of Plateshock's edge, in world units. */
export const PLATE_GAP = 6;

/**
 * Draws Plateshock around `player` drawn at (x, y) (specs/018-fusions data-model.md "Visual keys"):
 * `area` (a `weapon.plateshockArea` object) sized to `2 × pulseHalf`, and its thick double plated
 * edge (two `weapon.plateshockEdge` outlines, the outer on the area's edge); all brighter for a
 * moment after each heavy pulse. Hidden while the hero holds no Plateshock and once it is down.
 */
export function drawPlateshock(
  area: VisualObject,
  edges: readonly Phaser.GameObjects.Rectangle[],
  player: Player,
  x: number,
  y: number,
  tick: number,
): void {
  const slot = weaponSlot(player, 'pulse');
  if (slot === undefined || slot.item !== 'plateshock' || player.health <= 0) {
    area.setVisible(false);
    for (const edge of edges) edge.setVisible(false);
    return;
  }
  const side = 2 * pulseHalf(player, slot);
  const interval = pulseTicks(player, slot);
  // A heavy pulse leaves `beats` at 0 and the timer just reset to the interval.
  const heavy =
    slot.beats === 0 && tick >= interval && interval - slot.timer < PLATESHOCK_FLASH_TICKS;
  const areaAlpha = VISUALS['weapon.plateshockArea'].alpha;
  area
    .setPosition(x, y)
    .setScale(side / VISUALS['weapon.plateshockArea'].size)
    .setAlpha(heavy ? Math.min(1, areaAlpha * 3) : areaAlpha)
    .setVisible(true);
  edges.forEach((edge, k) => {
    const plate = side - 2 * k * PLATE_GAP;
    edge
      .setPosition(x, y)
      .setSize(plate, plate)
      .setAlpha(heavy ? 1 : (VISUALS['weapon.plateshockEdge'].alpha ?? 1))
      .setVisible(true);
  });
}

/**
 * The weapon shapes visible now for `drawn().weaponKeys` (specs/018-fusions contracts/debug-api.md):
 * each key of `groups` with how many of its objects are visible (or, for shapes painted rather than
 * kept as objects, such as Hopwire's and Forkwire's links, how many were painted), keys with none
 * left out, in key order.
 */
export function countWeaponKeys(
  groups: readonly (readonly [ShapeKey, readonly { readonly visible: boolean }[] | number])[],
): { key: string; count: number }[] {
  return groups
    .map(([key, objects]) => ({
      key,
      count:
        typeof objects === 'number' ? objects : objects.filter((object) => object.visible).length,
    }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** Length of a Rivetstorm rivet along its flight, in world units: three times its width. */
export const RIVET_LENGTH = 3 * VISUALS['weapon.rivet'].size;

/**
 * Turns a `weapon.rivet` object along its flight (dx, dy) and stretches it to `RIVET_LENGTH`, so a
 * rivet reads as a long bar rather than Bolt's square dart. View-only math (`Math.atan2`).
 */
export function drawRivet(object: VisualObject, dx: number, dy: number): void {
  object.setScale(RIVET_LENGTH / VISUALS['weapon.rivet'].size, 1).setRotation(Math.atan2(dy, dx));
}

/**
 * Placement of a `weapon.tether` object (a square of side `VISUALS['weapon.tether'].size`) drawn
 * from (fromX, fromY) to (toX, toY): centred between them, stretched along x to the distance and
 * rotated to the direction. View-only math (`Math.atan2` is allowed outside `src/core/`).
 */
export function tetherTransform(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size: number = VISUALS['weapon.tether'].size,
): { x: number; y: number; scaleX: number; rotation: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  return {
    x: fromX + dx / 2,
    y: fromY + dy / 2,
    scaleX: Math.sqrt(dx * dx + dy * dy) / size,
    rotation: Math.atan2(dy, dx),
  };
}

/**
 * Draws `tether` (a line object of the visual `key`, `weapon.tether` by default) from (fromX, fromY)
 * to (toX, toY) and shows it.
 */
export function drawTether(
  tether: VisualObject,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  key: ShapeKey = 'weapon.tether',
): void {
  const t = tetherTransform(fromX, fromY, toX, toY, VISUALS[key].size);
  tether.setPosition(t.x, t.y).setScale(t.scaleX, 1).setRotation(t.rotation).setVisible(true);
}

/** Ticks Hopwire's links stay on screen after each strike (specs/011-new-weapons-1 FR-002). */
export const HOPWIRE_LINK_TICKS = 12;

/** One straight link of a Hopwire strike, in world units. */
export interface Link {
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
}

/**
 * The links to draw at run tick `tick` for a Hopwire summary: from the holder to the first hit
 * enemy and between hit enemies, for `HOPWIRE_LINK_TICKS` ticks after the strike (the strike
 * happens during tick `lastStrike.tick`, which the run shows next as `lastStrike.tick + 1`); none
 * before the first strike or after that.
 */
export function hopwireLinks(
  summary: { readonly lastStrike: HopwireStrike | null },
  tick: number,
): Link[] {
  const strike = summary.lastStrike;
  if (strike === null) return [];
  const age = tick - strike.tick;
  if (age < 1 || age > HOPWIRE_LINK_TICKS) return [];
  const links: Link[] = [];
  for (let i = 1; i < strike.points.length; i++) {
    const from = strike.points[i - 1]!;
    const to = strike.points[i]!;
    links.push({ fromX: from.x, fromY: from.y, toX: to.x, toY: to.y });
  }
  return links;
}

/** Ticks Tagalong's tracers stay on screen after each volley (specs/012-new-weapons-2 FR-002). */
export const TAGALONG_TRACER_TICKS = 8;

/**
 * The tracers to draw at run tick `tick` for a Tagalong summary: one per shot of the last volley,
 * from the shooting drone's current spot to the target's centre at the shot, for
 * `TAGALONG_TRACER_TICKS` ticks after the volley (shown from `lastVolley.tick + 1`, as Hopwire's
 * links); none before the first volley or after that.
 */
export function tagalongTracers(
  summary: {
    readonly drones: readonly Point[];
    readonly lastVolley: {
      readonly tick: number;
      readonly shots: readonly { readonly drone: number; readonly target: Point }[];
    } | null;
  },
  tick: number,
): Link[] {
  const volley = summary.lastVolley;
  if (volley === null) return [];
  const age = tick - volley.tick;
  if (age < 1 || age > TAGALONG_TRACER_TICKS) return [];
  const tracers: Link[] = [];
  for (const shot of volley.shots) {
    const drone = summary.drones[shot.drone];
    if (drone === undefined) continue;
    tracers.push({ fromX: drone.x, fromY: drone.y, toX: shot.target.x, toY: shot.target.y });
  }
  return tracers;
}

/** Ticks Swath's bars stay on screen after each swipe (specs/012-new-weapons-2 FR-002). */
export const SWATH_BAR_TICKS = 10;

/** One Swath bar to draw, in world units: its centre, its length along and width across, its angle. */
export interface SwathBar {
  readonly x: number;
  readonly y: number;
  readonly length: number;
  readonly width: number;
  /** Radians, from `Math.atan2` (view-only math). */
  readonly rotation: number;
}

/**
 * The bars to draw at run tick `tick` for a Swath summary held by `holder` (its drawn centre): one
 * per direction of the last swipe, from the holder's centre `reach` long along it and `width` wide,
 * for `SWATH_BAR_TICKS` ticks after the swipe (shown from `lastSwipe.tick + 1`, as Hopwire's links);
 * none before the first swipe or after that.
 */
export function swathBars(
  summary: {
    readonly reach: number;
    readonly width: number;
    readonly lastSwipe: { readonly tick: number; readonly directions: readonly Point[] } | null;
  },
  holder: Point,
  tick: number,
): SwathBar[] {
  const swipe = summary.lastSwipe;
  if (swipe === null) return [];
  const age = tick - swipe.tick;
  if (age < 1 || age > SWATH_BAR_TICKS) return [];
  return swipe.directions.map((u) => ({
    x: holder.x + (u.x * summary.reach) / 2,
    y: holder.y + (u.y * summary.reach) / 2,
    length: summary.reach,
    width: summary.width,
    rotation: Math.atan2(u.y, u.x),
  }));
}

/** Draws `object` (a `weapon.swathBar` or Crosscut's `weapon.crosscutBar` object) as `bar` and shows it. */
export function drawSwathBar(
  object: VisualObject,
  bar: SwathBar,
  key: 'weapon.swathBar' | 'weapon.crosscutBar' = 'weapon.swathBar',
): void {
  const size = VISUALS[key].size;
  object
    .setPosition(bar.x, bar.y)
    .setScale(bar.length / size, bar.width / size)
    .setRotation(bar.rotation)
    .setVisible(true);
}

/** Ticks Emberstep's tiles stay brighter after each burn (specs/012-new-weapons-2 FR-002). */
export const EMBER_GLOW_TICKS = 4;

/** Opacity of Emberstep's tiles while they glow after a burn (the resting one is the manifest's). */
export const EMBER_GLOW_ALPHA = 0.55;

/**
 * Whether Emberstep's tiles glow for a burn timer `cooldown` of `ticks` ticks between burns: for
 * `EMBER_GLOW_TICKS` ticks from each burn, when the timer was just reset to `ticks`.
 */
export function emberGlow(cooldown: number, ticks: number): boolean {
  return cooldown <= ticks && ticks - cooldown < EMBER_GLOW_TICKS;
}

/**
 * Draws `object` (a `weapon.emberTile` or Cinderpath's `weapon.cinderTile` object) as a tile centred
 * `x, y` of half side `half`.
 */
export function drawEmberTile(
  object: VisualObject,
  x: number,
  y: number,
  half: number,
  glow: boolean,
  key: 'weapon.emberTile' | 'weapon.cinderTile' = 'weapon.emberTile',
): void {
  const visual = VISUALS[key];
  object
    .setPosition(x, y)
    .setScale((2 * half) / visual.size)
    .setFillStyle(visual.color, glow ? EMBER_GLOW_ALPHA : visual.alpha)
    .setVisible(true);
}

/** Ticks a Stamper impact flash stays on screen after its block lands (specs/011-new-weapons-1 FR-002). */
export const STAMPER_FLASH_TICKS = 8;

/** How many times the impact side a Stamper block is drawn when it is dropped. */
export const STAMPER_DROP_SCALE = 2;

/**
 * Side of a falling Stamper block drawn `landsIn` ticks (fractional between ticks) before it lands
 * on an impact square of side `impactSide`: `STAMPER_DROP_SCALE` times that side when dropped,
 * shrinking evenly to the impact side as it lands.
 */
export function stamperBlockSide(landsIn: number, impactSide: number): number {
  const left = Math.min(Math.max(landsIn, 0), STAMPER_FALL_TICKS) / STAMPER_FALL_TICKS;
  return impactSide * (1 + (STAMPER_DROP_SCALE - 1) * left);
}

/** Shows `object` (drawing the visual `key`) as a square of side `side` world units centred on (x, y). */
export function drawSquare(
  object: VisualObject,
  key: ShapeKey,
  x: number,
  y: number,
  side: number,
): void {
  object
    .setPosition(x, y)
    .setScale(side / VISUALS[key].size)
    .setVisible(true);
}

/** Where and at which run tick a Stamper block lands, as the view remembers it for its flash. */
export interface Landing {
  readonly x: number;
  readonly y: number;
  readonly tick: number;
}

/**
 * The landings the view keeps at run tick `tick`: those of `known` whose flash can still show (or
 * that are still to come), plus one for each block of `falling` not known yet (it lands at
 * `tick + landsIn`, since the core lands a block on the step that brings `landsIn` to 0).
 */
export function trackLandings(
  known: readonly Landing[],
  falling: readonly FallingBlock[],
  tick: number,
): Landing[] {
  const kept = known.filter((landing) => tick - landing.tick < STAMPER_FLASH_TICKS);
  for (const block of falling) {
    const landsAt = tick + block.landsIn;
    const seen = kept.some((l) => l.x === block.x && l.y === block.y && l.tick === landsAt);
    if (!seen) kept.push({ x: block.x, y: block.y, tick: landsAt });
  }
  return kept;
}

/** The landings whose impact flash shows at run tick `tick`: for `STAMPER_FLASH_TICKS` ticks from the landing. */
export function impactFlashes(landings: readonly Landing[], tick: number): Landing[] {
  return landings.filter((l) => tick >= l.tick && tick - l.tick < STAMPER_FLASH_TICKS);
}

/** A Skimmer tile as the view tracks it: an id of its own and its positions at two ticks. */
export interface TrackedTile {
  readonly id: number;
  /**
   * Whether it is a Scatterskim shard, the run tick it was thrown (or split) and its direction: the
   * same for one tile all its life, never shared.
   */
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly px: number;
  readonly py: number;
  /** Run tick of `x`, `y`. */
  readonly tick: number;
}

/**
 * The Skimmer tiles the view draws at run tick `tick`, from those of `known`: a tile seen before
 * keeps its id and, once the tick moves on, its last position becomes the previous one, so it is
 * drawn between ticks like a Bolt; a new tile gets an id from `nextId` and starts where it is. Tiles
 * no longer in flight are dropped.
 */
export function trackTiles(
  known: readonly TrackedTile[],
  tiles: readonly Tile[],
  tick: number,
  nextId: () => number,
): TrackedTile[] {
  return tiles.map((tile) => {
    const key = `${tile.shard ? 'shard' : 'tile'}:${tick - tile.age}:${tile.dx}:${tile.dy}`;
    const seen = known.find((t) => t.key === key);
    if (seen === undefined) {
      return { id: nextId(), key, x: tile.x, y: tile.y, px: tile.x, py: tile.y, tick };
    }
    if (seen.tick === tick) return seen;
    return { id: seen.id, key, x: tile.x, y: tile.y, px: seen.x, py: seen.y, tick };
  });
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

interface Slot<T> {
  readonly object: T;
  /** Id of the entity this object draws, or -1 while free. */
  id: number;
  /** Frame number of the last `sync` that drew this slot. */
  seen: number;
}

/** What a pool needs of its objects: they can be hidden. */
export interface Hideable {
  setVisible(value: boolean): unknown;
}

/**
 * A fixed number of objects, created once and reused, so drawing never creates or destroys game
 * objects. Each frame `sync` matches the objects to entities by id: an entity keeps its object for
 * as long as it lives, unused objects are hidden.
 */
export class IdPool<T extends Hideable> {
  readonly objects: readonly T[];
  private readonly slots: Slot<T>[];
  private readonly byId = new Map<number, Slot<T>>();
  private frame = 0;

  constructor(objects: readonly T[]) {
    this.slots = objects.map((object) => ({ object, id: -1, seen: -1 }));
    this.objects = objects;
  }

  /**
   * Calls `draw` with the object of each entity of `entities` (at most the pool capacity; the
   * others are not drawn) and hides the objects of entities gone. `draw` shows the object.
   */
  sync<E extends { readonly id: number }>(
    entities: readonly E[],
    draw: (object: T, entity: E) => void,
  ): void {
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
      draw(slot.object, entity);
    }
  }

  /** The object drawing the entity `id` since the last `sync`, if any. */
  objectOf(id: number): T | undefined {
    return this.byId.get(id)?.object;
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

/** An `IdPool` of one shape key, drawing each entity at its interpolated position. */
export class VisualPool {
  private readonly pool: IdPool<VisualObject>;

  constructor(scene: Phaser.Scene, key: ShapeKey, capacity: number) {
    this.pool = new IdPool(
      Array.from({ length: capacity }, () => addVisual(scene, key, 0, 0).setVisible(false)),
    );
  }

  get objects(): readonly VisualObject[] {
    return this.pool.objects;
  }

  /**
   * Draws `entities` (at most the pool capacity) at their interpolated positions, then calls `each`
   * (when given) with each drawn object and its entity.
   */
  sync<E extends Positioned>(
    entities: readonly E[],
    alpha: number,
    each?: (object: VisualObject, entity: E) => void,
  ): void {
    this.pool.sync(entities, (object, entity) => {
      const { x, y } = interpolate(entity, alpha);
      object.setPosition(x, y).setVisible(true);
      each?.(object, entity);
    });
  }

  /** Hides every object and forgets all entities. */
  clear(): void {
    this.pool.clear();
  }
}
