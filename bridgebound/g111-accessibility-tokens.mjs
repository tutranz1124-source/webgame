// bridgebound/g111-accessibility-tokens.mjs
// G111: Color-blind safe palette modes (Okabe-Ito / Color Universal Design, Wong 2011)
// paired with non-color shape, stroke-dash, and symbol redundancy per Game Accessibility Guidelines.
// References:
// - Okabe & Ito (2008) / Bang Wong, Nature Methods 8(6):441 (2011):
//   #E69F00 #56B4E9 #009E73 #F0E442 #0072B2 #D55E00 #CC79A7 #000000
// - gameaccessibilityguidelines.com ("Ensure no essential information is conveyed by a fixed colour alone")

export const OKABE_ITO = Object.freeze({
  orange: '#E69F00',
  skyBlue: '#56B4E9',
  bluishGreen: '#009E73',
  yellow: '#F0E442',
  blue: '#0072B2',
  vermilion: '#D55E00',
  reddishPurple: '#CC79A7',
  black: '#000000',
});

export const PALETTE_MODES = Object.freeze({
  standard: {
    danger: '#ff5e57',
    burn: '#ff7a3d',
    chill: '#7fd4ff',
    bleed: '#e6496b',
    ward: '#7ef5c9',
    bossPoise: '#ffd166',
    shrine: '#ff6f61',
    caravan: '#f2c66e',
    rift: '#8d7bff',
  },
  cud_okabe_ito: {
    danger: OKABE_ITO.vermilion,
    burn: OKABE_ITO.orange,
    chill: OKABE_ITO.skyBlue,
    bleed: OKABE_ITO.reddishPurple,
    ward: OKABE_ITO.bluishGreen,
    bossPoise: OKABE_ITO.yellow,
    shrine: OKABE_ITO.vermilion,
    caravan: OKABE_ITO.orange,
    rift: OKABE_ITO.blue,
  },
  high_contrast: {
    danger: '#ff3b00',
    burn: '#ffbf00',
    chill: '#00d9ff',
    bleed: '#ff66cc',
    ward: '#00ffaa',
    bossPoise: '#ffffff',
    shrine: '#ff3b00',
    caravan: '#ffef40',
    rift: '#66b3ff',
  },
});

const TELEGRAPH_SHAPES = Object.freeze({
  melee: { shape: 'triangle', dashArray: 'none', symbol: '▲', label: 'STRIKE' },
  ring: { shape: 'double_circle', dashArray: '6 4', symbol: '◎', label: 'RING' },
  pulse: { shape: 'hexagon', dashArray: '4 3', symbol: '⬡', label: 'PULSE' },
  shrine: { shape: 'diamond', dashArray: 'none', symbol: '◆', label: 'SHRINE' },
  caravan: { shape: 'square', dashArray: '8 4', symbol: '■', label: 'CARAVAN' },
  rift: { shape: 'star', dashArray: '2 4', symbol: '✦', label: 'RIFT' },
  ward: { shape: 'shield', dashArray: 'none', symbol: '⛨', label: 'WARD' },
});

export function resolveCombatPalette(mode = 'standard') {
  return PALETTE_MODES[mode] || PALETTE_MODES.standard;
}

/**
 * Return color + geometric shape + stroke dash + symbol + short text label
 * so telegraphs and minimap POIs stay distinguishable even in greyscale or CVD vision.
 */
export function formatTelegraphSignifier(kind, mode = 'standard') {
  const palette = resolveCombatPalette(mode);
  const shapeInfo = TELEGRAPH_SHAPES[kind] || TELEGRAPH_SHAPES.pulse;
  const colorByKind = {
    melee: palette.danger,
    ring: palette.danger,
    pulse: palette.rift,
    shrine: palette.shrine,
    caravan: palette.caravan,
    rift: palette.rift,
    ward: palette.ward,
  };
  return {
    kind,
    hex: colorByKind[kind] || palette.bossPoise,
    shape: shapeInfo.shape,
    dashArray: shapeInfo.dashArray,
    symbol: shapeInfo.symbol,
    label: shapeInfo.label,
  };
}
