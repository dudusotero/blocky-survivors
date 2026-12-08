import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the same build works at a domain root and under a sub-path
  // such as a GitHub Pages project site.
  base: './',
  build: {
    target: 'es2022',
    // Phaser alone is larger than Vite's default 500 kB warning threshold.
    chunkSizeWarningLimit: 2000,
  },
});
