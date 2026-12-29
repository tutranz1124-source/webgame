# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 61/64 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Sixty-Four-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–61 | **Prior G105–G216 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 62 | **DR-Aware Cadence Guidance** | Boss counter recommendations pair G131 beat windows with G172 diminishing-returns tiers without mutating state. |
| 63 | **Verified Palette Swatch Previews** | `#setup` palette previews report WCAG contrast ratios and pass/fail flags across all color modes. |
| 64 | **Current Integration Status Sync** | Branch handoff docs reflect accurate module counts, rubric gates, and schema totals before merge. |

---

## 2. Verified Open-Source & Industry References

- **UI Color Contrast & Accessibility (G217)**: [IxDF — *UI Color Palette 2026*](https://ixdf.org/literature/article/ui-color-palette), [Nexfield Academy — *Color in UI Design 2026*](https://nexfield.academy/en/knowledge/color-and-ui-design-2026/) & [Muzli — *Accessible UI Checklist 2026*](https://muz.li/blog/how-to-make-your-ui-accessible-a-practical-checklist-for-2026/).
- **Boss Cadence & Counterplay (G218)**: [r/gamedev — *Boss Battle Mechanics*](https://www.reddit.com/r/gamedev/comments/24v4wa/how_to_design_boss_battle_mechanics/), [Yu-kai Chou — *Mastering the Boss Fight*](https://yukaichou.com/advanced-gamification/game-design-technique-14-mastering-the-boss-fight/) & [r/gamedesign — *Boss Challenge Design*](https://www.reddit.com/r/gamedesign/comments/1adpf27/how_do_you_design_bosses_to_be_more_challenging/).
- **Prior Verified References (G105–G216)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G216** — 53 core `.ts` modules + 61 `.mjs` helpers + 9 engineering docs.
- **G218** (`bridgebound-cadence-note.ts`) — Read-only boss cadence & DR counter advisor (`0 B`).
- **G217** (`g217-palette-preview.mjs`) — WCAG contrast swatch cards for `#setup` palette selection.
- **G219** (`G219_INTEGRATION_STATUS.md`) — Branch integration status & schema snapshot.

### Next High-Standard Brainstorm Queue (G220–G222, Unimplemented)
1. **G220 — Encounter Modifier Synergy Badges (`g220-affix-badges.mjs`)** *(Score: 63.5/64)*: Renders G184 compound affix threats with counter-trigger glyphs in HUD strips.
2. **G221 — Procedural Sky-Dome Tint Controller (`g221-sky-dome.mjs`)** *(Score: 63/64)*: Soft horizon-to-zenith gradient shift synced with G137 OKLab realm lighting.
3. **G222 — Save Envelope Audit Summary (`g222-envelope-audit.mjs`)** *(Score: 62.5/64)*: Compact diagnostic line pairing G147 byte budgets with G135 storage status.
