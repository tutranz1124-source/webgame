# G30–G33 Extended Expedition — candidate handoff

## Baseline and scope
G29 remains the published control (CI 49330207034, 68 tests, PR 15, Pages f8108abc8b2ee57c93741438e37c68ceb850e995f0e30c501f8aeaebecea7c26). G30–33 uses ?endless=1 and retains earlier profile flags and builds.

This branch already contained the initial integrated checkpoint, 200-stage cap, affixes and Ultimate implementation when this continuation began. Prior source 1162f2047c2da7f1d99ffc0ab6ccc83f667359ef04b4f8198dca7c7cca851dac passed core/typecheck/build but failed browser resume (CI 49349426827). Do not release that artifact.

## Changes in this continuation
- Seed Stoneback and paired-impact presentation state only on an empty validated checkpoint boundary, with no fabricated damage or ingress receipts. Preserve strict consecutive ticks and event IDs after the boundary. Added actual Three.js presentation-host restore test for all starters at nonzero tick; browser failure diagnostics now expose checkpoint/status/console errors.
- Extended mode can choose a lower cleared stage to farm without modifying frontier, highest clear, or frontier kill progress. Existing ordinary enemies retain original stage identity; an existing boss is aborted without reward when changing effective stage. Auto-push returns to the frontier. No repeat clear reward while farming.
- Separate opt-in skill policies: Manual, Combat (Combat/Weapon), Survival (Survival/Defense), Economy (Economy/Utility). At most one eligible purchase per 120 ticks, from existing shared SP budget; save for preferred deeper unlocked nodes rather than buying unrelated skills. Default Manual. Both farm and policy persist in checkpoint; missing fields in older version-1 checkpoints default to null/manual. Earlier profiles do not expose these controls.
- Regression coverage for no repeat stage reward, invalid farm target, budget, restore and legacy mode; browser additionally verifies persisted policy across real reload.

## Existing G30–33 contracts
- Local checkpoint version 1 retains run ID, seed, starter, XP, stage frontier, Gold, HP, skill tree/weapon upgrades, loot, camp loadout, talent/evolution/relics, merchant progress and Ultimate state. Restore starts a fresh encounter with no actors and fresh presentation receipt stream. Not exact in-flight simulation restore. Local storage only, observed competing writes blocked (not an atomic cross-tab lock).
- Extended stages 1–200, Guardian every 50, terminal at 200. Mini-boss gates each 5. This is a bounded extended mode, not infinite. Existing stage-50 modes stay unchanged.
- Legendary/Mythic drops get one deterministic affix among Fierce (ATK +8), Stout (HP +40), Resolute (armor +4), Restoring (regen +4 units), Prosperous (gold +12%), Arcane (Art +8); existing gear caps and rarity rules remain.
- Earned Ultimate charge; three starter-specific attacks (Earthshatter, Astral Sever, Nightfall), one legend draft at 360 XP, automatic use under existing auto-cast policy. Existing attack windows/rigs, no new animation model. Legendary choices are Sundering Star, Heart of Dawn, Echo Crown.

## Release gate
Latest executable candidate 30c1c60eadf4a174e4486170f0cfda3eb82be5939bf898eb997fe210f7a62a32. Verify current head and exact successful CI/artifact before PR/Pages staging; no deployment based on earlier partial success. Browser reload, historical smoke matrix, all regressions must pass. No full 200-stage human run or matched GPU/idle-vs-active benchmark yet. Balance values are experimental. 
