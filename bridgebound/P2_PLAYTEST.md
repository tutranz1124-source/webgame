# P2 Gauntlets playtest — integrated A18 full-batch candidate
Status: review candidate, not a release or human playtest result. Exact D21 base c7316f8159f3ac0569e70cf97940c8f3c634ce4c5967ffee6a51d994d6518b67; approved A18 core and tests transferred as unchanged owner blobs. A18 prevents postfatal signature charge and freezes defeated gameplay snapshots even through pause/focus transitions. Use this branch's actual source and CI; no test bypass or public deployment.
 
## Run locally
With the lockfile's dependencies and Node 22.16: `npm ci`, `npm run dev -- --port 4174 --strictPort`, open http://127.0.0.1:4174/bridgebound/simulation-review.html. The diagnostic route is deliberately excluded from production. Use desktop and portrait (390 x 844), normal and reduced motion, sound off/on. No modified HP, XP, seed or time injection. Stop on WebGL failure, UI exception, incorrect receipt or misleading stats.

## Standalone packaged review (no Node dependencies for playing)
From the exact candidate, run `npm ci` then `npx vite build --config vite.p2-playtest.config.ts --mode p2-playtest`. The separate output is `dist-p2-playtest/`, not `dist/`. CI uploads that directory as a review artifact after built browser acceptance; download and extract it to a new folder. From the folder containing `bridgebound/` and `assets/`, run `python -m http.server 4175 --bind 127.0.0.1` (Windows: `py -m http.server 4175 --bind 127.0.0.1`), then open http://127.0.0.1:4175/bridgebound/simulation-review.html. Do not open via file:// or copy into production Pages. No remote assets or persistence are required. This is the same Gauntlets runtime, not a mockup or release; the standalone build hides the unavailable armory return link. The CI browser smoke verifies the compiled assets under an extra URL prefix, real WebGL, keyboard movement, pause and synthetic focus events, viewport changes and storage isolation. Software renderer frame interval measurements are diagnostic only.

## Human review (each element, first 3–5 minutes)
- Start Gauntlets with automatic engagement. Note time to first visible climb, first contact, first kill, first meaningful choice; note idle gaps and whether the hero appears to land punches rather than slide through enemies.
- Compare first Double Strike and first Iron Guard in separate runs, no automatic spending. Note whether the defensive tradeoff is understandable. Hide/show suggestions, verify alternative choices remain selectable.
- Earn and choose Fire, then in a fresh run Earth. Earn mastery; observe real charge, release, damage and hit response. Record any mismatched silhouette, hand/contact position, effect timing, excessive shake or unreadable enemy attack.
- Observe paired hit feedback and movement from climb to combat. Score animation weight, attack readability, bridge clarity and art coherence 1–5; attach screenshots/video and timestamp for each issue. Static captures alone cannot establish motion quality.
- Enable sound voluntarily, change volume, mute, pause/resume, blur/refocus. Record clipping, repetitive cues, double playback and distraction.
- Test stationary fighting separately. Let a run end naturally; if still alive at 5 minutes record survival and continue only for terminal acceptance. Verify total damage equals direct + elemental + signature; mitigation equals Iron Guard + Earth Ward. Retry, check no inherited progression or terminal effects.
- Record real device/browser and frame-time observations separately; software WebGL CI is not desktop/mobile performance certification.

## Acceptance
Native, built browser, live WebGL gates must all pass on the exact review candidate. Human feedback is a separate gate; no invented subjective GO. P2 only: Gauntlets, Fire/Earth, crawler. Stoneback, riposte, other weapons, production promotion and save migration remain out of scope. Main/Pages must not be modified. Report unresolved visual issues, blocked gates and exact SHA before integration.

## Combat-first layout review
Desktop widths from 980px use a separate build column alongside the live combat viewport. Narrow screens keep combat and movement first, then guidance and skills; 360–979px show compact paired cards, below 360px cards stack. All choices retain their original controls and descriptions. Confirm that the desktop panel remains usable at short heights, the mobile viewport does not overflow, and the build column does not obscure combat. The camera, lighting, actor geometry and authoritative state are unchanged; visual asset redesign belongs to C.
