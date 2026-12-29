// bridgebound/g16-pins/a/src/core/bridgebound-cadence-note.ts
// G218: Pure Boss Combo Cadence & Counter-Window Advisor.
// Combines G131 boss choreography beat durations with G172 CC diminishing-returns
// tiers (`1.0 -> 0.5 -> 0.25 -> 0.0`) so players receive concise tactical guidance on
// whether to `interrupt`, `perfect_dodge`, or `hold_guard` without mutating state.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

import {
  advanceBossChoreography,
  createBossChoreography,
  type ChoreoBossStyle,
} from './bridgebound-choreography.ts';
import { peekDrFactor, type DrTrackerState } from './bridgebound-dr-tracker.ts';

export type CadenceAction = 'interrupt' | 'perfect_dodge' | 'hold_guard' | 'punish_window';

export interface CadenceAdvice {
  readonly style: ChoreoBossStyle;
  readonly phase: 1 | 2 | 3;
  readonly action: CadenceAction;
  readonly interruptDrMult: number;
  readonly staggerDrMult: number;
  readonly summary: string;
}

/**
 * Inspect a boss style's active cadence and DR readiness to advise the highest-value counter.
 */
export function adviseBossCadence(params: {
  style: ChoreoBossStyle;
  phase: 1 | 2 | 3;
  briskWindupMult?: number;
  drState?: DrTrackerState | null;
}): CadenceAdvice {
  const state = createBossChoreography(params.style, {
    phase: params.phase,
    briskWindupMult: params.briskWindupMult ?? 1,
  });
  const peek = advanceBossChoreography(state, 0);

  const intDr = params.drState ? peekDrFactor(params.drState, 'interrupt').multiplier : 1;
  const stgDr = params.drState ? peekDrFactor(params.drState, 'stagger').multiplier : 1;

  let action: CadenceAction = 'perfect_dodge';
  if (peek.kind === 'recover') {
    action = 'punish_window';
  } else if (peek.interruptible && intDr >= 0.5) {
    action = 'interrupt';
  } else if (stgDr <= 0.25) {
    action = 'hold_guard';
  }

  const summary =
    action === 'punish_window'
      ? `Open recovery beat — commit burst & reactions.`
      : action === 'interrupt'
        ? `Interruptible windup (${Math.round(intDr * 100)}% DR) — counter to open stagger.`
        : action === 'hold_guard'
          ? `Stagger DR at ${Math.round(stgDr * 100)}% — conserve flasks & guard.`
          : `Watch final 140ms windup for Perfect-Dodge Echo.`;

  return {
    style: state.style,
    phase: state.phase,
    action,
    interruptDrMult: intDr,
    staggerDrMult: stgDr,
    summary,
  };
}
