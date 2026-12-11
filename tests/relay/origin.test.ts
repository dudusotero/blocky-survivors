import { describe, expect, it } from 'vitest';
import { originAllowed } from '../../relay/origin';

// specs/023-relay-online SC-001, data-model.md "Origin rule".

describe('relay origin rule', () => {
  it('admits the production site and pull request previews in both modes', () => {
    for (const mode of ['deployed', 'local'] as const) {
      expect(originAllowed('https://blocky-survivors.dudusotero.workers.dev', mode)).toBe(true);
      expect(originAllowed('https://pr-157-blocky-survivors.dudusotero.workers.dev', mode)).toBe(
        true,
      );
    }
  });

  it('admits localhost and 127.0.0.1 in local mode only', () => {
    expect(originAllowed('http://localhost:4173', 'local')).toBe(true);
    expect(originAllowed('http://127.0.0.1:5173', 'local')).toBe(true);
    expect(originAllowed('http://localhost:4173', 'deployed')).toBe(false);
    expect(originAllowed('http://127.0.0.1:5173', 'deployed')).toBe(false);
  });

  it('refuses every other origin and a missing one', () => {
    for (const mode of ['deployed', 'local'] as const) {
      expect(originAllowed('https://example.com', mode)).toBe(false);
      expect(originAllowed('https://pr-x-blocky-survivors.dudusotero.workers.dev', mode)).toBe(
        false,
      );
      expect(
        originAllowed('https://blocky-survivors.dudusotero.workers.dev.example.com', mode),
      ).toBe(false);
      expect(originAllowed(null, mode)).toBe(false);
    }
  });
});
