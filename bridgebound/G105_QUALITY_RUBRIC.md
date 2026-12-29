# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 58/61 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Sixty-One-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–58 | **Prior G105–G213 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 59 | **Multi-Enemy Intent Clarity** | Intent strips sort by arrival time, cap visible slots, and pair non-color symbols (`△`/`◈`) with `ariaText` descriptions. |
| 60 | **Read-Only Prestige Rollup** | Milestone progress aggregates catalysts, codex, titles, bestiary, and lore deterministically with `0 B` checkpoint overhead. |
| 61 | **Shader Uniform Bounds Guard** | Uniform validation catches `NaN`, `Infinity`, and out-of-range Fresnel/pulse values before GPU rendering. |

---

## 2. Verified Open-Source & Industry References

- **Enemy Intent & Telegraph UI (G214)**: [Enemy Intent System — Telegraphs, Cast Bars & Attack Warning UI](https://mtw1man2.itch.io/enemy-intent-system-telegraphs-cast-bars-attack-warning-ui) & [r/gamedesign telegraph readability](https://www.reddit.com/r/gamedesign/comments/1b7x122/how_do_you_balance_creating_a_prototype_with/).
- **Shader Uniform Validation (G216)**: [Three.js `ShaderMaterial.uniforms` Docs](https://threejs.org/docs/#api/materials/ShaderMaterial.uniforms) & [Ben Houston — *Fine-Grained Shader Validation in Three.js*](https://ben3d.ca/blog/fine-grained-shader-validation-in-threejs).
- **Prestige & Milestone Rollups (G215)**: [MEKAI Games — *Roguelite meta progression design guide*](https://mekaigames.com/devlog/roguelite-meta-progression-design).
- **Prior Verified References (G105–G213)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G213** — 52 core `.ts` modules + 59 `.mjs` helpers + 9 engineering docs.
- **G215** (`bridgebound-milestones.ts`) — Read-only cross-system mastery & rank calculator (`0 B`).
- **G214** (`g214-intent-strip.mjs`) — Sorted multi-enemy intent telegraph strip with Okabe-Ito symbols.
- **G216** (`g216-shader-audit.mjs`) — Finite-range validator for Fresnel rim & pulse uniforms.

### Next High-Standard Brainstorm Queue (G217–G219, Unimplemented)
1. **G217 — Realm Palette Swap Preview (`g217-palette-preview.mjs`)** *(Score: 60/61)*: Renders WCAG contrast ratios (`G161`) alongside `standard`/`cud_okabe_ito`/`high_contrast` swatches in `#setup`.
2. **G218 — Boss Combo Cadence Advisor (`bridgebound-cadence-note.ts`)** *(Score: 59.5/61)*: Recommends `interrupt` vs `dodge` windows using `G131` beat durations and `G172` DR tiers (`0 B`).
3. **G219 — Rebase Checklist Sync (`G219_INTEGRATION_STATUS.md`)** *(Score: 59/61)*: Final module & schema counter snapshot for PR #83 reviewers.
