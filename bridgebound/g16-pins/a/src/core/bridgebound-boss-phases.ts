// bridgebound/g16-pins/a/src/core/bridgebound-boss-phases.ts
// G207: Deterministic 7-Boss Enrage Pressure & Stagger-Window Pacing Core.
// Complements G131 choreography and G105B poise breaks with a pause-safe enrage
// timer, DPS-check pressure ramp, and soft enrage escalation (no instant wipe).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface BossEnrageState {
  active: boolean;
  bossId: number;
  elapsedMs: number;
  enrageAtMs: number;
  enraged: boolean;
  /** Enrage damage ramp multiplier [1.0..2.25] after enrageAtMs. */
  damageMult: number;
  /** Enrage speed multiplier [1.0..1.45] after enrageAtMs. */
  speedMult: number;
  /** Optional bonus poise resistance when enraged (prevents trivializing phase pressure). */
  poiseResistMult: number;
}

export interface BossEnrageHudSnapshot {
  active: boolean;
  enraged: boolean;
  remainingMs: number;
  progressRatio: number;
  damageMult: number;
  speedMult: number;
  urgency: 'calm' | 'warning' | 'enraged';
}

export const DEFAULT_BOSS_ENRAGE_MS = 90_000;
export const MAX_ENRAGE_DAMAGE_MULT = 2.25;
export const MAX_ENRAGE_SPEED_MULT = 1.45;

export function createBossEnrageState(params: {
  bossId?: number;
  enrageAtMs?: number;
  rushTier?: number;
  heat?: number;
} = {}): BossEnrageState {
  const tier = Math.max(0, Math.floor(Number.isFinite(params.rushTier) ? (params.rushTier as number) : 0));
  const heat = Math.max(0, Math.floor(Number.isFinite(params.heat) ? (params.heat as number) : 0));
  const baseLimit = Math.max(25_000, Number.isFinite(params.enrageAtMs) ? (params.enrageAtMs as number) : DEFAULT_BOSS_ENRAGE_MS);
  const tierReduction = Math.min(0.3, tier * 0.025 + heat * 0.015);
  const enrageAtMs = Math.max(20_000, Math.round(baseLimit * (1 - tierReduction)));

  return {
    active: true,
    bossId: Number.isInteger(params.bossId) ? (params.bossId as number) : 0,
    elapsedMs: 0,
    enrageAtMs,
    enraged: false,
    damageMult: 1.0,
    speedMult: 1.0,
    poiseResistMult: 1.0,
  };
}

/** Advance enrage timer strictly via pause-safe `dtMs` inside `!paused` simulation updates. */
export function tickBossEnrage(
  state: BossEnrageState,
  dtMs: number,
  options?: { paused?: boolean; bossStaggered?: boolean }
): BossEnrageState {
  if (!state.active || options?.paused || !Number.isFinite(dtMs) || dtMs <= 0) {
    return state;
  }

  // Staggered bosses pause enrage accumulation briefly as a reward for breaking poise.
  const rate = options?.bossStaggered ? 0.25 : 1.0;
  state.elapsedMs += dtMs * rate;

  if (state.elapsedMs >= state.enrageAtMs) {
    state.enraged = true;
    const overSec = (state.elapsedMs - state.enrageAtMs) / 1000;
    state.damageMult = Number(Math.min(MAX_ENRAGE_DAMAGE_MULT, 1.2 + overSec * 0.025).toFixed(3));
    state.speedMult = Number(Math.min(MAX_ENRAGE_SPEED_MULT, 1.12 + overSec * 0.01).toFixed(3));
    state.poiseResistMult = 1.2;
  }
  return state;
}

export function getBossEnrageSnapshot(state: BossEnrageState): BossEnrageHudSnapshot {
  if (!state.active) {
    return {
      active: false,
      enraged: false,
      remainingMs: 0,
      progressRatio: 0,
      damageMult: 1,
      speedMult: 1,
      urgency: 'calm',
    };
  }
  const remainingMs = Math.max(0, Math.round(state.enrageAtMs - state.elapsedMs));
  const progressRatio = Math.min(1, Math.max(0, state.elapsedMs / Math.max(1, state.enrageAtMs)));
  const urgency: BossEnrageHudSnapshot['urgency'] = state.enraged
    ? 'enraged'
    : remainingMs <= 15_000
      ? 'warning'
      : 'calm';

  return {
    active: true,
    enraged: state.enraged,
    remainingMs,
    progressRatio: Number(progressRatio.toFixed(3)),
    damageMult: state.damageMult,
    speedMult: state.speedMult,
    urgency,
  };
}
