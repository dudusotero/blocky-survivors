/** The local relay's address (`pnpm relay`, specs/021-online-coop research.md R1). */
export const LOCAL_RELAY = 'ws://localhost:8787';

/**
 * The relay address for this page (research.md R11): a non-empty `configured` value (the build
 * setting `VITE_RELAY_URL`) wins; else the local relay on a page served from `localhost` or
 * `127.0.0.1`; else null, and co-op stays hidden.
 */
export function relayAddress(configured: string | undefined, hostname: string): string | null {
  if (configured !== undefined && configured !== '') return configured;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return LOCAL_RELAY;
  return null;
}
