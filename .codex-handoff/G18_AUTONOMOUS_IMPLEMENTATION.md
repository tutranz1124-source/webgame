# G18 implementation handoff

Coordination reviewed at `871f525485e6e8ab27a5b9098b791ae67388fe485454ce86e1753ed99837420b`. Validation was delegated to ChatGPT review agents. Local source verification was limited to diff inspection, whitespace checks, and Git blob identity checks.

## D rendering and host work · issue #7

- Branch `codex/g18-curated-render-work`, base `49be462cd916466e10dd3b55741bf0b40b448f5401eb938c1a253a66cea661cc`, source `ceee01eb48632d8ea6bf0f0b745e9b2152f9fd18088ae9a10f5ab120413d79b9`.
- `bridgebound/g18-impact-vfx.mjs`, `bridgebound/g18-reforged-review.mjs`. The playable host flushes pooled meshes once per render after all fixed-tick receipts. Immediate callers retain immediate updates. Keep the owner's bounded active-prefix GPU uploads and single-pass rings. Reuse the frame snapshot, skip identical tactical-map attribute writes, and resize the drawing buffer in one call.
- `bridgebound/renaissance-session.mjs`, `bridgebound/renaissance-arena.mjs`, `bridgebound/fatal-presentation.mjs`. Eliminate duplicate admission snapshots, read saved pose rows only for kill/defeat receipt batches, and derive the grounded corpse's new floor from its common world-space Y translation after the first vertex scan.
- `bridgebound/g18-knight-cache.mjs`. Reuse validated clip and bone-name inventories across leases. Maintain clone-local mixers, skeletons and clip maps and keep the curated GLB hash.
- D review should run the existing impact and fatal presentation tests, then `node scripts/g18-d-knight-smoke.mjs` and the built `node scripts/g18-d-playable-comparison.mjs` on the usual pinned assets. Check multi-tick frames, paused preset changes, desktop/portrait drawing buffers, corpse floor tolerance and graceful fallback. The last owner baseline was over the 1.20 software-WebGL p95 target. This change has no measured result.

## C Knight art reuse · issue #7

- Branch `codex/g18-knight-art-reuse`, base `e82b5a61e204275718fd3e67a680f4d92e888e264fef5b49877955447c4e43de`, source `41706109d365997648ba2de863ef02422cc5037fe54a141937975759e8daaac8`.
- `experiments/three-lab/creature/g18-reforged-knight-art.mjs`. `decorateReforgedKnight` resolves validated socket and stock-prop references in one traversal, reuses envelope scratch, and shares one tinted material clone per original material within a Knight lease. Material references can now be shared within that lease. Preserve original textures, indexed weapon streams, socket transforms and the indexed R8 floor.
- C review should run `node scripts/g18-c-art-review.mjs` with its approved pinned inputs and compare same-pose appearance, grip envelopes and repeated clone disposal. Rendering benefit depends on the asset's material usage and remains unmeasured.

## D optional local audio · issue #7

- Branch `codex/g18-local-audio-resilience`, base `b66f4cb116fe4d04c5a25cdefeb9203666271b6232876690e892dd39b7cad485`, source `32964a43214feab2e87d74b064a69652bc08f36e2d82d87a0da06770bbc21dda`.
- `bridgebound/combat-audio.mjs`, `bridgebound/g18-local-impact-bank.mjs`. Fall back to the same synthesized cue when sample lookup or voice start fails, handle stale Web Audio resume completions, and cap concurrent sample fetch/decode jobs at two. Preserve receipt selection, cue replacement and the four-voice cap.
- D review should run `node --experimental-strip-types --test bridgebound/g18-local-impact-bank.test.mjs bridgebound/combat-audio.test.mjs` and check late resume, disposal during decode, and synth fallback after optional voice failure. Real sample activation requires a reviewed local archive, license, manifest and bytes. The playable host still uses synthesis.

## D issue #6 · parallel integration retired

- Local-only branch `codex/g18-issue6-owner-integration`, base `49be462cd916466e10dd3b55741bf0b40b448f5401eb938c1a253a66cea661cc`, source `eef7510c3031b1261896703f272fb0a39fc80ad6741e62ace69f3023ba502bcd`. It added the opt-in toggle in the next-run UI, forwarded it in the G16 diagnostic adapter, and copied the A core and two B crawler runtime blobs verbatim.
- The owner branch `dev/g18-d-user-feel-playtest` advanced to `e10698b506a50bd0d7a5dbc8bd2a1ab6a253ab1a24b686da4507c2b8ee5e8b6a` with the same approved pins and additional review coverage. Review that branch. The per-weapon displacement criterion remains unresolved, uniform 90% scale was rejected, and the separate A opening and B scale candidates remain under owner review.
