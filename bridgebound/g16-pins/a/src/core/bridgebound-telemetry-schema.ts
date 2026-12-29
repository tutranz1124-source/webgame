// bridgebound/g16-pins/a/src/core/bridgebound-telemetry-schema.ts
// G147 (updated for G151-G202): Canonical Optional Checkpoint Field & Auto-Save Event Whitelist Registry.
// Single source of truth mirroring every `*_SAVE_EVENTS` export and enforcing byte-budget ceilings
// and NaN/Infinity/unexpected-key checks before persisting optional sibling fields.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface CheckpointFieldSpec {
  readonly field: string;
  readonly module: string;
  readonly maxBytes: number;
  readonly description: string;
}

export interface FieldBudgetEntry {
  field: string;
  bytes: number;
  maxBytes: number;
  overBudget: boolean;
  hasInvalidNumber: boolean;
}

export interface CheckpointBudgetReport {
  ok: boolean;
  totalOptionalBytes: number;
  entries: FieldBudgetEntry[];
  unknownFields: string[];
}

export interface WhitelistAuditReport {
  ok: boolean;
  canonicalCount: number;
  missingFromWhitelist: string[];
  duplicates: string[];
}

/** Authoritative list of all optional sibling checkpoint fields added in G105-G202. */
export const OPTIONAL_CHECKPOINT_FIELDS: readonly CheckpointFieldSpec[] = [
  { field: 'affixState', module: 'bridgebound-affixes.ts', maxBytes: 220, description: 'Active hero debuffs, cleanse ward, lifetime counters' },
  { field: 'staggerStats', module: 'bridgebound-stagger.ts', maxBytes: 120, description: 'Boss poise break counters & max rush tier break' },
  { field: 'catalysts', module: 'bridgebound-catalysts.ts', maxBytes: 220, description: 'Unlocked/equipped Reaction Catalysts & unread badges' },
  { field: 'encounters', module: 'bridgebound-encounters.ts', maxBytes: 180, description: 'Mid-bridge encounter totals, rerolls & altar progress' },
  { field: 'contracts', module: 'bridgebound-contracts.ts', maxBytes: 340, description: 'Daily UTC seeded challenges & Best-Run Chronicle' },
  { field: 'heat', module: 'bridgebound-heat.ts', maxBytes: 90, description: 'Heat pact bitmask & bestHeatCleared' },
  { field: 'codex', module: 'bridgebound-codex.ts', maxBytes: 80, description: 'Organic Discovery Codex bitmask & unread mask' },
  { field: 'splits', module: 'bridgebound-splits.ts', maxBytes: 160, description: '7-Boss Rush PB split & gold segment deciseconds' },
  { field: 'assist', module: 'bridgebound-assist.ts', maxBytes: 100, description: 'Utility AI targetMode, cleansePolicy & enabled flag' },
  { field: 'keybinds', module: 'bridgebound-keybinds.ts', maxBytes: 320, description: 'Non-default KeyboardEvent.code binding overrides' },
  { field: 'titles', module: 'bridgebound-titles.ts', maxBytes: 90, description: 'Milestone title bitmask & activeTitleId' },
  { field: 'presets', module: 'bridgebound-loadout-presets.ts', maxBytes: 520, description: '3 transactional loadout preset slots' },
  { field: 'pity', module: 'bridgebound-pity.ts', maxBytes: 180, description: 'Per-channel PRD streak counters' },
  { field: 'offlineMeta', module: 'bridgebound-offline.ts', maxBytes: 110, description: 'Offline claim totals & Well-Rested Vigor timer' },
  { field: 'hints', module: 'bridgebound-hints.ts', maxBytes: 70, description: 'One-shot contextual hint seenMask & muted flag' },
  { field: 'bestiary', module: 'bridgebound-enc-memory.ts', maxBytes: 320, description: 'Compact 7-boss mastery tuple ledger' },
  { field: 'draftDeck', module: 'bridgebound-draft-deck.ts', maxBytes: 340, description: 'Taken/banished run modifier cards, active offer & rerolls' },
  { field: 'legacyPerks', module: 'bridgebound-legacy-perks.ts', maxBytes: 240, description: 'Cross-run legacy perk tree & transcendence count' },
] as const;

const KNOWN_FIELD_SPECS: ReadonlyMap<string, CheckpointFieldSpec> = new Map(
  OPTIONAL_CHECKPOINT_FIELDS.map((s) => [s.field, s])
);

/**
 * Canonical deduplicated union of all `*_SAVE_EVENTS` constants exported by G105-G202 modules
 * (30 distinct events). Ready to spread into `bridgebound-idle.ts` auto-save whitelist.
 */
export const CANONICAL_G105_SAVE_EVENTS: readonly string[] = [
  // G105A (bridgebound-affixes.ts)
  'flask_cleanse_triggered',
  'affix_elite_slain',
  // G105B (bridgebound-stagger.ts)
  'boss_stagger_break',
  // G105C (bridgebound-catalysts.ts)
  'catalyst_unlocked',
  'catalyst_equipped',
  // G105D (bridgebound-encounters.ts)
  'bridge_encounter_completed',
  'bridge_encounter_failed',
  'bridge_encounter_reroll_spent',
  // G105E (bridgebound-contracts.ts)
  'daily_contract_completed',
  'chronicle_pb_set',
  // G107 (bridgebound-heat.ts)
  'heat_pact_changed',
  'heat_record_cleared',
  // G108 (bridgebound-codex.ts)
  'codex_entry_discovered',
  // G112 (bridgebound-splits.ts)
  'rush_split_gold',
  'rush_pb_split',
  // G113 (bridgebound-assist.ts)
  'assist_config_updated',
  // G126 (bridgebound-director.ts)
  'director_phase_gate_triggered',
  // G131 (bridgebound-choreography.ts)
  'boss_pattern_interrupted',
  // G138 (bridgebound-titles.ts)
  'milestone_title_unlocked',
  'milestone_title_equipped',
  // G140 (bridgebound-loadout-presets.ts)
  'loadout_preset_saved',
  'loadout_preset_applied',
  // G153 (bridgebound-offline.ts)
  'offline_reward_claimed',
  // G157 (bridgebound-hints.ts)
  'hint_dismissed',
  'hint_completed',
  // G160 (bridgebound-enc-memory.ts)
  'bestiary_mastery_up',
  // G169 (bridgebound-draft-deck.ts)
  'draft_card_picked',
  'draft_rerolled',
  // G202 (bridgebound-legacy-perks.ts)
  'legacy_perk_unlocked',
  'transcendence_claimed',
] as const;

function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

function containsInvalidNumber(value: unknown, depth = 0): boolean {
  if (depth > 8) return false;
  if (typeof value === 'number') return !Number.isFinite(value);
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      if (containsInvalidNumber(value[i], depth + 1)) return true;
    }
    return false;
  }
  const obj = value as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    if (containsInvalidNumber(obj[k], depth + 1)) return true;
  }
  return false;
}

/** Verify that a target auto-save event whitelist includes every G105-G202 save event without dupes. */
export function verifyEventWhitelist(candidateWhitelist: readonly string[]): WhitelistAuditReport {
  const seen = new Set<string>();
  const duplicates: string[] = [];

  for (const ev of candidateWhitelist) {
    if (seen.has(ev)) {
      if (!duplicates.includes(ev)) duplicates.push(ev);
    } else {
      seen.add(ev);
    }
  }

  const missingFromWhitelist: string[] = [];
  for (const required of CANONICAL_G105_SAVE_EVENTS) {
    if (!seen.has(required)) missingFromWhitelist.push(required);
  }

  return {
    ok: missingFromWhitelist.length === 0 && duplicates.length === 0,
    canonicalCount: CANONICAL_G105_SAVE_EVENTS.length,
    missingFromWhitelist,
    duplicates,
  };
}

/** Measure UTF-8 size & numeric hygiene of all optional G105-G202 sibling checkpoint fields. */
export function auditCheckpointFieldBudgets(
  snapshot: Readonly<Record<string, unknown>>,
  legacyAllowedKeys: readonly string[] = []
): CheckpointBudgetReport {
  const legacySet = new Set(legacyAllowedKeys);
  const entries: FieldBudgetEntry[] = [];
  const unknownFields: string[] = [];
  let totalOptionalBytes = 0;
  let allOk = true;

  for (const key of Object.keys(snapshot)) {
    const spec = KNOWN_FIELD_SPECS.get(key);
    if (!spec) {
      if (!legacySet.has(key)) {
        unknownFields.push(key);
      }
      continue;
    }
    const val = snapshot[key];
    if (val === undefined) continue;

    const hasInvalidNumber = containsInvalidNumber(val);
    let json = '';
    try {
      json = JSON.stringify(val);
    } catch {
      allOk = false;
      entries.push({ field: key, bytes: spec.maxBytes + 1, maxBytes: spec.maxBytes, overBudget: true, hasInvalidNumber: true });
      continue;
    }

    const bytes = utf8ByteLength(json);
    const overBudget = bytes > spec.maxBytes;
    totalOptionalBytes += bytes;
    if (overBudget || hasInvalidNumber) allOk = false;

    entries.push({
      field: key,
      bytes,
      maxBytes: spec.maxBytes,
      overBudget,
      hasInvalidNumber,
    });
  }

  return {
    ok: allOk,
    totalOptionalBytes,
    entries,
    unknownFields,
  };
}
