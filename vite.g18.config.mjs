// Standalone candidate only: no changes to legacy build inputs or published Pages.
import {defineConfig} from 'vite';
export default defineConfig({base:'./',build:{outDir:'dist-g18',emptyOutDir:true,assetsInlineLimit:0,rollupOptions:{input:{reforged:'bridgebound/g18-reforged-review.html',g21ContentView:'bridgebound/g21-content-view.mjs'},output:{entryFileNames:'assets/[name].js'}}}});
