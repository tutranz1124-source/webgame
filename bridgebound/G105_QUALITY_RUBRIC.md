# Bridgebound G105+ Quality Rubric, Design Standards & Reference Backlog

Every new feature proposed for Bridgebound should generally clear **at least 49/52 gates** below before implementation, and **all hard invariants** (protected files, determinism, Node 22 strip-types safety, pause safety, disposal, and zero-test directive) must hold without exception.

---

## 1. Fifty-Two-Gate Quality Rubric

| # | Gate | Falsifiable Pass Criterion |
|---|---|---|
| 1–49 | **Prior G105–G203 Gates** | All prior combat, synergy, shader, telegraph, persistence, GPU/voice, accessibility, CSP/SVG, and merge-hygiene gates remain active as documented in earlier revisions of this rubric. |
| 50 | **Loadout Cap & Invariant Gate** | Pure validation catches over-cap catalysts/drafts, locked sockets, invalid heat masks, mismatched seals, and legacy overspend before save/apply. |
| 51 | **Synergy Recap Clarity** | Post-run synergy cards pair Okabe-Ito badges, active combo names, legacy modifiers, and share codes without mutating simulation state. |
| 52 | **Non-Overlapping Boss Banners** | Boss phase and ground-telegraph banners enforce priority ordering, deduping, and pause-safe `dtMs` cooldown gaps. |

---

## 2. Verified Open-Source & Industry References

- **Roguelite Synergy & Drafting Design (G204)**: [r/gamedesign — *Roguelike deck-builder synergies*](https://www.reddit.com/r/gamedesign/comments/z5hsqb/so_you_want_to_make_a_roguelike_deckbuilder_part_1/), [r/gamedesign — *Creating synergies*](https://www.reddit.com/r/gamedesign/comments/1j8iy3e/how_do_i_go_about_creating_synergies_in_my/), [Ezra Szanton — *Building Synergy Networks*](https://www.youtube.com/watch?v=JfNeYtH7xI4).
- **Boss Phase Banners & Telegraphs (G205)**: [Boss Phase Timeline Designer](https://mtw1man2.itch.io/boss-phase-timeline-designer-telegraphs-rage-adds-warnings-tool), [Xae Game Systems — *Modular Boss Telegraph*](https://forums.unrealengine.com/t/xae-game-systems-modular-boss-telegraph-aoe-attack-indicators/2848770).
- **Save Schema & Invariant Validation (G206)**: [Adam Djellouli — *Save and Load System*](https://adamdjellouli.com/articles/standard_of_iron/save_load_system), [ai-game.dev — *Game Save System*](https://ai-game.dev/blog/game-save-system), [GameDev StackExchange — *Idle Game Data*](https://gamedev.stackexchange.com/questions/167665/manage-massive-items-game-data-in-an-android-idle-game).
- **Prior Verified References (G105–G203)** — preserved verbatim in branch history.

---

## 3. Delivery Ledger & Next Backlog

### Shipped on `feat/g105-affixes-stagger` (PR #83)
- **G105A–G203** — 49 core `.ts` modules + 53 `.mjs` helpers + 8 engineering docs.
- **G206** (`bridgebound-loadout-check.ts`) — Pure validator for catalyst caps/locks, draft caps, heat masks, seal invariants & legacy perks (`0 B`).
- **G204** (`g204-synergy-summary.mjs`) — Concise post-run synergy highlight card & plain-text export.
- **G205** (`g205-boss-banners.mjs`) — Priority-sorted, deduplicated boss phase & telegraph banner queue.

### Next High-Standard Brainstorm Queue (G207–G209, Unimplemented)
1. **G207 — Boss Enrage Timer & Telegraph Pace Gauge (`g207-enrage-gauge.mjs`)** *(Score: 51/52)*: Compact pause-safe DPS-check readout paired with G197 pacing advice.
2. **G208 — Catalyst Slot Preset Diff Badges (`g208-preset-badges.mjs`)** *(Score: 50.5/52)*: Non-color badge chips showing exact unlocked vs. locked swaps before applying G140 presets.
3. **G209 — Static Merge-Conflict Pre-Check Notes (`G209_MERGE_NOTES.md`)** *(Score: 50/52)*: Final reference for reconciling `bridgebound-telemetry-schema.ts` during rebase onto `feat/content-juice-endgame`.
