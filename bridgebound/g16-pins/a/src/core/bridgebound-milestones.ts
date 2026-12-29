// bridgebound/g16-pins/a/src/core/bridgebound-milestones.ts
// G215: Pure Read-Only Prestige Milestone & Mastery Completion Tracker.
// Aggregates player completion across G105C catalysts, G108 codex, G138 titles,
// G160 bestiary mastery, and G212 relic lore dossiers without mutating state
// or adding checkpoint bytes.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import { MAX_TITLE_MASK, MILESTONE_TITLES } from './bridgebound-titles.ts';
import { RELIC_LORE_ENTRIES } from './bridgebound-relic-lore.ts';

export interface MilestoneCategoryProgress {
  readonly category: 'catalysts' | 'codex' | 'titles' | 'bestiary' | 'lore';
  readonly completed: number;
  readonly total: number;
  readonly ratio: number;
}

export interface PrestigeMilestoneReport {
  readonly totalCompleted: number;
  readonly totalItems: number;
  readonly overallRatio: number;
  readonly rank: 'initiate' | 'wayfarer' | 'warden' | 'sovereign';
  readonly categories: readonly MilestoneCategoryProgress[];
}

function popcount(mask: number): number {
  let v = (Number.isFinite(mask) ? Math.floor(mask) : 0) >>> 0;
  let c = 0;
  while (v !== 0) {
    v &= v - 1;
    c += 1;
  }
  return c;
}

function ratioOf(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Number(Math.min(1, Math.max(0, completed / total)).toFixed(3));
}

/**
 * Compute read-only mastery completion across content layers (0 B checkpoint overhead).
 */
export function computePrestigeMilestones(input: {
  unlockedCatalystsCount?: number;
  totalCatalystsCount?: number;
  codexMask?: number;
  codexTotal?: number;
  titlesMask?: number;
  bestiaryMasteryTiersSum?: number;
  bestiaryMaxTiersSum?: number;
  unlockedLoreCount?: number;
} = {}): PrestigeMilestoneReport {
  const catTotal = Math.max(1, Math.floor(input.totalCatalystsCount ?? 6));
  const catDone = Math.min(catTotal, Math.max(0, Math.floor(input.unlockedCatalystsCount ?? 0)));

  const codexTotal = Math.max(1, Math.floor(input.codexTotal ?? 10));
  const codexMask = Math.min((1 << codexTotal) - 1, Math.max(0, Math.floor(input.codexMask ?? 0)));
  const codexDone = Math.min(codexTotal, popcount(codexMask));

  const titleTotal = MILESTONE_TITLES.length;
  const titleMask = Math.min(MAX_TITLE_MASK, Math.max(0, Math.floor(input.titlesMask ?? 0)));
  const titleDone = Math.min(titleTotal, popcount(titleMask));

  const bestiaryMax = Math.max(1, Math.floor(input.bestiaryMaxTiersSum ?? 21));
  const bestiaryDone = Math.min(bestiaryMax, Math.max(0, Math.floor(input.bestiaryMasteryTiersSum ?? 0)));

  const loreTotal = RELIC_LORE_ENTRIES.length;
  const loreDone = Math.min(loreTotal, Math.max(0, Math.floor(input.unlockedLoreCount ?? 0)));

  const categories: MilestoneCategoryProgress[] = [
    { category: 'catalysts', completed: catDone, total: catTotal, ratio: ratioOf(catDone, catTotal) },
    { category: 'codex', completed: codexDone, total: codexTotal, ratio: ratioOf(codexDone, codexTotal) },
    { category: 'titles', completed: titleDone, total: titleTotal, ratio: ratioOf(titleDone, titleTotal) },
    { category: 'bestiary', completed: bestiaryDone, total: bestiaryMax, ratio: ratioOf(bestiaryDone, bestiaryMax) },
    { category: 'lore', completed: loreDone, total: loreTotal, ratio: ratioOf(loreDone, loreTotal) },
  ];

  const totalCompleted = catDone + codexDone + titleDone + bestiaryDone + loreDone;
  const totalItems = catTotal + codexTotal + titleTotal + bestiaryMax + loreTotal;
  const overallRatio = ratioOf(totalCompleted, totalItems);

  const rank: PrestigeMilestoneReport['rank'] =
    overallRatio >= 0.85
      ? 'sovereign'
      : overallRatio >= 0.55
        ? 'warden'
        : overallRatio >= 0.25
          ? 'wayfarer'
          : 'initiate';

  return {
    totalCompleted,
    totalItems,
    overallRatio,
    rank,
    categories,
  };
}
