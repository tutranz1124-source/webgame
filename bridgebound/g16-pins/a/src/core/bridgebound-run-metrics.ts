// bridgebound/g16-pins/a/src/core/bridgebound-run-metrics.ts
// G178: Zero-Log Expedition Telemetry & Efficiency Summary Ledger.
// Tracks numerical damage/healing/uptime metrics via explicit dtMs accumulation
// (zero wall-clock timers, zero raw log arrays) for post-run analytics and G120 cards.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type DamageOutSource = 'melee' | 'reaction' | 'catalyst' | 'counter' | 'dot' | 'ultimate';
export type HealSource = 'flask' | 'regen' | 'shrine' | 'talent';
export type DamageInSource = 'melee' | 'hazard' | 'dot' | 'affix';

export interface RunMetricsState {
  damageOut: Record<DamageOutSource, number>;
  healingIn: Record<HealSource, number>;
  damageIn: Record<DamageInSource, number>;
  hitsLanded: number;
  crits: number;
  reactions: number;
  staggerBreaks: number;
  perfectDodges: number;
  cleanses: number;
  flaskUses: number;
  bossesSlain: number;
  activeCombatMs: number;
  wardActiveMs: number;
  staggerActiveMs: number;
  feverActiveMs: number;
}

export interface RunMetricsSummary {
  totalDamageOut: number;
  totalDamageIn: number;
  totalHealingIn: number;
  topDamageSource: DamageOutSource | 'none';
  combatSeconds: number;
  dps: number;
  critRatePct: number;
  wardUptimePct: number;
  staggerUptimePct: number;
  feverUptimePct: number;
  damagePerFlask: number;
  reactionsPerBoss: number;
  avgBossTimeSec: number | null;
}

function posFinite(n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
}

export function createRunMetricsState(): RunMetricsState {
  return {
    damageOut: { melee: 0, reaction: 0, catalyst: 0, counter: 0, dot: 0, ultimate: 0 },
    healingIn: { flask: 0, regen: 0, shrine: 0, talent: 0 },
    damageIn: { melee: 0, hazard: 0, dot: 0, affix: 0 },
    hitsLanded: 0,
    crits: 0,
    reactions: 0,
    staggerBreaks: 0,
    perfectDodges: 0,
    cleanses: 0,
    flaskUses: 0,
    bossesSlain: 0,
    activeCombatMs: 0,
    wardActiveMs: 0,
    staggerActiveMs: 0,
    feverActiveMs: 0,
  };
}

export function recordDamageDealt(
  state: RunMetricsState,
  source: DamageOutSource,
  amount: number,
  options?: { isCrit?: boolean; isReaction?: boolean }
): void {
  const dmg = posFinite(amount);
  if (dmg <= 0) return;
  if (Object.prototype.hasOwnProperty.call(state.damageOut, source)) {
    state.damageOut[source] += dmg;
  }
  state.hitsLanded += 1;
  if (options?.isCrit) state.crits += 1;
  if (options?.isReaction) state.reactions += 1;
}

export function recordDamageTaken(
  state: RunMetricsState,
  source: DamageInSource,
  amount: number
): void {
  const dmg = posFinite(amount);
  if (dmg <= 0) return;
  if (Object.prototype.hasOwnProperty.call(state.damageIn, source)) {
    state.damageIn[source] += dmg;
  }
}

export function recordHealing(
  state: RunMetricsState,
  source: HealSource,
  amount: number
): void {
  const heal = posFinite(amount);
  if (heal <= 0) return;
  if (Object.prototype.hasOwnProperty.call(state.healingIn, source)) {
    state.healingIn[source] += heal;
  }
}

/** Advance uptime clocks strictly via pause-safe `dtMs`. */
export function tickRunMetricsTimers(
  state: RunMetricsState,
  dtMs: number,
  flags: { paused?: boolean; inCombat?: boolean; wardActive?: boolean; bossStaggered?: boolean; inFever?: boolean }
): void {
  if (flags.paused || !flags.inCombat) return;
  const dt = posFinite(dtMs);
  if (dt <= 0) return;

  state.activeCombatMs += dt;
  if (flags.wardActive) state.wardActiveMs += dt;
  if (flags.bossStaggered) state.staggerActiveMs += dt;
  if (flags.inFever) state.feverActiveMs += dt;
}

/** Derive read-only efficiency & uptime summary without mutating counters. */
export function computeRunMetricsSummary(state: RunMetricsState): RunMetricsSummary {
  const outKeys: DamageOutSource[] = ['melee', 'reaction', 'catalyst', 'counter', 'dot', 'ultimate'];
  let totalDamageOut = 0;
  let topDamageSource: DamageOutSource | 'none' = 'none';
  let topValue = 0;

  for (const k of outKeys) {
    const v = posFinite(state.damageOut[k]);
    totalDamageOut += v;
    if (v > topValue) {
      topValue = v;
      topDamageSource = k;
    }
  }

  const totalDamageIn =
    posFinite(state.damageIn.melee) +
    posFinite(state.damageIn.hazard) +
    posFinite(state.damageIn.dot) +
    posFinite(state.damageIn.affix);

  const totalHealingIn =
    posFinite(state.healingIn.flask) +
    posFinite(state.healingIn.regen) +
    posFinite(state.healingIn.shrine) +
    posFinite(state.healingIn.talent);

  const combatSeconds = state.activeCombatMs / 1000;
  const pct = (partMs: number): number =>
    state.activeCombatMs > 0
      ? Number(Math.min(100, (partMs / state.activeCombatMs) * 100).toFixed(1))
      : 0;

  return {
    totalDamageOut: Math.round(totalDamageOut),
    totalDamageIn: Math.round(totalDamageIn),
    totalHealingIn: Math.round(totalHealingIn),
    topDamageSource,
    combatSeconds: Number(combatSeconds.toFixed(1)),
    dps: combatSeconds >= 0.5 ? Math.round(totalDamageOut / combatSeconds) : Math.round(totalDamageOut),
    critRatePct: state.hitsLanded > 0 ? Number(((state.crits / state.hitsLanded) * 100).toFixed(1)) : 0,
    wardUptimePct: pct(state.wardActiveMs),
    staggerUptimePct: pct(state.staggerActiveMs),
    feverUptimePct: pct(state.feverActiveMs),
    damagePerFlask: state.flaskUses > 0 ? Math.round(totalDamageOut / state.flaskUses) : Math.round(totalDamageOut),
    reactionsPerBoss: state.bossesSlain > 0 ? Number((state.reactions / state.bossesSlain).toFixed(2)) : state.reactions,
    avgBossTimeSec: state.bossesSlain > 0 && combatSeconds > 0
      ? Number((combatSeconds / state.bossesSlain).toFixed(1))
      : null,
  };
}
