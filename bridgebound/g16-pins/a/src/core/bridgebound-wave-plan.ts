// bridgebound/g16-pins/a/src/core/bridgebound-wave-plan.ts
// G190: Deterministic Pre-Wave Composition & Silhouette-Diversity Planner.
// Combines G126 credit budgets, G105A realm affix pools, and G184 compound combo caps
// so spawned waves stay readable and varied without relying on wall-clock timers.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import {
  DIRECTOR_ARCHETYPES,
  type DirectorEnemyTier,
} from './bridgebound-director.ts';
import {
  rollEncounterAffixes,
  type ActiveEncounterAffixes,
  type BridgeRealm,
} from './bridgebound-affixes.ts';
import { resolveAffixCombo, type AffixComboId } from './bridgebound-affix-synergy.ts';

export interface WaveSlotPlan {
  readonly slot: number;
  readonly archetype: DirectorEnemyTier;
  readonly creditCost: number;
  readonly isElite: boolean;
  readonly affixes: ActiveEncounterAffixes | null;
  readonly compoundCombo: AffixComboId | null;
}

export interface WavePlanResult {
  readonly seed: string | number;
  readonly stage: number;
  readonly realm: BridgeRealm;
  readonly rushTier: number;
  readonly creditsSpent: number;
  readonly creditsRemaining: number;
  readonly slots: WaveSlotPlan[];
  readonly distinctArchetypes: number;
  readonly compoundComboCount: number;
  readonly silhouetteBalanced: boolean;
}

export const MAX_WAVE_SLOTS = 8;
export const MAX_COMPOUND_COMBOS_PER_WAVE = 2;

function fnv1a(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 0x9e3779b9 : h >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically plan a wave within a credit budget while capping compound affix combos
 * and encouraging distinct silhouette archetypes at stage 2+.
 */
export function planEncounterWave(params: {
  seed: string | number;
  stage: number;
  realm: BridgeRealm;
  rushTier: number;
  heat?: number;
  creditsBudget: number;
  forceDoubleAffix?: boolean;
  maxSlots?: number;
}): WavePlanResult {
  const stage = Math.max(1, Math.floor(Number.isFinite(params.stage) ? params.stage : 1));
  const tier = Math.max(0, Math.floor(Number.isFinite(params.rushTier) ? params.rushTier : 0));
  const heat = Math.max(0, Math.floor(Number.isFinite(params.heat) ? (params.heat as number) : 0));
  const slotCap = Math.min(MAX_WAVE_SLOTS, Math.max(1, Math.floor(params.maxSlots ?? MAX_WAVE_SLOTS)));
  let remaining = Math.max(0, Number.isFinite(params.creditsBudget) ? params.creditsBudget : 0);

  const eligible = DIRECTOR_ARCHETYPES.filter((a) => a.minStage <= stage);
  const rng = mulberry32(fnv1a(`g190:${params.seed}:s${stage}:t${tier}:h${heat}:${params.realm}`));

  const slots: WaveSlotPlan[] = [];
  const usedArchetypes = new Set<DirectorEnemyTier>();
  let creditsSpent = 0;
  let compoundComboCount = 0;

  for (let i = 0; i < slotCap; i += 1) {
    const affordable = eligible.filter((a) => a.creditCost <= remaining);
    if (affordable.length === 0) break;

    // Prefer an unrepresented silhouette archetype early in the wave.
    const novel = affordable.filter((a) => !usedArchetypes.has(a.id));
    const pool = stage >= 2 && novel.length > 0 && i < 3 ? novel : affordable;

    let totalWeight = 0;
    for (const item of pool) totalWeight += item.weight;
    let roll = rng() * totalWeight;
    let picked = pool[pool.length - 1];
    for (const item of pool) {
      roll -= item.weight;
      if (roll <= 0) {
        picked = item;
        break;
      }
    }

    remaining -= picked.creditCost;
    creditsSpent += picked.creditCost;
    usedArchetypes.add(picked.id);

    const isElite = picked.id === 'elite' || picked.id === 'brute' || (tier >= 2 && i === 0);
    let affixBundle: ActiveEncounterAffixes | null = null;
    let comboId: AffixComboId | null = null;

    if (isElite) {
      affixBundle = rollEncounterAffixes({
        realm: params.realm,
        rushTier: params.forceDoubleAffix ? Math.max(2, tier) : tier,
        encounterIndex: stage * 16 + i,
        isBoss: false,
        runSeed: params.seed,
      });
      const resolved = resolveAffixCombo(affixBundle.affixes);
      if (resolved) {
        if (compoundComboCount >= MAX_COMPOUND_COMBOS_PER_WAVE) {
          // Trim to primary affix to keep compound readability bounded per wave.
          affixBundle = {
            ...affixBundle,
            affixes: affixBundle.affixes.slice(0, 1),
          };
        } else {
          comboId = resolved.id;
          compoundComboCount += 1;
        }
      }
    }

    slots.push({
      slot: i,
      archetype: picked.id,
      creditCost: picked.creditCost,
      isElite,
      affixes: affixBundle,
      compoundCombo: comboId,
    });
  }

  return {
    seed: params.seed,
    stage,
    realm: params.realm,
    rushTier: tier,
    creditsSpent,
    creditsRemaining: Number(remaining.toFixed(2)),
    slots,
    distinctArchetypes: usedArchetypes.size,
    compoundComboCount,
    silhouetteBalanced: slots.length <= 1 || usedArchetypes.size >= Math.min(2, slots.length),
  };
}
