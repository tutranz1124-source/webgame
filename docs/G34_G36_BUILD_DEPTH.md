# G34–G36 Build Depth — candidate handoff

Base: G30–33 documentation head 519c4fd70f60bbe16fe3f86bb0ffa912012a1c996402d87713ad53018e337a13, executable source 30c1c60eadf4a174e4486170f0cfda3eb82be5939bf898eb997fe210f7a62a32. Its release CI 49446533809 had passed typecheck/core/build and the actual checkpoint browser reload when this batch began; the historical browser matrix was still running. G29 remains the published control. New branch dev/g34-g36-build-depth; validation source d03cacd80f22c9135e322358a78b389f4ce69984ce0f486d643f1b63832fb6ad; CI 49447363873.

## G34 Adaptive Farm
- Opt-in in extended mode, default off. A lethal retreat on the frontier selects an already-cleared stage two levels lower (minimum stage 1). Consecutive failed pushes increase the offset by two, capped at ten; the farm interval begins at 2700 active ticks (45s) and increases by 900 ticks up to 7200 (120s). A successful frontier clear resets the failure streak.
- After the interval, return to frontier only when HP is at least 65% of maximum. Manual farm or push cancels the scheduled retry; turning adaptive off cancels retry and leaves the current farm selection. Manual lower-stage farming does not trigger adaptive recovery. Frontier 1 retains ordinary retreat behavior.
- Existing actors retain their original stage/reward identity. No extra stage reward, no free kills, no offline simulation. Policy and deadline stored in the version-1 checkpoint; missing fields default to disabled.

## G35 Expedition contracts
- One selected contract at a time, optional (default None). Independent tracks retain progress when switching; reward immediately on reaching goal. Hunter Guild starts at 25 kills (including farm), Siege Breaker 3 stage bosses, Pathfinder 5 first-time frontier clears. Subsequent tiers raise quotas with caps 100/10/15; max 1000 tiers each.
- Gold reward base 70/120/100 plus min(200, 3*stage), materials 5/12/8. Existing currency caps retained. Bounty rewards do not generate fake combat events or repeat frontier clear rewards. State serialized in checkpoint.

## G36 Equipment builds
- Extended-mode gear focus: Balanced, Warborn, Iron Sentinel, Golden Covenant. Ranking uses existing gear power + affix preference, favored affix receives +4 scoring weight. This is an auto-equip heuristic, not an exhaustive optimizer.
- Three equipped affixes in a family activate a set: Warborn (Fierce/Arcane) +12 attack; Iron Sentinel (Stout/Resolute/Restoring) +5 armor; Golden Covenant (Prosperous) +20% kill gold. Only equipped pieces count. No extra actor or attack windows.
- Protect/unprotect gear: protected pieces cannot be salvaged by manual or automatic actions or capacity eviction; may be replaced in a slot. If no unprotected unequipped piece remains at capacity, a drop is skipped and a visible inventory-full receipt is emitted.
- Targeted reforge of a Legendary/Mythic item to a selected affix costs 35 materials. No charge for invalid, identical or unaffordable choice. Item ID, stage, rank and rarity unchanged. Lock state does not prevent explicit reforge. Gear focus, locks and affixes persist across resume. Inventory filter All/Equipped/Protected/Legendary+.
- No full optimizer or gear presets across ascension. Existing G29 profile ignores new policies. Existing G33 checkpoint format is extended with optional fields.

## Acceptance
Six new regression tests cover adaptive retry/deadline, contract progression and no repeated clear rewards, protected inventory, set bonus/reforge, and actual live core commands+resume. Browser smoke verifies adaptive toggle, bounty selection, gear focus/protection/filter and retained settings after reload. Keep prior G20–G33 gates. No claim of full 200-stage balance, unattended multi-hour run, human active-vs-idle efficiency, real GPU benchmark or cloud synchronization. Do not merge/publish until exact candidate artifact passes all gates. Stage new release separately, preserving all published paths.
