import { describe, expect, it } from 'vitest';
import { openingLayout } from '../../src/ui/openingLayout';
import type { Rect } from '../../src/ui/selectLayout';
import { pressLink, releaseLink, TITLE_LINKS } from '../../src/ui/titleLinks';

const SOURCE = 'https://github.com/dudusotero/blocky-survivors';
const AUTHOR = 'https://github.com/dudusotero';

describe('title screen links (specs/028-opening-first FR-004)', () => {
  const { links } = openingLayout(390, 844).footer;
  const centre = (r: Rect): [number, number] => [r.x + r.width / 2, r.y + r.height / 2];
  const [source, author] = [centre(links[0]), centre(links[1])];
  const elsewhere: [number, number] = [195, 300];

  it('has the two addresses exactly', () => {
    expect(TITLE_LINKS).toEqual([
      { text: 'Source on GitHub', url: SOURCE },
      { text: 'by Eduardo Sotero', url: AUTHOR },
    ]);
  });

  it('opens a link only when the same pointer is released on it', () => {
    // The press only records which link it started on: it gives no address.
    expect(pressLink(links, 1, ...source)).toEqual({ pointerId: 1, index: 0 });
    expect(pressLink(links, 1, ...author)).toEqual({ pointerId: 1, index: 1 });
    expect(releaseLink(pressLink(links, 1, ...source), links, 1, ...source, false)).toBe(SOURCE);
    expect(releaseLink(pressLink(links, 1, ...author), links, 1, ...author, false)).toBe(AUTHOR);
  });

  it('opens nothing on any other release', () => {
    const press = pressLink(links, 1, ...source);
    expect(releaseLink(press, links, 1, ...elsewhere, false)).toBeNull();
    expect(releaseLink(press, links, 1, ...author, false)).toBeNull();
    expect(releaseLink(press, links, 2, ...source, false)).toBeNull();
    expect(releaseLink(press, links, 1, ...source, true)).toBeNull();
    expect(pressLink(links, 1, ...elsewhere)).toBeNull();
    expect(releaseLink(null, links, 1, ...source, false)).toBeNull();
  });
});
