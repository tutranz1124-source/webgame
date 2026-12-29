# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound must clear **at least 13/16 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must pass without exception.

---

## 1. Sixteen-Gate Quality Rubric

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
| 15 | **Spatial Clarity, Anti-Flicker & Layout-Safe Input** | Overlapping hazards resolve via spatial hashing + safe-pocket recommendations; HUD warnings apply dual-threshold Schmitt-trigger hysteresis + framerate-independent EMA smoothing; keyboard remapping uses physical `KeyboardEvent.code` with conflict checks & WCAG 2.5.8 touch target sizing (`>= 24px` min / `>= 44px` enhanced). |
| 16 | **Static Safety, SVG Hardening & EHP Balance** | Core `.ts` passes FSM-lexer determinism auditing (handling comments/strings/templates accurately); inline SVGs omit `<foreignObject>`, scripts, event attrs, and remote URLs while including `<title>`/`<desc>`/`aria-labelledby`; armor/HP math validates marginal EHP parity & economy invariants. |

---

## 2. Verified Open-Source & Industry References

- **Spatial Hashing & Broadphase Collision**:
  - [Altanis/spatial-hashgrid](https://github.com/Altanis/spatial-hashgrid) — TypeScript spatial hashgrid architecture.
  - [grumpypixel/SpatialHash-js](https://github.com/grumpypixel/SpatialHash-js) — power-of-two `cellShift` bucketing and duplicate-candidate awareness.
- **SVG Accessibility & XSS Hardening**:
  - [MDN — *SVG in HTML introduction*](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_in_HTML) (`viewBox`, `<title>` first child, `<desc>`, `aria-labelledby`).
  - [mgifford/ACCESSIBILITY.md — *SVG Accessibility Best Practices*](https://github.com/mgifford/ACCESSIBILITY.md/blob/main/examples/SVG_ACCESSIBILITY_BEST_PRACTICES.md).
  - [OWASP — *Cross Site Scripting Prevention Cheat Sheet*](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html) & [SVG `foreignObject` Security Guide](https://www.svggenie.com/blog/svg-foreignobject-security).
- **Game UI Hierarchy, Timing & Touch Ergonomics**:
  - [UI Challenges — *Game UI Design: Complete Guide*](https://www.uichallenges.design/guides/game-ui-design) & [Game UI Animation Principles](https://gamineai.com/blog/game-ui-animation-creating-smooth-engaging-interface-transitions) (`100–400ms` transitions, `2–4s` toast linger, reduced-motion respect).
  - [W3C WAI — *WCAG 2.2 SC 2.5.8 Target Size (Minimum)*](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) (`24x24px` min, `44x44px` enhanced).
  - [MDN — *`KeyboardEvent.code`*](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code) (layout-independent physical keys + `key` fallback note).
- **ARPG Effective HP (EHP) & Economy Math**:
  - [Armor vs All-Resist EHP Linear Scaling Discussion](https://www.reddit.com/r/diablo3/comments/23c7y9/armor_vs_ar_diminishing_returns_data/) (`DR = AR/(AR + K*lvl)`, `EHP = HP / (1 - DR)`).
- **Speedrun Splits, Determinism, Utility AI & Runtime Stability**:
  - [LiveSplit/LiveSplit (`LiveSplitStateHelper.cs`)](https://github.com/LiveSplit/LiveSplit/blob/master/src/LiveSplit.Core/Model/LiveSplitStateHelper.cs), [sx4im/chronos](https://github.com/sx4im/chronos), [minhducsun2002/leb128](https://github.com/minhducsun2002/leb128), [mrrasmussendk/UtilityAi](https://github.com/mrrasmussendk/UtilityAi).
  - [Glenn Fiedler — *Fix Your Timestep!*](https://gafferongames.com/post/fix_your_timestep/), [Saleae — *Versioning TypeScript Types*](https://blog.saleae.com/versioning-typescript-types/), [React Text Game — *Save Migrations*](https://reacttextgame.dev/migrations/).
  - [rfrenoy/psquare](https://github.com/rfrenoy/psquare), [MDN — *ARIA Live Regions*](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions), [QualiBooth — *ARIA Guide*](https://www.qualibooth.com/resources/what-is-aria/).
- **Prior Core References (G105–G111)**:
  - [Maddy Thorson — *Celeste & Forgiveness*](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html), [madeyellow/InputBuffer](https://github.com/madeyellow/InputBuffer), [Anthony Giovannetti — *Slay the Spire* (GDC Vault)](https://www.gdcvault.com/play/1025731/-Slay-the-Spire-Metrics).
  - [Robert Nystrom — *Object Pool*](https://gameprogrammingpatterns.com/object-pool.html) & [*State*](https://gameprogrammingpatterns.com/state.html), [padenot/ringbuf.js](https://github.com/padenot/ringbuf.js/), [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS), [ondras/rot.js](https://github.com/ondras/rot.js/).
  - [jurerotar/ts-seedrandom](https://github.com/jurerotar/ts-seedrandom), [philihp/pcg](https://github.com/philihp/pcg), [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [MDN `DynamicsCompressorNode`](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode), [Okabe-Ito CUD Palette](https://www.labcanvas.com/tools/palettes/okabe-ito), [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/).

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
- **G118** (`g118-determinism-audit.mjs`) — FSM-lexer static non-determinism auditor preserving exact line/col offsets & handling template `${...}` expressions (`0 B`).
- **G119** (`bridgebound-spatial-grid.ts`) — Power-of-two pooled spatial hash grid with stamped query deduplication, safe-pocket solver & telegraph overlap clustering (`0 B`).
- **G120** (`g120-build-card-svg.mjs`) — XSS-hardened, accessible inline SVG Build Card generator + `auditSvgSafety()` verifier (`0 B`).
- **G121** (`g121-hud-smoothing.mjs`) — Schmitt-trigger hysteresis gate, framerate-independent EMA trailing bar & deduplicated toast pacer (`0 B`).
- **G122** (`bridgebound-keybinds.ts`) — Physical `KeyboardEvent.code` remapper with swap conflict resolution & WCAG 2.5.8 touch target tokens (`0–120 B`).
- **G123** (`bridgebound-ehp.ts`) — Linear EHP & diminishing-returns armor analyzer + cross-system economy invariant validator (`0 B`).

### Next High-Standard Brainstorm Queue (G124–G126, Unimplemented)
1. **G124 — Spring-Damper Camera Rig & Critically Damped Zoom Solver** *(Score: 14.5/16)*: Replaces linear camera lerp with an analytical critically damped spring (`omega`, velocity-preserving target changes) so boss zoom-outs and dash follow-through never overshoot or oscillate, honoring `prefers-reduced-motion: reduce`.
2. **G125 — Gamepad API Action Layer & Dual-Stick Deadzone Remapper** *(Score: 14/16)*: Radial inner/outer stick deadzone rescaling (prevents drift + keeps smooth diagonal speed), standard-layout button glyphs (Xbox/PS/Switch), hotplug toast notifications, and seamless input-model prompt switching.
3. **G126 — Deterministic Wave Director & Dynamic Pacing Budget ("Token Economy")** *(Score: 14/16)*: Threat-budget wave spawner (inspired by *Risk of Rain 2* Combat Director / *Doom Eternal* attack tokens) that caps concurrent melee/hazard threats using a spendable budget scaling smoothly with `rushTier` and `heat`, eliminating unfair overlapping off-screen burst spikes.
