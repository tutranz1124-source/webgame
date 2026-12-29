// bridgebound/g223-resistance-strip.mjs
// G223: Boss Elemental Vulnerability & Resistance Strip Builder.
// Gives 7-Boss Rush players a compact, non-color-only readout of `burn`, `bleed`,
// and `chill` matchup tendencies so reaction choices stay readable before engaging.

import { resolveCombatPalette } from './g111-accessibility-tokens.mjs';

const BOSS_RESIST_PROFILES = Object.freeze({
  bulwark: Object.freeze({ burn: 0, bleed: -15, chill: 15, hint: 'Bleed + Rupture opens armor breaks.' }),
  ravager: Object.freeze({ burn: -15, bleed: 10, chill: 10, hint: 'Burn + Thermal Shatter slows frenzy.' }),
  hexlord: Object.freeze({ burn: 10, bleed: -15, chill: 0, hint: 'Crimson Boil pressures hex phases.' }),
  dreadknight: Object.freeze({ burn: 10, bleed: 15, chill: -20, hint: 'Chill + Shatter breaks heavy guards.' }),
  sovereign: Object.freeze({ burn: -10, bleed: -10, chill: 10, hint: 'Mixed reactions steady poise drain.' }),
  leviathan: Object.freeze({ burn: 15, bleed: 0, chill: -20, hint: 'Frost combos punish tidal windups.' }),
  guardian: Object.freeze({ burn: -10, bleed: 10, chill: -10, hint: 'Rotate reactions across all 3 phases.' }),
});

/**
 * Build compact vulnerability/resistance pills (`▼ VULN`, `● EVEN`, `▲ RES`) for a boss style.
 */
export function buildBossResistanceStrip(style = 'bulwark', { paletteMode = 'standard' } = {}) {
  const pal = resolveCombatPalette(paletteMode);
  const profile = BOSS_RESIST_PROFILES[style] || BOSS_RESIST_PROFILES.bulwark;
  const elements = ['burn', 'bleed', 'chill'];

  const pills = elements.map((el) => {
    const pct = profile[el] ?? 0;
    const tag = pct < 0 ? 'VULN' : pct > 0 ? 'RES' : 'EVEN';
    const symbol = pct < 0 ? '▼' : pct > 0 ? '▲' : '●';
    const hex = pct < 0 ? pal.ward : pct > 0 ? pal.danger : pal.caravan;
    const signed = pct > 0 ? `+${pct}%` : `${pct}%`;
    return {
      element: el,
      percent: pct,
      tag,
      symbol,
      hex,
      label: `${el.toUpperCase()} ${symbol} ${signed}`,
      ariaText: `${el} ${tag.toLowerCase()} ${signed}`,
    };
  });

  return {
    style: BOSS_RESIST_PROFILES[style] ? style : 'bulwark',
    pills,
    hint: profile.hint,
  };
}
