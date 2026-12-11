# G03-B / Branch 3.3 — Mutation evolution and morphology

Parent: 2baba36b39998b8b6b15eb35c5577f5f5804b834c54b78a809c0f16175213a70. Continue on topic/g03-b-creature-sockets. No edits to renderer, core gameplay, package or other branches.

## Contract
- creatureMorphology(progression): read-only projection of existing weapon ranks 0–5 and passive ranks 0–3. Missing keys default to zero; invalid ranks and simultaneous shock with bubble/wiring reject explicitly. This is a render snapshot contract, not a validator of reachable progression histories.
- Returns stable organ IDs, socket/neck references matching 3.1/3.2, semantic shape/material tags, dimensions, neckSize, local decorative detail descriptors, and separate passive body descriptors. Each rank introduces a new decorative feature; no extra firing behavior.
- morphologyDelta(previous,next): compare plans from this module to retain organ nodes on rank changes and identify added/removed nodes and passive changes. Does not compute eligibility, choose fusion rank, or animate transitions. Only pass authoritative accepted snapshots; handle invalid snapshots at integration boundary without corrupting the existing rig.
- Fusion replaces bubble and wiring organ IDs with shock gut and paired antenna IDs; this is the post-fusion anatomy, not an implementation of I3G fusion animation.

## Integration
Compute plan on accepted progression changes or restart, not every frame. Use stable IDs to reuse nodes and details; map semantic shape/material tags to shared renderer assets. Place details under an unscaled organ group, not the scaled core organ mesh. Apply socketFrame and poseNeck to the attachment root; use neck.tip for the organ anchor except slappy, which must retain existing limb IK and attack pose (neck is shoulder connector only). Detail dimensions and offsets are render-space art defaults; do not use for collision, timing or damage. Body scale replaces existing health expansion, not additive; legTaper/legBands/skinPlates/nerveRidges are descriptors awaiting mesh implementations. Preserve base anatomy independently of mutation organs. Coordinate actual renderer wiring with engine track. Retire or animate removed IDs according to confirmed simulation events and reduced-motion policy; do not keep consumed weapons functionally active.

## Evidence
Native Node v22.16.0: 6/6 new tests passed in isolated local copies of module and test. Exhaustive rank snapshot test covers 1476 weapon combinations satisfying the numeric and exclusivity contract (including synthetic/unreachable histories), not spatial compatibility or all passive combinations. Tests check identity, monotonic detail count, finite dimensions, unique sockets, a simple protrusion bound, fusion snapshot diff and invalid input. Expected SHA-256 Git blob hashes:
- morphology.mjs: 9bfd093034ebfc49739bc138a65979197edb6c73e0a50fb905b5126cfc360746
- morphology.test.mjs: 4afe22d03ea66200b5889f5eb81adbcd9b91c88c081896facdfed24cb8cb8577

No WebGL, actual meshes for semantic shape tags, collision/occlusion clearance, fusion animation, full regression, or performance validation. No visible change in active renderer. No dependencies added.
