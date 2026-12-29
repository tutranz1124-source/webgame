// bridgebound/g16-pins/a/src/core/bridgebound-titles.ts
// G138: Compact Milestone Title & Badge Bitmask Registry.
// Tracks organic prestige titles earned across G105-G135 without cluttering legacy saves.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type MilestoneTitleId =
  | 'guard_breaker'
  | 'hex_breaker'
  | 'shrine_survivor'
  | 'caravan_warden'
  | 'gold_split_runner'
  | 'pact_ascendant'
  | 'catalyst_architect'
  | 'razor_slip'
  | 'chronicle_keeper'
  | 'phase_master';

export interface MilestoneTitleDef {
  readonly id: MilestoneTitleId;
  readonly bit: number;
  readonly label: string;
  readonly symbol: string;
  readonly requirement: string;
}

export interface TitleCheckpointState {
  unlockedMask: number;
  activeTitleId: MilestoneTitleId | null;
}

export interface TitleProgressSignals {
  staggerBreaksTotal?: number;
  debuffsCleansedTotal?: number;
  cursedShrineClears?: number;
  caravanWins?: number;
  goldSplitsEarned?: number;
  bestHeatCleared?: number;
  unlockedCatalystsCount?: number;
  perfectDodgesRun?: number;
  streakDays?: number;
  patternsInterrupted?: number;
}

export const TITLE_SAVE_EVENTS = [
  'milestone_title_unlocked',
  'milestone_title_equipped',
] as const;

export const MILESTONE_TITLES: readonly MilestoneTitleDef[] = [
  { id: 'guard_breaker', bit: 1 << 0, label: 'Guard Breaker', symbol: '◈', requirement: 'Trigger 5 Boss Stagger-Breaks' },
  { id: 'hex_breaker', bit: 1 << 1, label: 'Hex Breaker', symbol: '⛨', requirement: 'Cleanse 10 hero debuffs' },
  { id: 'shrine_survivor', bit: 1 << 2, label: 'Shrine Survivor', symbol: '◆', requirement: 'Survive 1 Cursed Shrine pact' },
  { id: 'caravan_warden', bit: 1 << 3, label: 'Caravan Warden', symbol: '■', requirement: 'Win 3 Caravan Ambush holdouts' },
  { id: 'gold_split_runner', bit: 1 << 4, label: 'Gold Split Runner', symbol: '▲', requirement: 'Record 3 Gold Rush segments' },
  { id: 'pact_ascendant', bit: 1 << 5, label: 'Pact Ascendant', symbol: '✦', requirement: 'Clear Heat 6 or higher' },
  { id: 'catalyst_architect', bit: 1 << 6, label: 'Catalyst Architect', symbol: '⬡', requirement: 'Unlock 4 Reaction Catalysts' },
  { id: 'razor_slip', bit: 1 << 7, label: 'Razor Slip', symbol: '△', requirement: 'Chain 5 Perfect-Dodge Echoes in one run' },
  { id: 'chronicle_keeper', bit: 1 << 8, label: 'Chronicle Keeper', symbol: '●', requirement: 'Reach a 3-day Daily Challenge streak' },
  { id: 'phase_master', bit: 1 << 9, label: 'Phase Master', symbol: '◎', requirement: 'Interrupt 3 boss attack patterns' },
] as const;

export const MAX_TITLE_MASK = (1 << MILESTONE_TITLES.length) - 1;
const TITLE_BY_ID: ReadonlyMap<string, MilestoneTitleDef> = new Map(
  MILESTONE_TITLES.map((t) => [t.id, t])
);

export function createDefaultTitleState(): TitleCheckpointState {
  return {
    unlockedMask: 0,
    activeTitleId: null,
  };
}

/** Backward-compatible hydration (~25-45 B optional sibling checkpoint field `titles`). */
export function hydrateTitleState(raw: unknown): TitleCheckpointState {
  const base = createDefaultTitleState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const mask = clampInt(obj.unlockedMask, 0, MAX_TITLE_MASK);
  let activeTitleId: MilestoneTitleId | null = null;
  if (typeof obj.activeTitleId === 'string') {
    const def = TITLE_BY_ID.get(obj.activeTitleId);
    if (def && (mask & def.bit) !== 0) {
      activeTitleId = def.id;
    }
  }
  return { unlockedMask: mask, activeTitleId };
}

export function serializeTitleState(state: TitleCheckpointState): TitleCheckpointState {
  const mask = clampInt(state.unlockedMask, 0, MAX_TITLE_MASK);
  const activeDef = state.activeTitleId ? TITLE_BY_ID.get(state.activeTitleId) : undefined;
  return {
    unlockedMask: mask,
    activeTitleId: activeDef && (mask & activeDef.bit) !== 0 ? activeDef.id : null,
  };
}

/** Evaluate cross-module milestones and auto-equip the first unlocked title if none is active. */
export function evaluateMilestoneTitles(
  state: TitleCheckpointState,
  signals: TitleProgressSignals
): { newlyUnlocked: MilestoneTitleId[]; eventName: 'milestone_title_unlocked' | null } {
  const checks: Array<[MilestoneTitleId, boolean]> = [
    ['guard_breaker', (signals.staggerBreaksTotal ?? 0) >= 5],
    ['hex_breaker', (signals.debuffsCleansedTotal ?? 0) >= 10],
    ['shrine_survivor', (signals.cursedShrineClears ?? 0) >= 1],
    ['caravan_warden', (signals.caravanWins ?? 0) >= 3],
    ['gold_split_runner', (signals.goldSplitsEarned ?? 0) >= 3],
    ['pact_ascendant', (signals.bestHeatCleared ?? 0) >= 6],
    ['catalyst_architect', (signals.unlockedCatalystsCount ?? 0) >= 4],
    ['razor_slip', (signals.perfectDodgesRun ?? 0) >= 5],
    ['chronicle_keeper', (signals.streakDays ?? 0) >= 3],
    ['phase_master', (signals.patternsInterrupted ?? 0) >= 3],
  ];

  const newlyUnlocked: MilestoneTitleId[] = [];
  for (const [id, met] of checks) {
    if (!met) continue;
    const def = TITLE_BY_ID.get(id);
    if (!def || (state.unlockedMask & def.bit) !== 0) continue;
    state.unlockedMask |= def.bit;
    newlyUnlocked.push(id);
    if (state.activeTitleId === null) {
      state.activeTitleId = id;
    }
  }

  return {
    newlyUnlocked,
    eventName: newlyUnlocked.length > 0 ? 'milestone_title_unlocked' : null,
  };
}

export function equipMilestoneTitle(
  state: TitleCheckpointState,
  titleId: MilestoneTitleId | null
): { ok: boolean; eventName: 'milestone_title_equipped' | null } {
  if (titleId === null) {
    state.activeTitleId = null;
    return { ok: true, eventName: 'milestone_title_equipped' };
  }
  const def = TITLE_BY_ID.get(titleId);
  if (!def || (state.unlockedMask & def.bit) === 0) {
    return { ok: false, eventName: null };
  }
  state.activeTitleId = def.id;
  return { ok: true, eventName: 'milestone_title_equipped' };
}

export function formatActiveTitleBadge(state: TitleCheckpointState): string | null {
  if (!state.activeTitleId) return null;
  const def = TITLE_BY_ID.get(state.activeTitleId);
  if (!def || (state.unlockedMask & def.bit) === 0) return null;
  return `${def.symbol} ${def.label}`;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
