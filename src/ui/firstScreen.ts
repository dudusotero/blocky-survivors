/** What a page load starts on (specs/028-opening-first research.md R3, specs/032-opening-sound FR-001). */
export interface FirstScreenInput {
  /** `?debug=1`: test mode. */
  readonly debug: boolean;
  /** `?debug=1&opening=1`: test mode follows normal play's start. */
  readonly opening: boolean;
  /** The page was opened by a valid room link and a relay address is known. */
  readonly joinsRoom: boolean;
}

/**
 * The first scene of a page load: `opening`, which shows the title screen and waits there for the
 * input that starts the opening, except for a room link, which goes through the select straight to
 * the friend menu, and for test mode without `?opening=1`.
 */
export function firstScreen({ debug, opening, joinsRoom }: FirstScreenInput): 'opening' | 'select' {
  if (joinsRoom) return 'select';
  return debug && !opening ? 'select' : 'opening';
}
