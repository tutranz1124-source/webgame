# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 52/55 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Fifty-Five-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–52 | **Prior G105–G206 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 53 | **Soft Boss Enrage & Stagger Pause** | Enrage timers scale smoothly with `rushTier`/`heat`, pause accumulation during poise breaks, and expose `calm`/`warning`/`enraged` states. |
| 54 | **Preset Readiness & Biome Vignette** | Loadout preset previews surface locked/changed chips clearly; radial vignettes honor OKLab/danger tints, `traumaShake`, and `reducedMotion`. |
| 55 | **Merge Notes & Zero-Byte Overhead** | Rebase notes explicitly map schema counts and keep transient combat/view layers at `0 B` save overhead. |

---

## 2. Verified Open-Source & Industry References

- **Boss Enrage & Soft-Lock Prevention**: [Raid Mechanics — *Soft Enrage vs Hard Enrage*](https://wowpedia.fandom.com/wiki/Enrage) & [Game Design StackExchange — *Boss DPS Check Tuning*](https://gamedev.stackexchange.com/questions/88342/how-to-design-boss-enrage-timers).
- **CSS Radial Vignettes & Accessibility**: [MDN — *`radial-gradient()`*](https://developer.mozilla.org/en-US/docs/Web/CSS/reference/values/gradient/radial-gradient) & [WCAG 2.3.1 Flashing Thresholds](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html).
- **Prior Verified References (G105–G206)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G206** — 50 core `.ts` modules + 55 `.mjs` helpers + 8 engineering docs.
- **G207** (`bridgebound-boss-phases.ts`) — Pause-safe boss enrage timer & stagger-break pause hook (`0 B`).
- **G208** (`g208-preset-badges.mjs`) — Okabe-Ito locked/changed preset diff chips (`0 B`).
- **G209** (`g209-biome-vignette.mjs`) — Radial vignette style builder with trauma & `reducedMotion` gating (`0 B`).
- **G210** (`G210_MERGE_NOTES.md`) — Pre-rebase schema & adapter checklist.

### Next High-Standard Brainstorm Queue (G211–G213, Unimplemented)
1. **G211 — Weapon Mastery Combo Counter HUD (`g211-combo-hud.mjs`)** *(Score: 54.5/55)*: Tabular-nums chain/fever readout with `reducedMotion` fade clamping.
2. **G212 — Realm Relic Lore Index (`bridgebound-relic-lore.ts`)** *(Score: 54/55)*: Compact worldbuilding entries unlocked alongside G199 relic synergies (`0 B` save overhead).
3. **G213 — Frame-Time Spike Classifier (`g213-spike-classifier.mjs`)** *(Score: 53.5/55)*: Categorizes pauses, WebGL loss, and shader stalls inside G136 diagnostics.
