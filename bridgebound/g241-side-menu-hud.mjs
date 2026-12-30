// bridgebound/g241-side-menu-hud.mjs
// G241: Collapsible Side Menu HUD & Minimal Top Strip (GUI Standard v1 + Cartoonist GUI v1).
// Enforces single-owner mounting, dark cartoon-ink styling compatible with Okabe-Ito,
// keeps only #bb-top-strip (+ secondary legacy drawer trigger) and #bb-comic-bubble
// over the 3D canvas when collapsed (<=8% desktop / <=12% mobile coverage), defers
// legacy 4-tab drawer & #g46-combat-log until opened, preserves all legacy DOM IDs,
// >=44px touch targets, Escape focus restore, reducedMotion, offline catch-up
// (>15000ms card + dt clamp), multi-tab sync, and full idempotent dispose().

import { createModalFocusTrap } from './g141-a11y-focus-trap.mjs';
import { createTabSyncChannel } from './g127-tab-sync-channel.mjs';
import { PALETTE_MODES, resolveCombatPalette } from './g111-accessibility-tokens.mjs';
import { comparePresetSnapshots } from './g228-preset-compare.mjs';
import { buildEncounterRewardForecast } from './g229-reward-forecast.mjs';
import { auditCssSafety } from './g185-css-token-sheet.mjs';

const OFFLINE_STORAGE_KEY = 'bridgebound_offline_state_v1';
const DEFAULT_OFFLINE_THRESHOLD_MS = 15000;
const ACTIVE_HUD_BY_DOC = new WeakMap();

const DEFAULT_PRESETS = Object.freeze({
  warden: {
    label: 'Warden Bulwark',
    snapshot: {
      catalystIds: ['brittle_edge', 'ward_prism'],
      heatMask: 2,
      cleansePolicy: 'auto_blight',
      assistEnabled: true,
      assistTargetMode: 'boss_focus',
      autoFlask: true,
      setResonance: '2pc Iron Sentinel · 3pc Ward Covenant',
    },
  },
  reaver: {
    label: 'Sunfire Reaver',
    snapshot: {
      catalystIds: ['ember_core', 'echo_blade'],
      heatMask: 4,
      cleansePolicy: 'manual',
      assistEnabled: true,
      assistTargetMode: 'nearest_threat',
      autoFlask: false,
      setResonance: '2pc Warborn · 3pc Solar Cascade',
    },
  },
  scholar: {
    label: 'Frost Scholar',
    snapshot: {
      catalystIds: ['rime_lens', 'seal_magnet'],
      heatMask: 3,
      cleansePolicy: 'auto_chill',
      assistEnabled: false,
      assistTargetMode: 'off',
      autoFlask: true,
      setResonance: '2pc Golden Covenant · 3pc Rime Weaver',
    },
  },
});

const HUD_CSS = `
[data-bb-gui-standard="v1"] {
  --bb-ink-stroke: #090c10;
  --bb-panel-bg: #18202c;
  --bb-card-bg: #1f2a3a;
  --bb-btn-bg: #263547;
  --bb-ink: #f7f3e8;
  --bb-muted: #d2dce6;
  --bb-accent: #f2c66e;
  --bb-ward: #7ef5c9;
  --bb-poise: #ffd166;
  --bb-danger: #ff5e57;
  --bb-rift: #8d7bff;
  --bb-focus: #f0e442;
}
[data-bb-gui-standard="v1"][data-bb-palette="cud_okabe_ito"] {
  --bb-accent: #E69F00;
  --bb-ward: #009E73;
  --bb-poise: #F0E442;
  --bb-danger: #D55E00;
  --bb-rift: #56B4E9;
  --bb-focus: #F0E442;
}
[data-bb-gui-standard="v1"][data-bb-palette="high_contrast"] {
  --bb-panel-bg: #0f141c;
  --bb-card-bg: #161e29;
  --bb-btn-bg: #1f2a38;
  --bb-accent: #ffef40;
  --bb-ward: #00ffaa;
  --bb-poise: #ffffff;
  --bb-danger: #ff3b00;
  --bb-rift: #66b3ff;
  --bb-focus: #ffffff;
}
#bridgebound-playtest-root {
  position: relative;
  width: 100vw;
  height: 100dvh;
  margin: 0;
  overflow: hidden;
  background: #12151b;
}
#bb-wire-stage, #bb-wire-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.bb-top-strip, .bb-top-strip *, .bb-side-menu, .bb-side-menu *, .bb-offline-card, .bb-offline-card *, .bb-comic-bubble, .bb-comic-bubble * {
  box-sizing: border-box;
}
.bb-top-strip {
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 20;
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  width: max-content;
  max-width: min(560px, calc(100vw - 16px));
  max-height: 55px;
  padding: 3px 6px;
  overflow: hidden;
  border-radius: 16px;
  border: 2.5px solid var(--bb-ink-stroke);
  background: var(--bb-panel-bg);
  color: var(--bb-ink);
  font: 700 12px/1.2 system-ui, -apple-system, sans-serif;
  box-shadow: 3px 3px 0 var(--bb-ink-stroke), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.bb-top-meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}
.bb-top-status, .bb-top-cue {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bb-touch-btn, .bb-side-menu select, .bb-side-menu summary {
  min-height: 44px;
  min-width: 44px;
  padding: 8px 12px;
  border-radius: 14px;
  border: 2.5px solid var(--bb-ink-stroke);
  background: var(--bb-btn-bg);
  color: var(--bb-ink);
  font: 700 13px/1.2 system-ui, -apple-system, sans-serif;
  box-shadow: 3px 3px 0 var(--bb-ink-stroke), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  cursor: pointer;
}
.bb-touch-btn:active {
  transform: translate(2px, 2px);
  box-shadow: 1px 1px 0 var(--bb-ink-stroke);
}
.bb-top-strip .bb-touch-btn {
  flex: 0 0 auto;
  padding: 6px 10px;
  white-space: nowrap;
}
.bb-drawer-btn {
  background: var(--bb-card-bg);
  color: var(--bb-accent);
}
.bb-drawer-btn[aria-expanded="true"] {
  border-color: var(--bb-accent);
}
.bb-touch-btn:focus-visible, .bb-side-menu select:focus-visible, .bb-side-menu summary:focus-visible {
  outline: 2.5px solid var(--bb-focus);
  outline-offset: 2px;
}
.bb-top-status {
  color: var(--bb-accent);
  letter-spacing: 0.02em;
}
.bb-top-cue {
  color: var(--bb-ward);
  font-variant-numeric: tabular-nums;
}
.bb-comic-bubble {
  position: fixed;
  bottom: 8px;
  left: 8px;
  z-index: 19;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: max-content;
  max-width: min(360px, calc(100vw - 16px));
  max-height: 30px;
  padding: 4px 10px;
  border: 2.5px solid var(--bb-ink-stroke);
  border-radius: 16px;
  background: var(--bb-panel-bg);
  color: var(--bb-ink);
  font: 700 12px/1.2 system-ui, -apple-system, sans-serif;
  box-shadow: 3px 3px 0 var(--bb-ink-stroke);
}
.bb-comic-bubble::after {
  content: "";
  position: absolute;
  bottom: -6px;
  left: 16px;
  width: 8px;
  height: 8px;
  background: var(--bb-panel-bg);
  border-right: 2.5px solid var(--bb-ink-stroke);
  border-bottom: 2.5px solid var(--bb-ink-stroke);
  transform: rotate(45deg);
}
.bb-comic-icon {
  flex: 0 0 auto;
}
.bb-comic-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.bb-side-menu {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 30;
  width: min(360px, 92vw);
  overflow-y: auto;
  padding: 14px;
  background: var(--bb-panel-bg);
  border-right: 3px solid var(--bb-ink-stroke);
  border-radius: 0 18px 18px 0;
  color: var(--bb-ink);
  font: 13px/1.45 system-ui, -apple-system, sans-serif;
  box-shadow: 4px 0 0 var(--bb-ink-stroke);
  display: grid;
  gap: 10px;
  align-content: start;
}
.bb-side-menu[hidden] {
  display: none !important;
}
.bb-side-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 2.5px solid var(--bb-ink-stroke);
  padding-bottom: 8px;
}
.bb-side-header h2 {
  margin: 0;
  font-size: 16px;
  color: var(--bb-accent);
}
.bb-sec-card {
  border: 2.5px solid var(--bb-ink-stroke);
  border-radius: 16px;
  padding: 10px;
  background: var(--bb-card-bg);
  box-shadow: 3px 3px 0 var(--bb-ink-stroke), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  display: grid;
  gap: 6px;
}
.bb-sec-card h3 {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--bb-accent);
}
.bb-sec-row {
  margin: 0;
  color: var(--bb-muted);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.bb-sec-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.bb-offline-card {
  position: fixed;
  bottom: 48px;
  left: 8px;
  z-index: 25;
  width: min(340px, calc(100vw - 16px));
  padding: 12px;
  border-radius: 16px;
  border: 3px solid var(--bb-ink-stroke);
  background: var(--bb-panel-bg);
  color: var(--bb-ink);
  font: 12px/1.4 system-ui, -apple-system, sans-serif;
  box-shadow: 3px 3px 0 var(--bb-ink-stroke), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  display: grid;
  gap: 8px;
}
.bb-offline-card[hidden] {
  display: none !important;
}
@media (max-width: 640px) {
  .bb-top-strip {
    max-width: calc(100vw - 16px);
    max-height: 55px;
    gap: 5px;
    padding: 3px 5px;
    font-size: 11px;
  }
  .bb-top-meta {
    display: grid;
    gap: 1px;
    line-height: 1.15;
  }
  .bb-drawer-label {
    display: none;
  }
  .bb-comic-bubble {
    max-width: min(260px, calc(100vw - 16px));
    max-height: 27px;
    padding: 3px 8px;
    font-size: 11px;
  }
}
@media (max-height: 450px) {
  .bb-top-strip {
    max-width: min(390px, calc(100vw - 16px));
  }
  .bb-comic-bubble {
    max-width: min(220px, calc(100vw - 16px));
    max-height: 27px;
    padding: 3px 8px;
    font-size: 11px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bb-top-strip, .bb-side-menu, .bb-offline-card, .bb-comic-bubble, .bb-touch-btn, .bb-touch-btn:active {
    transform: none !important;
    transition: none !important;
    animation: none !important;
  }
}
[data-bb-reduced-motion="true"] .bb-top-strip,
[data-bb-reduced-motion="true"] .bb-side-menu,
[data-bb-reduced-motion="true"] .bb-offline-card,
[data-bb-reduced-motion="true"] .bb-comic-bubble,
[data-bb-reduced-motion="true"] .bb-touch-btn,
[data-bb-reduced-motion="true"] .bb-touch-btn:active {
  transform: none !important;
  transition: none !important;
  animation: none !important;
}
[data-bb-gui-standard="v1"] > h1,
[data-bb-gui-standard="v1"] > .controls,
[data-bb-gui-standard="v1"] .combat-hud,
[data-bb-gui-standard="v1"] #boss-hud,
[data-bb-gui-standard="v1"] #g20-curse,
[data-bb-gui-standard="v1"] #g21-panel,
[data-bb-gui-standard="v1"] .movement,
[data-bb-gui-standard="v1"] .tactical,
[data-bb-gui-standard="v1"] #setup:not([open]),
[data-bb-gui-standard="v1"] #g45-loot-toast,
[data-bb-gui-standard="v1"] #g47-streak-pill,
[data-bb-gui-standard="v1"] #g54-stage-banner,
[data-bb-gui-standard="v1"] #g46-offline-banner {
  display: none !important;
}
[data-bb-gui-standard="v1"] .tray {
  position: static !important;
  width: 0 !important;
  height: 0 !important;
  min-height: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  border: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  overflow: visible !important;
  pointer-events: none !important;
}
[data-bb-gui-standard="v1"] .tray > :not(#management-panel) {
  display: none !important;
}
[data-bb-gui-standard="v1"][data-bb-legacy-drawer-open="true"] .tray {
  display: block !important;
}
[data-bb-gui-standard="v1"]:not([data-bb-legacy-drawer-open="true"]) #management-panel {
  display: none !important;
}
[data-bb-gui-standard="v1"][data-bb-legacy-drawer-open="true"] #management-panel {
  display: block !important;
  pointer-events: auto !important;
  position: fixed !important;
  top: 66px !important;
  bottom: 12px !important;
  right: 12px !important;
  left: auto !important;
  transform: none !important;
  width: min(420px, calc(100vw - 24px)) !important;
  max-height: calc(100dvh - 78px) !important;
  border: 3px solid var(--bb-ink-stroke) !important;
  border-radius: 16px !important;
  background: var(--bb-panel-bg) !important;
  box-shadow: 3px 3px 0 var(--bb-ink-stroke) !important;
  z-index: 35 !important;
  visibility: visible !important;
}
[data-bb-gui-standard="v1"]:not([data-bb-combat-log-open="true"]) #g46-combat-log {
  display: none !important;
}
`;

function formatElapsed(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins < 60) return `${mins}m ${secs}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function makeTabId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function mountSideMenuHud({
  mountEl = null,
  initialRealm = 'citadel',
  initialPaletteMode = 'standard',
  initialPaused = false,
  initialReducedMotion = false,
  offlineThresholdMs = DEFAULT_OFFLINE_THRESHOLD_MS,
  onPauseToggle = null,
  onPaletteChange = null,
  onReducedMotionChange = null,
  onAudioToggle = null,
  onClampDt = null,
  onPresetSwap = null,
  onGetDiagnostics = null,
} = {}) {
  const doc = mountEl?.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc || !mountEl) {
    return {
      get disposed() {
        return true;
      },
      update() {},
      openMenu() {},
      closeMenu() {},
      isOpen: () => false,
      getPaletteMode: () => initialPaletteMode,
      getReducedMotion: () => initialReducedMotion,
      getOverlayCoverageMetrics: () => ({
        viewportArea: 0,
        overlayArea: 0,
        coveragePct: 0,
        menuOpen: false,
        legacyDrawerOpen: false,
        combatLogOpen: false,
      }),
      dispose() {},
    };
  }

  if (ACTIVE_HUD_BY_DOC.has(doc)) {
    return ACTIVE_HUD_BY_DOC.get(doc);
  }

  // Deduplicate any stale HUD elements left behind by an earlier unguarded mount
  for (const staleSel of ['#bb-top-strip', '#bb-side-menu', '#bb-offline-card', '#bb-comic-bubble']) {
    const stale = doc.querySelectorAll?.(staleSel) || [];
    for (const node of stale) node?.remove?.();
  }

  let paletteMode = PALETTE_MODES[initialPaletteMode] ? initialPaletteMode : 'standard';
  let reducedMotion = Boolean(initialReducedMotion);
  let paused = Boolean(initialPaused);
  let menuOpen = false;
  let legacyDrawerOpen = false;
  let combatLogOpen = false;
  let syncingDrawerAttr = false;
  let activePresetKey = 'warden';
  let comparePresetKey = 'reaver';
  let offlineSealsTotal = 0;
  let offlineMatsTotal = 0;
  let lastOfflineSummary = 'No offline away time recorded yet.';
  let lastTabSyncStatus = 'Single-tab active';
  let lastComicIcon = '💬';
  let lastComicText = 'Bridge ready — advance at will.';
  let lastActiveAtMs = Date.now();
  let disposed = false;

  // Restore last active timestamp safely if available
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(OFFLINE_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Number.isFinite(parsed?.lastActiveAtMs)) {
        lastActiveAtMs = parsed.lastActiveAtMs;
      }
      if (Number.isFinite(parsed?.offlineSealsTotal)) offlineSealsTotal = parsed.offlineSealsTotal;
      if (Number.isFinite(parsed?.offlineMatsTotal)) offlineMatsTotal = parsed.offlineMatsTotal;
    }
  } catch {
    // Ignore storage read errors
  }

  // Apply GUI Standard v1 + Cartoonist GUI v1 default-collapsed dataset state
  if (mountEl.dataset) {
    mountEl.dataset.bbGuiStandard = 'v1';
    mountEl.dataset.bbGuiTheme = 'cartoonink';
    mountEl.dataset.bbMenuOpen = 'false';
    mountEl.dataset.bbLegacyDrawerOpen = 'false';
    mountEl.dataset.bbCombatLogOpen = 'false';
    mountEl.dataset.bbPalette = paletteMode;
    mountEl.dataset.bbReducedMotion = String(reducedMotion);
  }

  const setupEl = doc.getElementById('setup');
  const managementPanel = doc.getElementById('management-panel');
  const managementClose = doc.getElementById('management-close');
  const legacyPauseBtn = doc.getElementById('pause');
  const legacyStartBtn = doc.getElementById('start');

  // Ensure legacy setup and drawer start collapsed/deferred in default state
  if (setupEl && setupEl.open) {
    setupEl.open = false;
  }
  if (managementPanel) {
    managementPanel.hidden = true;
  }
  if (mountEl.dataset) {
    mountEl.dataset.managementOpen = 'false';
  }

  let styleEl = null;
  let ownsStyleEl = false;
  if (auditCssSafety(HUD_CSS).ok) {
    styleEl = doc.querySelector?.('style[data-g241-hud="true"]') || null;
    if (!styleEl) {
      styleEl = doc.createElement('style');
      styleEl.setAttribute('data-g241-hud', 'true');
      styleEl.textContent = HUD_CSS;
      mountEl.appendChild(styleEl);
      ownsStyleEl = true;
    } else if (styleEl.textContent !== HUD_CSS) {
      styleEl.textContent = HUD_CSS;
    }
  }

  // 1. Minimal Top Strip (only visible HUD when menu is collapsed)
  const topStrip = doc.createElement('header');
  topStrip.id = 'bb-top-strip';
  topStrip.className = 'bb-top-strip';
  topStrip.setAttribute('aria-label', 'Bridgebound combat status strip');

  const toggleBtn = doc.createElement('button');
  toggleBtn.id = 'bb-menu-toggle';
  toggleBtn.type = 'button';
  toggleBtn.className = 'bb-touch-btn';
  toggleBtn.setAttribute('aria-expanded', 'false');
  toggleBtn.setAttribute('aria-controls', 'bb-side-menu');
  toggleBtn.textContent = '☰ Menu';

  const topMeta = doc.createElement('div');
  topMeta.className = 'bb-top-meta';

  const topStatusEl = doc.createElement('span');
  topStatusEl.id = 'bb-top-status';
  topStatusEl.className = 'bb-top-status';
  topStatusEl.textContent = `${String(initialRealm).toUpperCase()} · Stage 1 · ▶ Active`;

  const topCueEl = doc.createElement('span');
  topCueEl.id = 'bb-top-cue';
  topCueEl.className = 'bb-top-cue';
  topCueEl.textContent = '⛨ WARD 0% · ◎ POISE 0%';

  const drawerBtn = doc.createElement('button');
  drawerBtn.id = 'bb-drawer-toggle';
  drawerBtn.type = 'button';
  drawerBtn.className = 'bb-touch-btn bb-drawer-btn';
  drawerBtn.setAttribute('aria-expanded', 'false');
  drawerBtn.setAttribute('aria-controls', 'management-panel');
  drawerBtn.setAttribute('aria-label', 'Open legacy 4-tab drawer (Summary, Gear, Salvage, Growth)');
  drawerBtn.title = 'Open 4-tab drawer';
  drawerBtn.hidden = !managementPanel;
  const drawerIcon = doc.createElement('span');
  drawerIcon.setAttribute('aria-hidden', 'true');
  drawerIcon.textContent = '◈';
  const drawerLabel = doc.createElement('span');
  drawerLabel.className = 'bb-drawer-label';
  drawerLabel.textContent = ' Gear';
  drawerBtn.append(drawerIcon, drawerLabel);

  topMeta.append(topStatusEl, topCueEl);
  topStrip.append(toggleBtn, topMeta, drawerBtn);
  mountEl.appendChild(topStrip);

  let lastDrawerTrigger = toggleBtn;

  // 2. Collapsible Side Menu (default collapsed)
  const sideMenu = doc.createElement('aside');
  sideMenu.id = 'bb-side-menu';
  sideMenu.className = 'bb-side-menu';
  sideMenu.hidden = true;
  sideMenu.setAttribute('aria-hidden', 'true');
  sideMenu.setAttribute('aria-label', 'Bridgebound tactical side menu');

  const sideHeader = doc.createElement('div');
  sideHeader.className = 'bb-side-header';
  const sideTitle = doc.createElement('h2');
  sideTitle.textContent = 'Bridgebound HUD';
  const closeBtn = doc.createElement('button');
  closeBtn.id = 'bb-menu-close';
  closeBtn.type = 'button';
  closeBtn.className = 'bb-touch-btn';
  closeBtn.textContent = '✕ Close';
  closeBtn.setAttribute('aria-label', 'Close side menu');
  sideHeader.append(sideTitle, closeBtn);
  sideMenu.appendChild(sideHeader);

  // Section 1: ⚔ Combat
  const combatSec = doc.createElement('section');
  combatSec.className = 'bb-sec-card';
  combatSec.setAttribute('aria-label', 'Combat status');
  const combatH = doc.createElement('h3');
  combatH.textContent = '⚔ Combat';
  const secStagger = doc.createElement('p');
  secStagger.id = 'bb-sec-stagger';
  secStagger.className = 'bb-sec-row';
  const secCombo = doc.createElement('p');
  secCombo.id = 'bb-sec-combo';
  secCombo.className = 'bb-sec-row';
  const secAffix = doc.createElement('p');
  secAffix.id = 'bb-sec-affix';
  secAffix.className = 'bb-sec-row';
  const openCombatLogBtn = doc.createElement('button');
  openCombatLogBtn.id = 'bb-open-combat-log';
  openCombatLogBtn.type = 'button';
  openCombatLogBtn.className = 'bb-touch-btn';
  openCombatLogBtn.setAttribute('aria-expanded', 'false');
  openCombatLogBtn.setAttribute('aria-controls', 'g46-combat-log');
  openCombatLogBtn.textContent = '⚔ Show Combat Log';
  const inlineCombatLog = doc.createElement('p');
  inlineCombatLog.id = 'bb-inline-combat-log';
  inlineCombatLog.className = 'bb-sec-row';
  inlineCombatLog.hidden = true;
  inlineCombatLog.textContent = 'No boss or counter events recorded yet.';
  combatSec.append(combatH, secStagger, secCombo, secAffix, openCombatLogBtn, inlineCombatLog);

  // Section 2: ◈ Loadout & Sets (hidden until opened)
  const loadoutSec = doc.createElement('section');
  loadoutSec.className = 'bb-sec-card';
  loadoutSec.setAttribute('aria-label', 'Loadout and relic sets');
  const loadoutDetails = doc.createElement('details');
  loadoutDetails.id = 'bb-loadout-details';
  const loadoutSummary = doc.createElement('summary');
  loadoutSummary.textContent = '◈ Loadout & Sets';
  const secCatalysts = doc.createElement('p');
  secCatalysts.id = 'bb-sec-catalysts';
  secCatalysts.className = 'bb-sec-row';
  const secResonance = doc.createElement('p');
  secResonance.id = 'bb-sec-resonance';
  secResonance.className = 'bb-sec-row';
  const presetRow = doc.createElement('div');
  presetRow.className = 'bb-sec-actions';
  const presetASelect = doc.createElement('select');
  presetASelect.id = 'bb-preset-a';
  presetASelect.setAttribute('aria-label', 'Active preset');
  const presetBSelect = doc.createElement('select');
  presetBSelect.id = 'bb-preset-b';
  presetBSelect.setAttribute('aria-label', 'Compare preset');
  for (const [k, v] of Object.entries(DEFAULT_PRESETS)) {
    const optA = doc.createElement('option');
    optA.value = k;
    optA.textContent = v.label;
    presetASelect.appendChild(optA);
    const optB = doc.createElement('option');
    optB.value = k;
    optB.textContent = v.label;
    presetBSelect.appendChild(optB);
  }
  presetASelect.value = activePresetKey;
  presetBSelect.value = comparePresetKey;
  const presetSwapBtn = doc.createElement('button');
  presetSwapBtn.id = 'bb-preset-swap';
  presetSwapBtn.type = 'button';
  presetSwapBtn.className = 'bb-touch-btn';
  presetSwapBtn.textContent = '⇄ Swap Preset';
  presetRow.append(presetASelect, presetBSelect, presetSwapBtn);
  const presetCompareOut = doc.createElement('p');
  presetCompareOut.id = 'bb-preset-compare-out';
  presetCompareOut.className = 'bb-sec-row';
  const openLegacyDrawerBtn = doc.createElement('button');
  openLegacyDrawerBtn.id = 'bb-open-legacy-drawer';
  openLegacyDrawerBtn.type = 'button';
  openLegacyDrawerBtn.className = 'bb-touch-btn';
  openLegacyDrawerBtn.setAttribute('aria-expanded', 'false');
  openLegacyDrawerBtn.setAttribute('aria-controls', 'management-panel');
  openLegacyDrawerBtn.textContent = '◈ Open 4-Tab Drawer';
  openLegacyDrawerBtn.hidden = !managementPanel;
  loadoutDetails.append(
    loadoutSummary,
    secCatalysts,
    secResonance,
    presetRow,
    presetCompareOut,
    openLegacyDrawerBtn
  );
  loadoutSec.appendChild(loadoutDetails);

  // Section 3: ◆ Rewards & Rifts
  const rewardsSec = doc.createElement('section');
  rewardsSec.className = 'bb-sec-card';
  rewardsSec.setAttribute('aria-label', 'Rewards and rifts');
  const rewardsH = doc.createElement('h3');
  rewardsH.textContent = '◆ Rewards & Rifts';
  const secForecast = doc.createElement('p');
  secForecast.id = 'bb-sec-forecast';
  secForecast.className = 'bb-sec-row';
  const secRift = doc.createElement('p');
  secRift.id = 'bb-sec-rift';
  secRift.className = 'bb-sec-row';
  const secContracts = doc.createElement('p');
  secContracts.id = 'bb-sec-contracts';
  secContracts.className = 'bb-sec-row';
  rewardsSec.append(rewardsH, secForecast, secRift, secContracts);

  // Section 4: ⛨ Offline & Sync
  const offlineSec = doc.createElement('section');
  offlineSec.className = 'bb-sec-card';
  offlineSec.setAttribute('aria-label', 'Offline catch-up and tab sync');
  const offlineH = doc.createElement('h3');
  offlineH.textContent = '⛨ Offline & Sync';
  const secOffline = doc.createElement('p');
  secOffline.id = 'bb-sec-offline';
  secOffline.className = 'bb-sec-row';
  secOffline.textContent = lastOfflineSummary;
  const secTabSync = doc.createElement('p');
  secTabSync.id = 'bb-sec-tabsync';
  secTabSync.className = 'bb-sec-row';
  secTabSync.textContent = `⇄ Tab sync: ${lastTabSyncStatus}`;
  const offlineActions = doc.createElement('div');
  offlineActions.className = 'bb-sec-actions';
  const pauseBtn = doc.createElement('button');
  pauseBtn.id = 'bb-pause-toggle';
  pauseBtn.type = 'button';
  pauseBtn.className = 'bb-touch-btn';
  pauseBtn.setAttribute('aria-pressed', String(paused));
  pauseBtn.textContent = paused ? '▶ Resume Run' : '⏸ Pause Run';
  const openSetupBtn = doc.createElement('button');
  openSetupBtn.id = 'bb-open-setup';
  openSetupBtn.type = 'button';
  openSetupBtn.className = 'bb-touch-btn';
  openSetupBtn.textContent = '⚙ Run Setup';
  openSetupBtn.hidden = !setupEl;
  offlineActions.append(pauseBtn, openSetupBtn);
  offlineSec.append(offlineH, secOffline, secTabSync, offlineActions);

  // Section 5: ⚙ Display & A11y
  const a11ySec = doc.createElement('section');
  a11ySec.className = 'bb-sec-card';
  a11ySec.setAttribute('aria-label', 'Display and accessibility');
  const a11yH = doc.createElement('h3');
  a11yH.textContent = '⚙ Display & A11y';
  const paletteSelect = doc.createElement('select');
  paletteSelect.id = 'bb-palette-select';
  paletteSelect.setAttribute('aria-label', 'Color palette mode');
  for (const [val, label] of [
    ['standard', 'Palette: Standard'],
    ['cud_okabe_ito', 'Palette: Okabe-Ito (CUD)'],
    ['high_contrast', 'Palette: High Contrast'],
  ]) {
    const opt = doc.createElement('option');
    opt.value = val;
    opt.textContent = label;
    paletteSelect.appendChild(opt);
  }
  paletteSelect.value = paletteMode;

  const a11yActions = doc.createElement('div');
  a11yActions.className = 'bb-sec-actions';
  const reducedBtn = doc.createElement('button');
  reducedBtn.id = 'bb-reduced-motion-toggle';
  reducedBtn.type = 'button';
  reducedBtn.className = 'bb-touch-btn';
  reducedBtn.setAttribute('aria-pressed', String(reducedMotion));
  reducedBtn.textContent = reducedMotion ? '◎ Reduced Motion: ON' : '◎ Reduced Motion: OFF';

  const audioBtn = doc.createElement('button');
  audioBtn.id = 'bb-audio-link';
  audioBtn.type = 'button';
  audioBtn.className = 'bb-touch-btn';
  audioBtn.textContent = '♪ Audio Toggle';

  const keybindBtn = doc.createElement('button');
  keybindBtn.id = 'bb-keybind-link';
  keybindBtn.type = 'button';
  keybindBtn.className = 'bb-touch-btn';
  keybindBtn.setAttribute('aria-expanded', 'false');
  keybindBtn.textContent = '⌨ Keybinds';

  a11yActions.append(reducedBtn, audioBtn, keybindBtn);

  const keybindList = doc.createElement('p');
  keybindList.id = 'bb-keybind-list';
  keybindList.className = 'bb-sec-row';
  keybindList.hidden = true;
  keybindList.textContent = 'WASD/Arrows: Move · Q: Dash · E: Brace · R: Weapon Art · F: Ultimate · Esc: Menu';

  const diagDetails = doc.createElement('details');
  diagDetails.id = 'bb-diag-details';
  const diagSummary = doc.createElement('summary');
  diagSummary.textContent = '◎ Diagnostics';
  const secDiag = doc.createElement('p');
  secDiag.id = 'bb-sec-diag';
  secDiag.className = 'bb-sec-row';
  secDiag.textContent = 'Diagnostics load when opened.';
  diagDetails.append(diagSummary, secDiag);

  a11ySec.append(a11yH, paletteSelect, a11yActions, keybindList, diagDetails);

  sideMenu.append(combatSec, loadoutSec, rewardsSec, offlineSec, a11ySec);
  mountEl.appendChild(sideMenu);

  // 3. Dismissible Offline-Return Summary Card (shown ONLY when awayMs > threshold)
  const offlineCard = doc.createElement('section');
  offlineCard.id = 'bb-offline-card';
  offlineCard.className = 'bb-offline-card';
  offlineCard.hidden = true;
  offlineCard.setAttribute('role', 'status');
  offlineCard.setAttribute('aria-label', 'Offline return summary');
  const offlineCardText = doc.createElement('p');
  offlineCardText.id = 'bb-offline-summary';
  offlineCardText.className = 'bb-sec-row';
  const offlineDismissBtn = doc.createElement('button');
  offlineDismissBtn.id = 'bb-offline-dismiss';
  offlineDismissBtn.type = 'button';
  offlineDismissBtn.className = 'bb-touch-btn';
  offlineDismissBtn.textContent = '✕ Dismiss';
  offlineCard.append(offlineCardText, offlineDismissBtn);
  mountEl.appendChild(offlineCard);

  // 4. Single Short Comic Speech-Bubble Callout in Bottom Corner (3.B)
  const comicBubble = doc.createElement('div');
  comicBubble.id = 'bb-comic-bubble';
  comicBubble.className = 'bb-comic-bubble';
  comicBubble.setAttribute('role', 'status');
  comicBubble.setAttribute('aria-live', 'polite');
  comicBubble.setAttribute('aria-atomic', 'true');
  const comicIconEl = doc.createElement('span');
  comicIconEl.id = 'bb-comic-icon';
  comicIconEl.className = 'bb-comic-icon';
  comicIconEl.setAttribute('aria-hidden', 'true');
  comicIconEl.textContent = lastComicIcon;
  const comicTextEl = doc.createElement('span');
  comicTextEl.id = 'bb-comic-text';
  comicTextEl.className = 'bb-comic-text';
  comicTextEl.textContent = lastComicText;
  comicBubble.append(comicIconEl, comicTextEl);
  mountEl.appendChild(comicBubble);

  const setIfChanged = (el, val) => {
    if (el && el.textContent !== val) el.textContent = val;
  };
  let lastWireOut = {};
  let lastCtx = {};
  let lastTopCueColor = '';

  function refreshSideMenuContent(wireOut = lastWireOut, ctx = lastCtx) {
    const stageNum = Math.max(1, Math.floor(Number(ctx.stage) || 1));
    const poisePct = Math.min(100, Math.max(0, Math.round((Number(ctx.bossPoiseRatio) || 0) * 100)));

    // Combat section
    setIfChanged(secStagger, wireOut.staggerPill?.label || `◎ POISE ${poisePct}%`);
    setIfChanged(secCombo, wireOut.comboHud?.headline || '● CHAIN 0/4');
    setIfChanged(secAffix, wireOut.affixLine?.text || 'No active affixes');

    // Loadout & Sets section (details stay collapsed until opened)
    const cats = Array.isArray(ctx.equippedCatalysts) && ctx.equippedCatalysts.length > 0
      ? ctx.equippedCatalysts.join(', ')
      : DEFAULT_PRESETS[activePresetKey].snapshot.catalystIds.join(', ');
    setIfChanged(secCatalysts, `◈ Catalysts: ${cats} · Flask: ${ctx.hasCleanseFlask ? 'Ready' : 'Empty'}`);

    // Rewards & Rifts section
    const forecast = buildEncounterRewardForecast({
      stage: stageNum,
      rushTier: Number(ctx.rushTier) || 0,
      heat: Number(ctx.heat) || 0,
      isBoss: Boolean(ctx.bossStyle),
      zoneMutator: ctx.zoneMutator || null,
      paletteMode,
    });
    setIfChanged(secForecast, forecast.badges.map((b) => `${b.symbol} ${b.label}`).join(' · '));
    setIfChanged(
      secRift,
      ctx.zoneMutator?.label
        ? `◆ Rift: ${ctx.zoneMutator.label}`
        : '◆ Rift: Standard Crossing'
    );
    setIfChanged(
      secContracts,
      ctx.contractLabel
        ? `◆ Contract: ${ctx.contractLabel}`
        : '◆ Contract: Open Expedition'
    );

    if (diagDetails.open) renderDiagnostics();
  }

  function syncPauseBtnLabel() {
    if (legacyPauseBtn && legacyPauseBtn.disabled && legacyStartBtn) {
      const startDisabled = Boolean(legacyStartBtn.disabled);
      if (pauseBtn.disabled !== startDisabled) pauseBtn.disabled = startDisabled;
      if (pauseBtn.getAttribute('aria-pressed') !== 'false') {
        pauseBtn.setAttribute('aria-pressed', 'false');
      }
      setIfChanged(pauseBtn, startDisabled ? '… Loading Knight' : '▶ Start Run');
    } else {
      if (pauseBtn.disabled) pauseBtn.disabled = false;
      const pressed = String(paused);
      if (pauseBtn.getAttribute('aria-pressed') !== pressed) {
        pauseBtn.setAttribute('aria-pressed', pressed);
      }
      setIfChanged(pauseBtn, paused ? '▶ Resume Run' : '⏸ Pause Run');
    }
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    sideMenu.hidden = true;
    sideMenu.setAttribute('aria-hidden', 'true');
    toggleBtn.setAttribute('aria-expanded', 'false');
    if (mountEl.dataset) mountEl.dataset.bbMenuOpen = 'false';
    focusTrap.close();
  }

  function setLegacyDrawerOpen(next, { showCombatLog = false, restoreFocus = true, triggerEl = null } = {}) {
    const wantOpen = Boolean(next);
    if (wantOpen) {
      if (triggerEl) lastDrawerTrigger = triggerEl;
      if (menuOpen) closeMenu();
      if (setupEl && setupEl.open) setupEl.open = false;
    }
    legacyDrawerOpen = wantOpen;
    combatLogOpen = wantOpen && Boolean(showCombatLog);
    syncingDrawerAttr = true;
    try {
      if (mountEl.dataset) {
        mountEl.dataset.bbLegacyDrawerOpen = String(legacyDrawerOpen);
        mountEl.dataset.bbCombatLogOpen = String(combatLogOpen);
        mountEl.dataset.managementOpen = String(legacyDrawerOpen);
      }
      if (managementPanel) {
        managementPanel.hidden = !legacyDrawerOpen;
      }
    } finally {
      syncingDrawerAttr = false;
    }
    drawerBtn.setAttribute('aria-expanded', String(legacyDrawerOpen));
    openLegacyDrawerBtn.setAttribute('aria-expanded', String(legacyDrawerOpen));
    openCombatLogBtn.setAttribute('aria-expanded', String(combatLogOpen));
    if (legacyDrawerOpen) {
      (managementClose || managementPanel)?.focus?.();
    } else if (restoreFocus) {
      const target = lastDrawerTrigger && !lastDrawerTrigger.hidden ? lastDrawerTrigger : toggleBtn;
      target?.focus?.();
    }
  }

  function openMenu() {
    if (menuOpen) return;
    setLegacyDrawerOpen(false, { restoreFocus: false });
    if (setupEl && setupEl.open) setupEl.open = false;
    menuOpen = true;
    sideMenu.hidden = false;
    sideMenu.setAttribute('aria-hidden', 'false');
    toggleBtn.setAttribute('aria-expanded', 'true');
    if (mountEl.dataset) mountEl.dataset.bbMenuOpen = 'true';
    syncPauseBtnLabel();
    refreshSideMenuContent(lastWireOut, lastCtx);
    focusTrap.open();
  }

  const focusTrap = createModalFocusTrap(sideMenu, {
    initialFocusEl: closeBtn,
    onClose: () => {
      menuOpen = false;
      sideMenu.hidden = true;
      sideMenu.setAttribute('aria-hidden', 'true');
      toggleBtn.setAttribute('aria-expanded', 'false');
      if (mountEl.dataset) mountEl.dataset.bbMenuOpen = 'false';
    },
  });

  // Multi-tab sync via G127
  const tabSync = createTabSyncChannel({
    tabId: makeTabId(),
    onMessage: (env) => {
      if (disposed) return;
      lastTabSyncStatus = `Synced (${env.type} · #${env.lamport})`;
      secTabSync.textContent = `⇄ Tab sync: ${lastTabSyncStatus}`;
    },
  });

  function persistOfflineState() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          OFFLINE_STORAGE_KEY,
          JSON.stringify({
            lastActiveAtMs,
            offlineSealsTotal,
            offlineMatsTotal,
          })
        );
      }
    } catch {
      // Ignore storage write errors
    }
  }

  function renderPresetComparison() {
    const a = DEFAULT_PRESETS[activePresetKey];
    const b = DEFAULT_PRESETS[comparePresetKey];
    const cmp = comparePresetSnapshots(a?.snapshot, b?.snapshot);
    const diffText = cmp.rows
      .filter((r) => r.changed)
      .slice(0, 3)
      .map((r) => `${r.symbol} ${r.label}: ${r.left} → ${r.right}`)
      .join(' · ');
    presetCompareOut.textContent = cmp.ok ? `${cmp.summary}${diffText ? ` (${diffText})` : ''}` : cmp.summary;
    secResonance.textContent = `◈ Resonance: ${a?.snapshot?.setResonance || 'None'}`;
  }
  renderPresetComparison();

  const onToggleClick = () => (menuOpen ? closeMenu() : openMenu());
  const onDrawerToggleClick = () => {
    setLegacyDrawerOpen(!legacyDrawerOpen, {
      showCombatLog: false,
      restoreFocus: true,
      triggerEl: drawerBtn,
    });
  };
  const onCloseClick = () => closeMenu();
  const onOfflineDismiss = () => {
    offlineCard.hidden = true;
  };
  const renderDiagnostics = () => {
    const diag = typeof onGetDiagnostics === 'function' ? onGetDiagnostics() : null;
    if (!diag || typeof diag !== 'object') {
      secDiag.textContent = `Theme: cartoonink · Palette: ${paletteMode} · Menu: ${menuOpen ? 'open' : 'closed'} · Drawer: ${legacyDrawerOpen ? 'open' : 'closed'}`;
      return;
    }
    const keys = Object.keys(diag).slice(0, 6);
    const summary = keys
      .map((k) => {
        const v = diag[k];
        if (v && typeof v === 'object') return `${k}:ok`;
        return `${k}:${String(v).slice(0, 20)}`;
      })
      .join(' · ');
    secDiag.textContent = summary || 'Diagnostics ready.';
  };
  const onDiagToggle = () => {
    if (diagDetails.open) renderDiagnostics();
  };
  const onOpenCombatLogClick = () => {
    const legacyLog = doc.getElementById('g46-combat-log');
    if (legacyLog) {
      closeMenu();
      setLegacyDrawerOpen(true, { showCombatLog: true, restoreFocus: false, triggerEl: toggleBtn });
      const summaryTab = doc.querySelector?.('#g103-drawer-tabs [data-tab="summary"]');
      summaryTab?.click?.();
      return;
    }
    inlineCombatLog.hidden = !inlineCombatLog.hidden;
    openCombatLogBtn.setAttribute('aria-expanded', String(!inlineCombatLog.hidden));
  };
  const onOpenLegacyDrawerClick = () => {
    closeMenu();
    setLegacyDrawerOpen(true, { showCombatLog: false, restoreFocus: false, triggerEl: toggleBtn });
  };
  const onOpenSetupClick = () => {
    closeMenu();
    setLegacyDrawerOpen(false, { restoreFocus: false });
    if (setupEl) setupEl.open = true;
  };
  const onPauseClick = () => {
    if (legacyPauseBtn && legacyPauseBtn.disabled && legacyStartBtn) {
      legacyStartBtn.click?.();
      closeMenu();
      return;
    }
    paused = !paused;
    syncPauseBtnLabel();
    tabSync.publish('pause_state', { paused });
    onPauseToggle?.(paused);
  };
  const onPaletteSelect = () => {
    paletteMode = PALETTE_MODES[paletteSelect.value] ? paletteSelect.value : 'standard';
    if (mountEl.dataset) mountEl.dataset.bbPalette = paletteMode;
    onPaletteChange?.(paletteMode);
    tabSync.publish('palette_mode', { paletteMode });
  };
  const onReducedClick = () => {
    reducedMotion = !reducedMotion;
    reducedBtn.setAttribute('aria-pressed', String(reducedMotion));
    reducedBtn.textContent = reducedMotion ? '◎ Reduced Motion: ON' : '◎ Reduced Motion: OFF';
    if (mountEl.dataset) mountEl.dataset.bbReducedMotion = String(reducedMotion);
    onReducedMotionChange?.(reducedMotion);
  };
  const onAudioClick = () => {
    if (typeof onAudioToggle === 'function') {
      onAudioToggle();
    } else {
      const legacySoundBtn = doc.getElementById('sound');
      legacySoundBtn?.click?.();
    }
  };
  const onKeybindClick = () => {
    keybindList.hidden = !keybindList.hidden;
    keybindBtn.setAttribute('aria-expanded', String(!keybindList.hidden));
  };
  const onPresetSelectChange = () => {
    activePresetKey = presetASelect.value;
    comparePresetKey = presetBSelect.value;
    renderPresetComparison();
  };
  const onPresetSwapClick = () => {
    const prevA = activePresetKey;
    activePresetKey = comparePresetKey;
    comparePresetKey = prevA;
    presetASelect.value = activePresetKey;
    presetBSelect.value = comparePresetKey;
    renderPresetComparison();
    onPresetSwap?.(DEFAULT_PRESETS[activePresetKey]);
  };
  const onDocKeyDownCapture = (event) => {
    if (!event || disposed) return;
    if (event.key === 'Escape' && legacyDrawerOpen) {
      event.preventDefault();
      event.stopPropagation();
      setLegacyDrawerOpen(false, { restoreFocus: true });
    }
  };
  const onManagementCloseClick = () => {
    setLegacyDrawerOpen(false, { restoreFocus: true });
  };
  const onSetupToggle = () => {
    if (setupEl?.open) {
      closeMenu();
      setLegacyDrawerOpen(false, { restoreFocus: false });
    }
  };
  const onVisibilityChange = () => {
    if (disposed) return;
    if (doc.hidden) {
      lastActiveAtMs = Date.now();
      persistOfflineState();
      tabSync.publish('tab_hidden', { at: lastActiveAtMs });
      return;
    }
    // Returning to tab: clamp dt, preserve progress, and show summary only if away > threshold
    onClampDt?.();
    const now = Date.now();
    const awayMs = Math.max(0, now - lastActiveAtMs);
    lastActiveAtMs = now;
    if (awayMs > 0) {
      const awayHours = awayMs / 3600000;
      const gainedSeals = Math.max(0, Math.round(awayHours * 12 * 10) / 10);
      const gainedMats = Math.max(0, Math.round(awayHours * 24));
      offlineSealsTotal = Math.round((offlineSealsTotal + gainedSeals) * 10) / 10;
      offlineMatsTotal += gainedMats;
      lastOfflineSummary = `⛨ Away ${formatElapsed(awayMs)} · +${gainedSeals} Seals · +${gainedMats} Mats`;
      secOffline.textContent = lastOfflineSummary;
      persistOfflineState();
      tabSync.publish('tab_resume', { awayMs, gainedSeals, gainedMats });
      if (awayMs > offlineThresholdMs) {
        offlineCardText.textContent = `${lastOfflineSummary} (Progress preserved)`;
        offlineCard.hidden = false;
      }
    }
  };

  let drawerObserver = null;
  if (typeof MutationObserver === 'function') {
    drawerObserver = new MutationObserver(() => {
      if (disposed || syncingDrawerAttr) return;
      const attrOpen = mountEl.dataset?.managementOpen === 'true';
      if (attrOpen && !legacyDrawerOpen) {
        setLegacyDrawerOpen(true, { showCombatLog: false, restoreFocus: false });
      } else if (!attrOpen && legacyDrawerOpen) {
        setLegacyDrawerOpen(false, { restoreFocus: false });
      }
    });
    drawerObserver.observe(mountEl, { attributes: true, attributeFilter: ['data-management-open'] });
  }

  toggleBtn.addEventListener('click', onToggleClick);
  drawerBtn.addEventListener('click', onDrawerToggleClick);
  closeBtn.addEventListener('click', onCloseClick);
  offlineDismissBtn.addEventListener('click', onOfflineDismiss);
  openCombatLogBtn.addEventListener('click', onOpenCombatLogClick);
  openLegacyDrawerBtn.addEventListener('click', onOpenLegacyDrawerClick);
  openSetupBtn.addEventListener('click', onOpenSetupClick);
  pauseBtn.addEventListener('click', onPauseClick);
  paletteSelect.addEventListener('change', onPaletteSelect);
  reducedBtn.addEventListener('click', onReducedClick);
  audioBtn.addEventListener('click', onAudioClick);
  keybindBtn.addEventListener('click', onKeybindClick);
  diagDetails.addEventListener('toggle', onDiagToggle);
  presetASelect.addEventListener('change', onPresetSelectChange);
  presetBSelect.addEventListener('change', onPresetSelectChange);
  presetSwapBtn.addEventListener('click', onPresetSwapClick);
  doc.addEventListener('keydown', onDocKeyDownCapture, true);
  doc.addEventListener('visibilitychange', onVisibilityChange);
  managementClose?.addEventListener?.('click', onManagementCloseClick);
  setupEl?.addEventListener?.('toggle', onSetupToggle);

  function resolveComicCallout(wireOut, ctx, realmLabel, stageNum) {
    const trimLine = (val) => String(val ?? '').replace(/\s+/g, ' ').trim().slice(0, 72);
    const banner = trimLine(wireOut?.activeBanner?.text);
    if (banner) return { icon: '⚔', text: banner };
    const ctxLine = trimLine(ctx.comicLine);
    if (ctxLine) return { icon: '⚔', text: ctxLine };
    const latestLog = trimLine(doc.getElementById('g46-combat-log-list')?.firstElementChild?.textContent);
    if (latestLog) return { icon: '⚔', text: latestLog };
    const dmgFeedback = trimLine(doc.getElementById('damage-feedback')?.textContent);
    if (dmgFeedback) return { icon: '⚔', text: dmgFeedback };
    if (ctx.bossStaggered) return { icon: '◎', text: 'Boss staggered — press the attack!' };
    if (ctx.lowHpActive) return { icon: '⛨', text: 'Low HP — ward or brace!' };
    const affixText = trimLine(wireOut?.affixLine?.text);
    if (affixText && affixText !== 'No active affixes') return { icon: '◆', text: affixText };
    if (paused) return { icon: '⏸', text: 'Run paused — progress held safely.' };
    return { icon: '💬', text: trimLine(`${realmLabel} Stage ${stageNum} — bridge clear.`) };
  }

  function getOverlayCoverageMetrics() {
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const vw = Number(win?.innerWidth) || 0;
    const vh = Number(win?.innerHeight) || 0;
    const viewportArea = vw > 0 && vh > 0 ? vw * vh : 0;
    const rectArea = (el) => {
      if (!el || el.hidden || typeof el.getBoundingClientRect !== 'function') return 0;
      const r = el.getBoundingClientRect();
      return Math.max(0, r.width) * Math.max(0, r.height);
    };
    let overlayArea = rectArea(topStrip) + rectArea(comicBubble);
    if (!sideMenu.hidden) overlayArea += rectArea(sideMenu);
    if (!offlineCard.hidden) overlayArea += rectArea(offlineCard);
    if (legacyDrawerOpen && managementPanel) overlayArea += rectArea(managementPanel);
    if (setupEl?.open) overlayArea += rectArea(setupEl);
    const coveragePct = viewportArea > 0 ? Number(((overlayArea / viewportArea) * 100).toFixed(2)) : 0;
    return {
      viewportArea,
      overlayArea: Math.round(overlayArea),
      coveragePct,
      menuOpen,
      legacyDrawerOpen,
      combatLogOpen,
    };
  }

  function update(wireOut = {}, ctx = {}) {
    if (disposed) return;
    lastWireOut = wireOut;
    lastCtx = ctx;
    if (typeof ctx.paused === 'boolean' && ctx.paused !== paused) {
      paused = ctx.paused;
    }
    if (managementPanel && managementPanel.hidden !== !legacyDrawerOpen) {
      managementPanel.hidden = !legacyDrawerOpen;
    }
    syncPauseBtnLabel();
    const pal = resolveCombatPalette(paletteMode);
    const realmLabel = String(wireOut.realm || ctx.realm || initialRealm).toUpperCase();
    const stageNum = Math.max(1, Math.floor(Number(ctx.stage) || 1));
    const stateSymbol = paused ? '⏸ Paused' : '▶ Active';
    setIfChanged(topStatusEl, `${realmLabel} · Stage ${stageNum} · ${stateSymbol}`);

    const wardPct = Math.min(100, Math.max(0, Math.round(((Number(ctx.wardRemainingMs) || 0) / 4000) * 100)));
    const poisePct = Math.min(100, Math.max(0, Math.round((Number(ctx.bossPoiseRatio) || 0) * 100)));
    setIfChanged(topCueEl, `⛨ WARD ${wardPct}% · ◎ POISE ${poisePct}%`);
    if (pal.ward !== lastTopCueColor) {
      lastTopCueColor = pal.ward;
      topCueEl.style.color = pal.ward;
    }

    // Single short comic speech bubble in bottom corner (3.B)
    const callout = resolveComicCallout(wireOut, ctx, realmLabel, stageNum);
    if (callout.icon !== lastComicIcon) {
      lastComicIcon = callout.icon;
      comicIconEl.textContent = callout.icon;
    }
    if (callout.text !== lastComicText) {
      lastComicText = callout.text;
      comicTextEl.textContent = callout.text;
    }

    if (menuOpen) {
      refreshSideMenuContent(wireOut, ctx);
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (ACTIVE_HUD_BY_DOC.get(doc) === api) {
      ACTIVE_HUD_BY_DOC.delete(doc);
    }
    drawerObserver?.disconnect?.();
    drawerObserver = null;
    toggleBtn.removeEventListener('click', onToggleClick);
    drawerBtn.removeEventListener('click', onDrawerToggleClick);
    closeBtn.removeEventListener('click', onCloseClick);
    offlineDismissBtn.removeEventListener('click', onOfflineDismiss);
    openCombatLogBtn.removeEventListener('click', onOpenCombatLogClick);
    openLegacyDrawerBtn.removeEventListener('click', onOpenLegacyDrawerClick);
    openSetupBtn.removeEventListener('click', onOpenSetupClick);
    pauseBtn.removeEventListener('click', onPauseClick);
    paletteSelect.removeEventListener('change', onPaletteSelect);
    reducedBtn.removeEventListener('click', onReducedClick);
    audioBtn.removeEventListener('click', onAudioClick);
    keybindBtn.removeEventListener('click', onKeybindClick);
    diagDetails.removeEventListener('toggle', onDiagToggle);
    presetASelect.removeEventListener('change', onPresetSelectChange);
    presetBSelect.removeEventListener('change', onPresetSelectChange);
    presetSwapBtn.removeEventListener('click', onPresetSwapClick);
    doc.removeEventListener('keydown', onDocKeyDownCapture, true);
    doc.removeEventListener('visibilitychange', onVisibilityChange);
    managementClose?.removeEventListener?.('click', onManagementCloseClick);
    setupEl?.removeEventListener?.('toggle', onSetupToggle);
    if (mountEl.dataset) {
      delete mountEl.dataset.bbGuiStandard;
      delete mountEl.dataset.bbGuiTheme;
      delete mountEl.dataset.bbMenuOpen;
      delete mountEl.dataset.bbLegacyDrawerOpen;
      delete mountEl.dataset.bbCombatLogOpen;
      delete mountEl.dataset.bbPalette;
      delete mountEl.dataset.bbReducedMotion;
    }
    focusTrap.dispose();
    tabSync.dispose();
    topStrip.remove();
    sideMenu.remove();
    offlineCard.remove();
    comicBubble.remove();
    if (ownsStyleEl) styleEl?.remove();
  }

  const api = {
    get disposed() {
      return disposed;
    },
    update,
    openMenu,
    closeMenu,
    setLegacyDrawerOpen,
    isOpen: () => menuOpen,
    getPaletteMode: () => paletteMode,
    getReducedMotion: () => reducedMotion,
    getOverlayCoverageMetrics,
    dispose,
  };

  ACTIVE_HUD_BY_DOC.set(doc, api);
  return api;
}
