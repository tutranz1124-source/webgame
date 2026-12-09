# G03-B / Branch 3.1 — creature attachment foundation
Base: d761046e075f517d101d5fac08d599e55f898d02ddb4bbea204ad20ce77f9247 (I3F).
Topic branch: topic/g03-b-creature-sockets. This is a temporary isolated contribution to G03-B, not an additional permanent development track. The existing parallel tracks retain their ownership.

## Changes
- `experiments/three-lab/creature/sockets.mjs`: render-only, deterministic body-local socket frames for 17 anatomical attachment locations. Samples the existing sculpted shape and actual posed torso scale, including nonuniform deformation. Returns a right-handed orientation basis and optional inward seam overlap.
- `experiments/three-lab/anatomy-sockets.test.mjs`: five native Node test cases (85 profile/socket combinations in the frame test).
- No renderer, gameplay, package, UI, branch integration or deployment changes. No new dependencies.

## Requested wiring (G03-B + G03-D)
Use socketFrame after final core scale and before posing dependent appendages. Pass the actual core.scale.toArray() and core.position.toArray(). Position attachment group under body, not under the already-scaled core; use the returned x/y/z columns to orient a Y-up attachment. For root-space IK hip targets, transform returned position through body.matrix exactly once. Start with gland, gut and antenna bases; preserve existing animation timing, rank/visibility and IK. Eye/jaw/arm socket recipes are starting art defaults, not approved final silhouettes. Existing organ meshes need suitable overlap and orientation and visual adjustment in browser. Do not use socketFrame as authoritative collision or hitbox logic.

## Acceptance
Native Node tests and browser/visual/GPU verification have not been executed as part of this commit creation. The package's existing test:3d glob includes the new root test. Run node --test experiments/three-lab/anatomy-sockets.test.mjs and npm run test:3d on the integrated checkout. The module is intentionally not yet wired to the active renderer; no visible art change claimed. Curved organ necks, growth/fusion, real roll animation, and frame caching/profiling remain subsequent work. Analytic surface is an approximation of the tessellated rendered mesh; inspect seam intersection visually.

### Post-commit native verification
Node v22.16.0: all 5/5 socket tests passed (0 failures) in an isolated local copy. Git SHA-256 blob hashes for anatomy.mjs, sockets.mjs and anatomy-sockets.test.mjs exactly matched the committed tree. This is native execution of the verified module/test sources, not a full repository checkout. GitHub DNS is unavailable in the local test environment. Full build, other suites, renderer wiring, WebGL and FPS acceptance remain open. Tested source commit: 58907afba6c4fe02bb9f99c0ec75dea978e384290211e3954f9b9fda48ac6ab9.
