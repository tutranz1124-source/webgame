// bridgebound/g16-pins/a/src/core/bridgebound-legacy-perks.ts
// G202: Meta-Ascension / Legacy Perk Tree & Transcendence Layer.
// Inspired by long-term idle prestige trees (permanent perks across runs with
// sector prerequisites and explicit trade-off clarity) while strictly preserving
// the G104 `seals.upgrades.length === seals.spent` invariant via an independent
// optional sibling checkpoint field (`legacyPerks`, ~90-180 B).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type LegacySector = 'forge' | 'ward' | 'chronicle';

export type LegacyPerkId =
  | 'forge_temper_1'
  | 'forge_resonance_2'
  | 'forge_apex_3'
  | 'ward_bastion_1'
  | 'ward_sanctuary_2'
  | 'ward_aegis_3'
  | 'chronicle_tempo_1'
  | 'chronicle_insight_2'
  | 'chronicle_sovereign_3';

export interface LegacyPerkDef {
  readonly id: LegacyPerkId;
  readonly sector: LegacySector;
  readonly tier: 1 | 2 | 3;
  readonly cost: number;
  readonly requires: LegacyPerkId | null;
  readonly name: string;
  readonly effectSummary: string;
  readonly reactionDamageMult: number;
  readonly poiseBreakMult: number;
  readonly flaskRefundBonusRatio: number;
  readonly offlineEfficiencyBonus: number;
}

export interface LegacyPerkCheckpointState {
  legacyPointsEarned: number;
  legacyPointsSpent: number;
  unlocked: LegacyPerkId[];
  transcendenceCount: number;
}

export interface LegacyPerkModifiers {
  readonly reactionDamageMult: number;
  readonly poiseBreakMult: number;
  readonly flaskRefundBonusRatio: number;
  readonly offlineEfficiencyBonus: number;
  readonly availablePoints: number;
  readonly transcendenceCount: number;
}

export const LEGACY_PERK_SAVE_EVENTS = [
  'legacy_perk_unlocked',
  'transcendence_claimed',
] as const;

export const LEGACY_PERKS: readonly LegacyPerkDef[] = [
  { id: 'forge_temper_1', sector: 'forge', tier: 1, cost: 1, requires: null, name: 'Ember Temper', effectSummary: '+8% reaction damage across runs.', reactionDamageMult: 1.08, poiseBreakMult: 1.0, flaskRefundBonusRatio: 0, offlineEfficiencyBonus: 0 },
  { id: 'forge_resonance_2', sector: 'forge', tier: 2, cost: 2, requires: 'forge_temper_1', name: 'Catalyst Resonance', effectSummary: '+12% reaction damage & +8% poise break.', reactionDamageMult: 1.12, poiseBreakMult: 1.08, flaskRefundBonusRatio: 0, offlineEfficiencyBonus: 0 },
  { id: 'forge_apex_3', sector: 'forge', tier: 3, cost: 3, requires: 'forge_resonance_2', name: 'Apex Crucible', effectSummary: '+16% reaction damage & +12% poise break.', reactionDamageMult: 1.16, poiseBreakMult: 1.12, flaskRefundBonusRatio: 0, offlineEfficiencyBonus: 0 },
  { id: 'ward_bastion_1', sector: 'ward', tier: 1, cost: 1, requires: null, name: 'Ward Bastion', effectSummary: '+3% flask refund on stagger/cleanse.', reactionDamageMult: 1.0, poiseBreakMult: 1.05, flaskRefundBonusRatio: 0.03, offlineEfficiencyBonus: 0 },
  { id: 'ward_sanctuary_2', sector: 'ward', tier: 2, cost: 2, requires: 'ward_bastion_1', name: 'Sanctuary Vow', effectSummary: '+5% flask refund & +10% poise break.', reactionDamageMult: 1.0, poiseBreakMult: 1.1, flaskRefundBonusRatio: 0.05, offlineEfficiencyBonus: 0 },
  { id: 'ward_aegis_3', sector: 'ward', tier: 3, cost: 3, requires: 'ward_sanctuary_2', name: 'Eternal Aegis', effectSummary: '+7% flask refund & +14% poise break.', reactionDamageMult: 1.0, poiseBreakMult: 1.14, flaskRefundBonusRatio: 0.07, offlineEfficiencyBonus: 0 },
  { id: 'chronicle_tempo_1', sector: 'chronicle', tier: 1, cost: 1, requires: null, name: 'Wayfarer Pace', effectSummary: '+6% offline catch-up efficiency.', reactionDamageMult: 1.0, poiseBreakMult: 1.0, flaskRefundBonusRatio: 0, offlineEfficiencyBonus: 0.06 },
  { id: 'chronicle_insight_2', sector: 'chronicle', tier: 2, cost: 2, requires: 'chronicle_tempo_1', name: 'Chronicle Sight', effectSummary: '+10% offline efficiency & +6% reaction dmg.', reactionDamageMult: 1.06, poiseBreakMult: 1.0, flaskRefundBonusRatio: 0, offlineEfficiencyBonus: 0.1 },
  { id: 'chronicle_sovereign_3', sector: 'chronicle', tier: 3, cost: 3, requires: 'chronicle_insight_2', name: 'Sovereign Memory', effectSummary: '+14% offline efficiency & +8% poise break.', reactionDamageMult: 1.0, poiseBreakMult: 1.08, flaskRefundBonusRatio: 0, offlineEfficiencyBonus: 0.14 },
] as const;

const PERK_BY_ID: ReadonlyMap<LegacyPerkId, LegacyPerkDef> = new Map(
  LEGACY_PERKS.map((p) => [p.id, p])
);

export function createDefaultLegacyPerkState(): LegacyPerkCheckpointState {
  return {
    legacyPointsEarned: 0,
    legacyPointsSpent: 0,
    unlocked: [],
    transcendenceCount: 0,
  };
}

/** Calculate legacy points awarded from a voluntary transcendence reset at `rushTier` and `heat`. */
export function computeTranscendencePoints(rushTier: number, heat: number): number {
  const tier = Math.max(0, Math.floor(Number.isFinite(rushTier) ? rushTier : 0));
  const h = Math.max(0, Math.floor(Number.isFinite(heat) ? heat : 0));
  if (tier < 2 && h < 4) return 0;
  return Math.min(12, Math.max(1, Math.floor(tier * 0.6) + Math.floor(h * 0.25)));
}

/** Claim a transcendence reset award; returns null if threshold is not yet met. */
export function claimTranscendenceAward(
  state: LegacyPerkCheckpointState,
  params: { rushTier: number; heat: number }
): { granted: number; totalEarned: number; eventName: 'transcendence_claimed' } | null {
  const granted = computeTranscendencePoints(params.rushTier, params.heat);
  if (granted <= 0) return null;
  state.legacyPointsEarned = Math.min(10_000, state.legacyPointsEarned + granted);
  state.transcendenceCount = Math.min(10_000, state.transcendenceCount + 1);
  return {
    granted,
    totalEarned: state.legacyPointsEarned,
    eventName: 'transcendence_claimed',
  };
}

/** Unlock a legacy perk when prerequisites and point balance allow. */
export function unlockLegacyPerk(
  state: LegacyPerkCheckpointState,
  perkId: LegacyPerkId
): { ok: boolean; reason: string | null; eventName: 'legacy_perk_unlocked' | null } {
  const def = PERK_BY_ID.get(perkId);
  if (!def) return { ok: false, reason: 'unknown_perk', eventName: null };
  if (state.unlocked.includes(perkId)) return { ok: false, reason: 'already_unlocked', eventName: null };
  if (def.requires && !state.unlocked.includes(def.requires)) {
    return { ok: false, reason: 'missing_prerequisite', eventName: null };
  }
  const available = state.legacyPointsEarned - state.legacyPointsSpent;
  if (available < def.cost) return { ok: false, reason: 'insufficient_points', eventName: null };

  state.unlocked.push(perkId);
  state.legacyPointsSpent += def.cost;
  return { ok: true, reason: null, eventName: 'legacy_perk_unlocked' };
}

/** Backward-compatible hydration with strict prerequisite & spend-sum validation. */
export function hydrateLegacyPerkState(raw: unknown): LegacyPerkCheckpointState {
  const base = createDefaultLegacyPerkState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const earned = clampInt(obj.legacyPointsEarned, 0, 10_000);
  const transcendenceCount = clampInt(obj.transcendenceCount, 0, 10_000);

  const unlocked: LegacyPerkId[] = [];
  let spent = 0;
  if (Array.isArray(obj.unlocked)) {
    for (const id of obj.unlocked) {
      if (typeof id !== 'string') continue;
      const def = PERK_BY_ID.get(id as LegacyPerkId);
      if (!def || unlocked.includes(def.id)) continue;
      if (def.requires && !unlocked.includes(def.requires)) continue;
      if (spent + def.cost > earned) continue;
      unlocked.push(def.id);
      spent += def.cost;
    }
  }

  return {
    legacyPointsEarned: earned,
    legacyPointsSpent: spent,
    unlocked,
    transcendenceCount,
  };
}

export function serializeLegacyPerkState(state: LegacyPerkCheckpointState): LegacyPerkCheckpointState {
  return hydrateLegacyPerkState(state);
}

/** Aggregate cross-run multipliers with sensible ceilings so endless math stays bounded. */
export function computeLegacyPerkModifiers(state: LegacyPerkCheckpointState): LegacyPerkModifiers {
  let reactionMult = 1;
  let poiseMult = 1;
  let flaskRefund = 0;
  let offlineBonus = 0;

  for (const id of state.unlocked) {
    const def = PERK_BY_ID.get(id);
    if (!def) continue;
    reactionMult *= def.reactionDamageMult;
    poiseMult *= def.poiseBreakMult;
    flaskRefund += def.flaskRefundBonusRatio;
    offlineBonus += def.offlineEfficiencyBonus;
  }

  return {
    reactionDamageMult: Number(Math.min(2.2, reactionMult).toFixed(3)),
    poiseBreakMult: Number(Math.min(2.0, poiseMult).toFixed(3)),
    flaskRefundBonusRatio: Number(Math.min(0.3, flaskRefund).toFixed(3)),
    offlineEfficiencyBonus: Number(Math.min(0.45, offlineBonus).toFixed(3)),
    availablePoints: Math.max(0, state.legacyPointsEarned - state.legacyPointsSpent),
    transcendenceCount: state.transcendenceCount,
  };
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
