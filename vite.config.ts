import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { rollupOptions: { input: { game: 'index.html', creature: 'experiments/three-lab/creature/preview.html', bridgebound: 'bridgebound/index.html' } } } });
