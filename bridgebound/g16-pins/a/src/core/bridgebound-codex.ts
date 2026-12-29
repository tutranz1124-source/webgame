// bridgebound/g16-pins/a/src/core/bridgebound-codex.ts
// G108: Discovery Codex (compact bitmask unlocked organically on trigger) &
// deterministic shareable URL Seed Token codec (`?seed=YYYY-MM-DD-T2-H4`).
// Design references:
// - Slay the Spire Daily / Custom shareable seed patterns
// - philihp/pcg reproducible seed handling
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type CodexEntryId =
  | 'thermal_shatter'
  | 'crimson_boil'
  | 'rupture'
  | 'reaction_stagger_break'
  | 'cleanse_ward_block'
  | 'catalyst_chain'
  | 'cursed_shrine_clear'
  | 'caravan_hold_win'
  | 'perfect_dodge_echo'
  | 'heat_cleared_4';

export interface CodexEntryDef {
  readonly id: CodexEntryId;
  readonly bit: number;
  readonly title: string;
  readonly category: 'Reaction' | 'Defense' | 'Endgame' | 'Encounter';
  readonly tip: string;
}

export interface CodexCheckpointState {
  unlockedMask: number;
  unreadMask: number;
}

export interface ParsedSeedToken {
  dateKey: string;
  rushTier: number;
  heatMask: number;
  raw: string;
}

export const CODEX_SAVE_EVENTS = ['codex_entry_discovered'] as const;

export const CODEX_ENTRIES: readonly CodexEntryDef[] = [
  {
    id: 'thermal_shatter',
    bit: 1 << 0,
    title: 'Thermal Shatter',
    category: 'Reaction',
    tip: 'Burn + Chill triggers heavy shatter damage (3.0x boss poise multiplier).',
  },
  {
    id: 'crimson_boil',
    bit: 1 << 1,
    title: 'Crimson Boil',
    category: 'Reaction',
    tip: 'Burn + Bleed boils status stacks for burst damage (2.0x boss poise multiplier).',
  },
  {
    id: 'rupture',
    bit: 1 << 2,
    title: 'Rupture',
    category: 'Reaction',
    tip: 'Bleed + Chill splits guard cleanly (2.5x boss poise multiplier).',
  },
  {
    id: 'reaction_stagger_break',
    bit: 1 << 3,
    title: 'Guard Breaker',
    category: 'Reaction',
    tip: 'Breaking boss poise with a reaction opens +35% damage vulnerability and refills flasks.',
  },
  {
    id: 'cleanse_ward_block',
    bit: 1 << 4,
    title: 'Cleanse Ward',
    category: 'Defense',
    tip: 'Cleanse flasks purge scorch/brittle/hexed stacks and grant 2.5s debuff immunity.',
  },
  {
    id: 'catalyst_chain',
    bit: 1 << 5,
    title: 'Catalyst Resonance',
    category: 'Reaction',
    tip: 'Socketed Reaction Catalysts modify procs with capped recursion depth.',
  },
  {
    id: 'cursed_shrine_clear',
    bit: 1 << 6,
    title: 'Shrine Survivor',
    category: 'Encounter',
    tip: 'Completing a 25s Cursed Shrine pact grants 2x Seals and full flask refill.',
  },
  {
    id: 'caravan_hold_win',
    bit: 1 << 7,
    title: 'Caravan Warden',
    category: 'Encounter',
    tip: 'Holding the caravan ring for 12s awards a free Waygate Boon reroll.',
  },
  {
    id: 'perfect_dodge_echo',
    bit: 1 << 8,
    title: 'Razor Slip',
    category: 'Defense',
    tip: 'Dodging inside the final 140ms of a telegraph refunds 10% flask charge and boosts poise damage.',
  },
  {
    id: 'heat_cleared_4',
    bit: 1 << 9,
    title: 'Pact Ascendant',
    category: 'Endgame',
    tip: 'Clearing Heat 4+ unlocks higher Seal multipliers across Boss Rush.',
  },
] as const;

export const MAX_CODEX_MASK = (1 << CODEX_ENTRIES.length) - 1;
const SEED_TOKEN_RE = /^(\d{4}-\d{2}-\d{2})-T(\d{1,3})-H(\d{1,2})$/;

export function createDefaultCodexState(): CodexCheckpointState {
  return {
    unlockedMask: 0,
    unreadMask: 0,
  };
}

/** Backward-compatible hydration (~50 B optional sibling field `codex`). */
export function hydrateCodexState(raw: unknown): CodexCheckpointState {
  const base = createDefaultCodexState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const unlockedMask = clampInt(obj.unlockedMask, 0, MAX_CODEX_MASK);
  const unreadMask = clampInt(obj.unreadMask, 0, MAX_CODEX_MASK) & unlockedMask;
  return { unlockedMask, unreadMask };
}

export function serializeCodexState(state: CodexCheckpointState): CodexCheckpointState {
  const unlockedMask = clampInt(state.unlockedMask, 0, MAX_CODEX_MASK);
  return {
    unlockedMask,
    unreadMask: clampInt(state.unreadMask, 0, MAX_CODEX_MASK) & unlockedMask,
  };
}

/** Discover a mechanic codex entry organically (no spoiler preview until unlocked). */
export function unlockCodexEntry(
  state: CodexCheckpointState,
  id: CodexEntryId
): { newlyUnlocked: boolean; eventName: 'codex_entry_discovered' | null } {
  const entry = CODEX_ENTRIES.find((e) => e.id === id);
  if (!entry) return { newlyUnlocked: false, eventName: null };
  if ((state.unlockedMask & entry.bit) !== 0) {
    return { newlyUnlocked: false, eventName: null };
  }
  state.unlockedMask |= entry.bit;
  state.unreadMask |= entry.bit;
  return { newlyUnlocked: true, eventName: 'codex_entry_discovered' };
}

export function markCodexRead(state: CodexCheckpointState): void {
  state.unreadMask = 0;
}

export function getCodexSnapshot(state: CodexCheckpointState) {
  let unlockedCount = 0;
  let unreadCount = 0;
  const entries = CODEX_ENTRIES.map((e) => {
    const unlocked = (state.unlockedMask & e.bit) !== 0;
    const unread = (state.unreadMask & e.bit) !== 0;
    if (unlocked) unlockedCount += 1;
    if (unread) unreadCount += 1;
    return {
      id: e.id,
      title: unlocked ? e.title : 'Undiscovered Interaction',
      category: e.category,
      tip: unlocked ? e.tip : 'Trigger this mechanic during combat to record it.',
      unlocked,
      unread,
    };
  });
  return {
    unlockedCount,
    totalCount: CODEX_ENTRIES.length,
    unreadCount,
    entries,
  };
}

/** Format a shareable deterministic seed token (`YYYY-MM-DD-T2-H6`). */
export function formatRunSeedToken(params: {
  dateKey: string;
  rushTier: number;
  heatMask?: number;
}): string {
  const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(params.dateKey) ? params.dateKey : '2026-01-01';
  const tier = clampInt(params.rushTier, 0, 999);
  const heatMask = clampInt(params.heatMask ?? 0, 0, 31);
  return `${dateOk}-T${tier}-H${heatMask}`;
}

/** Strictly parse `?seed=` URL tokens; returns `null` for malformed or out-of-range inputs. */
export function parseRunSeedToken(raw: unknown): ParsedSeedToken | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = SEED_TOKEN_RE.exec(trimmed);
  if (!match) return null;
  const dateKey = match[1];
  const parsedDate = Date.parse(`${dateKey}T00:00:00Z`);
  if (!Number.isFinite(parsedDate)) return null;
  const rushTier = Number(match[2]);
  const heatMask = Number(match[3]);
  if (!Number.isInteger(rushTier) || rushTier < 0 || rushTier > 999) return null;
  if (!Number.isInteger(heatMask) || heatMask < 0 || heatMask > 31) return null;
  return { dateKey, rushTier, heatMask, raw: trimmed };
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
