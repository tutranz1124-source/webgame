// bridgebound/g16-pins/a/src/core/bridgebound-relic-lore.ts
// G212: Zero-Save-Overhead Realm Relic & Synergy Codex Entries.
// Provides spoiler-gated lore notes and tactical provenance for G199 relic synergies
// and G202 legacy sectors without adding any checkpoint bytes.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export interface RelicLoreEntry {
  readonly id: string;
  readonly title: string;
  readonly realmOrSector: 'citadel' | 'frost' | 'hollow' | 'forge' | 'ward' | 'chronicle';
  readonly authorTag: string;
  readonly summary: string;
  readonly tacticalNote: string;
}

export const RELIC_LORE_ENTRIES: readonly RelicLoreEntry[] = [
  {
    id: 'thermal_cascade',
    title: 'Ledger of Ember & Rime',
    realmOrSector: 'frost',
    authorTag: 'Bridge Archivist',
    summary: 'Flash-boiling frost-rimed iron fractures seams faster than heat alone.',
    tacticalNote: 'Pair burn and chill triggers to maximize reaction poise breaks.',
  },
  {
    id: 'sanguine_vanguard',
    title: 'Vow of the Crimson Shield',
    realmOrSector: 'ward',
    authorTag: 'Iron Sentinel',
    summary: 'Measured guards turn incoming bloodletting into disciplined flask recovery.',
    tacticalNote: 'Time brace windows on affixed elites to reclaim flask charge.',
  },
  {
    id: 'gilded_overclock',
    title: 'Charter of the Brass Pendulum',
    realmOrSector: 'chronicle',
    authorTag: 'Waygate Clerk',
    summary: 'Sustained tempo chains resonate across the bridge, sharpening follow-up procs.',
    tacticalNote: 'Keep combo cadence steady during multi-target pushes.',
  },
  {
    id: 'forge_temper_1',
    title: 'Crucible Etching I',
    realmOrSector: 'forge',
    authorTag: 'Smithing Note',
    summary: 'First-order tempering leaves a faint amber grain across the blade bevel.',
    tacticalNote: 'Unlocks higher-tier forge resonance without altering seal budgets.',
  },
] as const;

/**
 * Resolve unlocked lore dossiers from active G199 synergy IDs and G202 legacy perks.
 * Undiscovered entries return a redacted placeholder so spoilers stay earned.
 */
export function resolveRelicLoreDossiers(unlockedIds: readonly string[]): Array<{
  id: string;
  unlocked: boolean;
  title: string;
  authorTag: string;
  summary: string;
  tacticalNote: string;
}> {
  const seen = new Set(unlockedIds || []);
  return RELIC_LORE_ENTRIES.map((entry) => {
    if (!seen.has(entry.id)) {
      return {
        id: entry.id,
        unlocked: false,
        title: 'Sealed Dossier',
        authorTag: 'Unknown',
        summary: 'Discover the matching synergy or legacy perk to unseal this record.',
        tacticalNote: 'No combat modifiers apply while sealed.',
      };
    }
    return {
      id: entry.id,
      unlocked: true,
      title: entry.title,
      authorTag: entry.authorTag,
      summary: entry.summary,
      tacticalNote: entry.tacticalNote,
    };
  });
}
