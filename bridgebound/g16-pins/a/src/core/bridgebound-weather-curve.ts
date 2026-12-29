// bridgebound/g16-pins/a/src/core/bridgebound-weather-curve.ts
// G227: Pure Deterministic Realm Weather Density & Cadence Scaling Core.
// Maps G130 quality governor tiers, G137 boss phases, and `prefers-reduced-motion`
// into bounded G159 particle budgets and drift multipliers without mutating state
// or adding checkpoint bytes.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type WeatherQualityTier = 'ultra' | 'balanced' | 'saver';

export interface WeatherCurveOutput {
  readonly particleCount: number;
  readonly driftSpeedMult: number;
  readonly opacity: number;
  readonly lightningAllowed: boolean;
}

export function computeWeatherCurve(params: {
  tier: WeatherQualityTier;
  bossPhase?: 1 | 2 | 3;
  reducedMotion?: boolean;
  maxCap?: number;
}): WeatherCurveOutput {
  const cap = Math.min(64, Math.max(4, Math.floor(Number.isFinite(params.maxCap) ? (params.maxCap as number) : 32)));
  const phase = params.bossPhase === 3 ? 3 : params.bossPhase === 2 ? 2 : 1;

  if (params.reducedMotion) {
    const reducedCount = params.tier === 'saver' ? 0 : Math.min(4, cap);
    return {
      particleCount: reducedCount,
      driftSpeedMult: 0,
      opacity: reducedCount > 0 ? 0.22 : 0,
      lightningAllowed: false,
    };
  }

  const baseRatio = params.tier === 'ultra' ? 1.0 : params.tier === 'balanced' ? 0.62 : 0.25;
  const phaseBoost = phase === 3 ? 1.25 : phase === 2 ? 1.1 : 1.0;
  const particleCount = Math.min(cap, Math.max(2, Math.round(cap * baseRatio * (params.tier === 'saver' ? 1 : phaseBoost))));
  const driftSpeedMult = Number((phase === 3 ? 1.35 : phase === 2 ? 1.15 : 1.0).toFixed(2));
  const opacity = Number(Math.min(0.62, (params.tier === 'saver' ? 0.28 : 0.44) + (phase - 1) * 0.05).toFixed(2));

  return {
    particleCount,
    driftSpeedMult,
    opacity,
    lightningAllowed: params.tier === 'ultra' && phase >= 2,
  };
}
