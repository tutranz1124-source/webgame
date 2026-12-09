# G03 polish / G04 design backlog

Candidate: f6e4be43d485cdcabdf44dee63189526902a6f0c8597c279265a00048599de42 before this report. Keep feature branches, prototype/g02-idle-arena, main and gh-pages unchanged.

## Implemented in this batch
- Authoritative HP, XP, active boss HP, equipped weapon ranks/slots, passive ranks, unstable mutation, Gold/level/auto-spend, contextual objective and countdown derived from core rules. The progress bar clamps queued XP visually, preserving the actual XP number.
- Cache HUD node lookups; skip unchanged DOM property writes. Still computes model each render frame; no measured CPU/FPS claim.
- WASD/arrows take over auto movement (including uppercase), without hijacking text input or Ctrl/Meta/Alt combinations. Input reset releases pointer capture.
- Stale machine choice callbacks check current simulation; rebuild choice panel on run replacement.
- Add browser smoke assertions for HUD and keyboard takeover.

## Evidence
Node 22.16.0: 74/74 earlier isolated engine/B contract/lifecycle tests, 3/3 isolated profile recovery tests, 5/5 new HUD tests (82/82 across three harnesses). The two new HUD blob hashes match locally executed files. Mock DOM verifies identical HUD snapshot yields zero setters and one HP change updates only bar value and text. Module body parse of committed main.mjs, run-ui.mjs and browser-smoke.mjs passed in authoring JS after removing imports; not a full module-loader test. CI run 48289563945 failed before application checkout completed. Direct git ls-remote still fails DNS. No verified full checkout, lockfile, browser visual check, native full core test or benchmark. Release remains NO-GO.

## Next development priorities (proposals, not implemented)
1. Acceptance first: exact-commit build and browser smoke, capture real playtest evidence and compare CPU/GPU frame time. Avoid adding balance changes before a baseline.
2. Readability: distinguish XP and Gold by color AND silhouette; enemy windup markers, readable damage/impact feedback, low HP indicator, directional offscreen threat cue driven by authoritative enemies/warnings.
3. Build planning: mutation codex displaying real recipe requirements, current ranks and slot limits; clearly show consumed organs and rank transfers before fusion. Optional planned upgrade target for auto-upgrade, never auto-confirm irreversible fusion.
4. Encounter rhythm: 0–4 min survival, machine opportunity at existing 4 min rule, boss at existing 8 min rule, aftermath. Add readable milestone events first; later tune spawn pacing, role combinations, and boss phases only against deterministic probes and real playtests.
5. Run replay value: run summary and voluntary rematch, explicit local personal-best/run history (separate schema, no offline payout or automatic spend); then consider balanced unlocks. Avoid compounding permanent power before economy balance is measured.
6. Mobile: minimize UI chrome, test touch/keyboard, optional quality preset, profile organic geometry hot path (allocation and update cost) before LOD or batching. Keep culling and adaptive resolution opt-in until visual acceptance.

The core remains sole authority for rewards, enemy state, mutation ranks and collision. No new recipe, damage number, price, spawn time, or persistent schema in this batch.
