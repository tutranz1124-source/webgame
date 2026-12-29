# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should clear **at least 15/18 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must pass without exception.

---

## 1. Eighteen-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1 | **Orthogonality** | Changes *how* the player plays (decisions, windows, routing, procs) rather than flat `+X%` stat inflation. |
| 2 | **Dual-Channel Readability** | Critical state transitions pair visual signifier + synthesized audio cue (never audio-only or color-only). |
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

---

## 2. Verified Open-Source & Industry References

- **Analytical Critically Damped Springs (G124)**:
  - [Daniel Holden — *Spring-It-On: The Game Developer's Spring-Roll-Call*](https://theorangeduck.com/page/spring-roll-call) (Apr 2021) & [`orangeduck/Motion-Matching/controller.cpp`](https://github.com/orangeduck/Motion-Matching/blob/main/controller.cpp) (`halflife`-parameterized critically damped spring).
- **W3C Gamepad API & Radial Deadzones (G125)**:
  - [MDN — *Implementing controls using the Gamepad API*](https://developer.mozilla.org/en-US/docs/Games/Techniques/Controls_Gamepad_API) & [`Gamepad.mapping`](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/mapping).
  - [ensemblejs/gamepad-api-mappings](https://github.com/ensemblejs/gamepad-api-mappings) (scaled radial deadzone rescaling) & [Adam Jones — *W3C Standard Gamepad Mapping*](https://adamjones.me/blog/gamepad-mapping/).
- **Attack Token Queues, Phase Gates & Credit Spawners (G126)**:
  - [Why AI-Coded Games Still Feel Broken: 3 Missing Physics (dev.to, Dec 2026)](https://dev.to/kajian_du_5c58aead7d2bc8e/why-ai-coded-games-still-feel-broken-3-missing-physics-combat-rules-with-live-60fps-labs-3hke) (`maxTokens`, `minStaggerMs >= 340ms`, HP phase-gate clamping).
  - [Designing Melee Enemies — Attack Tokens (citing DOOM GDC 2018)](https://gamedevsuperpowers.com/lessons/melee-enemy-behaviour/).
  - *Risk of Rain 2* Combat Director credit-budget model ([RiskyMod Thunderstore notes](https://old.thunderstore.io/c/riskofrain2/p/Risky_Lives/RiskyMod/v/0.7.0/)).
- **Multi-Tab Sync & BroadcastChannel IPC (G127)**:
  - [Real-time React: Syncing State Across Browser Tabs (dev.to, Mar 2026)](https://dev.to/childrentime/real-time-react-syncing-state-across-browser-tabs-hn5) (`localStorage` + `BroadcastChannel` pairing).
  - [Multi-Tab State Synchronization with BroadcastChannel (dpopstudio.co, Oct 2026)](https://dpopstudio.co/blog/architecting-multi-tab-state-synchronization-nextjs-broadcastchannel-web-workers) (`senderTabId` echo guard + sequence vector ordering).
- **Three.js Instancing, Draw Calls & DPR Capping (G128)**:
  - [Utsubo — *100 Three.js Tips That Actually Improve Performance* (Sep 2026)](https://www.utsubo.com/blog/threejs-best-practices-100-tips).
  - [Hon Tran — *Three.js Performance Optimization: 7 Fixes for FPS & Memory* (Jun 2026)](https://www.hontran.dev/blog/three-js-performance-optimization) (`InstancedMesh`, DPR `<= 2`).
  - [MetaDesign Solutions — *Three.js Performance Optimization* (Oct 2026)](https://metadesignsolutions.com/blog/threejs-performance-optimization-best-practices) (draw-call budgeting `< 100` mobile target).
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
- **G124** (`g124-spring-camera.mjs`) — Analytical critically damped spring solver (`halflife`, zero overshoot, velocity-preserving retargeting, `reducedMotion` snap).
- **G125** (`g125-gamepad.mjs`) — W3C Gamepad API layer with scaled radial deadzone, Xbox/PS/Switch/Generic glyph sets, hotplug handling & input-mode switching.
- **G126** (`bridgebound-director.ts`) — Attack Token Queue (`minStaggerMs >= 340`, lease expiration), boss HP phase-gate clamping, and deterministic credit-budget wave spawner.
- **G127** (`bridgebound-tab-sync.ts` + `g127-tab-sync-channel.mjs`) — Lamport logical clock echo-safe multi-tab sync over `BroadcastChannel` with `storage` fallback.
- **G128** (`g128-instanced-fx.mjs`) — Single-draw-call `InstancedMesh` burst spark pool (`matrixAutoUpdate = false`, golden-angle deterministic bursts, DPR cap `<= 2`, `dispose()`).
- **G129** (`bridgebound-i18n.ts`) — Zero-dependency `en` / `vi` localization registry with `Intl.PluralRules` and stacked-diacritic line-height tokens.

### Next High-Standard Brainstorm Queue (G130–G132, Unimplemented)
1. **G130 — Adaptive Render-Quality Governor (P95 Frame-Budget Scaler)** *(Score: 16/18)*: Pairs `g117-telemetry-aria.mjs` P² P95 frame-time estimates with `g128-instanced-fx.mjs` DPR/spark caps via a Schmitt-trigger hysteresis gate (`g121-hud-smoothing.mjs`) to step visual quality smoothly between `ultra` / `balanced` / `saver` without thrashing.
2. **G131 — Boss Attack Pattern Choreography Timeline & Interrupt Windows** *(Score: 15.5/18)*: Declarative multi-beat boss combo sequencer (`windup -> strike -> recover -> feint`) anchored strictly to `dtMs`, exposing crisp interruptible frames for Perfect-Dodge Echo (`G106`) and Stagger-Break (`G105B`) plus matching dual-channel audio cues.
3. **G132 — Zero-Alloc Event Bus & Diagnostic Flight Recorder Ring** *(Score: 15/18)*: Fixed-capacity typed-array ring recording the last 128 combat/save/director event codes and delta ticks so post-defeat death recaps ("Why did I die in the last 3s?") render factually with zero runtime log bloat.
