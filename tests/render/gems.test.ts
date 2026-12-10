import { describe, expect, it } from 'vitest';
import { gemVisual } from '../../src/render/gems';
import { resolveMerges } from '../../src/render/gemMerges';

describe('gem look by value (specs/015-merging-gems R7)', () => {
  it('draws 1 small, 2 to 9 medium and 10 or more large', () => {
    expect(gemVisual(1)).toBe('pickup.xp');
    expect(gemVisual(2)).toBe('pickup.xpMedium');
    expect(gemVisual(9)).toBe('pickup.xpMedium');
    expect(gemVisual(10)).toBe('pickup.xpLarge');
  });
});

describe('resolveMerges (specs/015-merging-gems R6)', () => {
  it('follows a cap merge whose gem is absorbed later to the gem that remains', () => {
    const records = [
      { id: 1, x: 10, y: 20, into: 2 },
      { id: 2, x: 30, y: 40, into: 3 },
    ];
    expect(resolveMerges(records, new Set([3]))).toEqual([
      { id: 1, x: 10, y: 20, target: 3 },
      { id: 2, x: 30, y: 40, target: 3 },
    ]);
  });

  it('gives no slide for a chain ending at a gem no longer on the field', () => {
    const records = [
      { id: 1, x: 0, y: 0, into: 2 },
      { id: 4, x: 0, y: 0, into: 5 },
    ];
    expect(resolveMerges(records, new Set([5]))).toEqual([{ id: 4, x: 0, y: 0, target: 5 }]);
  });
});
