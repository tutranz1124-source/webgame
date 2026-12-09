# G02.I3A — Three.js Combat Lab (experimental, unvalidated runtime)

This is an isolated WebGL2 rendering spike, not a replacement for the idle arena or Phaser game. It reuses VisualCombat and weaponPose. The simulation retains its original 1800-unit world, survivor XP/level-ups and spawn behavior; preset mutation ranks are fixtures for inspection. Auto movement is a lab-only simple avoidance heuristic, not the idle arena AI. There is no persistence, economy or shop. No externally hosted runtime assets.

## Run locally
Use the repository's supported Node 22 version. From the repository root:

```sh
npm install
npm --prefix experiments/three-lab install --ignore-scripts
npm run dev
```

Open the nested path /experiments/three-lab/ on the Vite dev URL printed by the terminal. Root Vite serves the lab entry and bundles its local imports. Test WebGL2 on a real browser; dependency installation and browser execution have not been performed in the connector environment. Commit a generated lockfile after successful installation, then use npm ci for repeatability. No Pages deployment configured.

## Third-party policy
- Three.js 0.180.0, MIT: https://github.com/mrdoob/three.js/tree/r180 — retain upstream copyright and MIT license with distributed builds.
- Phaser remains unchanged in the existing application. Use Blender/glTF for authored rigged models when necessary.
- Evaluate Rapier (Apache-2.0) only for demonstrated physics needs; do not introduce a competing authoritative simulation.
- GSAP is optional for visual timelines under its own license. Prefer sim-time animation for combat.
- Kenney asset pages offer CC0 assets (verify the exact download); Quaternius licenses vary by kit. Check exact pack license and retain provenance before importing any assets. No third-party art files included in this spike.

## Acceptance gate before renderer migration
Confirm install/lockfile, real browser startup, WebGL2 support/fallback, mobile touch/manual movement, pause/restart, all presets, actual attack and XP flow; compare GPU draw calls, frame time and memory at representative enemy counts on desktop and target mobile. Current mesh-per-part implementation prioritizes shape and rig exploration, not optimized horde rendering. Add instancing or mesh merging only when profiling shows the need. Existing Canvas build remains the fallback. 3D warning telegraphs, damage feedback, full death/fusion animation, UI parity and production build pipeline are incomplete. Do not ship as main. Syntax parsed via JS harness; no browser/runtime or native package install verification.
