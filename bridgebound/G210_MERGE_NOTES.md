# G210 — Static Merge-Conflict Pre-Check & Schema Sync Notes

Concise pre-rebase checklist for reconciling `bridgebound-telemetry-schema.ts` and additive modules onto `feat/content-juice-endgame` (G104).

---

## 1. Schema & Whitelist Verification
- **Optional sibling fields:** `18` registered entries (`affixState`, `staggerStats`, `catalysts`, `encounters`, `contracts`, `heat`, `codex`, `splits`, `assist`, `keybinds`, `titles`, `presets`, `pity`, `offlineMeta`, `hints`, `bestiary`, `draftDeck`, `legacyPerks`).
- **Canonical save events:** `30` unique events in `CANONICAL_G105_SAVE_EVENTS`.
- **New G207–G209 live checkpoint delta:** `0 B` (enrage timer is per-fight transient; preset badges and vignette CSS are pure view helpers).

## 2. Rebase Guardrails
- Keep `bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, top-level `src/core/*`, `package*.json`, and `*.test.*` / `*.spec.*` untouched.
- Prefer G104's existing event emitter loop and attach `tickBossEnrage()` (`bridgebound-boss-phases.ts`), `buildPresetDiffBadges()` (`g208-preset-badges.mjs`), and `computeBiomeVignetteStyle()` (`g209-biome-vignette.mjs`) via adapter calls.
