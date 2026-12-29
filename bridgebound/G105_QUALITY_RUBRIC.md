# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 64/67 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Sixty-Seven-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–64 | **Prior G105–G219 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 65 | **Compound Affix Badge Clarity** | Affix and combo strips pair Okabe-Ito symbols, suppression state, and counter-trigger ARIA text without color-only cues. |
| 66 | **Horizon-Coherent Sky Dome** | Sky gradients blend in OKLab across realm changes, honor `reducedMotion`, and dispose cleanly. |
| 67 | **Storage Quota Visibility** | Envelope audits flag over-budget fields, non-finite values, and near-quota thresholds before storage errors occur. |

---

## 2. Verified Open-Source & Industry References

- **Sky-Dome Shaders & Fog Coherence (G221)**: [Three.js Sky & Fog Guide](https://threejsresources.com/guides/sky-and-clouds) & [Painting with Light: 3D Island in Three.js](https://medium.com/@bartoszu/painting-with-light-building-a-3d-island-in-the-browser-with-three-js-8aedb0554424).
- **Save Quotas & Telemetry Audits (G222)**: [Bugnet — *Fix QuotaExceededError in localStorage*](https://bugnet.io/blog/how-to-fix-quotaexceedederror-when-saving-web-game-data-in-localstorage) & [Microsoft GDK — *Game Saves Storage Systems*](https://learn.microsoft.com/en-us/gaming/gdk/docs/features/common/game-save/game-saves-storage-systems?view=gdk-2610).
- **Prior Verified References (G105–G219)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G219** — 54 core `.ts` modules + 62 `.mjs` helpers + 10 engineering docs.
- **G220** (`g220-affix-badges.mjs`) — Okabe-Ito affix & G184 combo badges with suppression state.
- **G221** (`g221-sky-dome.mjs`) — OKLab-blended sky-dome gradient helper (`dispose()`).
- **G222** (`g222-envelope-audit.mjs`) — Quota & schema audit summary over G147 budgets.

### Next High-Standard Brainstorm Queue (G223–G225, Unimplemented)
1. **G223 — Boss Resistance Matrix Strip (`g223-resistance-strip.mjs`)** *(Score: 66/67)*: Compact `burn`/`bleed`/`chill` vulnerability pills for 7-Boss Rush planning.
2. **G224 — Relic Set Bonus Evaluator (`bridgebound-relic-sets.ts`)** *(Score: 65.5/67)*: Pure set-piece resonance tracker (`0 B` save delta).
3. **G225 — Final Rebase Handoff Sign-Off (`G225_HANDOFF_NOTES.md`)** *(Score: 65/67)*: Consolidated PR #83 merge checklist once `feat/content-juice-endgame` lands.
