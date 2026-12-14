# G18 implementation continuation

Issue #7 source-only batch. Coordination reviewed through `054ee3644e973138bfbb20111d2bed12f22762b39256da2c0c08671a09d9d34f`. The prior rendering, Knight art and audio handoff stays on its existing branches. Runtime validation is delegated to Lane C and D reviewers.

## D · crawler lifecycle · IMPLEMENTED — NOT TESTED

- `codex/g18-crawler-lifecycle`, base `c64e788779e6dbc0d42ca8385d05c8cc8e91ca338ca90491f9c9964dffa87c05`, source `7a549ee85e51cd3406fc8127da23a9a3eeaac25e06dc94106a78584696d3a541`.
- `bridgebound/crawler-ingress-presentation.mjs` retains at most four detached rigs for reuse during an active run. Each new actor gets fresh sampler history. Excess rigs and accumulated spares are disposed on terminal, reset or teardown. The existing counters still count actor attachment and removal.
- Review with `bridgebound/crawler-ingress.test.mjs` and `bridgebound/crawler-active.test.mjs`. Check repeated admissions, open-jaw to neutral reuse, capacity overflow, terminal cleanup, restart and disposal. Active plus pooled GPU resources can persist until the run ends. No churn reduction was measured.

## D · Stoneback warning rendering · IMPLEMENTED — NOT TESTED

- `codex/g18-combat-cue-hotpath`, base `c64e788779e6dbc0d42ca8385d05c8cc8e91ca338ca90491f9c9964dffa87c05`, final source `cb6a1fe37f24422202905de6b268427aa3cbdb78e329eefb3f0c600767614045`.
- `bridgebound/stoneback-telegraph.mjs` reuses one detached warning mesh, uses one transparent pass for the planar sector, and uploads the active prefix only when sector geometry or clip bounds change. Countdown diagnostics still reflect each fixed tick. The branch's net source diff is limited to this file after removing edits to two modules claimed in the concurrent fallback handoff.
- Review the G18 smoke path for deck-edge clipping, interrupted and repeated slams, and reduced motion. Compare visibility and blending from desktop and portrait cameras. No frame-time gain or warning readability result was measured.

## C · crawler pose application · IMPLEMENTED — NOT TESTED

- `codex/g18-crawler-pose-cost`, base `e82b5a61e204275718fd3e67a680f4d92e888e264fef5b49877955447c4e43de`, source `f939c90fc127b777878bb642c621af9c1983eb51bd29622fb08f3dc003de5985`.
- `experiments/three-lab/creature/bridgebound-crawler-model.mjs` writes solved limb coordinates into model-local scratch vectors and skips identical pad/sole binding assignments. The model continues to consume the same world-space poses and update the same visible transforms.
- Review with the existing crawler fixtures and matched actual WebGL poses for ingress, active contact and fatal fade. Check pad/sole transitions and near-zero limb segments. The curated host and C owner base had the same original crawler-model blob.

Issue #6 impact-tick displacement and scaled contact pose remain with their active owners. The next integration decision depends on matched visual, lifecycle and frame-budget evidence.
