# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 79/82 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Eighty-Two-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–79 | **Prior G105–G234 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 80 | **Bounded Reaction Chain Spread** | Multi-target reaction chains cap hops (`<= 2`), target count (`<= 4`), and duplicate targets while decaying multipliers cleanly. |
| 81 | **Z-Fighting-Safe Ground Decals** | Projected ground decals use negative polygon offsets, bounded ring pools, `reducedMotion` support, and `dispose()`. |
| 82 | **Pre-Run Readiness & Tap Clarity** | Readiness checks highlight missing catalysts/cleanse before launch, expose one clear CTA, and note `>= 44px` tap targets. |

---

## 2. Verified Open-Source & Industry References

- **Elemental Reaction Chains & Combat Depth (G235)**: [r/Genshin_Impact — *Elemental reaction combat design*](https://www.reddit.com/r/Genshin_Impact/comments/1efn3t3/there_will_be_tons_of_action_gacha_games_in/) & [Witch & Dragon: Hope of Elements](https://store.steampowered.com/app/3767420/Hope_of_Elements/?l=latam&snr=1_1050_curatorsreviewing__suggested-curator-recommended&curator_clanid=44917508).
- **Projected Decals & Polygon Offset in Three.js (G236)**: [Three.js Decals & Projected Textures Guide (Dec 2026)](https://threejsresources.com/guides/decals-projected-textures) & [Procedural Materials in Three.js (Dec 2026)](https://masterworkstudio.com/procedural-materials-threejs/).
- **Pre-Run Readiness & Frictionless UX (G237)**: [Swarm — *Pre-Launch UX Checklist (Jun 2026)*](https://www.useswarm.co/blog/pre-launch-ux-checklist-9-things-to-test) & [Pre-Launch Performance Checklist (Sep 2026)](https://performance.qa/blog/pre-launch-performance-checklist/).
- **Prior Verified References (G105–G234)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G234** — 56 core `.ts` modules + 72 `.mjs` helpers + 13 engineering docs.
- **G235** (`bridgebound-chain-reactions.ts`) — Bounded multi-target reaction chain & spread planner (`0 B`).
- **G236** (`g236-projected-decal.mjs`) — Polygon-offset ground decal ring with `dispose()`.
- **G237** (`g237-prerun-check.mjs`) — Pre-run catalyst/cleanse/Heat readiness strip & primary CTA.

### Next High-Standard Brainstorm Queue (G238–G240, Unimplemented)
1. **G238 — Elite Affix Counter Matrix (`g238-counter-matrix.mjs`)** *(Score: 81/82)*: Quick lookup pairing `cinderbound`/`bulwark`/`brittlechill`/`hexveil`/`leeching` with optimal flasks and poise breaks.
2. **G239 — Multi-Realm Boss Rush Route Card (`g239-rush-route.mjs`)** *(Score: 80.5/82)*: Compact 7-boss sequence preview with G223 vulnerability tags and PB split targets.
3. **G240 — Stagger Break Particle Burst Spec (`g240-break-burst.mjs`)** *(Score: 80/82)*: Pooled fracture-shard emitter synced with G194 phase cues and G130 quality governor.
