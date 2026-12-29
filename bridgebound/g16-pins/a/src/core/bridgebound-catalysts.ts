// bridgebound/g16-pins/a/src/core/bridgebound-catalysts.ts
// G105C: Reaction Catalyst Sigils — 6 orthogonal reaction mutators (2 per reaction),
// 2-slot active buildcrafting, Risk of Rain 2-inspired proc coefficients & proc masks
// to prevent infinite recursive chains, and compact optional checkpoint persistence.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type ReactionKind = 'thermal_shatter' | 'crimson_boil' | 'rupture';

export type CatalystId =
  | 'glacial_splinter'
  | 'frostbite_breaker'
  | 'sanguine_distill'
  | 'fever_vapor'
  | 'sundered_plate'
  | 'arterial_echo';

export interface CatalystUnlockRule {
  readonly minRushTier: number;
  readonly minParagonRank: number;
  readonly hint: string;
}

export interface CatalystDef {
  readonly id: CatalystId;
  readonly name: string;
  readonly reaction: ReactionKind;
  readonly shortEffect: string;
  readonly description: string;
  /** Scales downstream chained proc potency (inspired by Risk of Rain 2 proc coefficients). */
  readonly procCoefficient: number;
  readonly maxChainDepth: number;
  readonly unlock: CatalystUnlockRule;
  readonly accentHex: string;
}

export interface CatalystCheckpointState {
  unlocked: CatalystId[];
  equipped: CatalystId[];
  /** Newly unlocked IDs awaiting acknowledgement badge clear in HUD. */
  unreadUnlocks: CatalystId[];
}

export interface CatalystRuntimeState {
  /** Internal cooldown ms for Sanguine Distill flask charge procs (pause-safe via dtMs). */
  distillCooldownMs: number;
  /** Remaining ms on Sundered Plate armor shred debuff on active target/boss. */
  armorShredMs: number;
  /** Active armor shred ratio (0..0.30). */
  armorShredRatio: number;
  /** Delayed Arterial Echo detonations queued in combat (bounded pool, max 4). */
  pendingEchoes: PendingArterialEcho[];
}

export interface PendingArterialEcho {
  id: number;
  targetId: number;
  damage: number;
  remainingMs: number;
}

export interface CatalystProcInput {
  reaction: ReactionKind;
  baseDamage: number;
  targetId: number;
  targetHpRatio: number;
  activeStatusCount: number;
  /** Optional chain depth to guard against recursive proc loops. */
  depth?: number;
  /** Optional proc mask of already-fired catalysts within this single hit chain. */
  seenCatalysts?: readonly CatalystId[];
  /** Remaining nearby targets eligible for Glacial Splinter chaining. */
  nearbyTargetIds?: readonly number[];
}

export interface CatalystProcResult {
  modifiedDamage: number;
  poiseMultBonus: number;
  chillExtendMs: number;
  chainTargets: Array<{ targetId: number; damage: number; procCoefficient: number }>;
  flaskRefillRatio: number;
  armorShredMs: number;
  armorShredRatio: number;
  queuedEcho: PendingArterialEcho | null;
  triggeredCatalysts: CatalystId[];
  /** Updated proc mask for any downstream event emission. */
  nextSeenCatalysts: CatalystId[];
}

export const CATALYST_SAVE_EVENTS = [
  'catalyst_unlocked',
  'catalyst_equipped',
] as const;

export const MAX_EQUIPPED_CATALYSTS = 2;
export const MAX_CHAIN_DEPTH = 1;
export const MAX_PENDING_ECHOES = 4;
export const DISTILL_COOLDOWN_MS = 1200;
export const SUNDER_DURATION_MS = 4000;
export const SUNDER_ARMOR_SHRED_RATIO = 0.22;
export const ARTERIAL_ECHO_DELAY_MS = 900;

export const CATALYST_IDS: readonly CatalystId[] = [
  'glacial_splinter',
  'frostbite_breaker',
  'sanguine_distill',
  'fever_vapor',
  'sundered_plate',
  'arterial_echo',
] as const;

export const CATALYST_DEFS: Readonly<Record<CatalystId, CatalystDef>> = {
  glacial_splinter: {
    id: 'glacial_splinter',
    name: 'Glacial Splinter',
    reaction: 'thermal_shatter',
    shortEffect: 'Chain 2 foes (45%)',
    description: 'Thermal Shatter splinters to up to 2 nearby enemies for 45% damage (no recursive re-chain).',
    procCoefficient: 0.45,
    maxChainDepth: 1,
    unlock: { minRushTier: 1, minParagonRank: 2, hint: 'Reach Rush Tier 1 or Paragon Rank 2' },
    accentHex: '#79dcff',
  },
  frostbite_breaker: {
    id: 'frostbite_breaker',
    name: 'Frostbite Breaker',
    reaction: 'thermal_shatter',
    shortEffect: '+40% poise dmg',
    description: 'Thermal Shatter deals +40% bonus boss poise damage and extends chill by 1.0s below 50% HP.',
    procCoefficient: 1.0,
    maxChainDepth: 0,
    unlock: { minRushTier: 3, minParagonRank: 5, hint: 'Reach Rush Tier 3 or Paragon Rank 5' },
    accentHex: '#b8f0ff',
  },
  sanguine_distill: {
    id: 'sanguine_distill',
    name: 'Sanguine Distill',
    reaction: 'crimson_boil',
    shortEffect: '+12% flask charge',
    description: 'Crimson Boil refills +12% charge on the lowest-charge flask slot (1.2s internal cooldown).',
    procCoefficient: 0.8,
    maxChainDepth: 0,
    unlock: { minRushTier: 1, minParagonRank: 3, hint: 'Reach Rush Tier 1 or Paragon Rank 3' },
    accentHex: '#ff6e7f',
  },
  fever_vapor: {
    id: 'fever_vapor',
    name: 'Fever Vapor',
    reaction: 'crimson_boil',
    shortEffect: '+28% multi-status',
    description: 'Crimson Boil deals +28% damage against enemies afflicted by 2 or more active statuses.',
    procCoefficient: 1.0,
    maxChainDepth: 0,
    unlock: { minRushTier: 4, minParagonRank: 6, hint: 'Reach Rush Tier 4 or Paragon Rank 6' },
    accentHex: '#ff9654',
  },
  sundered_plate: {
    id: 'sundered_plate',
    name: 'Sundered Plate',
    reaction: 'rupture',
    shortEffect: '-22% armor (4s)',
    description: 'Rupture shreds enemy armor by 22% for 4.0s, amplifying all physical and reaction damage.',
    procCoefficient: 1.0,
    maxChainDepth: 0,
    unlock: { minRushTier: 2, minParagonRank: 4, hint: 'Reach Rush Tier 2 or Paragon Rank 4' },
    accentHex: '#f0b86c',
  },
  arterial_echo: {
    id: 'arterial_echo',
    name: 'Arterial Echo',
    reaction: 'rupture',
    shortEffect: 'Echo 35% (0.9s)',
    description: 'Rupture leaves a delayed echo detonation after 0.9s for 35% of initial reaction damage.',
    procCoefficient: 0.35,
    maxChainDepth: 1,
    unlock: { minRushTier: 5, minParagonRank: 8, hint: 'Reach Rush Tier 5 or Paragon Rank 8' },
    accentHex: '#e6496b',
  },
} as const;

const VALID_CATALYST_IDS: ReadonlySet<string> = new Set(CATALYST_IDS);

export function createDefaultCatalystState(): CatalystCheckpointState {
  return {
    unlocked: [],
    equipped: [],
    unreadUnlocks: [],
  };
}

export function createCatalystRuntimeState(): CatalystRuntimeState {
  return {
    distillCooldownMs: 0,
    armorShredMs: 0,
    armorShredRatio: 0,
    pendingEchoes: [],
  };
}

/** Backward-compatible hydration for optional sibling checkpoint field `catalysts`. */
export function hydrateCatalystState(raw: unknown): CatalystCheckpointState {
  const base = createDefaultCatalystState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const unlockedSet = new Set<CatalystId>();
  if (Array.isArray(obj.unlocked)) {
    for (const v of obj.unlocked) {
      if (typeof v === 'string' && VALID_CATALYST_IDS.has(v)) {
        unlockedSet.add(v as CatalystId);
      }
    }
  }
  base.unlocked = [...unlockedSet];

  const equippedSet = new Set<CatalystId>();
  if (Array.isArray(obj.equipped)) {
    for (const v of obj.equipped) {
      if (
        typeof v === 'string' &&
        VALID_CATALYST_IDS.has(v) &&
        unlockedSet.has(v as CatalystId) &&
        equippedSet.size < MAX_EQUIPPED_CATALYSTS
      ) {
        equippedSet.add(v as CatalystId);
      }
    }
  }
  base.equipped = [...equippedSet];

  const unreadSet = new Set<CatalystId>();
  if (Array.isArray(obj.unreadUnlocks)) {
    for (const v of obj.unreadUnlocks) {
      if (typeof v === 'string' && VALID_CATALYST_IDS.has(v) && unlockedSet.has(v as CatalystId)) {
        unreadSet.add(v as CatalystId);
      }
    }
  }
  base.unreadUnlocks = [...unreadSet];
  return base;
}

/** Compact serialization (~40-120 B) for optional sibling checkpoint storage. */
export function serializeCatalystState(state: CatalystCheckpointState): CatalystCheckpointState {
  const unlockedSet = new Set(state.unlocked.filter((id) => VALID_CATALYST_IDS.has(id)));
  return {
    unlocked: [...unlockedSet],
    equipped: state.equipped
      .filter((id) => unlockedSet.has(id))
      .slice(0, MAX_EQUIPPED_CATALYSTS),
    unreadUnlocks: state.unreadUnlocks.filter((id) => unlockedSet.has(id)),
  };
}

/**
 * Evaluate milestone unlocks from `rushTier` and total Paragon Reliquary rank.
 * Does NOT modify `seals.upgrades.length === seals.spent`.
 */
export function evaluateCatalystUnlocks(
  state: CatalystCheckpointState,
  progress: { rushTier: number; paragonRank: number }
): { newlyUnlocked: CatalystId[]; eventName: 'catalyst_unlocked' | null } {
  const rushTier = Math.max(0, Math.floor(Number.isFinite(progress.rushTier) ? progress.rushTier : 0));
  const paragonRank = Math.max(0, Math.floor(Number.isFinite(progress.paragonRank) ? progress.paragonRank : 0));
  const newlyUnlocked: CatalystId[] = [];

  for (const id of CATALYST_IDS) {
    if (state.unlocked.includes(id)) continue;
    const rule = CATALYST_DEFS[id].unlock;
    if (rushTier >= rule.minRushTier || paragonRank >= rule.minParagonRank) {
      state.unlocked.push(id);
      if (!state.unreadUnlocks.includes(id)) {
        state.unreadUnlocks.push(id);
      }
      newlyUnlocked.push(id);
    }
  }

  return {
    newlyUnlocked,
    eventName: newlyUnlocked.length > 0 ? 'catalyst_unlocked' : null,
  };
}

/** Toggle equipping/unequipping a catalyst slot (max 2 active sockets). */
export function toggleEquipCatalyst(
  state: CatalystCheckpointState,
  catalystId: CatalystId
): { ok: boolean; equipped: boolean; reason: string | null; eventName: 'catalyst_equipped' | null } {
  if (!VALID_CATALYST_IDS.has(catalystId)) {
    return { ok: false, equipped: false, reason: 'unknown_catalyst', eventName: null };
  }
  if (!state.unlocked.includes(catalystId)) {
    return { ok: false, equipped: false, reason: 'locked', eventName: null };
  }

  const existingIdx = state.equipped.indexOf(catalystId);
  if (existingIdx >= 0) {
    state.equipped.splice(existingIdx, 1);
    return { ok: true, equipped: false, reason: null, eventName: 'catalyst_equipped' };
  }

  // Clear unread badge when player interacts with it.
  const unreadIdx = state.unreadUnlocks.indexOf(catalystId);
  if (unreadIdx >= 0) state.unreadUnlocks.splice(unreadIdx, 1);

  if (state.equipped.length >= MAX_EQUIPPED_CATALYSTS) {
    // Replace oldest socket so 1-click swapping feels responsive without modal friction.
    state.equipped.shift();
  }
  state.equipped.push(catalystId);
  return { ok: true, equipped: true, reason: null, eventName: 'catalyst_equipped' };
}

export function clearCatalystUnreadBadges(state: CatalystCheckpointState): void {
  state.unreadUnlocks.length = 0;
}

/**
 * Apply equipped reaction catalysts with proc masks & chain-depth caps
 * so secondary effects cannot self-trigger infinite feedback loops.
 */
export function applyCatalystModifiers(
  checkpoint: CatalystCheckpointState,
  runtime: CatalystRuntimeState,
  input: CatalystProcInput,
  nextEchoId = 1
): CatalystProcResult {
  const depth = Math.max(0, Math.floor(input.depth ?? 0));
  const seen = new Set<CatalystId>(input.seenCatalysts ?? []);
  const safeDmg = Number.isFinite(input.baseDamage) && input.baseDamage > 0 ? input.baseDamage : 0;

  let modifiedDamage = safeDmg;
  let poiseMultBonus = 1;
  let chillExtendMs = 0;
  let flaskRefillRatio = 0;
  let armorShredMs = 0;
  let armorShredRatio = 0;
  let queuedEcho: PendingArterialEcho | null = null;
  const chainTargets: Array<{ targetId: number; damage: number; procCoefficient: number }> = [];
  const triggeredCatalysts: CatalystId[] = [];

  for (const id of checkpoint.equipped) {
    if (seen.has(id)) continue;
    const def = CATALYST_DEFS[id];
    if (!def || def.reaction !== input.reaction) continue;

    if (id === 'glacial_splinter') {
      if (depth < MAX_CHAIN_DEPTH && Array.isArray(input.nearbyTargetIds) && input.nearbyTargetIds.length > 0) {
        const chainDmg = Math.max(1, Math.round(safeDmg * def.procCoefficient));
        const targets = input.nearbyTargetIds
          .filter((tid) => tid !== input.targetId)
          .slice(0, 2);
        for (const tid of targets) {
          chainTargets.push({ targetId: tid, damage: chainDmg, procCoefficient: def.procCoefficient });
        }
        if (targets.length > 0) {
          seen.add(id);
          triggeredCatalysts.push(id);
        }
      }
    } else if (id === 'frostbite_breaker') {
      poiseMultBonus = Math.max(poiseMultBonus, 1.4);
      if (input.targetHpRatio <= 0.5) {
        chillExtendMs = Math.max(chillExtendMs, 1000);
      }
      seen.add(id);
      triggeredCatalysts.push(id);
    } else if (id === 'sanguine_distill') {
      if (runtime.distillCooldownMs <= 0) {
        flaskRefillRatio = 0.12;
        runtime.distillCooldownMs = DISTILL_COOLDOWN_MS;
        seen.add(id);
        triggeredCatalysts.push(id);
      }
    } else if (id === 'fever_vapor') {
      if (input.activeStatusCount >= 2) {
        modifiedDamage = Math.round(modifiedDamage * 1.28);
        seen.add(id);
        triggeredCatalysts.push(id);
      }
    } else if (id === 'sundered_plate') {
      armorShredMs = SUNDER_DURATION_MS;
      armorShredRatio = SUNDER_ARMOR_SHRED_RATIO;
      runtime.armorShredMs = Math.max(runtime.armorShredMs, SUNDER_DURATION_MS);
      runtime.armorShredRatio = Math.max(runtime.armorShredRatio, SUNDER_ARMOR_SHRED_RATIO);
      seen.add(id);
      triggeredCatalysts.push(id);
    } else if (id === 'arterial_echo') {
      if (depth < MAX_CHAIN_DEPTH && runtime.pendingEchoes.length < MAX_PENDING_ECHOES) {
        queuedEcho = {
          id: nextEchoId,
          targetId: input.targetId,
          damage: Math.max(1, Math.round(safeDmg * def.procCoefficient)),
          remainingMs: ARTERIAL_ECHO_DELAY_MS,
        };
        runtime.pendingEchoes.push(queuedEcho);
        seen.add(id);
        triggeredCatalysts.push(id);
      }
    }
  }

  return {
    modifiedDamage,
    poiseMultBonus,
    chillExtendMs,
    chainTargets,
    flaskRefillRatio,
    armorShredMs,
    armorShredRatio,
    queuedEcho,
    triggeredCatalysts,
    nextSeenCatalysts: [...seen],
  };
}

/**
 * Pause-safe runtime tick: drains Sanguine Distill cooldown, Sundered Plate shred,
 * and emits any matured Arterial Echo detonations.
 */
export function tickCatalystRuntime(
  runtime: CatalystRuntimeState,
  dtMs: number
): PendingArterialEcho[] {
  const matured: PendingArterialEcho[] = [];
  if (!Number.isFinite(dtMs) || dtMs <= 0) return matured;

  if (runtime.distillCooldownMs > 0) {
    runtime.distillCooldownMs = Math.max(0, runtime.distillCooldownMs - dtMs);
  }
  if (runtime.armorShredMs > 0) {
    runtime.armorShredMs = Math.max(0, runtime.armorShredMs - dtMs);
    if (runtime.armorShredMs === 0) {
      runtime.armorShredRatio = 0;
    }
  }

  if (runtime.pendingEchoes.length === 0) return matured;
  let writeIdx = 0;
  for (let i = 0; i < runtime.pendingEchoes.length; i += 1) {
    const echo = runtime.pendingEchoes[i];
    echo.remainingMs -= dtMs;
    if (echo.remainingMs <= 0) {
      matured.push(echo);
    } else {
      runtime.pendingEchoes[writeIdx] = echo;
      writeIdx += 1;
    }
  }
  runtime.pendingEchoes.length = writeIdx;
  return matured;
}

/** Snapshot helper for ARIA catalyst selector UI and `#g104-top-stack` badge count. */
export function getCatalystSnapshot(state: CatalystCheckpointState) {
  return {
    unlocked: [...state.unlocked],
    equipped: [...state.equipped],
    unreadCount: state.unreadUnlocks.length,
    maxEquipped: MAX_EQUIPPED_CATALYSTS,
    catalog: CATALYST_IDS.map((id) => {
      const def = CATALYST_DEFS[id];
      return {
        ...def,
        unlocked: state.unlocked.includes(id),
        equipped: state.equipped.includes(id),
        unread: state.unreadUnlocks.includes(id),
      };
    }),
  };
}
