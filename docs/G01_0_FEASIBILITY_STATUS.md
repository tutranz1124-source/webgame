# G01.0 — Browser foundation (provisional)

Source-only feasibility spike authorized by continuing after the GDD. Phaser 3.90.0, TypeScript 5.9.3 and Vite 8.4.1 are pinned candidate direct dependencies, Node 22.16.0. No claim that this combination builds yet. Use Node 22.x >=22.12.0.

Run locally:
```sh
npm install
npm run typecheck
npm test
npm run build
npm run dev
```
Open the URL printed by Vite. Verify Start, WASD/arrows, pointer drag, pause/Resume, tab switching, resize, portrait touch and boundary collision. Run npm run preview for production bundle verification. After a successful install inspect and commit package-lock.json, then use npm ci. Review npm audit findings before exposure to public users. Dev server binds localhost only.

Validation: Node 22.16.0 dependency-free core tests ran locally: five passing tests (normalization, cadence, overlapping pauses, bounded delta, world bounds). Initial test invocation without type stripping failed; explicit --experimental-strip-types resolves it. Registry DNS resolution failed (EAI_AGAIN), so no dependency install, generated lockfile, typecheck, Vite build, browser smoke, mobile test or benchmark completed. These are blocking G01.0 acceptance; no deployment. Direct pins do not establish reproducible transitive dependencies until lockfile exists.

The circle and grid are intentional test geometry, not character artwork or an approved visual direction. G01.1 requires original detailed runtime sprites and environment, as specified in G00.10. No combat, enemies, mutation systems, saved progression, art assets or ads implemented.

Remaining gate: install, lockfile, typecheck, production build, browser smoke on desktop and mobile, real device/frame-time checks, focus and pointer lifecycle verification. Fix findings before accepting framework. No public release.
