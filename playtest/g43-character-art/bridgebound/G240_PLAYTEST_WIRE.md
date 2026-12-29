# G240 — Playtest Wire Guide (`feat/g105-affixes-stagger`, Draft PR #83)

All G105–G237 modules are now wired into one runnable entry path without touching any protected files (`bridgebound-loot.ts`, `g30-checkpoint-store.mjs`, `bridgebound-g23.ts`, `src/core/*`, `package*.json`, or test specs).

## Files Added in This Wire Push
- `bridgebound/g238-game-wire.mjs` — Unified `mountBridgeboundGameWire()` orchestrator (CSS tokens, OKLab sky dome, bridge props, arena landmarks, combo ribbons, projected decals, ward aura, phase cues, boss banners, affix/stagger/combo/pre-run HUD targets, redacted diagnostics, and full `dispose()`).
- `bridgebound/playtest.html` — Minimal standalone playtest host page.
- `bridgebound/g239-playtest-entry.mjs` — Browser entry wiring `requestAnimationFrame`, `prefers-reduced-motion`, pause control, and `window.__BRIDGEBOUND_WIRE__`.

## How to Test (Static / Browser Host)
- Serve the `bridgebound/` folder over any static HTTP server (e.g., GitHub Pages / branch preview) and open `bridgebound/playtest.html`.
- Inspect `window.__BRIDGEBOUND_WIRE__` in DevTools (`setRealm('frost' | 'hollow' | 'citadel')`, `setPaused(true | false)`, `wire.getRedactedDiagnostics()`).
- **Zero-test rule respected:** No `node`, `tsc`, Playwright, or CI runners were executed.
