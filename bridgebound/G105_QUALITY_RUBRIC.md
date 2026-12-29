# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should clear **at least 23/26 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Twenty-Six-Gate Quality Rubric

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
| 25 | **Bounded Variance, Anti-Stacking Steering & Continuous Collision** | Luck mechanics route through **PRD** ($P(N)=C \cdot N$, ignoring ineligible rolls) plus optional soft/hard pity caps; multi-agent steering separates allies and orbits attack tokens via **Context Steering** (non-cumulative max-merge, hysteresis, sub-slot parabolic interpolation); fast dashes/lunges resolve via **swept circle-vs-circle CCD** with tangent sliding. |
| 26 | **Bounded Idle Catch-Up, Noise-Buffer Foley & Privacy-Safe Diagnostics** | Offline catch-up accepts injected `elapsedMs`, rejects negative clock skew, applies piecewise diminishing yield (`4h/8h/12h`), and halts before boss gates; procedural foley reuses pre-baked **Paul Kellet pink/white noise** buffers (zero per-hit allocation); self-diagnostic bundles aggregate invariant/perf/a11y checks locally with zero PII or network beacons. |

---

## 2. Verified Open-Source & Industry References

- **Context Steering (G152)**:
  - [Andrew Fray — *Game AI Pro 2*, Ch. 18: "Context Steering"](https://www.gameaipro.com/GameAIPro2/GameAIPro2_Chapter18_Context_Steering_Behavior-Driven_Steering_at_the_Macro_Scale.pdf) & [Andrew Fray — *Context Behaviours Know How To Share*](https://andrewfray.wordpress.com/2013/03/26/context-behaviours-know-how-to-share/) (non-cumulative max-merge, danger masking, temporal hysteresis, sub-slot interpolation).
  - [Nele Traichel — *Context Steering with Differential-Drive Robots* (2022)](https://www.ci.ovgu.de/is_media/Master+und+Bachelor_Arbeiten+/MasterThesis_NeleTraichel-p-7068.pdf).
- **Pseudo-Random Distribution / Pity Math (G151)**:
  - [Liquipedia Dota 2 Wiki — *Random Distribution*](https://liquipedia.net/dota2/Random_Distribution) (exact `p = 0.25 -> C ~= 0.0847, Max N = 12`, ineligible-attempt rule).
  - [lxsmnsyc/PRD](https://github.com/lxsmnsyc/PRD) & [Gaming StackExchange — *Calculating constant C in Dota 2 PRD*](https://gaming.stackexchange.com/questions/161430/calculating-the-constant-c-in-dota-2-pseudo-random-distribution).
- **Paul Kellet Pink Noise Foley Synthesis (G156)**:
  - [Software Mansion — *Noise generation (Paul Kellet refined method)*](https://docs.swmansion.com/react-native-audio-api/docs/guides/noise-generation/).
  - [Ryosuke — *Generating Pink Noise for Audio Worklets* (Aug 2025)](https://whoisryosuke.com/blog/2025/generating-pink-noise-for-audio-worklets/).
- **Swept Continuous Collision Detection (G154)**:
  - [Unity Manual — *Sweep-based CCD*](https://docs.unity.com/en-us/engine/6000.0/manual/physics-section/physics-overview/collision-section/collision-detection/continuous/sweep-based-ccd).
- **Prior Verified References (G105–G150)**:
  - [Björn Ottosson — *OKLab*](https://bottosson.github.io/posts/oklab/), [Khronos *HandlingContextLost*](https://wikis.khronos.org/webgl/HandlingContextLost), [W3C WAI-ARIA APG Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) & [Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [Orange Modal Guidelines](https://a11y-guidelines.orange.com/en/articles/modal-dialogs/).
  - [Daniel Holden — *Spring-It-On*](https://theorangeduck.com/page/spring-roll-call), [MDN Gamepad API](https://developer.mozilla.org/en-US/docs/Games/Techniques/Controls_Gamepad_API), [ensemblejs/gamepad-api-mappings](https://github.com/ensemblejs/gamepad-api-mappings), [Utsubo — *100 Three.js Tips*](https://www.utsubo.com/blog/threejs-best-practices-100-tips), [LiveSplit/LiveSplit](https://github.com/LiveSplit/LiveSplit/blob/master/src/LiveSplit.Core/Model/LiveSplitStateHelper.cs), [sx4im/chronos](https://github.com/sx4im/chronos), [mrrasmussendk/UtilityAi](https://github.com/mrrasmussendk/UtilityAi), [Glenn Fiedler — *Fix Your Timestep!*](https://gafferongames.com/post/fix_your_timestep/), [React Text Game — *Save Migrations*](https://reacttextgame.dev/migrations/), [rfrenoy/psquare](https://github.com/rfrenoy/psquare), [Altanis/spatial-hashgrid](https://github.com/Altanis/spatial-hashgrid), [OWASP XSS Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html), [WCAG 2.2 SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX), [Okabe-Ito CUD Palette](https://www.labcanvas.com/tools/palettes/okabe-ito).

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
- **G142–G150** — Procedural Haptics, FNV-1a Replay Verifier, Off-Screen Edge Indicators, Endless Scaling Cliff Auditor, SC 2.1.4 ARIA Shortcuts, Schema/Whitelist Registry, Audio Ducking Mixer, Safe-Area Viewport Solver, Merge Playbook.
- **G151** (`bridgebound-pity.ts`) — Binary-search-solved Dota 2 PRD + soft/hard pity escalation engine (`~70–120 B`, ineligible-roll safe).
- **G152** (`bridgebound-steering.ts`) — Zero-GC Context Steering solver (interest/danger max-merge, ally separation, token orbiting, hysteresis, parabolic sub-slot interpolation).
- **G153** (`bridgebound-offline.ts`) — Deterministic bounded offline catch-up simulator (`100%/65%/40%` up to `12h`, negative skew rejection, boss-gate pause, Well-Rested Vigor buff, `~60 B`).
- **G154** (`bridgebound-collision.ts`) — Swept circle-vs-circle CCD, tangent slide response, segment-circle & melee arc tests.
- **G155** (`g155-diagnostics.mjs`) — Zero-network, privacy-safe self-diagnostic report aggregator (JSON + plain text).
- **G156** (`g156-foley-synth.mjs`) — Pooled Paul Kellet pink/white noise procedural foley synthesizer (`slash_whoosh`, `ice_shatter`, `burn_sizzle`, `shield_parry`, `stone_step`).

### Next High-Standard Brainstorm Queue (G157–G159, Unimplemented)
1. **G157 — Adaptive Tutorial & Contextual Hint Director (`bridgebound-hints.ts`)** *(Score: 23.5/26)*: Event-gated one-shot contextual micro-hints (never modal walls of text) that show only when a player misses a mechanic twice (e.g., stacked debuffs without cleansing, holding unused charged flasks near low HP), persisted in a tiny bitmask (`~16 B`).
2. **G158 — Deterministic Floating Damage Lane Packer & Readability Declutter (`g158-callout-packer.mjs`)** *(Score: 23/26)*: Zero-GC interval lane solver preventing stacked crits, reactions, and `thermal_shatter` callouts from obscuring the boss silhouette during Fever Rampage while prioritizing reaction/stagger labels.
3. **G159 — Procedural Weather & Realm Particle Accent Layer (`g159-realm-weather.mjs`)** *(Score: 22.5/26)*: Extends G128 `InstancedMesh` batching to gentle realm atmosphere (citadel embers, frost snowdrift, hollow motes) dynamically scaled by G130 quality governor and frozen cleanly under `prefers-reduced-motion: reduce`.
