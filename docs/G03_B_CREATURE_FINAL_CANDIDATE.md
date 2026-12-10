# G03-B — Branch 3.9 final candidate handoff

Candidate code head: f6a16084db0f3eca5162e7c0c020110074097e0af05abaa0592d5625ba3bb61a. Branch: topic/g03-b-renderer-integration. This report supersedes earlier candidate notes where they conflict (especially external endpoint positions and Slobber support). Included architecture head 3e8b62c008f435abb04be97354fca7944f970c7c5cf04f1241967c4800752a8c, engine head e8efe9a3885110066a2fb0869f731c63f5f5f3ff1063cf614fe144facdf9b7 and combat head 2c704a01c227ea458ae2d89385fce95cbec2c3975d13d878770a7d4d8832ffff. Other feature refs untouched. A's new progression contract inspected, not merged; newer engine profile/run host and C UI work not integrated. Candidate core remains I3F, no persistence or experimental Slobber enablement.

## Implemented
- 3.9B: 15 cached organic mesh recipes, stable rank and detail IDs, geometry lifecycle, shared materials. Unit-contained geometry preserves conservative core proxy radius assumptions.
- 3.9C: actual passive skin plates, nerve ridges, leg bands and taper on player; maximum 18 passive detail meshes.
- 3.9D: Branch 2 attack/death/body/arm presentation, player organic limbs and original foot IK, enemy personalities and phase transitions, species-specific eyes/teeth, boss visual selection, fusion tethers tied to gut/hand. Professor pool identity separate, no culling until bounds verified. Slobber rendering only for accepted snapshot; gate remains off. Prior organ endpoint and scale carried into observed fusion; no duplicate source nodes. External tip correction bounded at 3 body-local units. New high-side/dorsal organ placement avoids sampled face/fist conflicts. Source shape switches at fusion entry, not continuously welded/morphed mesh topology.
- 3.9E: persistent regression sweep and explicit runtime acceptance gate.

## Sweep results from fetched code
1,681 rank combinations (including 25 dual-fusion builds), maximum passive ranks, three selected poses per build, two proxy modes:
| Mode | Poses | Unresolved | Shrunk | Hidden details | External adjustment | Max shift |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Default face proxies | 5043 | 0 | 445 | 243 | 41 | .842225 |
| Renderer-like face/fist proxies | 5043 | 0 | 483 | 283 | 82 | 2.518877 |
No nonfinite coordinates in either mode. Earlier renderer-like fixture found 3749 unresolved poses with low organ placement; final fixture zero. These counts are poses, not individual organs, with overlapping categories. No proof of actual camera visibility, self-intersection, arbitrary animation trajectories, neck clearance or reachable gameplay. The committed sweep tests only the specified snapshots/poses; real movement and browser art review remain mandatory. Seven fusion contract callbacks passed on code head; two added sweep callbacks passed using proposed test and fetched source. JS synchronous assert harness with adapted ES imports, not native Node. No measured FPS or GPU cost. Native Git checkout blocked by DNS.

## Runtime gate (NO-GO for release)
Use Node 22, install dependencies with a verified lockfile, run npm test, npm run test:3d, npm run test:3d:integration and npm run build in a combined candidate. Run Vite preview/dev in real WebGL and test base/all/shock presets, actual accepted upgrades, pause, restart, death/reduced-motion, keyboard/touch, all enemy species, high rank attack/fusion, mobile and context restore. Explicitly verify both fused builds after latest A contract is integrated and experimental gate is intentionally enabled in a test environment. Compare profile=1 counters and frame intervals with the pinned engine baseline; review CPU/GPU time, allocations, draw calls and resource disposal. Check actual mesh/face/hand intersection, perspective readability, material brightness and continuity. Do not promote to integration/main/Pages until reviewed. Coordinate B and D owners before updating shared renderer.

## Brainstorm prioritized next (post runtime)
P0: combine latest A/D/C via reviewed isolated candidate; actual browser acceptance and reproducible CI.
P1: seeded visual build gallery/screenshot regression; adjust silhouette/readability and growth/fusion continuity based on screenshots; configurable quality tiers after measured performance, including optional organic enemy limbs and detail LOD.
P2: deterministic skin mottling, visible veins, grounded scars, more fusion combinations only with gameplay owner approval; no paid cloud dependencies or speculative gameplay changes. Treat these as proposals, not approved work or existing features.
