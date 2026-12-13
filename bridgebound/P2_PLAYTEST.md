# P2 Gauntlets playtest — D20 full-batch acceptance
Status: review candidate, not a release or human playtest result. Exact base D19 43ad00823fec704c66a8071b6f223d05850c2383484d0b6605dc6382a34e4008. Use this branch's actual source and CI; no test bypass or public deployment.
 
## Run locally
With the lockfile's dependencies and Node 22.16: `npm ci`, `npm run dev -- --port 4174 --strictPort`, open http://127.0.0.1:4174/bridgebound/simulation-review.html. The diagnostic route is deliberately excluded from production. Use desktop and portrait (390 x 844), normal and reduced motion, sound off/on. No modified HP, XP, seed or time injection. Stop on WebGL failure, UI exception, incorrect receipt or misleading stats.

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
