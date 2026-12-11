// Which pages may open the relay Worker (specs/023-relay-online data-model.md "Origin rule",
// research.md R3): the game's production site and its pull request previews, and under
// `pnpm relay:worker` (local mode) also pages served from localhost or 127.0.0.1. A request
// without an Origin is refused. Pure.

const PRODUCTION = 'https://blocky-survivors.dudusotero.workers.dev';
const PREVIEW = /^https:\/\/pr-[0-9]+-blocky-survivors\.dudusotero\.workers\.dev$/;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1):[0-9]{1,5}$/;

/** Whether a page from `origin` may use the relay in `mode`. */
export function originAllowed(origin: string | null, mode: 'deployed' | 'local'): boolean {
  if (origin === null) return false;
  if (origin === PRODUCTION || PREVIEW.test(origin)) return true;
  return mode === 'local' && LOCAL.test(origin);
}
