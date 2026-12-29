// bridgebound/g16-pins/a/src/core/bridgebound-affixes.ts
// G105A: Realm-weighted elite/boss affixes, pause-safe hero debuffs, and live flask cleanse.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type BridgeRealm = 'citadel' | 'frost' | 'hollow';

export type EliteAffixId =
  | 'cinderbound'
  | 'bulwark'
  | 'brittlechill'
  | 'hexveil'
  | 'leeching';

export type HeroDebuffId = 'scorch' | 'brittle' | 'hexed';

export interface EliteAffixDef {
  readonly id: EliteAffixId;
  readonly label: string;
  readonly shortTag: string;
  readonly primaryRealm: BridgeRealm;
  readonly hpMult: number;
  readonly dmgMult: number;
  readonly armorBonus: number;
  readonly lifestealRatio: number;
  readonly appliesDebuff: HeroDebuffId | null;
  readonly debuffChance: number;
  readonly debuffDurationMs: number;
  readonly accentHex: string;
}

export interface HeroDebuffDef {
  readonly id: HeroDebuffId;
  readonly label: string;
  readonly maxStacks: number;
  readonly baseDurationMs: number;
  /** Fraction of max HP dealt per second per stack (scorch). */
  readonly dotMaxHpPerSec: number;
  /** Extra incoming damage multiplier per stack (brittle). */
  readonly incomingDmgMultPerStack: number;
  /** Flask charge gain penalty per stack (hexed). */
  readonly flaskChargePenaltyPerStack: number;
  readonly accentHex: string;
}

export interface ActiveHeroDebuff {
  id: HeroDebuffId;
  stacks: number;
  remainingMs: number;
}

export interface AffixCheckpointState {
  /** Active debuffs on the hero (pause-safe remainingMs). */
  debuffs: ActiveHeroDebuff[];
  /** Remaining cleanse immunity window in ms (ticked via dtMs). */
  immunityMs: number;
  /** Lifetime stat counters (compact, optional sibling checkpoint payload). */
  cleansedTotal: number;
  affixedSlain: number;
}

export interface ActiveEncounterAffixes {
  realm: BridgeRealm;
  rushTier: number;
  affixes: EliteAffixId[];
  hpMult: number;
  dmgMult: number;
  armorBonus: number;
  lifestealRatio: number;
}

export interface HeroDebuffEffects {
  dotDpsRatio: number;
  incomingDmgMult: number;
  flaskChargeMult: number;
  activeCount: number;
  immune: boolean;
}

export interface CleanseResult {
  cleansed: boolean;
  removedCount: number;
  removedIds: HeroDebuffId[];
  immunityGrantedMs: number;
  eventName: 'flask_cleanse_triggered' | null;
}

export const AFFIX_SAVE_EVENTS = [
  'flask_cleanse_triggered',
  'affix_elite_slain',
] as const;

export const CLEANSE_IMMUNITY_MS = 2500;

export const ELITE_AFFIX_DEFS: Readonly<Record<EliteAffixId, EliteAffixDef>> = {
  cinderbound: {
    id: 'cinderbound',
    label: 'Cinderbound',
    shortTag: 'CIND',
    primaryRealm: 'citadel',
    hpMult: 1.12,
    dmgMult: 1.1,
    armorBonus: 0,
    lifestealRatio: 0,
    appliesDebuff: 'scorch',
    debuffChance: 0.45,
    debuffDurationMs: 5000,
    accentHex: '#ff7a3d',
  },
  bulwark: {
    id: 'bulwark',
    label: 'Bulwark',
    shortTag: 'BULW',
    primaryRealm: 'citadel',
    hpMult: 1.28,
    dmgMult: 1.0,
    armorBonus: 0.18,
    lifestealRatio: 0,
    appliesDebuff: null,
    debuffChance: 0,
    debuffDurationMs: 0,
    accentHex: '#d8b46a',
  },
  brittlechill: {
    id: 'brittlechill',
    label: 'Brittlechill',
    shortTag: 'BRIT',
    primaryRealm: 'frost',
    hpMult: 1.1,
    dmgMult: 1.06,
    armorBonus: 0.05,
    lifestealRatio: 0,
    appliesDebuff: 'brittle',
    debuffChance: 0.5,
    debuffDurationMs: 5500,
    accentHex: '#7fd4ff',
  },
  hexveil: {
    id: 'hexveil',
    label: 'Hexveil',
    shortTag: 'HEXV',
    primaryRealm: 'hollow',
    hpMult: 1.14,
    dmgMult: 1.08,
    armorBonus: 0,
    lifestealRatio: 0,
    appliesDebuff: 'hexed',
    debuffChance: 0.48,
    debuffDurationMs: 6000,
    accentHex: '#b784ff',
  },
  leeching: {
    id: 'leeching',
    label: 'Leeching',
    shortTag: 'LEEC',
    primaryRealm: 'hollow',
    hpMult: 1.15,
    dmgMult: 1.08,
    armorBonus: 0,
    lifestealRatio: 0.16,
    appliesDebuff: null,
    debuffChance: 0,
    debuffDurationMs: 0,
    accentHex: '#e6496b',
  },
} as const;

export const HERO_DEBUFF_DEFS: Readonly<Record<HeroDebuffId, HeroDebuffDef>> = {
  scorch: {
    id: 'scorch',
    label: 'Scorch',
    maxStacks: 3,
    baseDurationMs: 5000,
    dotMaxHpPerSec: 0.014,
    incomingDmgMultPerStack: 0,
    flaskChargePenaltyPerStack: 0,
    accentHex: '#ff7a3d',
  },
  brittle: {
    id: 'brittle',
    label: 'Brittle',
    maxStacks: 3,
    baseDurationMs: 5500,
    dotMaxHpPerSec: 0,
    incomingDmgMultPerStack: 0.12,
    flaskChargePenaltyPerStack: 0,
    accentHex: '#7fd4ff',
  },
  hexed: {
    id: 'hexed',
    label: 'Hexed',
    maxStacks: 2,
    baseDurationMs: 6000,
    dotMaxHpPerSec: 0,
    incomingDmgMultPerStack: 0,
    flaskChargePenaltyPerStack: 0.22,
    accentHex: '#b784ff',
  },
} as const;

const REALM_WEIGHTED_POOLS: Readonly<Record<BridgeRealm, readonly EliteAffixId[]>> = {
  citadel: ['cinderbound', 'cinderbound', 'bulwark', 'bulwark', 'leeching'],
  frost: ['brittlechill', 'brittlechill', 'brittlechill', 'bulwark', 'hexveil'],
  hollow: ['hexveil', 'hexveil', 'leeching', 'leeching', 'cinderbound'],
};

const VALID_DEBUFF_IDS: ReadonlySet<string> = new Set(['scorch', 'brittle', 'hexed']);

/** Deterministic 32-bit FNV-1a mix for reproducible affix rolls. */
function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createDefaultAffixState(): AffixCheckpointState {
  return {
    debuffs: [],
    immunityMs: 0,
    cleansedTotal: 0,
    affixedSlain: 0,
  };
}

/** Backward-compatible checkpoint hydration (safe on legacy saves without `affixState`). */
export function hydrateAffixState(raw: unknown): AffixCheckpointState {
  const base = createDefaultAffixState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.debuffs)) {
    const seen = new Set<HeroDebuffId>();
    for (const entry of obj.debuffs) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      const id = typeof e.id === 'string' && VALID_DEBUFF_IDS.has(e.id)
        ? (e.id as HeroDebuffId)
        : null;
      if (!id || seen.has(id)) continue;
      const def = HERO_DEBUFF_DEFS[id];
      const stacks = clampInt(e.stacks, 1, def.maxStacks);
      const remainingMs = clampNumber(e.remainingMs, 0, def.baseDurationMs * 2);
      if (remainingMs > 0) {
        seen.add(id);
        base.debuffs.push({ id, stacks, remainingMs });
      }
    }
  }

  base.immunityMs = clampNumber(obj.immunityMs, 0, CLEANSE_IMMUNITY_MS * 2);
  base.cleansedTotal = clampInt(obj.cleansedTotal, 0, 1_000_000);
  base.affixedSlain = clampInt(obj.affixedSlain, 0, 1_000_000);
  return base;
}

/** Compact serialization (~60-150 B) for optional sibling checkpoint storage. */
export function serializeAffixState(state: AffixCheckpointState): AffixCheckpointState {
  return {
    debuffs: state.debuffs
      .filter((d) => d.remainingMs > 0 && d.stacks > 0)
      .map((d) => ({
        id: d.id,
        stacks: d.stacks,
        remainingMs: Math.round(d.remainingMs),
      })),
    immunityMs: Math.round(Math.max(0, state.immunityMs)),
    cleansedTotal: Math.max(0, Math.floor(state.cleansedTotal)),
    affixedSlain: Math.max(0, Math.floor(state.affixedSlain)),
  };
}

/**
 * Deterministically roll 1 affix (standard elite / rushTier 0-1) or 2 distinct affixes
 * (bosses at rushTier >= 2) weighted by Consecrated Bridge realm.
 */
export function rollEncounterAffixes(params: {
  realm: BridgeRealm;
  rushTier: number;
  encounterIndex: number;
  isBoss: boolean;
  runSeed?: string | number;
}): ActiveEncounterAffixes {
  const tier = Math.max(0, Math.floor(params.rushTier));
  const pool = REALM_WEIGHTED_POOLS[params.realm] ?? REALM_WEIGHTED_POOLS.citadel;
  const targetCount = params.isBoss && tier >= 2 ? 2 : 1;
  const picked: EliteAffixId[] = [];
  const seedBase = `${params.runSeed ?? 'g105a'}:${params.realm}:${tier}:${params.encounterIndex}`;

  for (let slot = 0; slot < targetCount; slot += 1) {
    let salt = slot;
    while (picked.length <= slot && salt < slot + 12) {
      const idx = hashSeed(`${seedBase}:${salt}`) % pool.length;
      const candidate = pool[idx];
      if (!picked.includes(candidate)) {
        picked.push(candidate);
      }
      salt += 1;
    }
  }

  // Gentle rushTier scaling (+4% affix potency per tier, capped at +40%)
  const tierScale = 1 + Math.min(0.4, tier * 0.04);
  let hpMult = 1;
  let dmgMult = 1;
  let armorBonus = 0;
  let lifestealRatio = 0;

  for (const id of picked) {
    const def = ELITE_AFFIX_DEFS[id];
    hpMult *= 1 + (def.hpMult - 1) * tierScale;
    dmgMult *= 1 + (def.dmgMult - 1) * tierScale;
    armorBonus += def.armorBonus;
    lifestealRatio += def.lifestealRatio;
  }

  return {
    realm: params.realm,
    rushTier: tier,
    affixes: picked,
    hpMult: Number(hpMult.toFixed(3)),
    dmgMult: Number(dmgMult.toFixed(3)),
    armorBonus: Number(Math.min(0.45, armorBonus).toFixed(3)),
    lifestealRatio: Number(Math.min(0.3, lifestealRatio).toFixed(3)),
  };
}

/**
 * Evaluate affixed enemy hit against hero; applies debuff unless hero is cleanse-immune.
 * Uses deterministic roll when `roll01` is supplied.
 */
export function applyAffixHitToHero(
  state: AffixCheckpointState,
  affixIds: readonly EliteAffixId[],
  roll01: number,
  rushTier = 0
): HeroDebuffId | null {
  if (state.immunityMs > 0 || affixIds.length === 0) return null;

  const durationScale = 1 + Math.min(0.35, Math.max(0, rushTier) * 0.05);
  for (const affixId of affixIds) {
    const affix = ELITE_AFFIX_DEFS[affixId];
    if (!affix || !affix.appliesDebuff) continue;
    if (roll01 <= affix.debuffChance) {
      const debuffId = affix.appliesDebuff;
      const def = HERO_DEBUFF_DEFS[debuffId];
      const durationMs = Math.round(affix.debuffDurationMs * durationScale);
      const existing = state.debuffs.find((d) => d.id === debuffId);
      if (existing) {
        existing.stacks = Math.min(def.maxStacks, existing.stacks + 1);
        existing.remainingMs = Math.max(existing.remainingMs, durationMs);
      } else {
        state.debuffs.push({
          id: debuffId,
          stacks: 1,
          remainingMs: durationMs,
        });
      }
      return debuffId;
    }
  }
  return null;
}

/** Advance active debuffs and cleanse immunity by pause-safe `dtMs`. */
export function tickAffixState(state: AffixCheckpointState, dtMs: number): void {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return;

  if (state.immunityMs > 0) {
    state.immunityMs = Math.max(0, state.immunityMs - dtMs);
  }

  if (state.debuffs.length === 0) return;
  let writeIdx = 0;
  for (let i = 0; i < state.debuffs.length; i += 1) {
    const entry = state.debuffs[i];
    entry.remainingMs -= dtMs;
    if (entry.remainingMs > 0 && entry.stacks > 0) {
      state.debuffs[writeIdx] = entry;
      writeIdx += 1;
    }
  }
  state.debuffs.length = writeIdx;
}

/** Compute aggregate combat modifiers currently affecting the hero. */
export function computeHeroDebuffEffects(state: AffixCheckpointState): HeroDebuffEffects {
  let dotDpsRatio = 0;
  let incomingDmgBonus = 0;
  let flaskChargePenalty = 0;

  for (const active of state.debuffs) {
    if (active.remainingMs <= 0 || active.stacks <= 0) continue;
    const def = HERO_DEBUFF_DEFS[active.id];
    dotDpsRatio += def.dotMaxHpPerSec * active.stacks;
    incomingDmgBonus += def.incomingDmgMultPerStack * active.stacks;
    flaskChargePenalty += def.flaskChargePenaltyPerStack * active.stacks;
  }

  return {
    dotDpsRatio,
    incomingDmgMult: 1 + incomingDmgBonus,
    flaskChargeMult: Math.max(0.35, 1 - flaskChargePenalty),
    activeCount: state.debuffs.length,
    immune: state.immunityMs > 0,
  };
}

/**
 * Live hook invoked by `bridgebound-flasks.ts` when a flask with `cleanse: true` is consumed.
 * Always grants brief cleanse immunity; increments `cleansedTotal` when at least one debuff is purged.
 */
export function cleanseHeroDebuffs(
  state: AffixCheckpointState,
  immunityMs = CLEANSE_IMMUNITY_MS
): CleanseResult {
  const removedIds = state.debuffs.map((d) => d.id);
  const removedCount = removedIds.length;

  state.debuffs.length = 0;
  state.immunityMs = Math.max(state.immunityMs, Math.max(0, immunityMs));

  if (removedCount > 0) {
    state.cleansedTotal += removedCount;
  }

  return {
    cleansed: removedCount > 0,
    removedCount,
    removedIds,
    immunityGrantedMs: state.immunityMs,
    eventName: removedCount > 0 ? 'flask_cleanse_triggered' : null,
  };
}

export function recordAffixedKill(state: AffixCheckpointState): 'affix_elite_slain' {
  state.affixedSlain += 1;
  return 'affix_elite_slain';
}

function clampNumber(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : min;
  return Math.min(max, Math.max(min, n));
}

function clampInt(value: unknown, min: number, max: number): number {
  return Math.floor(clampNumber(value, min, max));
}
