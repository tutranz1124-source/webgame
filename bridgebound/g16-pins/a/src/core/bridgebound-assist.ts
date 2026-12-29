// bridgebound/g16-pins/a/src/core/bridgebound-assist.ts
// G113: Contextual Threat-Priority Auto-Assist using Utility AI / IAUS response curves.
// Design reference:
// - Dave Mark, "Behavioral Mathematics for Game AI" & Infinite Axis Utility System (IAUS):
//   independent normalized [0, 1] considerations shaped by response curves and combined
//   via geometric mean with multiplicative zero veto (any 0 consideration vetoes the candidate).
// - Manual player override always wins over auto-assist recommendations.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type AssistTargetMode = 'manual' | 'nearest' | 'threat_priority';
export type AssistCleansePolicy = 'off' | 'reactive' | 'boss_proactive';

export interface AssistCheckpointState {
  targetMode: AssistTargetMode;
  cleansePolicy: AssistCleansePolicy;
  enabled: boolean;
}

export interface EnemyThreatCandidate {
  id: number;
  hp: number;
  maxHp: number;
  distance: number;
  isBoss: boolean;
  /** Affix IDs currently on this enemy (e.g., hexveil, brittlechill, cinderbound, bulwark, leeching). */
  affixes: readonly string[];
  /** Number of active statuses (burn/bleed/chill) primed for elemental reactions. */
  statusCount: number;
}

export interface TargetUtilityScore {
  id: number;
  score: number;
  axes: {
    threat: number;
    execute: number;
    proximity: number;
    synergy: number;
  };
}

export interface CleanseAssistDecision {
  shouldDrink: boolean;
  score: number;
  reason: 'none' | 'critical_debuffs' | 'boss_brittle' | 'hex_pressure';
}

export const ASSIST_SAVE_EVENTS = ['assist_config_updated'] as const;

const AFFIX_THREAT_WEIGHTS: Readonly<Record<string, number>> = {
  hexveil: 1.0,      // Disrupts flask charge gain — high priority
  brittlechill: 0.9, // Multiplies incoming hero damage — high priority
  cinderbound: 0.78, // Applies stacking DoT
  leeching: 0.72,    // Sustains enemy HP unless focused
  bulwark: 0.45,     // Tanky stall — lower urgency than debuffers
} as const;

const VALID_TARGET_MODES: ReadonlySet<string> = new Set(['manual', 'nearest', 'threat_priority']);
const VALID_CLEANSE_POLICIES: ReadonlySet<string> = new Set(['off', 'reactive', 'boss_proactive']);

export function createDefaultAssistState(): AssistCheckpointState {
  return {
    targetMode: 'manual',
    cleansePolicy: 'reactive',
    enabled: false,
  };
}

/** Backward-compatible hydration (~50 B optional sibling checkpoint field `assist`). */
export function hydrateAssistState(raw: unknown): AssistCheckpointState {
  const base = createDefaultAssistState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.targetMode === 'string' && VALID_TARGET_MODES.has(obj.targetMode)) {
    base.targetMode = obj.targetMode as AssistTargetMode;
  }
  if (typeof obj.cleansePolicy === 'string' && VALID_CLEANSE_POLICIES.has(obj.cleansePolicy)) {
    base.cleansePolicy = obj.cleansePolicy as AssistCleansePolicy;
  }
  base.enabled = Boolean(obj.enabled);
  return base;
}

export function serializeAssistState(state: AssistCheckpointState): AssistCheckpointState {
  return {
    targetMode: VALID_TARGET_MODES.has(state.targetMode) ? state.targetMode : 'manual',
    cleansePolicy: VALID_CLEANSE_POLICIES.has(state.cleansePolicy) ? state.cleansePolicy : 'reactive',
    enabled: Boolean(state.enabled),
  };
}

/** Normalized linear clamp [0, 1]. */
function linearCurve(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return clamp01((value - min) / (max - min));
}

/** Quadratic inverse curve favoring closer distances (1 at distance 0, dropping smoothly). */
function inverseQuadraticCurve(distance: number, maxRange: number): number {
  const norm = linearCurve(distance, 0, Math.max(1, maxRange));
  const inv = 1 - norm;
  return inv * inv;
}

/** Geometric mean of normalized considerations with multiplicative zero veto (IAUS pattern). */
function combineConsiderations(axes: readonly number[], prior = 1, temperature = 1): number {
  if (axes.length === 0 || prior <= 0) return 0;
  let product = 1;
  for (let i = 0; i < axes.length; i += 1) {
    const v = axes[i];
    if (!Number.isFinite(v) || v <= 0) return 0; // Zero veto
    product *= Math.min(1, v);
  }
  const geoMean = Math.pow(product, 1 / axes.length);
  return clamp01(prior * Math.pow(geoMean, temperature));
}

/**
 * Score an enemy candidate across 4 orthogonal considerations:
 * threat (boss + affix danger), execute (low HP finish), proximity, and reaction synergy.
 */
export function scoreEnemyTarget(
  enemy: EnemyThreatCandidate,
  maxRange = 240
): TargetUtilityScore {
  if (!enemy || !Number.isFinite(enemy.hp) || enemy.hp <= 0 || enemy.maxHp <= 0) {
    return {
      id: enemy?.id ?? -1,
      score: 0,
      axes: { threat: 0, execute: 0, proximity: 0, synergy: 0 },
    };
  }

  // Threat axis: boss baseline or max affix urgency weight (floor 0.25 for plain foes).
  let threat = enemy.isBoss ? 0.92 : 0.28;
  for (const affix of enemy.affixes || []) {
    const w = AFFIX_THREAT_WEIGHTS[affix] ?? 0.5;
    if (w > threat) threat = w;
  }

  // Execute axis: steeper bonus below 35% HP to clear dangerous elites cleanly.
  const hpRatio = clamp01(enemy.hp / enemy.maxHp);
  const execute = 0.25 + 0.75 * Math.pow(1 - hpRatio, 1.6);

  // Proximity axis: inverse quadratic so melee threats beat far-off adds.
  const proximity = 0.2 + 0.8 * inverseQuadraticCurve(Math.max(0, enemy.distance), maxRange);

  // Synergy axis: reward focusing targets already primed for G104 elemental reactions.
  const synergy = clamp01(0.35 + Math.min(3, Math.max(0, enemy.statusCount)) * 0.22);

  const score = combineConsiderations([threat, execute, proximity, synergy], 1, 1.15);
  return {
    id: enemy.id,
    score: Number(score.toFixed(4)),
    axes: {
      threat: Number(threat.toFixed(3)),
      execute: Number(execute.toFixed(3)),
      proximity: Number(proximity.toFixed(3)),
      synergy: Number(synergy.toFixed(3)),
    },
  };
}

/** Select best target according to active assist mode; returns null when manual override is active. */
export function selectPriorityTarget(
  state: AssistCheckpointState,
  candidates: readonly EnemyThreatCandidate[],
  options?: { manualTargetId?: number | null; maxRange?: number }
): TargetUtilityScore | null {
  if (!state.enabled || state.targetMode === 'manual') return null;
  if (options?.manualTargetId !== null && options?.manualTargetId !== undefined) {
    return null; // Explicit manual lock always takes precedence.
  }
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  if (state.targetMode === 'nearest') {
    let best: EnemyThreatCandidate | null = null;
    for (const c of candidates) {
      if (c.hp <= 0) continue;
      if (!best || c.distance < best.distance) best = c;
    }
    return best ? scoreEnemyTarget(best, options?.maxRange) : null;
  }

  let bestScore: TargetUtilityScore | null = null;
  for (const c of candidates) {
    const scored = scoreEnemyTarget(c, options?.maxRange);
    if (scored.score <= 0) continue;
    if (
      !bestScore ||
      scored.score > bestScore.score ||
      (scored.score === bestScore.score && scored.id < bestScore.id)
    ) {
      bestScore = scored;
    }
  }
  return bestScore;
}

/** Decide whether auto-flask cleanse should trigger proactively based on active hero debuff pressure. */
export function evaluateCleanseAssist(
  state: AssistCheckpointState,
  context: {
    hasChargedCleanseFlask: boolean;
    heroImmunityMs: number;
    debuffs: readonly { id: string; stacks: number }[];
    inBossFight: boolean;
    heroHpRatio: number;
  }
): CleanseAssistDecision {
  const none: CleanseAssistDecision = { shouldDrink: false, score: 0, reason: 'none' };
  if (
    !state.enabled ||
    state.cleansePolicy === 'off' ||
    !context.hasChargedCleanseFlask ||
    context.heroImmunityMs > 0 ||
    !Array.isArray(context.debuffs) ||
    context.debuffs.length === 0
  ) {
    return none;
  }

  let totalStacks = 0;
  let brittleStacks = 0;
  let hexStacks = 0;
  for (const d of context.debuffs) {
    const s = Math.max(0, Math.floor(d.stacks));
    totalStacks += s;
    if (d.id === 'brittle') brittleStacks += s;
    if (d.id === 'hexed') hexStacks += s;
  }

  if (state.cleansePolicy === 'boss_proactive' && context.inBossFight && brittleStacks >= 1) {
    return { shouldDrink: true, score: 0.92, reason: 'boss_brittle' };
  }
  if (hexStacks >= 2 && context.heroHpRatio < 0.75) {
    return { shouldDrink: true, score: 0.86, reason: 'hex_pressure' };
  }
  if (totalStacks >= 3 || (totalStacks >= 2 && context.heroHpRatio < 0.6)) {
    return { shouldDrink: true, score: 0.9, reason: 'critical_debuffs' };
  }

  return none;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
