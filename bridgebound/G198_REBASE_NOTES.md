# G198 — Rebase Conflict Resolver Notes (`feat/content-juice-endgame` Integration)

Concise reference for merging `feat/g105-affixes-stagger` (PR #83) into `feat/content-juice-endgame` (G104) once pushed.

---

## 1. Expected Merge Hotspots
- **Event whitelist arrays** in `bridgebound-idle.ts`: spread `CANONICAL_G105_SAVE_EVENTS` (28 events) from `bridgebound-telemetry-schema.ts` and verify with `verifyEventWhitelist()`.
- **Optional checkpoint serialization** in `bridgebound-idle.ts`: add the 17 sibling fields from `OPTIONAL_CHECKPOINT_FIELDS` (`affixState`, `staggerStats`, `catalysts`, `encounters`, `contracts`, `heat`, `codex`, `splits`, `assist`, `keybinds`, `titles`, `presets`, `pity`, `offlineMeta`, `hints`, `bestiary`, `draftDeck`).
- **HUD & keybind hooks** in `g37-combat-identity-view.mjs` / `g18-reforged-review.mjs`: keep `MAX_HERO_HALO_LAYERS = 3`, keep 4-tab drawer intact, and guard WASD `keydown` with `isEditableEventTarget()`.

## 2. Conflict Resolution Rule
- Prefer G104's existing core loop ownership (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts` stay untouched) and wire G105–G197 through additive adapters (`g136-runtime-facade.mjs`, `g194-phase-cues.mjs`, `g196-diag-redact.mjs`).
