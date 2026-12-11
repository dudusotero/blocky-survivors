import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** The game version from package.json, sent by co-op so the relay pairs only equal versions. */
const version = (
  JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

export default defineConfig({
  // Relative asset paths, so the same build works at a domain root and under a sub-path
  // such as a GitHub Pages project site.
  base: './',
  define: {
    // specs/021-online-coop research.md R11; read through src/net/version.ts.
    __GAME_VERSION__: JSON.stringify(version),
  },
  build: {
    target: 'es2022',
    // Phaser alone is larger than Vite's default 500 kB warning threshold.
    chunkSizeWarningLimit: 2000,
  },
});
