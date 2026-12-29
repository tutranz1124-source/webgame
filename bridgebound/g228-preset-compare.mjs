// bridgebound/g228-preset-compare.mjs
// G228: Side-by-Side Loadout Preset Comparator for Camp & Drawer UI.
// Compares two G140 loadout preset snapshots cleanly with non-color delta tags
// so players can spot catalyst, heat, or assist differences before swapping.

function cleanVal(val, maxLen = 24) {
  return String(val ?? 'none').replace(/[\r\n\t<>]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Compare two preset snapshots (`slotA` vs `slotB`) into a scannable row list.
 */
export function comparePresetSnapshots(slotA, slotB) {
  const a = slotA?.snapshot || slotA || null;
  const b = slotB?.snapshot || slotB || null;
  if (!a || !b) {
    return {
      ok: false,
      differentCount: 0,
      rows: [],
      summary: 'Select two saved presets to compare.',
    };
  }

  const catsA = Array.isArray(a.catalystIds) ? [...a.catalystIds].sort().join(', ') : 'none';
  const catsB = Array.isArray(b.catalystIds) ? [...b.catalystIds].sort().join(', ') : 'none';

  const fields = [
    { key: 'catalysts', label: 'Catalysts', left: cleanVal(catsA || 'none'), right: cleanVal(catsB || 'none') },
    { key: 'heatMask', label: 'Heat Mask', left: String(a.heatMask ?? 0), right: String(b.heatMask ?? 0) },
    { key: 'cleansePolicy', label: 'Cleanse', left: cleanVal(a.cleansePolicy), right: cleanVal(b.cleansePolicy) },
    { key: 'assistTargetMode', label: 'Assist', left: a.assistEnabled ? cleanVal(a.assistTargetMode) : 'off', right: b.assistEnabled ? cleanVal(b.assistTargetMode) : 'off' },
    { key: 'autoFlask', label: 'Auto-Flask', left: a.autoFlask ? 'ON' : 'OFF', right: b.autoFlask ? 'ON' : 'OFF' },
  ];

  const rows = fields.map((f) => ({
    ...f,
    changed: f.left !== f.right,
    symbol: f.left !== f.right ? '⇄' : '=',
  }));
  const differentCount = rows.filter((r) => r.changed).length;

  return {
    ok: true,
    differentCount,
    rows,
    summary: differentCount === 0 ? 'Presets match identically.' : `${differentCount} loadout differences.`,
  };
}
