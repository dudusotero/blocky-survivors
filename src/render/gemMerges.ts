import type { MergeRecord } from '../core/types';

/** One absorbed gem to slide: from its last position into the gem that remains on the field. */
export interface MergeSlide {
  /** The absorbed gem's id. */
  readonly id: number;
  readonly x: number;
  readonly y: number;
  /** The gem the chain of records ends at, present on the field. */
  readonly target: number;
}

/**
 * Resolves the merge records of a frame (in order, over its ticks) to the gems that remain: a
 * record's `into` may be absorbed by a later record, so each chain is followed to its end
 * (specs/015-merging-gems research.md R6). A chain that ends at a gem no longer on the field
 * (collected later in the frame) gives no slide.
 */
export function resolveMerges(
  records: readonly MergeRecord[],
  liveIds: { has(id: number): boolean },
): MergeSlide[] {
  const joined = new Map<number, number>();
  for (const record of records) joined.set(record.id, record.into);
  const slides: MergeSlide[] = [];
  for (const record of records) {
    let target = record.into;
    // Each id is absorbed at most once, so the chain is no longer than the records.
    for (let steps = 0; steps < records.length; steps++) {
      const next = joined.get(target);
      if (next === undefined) break;
      target = next;
    }
    if (liveIds.has(target)) slides.push({ id: record.id, x: record.x, y: record.y, target });
  }
  return slides;
}
