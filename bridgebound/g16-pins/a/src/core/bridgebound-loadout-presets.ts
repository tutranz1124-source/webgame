// bridgebound/g16-pins/a/src/core/bridgebound-loadout-presets.ts
// G140: Transactional Loadout Snapshot & Diff-Preview Presets (3 slots).
// Bundles Catalysts (max 2), Heat pact mask (0..31), Assist policy, and autoFlask preference
// with safe unlock validation so applying a preset leaves state consistent even when items lock.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type PresetTargetMode = 'manual' | 'nearest' | 'threat_priority';
export type PresetCleansePolicy = 'off' | 'reactive' | 'boss_proactive';

export interface LoadoutPresetSnapshot {
  catalystIds: string[];
  heatMask: number;
  assistEnabled: boolean;
  assistTargetMode: PresetTargetMode;
  cleansePolicy: PresetCleansePolicy;
  autoFlask: boolean;
}

export interface LoadoutPresetSlot {
  slot: number;
  label: string;
  empty: boolean;
  snapshot: LoadoutPresetSnapshot | null;
}

export interface PresetsCheckpointState {
  slots: LoadoutPresetSlot[];
}

export interface PresetDiffItem {
  field: keyof LoadoutPresetSnapshot;
  from: string;
  to: string;
}

export interface PresetApplyResult {
  ok: boolean;
  applied: LoadoutPresetSnapshot | null;
  skippedLockedCatalysts: string[];
  changes: PresetDiffItem[];
  eventName: 'loadout_preset_applied' | null;
}

export const PRESET_SAVE_EVENTS = [
  'loadout_preset_saved',
  'loadout_preset_applied',
] as const;

export const MAX_PRESET_SLOTS = 3;
export const MAX_PRESET_LABEL_LEN = 20;

const VALID_TARGET_MODES: ReadonlySet<string> = new Set(['manual', 'nearest', 'threat_priority']);
const VALID_CLEANSE_POLICIES: ReadonlySet<string> = new Set(['off', 'reactive', 'boss_proactive']);

function emptySlot(slot: number): LoadoutPresetSlot {
  return {
    slot,
    label: `Preset ${slot + 1}`,
    empty: true,
    snapshot: null,
  };
}

function sanitizeLabel(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t<>]/g, '').trim().slice(0, MAX_PRESET_LABEL_LEN);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeSnapshot(raw: unknown): LoadoutPresetSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const catalystIds = Array.isArray(obj.catalystIds)
    ? [...new Set(obj.catalystIds.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 32))].slice(0, 2)
    : [];
  const heatMask =
    typeof obj.heatMask === 'number' && Number.isFinite(obj.heatMask)
      ? Math.min(31, Math.max(0, Math.floor(obj.heatMask)))
      : 0;
  const targetMode: PresetTargetMode =
    typeof obj.assistTargetMode === 'string' && VALID_TARGET_MODES.has(obj.assistTargetMode)
      ? (obj.assistTargetMode as PresetTargetMode)
      : 'manual';
  const cleansePolicy: PresetCleansePolicy =
    typeof obj.cleansePolicy === 'string' && VALID_CLEANSE_POLICIES.has(obj.cleansePolicy)
      ? (obj.cleansePolicy as PresetCleansePolicy)
      : 'reactive';

  return {
    catalystIds,
    heatMask,
    assistEnabled: Boolean(obj.assistEnabled),
    assistTargetMode: targetMode,
    cleansePolicy,
    autoFlask: Boolean(obj.autoFlask),
  };
}

export function createDefaultPresetsState(): PresetsCheckpointState {
  return {
    slots: [emptySlot(0), emptySlot(1), emptySlot(2)],
  };
}

/** Backward-compatible hydration (~100-240 B optional sibling checkpoint field `presets`). */
export function hydratePresetsState(raw: unknown): PresetsCheckpointState {
  const base = createDefaultPresetsState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.slots)) return base;

  for (let i = 0; i < Math.min(MAX_PRESET_SLOTS, obj.slots.length); i += 1) {
    const entry = obj.slots[i];
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const snap = sanitizeSnapshot(e.snapshot);
    base.slots[i] = {
      slot: i,
      label: sanitizeLabel(e.label, `Preset ${i + 1}`),
      empty: snap === null,
      snapshot: snap,
    };
  }
  return base;
}

export function serializePresetsState(state: PresetsCheckpointState): PresetsCheckpointState {
  return {
    slots: Array.from({ length: MAX_PRESET_SLOTS }, (_, i) => {
      const s = state.slots[i];
      if (!s || s.empty || !s.snapshot) return emptySlot(i);
      const snap = sanitizeSnapshot(s.snapshot);
      return {
        slot: i,
        label: sanitizeLabel(s.label, `Preset ${i + 1}`),
        empty: snap === null,
        snapshot: snap,
      };
    }),
  };
}

export function saveLoadoutPreset(
  state: PresetsCheckpointState,
  slotIndex: number,
  label: string,
  snapshot: LoadoutPresetSnapshot
): { ok: boolean; eventName: 'loadout_preset_saved' | null } {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_PRESET_SLOTS) {
    return { ok: false, eventName: null };
  }
  const clean = sanitizeSnapshot(snapshot);
  if (!clean) return { ok: false, eventName: null };

  state.slots[slotIndex] = {
    slot: slotIndex,
    label: sanitizeLabel(label, `Preset ${slotIndex + 1}`),
    empty: false,
    snapshot: clean,
  };
  return { ok: true, eventName: 'loadout_preset_saved' };
}

/** Pure diff preview between current loadout and target snapshot. */
export function diffLoadoutPreset(
  current: LoadoutPresetSnapshot,
  target: LoadoutPresetSnapshot
): PresetDiffItem[] {
  const diffs: PresetDiffItem[] = [];
  const curCats = [...current.catalystIds].sort().join(',');
  const tgtCats = [...target.catalystIds].sort().join(',');
  if (curCats !== tgtCats) {
    diffs.push({ field: 'catalystIds', from: curCats || 'none', to: tgtCats || 'none' });
  }
  if (current.heatMask !== target.heatMask) {
    diffs.push({ field: 'heatMask', from: String(current.heatMask), to: String(target.heatMask) });
  }
  if (current.assistEnabled !== target.assistEnabled) {
    diffs.push({ field: 'assistEnabled', from: String(current.assistEnabled), to: String(target.assistEnabled) });
  }
  if (current.assistTargetMode !== target.assistTargetMode) {
    diffs.push({ field: 'assistTargetMode', from: current.assistTargetMode, to: target.assistTargetMode });
  }
  if (current.cleansePolicy !== target.cleansePolicy) {
    diffs.push({ field: 'cleansePolicy', from: current.cleansePolicy, to: target.cleansePolicy });
  }
  if (current.autoFlask !== target.autoFlask) {
    diffs.push({ field: 'autoFlask', from: String(current.autoFlask), to: String(target.autoFlask) });
  }
  return diffs;
}

/**
 * Safely resolve a preset against currently unlocked catalysts.
 * Filters out any locked catalysts instead of applying invalid sockets.
 */
export function resolveLoadoutPresetApply(
  state: PresetsCheckpointState,
  slotIndex: number,
  current: LoadoutPresetSnapshot,
  unlockedCatalysts: readonly string[]
): PresetApplyResult {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= MAX_PRESET_SLOTS) {
    return { ok: false, applied: null, skippedLockedCatalysts: [], changes: [], eventName: null };
  }
  const slot = state.slots[slotIndex];
  if (!slot || slot.empty || !slot.snapshot) {
    return { ok: false, applied: null, skippedLockedCatalysts: [], changes: [], eventName: null };
  }

  const unlockedSet = new Set(unlockedCatalysts);
  const validCats: string[] = [];
  const skippedLockedCatalysts: string[] = [];

  for (const cid of slot.snapshot.catalystIds) {
    if (unlockedSet.has(cid)) validCats.push(cid);
    else skippedLockedCatalysts.push(cid);
  }

  const applied: LoadoutPresetSnapshot = {
    ...slot.snapshot,
    catalystIds: validCats.slice(0, 2),
  };
  const changes = diffLoadoutPreset(current, applied);

  return {
    ok: true,
    applied,
    skippedLockedCatalysts,
    changes,
    eventName: 'loadout_preset_applied',
  };
}
