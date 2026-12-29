// bridgebound/g16-pins/a/src/core/bridgebound-director.ts
// G126: Deterministic Combat Director — Attack Token Queue, Phase-Gate Damage Clamping,
// and Credit-Budget Wave Spawner.
// Design references:
// - id Software GDC 2018 ("Embracing Push Forward Combat in DOOM", Loudy & Campbell): attack tokens.
// - dev.to (Dec 2026) "Why AI-Coded Games Still Feel Broken": maxTokens + minStaggerMs >= 340ms
//   + lease release + HP phase-gate clamping (prevents skipping Phase 2 or boss-heal bugs).
// - Risk of Rain 2 Combat Director: continuous credit accumulation spent on weighted spawn tiers.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type DirectorEnemyTier = 'skirmisher' | 'flanker' | 'brute' | 'hexcaster' | 'elite';

export interface DirectorSpawnArchetype {
  readonly id: DirectorEnemyTier;
  readonly creditCost: number;
  readonly weight: number;
  readonly minStage: number;
}

export interface ActiveAttackToken {
  enemyId: number;
  remainingLeaseMs: number;
  grantedAtMs: number;
}

export interface DirectorConfig {
  maxAttackTokens: number;
  minStaggerMs: number;
  tokenLeaseMs: number;
  maxActiveEnemies: number;
  creditIncomePerSec: number;
  maxCreditBank: number;
}

export interface DirectorState {
  config: DirectorConfig;
  clockMs: number;
  staggerCooldownMs: number;
  activeTokens: ActiveAttackToken[];
  credits: number;
  waveSpawnCooldownMs: number;
  rngState: number;
  totalTokensGranted: number;
  totalSpawnsIssued: number;
  totalPhaseClamps: number;
}

export interface PhaseGateResult {
  appliedDamage: number;
  nextHp: number;
  previousPhase: 1 | 2 | 3;
  nextPhase: 1 | 2 | 3;
  transitioned: boolean;
  clamped: boolean;
  neverHealed: boolean;
}

export interface SpawnWaveResult {
  spawned: DirectorEnemyTier[];
  creditsSpent: number;
  remainingCredits: number;
}

export const DIRECTOR_SAVE_EVENTS = ['director_phase_gate_triggered'] as const;

export const MIN_ATTACK_STAGGER_MS = 340;
export const DEFAULT_MAX_ATTACK_TOKENS = 2;
export const DEFAULT_TOKEN_LEASE_MS = 2400;

export const DIRECTOR_ARCHETYPES: readonly DirectorSpawnArchetype[] = [
  { id: 'skirmisher', creditCost: 10, weight: 40, minStage: 1 },
  { id: 'flanker', creditCost: 14, weight: 28, minStage: 2 },
  { id: 'brute', creditCost: 24, weight: 18, minStage: 4 },
  { id: 'hexcaster', creditCost: 26, weight: 14, minStage: 5 },
  { id: 'elite', creditCost: 42, weight: 10, minStage: 8 },
] as const;

/** Seed mixer (FNV-1a -> unsigned 32-bit state) for reproducible wave generation. */
function seedToUint32(seed: string | number): number {
  const s = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 0x6d2b79f5 : h >>> 0;
}

function nextMulberry32(state: DirectorState): number {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state.rngState ^ (state.rngState >>> 15), 1 | state.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Create a Combat Director configured cleanly from `rushTier` and active `heat`.
 * Keeps `minStaggerMs >= 340` as a readability fairness floor so enemies do not stack hits.
 */
export function createDirectorState(params: {
  seed?: string | number;
  rushTier?: number;
  heat?: number;
  bossFrenzy?: boolean;
  initialBurstCredits?: number;
} = {}): DirectorState {
  const tier = Math.max(0, Math.floor(Number.isFinite(params.rushTier) ? (params.rushTier as number) : 0));
  const heat = Math.max(0, Math.floor(Number.isFinite(params.heat) ? (params.heat as number) : 0));
  const maxAttackTokens = Math.min(4, DEFAULT_MAX_ATTACK_TOKENS + (tier >= 3 || params.bossFrenzy ? 1 : 0));
  const minStaggerMs = Math.max(MIN_ATTACK_STAGGER_MS, params.bossFrenzy ? 340 : 420 - Math.min(60, tier * 10));
  const creditIncomePerSec = Number((6 + tier * 1.4 + heat * 0.7).toFixed(2));
  const maxCreditBank = Math.round(60 + tier * 18 + heat * 8);

  return {
    config: {
      maxAttackTokens,
      minStaggerMs,
      tokenLeaseMs: DEFAULT_TOKEN_LEASE_MS,
      maxActiveEnemies: Math.min(12, 6 + Math.floor(tier / 2)),
      creditIncomePerSec,
      maxCreditBank,
    },
    clockMs: 0,
    staggerCooldownMs: 0,
    activeTokens: [],
    credits: Math.min(maxCreditBank, Math.max(0, params.initialBurstCredits ?? 24)),
    waveSpawnCooldownMs: 0,
    rngState: seedToUint32(params.seed ?? 'g126-director'),
    totalTokensGranted: 0,
    totalSpawnsIssued: 0,
    totalPhaseClamps: 0,
  };
}

/** Advance attack token leases, stagger gap, and credit income via pause-safe `dtMs`. */
export function tickDirector(state: DirectorState, dtMs: number): number {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return 0;
  state.clockMs += dtMs;

  if (state.staggerCooldownMs > 0) {
    state.staggerCooldownMs = Math.max(0, state.staggerCooldownMs - dtMs);
  }
  if (state.waveSpawnCooldownMs > 0) {
    state.waveSpawnCooldownMs = Math.max(0, state.waveSpawnCooldownMs - dtMs);
  }

  let expiredCount = 0;
  for (let i = state.activeTokens.length - 1; i >= 0; i -= 1) {
    state.activeTokens[i].remainingLeaseMs -= dtMs;
    if (state.activeTokens[i].remainingLeaseMs <= 0) {
      state.activeTokens.splice(i, 1);
      expiredCount += 1;
    }
  }

  const gain = state.config.creditIncomePerSec * (dtMs / 1000);
  state.credits = Math.min(state.config.maxCreditBank, state.credits + gain);
  return expiredCount;
}

/**
 * Request an attack token for `enemyId`.
 * Enemies denied a token should circle/orbit cleanly to maintain tension without hit overlap.
 */
export function requestAttackToken(state: DirectorState, enemyId: number): boolean {
  if (!Number.isInteger(enemyId)) return false;
  if (state.activeTokens.some((t) => t.enemyId === enemyId)) return true;
  if (state.staggerCooldownMs > 0) return false;
  if (state.activeTokens.length >= state.config.maxAttackTokens) return false;

  state.activeTokens.push({
    enemyId,
    remainingLeaseMs: state.config.tokenLeaseMs,
    grantedAtMs: state.clockMs,
  });
  state.staggerCooldownMs = state.config.minStaggerMs;
  state.totalTokensGranted += 1;
  return true;
}

/** Release an enemy's token immediately on attack finish, stagger, interrupt, or death. */
export function releaseAttackToken(state: DirectorState, enemyId: number): boolean {
  const idx = state.activeTokens.findIndex((t) => t.enemyId === enemyId);
  if (idx === -1) return false;
  state.activeTokens.splice(idx, 1);
  return true;
}

/** Release all active tokens (e.g., boss transition, player death, retreat, or zone reset). */
export function resetDirectorTokens(state: DirectorState): void {
  state.activeTokens.length = 0;
  state.staggerCooldownMs = 0;
}

/**
 * Deterministic credit-budget wave spawner (bounded by `maxActiveEnemies`).
 * Returns archetype IDs to instantiate without allocating random globals.
 */
export function spendDirectorCredits(
  state: DirectorState,
  params: { stage: number; activeEnemyCount: number; maxPerWave?: number }
): SpawnWaveResult {
  const empty: SpawnWaveResult = { spawned: [], creditsSpent: 0, remainingCredits: state.credits };
  if (state.waveSpawnCooldownMs > 0) return empty;
  const stage = Math.max(1, Math.floor(params.stage));
  const freeSlots = Math.max(0, state.config.maxActiveEnemies - Math.max(0, Math.floor(params.activeEnemyCount)));
  if (freeSlots === 0) return empty;

  const eligible = DIRECTOR_ARCHETYPES.filter((a) => a.minStage <= stage);
  if (eligible.length === 0) return empty;
  const minCost = eligible[0].creditCost;
  if (state.credits < minCost) return empty;

  const waveCap = Math.min(freeSlots, Math.max(1, Math.floor(params.maxPerWave ?? 3)));
  const spawned: DirectorEnemyTier[] = [];
  let creditsSpent = 0;

  while (spawned.length < waveCap) {
    const affordable = eligible.filter((a) => a.creditCost <= state.credits);
    if (affordable.length === 0) break;

    let totalWeight = 0;
    for (const a of affordable) totalWeight += a.weight;
    let roll = nextMulberry32(state) * totalWeight;
    let picked = affordable[affordable.length - 1];
    for (const a of affordable) {
      roll -= a.weight;
      if (roll <= 0) {
        picked = a;
        break;
      }
    }

    state.credits -= picked.creditCost;
    creditsSpent += picked.creditCost;
    spawned.push(picked.id);
    state.totalSpawnsIssued += 1;
  }

  if (spawned.length > 0) {
    state.waveSpawnCooldownMs = 1800;
  }

  return {
    spawned,
    creditsSpent,
    remainingCredits: Number(state.credits.toFixed(2)),
  };
}

/**
 * Clamp boss damage at HP phase gates (e.g., Phase 2 @ 60%, Phase 3 @ 30% or 45% for Ravager)
 * so heavy burst hits cannot skip a phase transition or accidentally raise boss HP.
 */
export function clampPhaseGateDamage(params: {
  currentHp: number;
  maxHp: number;
  rawDamage: number;
  currentPhase: 1 | 2 | 3;
  phase2Ratio?: number;
  phase3Ratio?: number;
}): PhaseGateResult {
  const maxHp = Math.max(1, Number.isFinite(params.maxHp) ? Math.floor(params.maxHp) : 1);
  const currentHp = Math.min(maxHp, Math.max(0, Number.isFinite(params.currentHp) ? Math.floor(params.currentHp) : 0));
  const rawDamage = Math.max(0, Number.isFinite(params.rawDamage) ? Math.floor(params.rawDamage) : 0);
  const p2Ratio = Math.min(0.9, Math.max(0.2, params.phase2Ratio ?? 0.6));
  const p3Ratio = Math.min(p2Ratio - 0.05, Math.max(0.05, params.phase3Ratio ?? 0.3));

  const p2GateHp = Math.max(1, Math.ceil(maxHp * p2Ratio));
  const p3GateHp = Math.max(1, Math.ceil(maxHp * p3Ratio));

  let appliedDamage = Math.min(currentHp, rawDamage);
  let nextHp = currentHp - appliedDamage;
  let nextPhase: 1 | 2 | 3 = params.currentPhase;
  let clamped = false;
  let transitioned = false;

  if (params.currentPhase === 1 && currentHp > p2GateHp && nextHp <= p2GateHp) {
    if (nextHp < p2GateHp) {
      nextHp = p2GateHp;
      appliedDamage = currentHp - nextHp;
      clamped = true;
    }
    nextPhase = 2;
    transitioned = true;
  } else if (params.currentPhase === 2 && currentHp > p3GateHp && nextHp <= p3GateHp) {
    if (nextHp < p3GateHp) {
      nextHp = p3GateHp;
      appliedDamage = currentHp - nextHp;
      clamped = true;
    }
    nextPhase = 3;
    transitioned = true;
  }

  // Hard invariant: damage resolution never raises boss HP.
  const safeNextHp = Math.min(currentHp, Math.max(0, nextHp));
  return {
    appliedDamage: currentHp - safeNextHp,
    nextHp: safeNextHp,
    previousPhase: params.currentPhase,
    nextPhase,
    transitioned,
    clamped,
    neverHealed: safeNextHp <= currentHp,
  };
}

export function getDirectorSnapshot(state: DirectorState) {
  return {
    activeTokens: state.activeTokens.length,
    maxTokens: state.config.maxAttackTokens,
    staggerCooldownMs: Math.round(state.staggerCooldownMs),
    credits: Number(state.credits.toFixed(1)),
    maxCreditBank: state.config.maxCreditBank,
    totalTokensGranted: state.totalTokensGranted,
    totalSpawnsIssued: state.totalSpawnsIssued,
  };
}
