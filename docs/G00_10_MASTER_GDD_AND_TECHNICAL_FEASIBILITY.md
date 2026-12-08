# G00.10 — Master game design document and technical feasibility

Status: consolidated pre-production draft, 2026-12-08. Proposed baseline for owner review and G01 feasibility spike; not an implementation approval or commercial release. Earlier milestone documents remain detailed references; this document resolves their proposed scope and terminology where noted. Owner-selected direction: survivor roguelite; adaptive physical evolution, ability fusion, optional power-at-a-price; detailed retro cartoon mutant art and goofy illustrated environments. All numeric balance and technical targets require validation.

## 1. Product identity

Working title Mutation Mayhem (commercial title clearance outstanding). Free browser-first single-player survivor roguelite. Start as a small mutant, survive an escalating biological disaster and become a ridiculous weapon through choices. Weird-cute, detailed hand-inked artwork, coral/teal organic anatomy, crooked machinery, expressive faces, no realistic gore or medieval RPG aesthetic. The actual gameplay must match the illustrated visual ambition, not only menus or concept sheets. Earlier geometric sketches are layout wireframes, not asset quality standards. Goal: low-cost solo development and possible supplementary revenue, not guaranteed earnings.

## 2. Consolidated gameplay baseline

- Top-down movement plane with three-quarter sprites, bounded scrolling handcrafted arena, normalized eight-direction/free analog movement. WASD/arrows and dynamic single-thumb joystick; auto-attacks, no mandatory dash/manual aim. Stable collision radius independent of decorative anatomy.
- Kill enemies, collect XP, choose one of up to three legal upgrades, mutate visibly, optionally fuse or accept unstable choice, defeat boss, see final build and discoveries. Pause all active timers for choices/focus loss; independent pause reasons, clear held input, fresh input after resume.
- Nib starts with Spit Gland. Four active weapon slots including starter and four passive slots are proposed caps. Weapon ranks 1–5, passive ranks 1–3; only legal distinct offers, fallback when capped, preserve excess XP through sequential choices. Three core passive types for slice: move speed, max HP, attack speed.
- Initial weapon pool: Spit Gland (aimed goo), Slappy Arm (directional sweep), Bubble Gut (drifting bubbles), Bad Wiring (bounded chain). Other catalog entries deferred. Attachments are visual regions, not exclusive equipment slots.
- First recipe: Bubble Gut + Bad Wiring -> Shock Bubbles, each rank >=3. Explicit confirmation, both sources replaced atomically, one active slot freed; no duplicate or recursive fusion initially. Starting fused rank lookup for unordered input ranks: 3/3=1, 3/4=1, 3/5=2, 4/4=2, 4/5=2, 5/5=3. Provisional cap 5. Preserve unrelated passives and unstable costs; output tags define eligibility. No hidden refund.
- One optional Definitely Safe Machine encounter around mid-run, up to two eligible offers and decline; one accepted unstable mutation in first complete slice. Two accepted mutations per run is later ceiling proposal only, with additional encounter and legal conflict rules. Initial candidates Absolute Unit (+100% max HP, -30% movement), Badly Overcharged (+60% attack frequency, -25% max HP), Eyeball Overdose (+2 eligible projectiles, -25% movement). Preserve health fraction when max HP changes, no automatic full heal; all values provisional. Independent modifier bucket and explicit scope/caps.
- First arena The Oops Lab. Start with basic chaser Test Subject 404 and telegraphed charger Beaker Biter; later Eyeball Intern, Containment Reject elite, Professor Blunder boss. Panic Button and other families deferred. Director uses time bands, safe spawn geometry and bounded threat/telegraph budgets; no hidden countering of successful builds.
- Target ~10 active minutes, boss enters around minute 8; victory requires boss defeat. Provisional overtime hard cap minute 12, explicitly disclosed timeout distinct from death, compare uncapped stable-pressure alternative for defensive builds. Boss initial attacks Peer Review sweep and Occupational Hazard locked goo bursts, learned patterns and recovery; preserve reachable safe paths for slow mutations. No mandatory recipe or resistance.
- First hazard one pipe leak with clear warning, active/recovery state and bounded overlap; actual timing determined by escape feasibility. Optional machine independent from hazard. Bounded authored map layout, decorative variation and separate gameplay/cosmetic random streams.
- Local discoveries, basic results and personal records after combat works. No permanent stat grind, required accounts, cloud, forced ads, currency, payment, elaborate hub or cross-device sync in prototype.

## 3. Design reconciliation and precedence

README early simple flat art language is superseded by G00.3 and this GDD: layered anatomical masses, ink texture, folds, expression, illustrated environment and readable effects in gameplay. G00.7 origin weapons supersede README early candidates: Grumble Slappy Arm, Wob Bubble Gut, Tangle future Tentacle Sweep, Puff future Belly Blast. Only Nib in slice. G00.4 and G00.9 no-forced-ad baseline preserved; interstitial concept is deferred and requires explicit policy revision/owner approval. G00.5 boss/time limit clarifies earlier timer-only ambiguity; still a playtest proposal. G00.6 camera values (1200x1200 world, 150 movement/s, radius 12, vertical span 420) are graybox starting values, not final sprite sizes or fixed viewport policy. G00.8 explicit confirm for high-impact decisions, one deliberate selection for normal upgrades. Four default weapon/passive capacities are logical caps, not a promise of four passives in first catalog (three types initially). Three visual attachments in early slice means at least three meaningful changes; fused/unstable art follows in subsequent slice. Extra catalog concepts shown in chat are optional, not committed release content.

## 4. Technical decision record (proposed)

Evaluate Phaser + TypeScript + Vite as primary candidate, WebGL rendering with compatibility/failure handling verified per selected version. Phaser is browser-focused 2D game framework with TypeScript definitions and WebGL/Canvas support; aligns with web-first and existing web development workflow. Godot has robust native export workflow but web export has renderer/platform constraints; PixiJS is primarily rendering library and would require more custom game framework code. No runtime comparisons or version pinning yet. Confirm current stable packages, supported Node version, license, browser compatibility and renderer behavior at G01; pin dependencies and lockfile. Do not claim WebGPU/Canvas fallback or native export equivalence without selected-version/device tests.

Official sources reviewed 2026-12-08:
- https://phaser.io/oss/docs/ and https://github.com/phaserjs/phaser
- https://docs.godotengine.org/en/4.5/tutorials/export/exporting_for_web.html (documented version example, not a claim of latest)
- https://pixijs.com/faq
- https://developers.poki.com/guide/web-engine (distribution guidance)
Vite, Vitest and Playwright are proposed supporting tools, not installed or version-verified here. Validate peer/toolchain compatibility in G01. No mandatory React or server framework for game; semantic HTML/CSS overlays for menus/dialogs and responsive HUD where appropriate, Phaser for scene rendering/input bridge. Android/iOS packaging decision deferred, not promised native compatibility.

## 5. Architecture proposal

One static application, simulation core separate from renderer and UI. Typed definitions with stable IDs, explicit units, tags and bounds; data-driven balancing. Use simple modular systems, no heavy ECS framework until profiling demonstrates need.

Proposed directories:
- src/core/: run state, fixed-step clock, seeded gameplay RNG, input commands, progression-independent math and events
- src/systems/: movement, spatial queries/collision, combat, status effects, XP, upgrades/fusion, director, hazards
- src/content/: validated weapon/passive/unstable/enemy/map definitions, recipes, versioned tuning
- src/render/: Phaser scene integration, sprite composition, animation/VFX, camera, object pools and atlas assets
- src/ui/: semantic menu/dialogs, HUD, input/focus/pause bridge, result and codex
- src/persistence/: schema, migrations, local transaction/settlement, recovery
- src/platform/: optional portal SDK adapters; no-op by default, defer paid SDKs
- assets/: original runtime assets, provenance manifest, source art policy
- tests/: unit, scenario and browser smoke/interaction checks

Core authoritative state owns simulation and decisions; rendering consumes snapshots/events, never writes HP/XP or determines collision from image alpha. Fixed 60 Hz simulation candidate, capped catch-up, no wall-clock backlog after pause, fixed active time for run/attack timers. Rendering interpolates only if useful. Simple circular colliders, spatial hash/grid after baseline; avoid all-pairs work in hordes, pool render objects only after measuring allocations. Separate logical entity limits from visual particle limits; never silently drop hit/XP due to visual budget. Stable ordering for targeting/death/XP; bounded chain/proc depth; one death award, one accepted offer/settlement. Pause reason set prevents unintended resume. UI commands use offer IDs, reject stale/double requests. Persistence likely IndexedDB for transactional local progression; test availability/failure, migration, multi-tab and idempotent settlement before relying on it. No mid-run resume promise. Local storage clearing can erase progress.

## 6. Art production pipeline — mandatory feasibility gate

A coherent in-game visual slice, not a standalone concept sheet, is the first art acceptance deliverable. Use original detailed player, visible mutations, enemy silhouettes, illustrated tile/wall props, inked goo/projectiles and readable HUD. Do not use simple circles, emoji, generic asset packs or flattened generated screenshots as final art.

1. Establish original visual master and palette from G00.3, separate sprites and environment perspective. Record origin/license/tool and edits for each asset; no copying/tracing supplied reference or posting it publicly without rights. Generated images require commercial-rights review, consistency and manual cleanup; no assumption of exclusive copyright.
2. Prepare editable masters and transparent cropped runtime layers: base body, eyes/mouth/limbs, bubble sacs and antennae; define pivot, sort point, attachment anchors, scale, intended animation and collision metadata separately. No baked HUD/text or inconsistent lighting/camera.
3. Build modular painted floor family, wall/corner tiles, portal, tank and pipe/console props with consistent perspective. Keep combat floor quieter, details near perimeter, fade tall occluders. Static textures plus small animated features, not animation for every pixel.
4. Compose basic, evolved and fused body at gameplay scale; study player sprite readability at 48/64/96 screen px, actual zoom and phone layout. Use shared elastic transform animations and limited authored poses; prevent clipping/art collisions. Maintain same art quality in actual combat and result render.
5. Export optimized transparent raster sprites/atlases (PNG/WebP candidates; test alpha, filtering, size and quality). Add metadata and attribution. Measure downloads, decoded texture memory, draw calls, loading and frame time. Keep high-resolution masters separate from shipping bundle. Avoid premature atlas compression/tool choice.
6. Review on portrait and landscape with representative dense hordes, multiple VFX, hazards and HUD; accessibility variants preserve information. Owner visual acceptance before expansion. No production assets in repository yet.

## 7. Implementation roadmap and gates

G01.0 feasibility: establish minimal reproducible TypeScript/Phaser browser build, static output, dependency lockfile, lint/typecheck/test scaffolding, explicit supported toolchain. Test desktop and mobile browser boot, resize, visibility/pause, input and WebGL support; capture actual measurements. No monetization. If framework or mobile performance unsuitable, revisit choice.
G01.1 visual/gameplay slice: one detailed original Nib, illustrated portion of Oops Lab, basic enemy, Spit Gland, input, movement/collision and readable effects/HUD. Validate visual style in actual gameplay early; placeholder art allowed only for internal logic tests and never counted as art acceptance. No full catalog.
G01.2 combat loop: XP, level-up, chaser/charger, four weapons and three passives, slots/ranks, attack feedback, pause and replay. Unit/scenario tests before broader content.
G01.3 mutation identity: visible modular parts, Shock Bubbles recipe, one optional unstable encounter, atomic effects and persistence of penalties. Validate no-fusion/no-unstable route.
G01.4 complete Lab: authored map, one hazard, elite/shooter as needed, Professor Blunder and result states. Director budgets, fairness, 10-minute target, overtime review.
G01.5 local progression: discovery ledger, run results, personal records and recoverable local saves. No required backend, no economy.
G01.6 external playtest: desktop/mobile compatibility, accessibility, device measurements, art consistency, rights review, voluntary 10–20 testers candidate; fix failures before public release.
G02 later: optional origins Grumble/Wob, larger codex, cosmetics, additional maps/challenges only after core evidence; evaluate web portal submission and monetization separately.

Acceptance targets proposed for feasibility: fast initial boot; responsive input; aim 60 FPS on representative desktop/mobile and playable 30 FPS floor on agreed lower-end target; measure p50/p95 frame time, memory, asset download size, and hitching under defined scene density. Averages alone do not establish performance. Set concrete budgets after baseline measurement and identify actual device/browser matrix. No fabricated benchmark. Review art quality against user reference intent and gameplay readability, not just successful compilation. Automated tests: diagonal normalization, fixed-tick damage/XP, legal offers, fusion replacement, modifier caps, duplicate events, pause/resume, hazard warnings, reachable routes, save failure/migration, local persistence and browser controls. Human test: fun first minute, clear mutation growth, willingness to replay, fairness. Neither runtime nor art gate passed yet.

## 8. Commercial boundaries

G00.9 remains commercial detail: web-first, itch.io feedback and CrazyGames candidate subject to approval/terms, Poki alternative subject to exclusivity; mobile later. No ads or SDKs before validated gameplay. Optional cosmetic-only rewarded ads/purchases later, no forced combat interruptions, no paid power. No recurring paid infrastructure target; verify hosting commercial terms, licensing, Vietnam payout/tax obligations and platform requirements. Hypothetical revenue is not forecast. At 100k plays/month, 3 credited impressions/play and $10 realized developer eCPM would arithmetically yield $3,000/month before costs/tax, but these are aggressive unvalidated assumptions, not a design target or justification to increase ad pressure; prototype revenue $0. Title and rights clearance required before commercial release.

## 9. Open decisions and review gate

Engine final adoption, version/toolchain, target devices and budgets, original asset production workflow and rights, exact numeric balance, overtime, final launch roster, native packaging, platform contracts and business requirements remain open. Consolidated design is drafted, not playtested. No game code, art assets, device measurements, paid service, deployment or platform agreement created by this milestone. Owner review required before production implementation; proposed next step G01.0 reversible feasibility spike, then visual acceptance. Preserve separate scope for design approval and release acceptance.
