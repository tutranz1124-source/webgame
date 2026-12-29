// bridgebound/g16-pins/a/src/core/bridgebound-offline.ts
// G153: Deterministic Bounded Idle Offline Catch-Up Simulator & Rest-Bonus Bank.
// Pure core module: accepts injected `elapsedMs` (never reads Date.now() directly),
// rejects negative clock skew, applies piecewise diminishing yield caps (4h / 8h / 12h),
// and respects boss gates so offline time never skips a boss encounter.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface OfflineMetaState {
  totalClaims: number;
  lastEffectiveMs: number;
  restBuffRemainingMs: number;
}

export interface OfflineSimInput {
  elapsedMs: number;
  stage: number;
  isAtBossGate: boolean;
  goldPerMinute: number;
  materialsPerMinute: number;
  currentGold: number;
  currentMaterials: number;
  goldCap?: number;
  materialCap?: number;
}

export interface OfflineSimResult {
  eligible: boolean;
  reason: 'ok' | 'clock_skew' | 'below_threshold';
  rawElapsedMs: number;
  clampedElapsedMs: number;
  effectiveElapsedMs: number;
  efficiencyRatio: number;
  goldEarned: number;
  materialsEarned: number;
  flaskRefillRatio: number;
  restBuffGrantedMs: number;
  bossGatePaused: boolean;
  eventName: 'offline_reward_claimed' | null;
}

export const OFFLINE_SAVE_EVENTS = ['offline_reward_claimed'] as const;

export const MIN_OFFLINE_CLAIM_MS = 60_000;          // 1 minute
export const TIER1_FULL_MS = 4 * 3_600_000;          // 0-4h @ 100%
export const TIER2_END_MS = 8 * 3_600_000;           // 4-8h @ 65%
export const MAX_OFFLINE_CAP_MS = 12 * 3_600_000;    // 8-12h @ 40%
export const MAX_REST_BUFF_MS = 10 * 60_000;         // Up to 10 min active Well-Rested Vigor
export const REST_BUFF_BONUS_MULT = 1.15;

export function createDefaultOfflineMeta(): OfflineMetaState {
  return {
    totalClaims: 0,
    lastEffectiveMs: 0,
    restBuffRemainingMs: 0,
  };
}

/** Backward-compatible hydration (~60 B optional sibling checkpoint field `offlineMeta`). */
export function hydrateOfflineMeta(raw: unknown): OfflineMetaState {
  const base = createDefaultOfflineMeta();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  base.totalClaims = clampInt(obj.totalClaims, 0, 1_000_000);
  base.lastEffectiveMs = clampInt(obj.lastEffectiveMs, 0, MAX_OFFLINE_CAP_MS);
  base.restBuffRemainingMs = clampInt(obj.restBuffRemainingMs, 0, MAX_REST_BUFF_MS);
  return base;
}

export function serializeOfflineMeta(state: OfflineMetaState): OfflineMetaState {
  return {
    totalClaims: clampInt(state.totalClaims, 0, 1_000_000),
    lastEffectiveMs: clampInt(state.lastEffectiveMs, 0, MAX_OFFLINE_CAP_MS),
    restBuffRemainingMs: clampInt(state.restBuffRemainingMs, 0, MAX_REST_BUFF_MS),
  };
}

/** Compute piecewise diminishing effective offline duration (100% / 65% / 40% up to 12h). */
export function computeEffectiveOfflineMs(clampedMs: number): number {
  const safe = Math.min(MAX_OFFLINE_CAP_MS, Math.max(0, clampedMs));
  const tier1 = Math.min(safe, TIER1_FULL_MS);
  const tier2 = Math.min(Math.max(0, safe - TIER1_FULL_MS), TIER2_END_MS - TIER1_FULL_MS);
  const tier3 = Math.max(0, safe - TIER2_END_MS);
  return Math.round(tier1 * 1.0 + tier2 * 0.65 + tier3 * 0.4);
}

/**
 * Pure offline progress calculation (preview before claiming).
 * Boss gates are respected: gold/materials accrue as farming income without advancing stages.
 */
export function simulateOfflineCatchUp(input: OfflineSimInput): OfflineSimResult {
  const rawElapsed = Number.isFinite(input.elapsedMs) ? Math.round(input.elapsedMs) : 0;
  if (rawElapsed < 0) {
    return {
      eligible: false,
      reason: 'clock_skew',
      rawElapsedMs: rawElapsed,
      clampedElapsedMs: 0,
      effectiveElapsedMs: 0,
      efficiencyRatio: 0,
      goldEarned: 0,
      materialsEarned: 0,
      flaskRefillRatio: 0,
      restBuffGrantedMs: 0,
      bossGatePaused: Boolean(input.isAtBossGate),
      eventName: null,
    };
  }

  if (rawElapsed < MIN_OFFLINE_CLAIM_MS) {
    return {
      eligible: false,
      reason: 'below_threshold',
      rawElapsedMs: rawElapsed,
      clampedElapsedMs: rawElapsed,
      effectiveElapsedMs: 0,
      efficiencyRatio: 0,
      goldEarned: 0,
      materialsEarned: 0,
      flaskRefillRatio: 0,
      restBuffGrantedMs: 0,
      bossGatePaused: Boolean(input.isAtBossGate),
      eventName: null,
    };
  }

  const clampedElapsedMs = Math.min(MAX_OFFLINE_CAP_MS, rawElapsed);
  const effectiveElapsedMs = computeEffectiveOfflineMs(clampedElapsedMs);
  const effectiveMinutes = effectiveElapsedMs / 60_000;

  // Mild farming discount if parked right outside a boss gate so active pushes stay rewarding.
  const gateMult = input.isAtBossGate ? 0.85 : 1.0;
  const goldCap = Math.max(0, input.goldCap ?? 1_000_000_000);
  const matCap = Math.max(0, input.materialCap ?? 100_000);

  const safeGoldRate = Math.max(0, Number.isFinite(input.goldPerMinute) ? input.goldPerMinute : 0);
  const safeMatRate = Math.max(0, Number.isFinite(input.materialsPerMinute) ? input.materialsPerMinute : 0);

  const rawGold = Math.floor(safeGoldRate * effectiveMinutes * gateMult);
  const rawMats = Math.floor(safeMatRate * effectiveMinutes * gateMult);

  const goldEarned = Math.max(0, Math.min(rawGold, Math.max(0, goldCap - Math.floor(input.currentGold))));
  const materialsEarned = Math.max(0, Math.min(rawMats, Math.max(0, matCap - Math.floor(input.currentMaterials))));

  const flaskRefillRatio = Math.min(1, effectiveMinutes / 30);
  const restBuffGrantedMs = Math.min(MAX_REST_BUFF_MS, Math.round(effectiveElapsedMs / 18));

  return {
    eligible: true,
    reason: 'ok',
    rawElapsedMs: rawElapsed,
    clampedElapsedMs,
    effectiveElapsedMs,
    efficiencyRatio: Number((effectiveElapsedMs / clampedElapsedMs).toFixed(3)),
    goldEarned,
    materialsEarned,
    flaskRefillRatio: Number(flaskRefillRatio.toFixed(3)),
    restBuffGrantedMs,
    bossGatePaused: Boolean(input.isAtBossGate),
    eventName: 'offline_reward_claimed',
  };
}

/** Commit an offline reward claim into optional `offlineMeta` state. */
export function applyOfflineClaimToMeta(meta: OfflineMetaState, result: OfflineSimResult): void {
  if (!result.eligible) return;
  meta.totalClaims += 1;
  meta.lastEffectiveMs = result.effectiveElapsedMs;
  meta.restBuffRemainingMs = Math.min(
    MAX_REST_BUFF_MS,
    Math.max(meta.restBuffRemainingMs, result.restBuffGrantedMs)
  );
}

/** Decay Well-Rested Vigor buff using pause-safe simulation `dtMs`. */
export function tickOfflineRestBuff(meta: OfflineMetaState, dtMs: number): number {
  if (!Number.isFinite(dtMs) || dtMs <= 0 || meta.restBuffRemainingMs <= 0) {
    return meta.restBuffRemainingMs > 0 ? REST_BUFF_BONUS_MULT : 1.0;
  }
  meta.restBuffRemainingMs = Math.max(0, meta.restBuffRemainingMs - dtMs);
  return meta.restBuffRemainingMs > 0 ? REST_BUFF_BONUS_MULT : 1.0;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
