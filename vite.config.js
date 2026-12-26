import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base ensures the exact same bundle works on GitHub Pages subpaths
  // (e.g. /browser-internals-lab/) as well as Vercel root deployments.
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
  },
});
