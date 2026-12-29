// bridgebound/g16-pins/a/src/core/bridgebound-contracts.ts
// G105E: Daily Seeded Challenge Contracts & Best-Run Chronicle.
// Complementary to `bridgebound-bounties.ts` (PR #82 recurring kill/stage/counter/chain/gilded quotas):
// this module generates rule-twisting daily contracts seeded by UTC YYYY-MM-DD + rushTier
// using SplitMix32 seed expansion + Mulberry32 PRNG, and tracks compact personal bests.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type DailyContractKind =
  | 'manual_alchemy'
  | 'reaction_chemist'
  | 'frugal_crossing'
  | 'iron_discipline'
  | 'cleanse_vanguard'
  | 'pact_bearer';

export interface DailyContractDef {
  readonly kind: DailyContractKind;
  readonly title: string;
  readonly bonusSeals: number;
  readonly baseGoal: number;
  readonly goalPerTier: number;
  readonly descriptionFor: (goal: number) => string;
}

export interface DailyContractProgress {
  slot: number;
  kind: DailyContractKind;
  goal: number;
  progress: number;
  completed: boolean;
  bonusSeals: number;
}

export interface RunChronicle {
  bestRushClearMs: number | null;
  highestReactionSpike: number;
  maxRushTier: number;
  maxStaggerBreaksInRun: number;
  streakDays: number;
  lastCompletedDate: string | null;
}

export interface DailyContractsCheckpointState {
  dateKey: string;
  rushTier: number;
  contracts: DailyContractProgress[];
  chronicle: RunChronicle;
}

export interface RunMetricSample {
  rushCleared?: boolean;
  rushClearMs?: number;
  autoFlaskUsedInRush?: boolean;
  reactionsTriggered?: number;
  reactionSpike?: number;
  zoneCleared?: boolean;
  flaskUsesInZone?: number;
  staggerBreaksInRun?: number;
  debuffsCleansedInRun?: number;
  encountersCompletedInRun?: number;
  rushTier?: number;
}

export interface ContractEvalResult {
  completedNow: DailyContractProgress[];
  bonusSealsEarned: number;
  newPersonalBest: boolean;
  eventNames: Array<'daily_contract_completed' | 'chronicle_pb_set'>;
}

export const CONTRACT_SAVE_EVENTS = [
  'daily_contract_completed',
  'chronicle_pb_set',
] as const;

export const DAILY_CONTRACT_KINDS: readonly DailyContractKind[] = [
  'manual_alchemy',
  'reaction_chemist',
  'frugal_crossing',
  'iron_discipline',
  'cleanse_vanguard',
  'pact_bearer',
] as const;

export const DAILY_CONTRACT_DEFS: Readonly<Record<DailyContractKind, DailyContractDef>> = {
  manual_alchemy: {
    kind: 'manual_alchemy',
    title: 'Steady Hand',
    bonusSeals: 2,
    baseGoal: 1,
    goalPerTier: 0,
    descriptionFor: () => 'Clear a 7-Boss Rush with Auto-Flask kept OFF',
  },
  reaction_chemist: {
    kind: 'reaction_chemist',
    title: 'Reaction Chemist',
    bonusSeals: 1,
    baseGoal: 25,
    goalPerTier: 5,
    descriptionFor: (g) => `Trigger ${g} Elemental Reactions in one expedition`,
  },
  frugal_crossing: {
    kind: 'frugal_crossing',
    title: 'Frugal Crossing',
    bonusSeals: 1,
    baseGoal: 1,
    goalPerTier: 0,
    descriptionFor: () => 'Clear a Consecrated Zone with fewer than 2 flask uses',
  },
  iron_discipline: {
    kind: 'iron_discipline',
    title: 'Iron Discipline',
    bonusSeals: 2,
    baseGoal: 3,
    goalPerTier: 1,
    descriptionFor: (g) => `Break boss poise ${g} times in a single expedition`,
  },
  cleanse_vanguard: {
    kind: 'cleanse_vanguard',
    title: 'Pure Resolve',
    bonusSeals: 1,
    baseGoal: 4,
    goalPerTier: 1,
    descriptionFor: (g) => `Cleanse ${g} hero debuffs with relic flasks`,
  },
  pact_bearer: {
    kind: 'pact_bearer',
    title: 'Pact Bearer',
    bonusSeals: 2,
    baseGoal: 2,
    goalPerTier: 0,
    descriptionFor: (g) => `Complete ${g} Mid-Bridge Encounters in one expedition`,
  },
} as const;

const VALID_KINDS: ReadonlySet<string> = new Set(DAILY_CONTRACT_KINDS);

/** SplitMix32 seed expansion (compact deterministic 32-bit mixer). */
export function splitMix32Seed(seedStr: string): number {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h = (h + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Mulberry32 deterministic PRNG stream returning floats in [0, 1). */
export function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Format a Date (default: now) as UTC `YYYY-MM-DD`. */
export function formatUtcDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultChronicle(): RunChronicle {
  return {
    bestRushClearMs: null,
    highestReactionSpike: 0,
    maxRushTier: 0,
    maxStaggerBreaksInRun: 0,
    streakDays: 0,
    lastCompletedDate: null,
  };
}

/** Generate 3 distinct deterministic Daily Challenge Contracts for `(dateKey, rushTier)`. */
export function generateDailyContracts(
  dateKey: string,
  rushTier: number
): DailyContractProgress[] {
  const tier = Math.max(0, Math.floor(Number.isFinite(rushTier) ? rushTier : 0));
  const rng = createMulberry32(splitMix32Seed(`g105e:${dateKey}:t${tier}`));
  const pool = [...DAILY_CONTRACT_KINDS];

  // Deterministic Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  return pool.slice(0, 3).map((kind, slot) => {
    const def = DAILY_CONTRACT_DEFS[kind];
    const goal = def.baseGoal + Math.floor(tier * (kind === 'iron_discipline' ? 0.5 : 1)) * def.goalPerTier;
    return {
      slot,
      kind,
      goal: Math.max(1, goal),
      progress: 0,
      completed: false,
      bonusSeals: def.bonusSeals,
    };
  });
}

export function createDefaultContractsState(
  dateKey = formatUtcDateKey(),
  rushTier = 0
): DailyContractsCheckpointState {
  const tier = Math.max(0, Math.floor(rushTier));
  return {
    dateKey,
    rushTier: tier,
    contracts: generateDailyContracts(dateKey, tier),
    chronicle: createDefaultChronicle(),
  };
}

/** Backward-compatible hydration; auto-rotates contracts when UTC date rolls forward. */
export function hydrateContractsState(
  raw: unknown,
  currentDateKey = formatUtcDateKey(),
  currentRushTier = 0
): DailyContractsCheckpointState {
  const fallback = createDefaultContractsState(currentDateKey, currentRushTier);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const rawChron = obj.chronicle && typeof obj.chronicle === 'object'
    ? (obj.chronicle as Record<string, unknown>)
    : null;

  const chronicle: RunChronicle = {
    bestRushClearMs:
      rawChron && typeof rawChron.bestRushClearMs === 'number' && Number.isFinite(rawChron.bestRushClearMs) && rawChron.bestRushClearMs > 0
        ? Math.round(rawChron.bestRushClearMs)
        : null,
    highestReactionSpike: clampInt(rawChron?.highestReactionSpike, 0, 1_000_000_000),
    maxRushTier: clampInt(rawChron?.maxRushTier, 0, 10_000),
    maxStaggerBreaksInRun: clampInt(rawChron?.maxStaggerBreaksInRun, 0, 10_000),
    streakDays: clampInt(rawChron?.streakDays, 0, 10_000),
    lastCompletedDate:
      rawChron && typeof rawChron.lastCompletedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawChron.lastCompletedDate)
        ? rawChron.lastCompletedDate
        : null,
  };

  if (obj.dateKey !== currentDateKey) {
    return {
      dateKey: currentDateKey,
      rushTier: Math.max(0, Math.floor(currentRushTier)),
      contracts: generateDailyContracts(currentDateKey, currentRushTier),
      chronicle,
    };
  }

  const parsedContracts: DailyContractProgress[] = [];
  if (Array.isArray(obj.contracts)) {
    for (let i = 0; i < Math.min(3, obj.contracts.length); i += 1) {
      const entry = obj.contracts[i];
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.kind !== 'string' || !VALID_KINDS.has(e.kind)) continue;
      const kind = e.kind as DailyContractKind;
      const def = DAILY_CONTRACT_DEFS[kind];
      const goal = clampInt(e.goal, 1, 10_000);
      const progress = clampInt(e.progress, 0, goal);
      parsedContracts.push({
        slot: i,
        kind,
        goal,
        progress,
        completed: Boolean(e.completed) || progress >= goal,
        bonusSeals: def.bonusSeals,
      });
    }
  }

  return {
    dateKey: currentDateKey,
    rushTier: clampInt(obj.rushTier, 0, 10_000),
    contracts: parsedContracts.length === 3 ? parsedContracts : fallback.contracts,
    chronicle,
  };
}

/** Compact serialization (~180-280 B) for optional sibling checkpoint storage. */
export function serializeContractsState(
  state: DailyContractsCheckpointState
): DailyContractsCheckpointState {
  return {
    dateKey: state.dateKey,
    rushTier: clampInt(state.rushTier, 0, 10_000),
    contracts: state.contracts.map((c, idx) => ({
      slot: idx,
      kind: c.kind,
      goal: clampInt(c.goal, 1, 10_000),
      progress: clampInt(c.progress, 0, c.goal),
      completed: Boolean(c.completed),
      bonusSeals: c.bonusSeals,
    })),
    chronicle: {
      bestRushClearMs: state.chronicle.bestRushClearMs === null ? null : Math.round(state.chronicle.bestRushClearMs),
      highestReactionSpike: clampInt(state.chronicle.highestReactionSpike, 0, 1_000_000_000),
      maxRushTier: clampInt(state.chronicle.maxRushTier, 0, 10_000),
      maxStaggerBreaksInRun: clampInt(state.chronicle.maxStaggerBreaksInRun, 0, 10_000),
      streakDays: clampInt(state.chronicle.streakDays, 0, 10_000),
      lastCompletedDate: state.chronicle.lastCompletedDate,
    },
  };
}

/**
 * Evaluate run metrics against today's Daily Challenge Contracts & Best-Run Chronicle.
 * Returns bonus Seals to add cleanly to `sealsEarned` (preserving `seals.upgrades.length === seals.spent`).
 */
export function evaluateDailyContracts(
  state: DailyContractsCheckpointState,
  metrics: RunMetricSample
): ContractEvalResult {
  const completedNow: DailyContractProgress[] = [];
  let bonusSealsEarned = 0;
  let newPersonalBest = false;
  const eventNames: Array<'daily_contract_completed' | 'chronicle_pb_set'> = [];

  for (const c of state.contracts) {
    if (c.completed) continue;
    let nextProgress = c.progress;

    if (c.kind === 'manual_alchemy' && metrics.rushCleared && !metrics.autoFlaskUsedInRush) {
      nextProgress = c.goal;
    } else if (c.kind === 'reaction_chemist' && typeof metrics.reactionsTriggered === 'number') {
      nextProgress = Math.max(nextProgress, Math.floor(metrics.reactionsTriggered));
    } else if (
      c.kind === 'frugal_crossing' &&
      metrics.zoneCleared &&
      typeof metrics.flaskUsesInZone === 'number' &&
      metrics.flaskUsesInZone < 2
    ) {
      nextProgress = c.goal;
    } else if (c.kind === 'iron_discipline' && typeof metrics.staggerBreaksInRun === 'number') {
      nextProgress = Math.max(nextProgress, Math.floor(metrics.staggerBreaksInRun));
    } else if (c.kind === 'cleanse_vanguard' && typeof metrics.debuffsCleansedInRun === 'number') {
      nextProgress = Math.max(nextProgress, Math.floor(metrics.debuffsCleansedInRun));
    } else if (c.kind === 'pact_bearer' && typeof metrics.encountersCompletedInRun === 'number') {
      nextProgress = Math.max(nextProgress, Math.floor(metrics.encountersCompletedInRun));
    }

    c.progress = Math.min(c.goal, nextProgress);
    if (c.progress >= c.goal) {
      c.completed = true;
      bonusSealsEarned += c.bonusSeals;
      completedNow.push(c);
    }
  }

  if (completedNow.length > 0) {
    eventNames.push('daily_contract_completed');
    if (state.chronicle.lastCompletedDate !== state.dateKey) {
      state.chronicle.streakDays = isNextDay(state.chronicle.lastCompletedDate, state.dateKey)
        ? state.chronicle.streakDays + 1
        : 1;
      state.chronicle.lastCompletedDate = state.dateKey;
    }
  }

  // Personal Best Chronicle updates
  if (
    metrics.rushCleared &&
    typeof metrics.rushClearMs === 'number' &&
    Number.isFinite(metrics.rushClearMs) &&
    metrics.rushClearMs > 0
  ) {
    const rounded = Math.round(metrics.rushClearMs);
    if (state.chronicle.bestRushClearMs === null || rounded < state.chronicle.bestRushClearMs) {
      state.chronicle.bestRushClearMs = rounded;
      newPersonalBest = true;
    }
  }
  if (typeof metrics.reactionSpike === 'number' && metrics.reactionSpike > state.chronicle.highestReactionSpike) {
    state.chronicle.highestReactionSpike = Math.round(metrics.reactionSpike);
    newPersonalBest = true;
  }
  if (typeof metrics.rushTier === 'number' && Math.floor(metrics.rushTier) > state.chronicle.maxRushTier) {
    state.chronicle.maxRushTier = Math.floor(metrics.rushTier);
    newPersonalBest = true;
  }
  if (
    typeof metrics.staggerBreaksInRun === 'number' &&
    Math.floor(metrics.staggerBreaksInRun) > state.chronicle.maxStaggerBreaksInRun
  ) {
    state.chronicle.maxStaggerBreaksInRun = Math.floor(metrics.staggerBreaksInRun);
    newPersonalBest = true;
  }

  if (newPersonalBest) {
    eventNames.push('chronicle_pb_set');
  }

  return { completedNow, bonusSealsEarned, newPersonalBest, eventNames };
}

/** Plain-text shareable summary (zero external libs, zero HTML). */
export function formatRunChronicleSummary(
  state: DailyContractsCheckpointState,
  extras?: { activeCatalysts?: readonly string[]; realm?: string }
): string {
  const c = state.chronicle;
  const doneCount = state.contracts.filter((x) => x.completed).length;
  const bestRush = c.bestRushClearMs !== null ? `${(c.bestRushClearMs / 1000).toFixed(1)}s` : '—';
  const lines = [
    `Bridgebound Chronicle (${state.dateKey})`,
    `Max Rush Tier: ${c.maxRushTier} | Best 7-Boss Rush: ${bestRush}`,
    `Peak Reaction Spike: ${c.highestReactionSpike} | Max Stagger Breaks: ${c.maxStaggerBreaksInRun}`,
    `Daily Challenges: ${doneCount}/${state.contracts.length} | Streak: ${c.streakDays}d`,
  ];
  if (extras?.realm) lines.push(`Realm: ${extras.realm}`);
  if (extras?.activeCatalysts && extras.activeCatalysts.length > 0) {
    lines.push(`Catalysts: ${extras.activeCatalysts.join(', ')}`);
  }
  return lines.join('\n');
}

export function getDailyContractsSnapshot(state: DailyContractsCheckpointState) {
  return {
    dateKey: state.dateKey,
    rushTier: state.rushTier,
    contracts: state.contracts.map((c) => {
      const def = DAILY_CONTRACT_DEFS[c.kind];
      return {
        ...c,
        title: def.title,
        description: def.descriptionFor(c.goal),
      };
    }),
    chronicle: { ...state.chronicle },
    summaryText: formatRunChronicleSummary(state),
  };
}

function isNextDay(prevKey: string | null, nextKey: string): boolean {
  if (!prevKey) return false;
  const prevMs = Date.parse(`${prevKey}T00:00:00Z`);
  const nextMs = Date.parse(`${nextKey}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(nextMs)) return false;
  const diffDays = Math.round((nextMs - prevMs) / 86_400_000);
  return diffDays === 1;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
