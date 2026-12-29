# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should clear **at least 21/24 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Twenty-Four-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1 | **Orthogonality** | Changes *how* the player plays (decisions, windows, routing, procs) rather than flat `+X%` stat inflation. |
| 2 | **Dual-Channel Readability** | Critical state transitions pair visual signifier + synthesized audio cue (not audio-only or color-only). |
| 3 | **Risk-Reward Tension** | Buffs carry meaningful tradeoffs, cooldowns, or active play conditions (no strictly dominant auto-picks). |
| 4 | **Bounded Proc Math** | Chained/secondary procs declare an explicit `procCoefficient`, `maxChainDepth`, and `seen*` proc mask to limit recursive cascades. |
| 5 | **Determinism & Replay** | Gameplay randomness routes through seeded PRNG (`SplitMix32` / `Mulberry32` / FNV-1a), not bare `Math.random()`. |
| 6 | **Pause-Safe Time Accounting** | All timers decay via explicit `dtMs` inside `!paused` simulation ticks, not wall-clock `Date.now()` / `setTimeout()`. |
| 7 | **Checkpoint Hygiene** | Optional sibling fields only, strict `hydrate*()` validation/clamping, safe legacy defaults, bounded per-field byte budgets, preserving `seals.upgrades.length === seals.spent`. |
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
| 21 | **Perceptual Color Transitions & WebGL Context Recovery** | Realm/phase lighting transitions blend in **OKLab** (Ottosson 2021 matrices, avoiding muddy RGB midpoints) and snap cleanly under `reducedMotion`; WebGL hosts trap `webglcontextlost` (`preventDefault()`), bump a monotonic generation counter so stale async loads drop cleanly, and rebuild resources on `webglcontextrestored`. |
| 22 | **Transactional Presets & WAI-ARIA Focus Integrity** | Loadout presets show pure diffs and safely skip locked references without corrupting state; tablists use **WAI-ARIA APG** roving `tabindex` (`Left/Right/Home/End`, leaving orthogonal arrows for scroll) and modals trap `Tab`/`Shift+Tab`, handle capture-phase `Escape`, and restore focus to their opener. |
| 23 | **Multi-Modal Haptics, Edge Spatial Awareness & SC 2.1.4 Shortcuts** | Haptics (`vibrationActuator` / `navigator.vibrate`) use priority preemption, `>= 120ms` cooldowns, clamped durations (`<= 260ms`), `#setup` toggle, and `reducedMotion`/pause gating; off-screen threats/POIs project onto inset viewport edges with angular decluttering and Okabe-Ito shapes; single-character hotkeys comply with **WCAG 2.1 SC 2.1.4** (remappable, editable-guarded) and drive `aria-keyshortcuts` + cheat-sheet labels from one source. |
| 24 | **Replay Desync Detection, Scaling Bounds & Schema Contract Registry** | Periodic quantized **FNV-1a** replay digests locate the exact tick of any playback divergence; endless scaling curves clamp against overflow (`<= 1e12`) and audit TTK/TTD cliffs; all optional checkpoint sibling fields and save-event whitelists reconcile through one canonical registry with per-field byte-budget and finite-number checks. |

---

## 2. Verified Open-Source & Industry References

- **OKLab Perceptual Color Space (G137)**:
  - [Björn Ottosson — *A perceptual color space for image processing*](https://bottosson.github.io/posts/oklab/) (Dec 2020, matrices updated Jan 2021) & [Wikipedia — *Oklab color space*](https://en.wikipedia.org/wiki/Oklab_color_space).
  - [MDN — *CSS Color format converter*](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Colors/Color_format_converter) (Nov 2025).
- **WebGL Context Loss & Restoration (G139)**:
  - [Khronos WebGL Public Wiki — *HandlingContextLost*](https://wikis.khronos.org/webgl/HandlingContextLost) & [Three.js Issue #11435](https://github.com/mrdoob/three.js/issues/11435).
- **WAI-ARIA APG Roving Tabindex & Modal Dialogs (G141)**:
  - [W3C WAI-ARIA APG — *Tabs Pattern*](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) & [*Dialog (Modal) Pattern*](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).
  - [Orange Accessibility Guidelines — *Modal dialogs*](https://a11y-guidelines.orange.com/en/articles/modal-dialogs/) (Oct 2026) & [Phoca A11y Component Lab](https://www.phoca.cz/a11y-component-lab/modal-dialog).
- **Haptics, Deterministic Desync Digests & WCAG SC 2.1.4 (G142–G147)**:
  - W3C Gamepad Extensions (`vibrationActuator` `"dual-rumble"`) & W3C Vibration API (`navigator.vibrate`) standard contracts.
  - Lockstep/rollback rolling state-checksum verification (FNV-1a quantized snapshots inspired by GGPO desync detection).
  - W3C WCAG 2.1 SC 2.1.4 (Character Key Shortcuts) & WAI-ARIA `aria-keyshortcuts` formatting spec.
- **Prior Verified References (G105–G135)**:
  - Squirrel Eiserloh (GDC 2016) *Trauma²* shake; Jan Willem Nijman *The Art of Screenshake*; [Daniel Holden — *Spring-It-On*](https://theorangeduck.com/page/spring-roll-call).
  - [MDN Gamepad API](https://developer.mozilla.org/en-US/docs/Games/Techniques/Controls_Gamepad_API), [ensemblejs/gamepad-api-mappings](https://github.com/ensemblejs/gamepad-api-mappings), [dev.to *3 Missing Physics* (Dec 2026)](https://dev.to/kajian_du_5c58aead7d2bc8e/why-ai-coded-games-still-feel-broken-3-missing-physics-combat-rules-with-live-60fps-labs-3hke), [dpopstudio.co *BroadcastChannel Sync* (Oct 2026)](https://dpopstudio.co/blog/architecting-multi-tab-state-synchronization-nextjs-broadcastchannel-web-workers).
  - [Utsubo — *100 Three.js Tips* (Sep 2026)](https://www.utsubo.com/blog/threejs-best-practices-100-tips), [Hon Tran — *Three.js Performance* (Jun 2026)](https://www.hontran.dev/blog/three-js-performance-optimization), [MetaDesign Solutions (Oct 2026)](https://metadesignsolutions.com/blog/threejs-performance-optimization-best-practices).
  - [LiveSplit/LiveSplit](https://github.com/LiveSplit/LiveSplit/blob/master/src/LiveSplit.Core/Model/LiveSplitStateHelper.cs), [sx4im/chronos](https://github.com/sx4im/chronos), [minhducsun2002/leb128](https://github.com/minhducsun2002/leb128), [mrrasmussendk/UtilityAi](https://github.com/mrrasmussendk/UtilityAi), [Glenn Fiedler — *Fix Your Timestep!*](https://gafferongames.com/post/fix_your_timestep/), [React Text Game — *Save Migrations*](https://reacttextgame.dev/migrations/), [rfrenoy/psquare](https://github.com/rfrenoy/psquare), [MDN ARIA Live Regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions).
  - [Altanis/spatial-hashgrid](https://github.com/Altanis/spatial-hashgrid), [grumpypixel/SpatialHash-js](https://github.com/grumpypixel/SpatialHash-js), [OWASP XSS Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html), [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [MDN `KeyboardEvent.code`](https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code).
  - [Maddy Thorson — *Celeste & Forgiveness*](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html), [madeyellow/InputBuffer](https://github.com/madeyellow/InputBuffer), [Anthony Giovannetti — *Slay the Spire* (GDC Vault)](https://www.gdcvault.com/play/1025731/-Slay-the-Spire-Metrics), [Robert Nystrom — *Object Pool*](https://gameprogrammingpatterns.com/object-pool.html), [padenot/ringbuf.js](https://github.com/padenot/ringbuf.js/), [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS), [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [Okabe-Ito CUD Palette](https://www.labcanvas.com/tools/palettes/okabe-ito).

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–E** — Elite Affixes & Cleanse, Boss Poise/Stagger, Reaction Catalysts, Mid-Bridge Encounter FSM, Daily Seeded Contracts & Chronicle, Shared Audio Bus, HUD/3D Extensions.
- **G106–G111** — Input Buffer + Perfect-Dodge Echo, Heat Pact Dial, Discovery Codex + `?seed=`, Adaptive Realm Ambient Drone, Zero-GC SoA Ring, Okabe-Ito CUD Tokens.
- **G112–G117** — LiveSplit-style Rush Deltas, IAUS Utility AI Assist, LEB128/CRC32 Replay Tape, Fixed-Timestep Accumulator, Versioned CRC32 Save Envelope, P² Quantiles + Throttled ARIA Announcer.
- **G118–G123** — FSM Determinism Auditor, Pooled Spatial Hazard Grid, XSS-Hardened SVG Build Card, Anti-Flicker HUD Smoothing, Physical `code` Keybind Remapper, EHP & Economy Invariant Analyzer.
- **G124–G129** — Critically Damped Spring Camera, Gamepad Deadzone Layer, Token/Phase-Gate Combat Director, Lamport Multi-Tab Sync, Instanced FX Pool, `en`/`vi` i18n Micro-Registry.
- **G130–G135** — Adaptive P95 Quality Governor, 7-Boss Choreography Sequencer, Flight Recorder Death Recap, Trauma² Feel Sequencer, Declarative Synergy Graph, Quota-Aware Storage Guard.
- **G136–G141** — Unified Runtime Facade, OKLab Realm Lighting Ramp, Milestone Title Bitmask, WebGL Lifecycle Guard, Transactional Loadout Presets, WAI-ARIA APG Roving Tabs & Modal Focus Trap.
- **G142** (`g142-haptics.mjs`) — Priority-arbitrated procedural haptic pulse sequencer (`dual-rumble` + `navigator.vibrate`, `>= 120ms` cooldown, `<= 260ms` clamp, `reducedMotion`/pause safe).
- **G143** (`bridgebound-replay-verify.ts`) — Periodic quantized FNV-1a replay digest recorder & divergent-tick verifier.
- **G144** (`g144-edge-indicators.mjs`) — Off-screen threat/POI ray-AABB edge-indicator projector with angular-sector decluttering & Okabe-Ito shape/symbol redundancy.
- **G145** (`bridgebound-scaling.ts`) — Piecewise endless scaling curve (`<= 1e12` ceiling), Paragon cost progression, and TTK/TTD cliff auditor.
- **G146** (`g146-aria-shortcuts.mjs`) — W3C `aria-keyshortcuts` formatter, platform-aware labels, WCAG 2.1 SC 2.1.4 auditor, and single-source cheat-sheet builder.
- **G147** (`bridgebound-telemetry-schema.ts`) — Canonical 22-event save whitelist & 12-field optional checkpoint byte-budget registry.

### Next High-Standard Brainstorm Queue (G148–G150, Unimplemented)
1. **G148 — Adaptive Audio Ducking & Sidechain Mixer (`g148-audio-mixer.mjs`)** *(Score: 21/24)*: Dynamically ducks the G109 ambient drone `-6 dB` during Stagger-Break, Boss Phase shifts, and critical alerts with smooth attack/release gain ramps so high-priority SFX cut through clearly without raising peak loudness.
2. **G149 — Safe-Area Responsive Viewport & DPR Layout Solver (`g149-viewport-layout.mjs`)** *(Score: 20.5/24)*: Computes safe inset rectangles across desktop ultrawide, split-screen, and mobile notched viewports, driving `#g104-top-stack`, G144 edge margins, and touch-action button clusters without clipping or overlapping the playable bridge.
3. **G150 — End-to-End Integration Patch Plan & Merge Checklist (`G150_MERGE_PLAYBOOK.md`)** *(Score: 20/24)*: Exact line-level rebase and verification playbook aligning `feat/g105-affixes-stagger` (PR #83) cleanly onto `feat/content-juice-endgame` (G104) once pushed, including exact reconciliation matrix with `bridgebound-g38-boss.ts` (`BossMechanics`).
