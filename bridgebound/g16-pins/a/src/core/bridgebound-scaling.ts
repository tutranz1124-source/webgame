// bridgebound/g16-pins/a/src/core/bridgebound-scaling.ts
// G145: Endless Scaling Curve, Paragon Cost Progression & TTK/TTD Cliff Auditor.
// Keeps endless stage / rushTier / heat math numerically bounded (<= 1e12, zero NaN/Infinity)
// and detects steep difficulty cliffs before tuning reaches players.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface EnemyScalingParams {
  stage: number;
  rushTier?: number;
  heat?: number;
  isBoss?: boolean;
  baseHp?: number;
  baseDmg?: number;
}

export interface ScaledEnemyStats {
  hp: number;
  damage: number;
  effectiveMultiplier: number;
  clampedAtCap: boolean;
}

export interface TtkTtdEstimate {
  stage: number;
  enemyHp: number;
  enemyDmg: number;
  ttkSeconds: number;
  ttdSeconds: number;
  status: 'ok' | 'too_spongy' | 'too_trivial' | 'one_shot_risk';
}

export interface ScalingAuditFinding {
  stage: number;
  kind: 'hp_cliff' | 'dmg_cliff' | 'overflow_clamp' | 'ttk_wall' | 'one_shot_risk';
  ratio: number;
  detail: string;
}

export interface ScalingAuditReport {
  ok: boolean;
  maxStageChecked: number;
  findings: ScalingAuditFinding[];
}

export const MAX_SAFE_SCALED_STAT = 1_000_000_000_000; // 1e12 ceiling prevents IEEE float/UI blowups.

function clampStat(raw: number): { value: number; clamped: boolean } {
  if (!Number.isFinite(raw) || raw < 1) return { value: 1, clamped: false };
  if (raw > MAX_SAFE_SCALED_STAT) return { value: MAX_SAFE_SCALED_STAT, clamped: true };
  return { value: Math.round(raw), clamped: false };
}

/**
 * Piecewise smooth endless enemy scaling:
 * - Stages 1..50: gentle polynomial ramp matching early-game expectations.
 * - Stages 51+: damped exponential growth (`1.045^late`) so pushes feel escalating without spikes.
 */
export function computeScaledEnemyStats(params: EnemyScalingParams): ScaledEnemyStats {
  const stage = Math.max(1, Math.floor(Number.isFinite(params.stage) ? params.stage : 1));
  const tier = Math.max(0, Math.floor(Number.isFinite(params.rushTier) ? (params.rushTier as number) : 0));
  const heat = Math.max(0, Math.floor(Number.isFinite(params.heat) ? (params.heat as number) : 0));
  const isBoss = Boolean(params.isBoss);
  const baseHp = Math.max(1, Number.isFinite(params.baseHp) ? (params.baseHp as number) : isBoss ? 680 : 120);
  const baseDmg = Math.max(1, Number.isFinite(params.baseDmg) ? (params.baseDmg as number) : isBoss ? 34 : 14);

  const n = stage - 1;
  const early = Math.min(49, n);
  const late = Math.max(0, n - 49);

  const earlyHpFactor = 1 + early * (isBoss ? 0.095 : 0.06) + early * early * (isBoss ? 0.0028 : 0.0018);
  const lateHpFactor = late > 0 ? Math.pow(1.045, Math.min(late, 300)) : 1;
  const tierHpFactor = 1 + tier * 0.22;
  const heatHpFactor = 1 + heat * 0.06;

  const hpMult = earlyHpFactor * lateHpFactor * tierHpFactor * heatHpFactor;
  const dmgEarlyFactor = 1 + early * (isBoss ? 0.05 : 0.036);
  const dmgLateFactor = late > 0 ? Math.pow(1.028, Math.min(late, 300)) : 1;
  const dmgMult = dmgEarlyFactor * dmgLateFactor * (1 + tier * 0.14) * (1 + heat * 0.04);

  const hpRes = clampStat(baseHp * hpMult);
  const dmgRes = clampStat(baseDmg * dmgMult);

  return {
    hp: hpRes.value,
    damage: dmgRes.value,
    effectiveMultiplier: Number(Math.min(1e9, hpMult).toFixed(2)),
    clampedAtCap: hpRes.clamped || dmgRes.clamped,
  };
}

/**
 * Convex polynomial Paragon Reliquary Seal cost curve with controlled soft cap
 * so late ranks remain meaningful without becoming unreachable.
 */
export function computeParagonUpgradeCost(currentRank: number, baseCost = 1): number {
  const rank = Math.max(0, Math.floor(Number.isFinite(currentRank) ? currentRank : 0));
  const safeBase = Math.max(1, Math.floor(Number.isFinite(baseCost) ? baseCost : 1));
  const raw = safeBase + Math.floor(rank * 0.75 + Math.pow(Math.min(rank, 40), 1.35) * 0.2);
  return Math.min(25, Math.max(safeBase, raw));
}

/** Estimate TTK (enemy lifespan) and TTD (hero survival before dodge/flasks) at a given stage. */
export function estimateEncounterPacing(params: {
  stage: number;
  isBoss?: boolean;
  rushTier?: number;
  heat?: number;
  expectedHeroDps: number;
  heroEhp: number;
  enemyAttacksPerSec?: number;
}): TtkTtdEstimate {
  const scaled = computeScaledEnemyStats({
    stage: params.stage,
    isBoss: params.isBoss,
    rushTier: params.rushTier,
    heat: params.heat,
  });
  const heroDps = Math.max(1, Number.isFinite(params.expectedHeroDps) ? params.expectedHeroDps : 1);
  const heroEhp = Math.max(1, Number.isFinite(params.heroEhp) ? params.heroEhp : 1);
  const aps = Math.max(0.2, Number.isFinite(params.enemyAttacksPerSec) ? (params.enemyAttacksPerSec as number) : 0.75);

  const ttkSeconds = Number((scaled.hp / heroDps).toFixed(2));
  const enemyDps = scaled.damage * aps;
  const ttdSeconds = Number((heroEhp / Math.max(1, enemyDps)).toFixed(2));

  const maxTtk = params.isBoss ? 65 : 6;
  const minTtk = params.isBoss ? 10 : 0.8;
  let status: TtkTtdEstimate['status'] = 'ok';
  if (ttdSeconds < 3.5) status = 'one_shot_risk';
  else if (ttkSeconds > maxTtk) status = 'too_spongy';
  else if (ttkSeconds < minTtk) status = 'too_trivial';

  return {
    stage: params.stage,
    enemyHp: scaled.hp,
    enemyDmg: scaled.damage,
    ttkSeconds,
    ttdSeconds,
    status,
  };
}

/**
 * Scan consecutive stages for sudden HP/damage jump cliffs (> maxJumpRatio) or stat clamping.
 */
export function auditScalingWindow(params: {
  maxStage?: number;
  rushTier?: number;
  heat?: number;
  isBoss?: boolean;
  maxHpJumpRatio?: number;
  maxDmgJumpRatio?: number;
} = {}): ScalingAuditReport {
  const maxStage = Math.min(500, Math.max(2, Math.floor(params.maxStage ?? 120)));
  const maxHpJump = Math.max(1.05, params.maxHpJumpRatio ?? 1.45);
  const maxDmgJump = Math.max(1.05, params.maxDmgJumpRatio ?? 1.35);
  const findings: ScalingAuditFinding[] = [];

  let prev = computeScaledEnemyStats({
    stage: 1,
    rushTier: params.rushTier,
    heat: params.heat,
    isBoss: params.isBoss,
  });

  for (let stage = 2; stage <= maxStage; stage += 1) {
    const cur = computeScaledEnemyStats({
      stage,
      rushTier: params.rushTier,
      heat: params.heat,
      isBoss: params.isBoss,
    });
    const hpRatio = cur.hp / Math.max(1, prev.hp);
    const dmgRatio = cur.damage / Math.max(1, prev.damage);

    if (cur.clampedAtCap) {
      findings.push({ stage, kind: 'overflow_clamp', ratio: hpRatio, detail: 'Stat reached 1e12 ceiling clamp.' });
      break;
    }
    if (hpRatio > maxHpJump) {
      findings.push({ stage, kind: 'hp_cliff', ratio: Number(hpRatio.toFixed(3)), detail: `HP jumped ${hpRatio.toFixed(2)}x over previous stage.` });
    }
    if (dmgRatio > maxDmgJump) {
      findings.push({ stage, kind: 'dmg_cliff', ratio: Number(dmgRatio.toFixed(3)), detail: `Damage jumped ${dmgRatio.toFixed(2)}x over previous stage.` });
    }
    prev = cur;
  }

  return { ok: findings.length === 0, maxStageChecked: maxStage, findings };
}
