# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound must clear **at least 11/14 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must pass without exception.

---

## 1. Fourteen-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1 | **Orthogonality** | Changes *how* the player plays (decisions, windows, routing, procs) rather than flat `+X%` stat inflation. |
| 2 | **Dual-Channel Readability** | Critical state transitions pair visual signifier + synthesized audio cue (never audio-only or color-only). |
| 3 | **Risk-Reward Tension** | Buffs carry meaningful tradeoffs, cooldowns, or active play conditions (no strictly dominant auto-picks). |
| 4 | **Bounded Proc Math** | Chained/secondary procs declare an explicit `procCoefficient`, `maxChainDepth`, and `seen*` proc mask to prevent infinite recursive cascades. |
| 5 | **Determinism & Replay** | Gameplay randomness routes through seeded PRNG (`SplitMix32` / `Mulberry32` / FNV-1a), never bare `Math.random()`. |
| 6 | **Pause-Safe Time Accounting** | All timers decay via explicit `dtMs` inside `!paused` simulation ticks, never wall-clock `Date.now()` / `setTimeout()`. |
| 7 | **Checkpoint Hygiene** | Optional sibling fields only, strict `hydrate*()` validation/clamping, safe legacy defaults, `< 300 B` typical delta per system, zero broken invariants (`seals.upgrades.length === seals.spent`). |
| 8 | **GPU & Voice Hygiene** | Pooled geometry/materials with explicit `dispose()` (not just `scene.remove()`), `MAX_HERO_HALO_LAYERS = 3`, `MAX_VOICES = 6` with priority stealing + master `DynamicsCompressorNode`, zero-GC typed arrays on high-frequency rings. |
| 9 | **Accessibility & Motion** | `prefers-reduced-motion: reduce`, `#setup` shake/hit-stop toggles, WCAG 2.3.1 flash ceiling (`<= 3 Hz`), editable-target `keydown` guard, ARIA roles/pressed states. |
| 10 | **Zero-Dependency Discipline** | Zero external audio/image assets, zero new npm packages, Node 22 `--experimental-strip-types` safe `.ts` (no `enum`, `namespace`, or parameter properties). |
| 11 | **Color-Blind & Shape Redundancy** | Essential combat/telegraph cues pair **Okabe-Ito CUD** hex options with distinct shape/dash/symbol/text labels (never fixed color alone). |
| 12 | **Forgiveness & Control Fairness** | Dedicated per-action input buffers (`100–150ms`), explicit fairness floors (`>= 260ms` windup), and mandatory buffer clearing on death, respawn, pause, and menu transitions. |
| 13 | **Integrity, Versioning & Safe Decode** | Importable tokens/tapes enforce magic headers, version checks, bounded sizes, and **CRC32 (`0xEDB88320`)** corruption rejection; save envelopes run pure BFS-validated sequential migrations without silent data wipes. |
| 14 | **Fixed-Step Stability & Screen-Reader Pacing** | Simulation loops clamp raw `dtMs` (`<= 100ms`) with bounded substeps against spiral-of-death; streaming telemetry uses $O(1)$ space (**P² quantile**); ARIA live announcements throttle polite updates and never double-pair `role="alert"` + `aria-live="assertive"`. |

---

## 2. Verified Open-Source & Industry References

- **Speedrun Split Pacing & Deltas**:
  - [LiveSplit/LiveSplit (`LiveSplitStateHelper.cs`)](https://github.com/LiveSplit/LiveSplit/blob/master/src/LiveSplit.Core/Model/LiveSplitStateHelper.cs) — cumulative split delta, segment delta, best segment ("Gold"), and Sum of Best model.
- **Deterministic Simulation & Replay Tapes**:
  - [sx4im/chronos](https://github.com/sx4im/chronos) — deterministic replay capsules and non-deterministic global hygiene for TypeScript/Node.js.
  - [minhducsun2002/leb128](https://github.com/minhducsun2002/leb128) — LEB128 unsigned varint delta encoding pattern.
  - [IEEE CRC32 in TypeScript (0xEDB88320 / TextEncoder)](https://medium.com/@vbabak/implementing-crc32-in-typescript-ff3453a1a9e7).
- **Utility AI & Target Threat Scoring**:
  - [mrrasmussendk/UtilityAi](https://github.com/mrrasmussendk/UtilityAi) — Dave Mark's Infinite Axis Utility System (IAUS): normalized `[0, 1]` considerations, response curves, geometric mean composition, and multiplicative zero veto.
- **Fixed-Timestep Simulation Stability**:
  - [Glenn Fiedler — *Fix Your Timestep!* (Gaffer On Games)](https://gafferongames.com/post/fix_your_timestep/) — clamped frame delta accumulator against spiral-of-death + visual interpolation alpha.
- **Save Schema Migration & Integrity**:
  - [Saleae — *Versioning TypeScript Types*](https://blog.saleae.com/versioning-typescript-types/) — sequential version upgrade chains for backward compatibility.
  - [React Text Game — *Save Migrations*](https://reacttextgame.dev/migrations/) — BFS shortest-path migration chain execution with pure single-change functions.
- **Online Streaming Quantiles & Screen-Reader Accessibility**:
  - [rfrenoy/psquare](https://github.com/rfrenoy/psquare) & [Andrey Akinshin — *P² quantile estimator*](https://aakinshin.net/posts/p2-quantile-estimator-intro/) — constant-memory $O(1)$ P50/P95/P99 estimation.
  - [MDN — *ARIA Live Regions*](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions) & [QualiBooth (2026) — *ARIA Roles, Landmarks, and Live Regions*](https://www.qualibooth.com/resources/what-is-aria/) — polite-first announcements and avoiding VoiceOver double-speaking when pairing `role="alert"` with redundant `aria-live="assertive"`.
- **Control Fairness & Input Buffering**:
  - [Maddy Thorson — *Celeste & Forgiveness*](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html)
  - [madeyellow/InputBuffer](https://github.com/madeyellow/InputBuffer) & [raduacg/game-mechanics-optimizations (`72_input_buffering.md`)](https://github.com/raduacg/game-mechanics-optimizations/blob/main/72_input_buffering.md).
- **Modular Difficulty Scaling, Pooling & Zero-GC Buffers**:
  - [Anthony Giovannetti — *Slay the Spire*: Metrics Driven Design (GDC Vault)](https://www.gdcvault.com/play/1025731/-Slay-the-Spire-Metrics).
  - [Robert Nystrom — *Object Pool*](https://gameprogrammingpatterns.com/object-pool.html) & [*State Pattern*](https://gameprogrammingpatterns.com/state.html).
  - [padenot/ringbuf.js](https://github.com/padenot/ringbuf.js/), [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS), [ondras/rot.js](https://github.com/ondras/rot.js/).
- **Deterministic PRNGs, Proc Safety, Audio & Color Universal Design**:
  - [jurerotar/ts-seedrandom](https://github.com/jurerotar/ts-seedrandom), [philihp/pcg](https://github.com/philihp/pcg), [GAS Framework (*Risk of Rain 2* proc masks)](https://www.vitorcantao.com/post/gas-gameplay-framework/).
  - [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [chr15m/jsfxr](https://github.com/chr15m/jsfxr), [MDN `DynamicsCompressorNode`](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode), [Abhiroop1122/drone-machine](https://github.com/Abhiroop1122/drone-machine).
  - [Okabe & Ito (2008) / Wong (2011) CUD Palette](https://www.labcanvas.com/tools/palettes/okabe-ito) & [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/).
  - [Three.js `InstancedMesh` Docs](https://threejs.org/docs/#api/en/objects/InstancedMesh.count) & [Three.js Memory Management](https://threejsdemos.com/demos/performance/memory).

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–E** — Elite Affixes & Cleanse, Boss Poise/Stagger, Reaction Catalysts, Mid-Bridge Encounter FSM, Daily Seeded Contracts & Chronicle, Shared Audio Bus, HUD/3D Extensions.
- **G106** (`bridgebound-input-buffer.ts`) — Per-action `120ms` input buffer + Perfect-Dodge Echo (`0 B`).
- **G107** (`bridgebound-heat.ts`) — Modular 5-pact Heat Dial (`~55 B`).
- **G108** (`bridgebound-codex.ts`) — Organic bitmask Discovery Codex + `?seed=` token codec (`~50 B`).
- **G109** (`g109-ambient-drone.mjs`) — Adaptive dual-oscillator realm ambient drone (`0 B`).
- **G110** (`g110-soa-ring.mjs`) — Zero-GC SoA typed-array ring buffer (`0 B`).
- **G111** (`g111-accessibility-tokens.mjs`) — Okabe-Ito CUD + High-Contrast palette & shape redundancy (`0 B`).
- **G112** (`bridgebound-splits.ts`) — LiveSplit-style 7-Boss Rush deltas, Gold Segments & Sum of Best (`~45–100 B`).
- **G113** (`bridgebound-assist.ts`) — IAUS Utility AI target threat-priority & smart cleanse auto-assist (`~50 B`).
- **G114** (`bridgebound-replay-tape.ts`) — Unsigned LEB128 delta-encoded Base64url replay tape + IEEE CRC32 (`0 B` saved).
- **G115** (`g115-timestep.mjs`) — Fixed-timestep accumulator with `100ms` clamp & spiral-of-death guard (`0 B`).
- **G116** (`bridgebound-save-envelope.ts`) — Versioned CRC32 save envelope & BFS-validated sequential migration chain (`0 B` runtime overhead).
- **G117** (`g117-telemetry-aria.mjs`) — $O(1)$ P² streaming quantile estimator + throttled ARIA live region announcer (`0 B`).

### Next High-Standard Brainstorm Queue (G118–G120, Unimplemented)
1. **G118 — Deterministic Non-Determinism Static Auditor CLI Spec** *(Score: 13/14)*: Inspired by `sx4im/chronos check`, a zero-dep regex/AST static scanner spec verifying that `bridgebound/g16-pins/a/src/core/*.ts` contains zero bare `Math.random()`, `Date.now()`, `performance.now()`, or `setTimeout()` calls—keeping replays bit-reproducible without running tests or external tools.
2. **G119 — Spatial Threat Grid & Telegraph Overlap Resolver** *(Score: 12.5/14)*: Lightweight uniform grid bucketing active hazards (`guardianPulse`, `guardianRing`, `shrine`, `caravan`) to highlight guaranteed safe pockets and prevent overlapping unreadable ring clusters inside the 3D bridge viewport.
3. **G120 — End-of-Run Build Card SVG Generator (Zero-Asset Shareable Snapshot)** *(Score: 12/14)*: Pure-string sanitized inline SVG generator rendering realm theme, 7-Boss split bar, active Catalysts, Heat pacts, PB badge, and `?seed=` QR-free token into a downloadable/copyable card (respecting Okabe-Ito palettes and zero external fonts/images).
