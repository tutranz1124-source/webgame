# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 76/79 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Seventy-Nine-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–76 | **Prior G105–G231 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 77 | **Compact Affix Summary Readability** | Single-line affix/combo summaries preserve Okabe-Ito symbols, suppression state, and ARIA text without truncation loss. |
| 78 | **Boss Matchup & Loot Tooltips** | Boss cards unite G223 resistance pills and G229 forecasts into one scannable tooltip with starvation flags. |
| 79 | **Artifact Manifest Completeness** | Release manifests record accurate `.ts`/`.mjs`/doc counts, schema totals, and protected-file guard status. |

---

## 2. Verified Open-Source & Industry References

- **Enemy Telegraph & Affix Readability (G232)**: [Game Developer — *Enemy Attacks and Telegraphing*](https://www.gamedeveloper.com/design/enemy-attacks-and-telegraphing) & [Reddit — *Roguelikes with best UIs*](https://www.reddit.com/r/roguelikes/comments/2ommib/roguelikes_with_best_uis/).
- **Boss Loot & Reward Preview UI (G233)**: [Loot & Roguelite Rewards — itch.io](https://itch.io/t/7452686/released-loot-roguelite-rewards-20-godot-4-ui-projects-free-sample) & [Game UI Element: Item Tooltip — ArtStation](https://www.artstation.com/artwork/w01LEY).
- **Prior Verified References (G105–G231)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G231** — 56 core `.ts` modules + 70 `.mjs` helpers + 12 engineering docs.
- **G232** (`g232-affix-line.mjs`) — Single-line elite/boss affix & combo readout (`0 B`).
- **G233** (`g233-boss-loot-tip.mjs`) — Boss vulnerability + drop-curve tooltip builder (`0 B`).
- **G234** (`G234_ARTIFACTS.md`) — Consolidated branch artifact manifest.

### Next High-Standard Brainstorm Queue (G235–G237, Unimplemented)
1. **G235 — Reaction Chain Feed Strip (`g235-chain-feed.mjs`)** *(Score: 78/79)*: Compact recent-reaction ticker pairing G111 glyphs with G158 callout priorities.
2. **G236 — Realm Weather Swatch Selector (`g236-weather-swatch.mjs`)** *(Score: 77.5/79)*: `#setup` preview helper displaying G227 particle caps and `reducedMotion` behavior.
3. **G237 — Pre-Run Checklist Formatter (`g237-prerun-check.mjs`)** *(Score: 77/79)*: Quick readiness line verifying cleanse flask, catalysts, and active Heat pacts.
