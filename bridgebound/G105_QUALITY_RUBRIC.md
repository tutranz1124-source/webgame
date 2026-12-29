# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 67/70 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Seventy-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–67 | **Prior G105–G222 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 68 | **Relic Set Resonance & Caps** | 2-piece and 3-piece relic sets evaluate deterministically with capped reaction/poise/refund totals and `0 B` checkpoint overhead. |
| 69 | **Boss Vulnerability Readability** | Resistance strips pair directional symbols (`▼`/`●`/`▲`), percentage deltas, and tactical hints without color-only cues. |
| 70 | **Handoff Readiness Check** | Branch handoff notes document exact module counts, rubric gates, protected-file guards, and rebase prerequisites. |

---

## 2. Verified Open-Source & Industry References

- **Relic Set Bonuses & Buildcraft (G224)**: [Crate Entertainment Forum — *Relic Management UI and Relic Set Bonuses*](https://forums.crateentertainment.com/t/improvement-for-relic-management-ui-and-relic-set-bonuses/161098) & [r/gamedesign — *Relic system with condition + bonus*](https://www.reddit.com/r/gamedesign/comments/1sk98p2/relic_system_with_condition_bonus_generate_all/).
- **Boss Vulnerability & Telegraph Readability (G223)**: [AI Game Prototype Enemy Telegraph Readability Test](https://buildgameswithai.com/blog/ai-game-prototype-enemy-telegraph-readability-test) & [Argentics — *Game HUD Design*](https://www.argentics.io/game-hud-design).
- **Prior Verified References (G105–G222)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G222** — 54 core `.ts` modules + 65 `.mjs` helpers + 10 engineering docs.
- **G224** (`bridgebound-relic-sets.ts`) — Pure 2pc/3pc relic set resonance evaluator (`0 B`).
- **G223** (`g223-resistance-strip.mjs`) — Non-color-only boss elemental vulnerability & resistance pills.
- **G225** (`G225_HANDOFF_NOTES.md`) — Consolidated merge sign-off checklist.

### Next High-Standard Brainstorm Queue (G226–G228, Unimplemented)
1. **G226 — Stagger Window Countdown Pill (`g226-stagger-pill.mjs`)** *(Score: 69.5/70)*: Tabular-nums vulnerability timer during G105B poise breaks.
2. **G227 — Realm Weather Intensity Curve (`bridgebound-weather-curve.ts`)** *(Score: 69/70)*: Pure scaling helper pairing G130 quality tiers with G159 atmosphere density (`0 B`).
3. **G228 — Preset Slot Comparator (`g228-preset-compare.mjs`)** *(Score: 68.5/70)*: Side-by-side summary of two G140 loadout presets before swapping.
