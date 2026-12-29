# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 55/58 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Fifty-Eight-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–55 | **Prior G105–G210 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 56 | **Spoiler-Gated Relic Lore** | Lore dossiers stay sealed until unlocked by G199 synergies or G202 perks, adding `0 B` to checkpoint saves. |
| 57 | **Tabular Combo & Fever HUD** | Combo/Fever HUD models use `tabular-nums`, shape/symbol cues, ARIA labels, and `reducedMotion` pulse suppression. |
| 58 | **Actionable Spike Attribution** | Frame-time diagnostics separate pauses, WebGL loss, and cold warm-up from actionable sustained hitches. |

---

## 2. Verified Open-Source & Industry References

- **HUD Legibility & Fever Readability (G211)**: [JungleLanternDoodl — *HUD Readability and Subtitles*](https://junglelanterndoodl.rest/hud-readability.html) & [Game-Ace — *Effective game UI*](https://game-ace.com/blog/effective-game-ui/).
- **Codex & Lore Progression (G212)**: [TV Tropes — *Lore Codex*](https://tvtropes.org/pmwiki/pmwiki.php/Main/LoreCodex) & [MEKAI Games — *Roguelite meta progression design guide*](https://mekaigames.com/devlog/roguelite-meta-progression-design).
- **Frame-Time Bottleneck Classification (G213)**: [MDPI — *Diagnosing Frame-Time Bottlenecks*](https://www.mdpi.com/2073-431x/15/12/967), [Microsoft PIX — *Diagnose spikes in CPU frame time*](https://developer.microsoft.com/en-us/games/articles/2024/02/tutorial-using-pix-to-diagnose-spikes-in-cpu-frame-time/) & [FPSHeaven — *Game Stuttering Diagnosis*](https://fpsheaven.com/pages/fix-game-stuttering).
- **Prior Verified References (G105–G210)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G210** — 51 core `.ts` modules + 57 `.mjs` helpers + 9 engineering docs.
- **G212** (`bridgebound-relic-lore.ts`) — Spoiler-gated synergy & legacy lore dossiers (`0 B`).
- **G211** (`g211-combo-hud.mjs`) — Tabular-nums combo/Fever/BPM HUD formatter with `reducedMotion` pulse guard.
- **G213** (`g213-spike-classifier.mjs`) — Frame-time spike classifier separating pauses, WebGL loss, warm-up, and hitches.

### Next High-Standard Brainstorm Queue (G214–G216, Unimplemented)
1. **G214 — Enemy Intent Telegraph Strip (`g214-intent-strip.mjs`)** *(Score: 57.5/58)*: Compact multi-enemy intent badges showing incoming `melee`/`ring`/`pulse` shapes before strike frames.
2. **G215 — Prestige Milestone Tracker (`bridgebound-milestones.ts`)** *(Score: 57/58)*: Read-only completion ratio across catalysts, codex, titles, bestiary, and relic lore (`0 B`).
3. **G216 — Shader Uniform Clamp Audit (`g216-shader-audit.mjs`)** *(Score: 56.5/58)*: Static helper checking Fresnel/lighting uniforms for finite values and `reducedMotion` bounds.
