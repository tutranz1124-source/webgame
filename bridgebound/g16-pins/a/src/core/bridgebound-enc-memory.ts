// bridgebound/g16-pins/a/src/core/bridgebound-enc-memory.ts
// G160: Bestiary / Boss Mastery Ledger & Informational Counter-Tip Tracker.
// Tracks per-boss-style kills, fastest segment clear (deciseconds), poise breaks,
// and pattern interrupts across all 7 Boss Rush styles (`bulwark`, `ravager`, `hexlord`,
// `dreadknight`, `sovereign`, `leviathan`, `guardian`).
// Rewards are strictly INFORMATIONAL (tactical timing & reaction counter-tips, zero stat inflation).
// Compact tuple serialization keeps optional sibling field `bestiary` well under 320 B.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type BestiaryBossStyle =
  | 'bulwark'
  | 'ravager'
  | 'hexlord'
  | 'dreadknight'
  | 'sovereign'
  | 'leviathan'
  | 'guardian';

export interface BossMasteryEntry {
  kills: number;
  bestSegmentDs: number | null;
  poiseBreaks: number;
  interrupts: number;
}

export type BossMasteryTier = 0 | 1 | 2 | 3;

export interface BestiaryCheckpointState {
  entries: Record<BestiaryBossStyle, BossMasteryEntry>;
}

/** Compact tuple shape `[kills, bestSegmentDsOrZero, poiseBreaks, interrupts]`. */
export type CompactBossTuple = [number, number, number, number];

export interface BestiaryBrief {
  style: BestiaryBossStyle;
  name: string;
  tier: BossMasteryTier;
  kills: number;
  bestSegmentDs: number | null;
  poiseBreaks: number;
  interrupts: number;
  preferredReaction: 'thermal_shatter' | 'rupture' | 'crimson_boil';
  /** Unlocked progressively as mastery tier advances (0 = hidden, 1+ = tactical notes). */
  counterTip: string;
  interruptNote: string;
}

export interface BestiaryRecordResult {
  style: BestiaryBossStyle;
  previousTier: BossMasteryTier;
  nextTier: BossMasteryTier;
  tierUp: boolean;
  eventName: 'bestiary_mastery_up' | null;
}

export const BESTIARY_SAVE_EVENTS = ['bestiary_mastery_up'] as const;

export const BESTIARY_BOSS_STYLES: readonly BestiaryBossStyle[] = [
  'bulwark',
  'ravager',
  'hexlord',
  'dreadknight',
  'sovereign',
  'leviathan',
  'guardian',
] as const;

interface BossMeta {
  readonly name: string;
  readonly preferredReaction: 'thermal_shatter' | 'rupture' | 'crimson_boil';
  readonly counterTip: string;
  readonly interruptNote: string;
}

const BOSS_META: Readonly<Record<BestiaryBossStyle, BossMeta>> = {
  bulwark: {
    name: 'Bulwark',
    preferredReaction: 'rupture',
    counterTip: 'Dodge or counter Phase 2 pulse to shatter Poise Shield (+1.5s Exposed).',
    interruptNote: 'Interruptible during Phase 2 pulse windup (760ms) and 900ms open recovery.',
  },
  ravager: {
    name: 'Ravager',
    preferredReaction: 'thermal_shatter',
    counterTip: 'Enrages early at 45% HP — save Timed Counters to pause Phase 3 frenzy.',
    interruptNote: 'Feint step (360ms) and Phase 3 frenzy pulse windup (460ms) are interruptible.',
  },
  hexlord: {
    name: 'Hexlord',
    preferredReaction: 'crimson_boil',
    counterTip: 'Keep a Cleanse flask ready for Hexveil; Burst/Fever adds +30% poise damage.',
    interruptNote: 'Ring (740ms) and echo pulse (620ms) windups both open interrupt windows.',
  },
  dreadknight: {
    name: 'Dreadknight',
    preferredReaction: 'thermal_shatter',
    counterTip: 'Respect early Phase 3 enrage; Thermal Shatter (3.0x poise) halts combos fast.',
    interruptNote: 'Bastion feint (380ms) and reaping ring windup (640ms) are interruptible.',
  },
  sovereign: {
    name: 'Sovereign',
    preferredReaction: 'rupture',
    counterTip: 'Alternates pulse & ring patterns; Rupture shreds armor during Exposed windows.',
    interruptNote: 'Decree pulse, crown ring, and Phase 3 feint (340ms) accept interrupts.',
  },
  leviathan: {
    name: 'Leviathan',
    preferredReaction: 'thermal_shatter',
    counterTip: 'Heavy tidal slam telegraphs (760ms) reward late 140ms Perfect-Dodge Echo.',
    interruptNote: 'Abyss ring (700ms) and maelstrom pulse (560ms) windups are interruptible.',
  },
  guardian: {
    name: 'Ancient Guardian',
    preferredReaction: 'crimson_boil',
    counterTip: 'Three-phase duel combining shield shatter and dual pulse/ring hazards.',
    interruptNote: 'Sanctum pulse (680ms) and Phase 3 ring (660ms) windups open guard breaks.',
  },
} as const;

const VALID_STYLES: ReadonlySet<string> = new Set(BESTIARY_BOSS_STYLES);

function emptyEntry(): BossMasteryEntry {
  return { kills: 0, bestSegmentDs: null, poiseBreaks: 0, interrupts: 0 };
}

export function createDefaultBestiaryState(): BestiaryCheckpointState {
  return {
    entries: {
      bulwark: emptyEntry(),
      ravager: emptyEntry(),
      hexlord: emptyEntry(),
      dreadknight: emptyEntry(),
      sovereign: emptyEntry(),
      leviathan: emptyEntry(),
      guardian: emptyEntry(),
    },
  };
}

/** Mastery tiers reward tactical familiarity: T1 (1 kill), T2 (3 kills or 3 breaks), T3 (6 kills + 2 interrupts). */
export function computeBossMasteryTier(entry: BossMasteryEntry): BossMasteryTier {
  if (entry.kills >= 6 && entry.interrupts >= 2) return 3;
  if (entry.kills >= 3 || entry.poiseBreaks >= 3) return 2;
  if (entry.kills >= 1 || entry.poiseBreaks >= 1) return 1;
  return 0;
}

/** Backward-compatible hydration accepting compact tuple payloads (`<= 320 B`). */
export function hydrateBestiaryState(raw: unknown): BestiaryCheckpointState {
  const base = createDefaultBestiaryState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const map = obj.t && typeof obj.t === 'object' ? (obj.t as Record<string, unknown>) : obj;

  for (const style of BESTIARY_BOSS_STYLES) {
    const val = map[style];
    if (Array.isArray(val) && val.length >= 4) {
      const kills = clampInt(val[0], 0, 9999);
      const bestRaw = clampInt(val[1], 0, 36_000);
      const poiseBreaks = clampInt(val[2], 0, 9999);
      const interrupts = clampInt(val[3], 0, 9999);
      base.entries[style] = {
        kills,
        bestSegmentDs: bestRaw > 0 ? bestRaw : null,
        poiseBreaks,
        interrupts,
      };
    }
  }
  return base;
}

/** Compact tuple serialization omitting untouched bosses so fresh saves cost ~10 B. */
export function serializeBestiaryState(state: BestiaryCheckpointState): { t: Partial<Record<BestiaryBossStyle, CompactBossTuple>> } {
  const t: Partial<Record<BestiaryBossStyle, CompactBossTuple>> = {};
  for (const style of BESTIARY_BOSS_STYLES) {
    const e = state.entries[style];
    if (!e) continue;
    const kills = clampInt(e.kills, 0, 9999);
    const best = e.bestSegmentDs !== null ? clampInt(e.bestSegmentDs, 1, 36_000) : 0;
    const breaks = clampInt(e.poiseBreaks, 0, 9999);
    const ints = clampInt(e.interrupts, 0, 9999);
    if (kills > 0 || best > 0 || breaks > 0 || ints > 0) {
      t[style] = [kills, best, breaks, ints];
    }
  }
  return { t };
}

/** Record a boss defeat, break, or interrupt and emit `bestiary_mastery_up` on tier promotion. */
export function recordBestiaryEvent(
  state: BestiaryCheckpointState,
  style: BestiaryBossStyle,
  delta: { killed?: boolean; segmentDs?: number; poiseBreak?: boolean; interrupted?: boolean }
): BestiaryRecordResult {
  if (!VALID_STYLES.has(style)) {
    return { style: 'bulwark', previousTier: 0, nextTier: 0, tierUp: false, eventName: null };
  }
  const entry = state.entries[style];
  const previousTier = computeBossMasteryTier(entry);

  if (delta.killed) entry.kills = Math.min(9999, entry.kills + 1);
  if (delta.poiseBreak) entry.poiseBreaks = Math.min(9999, entry.poiseBreaks + 1);
  if (delta.interrupted) entry.interrupts = Math.min(9999, entry.interrupts + 1);
  if (typeof delta.segmentDs === 'number' && Number.isFinite(delta.segmentDs) && delta.segmentDs > 0) {
    const ds = clampInt(Math.round(delta.segmentDs), 1, 36_000);
    if (entry.bestSegmentDs === null || ds < entry.bestSegmentDs) {
      entry.bestSegmentDs = ds;
    }
  }

  const nextTier = computeBossMasteryTier(entry);
  const tierUp = nextTier > previousTier;
  return {
    style,
    previousTier,
    nextTier,
    tierUp,
    eventName: tierUp ? 'bestiary_mastery_up' : null,
  };
}

/** Build spoiler-gated tactical dossier briefs for all 7 bosses. */
export function getBestiaryBriefs(state: BestiaryCheckpointState): BestiaryBrief[] {
  return BESTIARY_BOSS_STYLES.map((style) => {
    const entry = state.entries[style];
    const meta = BOSS_META[style];
    const tier = computeBossMasteryTier(entry);
    return {
      style,
      name: meta.name,
      tier,
      kills: entry.kills,
      bestSegmentDs: entry.bestSegmentDs,
      poiseBreaks: entry.poiseBreaks,
      interrupts: entry.interrupts,
      preferredReaction: meta.preferredReaction,
      counterTip: tier >= 1 ? meta.counterTip : 'Defeat or stagger-break once to unlock counter guidance.',
      interruptNote: tier >= 2 ? meta.interruptNote : 'Reach Mastery II (3 kills or 3 breaks) to reveal interrupt timings.',
    };
  });
}

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : min;
  return Math.min(max, Math.max(min, n));
}
