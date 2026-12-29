// bridgebound/g16-pins/a/src/core/bridgebound-ehp.ts
// G123: Effective HP (EHP), Diminishing-Returns Armor Analysis & Economy Invariant Validator.
// Design reference:
// - Standard ARPG mitigation model: DR = armor / (armor + K * level), EHP = HP / (1 - DR)
//   (apparent DR% tapers, while marginal EHP gained per point of armor stays linear!).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface HeroDefenseStats {
  hp: number;
  maxHp: number;
  armor: number;
  level: number;
  /** Optional active resistance mitigation [0..0.75]. */
  resistance?: number;
  /** Incoming damage multiplier from debuffs such as `brittle` (default 1.0). */
  incomingDmgMult?: number;
  /** Active DoT HP-ratio per second (e.g., `scorch` debuff, default 0). */
  dotDpsRatio?: number;
  /** Flat armor shred ratio applied by enemies (default 0). */
  armorShredRatio?: number;
}

export interface EhpReadout {
  armorDrRatio: number;
  totalMitigationRatio: number;
  ehp: number;
  currentEhp: number;
  /** Marginal EHP gained per +10 armor vs +10% max HP (guides player build choices). */
  marginalEhpPer10Armor: number;
  marginalEhpPer10PctHp: number;
  recommendedStat: 'hp' | 'armor' | 'balanced';
  /** Estimated seconds until non-lethal/lethal DoT drains current HP (null if no active DoT). */
  dotSurvivalSeconds: number | null;
}

export interface EconomyInvariantReport {
  ok: boolean;
  issues: string[];
}

export const ARMOR_CURVE_K = 12;
export const MAX_ARMOR_DR = 0.85;
export const MAX_RESIST_DR = 0.75;

/** Standard ARPG hyperbolic armor curve (`armor / (armor + K * level)`). */
export function computeArmorMitigation(armor: number, level: number, armorShredRatio = 0): number {
  const safeLevel = Math.max(1, Number.isFinite(level) ? level : 1);
  const shred = Math.min(0.9, Math.max(0, Number.isFinite(armorShredRatio) ? armorShredRatio : 0));
  const effArmor = Math.max(0, (Number.isFinite(armor) ? armor : 0) * (1 - shred));
  if (effArmor <= 0) return 0;
  return Math.min(MAX_ARMOR_DR, effArmor / (effArmor + ARMOR_CURVE_K * safeLevel));
}

/**
 * Compute full hero Effective HP readout including debuffs, DoT survival horizon,
 * and marginal build-efficiency recommendation (HP vs Armor).
 */
export function computeHeroEhp(stats: HeroDefenseStats): EhpReadout {
  const maxHp = Math.max(1, Number.isFinite(stats.maxHp) ? stats.maxHp : 1);
  const hp = Math.min(maxHp, Math.max(0, Number.isFinite(stats.hp) ? stats.hp : maxHp));
  const resist = Math.min(MAX_RESIST_DR, Math.max(0, Number.isFinite(stats.resistance) ? (stats.resistance as number) : 0));
  const incomingMult = Math.max(0.25, Number.isFinite(stats.incomingDmgMult) ? (stats.incomingDmgMult as number) : 1);

  const armorDr = computeArmorMitigation(stats.armor, stats.level, stats.armorShredRatio ?? 0);
  const passThrough = (1 - armorDr) * (1 - resist) * incomingMult;
  const safePassThrough = Math.max(0.05, passThrough);

  const totalMitigationRatio = Math.min(0.95, Math.max(0, 1 - safePassThrough));
  const ehp = maxHp / safePassThrough;
  const currentEhp = hp / safePassThrough;

  // Marginal comparison: +10 Armor vs +10% Max HP
  const armorDrPlus10 = computeArmorMitigation(stats.armor + 10, stats.level, stats.armorShredRatio ?? 0);
  const ehpPlus10Armor = maxHp / Math.max(0.05, (1 - armorDrPlus10) * (1 - resist) * incomingMult);
  const marginalEhpPer10Armor = ehpPlus10Armor - ehp;
  const marginalEhpPer10PctHp = ehp * 0.1;

  let recommendedStat: 'hp' | 'armor' | 'balanced' = 'balanced';
  if (marginalEhpPer10Armor > marginalEhpPer10PctHp * 1.15) recommendedStat = 'armor';
  else if (marginalEhpPer10PctHp > marginalEhpPer10Armor * 1.15) recommendedStat = 'hp';

  const dotRatio = Math.max(0, Number.isFinite(stats.dotDpsRatio) ? (stats.dotDpsRatio as number) : 0);
  const dotSurvivalSeconds = dotRatio > 0 ? Number((hp / (maxHp * dotRatio)).toFixed(1)) : null;

  return {
    armorDrRatio: Number(armorDr.toFixed(4)),
    totalMitigationRatio: Number(totalMitigationRatio.toFixed(4)),
    ehp: Math.round(ehp),
    currentEhp: Math.round(currentEhp),
    marginalEhpPer10Armor: Math.round(marginalEhpPer10Armor),
    marginalEhpPer10PctHp: Math.round(marginalEhpPer10PctHp),
    recommendedStat,
    dotSurvivalSeconds,
  };
}

/** Convert a raw flask heal amount into Effective HP restored under current mitigation. */
export function computeFlaskHealEhp(rawHealHp: number, readout: EhpReadout): number {
  const heal = Math.max(0, Number.isFinite(rawHealHp) ? rawHealHp : 0);
  const passThrough = Math.max(0.05, 1 - readout.totalMitigationRatio);
  return Math.round(heal / passThrough);
}

/**
 * Validate cross-system progression & economy invariants before saving or displaying summaries.
 * Confirms `seals.upgrades.length === seals.spent`, non-negative currencies, and finite caps.
 */
export function validateEconomyInvariants(snapshot: {
  seals?: { earned?: number; spent?: number; upgrades?: unknown[] };
  gold?: number;
  materials?: number;
  rushTier?: number;
  freeWaygateRerolls?: number;
}): EconomyInvariantReport {
  const issues: string[] = [];

  if (snapshot.seals) {
    const earned = snapshot.seals.earned ?? 0;
    const spent = snapshot.seals.spent ?? 0;
    const upgrades = Array.isArray(snapshot.seals.upgrades) ? snapshot.seals.upgrades : [];
    if (!Number.isFinite(earned) || earned < 0) issues.push('seals.earned must be non-negative finite');
    if (!Number.isFinite(spent) || spent < 0) issues.push('seals.spent must be non-negative finite');
    if (spent > earned) issues.push(`seals.spent (${spent}) exceeds seals.earned (${earned})`);
    if (upgrades.length !== spent) {
      issues.push(`seals.upgrades.length (${upgrades.length}) !== seals.spent (${spent})`);
    }
  }

  if (snapshot.gold !== undefined && (!Number.isFinite(snapshot.gold) || snapshot.gold < 0)) {
    issues.push('gold must be non-negative finite');
  }
  if (snapshot.materials !== undefined && (!Number.isFinite(snapshot.materials) || snapshot.materials < 0)) {
    issues.push('materials must be non-negative finite');
  }
  if (snapshot.rushTier !== undefined && (!Number.isInteger(snapshot.rushTier) || snapshot.rushTier < 0)) {
    issues.push('rushTier must be a non-negative integer');
  }
  if (
    snapshot.freeWaygateRerolls !== undefined &&
    (!Number.isInteger(snapshot.freeWaygateRerolls) || snapshot.freeWaygateRerolls < 0)
  ) {
    issues.push('freeWaygateRerolls must be a non-negative integer');
  }

  return { ok: issues.length === 0, issues };
}
