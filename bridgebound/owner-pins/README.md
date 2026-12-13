# G15 isolated owner source pins
Exact B03 transitive module closure from C05 verified composition 7ef1539ed80582a1820d289548d8b42c704334c755339943d3424e96f516fcd7. Relocated without byte edits to preserve relative imports and avoid changing the legacy animation modules (notably humanoid-posture and weapon-choreography). This is a versioned presentation dependency, not a fork of gameplay. Do not modify copied modules locally; replace as a verified owner-approved closure. C05 model uses existing exact C render-frame and humanoid-study, C03 equipment bank and C02 art; C04 stone uses actual A bounds/anchors.
- `bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-frame.mjs`: `7b76cc65d9c3a9d939e1dad9c722676246aeda5f9412026a4e042a72e0f8e394`
- `bridgebound/owner-pins/three-lab/creature/animation/bridgebound-gauntlet-pose.mjs`: `570f356dd7d9757a999f2f792d786792f06c3958662b3cbe3612a7167cbc03d7`
- `bridgebound/owner-pins/three-lab/creature/animation/bridgebound-reactions.mjs`: `6e5dcd2ac15deb944d8d98ba3c90e6fa992eb6288fa69475a285671ed570af3e`
- `bridgebound/owner-pins/three-lab/creature/animation/humanoid-posture.mjs`: `66b031b6ba4be6facbf1e038ddf4a475fc42c02040fb5aa63f4ba0dd97b457ea`
- `bridgebound/owner-pins/three-lab/creature/animation/humanoid-kinematics.mjs`: `8d9310edcc8c77485d2cba712ce8a9e4454913f531836c60930aeef99bc6af83`
- `bridgebound/owner-pins/three-lab/creature/animation/starter-motion.mjs`: `288d3721a60fd07a77ce1bb099105caa2495b0adcdebb38223064307075c7724`
- `bridgebound/owner-pins/three-lab/creature/animation/weapon-choreography.mjs`: `d8e341109c01dab9ecc18bd99cb0007a3e582d92ddae3152f6cbafba2807c082`
- `bridgebound/owner-pins/three-lab/ik.mjs`: `0f9834050ee3ffe350f605e46dab2552df27436c3865ce18c15c6fb386b070c2`
- `experiments/three-lab/creature/bridgebound-warrior-model.mjs`: `5d40c3b394238c43350d9eca347cb0a8005e06351f7fcbe814a3e88a75558b62`
- `experiments/three-lab/creature/bridgebound-equipment-bank.mjs`: `854409b65790fced74aff080048dfbaeeb4d9c6dfbe6ade9b78deb2113b079c3`
- `experiments/three-lab/world/bridgebound-stone-bridge.mjs`: `b71fc303a6ef28d542510bcd447759acb60c182e252d613727af494b448e26a1`

D07: B04 approved A01/A02 contact-window adapter replaces B03 frame only; remaining closure unchanged. Exact source daf64bc7aa51287c5339d169d3a5dcf25f655b2fc0f4e1adfa2a15d6e8f13a67.

D08: B05 scoped native GO recorded in G15B05-GO/G15B06. Exact ingress source bdca311e3006b865a69f0b4a8b78717b14415dbeb31aaa388ffa62404470a3f1 at `bridgebound/owner-pins/three-lab/creature/animation/bridgebound-ingress.mjs`; unchanged IK closure. Active B06 remains review-only until owner approval.

D09: B06 scoped native GO recorded G15B06-GO/G15B07. Exact active frame `04835975a7569e0a27b9718d6ffb6e818b9762145dc0310b203e2e4a0d42aba8` transferred at `bridgebound/owner-pins/three-lab/creature/animation/bridgebound-crawler-frame.mjs`. A03 approved core (XP threshold 120, late cadence, actual interruptions) integrated, B05 ingress retained pending B07 clearance. No C/B source edits.

D11: C13 scoped native GO in G15C14; exact crawler model `5d859bb8a9898fa97b829b31e5ceb908cfd89f23e5995e24554f5513a003ee29` transferred unchanged, C08 anatomy/species-face closure retained. Active foot sole geometry, optional jaw channel remains unused under approved B06. No B07 or C15 candidate imported.

D12 exact transfers: A04 core `761ade390018b5be0ad4fb4b5fb2eab925a8434d3872b856435a1b8c1122811f` and test `ee60022c7a513ce0f31fab008ad86cae0ca723fe62105dd85edaf855699d9a72`; B08 gauntlet frame `29e53d0d584e3d0ca9a972ade2037b93472f8d419028a0bf8d5a12283ec3dc6d`, B09 crawler frame `708f6ad0e3032f691476b731d2711a20ddb44d1e51a2e7ffc395f40d575866b4`, C09 attunement `05c96b283324a26ef74f93b9928591a767d9874a5590cf10bdf3e23a35bd60ec` and C10 impacts `52c71506be7c19ab639aa88276701293e07eabedad4c2baa932f3a33ee6f59dd`. Existing C13 model and B05 ingress retained; no B10 fatal lifecycle or A05 signatures yet.

D13: B10 exact fatal capture/sample `06be27dfa879b8f89bec4eb86aa6249f8a15904ff5618930582437afce79621f` and C14 exact crawler model `d92eb5b6b8163951e5063241ff553649833c0ecf12efa6e03f1ebf3ffe8fde25` approved scoped native, transferred unchanged. C15 palette deliberately separate.

D14: exact A05 core `486f2137bff8ab66ea1c07881b12e2b6ef425d013bd5beaa4e0d6b8cac2f4a2d`, tests `e00aa8ef9f0c723719684b19e81f2d31fb63ac3accbb0bd70a6110efd6ca81b6`, B11 signatures `29ab77a93682e8848c2695e3511d4201ce3472947da7912ad4b539336591fe43`. No A09/B12 elite or B13 combo transfer.

D15: C18 approved warrior art `18ffefa9e9091aa346e43f454514167b8fb54b94fcfbe9ac5aea22e3fccae9fe`, C15 approved crawler art `1052861925c07455e0267729688924e07fa354380c62c5d87d04f6dbdfe12cd5`, B13 paired pose/frame `02208d2594720ed510f685139824d902a3a495d9d927907d99e8b7de4e5f229b` / `a11367d1fd42635c140ed61d474cf8d28373ab5511a897a979d1c55886e4ecad`. Exact bytes, no A05 combat changes. C17 HOLD superseded by C18; B14 pending, not transferred.

D18: exact B14 paired impact contract `1ec0f33b91308bfa1120e07ea6cca572d2c5ea9284802714bff17b19b1fa1f89` approved scoped native. D-owned replacement for legacy generic impact ring; B03 pose reactions, C10 target-local elemental art, B10 fatal and B11 signature authority unchanged.
