# G03-B / Branch 3.4 — Procedural body asymmetry

Parent: acb5f2b5e405b3da35bae3f0d766ff8848948f8ab8732cb53955dbce82dca715. Continue on topic/g03-b-creature-sockets; no changes to other branches.

## Contract
createBodySurface(ranks) captures the eight authoritative visual ranks and returns {key,sculpt}. Use unit-sphere vertices with sculpt(x,y,z,kind). It preserves the original sculpt at zero ranks and for non-player creatures. Local weighted bulges follow mutation anatomy; speed narrows the waist and health biases the shell. Final radial multiplier relative to the base sculpt is clamped to .92–1.32. These are render-only art defaults, not gameplay multipliers or a guarantee of collision clearance. Distinct rank keys do not guarantee visibly distinct silhouettes. No random seeds or unbounded geometry variation.

socketFrame now accepts optional options.sculpt; the default is unchanged. Pass the exact same sampler as torso vertices, then actual posed core scale and center. Do not scale twice. Use the existing morphology body.scale for uniform passive scaling separately. The source sampler remains an analytic approximation to the tessellated mesh.

## Integration
On accepted rank changes or restart, create the sampler once. Use its key (plus creature kind and topology if relevant) to identify the current geometry, not as an unbounded global cache. Rebuild/update the player torso from original unit sphere vertices, recompute normals/bounds and dispose replaced owned geometry. Never mutate a shared enemy geometry or accumulate deformation over successive updates. Use the sampler for all affected socket frames. Coordinate with the renderer owner; this commit does not wire the active renderer. Do not change simulation collision, movement, hit range or damage.

## Validation
Native Node v22.16.0: six new tests passed in an isolated local copy (GitHub DNS unavailable). Tests include 256 unit directions, three representative maximum/passive builds, baseline parity, captured snapshot determinism, all 17 socket frames under a nonuniform scale, and invalid inputs. The test checks sampled radial bounds and frame properties, not global mesh topology or spatial compatibility. Git SHA-256 blob hashes of tested sources are verified before publishing this commit. No full repository test, build, browser, actual art or FPS acceptance. No new dependencies.
