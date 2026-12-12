/** The part of `navigator` that says whether the player has interacted with the page. */
export interface ActivationSource {
  readonly userActivation?: { readonly hasBeenActive: boolean };
}

/**
 * Whether the browser reports that the player has interacted with the page, after which it lets the
 * page play sound (specs/032-opening-sound research.md R2). Read it inside an input's handler, where
 * the report already counts that input: Esc or Shift alone leaves it false. A browser without the
 * report counts every input.
 */
export function pageActivated(nav: ActivationSource = navigator): boolean {
  return nav.userActivation?.hasBeenActive ?? true;
}
