# G00.7 — Permanent progression and replayability

Status: pre-production design draft. Continues G00.1B–G00.6. Owner-selected genre, three mutation pillars and detailed hand-illustrated goofy cartoon in-game aesthetic remain unchanged. All unlock names, conditions, content quantities and progression rules below are proposals, not tested balance or release commitments. No engine or game code.

## 1. Progression philosophy

Vertical power growth occurs inside an individual run; horizontal progression persists between runs. Retain discoveries, unlocks, achievements, cosmetics and records. Reset weapons/ranks, passive bonuses, unstable gains/costs, XP, health and run-specific effects on a new run. Avoid mandatory permanent damage/HP multipliers, energy systems, daily login streak punishment, paid unlock bypasses and repetitive currency grinding. A starting mutant must be able to win the first map with baseline content and without unstable mutations or fusion. Death and timeout retain earned discoveries and eligible rewards. Abandonment preserves already committed discoveries but does not count as victory or grant completion rewards.

## 2. Laboratory hub

The Laboratory is a proposed menu metaphor, not a navigable second game. The Portal opens run setup; Incubation Tanks select origins; DNA Archive and Fusion Machine expose discovery entries; Questionable Trophy Cabinet holds achievements; Wardrobe of Shame holds cosmetic selections; Laboratory Notebook shows records; Control Panel opens settings. Use the same rich hand-inked organic machinery, retro palette and expressive character anatomy as gameplay. Lightweight idle animation, simple direct navigation and an immediately visible Play button. Do not require players to navigate a physical character across the hub. Provide accessible text labels and equivalent mobile/desktop controls. A compact tab/menu alternative is acceptable for first release. Unlocked creatures and trophies can populate the illustrated scene later; no artificial mandatory wait while animations complete.

## 3. Origins and example unlock conditions

| Origin | Starting weapon | Distinct playstyle | Proposed condition |
|---|---|---|---|
| Nib | Spit Gland | Reliable ranged starter | Available immediately |
| Grumble | Slappy Arm | Close-range sweeps | Win Oops Lab once |
| Wob | Bubble Gut | Space control | Reach rank 5 with Bubble Gut in a run |
| Tangle | Tentacle Sweep (future) | Broad melee coverage | Win with a melee-focused build, condition defined explicitly when supported |
| Puff | Belly Blast (future) | Radial defense | Win with Absolute Unit |

Origins are alternative starting identities, not rigid classes or strictly stronger tiers. Their starting weapons occupy an active slot, and their base stat budget and passive traits require balance. Initial version includes only Nib, then Grumble and Wob if their weapons and visual assets are validated. Defer Tangle/Puff until their weapons and rules exist; do not expose impossible unlocks. Define exact predicates and preview conditions before release. Never require luck in a hidden recipe as a prerequisite to essential maps or baseline combat. Character unlock rewards must be attainable through play, not paid chance. All origins may learn other eligible abilities; no forced specialization.

## 4. Discovery Codex

Categories: active biological weapons, passive mutations, fused abilities, unstable mutations, enemy species and bosses. Discovery is first actual acquisition/encounter (or defeat for a separate mastery entry), not seeing an offer, selection preview or unopened enemy art. Each definition has stable ID and content version, revealed entry, icon, optional hints, mechanics description, art, first-discovered date/run and optionally count. Separate discovered from unlocked: knowing a recipe is not equivalent to equipping it, and unlocking a weapon does not mark it acquired. No knowledge-based stat penalty; a recipe can be acquired before its entry is known if requirements are satisfied. Revealed recipes show explicit prerequisites and consequences. Undiscovered entries give readable, non-spoiler hints; no paid hints or forced randomness. Use completion denominator based on released discoverable catalog only; future content cannot retroactively invalidate earned achievements.

Discovery examples: own Spit Gland -> record entry; accept Shock Bubbles -> record fusion and input history; accept Absolute Unit -> record unstable entry; meet Test Subject 404 -> species entry; defeat Professor Blunder -> boss defeat record. Show newly found entries on run result screen without blocking restart.

## 5. Unlock policy and RNG pool management

First-play content: a small viable curated set, no intentional starter weakness. Future unlocks increase build variety, not raw mandatory strength. Prefer deterministic milestones and transparent challenge predicates over currency. Keep core weapons/passives available; no permanent stat shop in the initial design. Do not make every new unlock automatically dilute the upgrade pool: for future larger catalogs, consider a bounded optional pre-run research loadout selecting additional compatible weapon families while keeping a viable core and necessary recipe ingredients reachable. Initial small pool uses all available core weapons; loadout selection is deferred and must not become a mandatory complexity layer. Separate stable catalog eligibility, per-run pool, legal offer filtering and discovery state. G00.2 full-slot/rank rules and G00.3 fusion eligibility still apply. Do not let disabling a prerequisite silently leave a fusion advertised as obtainable. Offer weighting and RNG reproducibility need playtests. No paid rerolls.

## 6. Achievements, maps and challenge ladder

| Achievement | Explicit candidate predicate |
|---|---|
| Science Was Attempted | Complete first run (victory/death/timeout, not abandon) |
| First Questionable Decision | Accept any unstable mutation |
| Two Become One | Acquire any fusion |
| Surprisingly Responsible | Win without accepting unstable mutations |
| Built Different | Win with two unstable mutations, only when two-encounter mode is supported |
| Certified Lab Menace | Defeat Professor Blunder |
| Walking Encyclopedia | Discover all entries in an explicitly versioned released collection |
| Against All Common Sense | Win with Absolute Unit and Badly Overcharged, only if two encounters and combination legal |

Map unlock proposal: defeating Professor Blunder unlocks Goo Drain Junction once released; defeating Drain Brain unlocks Fungal Funhouse once released. Show unavailable content as coming later rather than award inaccessible maps. No paywall or required meta-stat grind. Optional challenge variants later: charger-heavy director, reduced health, limited active slots, or curated seeded builds. Each is disclosed before starting and uses G00.5 fairness checks; no hidden adaptation to player success. Challenge completion awards cosmetic/record distinctions, not mandatory advantages. Difficulty ladder and endless mode deferred until baseline run tested. Daily fixed-seed challenges may be added without streaks, expiration pressure or online leaderboard; no online services in first release. Local clock/time zone changes should not grant extra rewards; no timed economy initially.

## 7. Cosmetics and run history

Cosmetics: alternate ink palettes, spots/stripes, expressions, silly hats where anatomy permits, themed goo trails and victory poses. Keep hitboxes, timing, visual telegraphs, player identification and silhouette readability invariant. Cosmetic layers must not hide a mechanically meaningful mutation or confuse player with enemies. Unlock some through achievements; optional monetization reserved for G00.9. No loot boxes or paid-only required gameplay.

Run summary: result, duration, character, map/difficulty, level, kills, boss result, active/passive/fusion/unstable build, newly discovered entries, achievement/unlock notifications, final mutant illustration and optional attributable death cause. Do not fabricate a death cause if multiple sources are ambiguous. Quick restart and return-to-hub actions. Personal records per origin/map/mode and config version where relevant; distinguish timeout, death, victory and abandon. Retain a bounded recent history (proposal 20 runs) plus lifetime bests and discovery ledger; clearing recent history must not remove achievements. Optional shareable final-mutant card later, generated from original assets with no account identifiers or private data by default.

## 8. Local-first persistence contract

Initial progression is stored locally; no account, server, cloud dependency or cross-device sync promise. Store schema version, stable definition IDs, unlocked origins/maps/cosmetics, discoveries, achievements, personal bests, bounded history, settings and run settlement IDs. Use versioned migrations with preservation of unknown/retired IDs and a safe fallback if save cannot be read. Do not overwrite a damaged save automatically; allow recovery/reset only with explicit user confirmation. Future export/import backup is optional and needs validation and migration handling. Do not store payment entitlements as untrusted local achievement flags; monetization platform verification belongs to G00.9.

Record discoveries at the moment they are actually earned, using a consistent durable progression transaction or journal. Run settlement has a stable run ID and exactly-once semantics for completion rewards, achievements, records and history. Retry/reload must not duplicate rewards. Commit failure is surfaced with a retry path; do not report saved if not confirmed. Avoid lost progression on page close or app background where platform permits; save at discovery and run settlement rather than relying only on unload. Mid-run recovery is separate and deferred: if no snapshot exists, interrupted run ends without victory, already durable discoveries remain. Prevent simultaneous tabs from silently overwriting newer progression; use transactional storage or single active writer with conflict handling, to be chosen during implementation. Storage clearing/uninstall can erase local progress; communicate limits before release. Offline progression remains fully playable.

## 9. Replayability measurement and scope

First prototype: one origin, one arena, no currency, simple local discovery ledger and run summary only after combat works. First complete web release candidate: codex, a few attainable achievements, personal records, two or three balanced origins if art and combat validated. More maps, expanded pool management, challenges, elaborate animated hub, cosmetics and share cards are optional expansions. No backend and no forced ads in prototype.

Review: verify a fresh profile can win; no unlock dependency cycles, unavailable achievements or impossible recipes; duplicate discovery and settlement idempotency; invalid/corrupt save and migration; interrupted runs; local storage unavailable; safe reset; all rewards consistent with exact predicates; low-screen menu legibility; no cosmetic collision changes. Playtest whether discoveries encourage replay, whether unlocks are understandable, whether new content dilutes desired builds and whether a player willingly starts another run. Potential metrics: time to first discovery, second-run start, unlock completion rate, build diversity, return rate (only with appropriate privacy/consent if analytics added). No telemetry, playtest data or retention claims at this stage.

Open decisions: exact unlock predicates/roster, whether any cosmetic currency is needed, challenge scope, loadout pool policy, persistence technology and backup UX. No production art or runtime testing completed.

Next: G00.8 — detailed UX/UI, HUD, mobile/desktop navigation, upgrade/fusion choices, laboratory hub and run result screens. Maintain the rich in-game illustrative standard rather than reverting to generic geometric UI.
