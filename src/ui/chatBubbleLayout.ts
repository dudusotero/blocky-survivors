import type { HeroKind } from '../core/types';
import type { ButtonRect } from './optionsLayout';

/**
 * Where the co-op chat bubbles sit in a run (specs/027-coop-quick-chat research.md R8) and on the
 * room screen (R11, `placeRoomBubbles`), in CSS px. In a run:
 * over the sender's hero while its feet point is inside the screen, else at the screen's edge on the
 * line from the screen's centre toward the feet point, moved inward clear of the HUD. Bubbles never
 * overlap: in player id order, one that would overlap a bubble already placed moves up above it.
 * Pure, unit-tested at phone and desktop sizes.
 */

/** Gap between a bubble and the tag under it, and between stacked bubbles. */
const BUBBLE_GAP = 2;
/** Room kept between an edge bubble and the screen's edge. */
const EDGE_INSET = 8;
/** Step of the move inward along the line for a clear place. */
const EDGE_STEP = 4;

/** One bubble to place: its sender, the hero's feet point, the top of its tag and the bubble's size. */
export interface RunBubbleEntry {
  readonly player: number;
  readonly feetX: number;
  readonly feetY: number;
  /** Top of the tag above the hero (or where it would be, for the local hero, which has none). */
  readonly tagTop: number;
  readonly width: number;
  readonly height: number;
}

/** A placed bubble. */
export interface PlacedBubble {
  readonly player: number;
  readonly place: 'hero' | 'edge';
  readonly rect: ButtonRect;
}

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function clampInside(rect: ButtonRect, width: number, height: number): ButtonRect {
  return {
    ...rect,
    x: Math.max(0, Math.min(width - rect.width, rect.x)),
    y: Math.max(0, Math.min(height - rect.height, rect.y)),
  };
}

/** Whether the feet point lies inside the `width` × `height` screen (its edges included). */
export function feetInView(x: number, y: number, width: number, height: number): boolean {
  return x >= 0 && x <= width && y >= 0 && y <= height;
}

/** The bubble of a hero out of view: on the centre-to-feet line, inside the edge, clear of `avoid`. */
function edgeRect(
  entry: RunBubbleEntry,
  width: number,
  height: number,
  avoid: readonly ButtonRect[],
): ButtonRect {
  const cx = width / 2;
  const cy = height / 2;
  const vx = entry.feetX - cx;
  const vy = entry.feetY - cy;
  const length = Math.hypot(vx, vy);
  const dx = vx / length;
  const dy = vy / length;
  const halfW = Math.max(0, cx - entry.width / 2 - EDGE_INSET);
  const halfH = Math.max(0, cy - entry.height / 2 - EDGE_INSET);
  let along = Math.min(
    dx === 0 ? Infinity : halfW / Math.abs(dx),
    dy === 0 ? Infinity : halfH / Math.abs(dy),
  );
  const at = (s: number): ButtonRect => ({
    x: cx + dx * s - entry.width / 2,
    y: cy + dy * s - entry.height / 2,
    width: entry.width,
    height: entry.height,
  });
  let rect = at(along);
  // Blocked by the HUD: moved in along the same line, toward the screen centre, until clear.
  while (along > 0 && avoid.some((r) => overlaps(r, rect))) {
    along = Math.max(0, along - EDGE_STEP);
    rect = at(along);
  }
  return rect;
}

/**
 * Places the bubbles of `entries` (in player id order) on a `width` × `height` screen, edge
 * bubbles clear of every rectangle of `avoid`.
 */
export function placeRunBubbles(
  entries: readonly RunBubbleEntry[],
  width: number,
  height: number,
  avoid: readonly ButtonRect[],
): PlacedBubble[] {
  const placed: PlacedBubble[] = [];
  for (const entry of [...entries].sort((a, b) => a.player - b.player)) {
    const hero = feetInView(entry.feetX, entry.feetY, width, height);
    let rect = hero
      ? clampInside(
          {
            x: entry.feetX - entry.width / 2,
            y: entry.tagTop - BUBBLE_GAP - entry.height,
            width: entry.width,
            height: entry.height,
          },
          width,
          height,
        )
      : edgeRect(entry, width, height, avoid);
    // Up above any bubble it overlaps; if that leaves the screen, under the lowest one instead.
    for (let tries = 0; tries <= placed.length; tries++) {
      const hit = placed.find((other) => overlaps(other.rect, rect));
      if (hit === undefined) break;
      const up = hit.rect.y - BUBBLE_GAP - rect.height;
      if (up >= 0) {
        rect = { ...rect, y: up };
      } else {
        const lowest = Math.max(...placed.map((other) => other.rect.y + other.rect.height));
        rect = { ...rect, y: Math.min(height - rect.height, lowest + BUBBLE_GAP) };
        break;
      }
    }
    placed.push({ player: entry.player, place: hero ? 'hero' : 'edge', rect });
  }
  return placed;
}

/** One bubble of the room screen: its sender, the hero they picked (null: none yet) and its size. */
export interface RoomBubbleEntry {
  readonly player: number;
  readonly hero: HeroKind | null;
  readonly width: number;
  readonly height: number;
}

/** A placed bubble of the room screen. */
export interface PlacedRoomBubble {
  readonly player: number;
  readonly place: 'card' | 'status';
  readonly rect: ButtonRect;
}

/**
 * Places the bubbles of the room screen (research.md R11) in player id order: centred at the top
 * edge of the card of the hero the sender picked, stacked downward when several share a card; a
 * sender without a pick goes just above the status line, stacked upward, so the line stays readable.
 */
export function placeRoomBubbles(
  entries: readonly RoomBubbleEntry[],
  cards: readonly { readonly hero: HeroKind; readonly rect: ButtonRect }[],
  status: ButtonRect,
): PlacedRoomBubble[] {
  const next = new Map(cards.map((card) => [card.hero, card.rect.y]));
  let statusTop = status.y;
  return [...entries]
    .sort((a, b) => a.player - b.player)
    .map(({ player, hero, width, height }) => {
      const card = cards.find((c) => c.hero === hero);
      const under = card?.rect ?? status;
      const x = under.x + (under.width - width) / 2;
      if (card === undefined) {
        statusTop -= BUBBLE_GAP + height;
        return { player, place: 'status', rect: { x, y: statusTop, width, height } };
      }
      const y = next.get(card.hero)!;
      next.set(card.hero, y + height + BUBBLE_GAP);
      return { player, place: 'card', rect: { x, y, width, height } };
    });
}
