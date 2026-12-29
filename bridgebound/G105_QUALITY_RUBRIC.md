# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound must clear **at least 10/12 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must pass without exception.

---

## 1. Twelve-Gate Quality Rubric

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

---

## 2. Verified Open-Source & Industry References

- **Control Fairness & Input Buffering**:
  - [Maddy Thorson — *Celeste & Forgiveness*](https://www.maddymakesgames.com/articles/celeste_and_forgiveness/index.html) — coyote time, buffering, and generous timing windows in the player's favor.
  - [SpriteCook — *Coyote time, jump buffering and corner correction*](https://www.spritecook.ai/blog/coyote-time-jump-buffering-corner-correction) — `0.1s` tick-based buffer pitfalls & death/pause buffer clearing.
  - [madeyellow/InputBuffer](https://github.com/madeyellow/InputBuffer) — dedicated per-action buffers so unrelated button presses never clobber one another.
  - [raduacg/game-mechanics-optimizations (`72_input_buffering.md`)](https://github.com/raduacg/game-mechanics-optimizations/blob/main/72_input_buffering.md) — `150–200ms` buffer ceiling.
- **Modular Difficulty Scaling**:
  - [*Hades* Pact of Punishment vs *Slay the Spire* Ascension discussion](https://www.reddit.com/r/HadesTheGame/comments/t9l0d3/an_appreciation_of_hades_difficulty_scaling/) — player-chosen modular pacts with tied rewards vs linear-only progression.
  - [*Slay the Spire*: Metrics Driven Design and Balance (Anthony Giovannetti, GDC Vault)](https://www.gdcvault.com/play/1025731/-Slay-the-Spire-Metrics) — sequential difficulty stratification & daily seeded modes.
- **Architecture, Object Pooling & Zero-GC Buffers**:
  - [Robert Nystrom — *Object Pool*](https://gameprogrammingpatterns.com/object-pool.html) & [*State Pattern*](https://gameprogrammingpatterns.com/state.html) — voice stealing & orthogonal FSMs.
  - [padenot/ringbuf.js](https://github.com/padenot/ringbuf.js/) (MPL-2.0) — preallocated typed-array ring buffers minimizing allocations/copies.
  - [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS) — lean SoA typed-array layout reference.
  - [ondras/rot.js](https://github.com/ondras/rot.js/) (BSD-3) — zero-dependency JS roguelike algorithms.
- **Deterministic PRNGs & Proc Safety**:
  - [jurerotar/ts-seedrandom](https://github.com/jurerotar/ts-seedrandom) & [philihp/pcg](https://github.com/philihp/pcg).
  - [GAS Framework inspired by *Risk of Rain 2*](https://www.vitorcantao.com/post/gas-gameplay-framework/) — proc coefficients & proc masks preventing recursive loops.
- **Zero-Asset Web Audio & Ambient Drones**:
  - [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) (MIT) & [chr15m/jsfxr](https://github.com/chr15m/jsfxr).
  - [MDN `DynamicsCompressorNode`](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode) — master bus limiting.
  - [web.dev — *How to add effects to audio*](https://web.dev/articles/media/audio-effects) & [CSS-Tricks — *Introduction to Web Audio API*](https://css-tricks.com/introduction-web-audio-api/) (`BiquadFilterNode` modulation, stopped oscillator rebuild rule).
  - [Abhiroop1122/drone-machine](https://github.com/Abhiroop1122/drone-machine) & [GnarlyGnarGusta/gilbertizer_v1](https://github.com/GnarlyGnarGusta/gilbertizer_v1) — ambient drone layering references.
- **Accessibility & Color Universal Design**:
  - [Okabe & Ito (2008) / Wong (2011) Color Universal Design Palette](https://www.labcanvas.com/tools/palettes/okabe-ito) (`#E69F00`, `#56B4E9`, `#009E73`, `#F0E442`, `#0072B2`, `#D55E00`, `#CC79A7`, `#000000`) & [FigCanvas Okabe-Ito WCAG breakdown](https://figcanvas.com/blog/okabe-ito-palette-hex-rgb-wong-prism).
  - [Game Accessibility Guidelines — *Full list*](https://gameaccessibilityguidelines.com/full-list/) & [*Ensure no essential information is conveyed by a fixed colour alone*](https://gameaccessibilityguidelines.com/ensure-no-essential-information-is-conveyed-by-a-fixed-colour-alone/).
- **Three.js Performance & Game Feel**:
  - [Three.js `InstancedMesh` Docs](https://threejs.org/docs/#api/en/objects/InstancedMesh.count), [Three.js Memory Management (`dispose()`)](https://threejsdemos.com/demos/performance/memory), [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-gameplay-systems/SKILL.md).
  - [20 Game Feel Principles](https://www.manuelsanchezdev.com/blog/game-feel-principles-animated-godot) & [Egmatic — *Game Feel & Juice*](https://egmatic.com/blog/how-to-make-your-game-feel-good).

---

## 3. Delivery Status & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–E** — Elite Affixes & Cleanse, Boss Poise/Stagger, Reaction Catalysts, Mid-Bridge Encounter FSM, Daily Seeded Contracts & Chronicle, Shared Audio Bus, HUD/3D Extensions.
- **G106** (`bridgebound-input-buffer.ts`) — Per-action `120ms` input buffer + Perfect-Dodge Echo (`0 B` save delta).
- **G107** (`bridgebound-heat.ts`) — Modular 5-pact Heat Dial (`enabledMask` + `bestHeatCleared`, `~55 B`).
- **G108** (`bridgebound-codex.ts`) — Organic bitmask Discovery Codex + `?seed=YYYY-MM-DD-T2-H6` URL token codec (`~50 B`).
- **G109** (`g109-ambient-drone.mjs`) — Adaptive dual-oscillator realm ambient drone (`visibilitychange`/mute/pause safe, `0 B`).
- **G110** (`g110-soa-ring.mjs`) — Zero-GC SoA typed-array ring buffer for popups/cues (`0 B`).
- **G111** (`g111-accessibility-tokens.mjs`) — Okabe-Ito CUD + High-Contrast palette modes and shape/dash/symbol/label telegraph redundancy (`0 B`).

### Next High-Standard Ideas (G112–G114, Unimplemented)
1. **G112 — Ghost Run Delta Splits & Pacing Marker** *(Score: 11/12)*: Compact checkpoint array of 7 boss-clear split timestamps (`Uint16Array` deciseconds, `~40 B`) compared live against personal-best split deltas (`-1.4s` green / `+0.8s` vermilion with `▲/▼` icons). Zero external libs, deterministic PB chase loop.
2. **G113 — Contextual Threat-Priority Auto-Assist Toggle** *(Score: 10.5/12)*: Accessibility/idle toggle allowing `autoFlask` or target focus to prioritize the highest-threat affixed target (e.g., `hexveil` before `bulwark`) or cleanse at `>= 1` `brittle` stack during Boss Rush, with clear player override priority.
3. **G114 — Compact Replay Input Tape Exporter** *(Score: 10/12)*: Records discrete player actions (`tick`, `actionId`) into a tiny delta-encoded base64 tape alongside the G108 `?seed=` token so players can share deterministic challenge clears with zero backend infrastructure.
