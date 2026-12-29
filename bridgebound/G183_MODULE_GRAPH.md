# G183 — Static Export Index & Acyclic Module Dependency Graph (`G105A–G189`)

Complete dependency DAG for every standalone module added on `feat/g105-affixes-stagger` (draft **PR #83**). Confirmed structurally acyclic: **0 circular imports**, **0 imports of protected files**, and **0 external packages**.

---

## 1. Core Simulation Modules (`bridgebound/g16-pins/a/src/core/`, Node 22 `--experimental-strip-types` safe)

### Leaf Core Modules (Zero Internal Imports — 40 modules)
`bridgebound-affixes.ts` (G105A), `bridgebound-stagger.ts` (G105B), `bridgebound-catalysts.ts` (G105C), `bridgebound-encounters.ts` (G105D), `bridgebound-contracts.ts` (G105E), `bridgebound-input-buffer.ts` (G106), `bridgebound-heat.ts` (G107), `bridgebound-codex.ts` (G108), `bridgebound-splits.ts` (G112), `bridgebound-assist.ts` (G113), `bridgebound-replay-tape.ts` (G114), `bridgebound-spatial-grid.ts` (G119), `bridgebound-keybinds.ts` (G122), `bridgebound-ehp.ts` (G123), `bridgebound-director.ts` (G126), `bridgebound-tab-sync.ts` (G127), `bridgebound-i18n.ts` (G129), `bridgebound-choreography.ts` (G131), `bridgebound-synergy-graph.ts` (G134), `bridgebound-titles.ts` (G138), `bridgebound-loadout-presets.ts` (G140), `bridgebound-replay-verify.ts` (G143), `bridgebound-scaling.ts` (G145), `bridgebound-telemetry-schema.ts` (G147), `bridgebound-pity.ts` (G151), `bridgebound-steering.ts` (G152), `bridgebound-offline.ts` (G153), `bridgebound-collision.ts` (G154), `bridgebound-hints.ts` (G157), `bridgebound-enc-memory.ts` (G160), `bridgebound-damage-pipeline.ts` (G166), `bridgebound-cooldowns.ts` (G167), `bridgebound-event-bus.ts` (G170), `bridgebound-dr-tracker.ts` (G172), `bridgebound-filter-dsl.ts` (G176), `bridgebound-run-metrics.ts` (G178), `bridgebound-zone-mutators.ts` (G180), `bridgebound-undo-stack.ts` (G181), `bridgebound-affix-synergy.ts` (G184), `bridgebound-status-graph.ts` (G186).

### Composite Core Modules (Depth 1 — strictly acyclic)
| Module | Gate | Imports | Purpose |
|---|---|---|---|
| `bridgebound-save-envelope.ts` | G116 | `./bridgebound-replay-tape.ts` | CRC32 save envelope & BFS migration chain |
| `bridgebound-save-diff.ts` | G164 | `./bridgebound-replay-tape.ts` | Import diff previewer & 3-slot rollback ring |
| `bridgebound-build-code.ts` | G174 | `./bridgebound-replay-tape.ts` | `BB1-` share code encoder/decoder |
| `bridgebound-draft-deck.ts` | G169 | `./bridgebound-pity.ts` | 1-of-3 mid-run perk draft deck w/ PRD pity |
| `bridgebound-drop-curve.ts` | G187 | `./bridgebound-pity.ts` | Dry-run rarity weights, Seal rate & starvation audit |

---

## 2. Browser / Runtime / Audio / 3D / UI Helpers (`bridgebound/`)

### Leaf Helpers (Zero Internal Imports — 32 modules)
`g105-audio-bus.mjs`, `g105-adapters.mjs`, `g105-hud-extensions.mjs`, `g109-ambient-drone.mjs` (G109), `g110-soa-ring.mjs` (G110), `g111-accessibility-tokens.mjs` (G111), `g115-timestep.mjs` (G115), `g117-telemetry-aria.mjs` (G117), `g118-determinism-audit.mjs` (G118), `g121-hud-smoothing.mjs` (G121), `g124-spring-camera.mjs` (G124), `g125-gamepad.mjs` (G125), `g127-tab-sync-channel.mjs` (G127), `g128-instanced-fx.mjs` (G128), `g132-flight-recorder.mjs` (G132), `g133-feel-sequencer.mjs` (G133), `g135-storage-guard.mjs` (G135), `g137-realm-lighting.mjs` (G137), `g139-webgl-lifecycle.mjs` (G139), `g141-a11y-focus-trap.mjs` (G141), `g142-haptics.mjs` (G142), `g146-aria-shortcuts.mjs` (G146), `g148-audio-mixer.mjs` (G148), `g149-viewport-layout.mjs` (G149), `g156-foley-synth.mjs` (G156), `g158-callout-packer.mjs` (G158), `g162-anim-curves.mjs` (G162), `g165-proc-textures.mjs` (G165), `g173-gpu-budget.mjs` (G173), `g175-beat-quantizer.mjs` (G175), `g179-number-roll.mjs` (G179), `g182-bridge-props.mjs` (G182).

### Composite Helpers & Orchestrators (Depth 1–2 — strictly acyclic)
| Module | Gate | Internal Imports |
|---|---|---|
| `g120-build-card-svg.mjs` | G120 | `./g111-accessibility-tokens.mjs` |
| `g130-quality-governor.mjs` | G130 | `./g117-telemetry-aria.mjs`, `./g121-hud-smoothing.mjs` |
| `g144-edge-indicators.mjs` | G144 | `./g111-accessibility-tokens.mjs` |
| `g155-diagnostics.mjs` | G155 | `./g16-pins/a/src/core/bridgebound-telemetry-schema.ts`, `./g16-pins/a/src/core/bridgebound-ehp.ts`, `./g146-aria-shortcuts.mjs` |
| `g159-realm-weather.mjs` | G159 | `./g137-realm-lighting.mjs` |
| `g161-contrast-audit.mjs` | G161 | `./g111-accessibility-tokens.mjs` |
| `g168-radial-hud.mjs` | G168 | `./g111-accessibility-tokens.mjs` |
| `g171-minimap-svg.mjs` | G171 | `./g111-accessibility-tokens.mjs` |
| `g185-css-token-sheet.mjs` | G185 | `./g111-accessibility-tokens.mjs` |
| `g188-sparkline-svg.mjs` | G188 | `./g111-accessibility-tokens.mjs` |
| `g189-preflight-audit.mjs` | G189 | `./g118-determinism-audit.mjs`, `./g120-build-card-svg.mjs`, `./g185-css-token-sheet.mjs`, `./g161-contrast-audit.mjs`, `./g16-pins/a/src/core/bridgebound-telemetry-schema.ts` |
| `g136-runtime-facade.mjs` | G136 | `./g115-timestep.mjs`, `./g117-telemetry-aria.mjs`, `./g121-hud-smoothing.mjs`, `./g130-quality-governor.mjs`, `./g132-flight-recorder.mjs`, `./g133-feel-sequencer.mjs`, `./g135-storage-guard.mjs`, `./g137-realm-lighting.mjs`, `./g139-webgl-lifecycle.mjs` |

*(Maximum graph depth across the entire branch: **2** — `g136-runtime-facade.mjs` → `g130-quality-governor.mjs` → `g117`/`g121`.)*

---

## 3. Canonical Persistence Footprint (`bridgebound-telemetry-schema.ts`)
- **Optional sibling checkpoint fields:** `17` (`affixState`, `staggerStats`, `catalysts`, `encounters`, `contracts`, `heat`, `codex`, `splits`, `assist`, `keybinds`, `titles`, `presets`, `pity`, `offlineMeta`, `hints`, `bestiary`, `draftDeck`).
- **Canonical auto-save events:** `28` (`CANONICAL_G105_SAVE_EVENTS`).
- **New G187–G189 live checkpoint delta:** `0 B`.
- **Protected files referenced in runtime imports:** `0`.
