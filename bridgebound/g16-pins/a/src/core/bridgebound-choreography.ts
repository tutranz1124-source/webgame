// bridgebound/g16-pins/a/src/core/bridgebound-choreography.ts
// G131: Declarative Boss Attack Pattern Choreography Timeline & Interrupt Windows.
// Covers all 7 Boss Rush styles matching `bridgebound-g38-boss.ts`:
//   bulwark, ravager, hexlord, dreadknight, sovereign, leviathan, guardian.
// Strictly dtMs-driven inside !paused simulation ticks with a 260ms windup fairness floor,
// 140ms Perfect-Dodge alignment (G106), and dual-channel semantic audio/telegraph keys.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type ChoreoBossStyle =
  | 'bulwark'
  | 'ravager'
  | 'hexlord'
  | 'dreadknight'
  | 'sovereign'
  | 'leviathan'
  | 'guardian';

export type ChoreoBeatKind = 'windup' | 'feint' | 'strike' | 'recover';
export type ChoreoTelegraphKind = 'melee' | 'ring' | 'pulse';
export type ChoreoAudioCue =
  | 'telegraph_low'
  | 'telegraph_arc'
  | 'feint_chime'
  | 'strike_heavy'
  | 'strike_pulse'
  | 'recover_open';

export interface ChoreoBeatDef {
  readonly id: string;
  readonly kind: ChoreoBeatKind;
  readonly durationMs: number;
  readonly telegraphKind: ChoreoTelegraphKind;
  readonly damageMult: number;
  readonly audioCue: ChoreoAudioCue;
  /** True when Stagger-Break or Timed Counter receives bonus interrupt payoff on this beat. */
  readonly interruptible: boolean;
  /** Minimum boss phase (1..3) required to include this beat in the combo cycle. */
  readonly minPhase: 1 | 2 | 3;
}

export interface BossChoreographyState {
  style: ChoreoBossStyle;
  phase: 1 | 2 | 3;
  active: boolean;
  beatIndex: number;
  beatElapsedMs: number;
  beatDurationMs: number;
  cycleCount: number;
  /** Last beat event emitted for dual-channel SFX/VFX synchronization. */
  lastCue: ChoreoAudioCue | null;
  interruptedCount: number;
  briskWindupMult: number;
}

export interface ChoreoFrameReadout {
  active: boolean;
  beatId: string | null;
  kind: ChoreoBeatKind | null;
  telegraphKind: ChoreoTelegraphKind | null;
  beatProgress: number;
  remainingMs: number;
  /** True during the final 140ms of a windup beat (aligned with G106 Perfect-Dodge Echo). */
  inPerfectDodgeWindow: boolean;
  /** True on active damage resolution transition. */
  strikeTriggered: boolean;
  interruptible: boolean;
  damageMult: number;
  enteredCue: ChoreoAudioCue | null;
}

export const CHOREO_SAVE_EVENTS = ['boss_pattern_interrupted'] as const;

export const MIN_CHOREO_WINDUP_MS = 260;
export const CHOREO_PERFECT_DODGE_MS = 140;

const BOSS_PATTERNS: Readonly<Record<ChoreoBossStyle, readonly ChoreoBeatDef[]>> = {
  bulwark: [
    { id: 'shield_bash_w', kind: 'windup', durationMs: 680, telegraphKind: 'melee', damageMult: 0, audioCue: 'telegraph_low', interruptible: false, minPhase: 1 },
    { id: 'shield_bash_s', kind: 'strike', durationMs: 180, telegraphKind: 'melee', damageMult: 1.0, audioCue: 'strike_heavy', interruptible: false, minPhase: 1 },
    { id: 'bulwark_pulse_w', kind: 'windup', durationMs: 760, telegraphKind: 'pulse', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 2 },
    { id: 'bulwark_pulse_s', kind: 'strike', durationMs: 180, telegraphKind: 'pulse', damageMult: 1.15, audioCue: 'strike_pulse', interruptible: false, minPhase: 2 },
    { id: 'bulwark_open', kind: 'recover', durationMs: 900, telegraphKind: 'melee', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
  ravager: [
    { id: 'cleave_w', kind: 'windup', durationMs: 520, telegraphKind: 'melee', damageMult: 0, audioCue: 'telegraph_low', interruptible: false, minPhase: 1 },
    { id: 'cleave_s', kind: 'strike', durationMs: 160, telegraphKind: 'melee', damageMult: 1.05, audioCue: 'strike_heavy', interruptible: false, minPhase: 1 },
    { id: 'feint_step', kind: 'feint', durationMs: 360, telegraphKind: 'melee', damageMult: 0, audioCue: 'feint_chime', interruptible: true, minPhase: 2 },
    { id: 'frenzy_w', kind: 'windup', durationMs: 460, telegraphKind: 'pulse', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 3 },
    { id: 'frenzy_s', kind: 'strike', durationMs: 170, telegraphKind: 'pulse', damageMult: 1.25, audioCue: 'strike_pulse', interruptible: false, minPhase: 3 },
    { id: 'ravager_open', kind: 'recover', durationMs: 680, telegraphKind: 'melee', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
  hexlord: [
    { id: 'hex_ring_w', kind: 'windup', durationMs: 740, telegraphKind: 'ring', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 1 },
    { id: 'hex_ring_s', kind: 'strike', durationMs: 190, telegraphKind: 'ring', damageMult: 1.0, audioCue: 'strike_pulse', interruptible: false, minPhase: 1 },
    { id: 'hex_echo_w', kind: 'windup', durationMs: 620, telegraphKind: 'pulse', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 2 },
    { id: 'hex_echo_s', kind: 'strike', durationMs: 180, telegraphKind: 'pulse', damageMult: 1.1, audioCue: 'strike_pulse', interruptible: false, minPhase: 2 },
    { id: 'hexlord_open', kind: 'recover', durationMs: 820, telegraphKind: 'pulse', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
  dreadknight: [
    { id: 'thrust_w', kind: 'windup', durationMs: 580, telegraphKind: 'melee', damageMult: 0, audioCue: 'telegraph_low', interruptible: false, minPhase: 1 },
    { id: 'thrust_s', kind: 'strike', durationMs: 170, telegraphKind: 'melee', damageMult: 1.1, audioCue: 'strike_heavy', interruptible: false, minPhase: 1 },
    { id: 'bastion_feint', kind: 'feint', durationMs: 380, telegraphKind: 'ring', damageMult: 0, audioCue: 'feint_chime', interruptible: true, minPhase: 2 },
    { id: 'reap_ring_w', kind: 'windup', durationMs: 640, telegraphKind: 'ring', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 2 },
    { id: 'reap_ring_s', kind: 'strike', durationMs: 190, telegraphKind: 'ring', damageMult: 1.2, audioCue: 'strike_pulse', interruptible: false, minPhase: 2 },
    { id: 'dread_open', kind: 'recover', durationMs: 740, telegraphKind: 'melee', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
  sovereign: [
    { id: 'decree_pulse_w', kind: 'windup', durationMs: 680, telegraphKind: 'pulse', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 1 },
    { id: 'decree_pulse_s', kind: 'strike', durationMs: 180, telegraphKind: 'pulse', damageMult: 1.05, audioCue: 'strike_pulse', interruptible: false, minPhase: 1 },
    { id: 'crown_ring_w', kind: 'windup', durationMs: 660, telegraphKind: 'ring', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 2 },
    { id: 'crown_ring_s', kind: 'strike', durationMs: 190, telegraphKind: 'ring', damageMult: 1.2, audioCue: 'strike_pulse', interruptible: false, minPhase: 2 },
    { id: 'sov_feint', kind: 'feint', durationMs: 340, telegraphKind: 'pulse', damageMult: 0, audioCue: 'feint_chime', interruptible: true, minPhase: 3 },
    { id: 'sov_open', kind: 'recover', durationMs: 780, telegraphKind: 'ring', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
  leviathan: [
    { id: 'tidal_slam_w', kind: 'windup', durationMs: 760, telegraphKind: 'melee', damageMult: 0, audioCue: 'telegraph_low', interruptible: false, minPhase: 1 },
    { id: 'tidal_slam_s', kind: 'strike', durationMs: 200, telegraphKind: 'melee', damageMult: 1.25, audioCue: 'strike_heavy', interruptible: false, minPhase: 1 },
    { id: 'abyss_ring_w', kind: 'windup', durationMs: 700, telegraphKind: 'ring', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 2 },
    { id: 'abyss_ring_s', kind: 'strike', durationMs: 200, telegraphKind: 'ring', damageMult: 1.2, audioCue: 'strike_pulse', interruptible: false, minPhase: 2 },
    { id: 'maelstrom_w', kind: 'windup', durationMs: 560, telegraphKind: 'pulse', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 3 },
    { id: 'maelstrom_s', kind: 'strike', durationMs: 190, telegraphKind: 'pulse', damageMult: 1.35, audioCue: 'strike_pulse', interruptible: false, minPhase: 3 },
    { id: 'lev_open', kind: 'recover', durationMs: 840, telegraphKind: 'melee', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
  guardian: [
    { id: 'ward_strike_w', kind: 'windup', durationMs: 660, telegraphKind: 'melee', damageMult: 0, audioCue: 'telegraph_low', interruptible: false, minPhase: 1 },
    { id: 'ward_strike_s', kind: 'strike', durationMs: 180, telegraphKind: 'melee', damageMult: 1.05, audioCue: 'strike_heavy', interruptible: false, minPhase: 1 },
    { id: 'sanctum_pulse_w', kind: 'windup', durationMs: 680, telegraphKind: 'pulse', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 2 },
    { id: 'sanctum_pulse_s', kind: 'strike', durationMs: 180, telegraphKind: 'pulse', damageMult: 1.15, audioCue: 'strike_pulse', interruptible: false, minPhase: 2 },
    { id: 'sanctum_ring_w', kind: 'windup', durationMs: 660, telegraphKind: 'ring', damageMult: 0, audioCue: 'telegraph_arc', interruptible: true, minPhase: 3 },
    { id: 'sanctum_ring_s', kind: 'strike', durationMs: 190, telegraphKind: 'ring', damageMult: 1.25, audioCue: 'strike_pulse', interruptible: false, minPhase: 3 },
    { id: 'guard_open', kind: 'recover', durationMs: 800, telegraphKind: 'melee', damageMult: 0, audioCue: 'recover_open', interruptible: true, minPhase: 1 },
  ],
} as const;

function getPhaseBeats(style: ChoreoBossStyle, phase: 1 | 2 | 3): ChoreoBeatDef[] {
  const full = BOSS_PATTERNS[style] ?? BOSS_PATTERNS.bulwark;
  return full.filter((b) => b.minPhase <= phase);
}

function scaledDurationMs(beat: ChoreoBeatDef, briskWindupMult: number, phase: 1 | 2 | 3): number {
  const phaseMult = phase === 3 ? 0.9 : phase === 2 ? 0.95 : 1.0;
  if (beat.kind === 'windup') {
    const safeMult = Math.min(1.5, Math.max(0.5, Number.isFinite(briskWindupMult) ? briskWindupMult : 1));
    return Math.max(MIN_CHOREO_WINDUP_MS, Math.round(beat.durationMs * safeMult * phaseMult));
  }
  return Math.max(120, Math.round(beat.durationMs * phaseMult));
}

export function createBossChoreography(
  style: ChoreoBossStyle,
  options?: { phase?: 1 | 2 | 3; briskWindupMult?: number }
): BossChoreographyState {
  const safeStyle: ChoreoBossStyle = Object.prototype.hasOwnProperty.call(BOSS_PATTERNS, style)
    ? style
    : 'bulwark';
  const phase: 1 | 2 | 3 = options?.phase === 3 ? 3 : options?.phase === 2 ? 2 : 1;
  const briskWindupMult = Math.min(1.5, Math.max(0.5, options?.briskWindupMult ?? 1));
  const beats = getPhaseBeats(safeStyle, phase);
  const first = beats[0];
  return {
    style: safeStyle,
    phase,
    active: true,
    beatIndex: 0,
    beatElapsedMs: 0,
    beatDurationMs: scaledDurationMs(first, briskWindupMult, phase),
    cycleCount: 0,
    lastCue: first.audioCue,
    interruptedCount: 0,
    briskWindupMult,
  };
}

/** Update phase cleanly without corrupting active index bounds. */
export function setChoreographyPhase(state: BossChoreographyState, nextPhase: 1 | 2 | 3): void {
  if (state.phase === nextPhase) return;
  state.phase = nextPhase;
  const beats = getPhaseBeats(state.style, nextPhase);
  state.beatIndex = Math.min(state.beatIndex, Math.max(0, beats.length - 1));
  state.beatElapsedMs = 0;
  state.beatDurationMs = scaledDurationMs(beats[state.beatIndex], state.briskWindupMult, nextPhase);
  state.lastCue = beats[state.beatIndex].audioCue;
}

/**
 * Interrupt the current beat on Stagger-Break or counter.
 * Jumps straight to the `recover` beat so players get a clean punishment window.
 */
export function interruptBossChoreography(
  state: BossChoreographyState
): { interrupted: boolean; eventName: 'boss_pattern_interrupted' | null } {
  if (!state.active) return { interrupted: false, eventName: null };
  const beats = getPhaseBeats(state.style, state.phase);
  const current = beats[state.beatIndex];
  if (!current) return { interrupted: false, eventName: null };

  const recoverIdx = beats.findIndex((b) => b.kind === 'recover');
  state.beatIndex = recoverIdx >= 0 ? recoverIdx : 0;
  state.beatElapsedMs = 0;
  state.beatDurationMs = scaledDurationMs(beats[state.beatIndex], state.briskWindupMult, state.phase);
  state.lastCue = beats[state.beatIndex].audioCue;
  state.interruptedCount += 1;
  return { interrupted: true, eventName: 'boss_pattern_interrupted' };
}

/**
 * Advance choreography strictly by pause-safe `dtMs`.
 * Bounded loop cap (`maxTransitions = 16`) guards against giant frame spikes.
 */
export function advanceBossChoreography(
  state: BossChoreographyState,
  dtMs: number,
  options?: { paused?: boolean; bossStunned?: boolean }
): ChoreoFrameReadout {
  const inactive: ChoreoFrameReadout = {
    active: false,
    beatId: null,
    kind: null,
    telegraphKind: null,
    beatProgress: 0,
    remainingMs: 0,
    inPerfectDodgeWindow: false,
    strikeTriggered: false,
    interruptible: false,
    damageMult: 0,
    enteredCue: null,
  };
  if (!state.active) return inactive;

  const beats = getPhaseBeats(state.style, state.phase);
  if (beats.length === 0) return inactive;

  let strikeTriggered = false;
  let enteredCue: ChoreoAudioCue | null = null;

  if (!options?.paused && !options?.bossStunned && Number.isFinite(dtMs) && dtMs > 0) {
    let budget = Math.min(2000, dtMs);
    let guard = 0;

    while (budget > 0 && guard < 16) {
      guard += 1;
      const needed = Math.max(1, state.beatDurationMs - state.beatElapsedMs);
      if (budget < needed) {
        state.beatElapsedMs += budget;
        budget = 0;
        break;
      }

      budget -= needed;
      state.beatIndex += 1;
      if (state.beatIndex >= beats.length) {
        state.beatIndex = 0;
        state.cycleCount += 1;
      }

      const nextBeat = beats[state.beatIndex];
      state.beatElapsedMs = 0;
      state.beatDurationMs = scaledDurationMs(nextBeat, state.briskWindupMult, state.phase);
      state.lastCue = nextBeat.audioCue;
      enteredCue = nextBeat.audioCue;
      if (nextBeat.kind === 'strike') {
        strikeTriggered = true;
      }
    }
  }

  const activeBeat = beats[state.beatIndex];
  const remainingMs = Math.max(0, state.beatDurationMs - state.beatElapsedMs);
  const progress = state.beatDurationMs > 0 ? Math.min(1, state.beatElapsedMs / state.beatDurationMs) : 1;
  const inPerfectDodgeWindow =
    activeBeat.kind === 'windup' && remainingMs <= CHOREO_PERFECT_DODGE_MS;

  return {
    active: true,
    beatId: activeBeat.id,
    kind: activeBeat.kind,
    telegraphKind: activeBeat.telegraphKind,
    beatProgress: Number(progress.toFixed(3)),
    remainingMs: Math.round(remainingMs),
    inPerfectDodgeWindow,
    strikeTriggered,
    interruptible: activeBeat.interruptible,
    damageMult: activeBeat.damageMult,
    enteredCue,
  };
}
