# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 70/73 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Seventy-Three-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–70 | **Prior G105–G225 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 71 | **Stagger Countdown Clarity** | Exposed boss timers use tabular numerals, Okabe-Ito symbols (`◈`/`▲`), and ARIA labels without color-only cues. |
| 72 | **Quality-Gated Weather Curves** | Weather scaling maps G130 tiers and G159 caps into bounded particle counts, suppressing drift under `reducedMotion`. |
| 73 | **Side-by-Side Preset Diffing** | Preset comparators highlight catalyst, heat, cleanse, assist, and auto-flask differences cleanly with `0 B` overhead. |

---

## 2. Verified Open-Source & Industry References

- **Stagger & Vulnerability UI (G226)**: [Soulslike Stagger & Posture Systems](https://www.gamedeveloper.com/design/designing-stagger-and-posture-meters) & [Game UI Database — *Boss Posture Bars*](https://www.gameuidatabase.com/).
- **Adaptive Weather & Frame Budgets (G227)**: [Three.js Performance Tuning](https://www.utsubo.com/blog/threejs-best-practices-100-tips) & [WCAG 2.3.1 Three Flashes](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html).
- **Loadout Comparison UX (G228)**: [Nielsen Norman Group — *Comparison Tables & Diff UI*](https://www.nngroup.com/articles/comparison-tables/).
- **Prior Verified References (G105–G225)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G225** — 55 core `.ts` modules + 66 `.mjs` helpers + 11 engineering docs.
- **G226** (`g226-stagger-pill.mjs`) — Tabular-nums boss stagger & exposure window pill.
- **G227** (`bridgebound-weather-curve.ts`) — Pure weather density/drift curve honoring G130 tiers & `reducedMotion` (`0 B`).
- **G228** (`g228-preset-compare.mjs`) — Side-by-side G140 preset comparator (`0 B`).

### Next High-Standard Brainstorm Queue (G229–G231, Unimplemented)
1. **G229 — Encounter Reward Forecast Strip (`g229-reward-forecast.mjs`)** *(Score: 72/73)*: Combines G187 drop-curve projections with G180 zone mutator Seal bonuses before entering a block.
2. **G230 — Hero Ward Shield Ring Spec (`g230-ward-ring.mjs`)** *(Score: 71.5/73)*: Pooled 2.5s cleanse-ward indicator synced with G105A immunity timers.
3. **G231 — Final Rebase Conflict Dry-Run Notes (`G231_REBASE_DRYRUN.md`)** *(Score: 71/73)*: Concise pre-PR-review checklist once `feat/content-juice-endgame` lands.
