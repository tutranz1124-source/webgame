import { defineConfig } from 'vite';
// Explicit opt-in artifact; never add the live review to the normal production inputs.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist-p2-playtest',
    emptyOutDir: true,
    rollupOptions: { input: { playtest: 'bridgebound/simulation-review.html' } }
  }
});
