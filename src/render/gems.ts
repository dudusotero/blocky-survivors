/** The three gem looks, small to large (specs/015-merging-gems R7). */
export type GemKey = 'pickup.xp' | 'pickup.xpMedium' | 'pickup.xpLarge';

/** The gem keys, small to large. */
export const GEM_KEYS: readonly GemKey[] = ['pickup.xp', 'pickup.xpMedium', 'pickup.xpLarge'];

/** The look of a gem of `value`: 1 small, 2 to 9 medium, 10 or more large (FR-006). */
export function gemVisual(value: number): GemKey {
  if (value >= 10) return 'pickup.xpLarge';
  if (value >= 2) return 'pickup.xpMedium';
  return 'pickup.xp';
}
