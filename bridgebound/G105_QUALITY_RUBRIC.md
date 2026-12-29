# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 46/49 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Forty-Nine-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–46 | **Prior G105–G201 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 47 | **Meta-Ascension Legacy Perk Isolation** | Cross-run legacy perk trees enforce sector prerequisites & spend bounds independently of the G104 `seals.upgrades.length === seals.spent` invariant. |
| 48 | **Pooled Ribbon Arc Lifecycle** | Multi-target reaction ribbons reuse fixed `Mesh` pools with `reducedMotion` suppression and full `dispose()`. |
| 49 | **Sightline-Safe Arena Parallax** | Flanking realm obelisks stay outside combat sightlines, scale with G130 quality tiers, and dispose cleanly. |

---

## 2. Verified Open-Source & Industry References

- **Three.js Disposal & Pooled Geometry**: [Discourse — *Dispose things correctly in three.js*](https://discourse.threejs.org/t/dispose-things-correctly-in-three-js/6534) & [npaka — *Three.js Disposing of Objects*](https://note.com/npaka/n/nfa945cfe0e17?hl=en).
- **Idle Prestige & Legacy Perk Trees**: [Anti-Idle Wiki — *Permanent Ascension Perk*](https://aitg.fandom.com/wiki/Permanent_Ascension_Perk) & [Idle RPGs Explained — *Offline Progress, Rebirth and Ascension*](https://click2.app/blog/what-is-an-idle-rpg-offline-progression/).
- **InstancedMesh & Parallax Framing**: [anime.js — *Three.js Instanced Meshes*](https://animejs.com/documentation/adapters/threejs-adapter/threejs-instanced-and-batched-meshes) & [Three.js `InstancedMesh` Docs](https://threejs.org/docs/index.html?q=instancedMesh).
- **Prior Verified References (G105–G201)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G201** — 48 core `.ts` modules + 51 `.mjs` helpers + 8 engineering docs.
- **G202 Core** (`bridgebound-legacy-perks.ts`) — 9-node sector legacy perk tree & transcendence awards (`legacyPerks`, `<= 240 B`, `LEGACY_PERK_SAVE_EVENTS`).
- **G202 VFX** (`g202-combo-ribbons.mjs`) — Pooled 3D arc-ribbon VFX for chained reactions (`dispose()`).
- **G203** (`g203-arena-landmarks.mjs`) — Deterministic flanking obelisk layer with parallax & quality-tier trimming (`dispose()`).
- **Schema Sync** (`bridgebound-telemetry-schema.ts`) — Updated to `18` optional sibling checkpoint fields & `30` canonical save events.

### Next High-Standard Brainstorm Queue (G204–G206, Unimplemented)
1. **G204 — Run Recap Synergy Highlight Card (`g204-synergy-summary.mjs`)** *(Score: 48/49)*: Concise post-run summary combining active `RELIC_SYNERGIES`, legacy perks, best stagger break, and Okabe-Ito badges.
2. **G205 — Boss Phase Banner & Telegraph Queue (`g205-boss-banners.mjs`)** *(Score: 47.5/49)*: Throttled non-overlapping boss-phase and `safe_donut` callouts synced with G194 cue dispatch.
3. **G206 — Deterministic Relic Loadout Validator (`bridgebound-loadout-check.ts`)** *(Score: 47/49)*: Pure check confirming equipped catalysts, draft cards, and legacy perks stay within caps before saving.
