# G18 implementation continuation

Issue #7 source-only batch. Coordination reviewed through `39e2752f6af30806582696ded18bd0890ba6a7a66897340a58109b32a5ca5248`. Runtime validation is delegated to Lane C and D reviewers.

## D · crawler lifecycle · IMPLEMENTED — NOT TESTED

- `codex/g18-crawler-lifecycle`, base `c64e788779e6dbc0d42ca8385d05c8cc8e91ca338ca90491f9c9964dffa87c05`, source `7a549ee85e51cd3406fc8127da23a9a3eeaac25e06dc94106a78584696d3a541`.
- `bridgebound/crawler-ingress-presentation.mjs` retains at most four detached rigs for reuse during an active run. Each new actor gets fresh sampler history. Excess rigs and accumulated spares are disposed on terminal, reset or teardown. The existing counters still count actor attachment and removal.
- Review with `bridgebound/crawler-ingress.test.mjs` and `bridgebound/crawler-active.test.mjs`. Check repeated admissions, open-jaw to neutral reuse, capacity overflow, terminal cleanup, restart and disposal. Active plus pooled GPU resources can persist until the run ends. No churn reduction was measured.

## D · combat cue candidate retired

Parallel D changes at `8c37d26ec077694f2bd7a7dfe42374fecedbc7604e72df4866a8d536e3f8c3ea` and `02e7c6688f96a769224e9fe9786e10d306534d08e3cc0bdac489e56538e314ee` cover the same warning and cue work. The `codex/g18-combat-cue-hotpath` branch now carries this handoff with zero net runtime changes against its base.

## C · crawler pose application · IMPLEMENTED — NOT TESTED

- `codex/g18-crawler-pose-cost`, base `e82b5a61e204275718fd3e67a680f4d92e888e264fef5b49877955447c4e43de`, source `f939c90fc127b777878bb642c621af9c1983eb51bd29622fb08f3dc003de5985`.
- `experiments/three-lab/creature/bridgebound-crawler-model.mjs` writes solved limb coordinates into model-local scratch vectors and skips identical pad/sole binding assignments. The model continues to consume the same world-space poses and update the same visible transforms.
- Review with the existing crawler fixtures and matched actual WebGL poses for ingress, active contact and fatal fade. Check pad/sole transitions and near-zero limb segments. The curated host and C owner base had the same original crawler-model blob.

Lane D has adopted the earlier render and audio source into its review branches. Issue #6 corrected displacement is in the isolated owner host, and B's 95% pose needs matched review with that host before activation. The next integration decision for the new crawler changes depends on matched visual, lifecycle and frame-budget evidence.
