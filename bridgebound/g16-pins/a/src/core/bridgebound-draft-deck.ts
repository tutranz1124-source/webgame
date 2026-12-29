// bridgebound/g16-pins/a/src/core/bridgebound-draft-deck.ts
// G169: Deterministic 1-of-3 Run Modifier Draft Card Generator.
// Combines weighted rarity tiers, anti-duplicate exclusion masks, PRD rarity pity (G151),
// and mandatory upside + tradeoff tags so choices stay strategic rather than strictly dominant.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import {
  createDefaultPityState,
  rollPityChannel,
  type PityCheckpointState,
} from './bridgebound-pity.ts';

export type DraftRarity = 'common' | 'rare' | 'epic';

export type DraftCardId =
  | 'brittle_edge'
  | 'iron_vow'
  | 'volatile_vial'
  | 'ashen_tempo'
  | 'frost_anchor'
  | 'blood_pact'
  | 'focused_ward'
  | 'quick_step'
  | 'shatter_lens'
  | 'gilded_burden'
  | 'echo_sigil'
  | 'thin_margin';

export interface DraftCardDef {
  readonly id: DraftCardId;
  readonly name: string;
  readonly rarity: DraftRarity;
  readonly upside: string;
  readonly tradeoff: string;
  readonly tag: 'offense' | 'defense' | 'flask' | 'reaction' | 'economy';
}

export interface DraftOffer {
  offerIndex: number;
  cards: DraftCardId[];
  rerollsUsed: number;
}

export interface DraftCheckpointState {
  takenIds: DraftCardId[];
  banishedIds: DraftCardId[];
  activeOffer: DraftOffer | null;
  offerCounter: number;
  rerollsLeft: number;
}

export interface DraftPickResult {
  ok: boolean;
  picked: DraftCardDef | null;
  reason: string | null;
  eventName: 'draft_card_picked' | null;
}

export interface DraftRerollResult {
  ok: boolean;
  offer: DraftCardDef[];
  rerollsLeft: number;
  reason: string | null;
  eventName: 'draft_rerolled' | null;
}

export const DRAFT_SAVE_EVENTS = ['draft_card_picked', 'draft_rerolled'] as const;

export const MAX_DRAFT_OFFER_SIZE = 3;
export const MAX_DRAFT_TAKEN = 12;
export const DEFAULT_DRAFT_REROLLS = 2;

export const DRAFT_CARDS: readonly DraftCardDef[] = [
  { id: 'brittle_edge', name: 'Brittle Edge', rarity: 'common', upside: '+18% reaction damage', tradeoff: '-8% max HP', tag: 'reaction' },
  { id: 'iron_vow', name: 'Iron Vow', rarity: 'common', upside: '+22% armor rating', tradeoff: '-8% attack speed', tag: 'defense' },
  { id: 'volatile_vial', name: 'Volatile Vial', rarity: 'common', upside: '+20% flask charge gain', tradeoff: '-12% heal potency', tag: 'flask' },
  { id: 'ashen_tempo', name: 'Ashen Tempo', rarity: 'common', upside: '+14% attack speed', tradeoff: '+10% incoming DoT', tag: 'offense' },
  { id: 'frost_anchor', name: 'Frost Anchor', rarity: 'rare', upside: '+30% chill duration & +15% poise dmg', tradeoff: '-10% dash distance', tag: 'reaction' },
  { id: 'blood_pact', name: 'Blood Pact', rarity: 'rare', upside: '+25% bleed burst on elites', tradeoff: 'Flask heals reduced 10%', tag: 'offense' },
  { id: 'focused_ward', name: 'Focused Ward', rarity: 'rare', upside: 'Cleanse Ward +1.2s duration', tradeoff: 'Flask cooldown +15%', tag: 'flask' },
  { id: 'quick_step', name: 'Quick Step', rarity: 'rare', upside: 'Perfect-Dodge window +35ms', tradeoff: '-6% base armor', tag: 'defense' },
  { id: 'shatter_lens', name: 'Shatter Lens', rarity: 'epic', upside: 'Thermal Shatter +45% poise & crit', tradeoff: 'Boss phase-2 windups 8% brisker', tag: 'reaction' },
  { id: 'gilded_burden', name: 'Gilded Burden', rarity: 'epic', upside: '+40% Seal & Gold yield', tradeoff: 'Enemies gain +18% max HP', tag: 'economy' },
  { id: 'echo_sigil', name: 'Echo Sigil', rarity: 'epic', upside: 'Stagger-break refunds 30% flasks', tradeoff: 'Max flask charge cap -10%', tag: 'flask' },
  { id: 'thin_margin', name: 'Thin Margin', rarity: 'epic', upside: '+35% damage below 55% HP', tradeoff: 'Max HP capped at -15%', tag: 'offense' },
] as const;

const CARD_BY_ID: ReadonlyMap<DraftCardId, DraftCardDef> = new Map(
  DRAFT_CARDS.map((c) => [c.id, c])
);
const VALID_CARD_IDS: ReadonlySet<string> = new Set(DRAFT_CARDS.map((c) => c.id));

function fnvMix(seedStr: string): number {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h === 0 ? 0x9e3779b9 : h >>> 0;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDefaultDraftState(initialRerolls = DEFAULT_DRAFT_REROLLS): DraftCheckpointState {
  return {
    takenIds: [],
    banishedIds: [],
    activeOffer: null,
    offerCounter: 0,
    rerollsLeft: Math.max(0, Math.min(20, Math.floor(initialRerolls))),
  };
}

/** Backward-compatible hydration (~40-260 B optional sibling field `draftDeck`). */
export function hydrateDraftState(raw: unknown): DraftCheckpointState {
  const base = createDefaultDraftState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (Array.isArray(obj.takenIds)) {
    const seen = new Set<DraftCardId>();
    for (const v of obj.takenIds) {
      if (typeof v === 'string' && VALID_CARD_IDS.has(v) && seen.size < MAX_DRAFT_TAKEN) {
        seen.add(v as DraftCardId);
      }
    }
    base.takenIds = [...seen];
  }

  if (Array.isArray(obj.banishedIds)) {
    const seen = new Set<DraftCardId>();
    for (const v of obj.banishedIds) {
      if (typeof v === 'string' && VALID_CARD_IDS.has(v) && seen.size < MAX_DRAFT_TAKEN) {
        seen.add(v as DraftCardId);
      }
    }
    base.banishedIds = [...seen];
  }

  base.offerCounter = clampInt(obj.offerCounter, 0, 10_000);
  base.rerollsLeft = clampInt(obj.rerollsLeft, 0, 20);

  if (obj.activeOffer && typeof obj.activeOffer === 'object' && !Array.isArray(obj.activeOffer)) {
    const ao = obj.activeOffer as Record<string, unknown>;
    const cards = Array.isArray(ao.cards)
      ? ao.cards.filter((x): x is DraftCardId => typeof x === 'string' && VALID_CARD_IDS.has(x)).slice(0, MAX_DRAFT_OFFER_SIZE)
      : [];
    if (cards.length > 0) {
      base.activeOffer = {
        offerIndex: clampInt(ao.offerIndex, 0, 10_000),
        cards: [...new Set(cards)],
        rerollsUsed: clampInt(ao.rerollsUsed, 0, 50),
      };
    }
  }
  return base;
}

export function serializeDraftState(state: DraftCheckpointState): DraftCheckpointState {
  return {
    takenIds: state.takenIds.filter((id) => VALID_CARD_IDS.has(id)).slice(0, MAX_DRAFT_TAKEN),
    banishedIds: state.banishedIds.filter((id) => VALID_CARD_IDS.has(id)).slice(0, MAX_DRAFT_TAKEN),
    activeOffer: state.activeOffer
      ? {
          offerIndex: clampInt(state.activeOffer.offerIndex, 0, 10_000),
          cards: state.activeOffer.cards.filter((id) => VALID_CARD_IDS.has(id)).slice(0, MAX_DRAFT_OFFER_SIZE),
          rerollsUsed: clampInt(state.activeOffer.rerollsUsed, 0, 50),
        }
      : null,
    offerCounter: clampInt(state.offerCounter, 0, 10_000),
    rerollsLeft: clampInt(state.rerollsLeft, 0, 20),
  };
}

function rollRarity(
  rng: () => number,
  rushTier: number,
  pityState: PityCheckpointState
): DraftRarity {
  const epicTarget = Math.min(0.32, 0.14 + Math.max(0, rushTier) * 0.025);
  const epicRoll = rollPityChannel(pityState, 'rare_boon', rng(), {
    overrideConfig: {
      targetProbability: epicTarget,
      softPityStart: 4,
      softPityStep: 0.1,
      hardPityCap: 9,
    },
  });
  if (epicRoll.proc) return 'epic';
  return rng() < 0.42 + Math.min(0.18, Math.max(0, rushTier) * 0.02) ? 'rare' : 'common';
}

function buildCardsForOffer(
  state: DraftCheckpointState,
  seed: string | number,
  offerIndex: number,
  rerollsUsed: number,
  rushTier: number,
  pityState: PityCheckpointState
): DraftCardId[] {
  const rng = createMulberry32(fnvMix(`g169:${seed}:o${offerIndex}:r${rerollsUsed}:t${rushTier}`));
  const excluded = new Set<DraftCardId>([...state.takenIds, ...state.banishedIds]);
  const pool = DRAFT_CARDS.filter((c) => !excluded.has(c.id));
  if (pool.length === 0) return [];

  const picked: DraftCardId[] = [];
  const targetCount = Math.min(MAX_DRAFT_OFFER_SIZE, pool.length);

  for (let slot = 0; slot < targetCount; slot += 1) {
    const desiredRarity = rollRarity(rng, rushTier, pityState);
    let candidates = pool.filter((c) => c.rarity === desiredRarity && !picked.includes(c.id));
    if (candidates.length === 0) {
      candidates = pool.filter((c) => !picked.includes(c.id));
    }
    if (candidates.length === 0) break;
    const choice = candidates[Math.floor(rng() * candidates.length)];
    picked.push(choice.id);
  }

  return picked;
}

/** Generate a deterministic 1-of-3 mid-run perk offer using PRD pity on epic frequency. */
export function openDraftOffer(
  state: DraftCheckpointState,
  params: { seed: string | number; rushTier?: number; pityState?: PityCheckpointState }
): DraftCardDef[] {
  const pity = params.pityState ?? createDefaultPityState();
  const tier = Math.max(0, Math.floor(params.rushTier ?? 0));
  state.offerCounter += 1;
  const cards = buildCardsForOffer(state, params.seed, state.offerCounter, 0, tier, pity);
  state.activeOffer = cards.length > 0
    ? { offerIndex: state.offerCounter, cards, rerollsUsed: 0 }
    : null;
  return cards.map((id) => CARD_BY_ID.get(id)).filter((c): c is DraftCardDef => c !== undefined);
}

/** Pick one card from the active offer; rejects invalid or already-owned IDs. */
export function pickDraftCard(
  state: DraftCheckpointState,
  cardId: DraftCardId
): DraftPickResult {
  if (!state.activeOffer) {
    return { ok: false, picked: null, reason: 'no_active_offer', eventName: null };
  }
  if (!state.activeOffer.cards.includes(cardId)) {
    return { ok: false, picked: null, reason: 'card_not_in_offer', eventName: null };
  }
  const def = CARD_BY_ID.get(cardId);
  if (!def) {
    return { ok: false, picked: null, reason: 'unknown_card', eventName: null };
  }
  if (!state.takenIds.includes(cardId) && state.takenIds.length < MAX_DRAFT_TAKEN) {
    state.takenIds.push(cardId);
  }
  state.activeOffer = null;
  return { ok: true, picked: def, reason: null, eventName: 'draft_card_picked' };
}

/** Reroll the current offer deterministically (optionally consuming a free external reroll token). */
export function rerollDraftOffer(
  state: DraftCheckpointState,
  params: { seed: string | number; rushTier?: number; pityState?: PityCheckpointState; freeToken?: boolean }
): DraftRerollResult {
  if (!state.activeOffer) {
    return { ok: false, offer: [], rerollsLeft: state.rerollsLeft, reason: 'no_active_offer', eventName: null };
  }
  if (!params.freeToken && state.rerollsLeft <= 0) {
    return { ok: false, offer: [], rerollsLeft: 0, reason: 'no_rerolls_left', eventName: null };
  }
  if (!params.freeToken) {
    state.rerollsLeft -= 1;
  }
  const pity = params.pityState ?? createDefaultPityState();
  const nextRerollNum = state.activeOffer.rerollsUsed + 1;
  const tier = Math.max(0, Math.floor(params.rushTier ?? 0));

  // Softly exclude previous offer cards when pool is large enough so rerolls feel meaningful.
  const prevBanish = state.banishedIds;
  const remainingCount = DRAFT_CARDS.length - state.takenIds.length - prevBanish.length;
  const tempExclude = remainingCount >= MAX_DRAFT_OFFER_SIZE * 2 ? state.activeOffer.cards : [];
  const tempState: DraftCheckpointState = {
    ...state,
    banishedIds: [...prevBanish, ...tempExclude],
  };

  const nextCards = buildCardsForOffer(
    tempState,
    params.seed,
    state.activeOffer.offerIndex,
    nextRerollNum,
    tier,
    pity
  );
  state.activeOffer = {
    offerIndex: state.activeOffer.offerIndex,
    cards: nextCards,
    rerollsUsed: nextRerollNum,
  };

  return {
    ok: true,
    offer: nextCards.map((id) => CARD_BY_ID.get(id)).filter((c): c is DraftCardDef => c !== undefined),
    rerollsLeft: state.rerollsLeft,
    reason: null,
    eventName: 'draft_rerolled',
  };
}

export function grantDraftReroll(state: DraftCheckpointState, amount = 1): number {
  const add = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  state.rerollsLeft = Math.min(20, state.rerollsLeft + add);
  return state.rerollsLeft;
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
