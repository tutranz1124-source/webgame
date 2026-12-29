// bridgebound/g16-pins/a/src/core/bridgebound-zone-mutators.ts
// G180: Deterministic Consecrated Zone Terrain/Tempo Mutators (0 B checkpoint footprint).
// Distinct from PR #82's `RIFT_CONDITIONS` and G107's global `Heat` pacts: every 5-stage block
// resolves one realm-weighted paired rule (1 explicit upside + 1 explicit downside) purely
// from `(seed, zoneBlock, realm)` so zero save space is required.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type MutatorRealm = 'citadel' | 'frost' | 'hollow';

export type ZoneMutatorId =
  | 'slick_rime'
  | 'volatile_embers'
  | 'echoing_stone'
  | 'thin_veil'
  | 'hallowed_ground'
  | 'iron_rain';

export interface ZoneMutatorDef {
  readonly id: ZoneMutatorId;
  readonly name: string;
  readonly primaryRealm: MutatorRealm;
  readonly upside: string;
  readonly downside: string;
  readonly dashSpeedMult: number;
  readonly reactionDmgMult: number;
  readonly enemyWindupMult: number;
  readonly flaskChargeMult: number;
  readonly poiseDmgMult: number;
  readonly healPotencyMult: number;
  readonly chillExtendMult: number;
  readonly dotTickMult: number;
  readonly sealBonusRatio: number;
}

export const ZONE_MUTATOR_DEFS: Readonly<Record<ZoneMutatorId, ZoneMutatorDef>> = {
  slick_rime: {
    id: 'slick_rime',
    name: 'Slick Rime',
    primaryRealm: 'frost',
    upside: '+25% dash reach & +20% chill duration',
    downside: '-10% incoming heal potency',
    dashSpeedMult: 1.25,
    reactionDmgMult: 1.0,
    enemyWindupMult: 1.0,
    flaskChargeMult: 1.0,
    poiseDmgMult: 1.0,
    healPotencyMult: 0.9,
    chillExtendMult: 1.2,
    dotTickMult: 1.0,
    sealBonusRatio: 0.05,
  },
  volatile_embers: {
    id: 'volatile_embers',
    name: 'Volatile Embers',
    primaryRealm: 'citadel',
    upside: '+22% elemental reaction damage',
    downside: '+18% burn/scorch DoT intensity',
    dashSpeedMult: 1.0,
    reactionDmgMult: 1.22,
    enemyWindupMult: 1.0,
    flaskChargeMult: 1.0,
    poiseDmgMult: 1.0,
    healPotencyMult: 1.0,
    chillExtendMult: 1.0,
    dotTickMult: 1.18,
    sealBonusRatio: 0.05,
  },
  echoing_stone: {
    id: 'echoing_stone',
    name: 'Echoing Stone',
    primaryRealm: 'citadel',
    upside: '+20% boss poise damage',
    downside: 'Enemy windups 8% brisker (260ms floor enforced)',
    dashSpeedMult: 1.0,
    reactionDmgMult: 1.0,
    enemyWindupMult: 0.92,
    flaskChargeMult: 1.0,
    poiseDmgMult: 1.2,
    healPotencyMult: 1.0,
    chillExtendMult: 1.0,
    dotTickMult: 1.0,
    sealBonusRatio: 0.08,
  },
  thin_veil: {
    id: 'thin_veil',
    name: 'Thin Veil',
    primaryRealm: 'hollow',
    upside: '+18% flask charge gain on kill',
    downside: '+12% incoming DoT intensity',
    dashSpeedMult: 1.0,
    reactionDmgMult: 1.0,
    enemyWindupMult: 1.0,
    flaskChargeMult: 1.18,
    poiseDmgMult: 1.0,
    healPotencyMult: 1.0,
    chillExtendMult: 1.0,
    dotTickMult: 1.12,
    sealBonusRatio: 0.05,
  },
  hallowed_ground: {
    id: 'hallowed_ground',
    name: 'Hallowed Ground',
    primaryRealm: 'hollow',
    upside: '+20% heal potency & +10% Seal yield',
    downside: '-10% dash reach',
    dashSpeedMult: 0.9,
    reactionDmgMult: 1.0,
    enemyWindupMult: 1.0,
    flaskChargeMult: 1.0,
    poiseDmgMult: 1.0,
    healPotencyMult: 1.2,
    chillExtendMult: 1.0,
    dotTickMult: 1.0,
    sealBonusRatio: 0.1,
  },
  iron_rain: {
    id: 'iron_rain',
    name: 'Iron Rain',
    primaryRealm: 'frost',
    upside: '+15% reaction & +15% poise damage',
    downside: '-12% flask charge gain',
    dashSpeedMult: 1.0,
    reactionDmgMult: 1.15,
    enemyWindupMult: 1.0,
    flaskChargeMult: 0.88,
    poiseDmgMult: 1.15,
    healPotencyMult: 1.0,
    chillExtendMult: 1.0,
    dotTickMult: 1.0,
    sealBonusRatio: 0.08,
  },
} as const;

const REALM_MUTATOR_POOLS: Readonly<Record<MutatorRealm, readonly ZoneMutatorId[]>> = {
  citadel: ['volatile_embers', 'volatile_embers', 'echoing_stone', 'echoing_stone', 'iron_rain'],
  frost: ['slick_rime', 'slick_rime', 'iron_rain', 'iron_rain', 'echoing_stone'],
  hollow: ['thin_veil', 'thin_veil', 'hallowed_ground', 'hallowed_ground', 'volatile_embers'],
};

function fnv1a(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministically resolve the active Consecrated Zone mutator for `(seed, zoneBlock, realm)`.
 * Zero checkpoint bytes required: recomputes identically during replay playback.
 */
export function resolveZoneMutator(params: {
  seed: string | number;
  zoneBlock: number;
  realm: MutatorRealm;
}): ZoneMutatorDef {
  const block = Math.max(0, Math.floor(Number.isFinite(params.zoneBlock) ? params.zoneBlock : 0));
  const pool = REALM_MUTATOR_POOLS[params.realm] ?? REALM_MUTATOR_POOLS.citadel;
  const idx = fnv1a(`g180:${params.seed}:${params.realm}:b${block}`) % pool.length;
  return ZONE_MUTATOR_DEFS[pool[idx]];
}

/** Combine a zone mutator's windup factor safely with the 260ms fairness floor. */
export function applyZoneWindupFloor(baseWindupMs: number, mutator: ZoneMutatorDef): number {
  const safeBase = Number.isFinite(baseWindupMs) && baseWindupMs > 0 ? baseWindupMs : 260;
  return Math.max(260, Math.round(safeBase * mutator.enemyWindupMult));
}
