# G231 — Rebase Conflict Dry-Run & Handoff Checklist (`G105A–G230`, Draft PR #83)

Compact dry-run checklist for landing `feat/g105-affixes-stagger` onto `feat/content-juice-endgame` (G104) once pushed to GitHub.

---

## 1. Dry-Run Order
1. Fetch `origin/feat/content-juice-endgame` and verify `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and `*.test.*` / `*.spec.*` have zero edits.
2. Rebase or cherry-pick `feat/g105-affixes-stagger` additive modules (`56` core `.ts` modules + `70` `.mjs` helpers + `12` docs).
3. Resolve only the two expected integration points: `bridgebound-idle.ts` (18 optional checkpoint fields & 30 canonical save events) and view/keybind hooks (`isEditableEventTarget`, `MAX_HERO_HALO_LAYERS = 3`).
4. Keep the no-test policy intact unless an explicit runtime check is requested.
