# G03 — Parallel 3D development

Owner-approved direction: develop one 3D game on four parallel feature branches. The integration branch is `prototype/g02-idle-arena`; `main` and `gh-pages` are release targets only after acceptance. The archive branch `archive/pre-3d-cutover-i3d` remains read-only.

## Tracks and exclusive file ownership

| Track | Branch | Owns | First deliverables |
|---|---|---|---|
| G03-A Gameplay & systems | dev/gameplay-systems | src/core/**; gameplay-specific tests/** | Restore desired idle/auto progression, gold/shop and local persistence through explicit contracts; preserve survivor core and fusion rules; balance and encounter behavior |
| G03-B Creature & combat presentation | dev/creature-combat | experiments/three-lab/anatomy*, ik*, motion*, weapon-pose*, impact*, death*; new experiments/three-lab/creature/** | Biological fusion animation (I3G); player death, attack poses, connected organic limbs and morphing |
| G03-C World, UI & audio | dev/world-experience | index.html; new experiments/three-lab/world/**, ui/**, audio/**; new assets/three/** | Responsive HUD, controls, upgrade/shop UX, environment and combat audio; document licenses for reused assets |
| G03-D Engine & performance | dev/engine-performance | experiments/three-lab/main.mjs; new experiments/three-lab/engine/**; root package manifests, Vite/TS config, build/CI | Runtime boot and regression gate, reproducible dependencies, modular renderer wiring, profiling, batching and instancing as measured |

Shared integration surfaces are owned by D, with final wiring on the integration branch. B and C must export modules rather than modify main.mjs, and request a narrow wiring contract in their handoff. C owns HTML and publishes any DOM ID changes in its handoff; do not remove existing IDs until coordinated. A owns gameplay APIs and provides read-only snapshots/events; B/C/D must never invent damage, cooldowns, gold, XP or collision state. Do not change API or DOM contracts silently. No edits to legacy Canvas/Phaser source except migration fixes explicitly coordinated with D.

## Parallel workflow

Each track uses its own branch and working directory (git worktree recommended). Commit only owned files. Maintain one handoff document per track at docs/G03_A.md, G03_B.md, G03_C.md, G03_D.md with commit SHA, changed paths, API/interface changes, tests actually run, blockers and requested wiring. No overlapping writers or force pushes. Use independent chat/agent sessions if desired; branch creation alone does not start agents.

Start with the shared I3F baseline. D establishes runtime verification and an explicit module boundary; A/B/C can build independent modules and tests immediately but must not assume unpublished API changes. Integrate small reviewed batches, normally A then B then C then D; if a dependency requires another order document it. Rebase only private unpublished work or merge integration updates into shared branches. Review the combined diff and run build, native core/3D tests, WebGL smoke, manual touch/keyboard, pause/restart, upgrades and mobile profiling. Do not advance main or public Pages on unverified results.

## Acceptance caveats

I3F was syntax/pure-math checked only. Native Node tests, dependency installation/lockfile, TypeScript build, actual browser visual/runtime tests and mobile FPS remain open. The active 3D version lacks old idle economy and persistent save parity. Use the old archived implementation as a reference, not a second renderer. Retain permissive license notices for dependencies/assets. No paid runtime service by default.

The first milestone is a runnable and measurable 3D vertical slice, not production release. If an API contract or dependency is blocked, document it rather than modifying another track's files.
