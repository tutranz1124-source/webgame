# Mutation Mayhem — 3D Combat

**Active development:** Three.js / WebGL2, G02.I3F. **Working title, not cleared for commercial use.** The 3D game is the sole root Vite entry on this development branch. Previous Canvas/Phaser playable entry and npm offline preview command are retired. The nested lab URL redirects to the root. Historical source, assets, docs and tests remain available for migration/regression purposes; archive branch: `archive/pre-3d-cutover-i3d`. Main and public Pages are not promoted by this change.

## Run
Node 22 (repository engine range).
```sh
npm install
npm run dev
```
Open the root URL printed by Vite. No nested dependency installation is required. For production verification: `npm run build`, `npm test`, `npm run test:3d`. Install and lockfile generation, native tests, browser and mobile performance validation remain open.

The current 3D prototype uses survivor XP and mutation fixtures, not the old idle gold economy or persistent save. Those features need a separate migration if retained. See [3D technical notes](experiments/three-lab/README.md) and [original design documentation](docs/G00_10_MASTER_GDD_AND_TECHNICAL_FEASIBILITY.md).

## Product principles
Organic non-human stick monsters, satisfying combat animation, adaptive physical evolution, ability fusion and power at a price. Local-first, no mandatory cloud dependency, and use verified permissively licensed tools/assets where useful. Preserve authoritative combat logic; 3D feedback is cosmetic. No release or monetization approval.
