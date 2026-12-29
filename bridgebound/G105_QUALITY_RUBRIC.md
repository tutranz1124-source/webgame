# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 73/76 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Seventy-Six-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–73 | **Prior G105–G228 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 74 | **Pre-Encounter Reward Forecast** | Reward strips combine G187 drop projections and G180 Seal bonuses with starvation warnings and ARIA text. |
| 75 | **Cleanse-Ward Aura & Arc Clarity** | Ward rings display remaining immunity via SVG arcs and pooled 3D meshes with `reducedMotion` and `dispose()`. |
| 76 | **Rebase Dry-Run Governance** | Dry-run notes verify exact module counts, integration points, and protected-file zero-diff rules. |

---

## 2. Verified Open-Source & Industry References

- **Reward Forecasts & Player Decisions (G229)**: [r/gamedesign — *How to tweak probabilities from player decisions*](https://www.reddit.com/r/gamedesign/comments/1j3apm6/how_to_tweak_probabilities_from_player_decisions/) & [Chaos Zero CBT Review — *Roguelike progression & clarity*](https://note.com/kamioai/n/n1a103c4ad007?hl=en).
- **Shield Auras & Accessible Radial HUD (G230)**: [insthync/awesome-unity3d](https://gitcode.com/gh_mirrors/aw/awesome-unity3d/?utm_source=gitcode_aigc_v1_t0&index=top&type=card&) & [r/ffxiv — *HUD/UI shield visibility*](https://www.reddit.com/r/ffxiv/comments/ulqiy6/i_wonder_what_hudui_enhancements_theyre/).
- **Rebase & PR Handoff Workflow (G231)**: [Rob Allen — *The beginner's guide to rebasing your PR*](https://akrabat.com/the-beginners-guide-to-rebasing-your-pr/) & [Efficiently Managing Branches and PRs with Rebasing](https://mayurdeorebytes.medium.com/git-workflow-efficiently-managing-branches-and-pull-requests-with-rebasing-96f31a8533f6).
- **Prior Verified References (G105–G228)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G228** — 56 core `.ts` modules + 68 `.mjs` helpers + 11 engineering docs.
- **G229** (`g229-reward-forecast.mjs`) — Pre-encounter Seal/material/Epic+ forecast strip (`0 B`).
- **G230** (`g230-ward-ring.mjs`) — Accessible SVG ward arc & pooled 3D shield aura (`dispose()`).
- **G231** (`G231_REBASE_DRYRUN.md`) — Dry-run rebase & protected-file handoff checklist.

### Next High-Standard Brainstorm Queue (G232–G234, Unimplemented)
1. **G232 — Encounter Affix Summary Line (`g232-affix-line.mjs`)** *(Score: 75.5/76)*: Concise one-line elite/boss threat readout for compact mobile HUDs.
2. **G233 — Boss Loot Preview Tooltip (`g233-boss-loot-tip.mjs`)** *(Score: 75/76)*: Pairs G223 resistance pills with G229 forecast badges.
3. **G234 — Release Artifact Manifest (`G234_ARTIFACTS.md`)** *(Score: 74.5/76)*: Final module & doc index before requesting PR #83 merge approval.
