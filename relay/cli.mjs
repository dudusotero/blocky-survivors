// Entry of `pnpm relay` (specs/021-online-coop research.md R1): loads the relay's TypeScript through
// Vite's runnerImport, as lab/cli.mjs does for the balance lab, and starts it on the loopback
// interface. Stop it with Ctrl+C.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const path = fileURLToPath(new URL('./server.ts', import.meta.url));
const { module: relay } = await runnerImport(path, { configFile: false, logLevel: 'silent' });
const port = relay.parsePort(process.argv.slice(2));
if (typeof port === 'string') {
  process.stderr.write(`${port}\n`);
  process.exit(1);
}
try {
  await relay.startRelay(port);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
