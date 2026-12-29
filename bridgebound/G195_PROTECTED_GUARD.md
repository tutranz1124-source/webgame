# G195 — Protected-File Diff Guard & Final Pre-Merge Verification Checklist

Use this static checklist right before promoting `feat/g105-affixes-stagger` (PR #83) or a rebased `feat/g105-integrated` branch into `feat/content-juice-endgame` / `gh-pages`.

---

## 1. Protected Files (Must Have Zero Diff vs. Base)

- `bridgebound/g16-pins/a/src/core/bridgebound-loot.ts`
- `bridgebound/g30-checkpoint-store.mjs`
- `bridgebound/g16-pins/a/src/core/bridgebound-g23.ts`
- Top-level `src/core/*`
- `package.json` and `package-lock.json`
- All `*.test.*` and `*.spec.*` files

---

## 2. Structural & Runtime Invariants

- **Acyclic module graph (`G183`):** Max import depth `<= 2`, zero circular dependencies, zero runtime imports of protected files.
- **Persistence invariants (`G147` / `G123`):** `17` optional sibling checkpoint fields (`<=` per-field byte budgets, no `NaN`/`Infinity`), `28` canonical save events (`verifyEventWhitelist().ok === true`), and `seals.upgrades.length === seals.spent`.
- **3D & audio budgets:** `MAX_HERO_HALO_LAYERS = 3`, `MAX_VOICES = 6` with compressor limiter & voice stealing, `InstancedMesh` pools with `dispose()`, and `webglcontextlost` generation invalidation (`G139`).
- **Accessibility & security:** `prefers-reduced-motion: reduce`, Okabe-Ito palettes with WCAG contrast checks (`G161`), roving tabindex + modal focus trap (`G141`), SC 2.1.4 shortcut audit (`G146`), CSP-safe CSS (`G185`), XSS-safe SVG (`G120`/`G168`/`G171`/`G188`), and zero unwaived nondeterminism in core `.ts` (`G118`).

---

## 3. No-Test Execution Policy Reminder

Do **not** run unit tests, Playwright suites, linters, typecheckers, builds, `node`, `tsc`, or CI workflows unless explicitly requested for a runtime verification pass.
