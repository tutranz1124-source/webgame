# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound must clear **at least 8/10 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must pass without exception.

---

## 1. Ten-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1 | **Orthogonality** | Changes *how* the player plays (decisions, windows, routing, procs) rather than flat `+X%` stat inflation. |
| 2 | **Dual-Channel Readability** | Every critical state transition pairs visual signifier + synthesized audio cue (never audio-only or color-only). |
| 3 | **Risk-Reward Tension** | Buffs carry meaningful tradeoffs, cooldowns, or active play conditions (no strictly dominant auto-picks). |
| 4 | **Bounded Proc Math** | Chained/secondary procs declare an explicit `procCoefficient`, `maxChainDepth`, and `seen*` proc mask to guarantee termination and stable frame pacing. |
| 5 | **Determinism & Replay** | Gameplay randomness routes through seeded PRNG (`SplitMix32` / `Mulberry32` / FNV-1a), never bare `Math.random()`. |
| 6 | **Pause-Safe Time Accounting** | All timers decay via explicit `dtMs` inside `!paused` simulation ticks, never wall-clock `Date.now()` / `setTimeout()`. |
| 7 | **Checkpoint Hygiene** | Optional sibling fields only, strict `hydrate*()` validation/clamping, safe legacy defaults, `< 300 B` delta per system, zero broken invariants (`seals.upgrades.length === seals.spent`). |
| 8 | **GPU & Voice Hygiene** | Pooled geometry/materials with explicit `dispose()` (not just `scene.remove()`), `MAX_HERO_HALO_LAYERS = 3`, `MAX_VOICES = 6` with priority stealing + master `DynamicsCompressorNode`. |
| 9 | **Accessibility & Motion** | `prefers-reduced-motion: reduce`, `#setup` shake/hit-stop toggles, WCAG 2.3.1 flash ceiling (`<= 3 Hz`), editable-target `keydown` guard, ARIA roles/pressed states. |
| 10 | **Zero-Dependency Discipline** | Zero external audio/image assets, zero new npm packages, Node 22 `--experimental-strip-types` safe `.ts` (no `enum`, `namespace`, or parameter properties). |

---

## 2. Verified Open-Source & Industry References

- **Robert Nystrom — *Game Programming Patterns***:
  - [Object Pool](https://gameprogrammingpatterns.com/object-pool.html) — priority-based sound voice stealing so crucial cues never drop silently.
  - [State Pattern](https://gameprogrammingpatterns.com/state.html) — dual/orthogonal FSMs to avoid state explosion ($n + m$ vs $n \times m$), applied to `bridgebound-encounters.ts`.
- **Deterministic PRNGs**:
  - [jurerotar/ts-seedrandom](https://github.com/jurerotar/ts-seedrandom) — comparison of Mulberry32, SplitMix32, SFC32, and PCG32 trade-offs.
  - [philihp/pcg](https://github.com/philihp/pcg) — serializable, rewindable PRNG state architecture.
- **Zero-Asset Procedural Audio**:
  - [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) (MIT, `< 1 KB` compressed, seeded noise synthesis).
  - [chr15m/jsfxr](https://github.com/chr15m/jsfxr) — preset mutation approach for pitch/envelope variety.
  - [MDN `DynamicsCompressorNode`](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode) — master-bus soft limiting (`threshold: -14`, `ratio: 6`).
- **Three.js Instancing & Memory Ownership**:
  - [Three.js `InstancedMesh` Docs](https://threejs.org/docs/#api/en/objects/InstancedMesh.count) — draw-call batching for repeated props/motes.
  - [Three.js Memory Management (`dispose()`)](https://threejsdemos.com/demos/performance/memory) — explicit subtree resource disposal with clear shared-resource ownership.
- **Proc Chains & Action-RPG Scaling**:
  - [GAS Framework inspired by *Risk of Rain 2*](https://www.vitorcantao.com/post/gas-gameplay-framework/) — proc coefficients & proc masks preventing infinite recursive cascades.
  - [*Slay the Spire*: Metrics Driven Design and Balance (Anthony Giovannetti, GDC Vault)](https://www.gdcvault.com/play/1025731/-Slay-the-Spire-Metrics) — sequential Ascension stratification & daily seeded modes.
- **Game Feel & Accessibility**:
  - [20 Game Feel Principles (Steve Swink synthesis)](https://www.manuelsanchezdev.com/blog/game-feel-principles-animated-godot) — hit-stop (`3-6` frames / `50-100 ms`), input buffer (`100-150 ms`), `+-5-10%` pitch jitter, WCAG 2.3.1 `<= 3` flashes/sec.
  - [Game Feel & Juice (Egmatic)](https://egmatic.com/blog/how-to-make-your-game-feel-good) — real-time control fidelity before visual polish.
- **Data-Oriented / Roguelike TS Toolkits**:
  - [ondras/rot.js](https://github.com/ondras/rot.js/) (BSD-3) and [NateTheGreatt/bitECS](https://github.com/NateTheGreatt/bitECS) — lean zero-dependency SoA patterns & roguelike architecture references.
  - [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills/blob/main/skills/threejs-gameplay-systems/SKILL.md) — explicit update ordering & allocation-light Three.js hot paths.

---

## 3. High-Standard Expansion Backlog (G106–G108)

### G106 — Input Buffer, Perfect-Dodge Echo & Telegraph Clarity (Score: 10/10)
- **Problem:** Fast 7-Boss Rush patterns feel unfair when flask (`1`/`2`/`3`), dodge, or brace presses land 80ms before recovery finishes.
- **Design:** A tiny `120ms` ring-buffered action queue (flask/brace/dash) + a visual ghost flash on **Perfect Dodge** (dodging inside the last `140ms` of a telegraph refunds `10%` flask charge and applies `50%` bonus poise damage on the next hit).
- **Ref:** Swink *Game Feel* (`100-150ms` input buffering), Hades *Divine Dash* agency lesson.
- **Checkpoint delta:** `0 B` (pure transient combat feel).

### G107 — Heat / Ascension Pact Dial (Optional Difficulty Ladder) (Score: 9.5/10)
- **Problem:** Experienced players out-scale `rushTier` once 2 Catalyst sockets + Paragon Reliquary blessings align.
- **Design:** Inspired by *Slay the Spire* Ascension + *Hades* Pact of Punishment — 5 independently toggleable opt-in Heat modifiers (`Double Affix`, `Iron Poise +25%`, `Scarcity Flasks`, `Brisk Telegraph -15%`, `Boss Frenzy`), each adding `+1` Heat level with deterministic Seal/Chronicle badge scaling (`bestHeatCleared`).
- **Ref:** Anthony Giovannetti GDC talk (sequential/modular difficulty stratification).
- **Checkpoint delta:** `~60 B` (`heat: { enabledMask, bestHeat }`).

### G108 — Build Synergy Codex & Replay Seed Export (Score: 9/10)
- **Problem:** Players discover `thermal_shatter` + `glacial_splinter` + `frostbite_breaker` combos organically, yet have no quick way to inspect discovered interactions or share a deterministic daily seed link.
- **Design:** Auto-unlocking lightweight codex entries (shows *only* mechanics the player has actually triggered, e.g., first Stagger-Break via Reaction, first Cursed Shrine clear) + a deterministic `?seed=YYYY-MM-DD-T2` URL parser for sharing runs.
- **Ref:** *Slay the Spire* Daily/Custom sharing, `philihp/pcg` reproducible seeds.
- **Checkpoint delta:** `~80 B` (compact bitmask `codexMask`).

### G109 — Procedural Ambient Drone & Dynamic Combat Intensity Layer (Score: 8.5/10)
- **Problem:** Web Audio currently fires transient SFX only; boss phase transitions and Fever Mode lack continuous atmospheric lift.
- **Design:** Zero-asset dual-oscillator low-passed ambient drone (`ZzFX`-style compact synthesis) routed through `createG105AudioBus`, cross-fading filter cutoff across `citadel` / `frost` / `hollow` realms and Phase 2/3 boss tension — strictly muted on `M`, `paused`, or tab `visibilitychange`.
- **Ref:** `KilledByAPixel/ZzFX`, MDN `DynamicsCompressorNode`.
- **Checkpoint delta:** `0 B`.

### G110 — SoA Damage-Event Ring Buffer & Zero-GC Hotpath Audit (Score: 9/10)
- **Problem:** High-density Fever Mode + `glacial_splinter` chains + `rupture` echoes can allocate short-lived objects every tick.
- **Design:** Fixed-size `Float32Array` / `Uint16Array` ring buffer (inspired by `bitECS` SoA layout) for floating damage popups, reaction rings, and telemetry samples, keeping GC pauses near zero on long endless pushes.
- **Ref:** `NateTheGreatt/bitECS`, `gameprogrammingpatterns.com/object-pool.html`.
- **Checkpoint delta:** `0 B`.
