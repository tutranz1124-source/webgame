// bridgebound/g16-pins/a/src/core/bridgebound-damage-pipeline.ts
// G166: Pure Ordered ARPG Damage Modifier Pipeline & Zero-Cost Explain Trace.
// Separates flat base damage, additive "increased" buckets, multiplicative "more" factors,
// crit scaling, hyperbolic armor mitigation with shred, stagger vulnerability, and hero
// debuff modifiers into explicit deterministic stages. Zero trace allocations unless `trace: true`.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface AdditiveModifier {
  readonly source: string;
  /** Fractional additive bonus (e.g., 0.15 for +15% increased). */
  readonly value: number;
}

export interface MultiplicativeModifier {
  readonly source: string;
  /** Direct multiplier (e.g., 1.35 for +35% more / stagger break, 0.85 for penalty). */
  readonly factor: number;
}

export interface DamagePipelineInput {
  baseDamage: number;
  flatBonuses?: readonly AdditiveModifier[];
  additiveIncreased?: readonly AdditiveModifier[];
  moreMultipliers?: readonly MultiplicativeModifier[];
  isCrit?: boolean;
  critMultiplier?: number;
  targetArmor?: number;
  attackerLevel?: number;
  armorShredRatio?: number;
  /** Optional direct incoming damage multiplier on target (e.g., brittle debuff 1.12..1.36). */
  targetIncomingMult?: number;
  /** Set true only for UI breakdowns / death recaps to avoid hot-tick object churn. */
  trace?: boolean;
  minDamage?: number;
  maxDamage?: number;
}

export interface DamageTraceStep {
  readonly stage: string;
  readonly valueAfter: number;
  readonly detail: string;
}

export interface DamagePipelineResult {
  finalDamage: number;
  baseTotal: number;
  increasedSum: number;
  moreProduct: number;
  critApplied: boolean;
  armorDrRatio: number;
  clamped: boolean;
  steps: DamageTraceStep[];
}

export const PIPELINE_ARMOR_K = 12;
export const PIPELINE_MAX_ARMOR_DR = 0.85;
export const PIPELINE_MAX_CRIT_MULT = 4.0;
export const PIPELINE_MAX_DAMAGE = 1_000_000_000;

function finiteOr(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

/**
 * Evaluate a single combat hit through ordered modifier buckets.
 * Produces identical `finalDamage` whether `trace` is true or false.
 */
export function evaluateDamagePipeline(input: DamagePipelineInput): DamagePipelineResult {
  const trace = Boolean(input.trace);
  const steps: DamageTraceStep[] = [];

  // 1. Flat Base Bucket
  let baseTotal = Math.max(0, finiteOr(input.baseDamage, 0));
  if (input.flatBonuses) {
    for (let i = 0; i < input.flatBonuses.length; i += 1) {
      baseTotal += finiteOr(input.flatBonuses[i].value, 0);
    }
  }
  baseTotal = Math.max(0, baseTotal);
  if (trace) {
    steps.push({ stage: 'base', valueAfter: Number(baseTotal.toFixed(2)), detail: `Flat base (${input.flatBonuses?.length ?? 0} bonuses)` });
  }

  // 2. Additive "Increased" Bucket (floored at -90% so total stays positive)
  let increasedSum = 0;
  if (input.additiveIncreased) {
    for (let i = 0; i < input.additiveIncreased.length; i += 1) {
      increasedSum += finiteOr(input.additiveIncreased[i].value, 0);
    }
  }
  const incFactor = Math.max(0.1, 1 + increasedSum);
  let running = baseTotal * incFactor;
  if (trace) {
    steps.push({
      stage: 'increased',
      valueAfter: Number(running.toFixed(2)),
      detail: `x${incFactor.toFixed(3)} (sum ${(increasedSum * 100).toFixed(1)}%)`,
    });
  }

  // 3. Multiplicative "More" Bucket (reactions, catalysts, stagger, Well-Rested Vigor)
  let moreProduct = 1;
  if (input.moreMultipliers) {
    for (let i = 0; i < input.moreMultipliers.length; i += 1) {
      const m = Math.max(0.1, Math.min(10, finiteOr(input.moreMultipliers[i].factor, 1)));
      moreProduct *= m;
      running *= m;
      if (trace) {
        steps.push({
          stage: `more:${input.moreMultipliers[i].source}`,
          valueAfter: Number(running.toFixed(2)),
          detail: `x${m.toFixed(3)}`,
        });
      }
    }
  }

  // 4. Critical Strike Scaling
  const critApplied = Boolean(input.isCrit);
  if (critApplied) {
    const critMult = Math.max(1, Math.min(PIPELINE_MAX_CRIT_MULT, finiteOr(input.critMultiplier, 1.5)));
    running *= critMult;
    if (trace) {
      steps.push({
        stage: 'crit',
        valueAfter: Number(running.toFixed(2)),
        detail: `x${critMult.toFixed(2)}`,
      });
    }
  }

  // 5. Target Armor Mitigation (hyperbolic curve with shred) & Incoming Multiplier
  const armor = Math.max(0, finiteOr(input.targetArmor, 0));
  const shred = Math.min(0.9, Math.max(0, finiteOr(input.armorShredRatio, 0)));
  const level = Math.max(1, finiteOr(input.attackerLevel, 1));
  const effArmor = armor * (1 - shred);
  const armorDrRatio = effArmor > 0
    ? Math.min(PIPELINE_MAX_ARMOR_DR, effArmor / (effArmor + PIPELINE_ARMOR_K * level))
    : 0;
  running *= 1 - armorDrRatio;

  const incomingMult = Math.max(0.1, Math.min(5, finiteOr(input.targetIncomingMult, 1)));
  running *= incomingMult;
  if (trace) {
    steps.push({
      stage: 'defense',
      valueAfter: Number(running.toFixed(2)),
      detail: `Armor DR ${(armorDrRatio * 100).toFixed(1)}% (shred ${(shred * 100).toFixed(0)}%), incoming x${incomingMult.toFixed(2)}`,
    });
  }

  // 6. Terminal Integer Floor & Bounds Clamp
  const minDmg = Math.max(0, Math.floor(finiteOr(input.minDamage, 1)));
  const maxDmg = Math.max(minDmg, Math.floor(finiteOr(input.maxDamage, PIPELINE_MAX_DAMAGE)));
  let finalDamage = Math.floor(running);
  let clamped = false;
  if (baseTotal <= 0) {
    finalDamage = 0;
  } else if (finalDamage < minDmg) {
    finalDamage = minDmg;
    clamped = true;
  } else if (finalDamage > maxDmg) {
    finalDamage = maxDmg;
    clamped = true;
  }

  if (trace) {
    steps.push({
      stage: 'final',
      valueAfter: finalDamage,
      detail: clamped ? 'Clamped to bounds' : 'Rounded down',
    });
  }

  return {
    finalDamage,
    baseTotal: Number(baseTotal.toFixed(2)),
    increasedSum: Number(increasedSum.toFixed(4)),
    moreProduct: Number(moreProduct.toFixed(4)),
    critApplied,
    armorDrRatio: Number(armorDrRatio.toFixed(4)),
    clamped,
    steps,
  };
}
