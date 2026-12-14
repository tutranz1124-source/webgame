# G18 implementation continuation

Issue #7 source-only batch. Coordination reviewed through `edb6f63c49ced53d16ec21a9867cbd5c16b05398d9025983327fccdbaeffd6a9`. The prior rendering, Knight art and audio handoff stays on its existing branches. Runtime validation is delegated to Lane C and D reviewers.

## D · crawler lifecycle · IMPLEMENTED — NOT TESTED

- `codex/g18-crawler-lifecycle`, base `c64e788779e6dbc0d42ca8385d05c8cc8e91ca338ca90491f9c9964dffa87c05`, source `7a549ee85e51cd3406fc8127da23a9a3eeaac25e06dc94106a78584696d3a541`.
- `bridgebound/crawler-ingress-presentation.mjs` retains at most four detached rigs for reuse during an active run. Each new actor gets fresh sampler history. Excess rigs and accumulated spares are disposed on terminal, reset or teardown. The existing counters still count actor attachment and removal.
- Review with `bridgebound/crawler-ingress.test.mjs` and `bridgebound/crawler-active.test.mjs`. Check repeated admissions, open-jaw to neutral reuse, capacity overflow, terminal cleanup, restart and disposal. Active plus pooled GPU resources can persist until the run ends. No churn reduction was measured.

## D · combat cue rendering · IMPLEMENTED — NOT TESTED

- `codex/g18-combat-cue-hotpath`, base `c64e788779e6dbc0d42ca8385d05c8cc8e91ca338ca90491f9c9964dffa87c05`, source `9236f59f74406eb951a2182d224a5a768ad605902a201389a385078da2872846`.
- `bridgebound/stoneback-telegraph.mjs` reuses one detached warning mesh and uploads the active prefix only when sector geometry or clip bounds change. Countdown diagnostics still reflect each fixed tick.
- `bridgebound/renaissance-cues.mjs` visits active cues directly while retaining detached copies for diagnostics. `bridgebound/stoneback-impact.mjs` keeps its impact queue in place and hides inactive slots. These planar effects use one double-sided transparent pass apiece. Receipt classification, time windows, shapes, colors and reduced-motion settings retain the established rules.
- Review with `bridgebound/renaissance-feedback.test.mjs` and the G18 smoke path. Compare deck-edge clipping, warning interruptions, repeated slams, receipt replay and expiry, and reduced motion. Confirm unchanged visibility and blending from desktop and portrait cameras. No frame-time gain or warning readability result was measured.

## C · crawler pose application · IMPLEMENTED — NOT TESTED

- `codex/g18-crawler-pose-cost`, base `e82b5a61e204275718fd3e67a680f4d92e888e264fef5b49877955447c4e43de`, source `f939c90fc127b777878bb642c621af9c1983eb51bd29622fb08f3dc003de5985`.
- `experiments/three-lab/creature/bridgebound-crawler-model.mjs` writes solved limb coordinates into model-local scratch vectors and skips identical pad/sole binding assignments. The model continues to consume the same world-space poses and update the same visible transforms.
- Review with the existing crawler fixtures and matched actual WebGL poses for ingress, active contact and fatal fade. Check pad/sole transitions and near-zero limb segments. The curated host and C owner base had the same original crawler-model blob.

Issue #6 impact-tick displacement and scaled contact pose remain with their active owners. The next integration decision depends on matched visual, lifecycle and frame-budget evidence.
