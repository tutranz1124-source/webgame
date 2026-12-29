# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 43/46 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Forty-Six-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–43 | **Prior G105–G198 Gates** | All prior combat, determinism, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 44 | **Relic Synergy Resonance & Depth Cap** | Tag-driven relic synergies boost reactions and poise breaks deterministically while capping combined multipliers and enforcing `maxTriggerDepth` against runaway chains. |
| 45 | **Grazing-Angle Fresnel Rim Readability** | 3D silhouette shaders separate foreground actors from dark arenas via Fresnel rim lighting, Okabe-Ito tokens, `reducedMotion` attenuation, and `dispose()`. |
| 46 | **Ground Telegraph Decal Clarity** | Boss AoE decals (`danger_circle`, `safe_donut`, `cleave_cone`, `charge_corridor`) enforce `>= 260ms` windup floors, `140ms` dodge markers, dash/shape redundancy, and `reducedMotion` static fills. |

---

## 2. Verified Open-Source & Industry References

- **Three.js Fresnel Rim Lighting (G200)**: [Three.js Roadmap — *Rim Lighting Shader* (Dec 2025)](https://threejsroadmap.com/blog/rim-lighting-shader) & [Three.js `InstancedMesh` Docs](https://threejs.org/docs/pages/InstancedMesh.html).
- **Boss AoE Ground Telegraphs & Readability (G201)**: [VfxSmith — *Boss AoE Telegraphs*](https://vfxsmith.com/packs/boss-telegraphs/) & [Game-dev telegraph readability discussion](https://www.reddit.com/r/gamedevscreens/comments/1wu2fx5/same_boss_attack_rebuilt_vfx_does_it_still_read/).
- **Relic Synergy & Slot Tradeoffs (G199)**: [Tactical Roguelite Relic Synergy Design](https://www.gamespress.com/The-Dark-Tactical-Roguelite-Focused-on-Relic-Synergies-and-Strategic-S) & [Synergy-Driven Roguelite Discussion](https://www.reddit.com/r/roguelites/comments/1pxy7c7/recommended_games_where_building_synergies_are/).
- **Prior Verified References (G105–G198)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G198** — 47 core `.ts` modules + 49 `.mjs` helpers + 8 engineering docs.
- **G199** (`bridgebound-relic-synergies.ts`) — Tag-driven relic synergy matrix with multiplier caps and depth limits (`0 B`).
- **G200** (`g200-fresnel-rim.mjs`) — Fresnel rim shader helper with Okabe-Ito tokens, `reducedMotion` support & `dispose()`.
- **G201** (`g201-telegraph-decals.mjs`) — Ground AoE decal timing & SVG preview builder (`danger_circle`, `safe_donut`, `cleave_cone`, `charge_corridor`).

### Next High-Standard Brainstorm Queue (G202–G204, Unimplemented)
1. **G202 — Combo Chain Hit-Spark Ribbon Spec (`g202-combo-ribbons.mjs`)** *(Score: 45/46)*: Pooled arc-segment ribbon connecting chained reaction targets (`thermal_shatter` → `glacial_splinter`) with lifetime fade and `dispose()`.
2. **G203 — Realm Boss Arena Landmark Pack (`g203-arena-landmarks.mjs`)** *(Score: 44.5/46)*: Deterministic perimeter obelisks/pillars per realm (`citadel`, `frost`, `hollow`) tuned for depth parallax without blocking camera sightlines.
3. **G204 — Run Recap Synergy Highlight Card (`g204-synergy-summary.mjs`)** *(Score: 44/46)*: Concise post-run summary combining active `RELIC_SYNERGIES`, best stagger break, and Okabe-Ito badge tags.
