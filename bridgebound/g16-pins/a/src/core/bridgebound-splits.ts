// bridgebound/g16-pins/a/src/core/bridgebound-splits.ts
// G112: Ghost Run Delta Splits, Gold Segments & Sum of Best pacing tracker for 7-Boss Rush.
// Design reference:
// - LiveSplit/LiveSplit (LiveSplitStateHelper.cs: cumulative split delta, segment delta,
//   best segment / "Gold Split", and Sum of Best comparison model).
// - Okabe-Ito CUD palette + shape/symbol redundancy (no color-only state cues).
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type SplitPaceKind = 'ahead_gaining' | 'ahead_losing' | 'behind_gaining' | 'behind_losing' | 'gold' | 'neutral';

export interface SplitsCheckpointState {
  /** Best total 7-Boss Rush clear time in deciseconds (100ms units), or null if unset. */
  bestTotalDs: number | null;
  /** Cumulative elapsed deciseconds at each of the 7 boss clears in the PB run. */
  bestSplitDs: Array<number | null>;
  /** Fastest individual segment deciseconds ever recorded for each boss slot (0..6). */
  bestSegmentDs: Array<number | null>;
  /** Rush tier at which `bestTotalDs` was recorded. */
  bestTotalTier: number;
}

export interface ActiveSplitsRun {
  active: boolean;
  rushTier: number;
  elapsedMs: number;
  lastSplitMs: number;
  currentBossIdx: number;
  /** Live segment timings completed in this run (deciseconds). */
  completedSplitDs: Array<number | null>;
  completedSegmentDs: Array<number | null>;
}

export interface SplitDeltaReadout {
  bossIndex: number;
  splitDs: number;
  segmentDs: number;
  /** Cumulative delta vs PB run (negative = ahead). */
  splitDeltaDs: number | null;
  /** Individual boss segment delta vs PB segment (negative = faster). */
  segmentDeltaDs: number | null;
  isGoldSegment: boolean;
  pace: SplitPaceKind;
  /** Non-color signifier symbol + formatted delta text for HUD readability. */
  symbol: string;
  label: string;
  accentHex: string;
}

export interface SplitCompletionResult {
  split: SplitDeltaReadout;
  rushFinished: boolean;
  newPersonalBest: boolean;
  sumOfBestDs: number | null;
  eventName: 'rush_split_gold' | 'rush_pb_split' | null;
}

export const SPLITS_SAVE_EVENTS = ['rush_split_gold', 'rush_pb_split'] as const;

export const BOSS_SPLIT_COUNT = 7;
export const MAX_SPLIT_DS = 36_000; // 1 hour max cap in deciseconds.

const PACE_STYLE: Readonly<Record<SplitPaceKind, { symbol: string; hex: string }>> = {
  gold: { symbol: '◆', hex: '#F0E442' },
  ahead_gaining: { symbol: '▲', hex: '#009E73' },
  ahead_losing: { symbol: '△', hex: '#56B4E9' },
  behind_gaining: { symbol: '▽', hex: '#E69F00' },
  behind_losing: { symbol: '▼', hex: '#D55E00' },
  neutral: { symbol: '●', hex: '#CBD5E1' },
} as const;

function emptySplitArray(): Array<number | null> {
  return [null, null, null, null, null, null, null];
}

export function createDefaultSplitsState(): SplitsCheckpointState {
  return {
    bestTotalDs: null,
    bestSplitDs: emptySplitArray(),
    bestSegmentDs: emptySplitArray(),
    bestTotalTier: 0,
  };
}

export function createActiveSplitsRun(rushTier = 0): ActiveSplitsRun {
  return {
    active: false,
    rushTier: Math.max(0, Math.floor(Number.isFinite(rushTier) ? rushTier : 0)),
    elapsedMs: 0,
    lastSplitMs: 0,
    currentBossIdx: 0,
    completedSplitDs: emptySplitArray(),
    completedSegmentDs: emptySplitArray(),
  };
}

export function startSplitsRun(run: ActiveSplitsRun, rushTier = 0): void {
  run.active = true;
  run.rushTier = Math.max(0, Math.floor(Number.isFinite(rushTier) ? rushTier : 0));
  run.elapsedMs = 0;
  run.lastSplitMs = 0;
  run.currentBossIdx = 0;
  run.completedSplitDs = emptySplitArray();
  run.completedSegmentDs = emptySplitArray();
}

/** Pause-safe elapsed clock advance via explicit `dtMs` inside `!paused` simulation updates. */
export function tickSplitsRun(run: ActiveSplitsRun, dtMs: number): void {
  if (!run.active || !Number.isFinite(dtMs) || dtMs <= 0) return;
  run.elapsedMs += dtMs;
}

/** Backward-compatible hydration (~45-100 B optional sibling checkpoint field `splits`). */
export function hydrateSplitsState(raw: unknown): SplitsCheckpointState {
  const base = createDefaultSplitsState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  base.bestTotalDs = sanitizeNullableDs(obj.bestTotalDs);
  base.bestSplitDs = sanitizeSplitArray(obj.bestSplitDs);
  base.bestSegmentDs = sanitizeSplitArray(obj.bestSegmentDs);
  base.bestTotalTier = clampInt(obj.bestTotalTier, 0, 10_000);
  return base;
}

export function serializeSplitsState(state: SplitsCheckpointState): SplitsCheckpointState {
  return {
    bestTotalDs: sanitizeNullableDs(state.bestTotalDs),
    bestSplitDs: sanitizeSplitArray(state.bestSplitDs),
    bestSegmentDs: sanitizeSplitArray(state.bestSegmentDs),
    bestTotalTier: clampInt(state.bestTotalTier, 0, 10_000),
  };
}

/** Compute LiveSplit-style Sum of Best (null if any of the 7 boss slots has never been recorded). */
export function computeSumOfBestDs(state: SplitsCheckpointState): number | null {
  let total = 0;
  for (let i = 0; i < BOSS_SPLIT_COUNT; i += 1) {
    const seg = state.bestSegmentDs[i];
    if (seg === null) return null;
    total += seg;
  }
  return total;
}

/** Record completion of the current Boss Rush slot and evaluate delta / Gold / PB status. */
export function recordBossSplit(
  checkpoint: SplitsCheckpointState,
  run: ActiveSplitsRun
): SplitCompletionResult | null {
  if (!run.active || run.currentBossIdx < 0 || run.currentBossIdx >= BOSS_SPLIT_COUNT) {
    return null;
  }

  const idx = run.currentBossIdx;
  const splitDs = clampInt(Math.round(run.elapsedMs / 100), 1, MAX_SPLIT_DS);
  const segMs = Math.max(100, run.elapsedMs - run.lastSplitMs);
  const segmentDs = clampInt(Math.round(segMs / 100), 1, MAX_SPLIT_DS);

  run.completedSplitDs[idx] = splitDs;
  run.completedSegmentDs[idx] = segmentDs;
  run.lastSplitMs = run.elapsedMs;
  run.currentBossIdx += 1;

  const pbSplit = checkpoint.bestSplitDs[idx];
  const prevPbSplit = idx > 0 ? checkpoint.bestSplitDs[idx - 1] : 0;
  const pbSegment =
    pbSplit !== null && prevPbSplit !== null && pbSplit >= prevPbSplit
      ? pbSplit - prevPbSplit
      : null;

  const splitDeltaDs = pbSplit !== null ? splitDs - pbSplit : null;
  const segmentDeltaDs = pbSegment !== null ? segmentDs - pbSegment : null;

  const prevBestSeg = checkpoint.bestSegmentDs[idx];
  const isGoldSegment = prevBestSeg === null || segmentDs < prevBestSeg;
  if (isGoldSegment) {
    checkpoint.bestSegmentDs[idx] = segmentDs;
  }

  const pace = classifyPace(splitDeltaDs, segmentDeltaDs, isGoldSegment);
  const style = PACE_STYLE[pace];
  const label = formatSplitDeltaLabel(idx + 1, splitDeltaDs, isGoldSegment);

  let rushFinished = false;
  let newPersonalBest = false;
  let eventName: 'rush_split_gold' | 'rush_pb_split' | null =
    isGoldSegment && prevBestSeg !== null ? 'rush_split_gold' : null;

  if (run.currentBossIdx >= BOSS_SPLIT_COUNT) {
    rushFinished = true;
    run.active = false;
    if (checkpoint.bestTotalDs === null || splitDs < checkpoint.bestTotalDs) {
      newPersonalBest = true;
      checkpoint.bestTotalDs = splitDs;
      checkpoint.bestTotalTier = run.rushTier;
      checkpoint.bestSplitDs = [...run.completedSplitDs];
      eventName = 'rush_pb_split';
    }
  }

  return {
    split: {
      bossIndex: idx,
      splitDs,
      segmentDs,
      splitDeltaDs,
      segmentDeltaDs,
      isGoldSegment,
      pace,
      symbol: style.symbol,
      label,
      accentHex: style.hex,
    },
    rushFinished,
    newPersonalBest,
    sumOfBestDs: computeSumOfBestDs(checkpoint),
    eventName,
  };
}

/**
 * Live HUD preview comparing the in-progress boss fight against the PB split time
 * (mirrors LiveSplit's live segment delta display once you cross your PB pace).
 */
export function getLiveSplitPace(
  checkpoint: SplitsCheckpointState,
  run: ActiveSplitsRun
): { active: boolean; bossNumber: number; liveDeltaDs: number | null; behindPb: boolean; label: string } {
  if (!run.active || run.currentBossIdx >= BOSS_SPLIT_COUNT) {
    return { active: false, bossNumber: 0, liveDeltaDs: null, behindPb: false, label: '' };
  }
  const idx = run.currentBossIdx;
  const elapsedDs = Math.round(run.elapsedMs / 100);
  const pbSplit = checkpoint.bestSplitDs[idx];
  const liveDeltaDs = pbSplit !== null ? elapsedDs - pbSplit : null;
  const behindPb = liveDeltaDs !== null && liveDeltaDs > 0;
  const formatted = liveDeltaDs !== null ? formatSignedDs(liveDeltaDs) : formatDs(elapsedDs);
  return {
    active: true,
    bossNumber: idx + 1,
    liveDeltaDs,
    behindPb,
    label: `B${idx + 1}/7 ${behindPb ? '▼ ' : ''}${formatted}`,
  };
}

export function formatDs(ds: number): string {
  const safe = Math.max(0, Math.round(ds));
  const totalSec = Math.floor(safe / 10);
  const tenths = safe % 10;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) {
    return `${mins}:${String(secs).padStart(2, '0')}.${tenths}s`;
  }
  return `${secs}.${tenths}s`;
}

export function formatSignedDs(deltaDs: number): string {
  const sign = deltaDs > 0 ? '+' : deltaDs < 0 ? '-' : '';
  return `${sign}${formatDs(Math.abs(deltaDs))}`;
}

function formatSplitDeltaLabel(bossNum: number, deltaDs: number | null, isGold: boolean): string {
  if (isGold && deltaDs === null) return `B${bossNum} ◆ GOLD`;
  if (deltaDs === null) return `B${bossNum} ● NEW`;
  const tag = isGold ? ' GOLD' : '';
  return `B${bossNum} ${formatSignedDs(deltaDs)}${tag}`;
}

function classifyPace(
  splitDeltaDs: number | null,
  segmentDeltaDs: number | null,
  isGold: boolean
): SplitPaceKind {
  if (isGold && splitDeltaDs !== null) return 'gold';
  if (splitDeltaDs === null) return 'neutral';
  const gaining = segmentDeltaDs !== null ? segmentDeltaDs <= 0 : splitDeltaDs <= 0;
  if (splitDeltaDs <= 0) return gaining ? 'ahead_gaining' : 'ahead_losing';
  return gaining ? 'behind_gaining' : 'behind_losing';
}

function sanitizeNullableDs(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) return null;
  return clampInt(raw, 1, MAX_SPLIT_DS);
}

function sanitizeSplitArray(raw: unknown): Array<number | null> {
  const out = emptySplitArray();
  if (!Array.isArray(raw)) return out;
  for (let i = 0; i < Math.min(BOSS_SPLIT_COUNT, raw.length); i += 1) {
    out[i] = sanitizeNullableDs(raw[i]);
  }
  return out;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
