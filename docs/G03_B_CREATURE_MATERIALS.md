# G03-B / Branch 3.5 — Organic materials and lighting response

Parent: 6e7b89ba219723290b0237e0074fae5f3dcfcec8979c17d45ec670f71578426d. Scope: topic/g03-b-creature-sockets; no other branch or active renderer changes.

## Material contract
Nine semantic tags: skin, gland, bubble, charged, electric, ivory, pupil, mouth, plate. Skin preserves the existing five species palettes with adjusted roughness. Organic surface recipes are opaque, non-metallic, and differentiated by roughness, color and modest emissive response. No transmission, texture, additional lights, bloom, or physically simulated subsurface scattering. The charged/gland/bubble/electric cues use four quantized charge levels, static idle emission in reduced motion, and a hit color variant taking precedence at the existing .22 threshold. Hit flash remains available in reduced motion, matching the existing renderer. These are art defaults, not measured visual improvements.

organicMaterialSpec(kind,tag,cues) returns a deterministic cache key and MeshStandardMaterial parameters. createOrganicMaterialBank(THREE.MeshStandardMaterial) lazily allocates a renderer-owned shared bank (maximum 38 material variants across all tags/species/cues), with idempotent disposal. Do not mutate or dispose bank materials at the actor level. Use a single bank per renderer lifecycle, not per actor. Cache size does not bound draw calls, geometry, shader variants or GPU memory by itself.

## Integration
Use one bank for core, skin collar, organ, decorative detail and face materials. Feed existing simulation-derived weaponPose charge and impactPose flash; do not invent new attack events or alter timing. Keep charge-to-organ mapping specific (gland=spit, bubble/charged=bubble, electric=electric). Reassign material only when variant changes; callers may skip unchanged cues. Preserve root lighting ownership in G03-C/D and existing Three.js color management. Use same skin material on neck and adjoining skin where possible. Dispose only after all bank users have been removed. Keep existing actor and corpse resource ownership. Do not add individual PointLights per organ. Review actual colors under world lighting; no lighting rig changes here.

## Validation
Native Node v22.16.0: six tests passed in isolated local copy of two new files, with a FakeMaterial test double for constructor/cache/disposal. 45 species/tag combinations x four cue cases, bounded cache test with 13,635 get calls, quantization, identity, disposal and invalid input tested. Verified SHA-256 Git blob hashes before publishing:
- materials.mjs: 5d4ef9a66bdaa40f43f18b33fd8f82bc4331b8b0a1bedfded5773d3805f25b77
- materials.test.mjs: f7ed980ebdde1561f020e177f7c6369859dd3b6dd6ccaf3b1066770c5a784ddc

Actual Three.js is not installed in the local test environment. No real Three.js constructor, shader compilation, WebGL, full regression, visual acceptance or FPS measurement. No dependencies added. Branch 3.6 should compose the creature modules with existing animation signals and coordinate narrow renderer wiring with G03-D.
