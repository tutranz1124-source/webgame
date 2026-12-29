// bridgebound/g16-pins/a/src/core/bridgebound-stagger.ts
// G105B: Boss poise meter, elemental reaction poise multipliers, stagger-break window,
// and flask refill hook. Node 22 --experimental-strip-types safe.

export type ReactionKind = 'thermal_shatter' | 'crimson_boil' | 'rupture';

export interface BossPoiseState {
  active: boolean;
  poise: number;
  maxPoise: number;
  baseMaxPoise: number;
  staggeredMs: number;
  staggerDurationMs: number;
  /** Brief post-stagger guard recovery window so bosses cannot be stunlocked forever. */
  recoveryMs: number;
  /** Number of times this specific boss instance has been broken. */
  breaksThisFight: number;
  /** Elapsed ms since boss last took poise damage (gates gentle poise regen). */
  sincePoiseHitMs: number;
  rushTier: number;
}

export interface StaggerCheckpointStats {
  breaksTotal: number;
  reactionBreaks: number;
  maxRushTierBreak: number;
}

export interface PoiseHitInput {
  rawDamage: number;
  reactionKind?: ReactionKind | null;
  /** Base fraction of rawDamage converted to poise damage (default 0.35). */
  poiseRatio?: number;
}

export interface PoiseHitResult {
  poiseDamage: number;
  broke: boolean;
  isStaggered: boolean;
  flaskRefillRatio: number;
  vulnerabilityMult: number;
  eventName: 'boss_stagger_break' | null;
}

export interface StaggerCombatModifiers {
  bossStunned: boolean;
  incomingDmgMult: number;
  poiseRatio: number;
  staggerRatio: number;
  staggeredRemainingMs: number;
  recovering: boolean;
}

export const STAGGER_SAVE_EVENTS = ['boss_stagger_break'] as const;

export const STAGGER_VULNERABILITY_MULT = 1.35;
export const STAGGER_FLASK_REFILL_RATIO = 0.15;
export const BASE_STAGGER_DURATION_MS = 4500;
export const POST_STAGGER_RECOVERY_MS = 1800;
export const POISE_REGEN_DELAY_MS = 4200;
export const POISE_REGEN_PER_SEC = 0.06;

/** Elemental reactions from `bridgebound-reactions.ts` deal 2x-3x bonus poise damage. */
export const REACTION_POISE_MULT: Readonly<Record<ReactionKind, number>> = {
  thermal_shatter: 3.0,
  rupture: 2.5,
  crimson_boil: 2.0,
} as const;

export function createDefaultStaggerStats(): StaggerCheckpointStats {
  return {
    breaksTotal: 0,
    reactionBreaks: 0,
    maxRushTierBreak: 0,
  };
}

/** Backward-compatible hydration for optional sibling checkpoint field `staggerStats`. */
export function hydrateStaggerStats(raw: unknown): StaggerCheckpointStats {
  const base = createDefaultStaggerStats();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  base.breaksTotal = clampInt(obj.breaksTotal, 0, 1_000_000);
  base.reactionBreaks = clampInt(obj.reactionBreaks, 0, 1_000_000);
  base.maxRushTierBreak = clampInt(obj.maxRushTierBreak, 0, 10_000);
  return base;
}

/** Compact serialization (~75 B) for optional sibling checkpoint storage. */
export function serializeStaggerStats(stats: StaggerCheckpointStats): StaggerCheckpointStats {
  return {
    breaksTotal: clampInt(stats.breaksTotal, 0, 1_000_000),
    reactionBreaks: clampInt(stats.reactionBreaks, 0, 1_000_000),
    maxRushTierBreak: clampInt(stats.maxRushTierBreak, 0, 10_000),
  };
}

export function createInactiveBossPoise(): BossPoiseState {
  return {
    active: false,
    poise: 0,
    maxPoise: 0,
    baseMaxPoise: 0,
    staggeredMs: 0,
    staggerDurationMs: BASE_STAGGER_DURATION_MS,
    recoveryMs: 0,
    breaksThisFight: 0,
    sincePoiseHitMs: 0,
    rushTier: 0,
  };
}

/**
 * Initialize poise bar when a Bridge Boss or 7-Boss Rush encounter spawns.
 * Poise scales smoothly with bossMaxHp and rushTier.
 */
export function createBossPoiseState(params: {
  bossMaxHp: number;
  rushTier: number;
  isBossRush?: boolean;
}): BossPoiseState {
  const tier = Math.max(0, Math.floor(params.rushTier));
  const safeHp = Number.isFinite(params.bossMaxHp) && params.bossMaxHp > 0 ? params.bossMaxHp : 100;
  // Boss Rush bosses have slightly tighter poise pools relative to HP so reaction cycling feels snappy.
  const hpFactor = params.isBossRush ? 0.42 : 0.48;
  const tierFactor = 1 + Math.min(0.65, tier * 0.08);
  const maxPoise = Math.max(25, Math.round(safeHp * hpFactor * tierFactor));

  return {
    active: true,
    poise: maxPoise,
    maxPoise,
    baseMaxPoise: maxPoise,
    staggeredMs: 0,
    staggerDurationMs: BASE_STAGGER_DURATION_MS,
    recoveryMs: 0,
    breaksThisFight: 0,
    sincePoiseHitMs: 0,
    rushTier: tier,
  };
}

/**
 * Apply poise damage from normal hits or elemental reactions.
 * Returns break details including flask refill ratio and whitelisted save event.
 */
export function applyPoiseDamage(
  poiseState: BossPoiseState,
  stats: StaggerCheckpointStats,
  hit: PoiseHitInput
): PoiseHitResult {
  if (!poiseState.active || poiseState.maxPoise <= 0) {
    return {
      poiseDamage: 0,
      broke: false,
      isStaggered: false,
      flaskRefillRatio: 0,
      vulnerabilityMult: 1,
      eventName: null,
    };
  }

  // Already staggered: keep full vulnerability active, do not stack poise damage.
  if (poiseState.staggeredMs > 0) {
    return {
      poiseDamage: 0,
      broke: false,
      isStaggered: true,
      flaskRefillRatio: 0,
      vulnerabilityMult: STAGGER_VULNERABILITY_MULT,
      eventName: null,
    };
  }

  // Brief post-stagger guard recovery window.
  if (poiseState.recoveryMs > 0) {
    return {
      poiseDamage: 0,
      broke: false,
      isStaggered: false,
      flaskRefillRatio: 0,
      vulnerabilityMult: 1,
      eventName: null,
    };
  }

  const raw = Number.isFinite(hit.rawDamage) && hit.rawDamage > 0 ? hit.rawDamage : 0;
  if (raw <= 0) {
    return {
      poiseDamage: 0,
      broke: false,
      isStaggered: false,
      flaskRefillRatio: 0,
      vulnerabilityMult: 1,
      eventName: null,
    };
  }

  const baseRatio = clampNumber(hit.poiseRatio ?? 0.35, 0.05, 2.0);
  const reactionMult = hit.reactionKind ? (REACTION_POISE_MULT[hit.reactionKind] ?? 1) : 1;
  const poiseDamage = raw * baseRatio * reactionMult;

  poiseState.poise = Math.max(0, poiseState.poise - poiseDamage);
  poiseState.sincePoiseHitMs = 0;

  if (poiseState.poise <= 0) {
    poiseState.breaksThisFight += 1;
    // Slight diminishing duration on repeated breaks in the same boss fight (floor 3.0s).
    const duration = Math.max(
      3000,
      Math.round(BASE_STAGGER_DURATION_MS - (poiseState.breaksThisFight - 1) * 350)
    );
    poiseState.staggerDurationMs = duration;
    poiseState.staggeredMs = duration;

    stats.breaksTotal += 1;
    if (hit.reactionKind) {
      stats.reactionBreaks += 1;
    }
    if (poiseState.rushTier > stats.maxRushTierBreak) {
      stats.maxRushTierBreak = poiseState.rushTier;
    }

    return {
      poiseDamage,
      broke: true,
      isStaggered: true,
      flaskRefillRatio: STAGGER_FLASK_REFILL_RATIO,
      vulnerabilityMult: STAGGER_VULNERABILITY_MULT,
      eventName: 'boss_stagger_break',
    };
  }

  return {
    poiseDamage,
    broke: false,
    isStaggered: false,
    flaskRefillRatio: 0,
    vulnerabilityMult: 1,
    eventName: null,
  };
}

/** Advance boss poise / stagger timers using pause-safe `dtMs`. */
export function tickBossPoise(poiseState: BossPoiseState, dtMs: number): void {
  if (!poiseState.active || !Number.isFinite(dtMs) || dtMs <= 0) return;

  if (poiseState.staggeredMs > 0) {
    poiseState.staggeredMs = Math.max(0, poiseState.staggeredMs - dtMs);
    if (poiseState.staggeredMs === 0) {
      // Escalate guard slightly on reset (+20% per prior break, capped at +80%).
      const guardScale = 1 + Math.min(0.8, poiseState.breaksThisFight * 0.2);
      poiseState.maxPoise = Math.max(25, Math.round(poiseState.baseMaxPoise * guardScale));
      poiseState.poise = poiseState.maxPoise;
      poiseState.recoveryMs = POST_STAGGER_RECOVERY_MS;
      poiseState.sincePoiseHitMs = 0;
    }
    return;
  }

  if (poiseState.recoveryMs > 0) {
    poiseState.recoveryMs = Math.max(0, poiseState.recoveryMs - dtMs);
    return;
  }

  poiseState.sincePoiseHitMs += dtMs;
  if (
    poiseState.sincePoiseHitMs >= POISE_REGEN_DELAY_MS &&
    poiseState.poise < poiseState.maxPoise
  ) {
    const regen = poiseState.maxPoise * POISE_REGEN_PER_SEC * (dtMs / 1000);
    poiseState.poise = Math.min(poiseState.maxPoise, poiseState.poise + regen);
  }
}

export function computeStaggerModifiers(poiseState: BossPoiseState): StaggerCombatModifiers {
  if (!poiseState.active || poiseState.maxPoise <= 0) {
    return {
      bossStunned: false,
      incomingDmgMult: 1,
      poiseRatio: 0,
      staggerRatio: 0,
      staggeredRemainingMs: 0,
      recovering: false,
    };
  }

  const bossStunned = poiseState.staggeredMs > 0;
  const poiseRatio = clampNumber(poiseState.poise / poiseState.maxPoise, 0, 1);
  const staggerRatio =
    bossStunned && poiseState.staggerDurationMs > 0
      ? clampNumber(poiseState.staggeredMs / poiseState.staggerDurationMs, 0, 1)
      : 0;

  return {
    bossStunned,
    incomingDmgMult: bossStunned ? STAGGER_VULNERABILITY_MULT : 1,
    poiseRatio,
    staggerRatio,
    staggeredRemainingMs: poiseState.staggeredMs,
    recovering: !bossStunned && poiseState.recoveryMs > 0,
  };
}

function clampNumber(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : min;
  return Math.min(max, Math.max(min, n));
}

function clampInt(value: unknown, min: number, max: number): number {
  return Math.floor(clampNumber(value, min, max));
}
