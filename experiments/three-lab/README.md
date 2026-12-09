# G02.I3A — Three.js Combat Lab (experimental, unvalidated runtime)

This is an isolated WebGL2 rendering spike, not a replacement for the idle arena or Phaser game. It reuses VisualCombat and weaponPose. The simulation retains its original 1800-unit world, survivor XP/level-ups and spawn behavior; preset mutation ranks are fixtures for inspection. Auto movement is a lab-only simple avoidance heuristic, not the idle arena AI. There is no persistence, economy or shop. No externally hosted runtime assets.

## Run locally
Use the repository's supported Node 22 version. From the repository root:

```sh
npm install
npm run dev
```

Open the root Vite URL; the previous nested path redirects to it. Root Vite serves the lab entry and bundles its local imports. Test WebGL2 on a real browser; dependency installation and browser execution have not been performed in the connector environment. Commit a generated lockfile after successful installation, then use npm ci for repeatability. No Pages deployment configured.

## Third-party policy
- Three.js 0.180.0, MIT: https://github.com/mrdoob/three.js/tree/r180 — retain upstream copyright and MIT license with distributed builds.
- Phaser remains unchanged in the existing application. Use Blender/glTF for authored rigged models when necessary.
- Evaluate Rapier (Apache-2.0) only for demonstrated physics needs; do not introduce a competing authoritative simulation.
- GSAP is optional for visual timelines under its own license. Prefer sim-time animation for combat.
- Kenney asset pages offer CC0 assets (verify the exact download); Quaternius licenses vary by kit. Check exact pack license and retain provenance before importing any assets. No third-party art files included in this spike.

## Acceptance gate before renderer migration
Confirm install/lockfile, real browser startup, WebGL2 support/fallback, mobile touch/manual movement, pause/restart, all presets, actual attack and XP flow; compare GPU draw calls, frame time and memory at representative enemy counts on desktop and target mobile. Current mesh-per-part implementation prioritizes shape and rig exploration, not optimized horde rendering. Add instancing or mesh merging only when profiling shows the need. Archived Canvas source is available for rollback, not a second active entry. 3D warning telegraphs, damage feedback, full death/fusion animation, UI parity and production build pipeline are incomplete. Do not ship as main. Syntax parsed via JS harness; no browser/runtime or native package install verification.

## G02.I3B — Enemy combat personality and telegraphs

- Distance-driven gait profiles for five creature types, retaining the previous movement state between fixed simulation steps. Restart resets player gait; enemy rigs keep their own state.
- Enemy animation uses actual windup and recovery remaining times. Charger leans and opens its jaw, elite changes body proportions, and shooter uses a smaller windup deformation.
- Charger and shooter face the locked attack direction instead of rotating toward the moving player during a committed attack.
- Ground telegraphs follow actual spawn timing, charger distance and hit radius, shooter ray length clipped to arena boundaries, and elite blast radius. These are render-only; existing damage and hit tests are unchanged. Warning groups are removed along with enemy rigs and on restart.
- No extra dependencies beyond Three.js. Warning lanes use overlapping translucent primitive meshes, so the visual fill can be brighter at joins. Gait is procedural, not foot-plant IK.

### Checks
```sh
node --test experiments/three-lab/motion.test.mjs
node --check experiments/three-lab/main.mjs
```
Six pure motion/telegraph test callbacks passed in the connector's in-memory JS assertion harness; renderer syntax parsed there. Native test execution, Three.js installation and WebGL browser smoke tests remain unverified because the available local environment cannot resolve GitHub/npm network hosts. Run the commands above and the local browser checklist before making release decisions. No change to main, Canvas arena, or production game.

## G02.I3C — Advanced organic creature anatomy

Five deterministic sculpt profiles deform shared sphere topology into asymmetric, lobed, pear-shaped torsos with distinct base dimensions and roughness. The renderer uses Three.js LatheGeometry for tapered overlapping limb segments, and BufferGeometryUtils.mergeGeometries for a single shared tooth mesh. Eyes sit inside flesh sockets and blink; jaws expand during attacks; skin, gland and gut have bounded breathing/jiggle in simulation time. Reduced motion disables secondary motion. Geometries and materials are created once and reused across actors. No new dependency, external art, or simulation change.

The silhouette remains a lightweight stylized monster design, not a continuous skin or skeletal mesh. Art quality, visibility of facial details, lighting, extra face draw calls and mobile GPU cost need a browser review; these are not measured improvements. Face materials and mouth size are artistic defaults. No browser render has been verified. Five pure anatomy test callbacks passed in a JS assertion harness; renderer syntax parsed. Run:
```sh
node --test experiments/three-lab/anatomy.test.mjs experiments/three-lab/motion.test.mjs
node --check experiments/three-lab/main.mjs
```
Next: grounded procedural IK and connected flexible limbs; only add further framework dependencies if a concrete need is demonstrated.

## G02.I3D — Grounded procedural IK and curved appendages

Render-only diagonal pairs (four legs) and alternating tripods (six legs) hold world-space stance anchors until a step is needed. Step duration adapts to travel and turn speed; bounded landing prediction helps at high movement speeds. Simulation time drives swing and pause; restart/reduced motion reset stance. Feet are constrained to the arena. Hip locations use the actual Three.js body transform, and an analytic two-link solver sets knees with an outward pole, allowing up to 1.3x elastic extension before clamping unreachable targets. Large discontinuities explicitly replant. Attack appendages now sample a shared Three.js QuadraticBezierCurve3 across three overlapping tapered segments; no new geometry per frame. No extra dependency or changes to authoritative gameplay.

Eight IK test callbacks passed in the in-memory JS harness. A separate 54,000-sample synthetic curved-path run (4/6 legs, scale 1/1.65, speeds 38/150/210 world units/s and speed ranks 0/1/3) found 265 clamped targets and 564 large-replant detections before the adaptive timing change, and zero of either afterwards. This uses fixed flat hip positions, not the complete animated body or browser; the replant detector counts only a particular large discontinuity during a stepping group. It is not a proof of zero foot sliding in real gameplay or a performance benchmark. Segmented limbs remain separate meshes, not a SkinnedMesh; extreme heading changes or unreachable goals may still replant or clamp. Additional arm segments add draw calls. Native Node and WebGL runtime/visual/FPS acceptance remain open.
```sh
node --test experiments/three-lab/ik.test.mjs experiments/three-lab/anatomy.test.mjs experiments/three-lab/motion.test.mjs
node --check experiments/three-lab/main.mjs
```
Next: event-driven impact and hit reactions; keep physics cosmetic until authoritative parity is demonstrated.

## G02.I3E — 3D-only active entry and event-driven impact feedback
Root index and package now use the Three.js renderer. Legacy Canvas/Phaser root entry and offline preview command are retired; old source/test fixtures remain for regression and archive recovery. Three.js is a root dependency; the duplicate nested manifest was removed. Legacy Phaser dependency remains for the historical TypeScript source and its typecheck. No changes to main or gh-pages. The 3D prototype has no old idle economy or saved progress; do not imply parity.

VisualCombat records up to 128 exact damage events at damage sites, including same-step deaths, actual capped damage, target ID, simulation time and approximate source-to-target direction. The renderer drains the journal and keeps at most 32 active events. Living creature bodies recoil, tilt, squash and briefly flash; up to 192 instanced particles share a geometry and material. No actual physics, hit stop, gameplay knockback or ragdoll. Reduced motion disables recoil and particles, but retains a brief damage indication. Multiple simultaneous hits on one target use the latest event for body pose; all retained events can emit particles. Defeat and pause freeze simulation-time feedback. No damage, health, collision, RNG or entity-ID semantics intentionally changed.

Four pure impact math callbacks passed in an in-memory assertion harness; renderer syntax parsed. Four native combat-event tests were added but not executed. Native full regression, dependency install/lockfile, browser and FPS acceptance remain open. Legacy documentation above describes historical stages; root README is the current entry contract.

## G02.I3F — Cause-specific creature death presentation
Impact events now carry attack kind and creature identity from the actual damage site. Elite death takes precedence over weapon styles; otherwise spit flattens the body (melt-like), slap launches it along the impact direction, bubble inflates then shrinks it (burst-like), electric damage produces damped shaking, and other causes collapse. Shared ground shockwaves accompany bubble and elite deaths. The existing impact particles are used; no true fluid, fragmentation, rigid-body ragdoll or knockback simulation is introduced.

The renderer transfers dead enemy rigs out of the live actor map, retaining at most 16 corpses for .48–.90 simulation seconds. A fatal event for an enemy not rendered before can reconstruct its cosmetic rig from the event. Dead enemies remaining in a simulation snapshot are not recreated as live actors. Death events are consumed before the shorter impact-particle history is capped. Corpse warning groups and floating shadows are removed; restart and reduced motion clear corpse objects and rings. Shared geometry/materials remain reusable. Corpse expiry uses simulation time, so pause and defeat freeze presentation until restart/resume. Player defeat still uses the existing defeat flow rather than an animated player death.

Five pure death test callbacks passed in an in-memory assertion harness after correcting floating-point expiry at the exact duration boundary. Renderer JS syntax parsed. Existing native impact-event tests were extended for cause/creature metadata, but native tests, TypeScript build, dependency installation, WebGL rendering and GPU performance are not verified. No main or Pages deployment. Next: biological fusion transition and mutation anatomy continuity; then measured rendering optimization.
