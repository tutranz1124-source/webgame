# G17A — Open Crossing integration contract

Status: implementation candidate; native gameplay regression and TypeScript steps passed on exact review 99422535c97fe041ed8efb930315a10fc3b1cd915e9f98a2884387e622f6a328 (CI 49213725331). Paired natural balance matrix is not yet accepted. The runtime source pin is adbee707bc1a0b5ce8d0f0dd2f0b3eb664d04560e3962ee86d5cd22206fc4dab. Do not use this prose commit as a different runtime candidate. Published G16 and approved A163529d remain frozen.

## Core authority
- Opt in with `g17OpenCrossing` in the existing G16 profile constructor slot. Keep the existing G16 profile defaults, including the calibrated `grandCrossingHammerTrial` control.
- Snapshot `g16.contractVersion` stays 1 because the field schema is unchanged; distinguish candidates by exact profile identity. `snapshot.bounds` is the authoritative playable rectangle: x330..870, z460..740. Simulation y maps to world z; floorY=0. Center unchanged (600,600); area151200; aspect540/280. No actor scaling.
- Six anchors: indices 0..2 north edge460, landing y478; 3..5 south edge740, landing y722. Both sides x465/600/735. Normal {x:0,y:+1/-1}, tangent {x:1,y:0}. Use exact snapshot anchors, not static BRIDGEBOUND_ANCHORS.
- Same calibrated combat, movement speed, reach, approach, attack windows, pressure, grace, blessing cadence, earned progression and hammer rule factory. Historical variant factory accepts the explicit G17 profile. Committed attack windows and weaponSkills are authoritative; never rederive from current ownership. No new receipt enum or mitigation schema.

## Exact integration audit
Inspected published D host source db88540c2d23118a612e66e0beae027573472203adc476d925743291036b929b.
- `bridgebound/g16-diagnostic.mjs` createG16Run and `bridgebound/renaissance-session.mjs` createGrandCrossingSession both reject profile IDs outside grandCrossing/grandCrossingHammerTrial. D must explicitly accept g17OpenCrossing in a separately reviewed opt-in path and stage exact A source closure; never spoof the profile or loosen validation generally.
- D session already derives arena bounds/anchors from `grandCrossingSnapshotInput(initial)`, and arena checks them against every subsequent snapshot. Keep these checks. Camera/tactical markers already read snapshot bounds; retain this behavior when D changes camera distance.
- C's existing `bridgebound-grand-crossing-snapshot.mjs` accepts arena-enabled contract v1 rather than hardcoding a profile. Its frame validation and layout construction still need actual G17 mesh testing; no C visual acceptance implied.
- D's three-starter factory supplies selected profile to historical skill rule factory. Preserve this and exact committed receipt joins, no animation-driven damage.
- Stage the new A closure only after the natural matrix is inspected. Integration may test it in isolation now, not default-adopt or publish. B/C/D own animation/world/camera/render changes respectively.

## Acceptance review
Compare same seed, weapon, input policy and legal earned progression for 60/120/300 active seconds. Primary three starters have ten auto and ten cardinal-hybrid paired seeds, plus three enemy-relative orbit pairs each. Other three weapons have two auto pairs each, smoke only. Review first-point/buy time, survival, XP, hit/miss, received/healed HP, blessings, movement and ingress abort/drop totals. Receipt, damage, XP, movement, pressure and terminal invariants are asserted; summary differences are measured, not automatically accepted by a passing test process. Do not tune reach/damage or grant free XP to hide slower ingress. If evidence establishes a material map-induced opening regression, investigate travel/approach/ingress separately before a narrowly scoped candidate. Numerical success does not establish combat feel, real-time animation, camera readability or human visual acceptance.

No G17 publication. No overlap with B/C/D source ownership.
