# G03-B / Branch 3.2 — Organic growth and neck geometry

Parent: e10d01e1f89fdece7abf2014e0bab186a24b3f900ca9a6fb051127ba75252a02. Continue on topic/g03-b-creature-sockets. No modifications to other tracks or integration/release branches.

## Module contract
- growthProgress(elapsed,start,duration,reduced): smoothstep of simulation time; reduced motion jumps to complete at start. Caller must supply real simulation times; no timers or gameplay events generated.
- createNeck(rings=7,sides=10): reusable indexed mesh buffers in socket-local coordinates (+Y outward); default 72 vertices, 140 triangles, closed caps. No UVs.
- poseNeck(neck,type,{growth,flex,size}): updates existing positions and distal center in place; supports gland, gut, antenna and arm profiles. At zero growth all positions collapse and visible=false. The base is fixed; size is limited to .25–3 and flex clamped to +/-1. Defaults are art prototypes, not gameplay values.

## Wiring for integration
Parent a neck mesh to the attachment group positioned/oriented by socketFrame (Branch 3.1). Do not apply core scaling twice. Allocate one buffer per active neck, construct BufferGeometry attributes from positions and indices, set position.needsUpdate, recompute normals and bounds after pose updates; skip unchanged poses and invisible necks. Use matching torso material at the collar and overlap organ geometry at tip. Match organ position to neck.tip in socket-local coordinates; preserve existing attack and IK timing and visual rank rules. For existing arms use this only as a shoulder connector, not a competing limb solver. Dispose owned geometries when removed; do not dispose shared materials. Maintain simulation-time pause/restart and reduced-motion handling. Coordinate with engine owner for main.mjs wiring.

## Validation
Native Node 22.16.0 ran six new tests successfully in an isolated copy of the two new mjs files (not a full checkout). Expected Git SHA-256 blob hashes:
- growth.mjs: e6554f49f68bf51d969307f81e6d26eaa91e8c414b33b8584a888dcc5d45f716
- growth-neck.test.mjs: 8d1a1748938df23f7761ee63b0fb2b46dafb6007577acba039d233c451e7ecff
Tests cover growth timeline, closed indexed topology, sample outward winding, reusable buffers, tip flex and 96 parameter combinations. No WebGL, full suite, actual organ fit or FPS acceptance. Geometry is a separate overlapping tube, not a welded torso skin. Self-intersection at small growth or broad/high-curvature necks is not excluded by finite/topology tests; visual and geometry review required. No actual fusion event integration. No new dependency.
