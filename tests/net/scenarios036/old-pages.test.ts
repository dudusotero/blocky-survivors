import { expect, it } from 'vitest';
import { failures } from './sweep';

// specs/036-quick-returns-three SC-005: pages that send no count (as pages of v0.29) with the new
// relay fail in no more timings than `main` does: 24 in the "drop" way and 23 in the "reload" way,
// three players, load 0.
it.each([
  ['drop', 24],
  ['reload', 23],
] as const)(
  'pages without the count, "%s": at most %i of 151 timings fail',
  (way, most) => {
    expect(failures({ count: 3, way, load: 0, noCount: true })).toBeLessThanOrEqual(most);
  },
  120_000,
);
