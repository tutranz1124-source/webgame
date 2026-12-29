// bridgebound/g149-viewport-layout.mjs
// G149: Safe-Area Responsive Viewport & Playable-Bridge Layout Solver.
// Computes non-overlapping inset rectangles for desktop ultrawide, split-screen,
// and mobile notched viewports so `#g104-top-stack`, G144 edge indicators, and
// touch action buttons stay clear of the playable bridge center.

export const LAYOUT_BREAKPOINTS = Object.freeze({
  compactWidthPx: 640,
  tabletWidthPx: 1024,
  ultrawideRatio: 2.0,
});

function nonNeg(value) {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
}

/**
 * Compute responsive safe-area insets and UI slot metrics.
 * Accepts optional CSS env(safe-area-inset-*) pixel values when available.
 */
export function computeSafeViewportLayout({
  width = 1280,
  height = 720,
  safeTop = 0,
  safeBottom = 0,
  safeLeft = 0,
  safeRight = 0,
  drawerOpen = false,
  drawerWidthPx = 380,
} = {}) {
  const w = Math.max(240, nonNeg(width) || 1280);
  const h = Math.max(240, nonNeg(height) || 720);
  const aspect = w / h;

  const isCompact = w < LAYOUT_BREAKPOINTS.compactWidthPx;
  const isTablet = !isCompact && w < LAYOUT_BREAKPOINTS.tabletWidthPx;
  const isUltrawide = aspect >= LAYOUT_BREAKPOINTS.ultrawideRatio;

  const topHudReserve = isCompact ? 68 : 60;
  const bottomBarReserve = isCompact ? 84 : 46;
  const sidePadBase = isCompact ? 16 : isUltrawide ? Math.round((w - h * 1.85) * 0.5) : 28;
  const clampedSidePad = Math.min(Math.round(w * 0.2), Math.max(12, sidePadBase));

  const marginTop = nonNeg(safeTop) + topHudReserve;
  const marginBottom = nonNeg(safeBottom) + bottomBarReserve;
  const marginLeft = nonNeg(safeLeft) + clampedSidePad;
  const drawerReserve = drawerOpen && !isCompact ? Math.min(Math.round(w * 0.36), nonNeg(drawerWidthPx)) : 0;
  const marginRight = nonNeg(safeRight) + clampedSidePad + drawerReserve;

  const playableWidth = Math.max(120, w - marginLeft - marginRight);
  const playableHeight = Math.max(120, h - marginTop - marginBottom);

  return {
    profile: isCompact ? 'mobile' : isTablet ? 'tablet' : isUltrawide ? 'ultrawide' : 'desktop',
    width: w,
    height: h,
    aspect: Number(aspect.toFixed(3)),
    edgeMargins: {
      marginTop,
      marginBottom,
      marginLeft,
      marginRight,
    },
    playableRect: {
      x: marginLeft,
      y: marginTop,
      width: playableWidth,
      height: playableHeight,
    },
    touchButtonSizePx: isCompact ? 48 : 44,
    topStackMaxWidthPx: Math.min(playableWidth, isCompact ? w - 24 : 760),
    showSideDrawer: !isCompact,
  };
}
