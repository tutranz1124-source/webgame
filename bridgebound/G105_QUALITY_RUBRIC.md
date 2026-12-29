# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should clear **at least 17/20 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Twenty-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1 | **Orthogonality** | Changes *how* the player plays (decisions, windows, routing, procs) rather than flat `+X%` stat inflation. |
| 2 | **Dual-Channel Readability** | Critical state transitions pair visual signifier + synthesized audio cue (not audio-only or color-only). |
| 3 | **Risk-Reward Tension** | Buffs carry meaningful tradeoffs, cooldowns, or active play conditions (no strictly dominant auto-picks). |
| 4 | **Bounded Proc Math** | Chained/secondary procs declare an explicit `procCoefficient`, `maxChainDepth`, and `seen*` proc mask to limit recursive cascades. |
| 5 | **Determinism & Replay** | Gameplay randomness routes through seeded PRNG (`SplitMix32` / `Mulberry32` / FNV-1a), not bare `Math.random()`. |
| 6 | **Pause-Safe Time Accounting** | All timers decay via explicit `dtMs` inside `!paused` simulation ticks, not wall-clock `Date.now()` / `setTimeout()`. |
| 7 | **Checkpoint Hygiene** | Optional sibling fields only, strict `hydrate*()` validation/clamping, safe legacy defaults, `< 300 B` typical delta per system, preserving `seals.upgrades.length === seals.spent`. |
| 8 | **GPU & Voice Hygiene** | Pooled geometry/materials with explicit `dispose()` (not just `scene.remove()`), `MAX_HERO_HALO_LAYERS = 3`, `MAX_VOICES = 6` with priority stealing + master `DynamicsCompressorNode`, zero-GC typed arrays on high-frequency rings. |
| 9 | **Accessibility & Motion** | `prefers-reduced-motion: reduce`, `#setup` shake/hit-stop toggles, WCAG 2.3.1 flash ceiling (`<= 3 Hz`), editable-target `keydown` guard, ARIA roles/pressed states. |
| 10 | **Zero-Dependency Discipline** | Zero external audio/image assets, zero new npm packages, Node 22 `--experimental-strip-types` safe `.ts` (no `enum`, `namespace`, or parameter properties). |
| 11 | **Color-Blind & Shape Redundancy** | Essential combat/telegraph cues pair **Okabe-Ito CUD** hex options with distinct shape/dash/symbol/text labels (not fixed color alone). |
| 12 | **Forgiveness & Control Fairness** | Dedicated per-action input buffers (`100–150ms`), explicit fairness floors (`>= 260ms` windup), and buffer clearing on death, respawn, pause, and menu transitions. |
| 13 | **Integrity, Versioning & Safe Decode** | Importable tokens/tapes enforce magic headers, version checks, bounded sizes, and **CRC32 (`0xEDB88320`)** corruption rejection; save envelopes run pure BFS-validated sequential migrations without silent data wipes. |
| 14 | **Fixed-Step Stability & Screen-Reader Pacing** | Simulation loops clamp raw `dtMs` (`<= 100ms`) with bounded substeps against spiral-of-death; streaming telemetry uses $O(1)$ space (**P² quantile**); ARIA live announcements throttle polite updates and avoid pairing `role="alert"` + `aria-live="assertive"`. |
| 15 | **Spatial Clarity, Anti-Flicker & Layout-Safe Input** | Overlapping hazards resolve via spatial hashing + safe-pocket hints; HUD warnings apply dual-threshold Schmitt-trigger hysteresis + framerate-independent EMA smoothing; keyboard remapping uses physical `KeyboardEvent.code` with conflict checks & WCAG 2.5.8 touch target sizing (`>= 24px` min / `>= 44px` enhanced). |
| 16 | **Static Safety, SVG Hardening & EHP Balance** | Core `.ts` passes FSM-lexer determinism auditing (handling comments/strings/templates); inline SVGs omit `<foreignObject>`, scripts, event attrs, and remote URLs while including `<title>`/`<desc>`/`aria-labelledby`; armor/HP math validates marginal EHP parity & economy invariants. |
| 17 | **Combat Director Pacing & Phase-Gate Safety** | Multi-enemy attacks coordinate through a lease-bounded **attack token queue** (`minStaggerMs >= 340`, leak-proof release on death/stagger/retreat) and boss HP transitions apply **phase-gate clamping** so burst damage cannot skip phases or heal bosses. |
| 18 | **Cross-Tab Conflict Safety, Draw-Call Budget & i18n Readiness** | Multi-tab sync rejects echoes via `senderTabId` + monotonic **Lamport clock** over `BroadcastChannel` IPC (with `storage` fallback); repeated 3D particles batch through a single `InstancedMesh` (`matrixAutoUpdate = false`, DPR capped at `<= 2`, full `dispose()`); player-facing strings route through a zero-dep `Intl.PluralRules` registry (`en` / `vi` ready). |
| 19 | **Adaptive Performance Governance & Impact Budget** | Dynamic quality scaling uses warmed-up **P² P95** frame times gated by hysteresis (avoiding cold-start thrashing); impact hitstop uses non-stacking max-wins caps (`<= 90ms`); camera shake uses decaying **trauma²** with deterministic noise (no `Math.random()`) honoring `Full`/`Subtle`/`Off` + `reducedMotion`. |
| 20 | **Storage Resilience, Choreography & Diagnostic Observability** | Persistence wrappers handle `QuotaExceededError`/`SecurityError` with CRC32 backup rotation & in-memory fallback; boss attack cycles expose declarative `dtMs` beats aligned to Perfect-Dodge (`140ms`) & interrupt windows; high-frequency combat telemetry uses fixed-capacity typed-array flight recorders for factual post-defeat recaps; build synergies surface via a declarative non-mutating graph. |

---

## 2. Verified Open-Source & Industry References

- **Camera Shake, Trauma² & Hit-Stop (G133)**:
  - Squirrel Eiserloh (GDC 2016) — *"Math for Game Programmers: Juicing Your Cameras with Math"* (trauma `[0, 1]`, `shake = trauma^2`, linear decay).
  - Jan Willem Nijman — *"The Art of Screenshake"* (Vlambeer talk) & Steve Swink — *"Game Feel"* (non-stacking impact freeze principles).
- **Resilient Browser Storage & Quotas (G135)**:
  - W3C Web Storage API / MDN `Storage` & `QuotaExceededError` handling patterns (backup rotation, private-mode `SecurityError` trapping, UTF-8 byte sizing).
- **Analytical Critically Damped Springs (G124)**:
  - [Daniel Holden — *Spring-It-On: The Game Developer's Spring-Roll-Call*](https://theorangeduck.com/page/spring-roll-call) (Apr 2021) & [`orangeduck/Motion-Matching/controller.cpp`](https://github.com/orangeduck/Motion-Matching/blob/main/controller.cpp).
- **W3C Gamepad API & Radial Deadzones (G125)**:
  - [MDN — *Implementing controls using the Gamepad API*](https://developer.mozilla.org/en-US/docs/Games/Techniques/Controls_Gamepad_API) & [`Gamepad.mapping`](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/mapping).
  - [ensemblejs/gamepad-api-mappings](https://github.com/ensemblejs/gamepad-api-mappings) & [Adam Jones — *W3C Standard Gamepad Mapping*](https://adamjones.me/blog/gamepad-mapping/).
- **Attack Token Queues, Phase Gates & Credit Spawners (G126)**:
  - [Why AI-Coded Games Still Feel Broken: 3 Missing Physics (dev.to, Dec 2026)](https://dev.to/kajian_du_5c58aead7d2bc8e/why-ai-coded-games-still-feel-broken-3-missing-physics-combat-rules-with-live-60fps-labs-3hke).
  - [Designing Melee Enemies — Attack Tokens (citing DOOM GDC 2018)](https://gamedevsuperpowers.com/lessons/melee-enemy-behaviour/).
  - *Risk of Rain 2* Combat Director credit-budget model ([RiskyMod Thunderstore notes](https://old.thunderstore.io/c/riskofrain2/p/Risky_Lives/RiskyMod/v/0.7.0/)).
- **Multi-Tab Sync & BroadcastChannel IPC (G127)**:
  - [Real-time React: Syncing State Across Browser Tabs (dev.to, Mar 2026)](https://dev.to/childrentime/real-time-react-syncing-state-across-browser-tabs-hn5).
  - [Multi-Tab State Synchronization with BroadcastChannel (dpopstudio.co, Oct 2026)](https://dpopstudio.co/blog/architecting-multi-tab-state-synchronization-nextjs-broadcastchannel-web-workers).
- **Three.js Instancing, Draw Calls & DPR Capping (G128)**:
  - [Utsubo — *100 Three.js Tips That Actually Improve Performance* (Sep 2026)](https://www.utsubo.com/blog/threejs-best-practices-100-tips).
  - [Hon Tran — *Three.js Performance Optimization* (Jun 2026)](https://www.hontran.dev/blog/three-js-performance-optimization) & [MetaDesign Solutions — *Three.js Performance Optimization* (Oct 2026)](https://metadesignsolutions.com/blog/threejs-performance-optimization-best-practices).
- **Prior Core References (G105–G123)**:
  - [Altanis/spatial-hashgrid](https://github.com/Altanis/spatial-hashgrid), [grumpypixel/SpatialHash-js](https://github.com/grumpypixel/SpatialHash-js), [MDN SVG in HTML](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_in_HTML), [OWASP XSS Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html), [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [MDN `KeyboardEvent.code`](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code).
  - [LiveSplit/LiveSplit](https://github.com/LiveSplit/LiveSplit/blob/master/src/LiveSplit.Core/Model/LiveSplitStateHelper.cs), [sx4im/chronos](https://github.com/sx4im/chronos), [minhducsun2002/leb128](https://github.com/minhducsun2002/leb128), [mrrasmussendk/UtilityAi](https://github.com/mrrasmussendk/UtilityAi), [Glenn Fiedler — *Fix Your Timestep!*](https://gafferongames.com/post/fix_your_timestep/), [React Text Game — *Save Migrations*](https://reacttextgame.dev/migrations/), [rfrenoy/psquare](https://github.com/rfrenoy/psquare), [MDN ARIA Live Regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions).
  - [Maddy Thorson — *Celeste & Forgiveness*](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html), [madeyellow/InputBuffer](https://github.com/madeyellow/InputBuffer), [Anthony Giovannetti — *Slay the Spire* (GDC Vault)](https://www.gdcvault.com/play/1025731/-Slay-the-Spire-Metrics), [Robert Nystrom — *Object Pool*](https://gameprogrammingpatterns.com/object-pool.html), [padenot/ringbuf.js](https://github.com/padenot/ringbuf.js/), [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS), [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [MDN `DynamicsCompressorNode`](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode), [Okabe-Ito CUD Palette](https://www.labcanvas.com/tools/palettes/okabe-ito).

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–E** — Elite Affixes & Cleanse, Boss Poise/Stagger, Reaction Catalysts, Mid-Bridge Encounter FSM, Daily Seeded Contracts & Chronicle, Shared Audio Bus, HUD/3D Extensions.
- **G106–G111** — Input Buffer + Perfect-Dodge Echo, Heat Pact Dial, Discovery Codex + `?seed=`, Adaptive Realm Ambient Drone, Zero-GC SoA Ring, Okabe-Ito CUD Tokens.
- **G112–G117** — LiveSplit-style Rush Deltas, IAUS Utility AI Assist, LEB128/CRC32 Replay Tape, Fixed-Timestep Accumulator, Versioned CRC32 Save Envelope, P² Quantiles + Throttled ARIA Announcer.
- **G118–G123** — FSM Determinism Auditor, Pooled Spatial Hazard Grid, XSS-Hardened SVG Build Card, Anti-Flicker HUD Smoothing, Physical `code` Keybind Remapper, EHP & Economy Invariant Analyzer.
- **G124–G129** — Critically Damped Spring Camera, Gamepad Deadzone Layer, Token/Phase-Gate Combat Director, Lamport Multi-Tab Sync, Instanced FX Pool, `en`/`vi` i18n Micro-Registry.
- **G130** (`g130-quality-governor.mjs`) — Adaptive P² P95 frame-budget quality governor (`ultra` / `balanced` / `saver`) reusing G117 + G121 hysteresis with warmup guard.
- **G131** (`bridgebound-choreography.ts`) — Declarative 7-boss attack pattern sequencer (`windup -> feint -> strike -> recover`) aligned to `140ms` Perfect-Dodge, `260ms` windup floor, and dual-channel audio cues.
- **G132** (`g132-flight-recorder.mjs`) — Fixed-capacity typed-array flight recorder & factual post-defeat death recap builder.
- **G133** (`g133-feel-sequencer.mjs`) — Max-wins non-stacking hitstop (`<= 90ms`) + deterministic trauma² directional camera shake sequencer.
- **G134** (`bridgebound-synergy-graph.ts`) — Declarative build synergy graph scoring active reactions, catalysts, realm cleanse counters, and Heat-pact matchups.
- **G135** (`g135-storage-guard.mjs`) — Quota-aware `localStorage` wrapper with CRC32 verification, `:bak` rotation, read-back check, and in-memory fallback.

### Next High-Standard Brainstorm Queue (G136–G138, Unimplemented)
1. **G136 — Headless Integration Smoke Spec & Unified Facade (`g136-runtime-facade.mjs`)** *(Score: 18/20)*: A single zero-dependency orchestrator wiring `createFixedTimestep`, `createDirectorState`, `createBossChoreography`, `createFeelSequencer`, `createFlightRecorder`, and `createQualityGovernor` behind one cohesive `createBridgeboundG105Facade()` API so merging into `feat/content-juice-endgame` becomes a ~20-line adapter change instead of 15 separate imports.
2. **G137 — Procedural Palette & Arena Lighting Ramp (`g137-realm-lighting.mjs`)** *(Score: 16.5/20)*: Interpolates key/rim/fog colors and ambient drone cutoff smoothly across realm transitions (`citadel` / `frost` / `hollow`) and boss phase escalations using perceptual OKLab/linear-RGB lerping while respecting `prefers-reduced-motion` and Okabe-Ito CVD contrast floors.
3. **G138 — Compact Milestone Achievement & Title Registry (`bridgebound-titles.ts`)** *(Score: 16/20)*: Pure bitmask progression titles earned organically across the entire expansion (e.g., *Guard Breaker*, *Pact Ascendant*, *Gold Split Runner*, *Hex Breaker*), surfaced in the G120 SVG Build Card and G105E Chronicle summary (`~20 B` checkpoint delta).
