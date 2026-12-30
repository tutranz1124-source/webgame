// bridgebound/g241-side-menu-hud.mjs
// Slim Cartoonist GUI v1 + GUI Standard v1 side menu HUD for Bridgebound.
// Keeps #bb-top-strip (+ #bb-drawer-toggle) and #bb-comic-bubble over the 3D
// canvas when collapsed (<=8% desktop / <=12% mobile), defers #management-panel
// and #g46-combat-log, preserves legacy IDs, offline >15s card + dt clamp,
// tab-sync, Okabe-Ito palettes, reducedMotion, and idempotent dispose().

import { createModalFocusTrap } from './g141-a11y-focus-trap.mjs';
import { createTabSyncChannel } from './g127-tab-sync-channel.mjs';
import { PALETTE_MODES, resolveCombatPalette } from './g111-accessibility-tokens.mjs';
import { auditCssSafety } from './g185-css-token-sheet.mjs';

const OFFLINE_KEY = 'bridgebound_offline_state_v1';
const DEFAULT_OFFLINE_MS = 15000;
const ACTIVE_HUD_BY_DOC = new WeakMap();

const HUD_CSS = `[data-bb-gui-standard="v1"]{--bb-ink-stroke:#090c10;--bb-panel-bg:#18202c;--bb-card-bg:#1f2a3a;--bb-btn-bg:#263547;--bb-ink:#f7f3e8;--bb-muted:#d2dce6;--bb-accent:#f2c66e;--bb-ward:#7ef5c9;--bb-focus:#f0e442;--bb-danger:#ff6b57}
[data-bb-gui-standard="v1"][data-bb-palette="cud_okabe_ito"]{--bb-accent:#E69F00;--bb-ward:#009E73;--bb-focus:#F0E442;--bb-danger:#D55E00}
[data-bb-gui-standard="v1"][data-bb-palette="high_contrast"]{--bb-panel-bg:#0f141c;--bb-card-bg:#161e29;--bb-btn-bg:#1f2a38;--bb-accent:#ffef40;--bb-ward:#00ffaa;--bb-focus:#fff;--bb-danger:#ff5555}
#bridgebound-playtest-root{position:relative;width:100vw;height:100dvh;margin:0;overflow:hidden;background:#12151b}
#bb-wire-stage,#bb-wire-canvas{display:block;width:100%;height:100%}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.bb-top-strip,.bb-top-strip *,.bb-side-menu,.bb-side-menu *,.bb-offline-card,.bb-offline-card *,.bb-comic-bubble,.bb-comic-bubble *,.bb-start-overlay,.bb-start-overlay *{box-sizing:border-box}
.bb-top-strip{position:fixed;top:8px;left:8px;z-index:20;display:inline-flex;flex-wrap:nowrap;align-items:center;gap:6px;width:max-content;max-width:min(560px,calc(100vw - 16px));max-height:55px;padding:3px 6px;overflow:hidden;border-radius:16px;border:2.5px solid var(--bb-ink-stroke);background:var(--bb-panel-bg);color:var(--bb-ink);font:700 12px/1.2 system-ui,-apple-system,sans-serif;box-shadow:3px 3px 0 var(--bb-ink-stroke),inset 0 1px 0 rgba(255,255,255,.08)}
.bb-top-meta{display:inline-flex;align-items:center;gap:8px;min-width:0;overflow:hidden}
.bb-top-status,.bb-top-cue,.bb-comic-text{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bb-touch-btn,.bb-side-menu select,.bb-side-menu summary{min-height:44px;min-width:44px;padding:8px 12px;border-radius:14px;border:2.5px solid var(--bb-ink-stroke);background:var(--bb-btn-bg);color:var(--bb-ink);font:700 13px/1.2 system-ui,-apple-system,sans-serif;box-shadow:3px 3px 0 var(--bb-ink-stroke),inset 0 1px 0 rgba(255,255,255,.08);cursor:pointer}
.bb-touch-btn:active{transform:translate(2px,2px);box-shadow:1px 1px 0 var(--bb-ink-stroke)}
.bb-top-strip .bb-touch-btn{flex:0 0 auto;padding:6px 10px;white-space:nowrap}
.bb-drawer-btn{background:var(--bb-card-bg);color:var(--bb-accent)}
.bb-drawer-btn[aria-expanded="true"]{border-color:var(--bb-accent)}
.bb-touch-btn:focus-visible,.bb-side-menu select:focus-visible,.bb-side-menu summary:focus-visible{outline:2.5px solid var(--bb-focus);outline-offset:2px}
.bb-top-status{color:var(--bb-accent);letter-spacing:.02em}
.bb-top-cue{color:var(--bb-ward);font-variant-numeric:tabular-nums}
.bb-comic-bubble{position:fixed;bottom:8px;left:8px;z-index:19;pointer-events:none;display:inline-flex;align-items:center;gap:6px;width:max-content;max-width:min(360px,calc(100vw - 16px));max-height:30px;padding:4px 10px;border:2.5px solid var(--bb-ink-stroke);border-radius:16px;background:var(--bb-panel-bg);color:var(--bb-ink);font:700 12px/1.2 system-ui,-apple-system,sans-serif;box-shadow:3px 3px 0 var(--bb-ink-stroke)}
.bb-comic-bubble::after{content:"";position:absolute;bottom:-6px;left:16px;width:8px;height:8px;background:var(--bb-panel-bg);border-right:2.5px solid var(--bb-ink-stroke);border-bottom:2.5px solid var(--bb-ink-stroke);transform:rotate(45deg)}
.bb-comic-icon{flex:0 0 auto}
.bb-comic-text{min-width:0}
.bb-start-overlay{position:fixed;inset:0;margin:auto;z-index:22;width:min(320px,calc(100vw - 24px));height:fit-content;max-height:calc(100dvh - 110px);overflow-y:auto;padding:14px 16px;border-radius:18px;border:3px solid var(--bb-ink-stroke);background:var(--bb-panel-bg);color:var(--bb-ink);font:13px/1.4 system-ui,-apple-system,sans-serif;box-shadow:4px 4px 0 var(--bb-ink-stroke),inset 0 1px 0 rgba(255,255,255,.08);display:grid;gap:10px;text-align:center}
.bb-start-overlay[hidden],.bb-start-error[hidden]{display:none!important}
[data-bb-gui-standard="v1"][data-running="true"]:not([data-bb-fatal-error="true"]) #bb-start-overlay,[data-bb-gui-standard="v1"][data-bb-menu-open="true"] #bb-start-overlay,[data-bb-gui-standard="v1"][data-bb-legacy-drawer-open="true"] #bb-start-overlay,[data-bb-gui-standard="v1"][data-bb-setup-open="true"] #bb-start-overlay{display:none!important}
.bb-start-title{margin:0;font-size:18px;letter-spacing:.08em;color:var(--bb-accent)}
.bb-start-status{margin:0;font-size:12px;color:var(--bb-muted);overflow-wrap:anywhere}
.bb-start-error{margin:0;padding:8px 10px;border:2px solid var(--bb-danger);border-radius:12px;background:var(--bb-card-bg);color:var(--bb-danger);font:700 12px/1.35 system-ui,-apple-system,sans-serif;text-align:left;overflow-wrap:anywhere}
.bb-start-actions{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center}
.bb-start-primary{background:var(--bb-accent);color:#121820}
.bb-start-primary:disabled{background:var(--bb-btn-bg);color:var(--bb-muted);opacity:.78;cursor:not-allowed;box-shadow:2px 2px 0 var(--bb-ink-stroke)}
.bb-start-setup{background:var(--bb-card-bg);color:var(--bb-ink)}
.bb-side-menu{position:fixed;top:0;left:0;bottom:0;z-index:30;width:min(360px,92vw);overflow-y:auto;padding:14px;background:var(--bb-panel-bg);border-right:3px solid var(--bb-ink-stroke);border-radius:0 18px 18px 0;color:var(--bb-ink);font:13px/1.45 system-ui,-apple-system,sans-serif;box-shadow:4px 0 0 var(--bb-ink-stroke);display:grid;gap:10px;align-content:start}
.bb-side-menu[hidden],.bb-offline-card[hidden]{display:none!important}
.bb-side-header{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:2.5px solid var(--bb-ink-stroke);padding-bottom:8px}
.bb-side-header h2{margin:0;font-size:16px;color:var(--bb-accent)}
.bb-sec-card{border:2.5px solid var(--bb-ink-stroke);border-radius:16px;padding:10px;background:var(--bb-card-bg);box-shadow:3px 3px 0 var(--bb-ink-stroke),inset 0 1px 0 rgba(255,255,255,.08);display:grid;gap:6px}
.bb-sec-card h3{margin:0;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:var(--bb-accent)}
.bb-sec-row{margin:0;color:var(--bb-muted);font-size:12px;overflow-wrap:anywhere}
.bb-sec-actions{display:flex;flex-wrap:wrap;gap:8px}
.bb-offline-card{position:fixed;bottom:48px;left:8px;z-index:25;width:min(340px,calc(100vw - 16px));padding:12px;border-radius:16px;border:3px solid var(--bb-ink-stroke);background:var(--bb-panel-bg);color:var(--bb-ink);font:12px/1.4 system-ui,-apple-system,sans-serif;box-shadow:3px 3px 0 var(--bb-ink-stroke),inset 0 1px 0 rgba(255,255,255,.08);display:grid;gap:8px}
@media(max-width:640px){.bb-top-strip{max-width:calc(100vw - 16px);max-height:55px;gap:5px;padding:3px 5px;font-size:11px}.bb-top-meta{display:grid;gap:1px;line-height:1.15}.bb-drawer-label{display:none}.bb-comic-bubble{max-width:min(260px,calc(100vw - 16px));max-height:27px;padding:3px 8px;font-size:11px}}
@media(max-height:450px){.bb-top-strip{max-width:min(390px,calc(100vw - 16px))}.bb-comic-bubble{max-width:min(220px,calc(100vw - 16px));max-height:27px;padding:3px 8px;font-size:11px}}
@media(prefers-reduced-motion:reduce){.bb-top-strip,.bb-side-menu,.bb-offline-card,.bb-comic-bubble,.bb-start-overlay,.bb-touch-btn,.bb-touch-btn:active{transform:none!important;transition:none!important;animation:none!important}}
[data-bb-reduced-motion="true"] .bb-top-strip,[data-bb-reduced-motion="true"] .bb-side-menu,[data-bb-reduced-motion="true"] .bb-offline-card,[data-bb-reduced-motion="true"] .bb-comic-bubble,[data-bb-reduced-motion="true"] .bb-start-overlay,[data-bb-reduced-motion="true"] .bb-touch-btn,[data-bb-reduced-motion="true"] .bb-touch-btn:active{transform:none!important;transition:none!important;animation:none!important}
[data-bb-gui-standard="v1"]>h1,[data-bb-gui-standard="v1"]>.controls,[data-bb-gui-standard="v1"] #g20-curse,[data-bb-gui-standard="v1"] .tactical,[data-bb-gui-standard="v1"] #setup:not([open]),[data-bb-gui-standard="v1"] #g45-loot-toast,[data-bb-gui-standard="v1"] #g47-streak-pill,[data-bb-gui-standard="v1"] #g54-stage-banner,[data-bb-gui-standard="v1"] #g46-offline-banner,[data-bb-gui-standard="v1"] #g21-panel #progression-details,[data-bb-gui-standard="v1"] #g21-panel:not(:has(#g21-choices:not([hidden]))),[data-bb-gui-standard="v1"] .tray>:not(#management-panel):not(#combat-mode):not(#g21-actions):not(#ultimate-panel){display:none!important}
[data-bb-gui-standard="v1"]:not([data-running="true"]) .combat-hud,[data-bb-gui-standard="v1"]:not([data-running="true"]) #boss-hud,[data-bb-gui-standard="v1"]:not([data-running="true"]) #g21-panel,[data-bb-gui-standard="v1"]:not([data-running="true"]) .tray>:not(#management-panel),[data-bb-gui-standard="v1"][data-terminal="true"] .tray>:not(#management-panel),[data-bb-gui-standard="v1"][data-bb-legacy-drawer-open="true"] .tray>:not(#management-panel),[data-bb-gui-standard="v1"] .movement{display:none!important}
[data-bb-gui-standard="v1"][data-running="true"] .combat-hud{position:fixed!important;top:68px!important;left:8px!important;right:auto!important;width:min(296px,calc(100vw - 16px))!important;padding:7px 10px!important;gap:4px 10px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:14px!important;background:var(--bb-panel-bg)!important;box-shadow:3px 3px 0 var(--bb-ink-stroke)!important;z-index:17!important}
[data-bb-gui-standard="v1"][data-running="true"] #boss-hud:not([hidden]){position:fixed!important;top:8px!important;right:8px!important;left:auto!important;transform:none!important;width:min(300px,32vw)!important;padding:8px 10px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:14px!important;background:var(--bb-panel-bg)!important;box-shadow:3px 3px 0 var(--bb-ink-stroke)!important;z-index:17!important}
[data-bb-gui-standard="v1"][data-running="true"] #boss-hud[data-exposed="true"]{border-color:var(--bb-ward)!important}
[data-bb-gui-standard="v1"][data-running="true"] #boss-hud[data-warning="true"]{border-color:var(--bb-accent)!important}
[data-bb-gui-standard="v1"][data-running="true"]:not([data-terminal="true"]) #g21-panel:not([hidden]):has(#g21-choices:not([hidden])){display:block!important;position:fixed!important;top:124px!important;right:8px!important;left:auto!important;bottom:auto!important;width:min(310px,calc(100vw - 16px))!important;max-height:42dvh!important;padding:10px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:16px!important;background:var(--bb-panel-bg)!important;box-shadow:3px 3px 0 var(--bb-ink-stroke)!important;z-index:18!important;overflow:auto!important}
[data-bb-gui-standard="v1"] #g21-choices button{min-height:44px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:12px!important;background:var(--bb-btn-bg)!important;color:var(--bb-ink)!important;box-shadow:2px 2px 0 var(--bb-ink-stroke)!important}
[data-bb-gui-standard="v1"] .tray{position:static!important;width:0!important;height:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;overflow:visible!important;pointer-events:none!important}
[data-bb-gui-standard="v1"][data-running="true"]:not([data-terminal="true"]):not([data-bb-legacy-drawer-open="true"]) .tray:has(#g21-actions:not([hidden]),#ultimate-panel:not([hidden]),#combat-mode:not([hidden])){position:fixed!important;bottom:8px!important;right:8px!important;left:auto!important;top:auto!important;width:min(332px,calc(100vw - 16px))!important;max-height:44dvh!important;padding:8px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:16px!important;background:var(--bb-panel-bg)!important;box-shadow:3px 3px 0 var(--bb-ink-stroke)!important;overflow:auto!important;pointer-events:auto!important;z-index:18!important}
[data-bb-gui-standard="v1"] #g21-actions button,[data-bb-gui-standard="v1"] #ultimate-use,[data-bb-gui-standard="v1"] #quick-cast{min-height:44px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:12px!important;box-shadow:2px 2px 0 var(--bb-ink-stroke)!important}
[data-bb-gui-standard="v1"] #setup[open]{z-index:28!important;border:3px solid var(--bb-ink-stroke)!important;border-radius:16px!important;background:var(--bb-panel-bg)!important;box-shadow:4px 4px 0 var(--bb-ink-stroke)!important}
[data-bb-gui-standard="v1"] #end-card:not([hidden]){z-index:24!important;border:3px solid var(--bb-ink-stroke)!important;border-radius:18px!important;background:var(--bb-panel-bg)!important;box-shadow:4px 4px 0 var(--bb-ink-stroke)!important}
[data-bb-gui-standard="v1"][data-bb-legacy-drawer-open="true"] .tray{display:block!important}
[data-bb-gui-standard="v1"]:not([data-bb-legacy-drawer-open="true"]) #management-panel{display:none!important}
[data-bb-gui-standard="v1"][data-bb-legacy-drawer-open="true"] #management-panel{display:block!important;pointer-events:auto!important;position:fixed!important;top:66px!important;bottom:12px!important;right:12px!important;left:auto!important;transform:none!important;width:min(420px,calc(100vw - 24px))!important;max-height:calc(100dvh - 78px)!important;border:3px solid var(--bb-ink-stroke)!important;border-radius:16px!important;background:var(--bb-panel-bg)!important;box-shadow:3px 3px 0 var(--bb-ink-stroke)!important;z-index:35!important;visibility:visible!important}
[data-bb-gui-standard="v1"]:not([data-bb-combat-log-open="true"]) #g46-combat-log{display:none!important}
@media(max-width:899px){[data-bb-gui-standard="v1"][data-running="true"] #boss-hud:not([hidden]){top:68px!important;right:8px!important;width:min(260px,calc(100vw - 320px))!important}}
@media(max-width:780px){[data-bb-gui-standard="v1"][data-running="true"]:not([data-terminal="true"]):not([data-bb-legacy-drawer-open="true"]) .tray:has(#g21-actions:not([hidden]),#ultimate-panel:not([hidden]),#combat-mode:not([hidden])){width:min(230px,calc(100vw - 156px))!important;padding:6px!important}}
@media(max-width:640px){[data-bb-gui-standard="v1"][data-running="true"] #boss-hud:not([hidden]){top:166px!important;left:8px!important;right:auto!important;width:min(296px,calc(100vw - 16px))!important}}
@media(pointer:coarse),(max-width:780px){[data-bb-gui-standard="v1"][data-running="true"]:not([data-terminal="true"]):not([data-bb-menu-open="true"]):not([data-bb-legacy-drawer-open="true"]):not([data-bb-setup-open="true"]) .movement{display:grid!important;position:fixed!important;bottom:42px!important;left:8px!important;z-index:18!important;gap:4px!important;grid-template-rows:repeat(2,44px)!important;grid-template-columns:repeat(3,44px)!important;margin:0!important}[data-bb-gui-standard="v1"] .movement button{min-width:44px!important;min-height:44px!important;border:2.5px solid var(--bb-ink-stroke)!important;border-radius:12px!important;background:var(--bb-panel-bg)!important;color:var(--bb-ink)!important;box-shadow:2px 2px 0 var(--bb-ink-stroke)!important}}
@media(max-height:500px) and (orientation:landscape){[data-bb-gui-standard="v1"][data-running="true"] .combat-hud{top:64px!important;width:min(240px,34vw)!important;padding:5px 8px!important}}`;

const fmtElapsed = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${s % 60}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
};
const makeTabId = () =>
  typeof crypto?.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const setIfChanged = (el, val) => {
  if (el && el.textContent !== val) el.textContent = val;
};
const trimLine = (val) => String(val ?? '').replace(/\s+/g, ' ').trim().slice(0, 72);

export function mountSideMenuHud({
  mountEl = null,
  initialRealm = 'citadel',
  initialPaletteMode = 'standard',
  initialPaused = false,
  initialReducedMotion = false,
  offlineThresholdMs = DEFAULT_OFFLINE_MS,
  onPauseToggle = null,
  onPaletteChange = null,
  onReducedMotionChange = null,
  onAudioToggle = null,
  onClampDt = null,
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
      reportFatalError() {},
      clearFatalError() {},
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
  if (ACTIVE_HUD_BY_DOC.has(doc)) return ACTIVE_HUD_BY_DOC.get(doc);

  for (const sel of ['#bb-top-strip', '#bb-side-menu', '#bb-offline-card', '#bb-comic-bubble', '#bb-start-overlay']) {
    for (const node of doc.querySelectorAll?.(sel) || []) node?.remove?.();
  }

  const mk = (tag, attrs = {}, text = '') => {
    const el = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'id') el.id = v;
      else if (k === 'class') el.className = v;
      else if (k === 'type') el.type = v;
      else if (k === 'hidden') el.hidden = Boolean(v);
      else if (k === 'title') el.title = v;
      else el.setAttribute(k, String(v));
    }
    if (text) el.textContent = text;
    return el;
  };

  let paletteMode = PALETTE_MODES[initialPaletteMode] ? initialPaletteMode : 'standard';
  let reducedMotion = Boolean(initialReducedMotion);
  let paused = Boolean(initialPaused);
  let menuOpen = false;
  let legacyDrawerOpen = false;
  let combatLogOpen = false;
  let syncingDrawerAttr = false;
  let fatalErrorMsg = '';
  let offlineSeals = 0;
  let offlineMats = 0;
  let lastOfflineSummary = 'No offline away time recorded yet.';
  let lastActiveAtMs = Date.now();
  let lastComicIcon = '💬';
  let lastComicText = 'Bridge ready — advance at will.';
  let lastTopCueColor = '';
  let lastWireOut = {};
  let lastCtx = {};
  let disposed = false;

  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(OFFLINE_KEY) : null;
    if (raw) {
      const p = JSON.parse(raw);
      if (Number.isFinite(p?.lastActiveAtMs)) lastActiveAtMs = p.lastActiveAtMs;
      if (Number.isFinite(p?.offlineSeals)) offlineSeals = p.offlineSeals;
      if (Number.isFinite(p?.offlineMats)) offlineMats = p.offlineMats;
    }
  } catch { /* ignore storage errors */ }

  const setupEl = doc.getElementById('setup');
  const managementPanel = doc.getElementById('management-panel');
  const managementClose = doc.getElementById('management-close');
  const legacyPauseBtn = doc.getElementById('pause');
  const legacyStartBtn = doc.getElementById('start');
  const assetStateEl = doc.getElementById('asset-state');
  if (setupEl?.open) setupEl.open = false;
  if (managementPanel) managementPanel.hidden = true;

  if (mountEl.dataset) {
    Object.assign(mountEl.dataset, {
      bbGuiStandard: 'v1',
      bbGuiTheme: 'cartoonink',
      bbMenuOpen: 'false',
      bbLegacyDrawerOpen: 'false',
      bbCombatLogOpen: 'false',
      bbSetupOpen: String(Boolean(setupEl?.open)),
      bbFatalError: 'false',
      bbPalette: paletteMode,
      bbReducedMotion: String(reducedMotion),
      managementOpen: 'false',
    });
  }

  let styleEl = null;
  let ownsStyleEl = false;
  if (auditCssSafety(HUD_CSS).ok) {
    styleEl = doc.querySelector?.('style[data-g241-hud="true"]') || null;
    if (!styleEl) {
      styleEl = mk('style', { 'data-g241-hud': 'true' }, HUD_CSS);
      mountEl.appendChild(styleEl);
      ownsStyleEl = true;
    } else if (styleEl.textContent !== HUD_CSS) {
      styleEl.textContent = HUD_CSS;
    }
  }

  // 1. Minimal Top Strip (#bb-top-strip + secondary legacy drawer trigger)
  const topStrip = mk('header', { id: 'bb-top-strip', class: 'bb-top-strip', 'aria-label': 'Bridgebound combat status strip' });
  const toggleBtn = mk('button', { id: 'bb-menu-toggle', type: 'button', class: 'bb-touch-btn', 'aria-expanded': 'false', 'aria-controls': 'bb-side-menu' }, '☰ Menu');
  const topMeta = mk('div', { class: 'bb-top-meta' });
  const topStatusEl = mk('span', { id: 'bb-top-status', class: 'bb-top-status' }, `${String(initialRealm).toUpperCase()} · Stage 1 · ▶ Active`);
  const topCueEl = mk('span', { id: 'bb-top-cue', class: 'bb-top-cue' }, '⛨ WARD 0% · ◎ POISE 0%');
  topMeta.append(topStatusEl, topCueEl);
  const drawerBtn = mk('button', {
    id: 'bb-drawer-toggle', type: 'button', class: 'bb-touch-btn bb-drawer-btn',
    'aria-expanded': 'false', 'aria-controls': 'management-panel',
    'aria-label': 'Open legacy 4-tab drawer (Summary, Gear, Salvage, Growth)',
    title: 'Open 4-tab drawer', hidden: !managementPanel,
  });
  drawerBtn.append(mk('span', { 'aria-hidden': 'true' }, '◈'), mk('span', { class: 'bb-drawer-label' }, ' Gear'));
  topStrip.append(toggleBtn, topMeta, drawerBtn);
  mountEl.appendChild(topStrip);
  let lastDrawerTrigger = toggleBtn;

  // 2. Collapsible 5-Section Side Menu
  const sideMenu = mk('aside', { id: 'bb-side-menu', class: 'bb-side-menu', hidden: true, 'aria-hidden': 'true', 'aria-label': 'Bridgebound tactical side menu' });
  const sideHeader = mk('div', { class: 'bb-side-header' });
  const closeBtn = mk('button', { id: 'bb-menu-close', type: 'button', class: 'bb-touch-btn', 'aria-label': 'Close side menu' }, '✕ Close');
  sideHeader.append(mk('h2', {}, 'Bridgebound HUD'), closeBtn);
  sideMenu.appendChild(sideHeader);

  // ⚔ Combat
  const combatSec = mk('section', { class: 'bb-sec-card', 'aria-label': 'Combat status' });
  const secStagger = mk('p', { id: 'bb-sec-stagger', class: 'bb-sec-row' });
  const secCombo = mk('p', { id: 'bb-sec-combo', class: 'bb-sec-row' });
  const secAffix = mk('p', { id: 'bb-sec-affix', class: 'bb-sec-row' });
  const openCombatLogBtn = mk('button', { id: 'bb-open-combat-log', type: 'button', class: 'bb-touch-btn', 'aria-expanded': 'false', 'aria-controls': 'g46-combat-log' }, '⚔ Show Combat Log');
  const inlineCombatLog = mk('p', { id: 'bb-inline-combat-log', class: 'bb-sec-row', hidden: true }, 'No boss or counter events recorded yet.');
  combatSec.append(mk('h3', {}, '⚔ Combat'), secStagger, secCombo, secAffix, openCombatLogBtn, inlineCombatLog);

  // ◈ Loadout & Sets (hidden until opened)
  const loadoutSec = mk('section', { class: 'bb-sec-card', 'aria-label': 'Loadout and relic sets' });
  const loadoutDetails = mk('details', { id: 'bb-loadout-details' });
  const secCatalysts = mk('p', { id: 'bb-sec-catalysts', class: 'bb-sec-row' });
  const openLegacyDrawerBtn = mk('button', { id: 'bb-open-legacy-drawer', type: 'button', class: 'bb-touch-btn', 'aria-expanded': 'false', 'aria-controls': 'management-panel', hidden: !managementPanel }, '◈ Open 4-Tab Drawer');
  loadoutDetails.append(mk('summary', {}, '◈ Loadout & Sets'), secCatalysts, openLegacyDrawerBtn);
  loadoutSec.appendChild(loadoutDetails);

  // ◆ Rewards & Rifts
  const rewardsSec = mk('section', { class: 'bb-sec-card', 'aria-label': 'Rewards and rifts' });
  const secForecast = mk('p', { id: 'bb-sec-forecast', class: 'bb-sec-row' });
  const secRift = mk('p', { id: 'bb-sec-rift', class: 'bb-sec-row' });
  const secContracts = mk('p', { id: 'bb-sec-contracts', class: 'bb-sec-row' });
  rewardsSec.append(mk('h3', {}, '◆ Rewards & Rifts'), secForecast, secRift, secContracts);

  // ⛨ Offline & Sync
  const offlineSec = mk('section', { class: 'bb-sec-card', 'aria-label': 'Offline catch-up and tab sync' });
  const secOffline = mk('p', { id: 'bb-sec-offline', class: 'bb-sec-row' }, lastOfflineSummary);
  const secTabSync = mk('p', { id: 'bb-sec-tabsync', class: 'bb-sec-row' }, '⇄ Tab sync: Single-tab active');
  const offlineActions = mk('div', { class: 'bb-sec-actions' });
  const pauseBtn = mk('button', { id: 'bb-pause-toggle', type: 'button', class: 'bb-touch-btn', 'aria-pressed': String(paused) }, paused ? '▶ Resume Run' : '⏸ Pause Run');
  const openSetupBtn = mk('button', { id: 'bb-open-setup', type: 'button', class: 'bb-touch-btn', hidden: !setupEl }, '⚙ Run Setup');
  offlineActions.append(pauseBtn, openSetupBtn);
  offlineSec.append(mk('h3', {}, '⛨ Offline & Sync'), secOffline, secTabSync, offlineActions);

  // ⚙ Display & A11y
  const a11ySec = mk('section', { class: 'bb-sec-card', 'aria-label': 'Display and accessibility' });
  const paletteSelect = mk('select', { id: 'bb-palette-select', 'aria-label': 'Color palette mode' });
  for (const [val, label] of [['standard', 'Palette: Standard'], ['cud_okabe_ito', 'Palette: Okabe-Ito (CUD)'], ['high_contrast', 'Palette: High Contrast']]) {
    paletteSelect.appendChild(mk('option', { value: val }, label));
  }
  paletteSelect.value = paletteMode;
  const a11yActions = mk('div', { class: 'bb-sec-actions' });
  const reducedBtn = mk('button', { id: 'bb-reduced-motion-toggle', type: 'button', class: 'bb-touch-btn', 'aria-pressed': String(reducedMotion) }, reducedMotion ? '◎ Reduced Motion: ON' : '◎ Reduced Motion: OFF');
  const audioBtn = mk('button', { id: 'bb-audio-link', type: 'button', class: 'bb-touch-btn' }, '♪ Audio Toggle');
  const keybindBtn = mk('button', { id: 'bb-keybind-link', type: 'button', class: 'bb-touch-btn', 'aria-expanded': 'false' }, '⌨ Keybinds');
  a11yActions.append(reducedBtn, audioBtn, keybindBtn);
  const keybindList = mk('p', { id: 'bb-keybind-list', class: 'bb-sec-row', hidden: true }, 'WASD/Arrows: Move · Q: Dash · E: Brace · R: Weapon Art · F: Ultimate · Esc: Menu');
  a11ySec.append(mk('h3', {}, '⚙ Display & A11y'), paletteSelect, a11yActions, keybindList);

  sideMenu.append(combatSec, loadoutSec, rewardsSec, offlineSec, a11ySec);
  mountEl.appendChild(sideMenu);

  // 3. Offline Summary Card (>15s away only) & 4. Single Comic Speech Bubble
  const offlineCard = mk('section', { id: 'bb-offline-card', class: 'bb-offline-card', hidden: true, role: 'status', 'aria-label': 'Offline return summary' });
  const offlineCardText = mk('p', { id: 'bb-offline-summary', class: 'bb-sec-row' });
  const offlineDismissBtn = mk('button', { id: 'bb-offline-dismiss', type: 'button', class: 'bb-touch-btn' }, '✕ Dismiss');
  offlineCard.append(offlineCardText, offlineDismissBtn);
  mountEl.appendChild(offlineCard);

  const comicBubble = mk('div', { id: 'bb-comic-bubble', class: 'bb-comic-bubble', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const comicIconEl = mk('span', { id: 'bb-comic-icon', class: 'bb-comic-icon', 'aria-hidden': 'true' }, lastComicIcon);
  const comicTextEl = mk('span', { id: 'bb-comic-text', class: 'bb-comic-text' }, lastComicText);
  comicBubble.append(comicIconEl, comicTextEl);
  mountEl.appendChild(comicBubble);

  // 5. Compact Centered Cartoonist Start Overlay (hidden once running, menu/drawer/setup open, or standalone without #start)
  const startOverlay = mk('section', { id: 'bb-start-overlay', class: 'bb-start-overlay', 'aria-label': 'Bridgebound start menu', hidden: !legacyStartBtn });
  const startTitleEl = mk('h2', { class: 'bb-start-title' }, 'BRIDGEBOUND');
  const startStatusEl = mk('p', { id: 'bb-start-status', class: 'bb-start-status', role: 'status' }, 'Loading Knight…');
  const startErrorEl = mk('p', { id: 'bb-start-error', class: 'bb-start-error', role: 'alert', hidden: true });
  const startActions = mk('div', { class: 'bb-start-actions' });
  const startBtn = mk('button', { id: 'bb-start-btn', type: 'button', class: 'bb-touch-btn bb-start-primary' }, '… Loading Knight');
  const startSetupBtn = mk('button', { id: 'bb-start-setup-btn', type: 'button', class: 'bb-touch-btn bb-start-setup', hidden: !setupEl }, '⚙ Setup');
  startActions.append(startBtn, startSetupBtn);
  startOverlay.append(startTitleEl, startStatusEl, startErrorEl, startActions);
  mountEl.appendChild(startOverlay);

  function syncStartOverlay() {
    const isRunning = mountEl.dataset?.running === 'true';
    const setupOpen = Boolean(setupEl?.open);
    const hasFatal = Boolean(fatalErrorMsg);
    if (mountEl.dataset) {
      mountEl.dataset.bbSetupOpen = String(setupOpen);
      mountEl.dataset.bbFatalError = String(hasFatal);
    }
    const statusText = trimLine(assetStateEl?.textContent) || (legacyStartBtn?.disabled ? 'Loading Knight…' : 'Ready to launch');
    setIfChanged(startStatusEl, statusText);
    const startDisabled = !legacyStartBtn || Boolean(legacyStartBtn.disabled);
    if (startBtn.disabled !== startDisabled) startBtn.disabled = startDisabled;
    setIfChanged(startBtn, hasFatal && startDisabled ? '⚠ Load Failed' : (startDisabled ? '… Loading Knight' : '▶ Start Run'));
    startErrorEl.hidden = !hasFatal;
    if (hasFatal) setIfChanged(startErrorEl, `⚠ ${fatalErrorMsg}`);
    const shouldShow = (Boolean(legacyStartBtn) || hasFatal) && (!isRunning || hasFatal) && !menuOpen && !legacyDrawerOpen && !setupOpen;
    if (startOverlay.hidden !== !shouldShow) startOverlay.hidden = !shouldShow;
  }

  function reportFatalError(msg) {
    const clean = String(msg ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!clean) return;
    fatalErrorMsg = clean;
    syncStartOverlay();
    lastComicIcon = '⚠';
    comicIconEl.textContent = '⚠';
    const shortMsg = trimLine(clean);
    lastComicText = shortMsg;
    comicTextEl.textContent = shortMsg;
  }

  function clearFatalError() {
    if (!fatalErrorMsg) return;
    fatalErrorMsg = '';
    syncStartOverlay();
  }

  syncStartOverlay();

  function refreshSideMenuContent(wireOut = lastWireOut, ctx = lastCtx) {
    const stageNum = Math.max(1, Math.floor(Number(ctx.stage) || 1));
    const poisePct = Math.min(100, Math.max(0, Math.round((Number(ctx.bossPoiseRatio) || 0) * 100)));
    setIfChanged(secStagger, wireOut.staggerPill?.label || `◎ POISE ${poisePct}%`);
    setIfChanged(secCombo, wireOut.comboHud?.headline || '● CHAIN 0/4');
    setIfChanged(secAffix, wireOut.affixLine?.text || 'No active affixes');
    const cats = Array.isArray(ctx.equippedCatalysts) && ctx.equippedCatalysts.length ? ctx.equippedCatalysts.join(', ') : 'brittle_edge, ward_prism';
    setIfChanged(secCatalysts, `◈ Catalysts: ${cats} · Flask: ${ctx.hasCleanseFlask ? 'Ready' : 'Empty'}`);
    const tier = Math.max(0, Math.floor(Number(ctx.rushTier) || 0));
    const heat = Math.max(0, Math.floor(Number(ctx.heat) || 0));
    const seals = (12 * (1 + heat * 0.1)).toFixed(1);
    const mats = (1.35 * (1 + tier * 0.12) * (1 + heat * 0.05) + stageNum * 0.04).toFixed(1);
    setIfChanged(secForecast, `◈ ~${seals} Seals/h · ◆ ~${mats} Mats`);
    setIfChanged(secRift, ctx.zoneMutator?.label ? `◆ Rift: ${ctx.zoneMutator.label}` : '◆ Rift: Standard Crossing');
    setIfChanged(secContracts, ctx.contractLabel ? `◆ Contract: ${ctx.contractLabel}` : '◆ Contract: Open Expedition');
  }

  function syncPauseBtnLabel() {
    if (legacyPauseBtn?.disabled && legacyStartBtn) {
      const sd = Boolean(legacyStartBtn.disabled);
      if (pauseBtn.disabled !== sd) pauseBtn.disabled = sd;
      if (pauseBtn.getAttribute('aria-pressed') !== 'false') pauseBtn.setAttribute('aria-pressed', 'false');
      setIfChanged(pauseBtn, sd ? '… Loading Knight' : '▶ Start Run');
    } else {
      if (pauseBtn.disabled) pauseBtn.disabled = false;
      const pr = String(paused);
      if (pauseBtn.getAttribute('aria-pressed') !== pr) pauseBtn.setAttribute('aria-pressed', pr);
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
    syncStartOverlay();
    focusTrap.close();
  }

  function setLegacyDrawerOpen(next, { showCombatLog = false, restoreFocus = true, triggerEl = null } = {}) {
    const want = Boolean(next);
    if (want) {
      if (triggerEl) lastDrawerTrigger = triggerEl;
      if (menuOpen) closeMenu();
      if (setupEl?.open) setupEl.open = false;
    }
    legacyDrawerOpen = want;
    combatLogOpen = want && Boolean(showCombatLog);
    syncingDrawerAttr = true;
    try {
      if (mountEl.dataset) {
        mountEl.dataset.bbLegacyDrawerOpen = String(legacyDrawerOpen);
        mountEl.dataset.bbCombatLogOpen = String(combatLogOpen);
        mountEl.dataset.managementOpen = String(legacyDrawerOpen);
      }
      if (managementPanel) managementPanel.hidden = !legacyDrawerOpen;
    } finally {
      syncingDrawerAttr = false;
    }
    drawerBtn.setAttribute('aria-expanded', String(legacyDrawerOpen));
    openLegacyDrawerBtn.setAttribute('aria-expanded', String(legacyDrawerOpen));
    openCombatLogBtn.setAttribute('aria-expanded', String(combatLogOpen));
    syncStartOverlay();
    if (legacyDrawerOpen) (managementClose || managementPanel)?.focus?.();
    else if (restoreFocus) (lastDrawerTrigger && !lastDrawerTrigger.hidden ? lastDrawerTrigger : toggleBtn)?.focus?.();
  }

  function openMenu() {
    if (menuOpen) return;
    setLegacyDrawerOpen(false, { restoreFocus: false });
    if (setupEl?.open) setupEl.open = false;
    menuOpen = true;
    sideMenu.hidden = false;
    sideMenu.setAttribute('aria-hidden', 'false');
    toggleBtn.setAttribute('aria-expanded', 'true');
    if (mountEl.dataset) mountEl.dataset.bbMenuOpen = 'true';
    syncPauseBtnLabel();
    syncStartOverlay();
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
      syncStartOverlay();
    },
  });

  const tabSync = createTabSyncChannel({
    tabId: makeTabId(),
    onMessage: (env) => {
      if (!disposed) setIfChanged(secTabSync, `⇄ Tab sync: Synced (${env.type} · #${env.lamport})`);
    },
  });

  const persistOffline = () => {
    try {
      localStorage?.setItem(OFFLINE_KEY, JSON.stringify({ lastActiveAtMs, offlineSeals, offlineMats }));
    } catch { /* ignore storage errors */ }
  };

  const onToggleClick = () => (menuOpen ? closeMenu() : openMenu());
  const onDrawerToggleClick = () => setLegacyDrawerOpen(!legacyDrawerOpen, { showCombatLog: false, restoreFocus: true, triggerEl: drawerBtn });
  const onCloseClick = () => closeMenu();
  const onOfflineDismiss = () => { offlineCard.hidden = true; };
  const onStartBtnClick = () => {
    if (legacyStartBtn && !legacyStartBtn.disabled) legacyStartBtn.click?.();
  };
  const onStartSetupClick = () => {
    closeMenu();
    setLegacyDrawerOpen(false, { restoreFocus: false });
    if (setupEl) setupEl.open = true;
    syncStartOverlay();
  };
  const onOpenCombatLogClick = () => {
    if (doc.getElementById('g46-combat-log')) {
      closeMenu();
      setLegacyDrawerOpen(true, { showCombatLog: true, restoreFocus: false, triggerEl: toggleBtn });
      doc.querySelector?.('#g103-drawer-tabs [data-tab="summary"]')?.click?.();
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
    syncStartOverlay();
  };
  const onPauseClick = () => {
    if (legacyPauseBtn?.disabled && legacyStartBtn) {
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
    setIfChanged(reducedBtn, reducedMotion ? '◎ Reduced Motion: ON' : '◎ Reduced Motion: OFF');
    if (mountEl.dataset) mountEl.dataset.bbReducedMotion = String(reducedMotion);
    onReducedMotionChange?.(reducedMotion);
  };
  const onAudioClick = () => (typeof onAudioToggle === 'function' ? onAudioToggle() : doc.getElementById('sound')?.click?.());
  const onKeybindClick = () => {
    keybindList.hidden = !keybindList.hidden;
    keybindBtn.setAttribute('aria-expanded', String(!keybindList.hidden));
  };
  const onDocKeyDownCapture = (e) => {
    if (e && !disposed && e.key === 'Escape' && legacyDrawerOpen) {
      e.preventDefault();
      e.stopPropagation();
      setLegacyDrawerOpen(false, { restoreFocus: true });
    }
  };
  const onManagementCloseClick = () => setLegacyDrawerOpen(false, { restoreFocus: true });
  const onSetupToggle = () => {
    if (setupEl?.open) {
      closeMenu();
      setLegacyDrawerOpen(false, { restoreFocus: false });
    }
    syncStartOverlay();
  };
  const onVisibilityChange = () => {
    if (disposed) return;
    if (doc.hidden) {
      lastActiveAtMs = Date.now();
      persistOffline();
      tabSync.publish('tab_hidden', { at: lastActiveAtMs });
      return;
    }
    onClampDt?.();
    const now = Date.now();
    const awayMs = Math.max(0, now - lastActiveAtMs);
    lastActiveAtMs = now;
    if (awayMs > 0) {
      const hrs = awayMs / 3600000;
      const gSeals = Math.max(0, Math.round(hrs * 120) / 10);
      const gMats = Math.max(0, Math.round(hrs * 24));
      offlineSeals = Math.round((offlineSeals + gSeals) * 10) / 10;
      offlineMats += gMats;
      lastOfflineSummary = `⛨ Away ${fmtElapsed(awayMs)} · +${gSeals} Seals · +${gMats} Mats`;
      setIfChanged(secOffline, lastOfflineSummary);
      persistOffline();
      tabSync.publish('tab_resume', { awayMs, gSeals, gMats });
      if (awayMs > offlineThresholdMs) {
        setIfChanged(offlineCardText, `${lastOfflineSummary} (Progress preserved)`);
        offlineCard.hidden = false;
      }
    }
  };

  let drawerObserver = null;
  if (typeof MutationObserver === 'function') {
    drawerObserver = new MutationObserver(() => {
      if (disposed || syncingDrawerAttr) return;
      const attrOpen = mountEl.dataset?.managementOpen === 'true';
      if (attrOpen !== legacyDrawerOpen) setLegacyDrawerOpen(attrOpen, { showCombatLog: false, restoreFocus: false });
      syncStartOverlay();
    });
    drawerObserver.observe(mountEl, { attributes: true, attributeFilter: ['data-management-open', 'data-running', 'data-terminal'] });
  }

  toggleBtn.addEventListener('click', onToggleClick);
  drawerBtn.addEventListener('click', onDrawerToggleClick);
  closeBtn.addEventListener('click', onCloseClick);
  offlineDismissBtn.addEventListener('click', onOfflineDismiss);
  startBtn.addEventListener('click', onStartBtnClick);
  startSetupBtn.addEventListener('click', onStartSetupClick);
  openCombatLogBtn.addEventListener('click', onOpenCombatLogClick);
  openLegacyDrawerBtn.addEventListener('click', onOpenLegacyDrawerClick);
  openSetupBtn.addEventListener('click', onOpenSetupClick);
  pauseBtn.addEventListener('click', onPauseClick);
  paletteSelect.addEventListener('change', onPaletteSelect);
  reducedBtn.addEventListener('click', onReducedClick);
  audioBtn.addEventListener('click', onAudioClick);
  keybindBtn.addEventListener('click', onKeybindClick);
  doc.addEventListener('keydown', onDocKeyDownCapture, true);
  doc.addEventListener('visibilitychange', onVisibilityChange);
  managementClose?.addEventListener?.('click', onManagementCloseClick);
  setupEl?.addEventListener?.('toggle', onSetupToggle);

  function resolveComicCallout(wireOut, ctx, realmLabel, stageNum) {
    const fatal = trimLine(fatalErrorMsg || ctx.fatalError);
    if (fatal) return { icon: '⚠', text: fatal };
    const banner = trimLine(wireOut?.activeBanner?.text);
    if (banner) return { icon: '⚔', text: banner };
    const ctxLine = trimLine(ctx.comicLine);
    if (ctxLine) return { icon: '⚔', text: ctxLine };
    const latestLog = trimLine(doc.getElementById('g46-combat-log-list')?.firstElementChild?.textContent);
    if (latestLog) return { icon: '⚔', text: latestLog };
    const dmg = trimLine(doc.getElementById('damage-feedback')?.textContent);
    if (dmg) return { icon: '⚔', text: dmg };
    if (ctx.bossStaggered) return { icon: '◎', text: 'Boss staggered — press the attack!' };
    if (ctx.lowHpActive) return { icon: '⛨', text: 'Low HP — ward or brace!' };
    const affixText = trimLine(wireOut?.affixLine?.text);
    if (affixText && affixText !== 'No active affixes') return { icon: '◆', text: affixText };
    if (legacyStartBtn && mountEl.dataset?.running !== 'true') {
      const st = trimLine(assetStateEl?.textContent);
      return { icon: legacyStartBtn.disabled ? '…' : '▶', text: st || 'Preparing arena…' };
    }
    if (paused) return { icon: '⏸', text: 'Run paused — progress held safely.' };
    return { icon: '💬', text: trimLine(`${realmLabel} Stage ${stageNum} — bridge clear.`) };
  }

  function getOverlayCoverageMetrics() {
    const win = doc.defaultView || (typeof window !== 'undefined' ? window : null);
    const viewportArea = Math.max(0, Number(win?.innerWidth) || 0) * Math.max(0, Number(win?.innerHeight) || 0);
    const area = (el) => {
      if (!el || el.hidden || typeof el.getBoundingClientRect !== 'function') return 0;
      const r = el.getBoundingClientRect();
      return Math.max(0, r.width) * Math.max(0, r.height);
    };
    let overlayArea = area(topStrip) + area(comicBubble);
    if (!startOverlay.hidden) overlayArea += area(startOverlay);
    if (!sideMenu.hidden) overlayArea += area(sideMenu);
    if (!offlineCard.hidden) overlayArea += area(offlineCard);
    if (legacyDrawerOpen && managementPanel) overlayArea += area(managementPanel);
    if (setupEl?.open) overlayArea += area(setupEl);
    return {
      viewportArea,
      overlayArea: Math.round(overlayArea),
      coveragePct: viewportArea > 0 ? Number(((overlayArea / viewportArea) * 100).toFixed(2)) : 0,
      menuOpen,
      legacyDrawerOpen,
      combatLogOpen,
    };
  }

  function update(wireOut = {}, ctx = {}) {
    if (disposed) return;
    lastWireOut = wireOut;
    lastCtx = ctx;
    if (typeof ctx.paused === 'boolean' && ctx.paused !== paused) paused = ctx.paused;
    if (managementPanel && managementPanel.hidden !== !legacyDrawerOpen) managementPanel.hidden = !legacyDrawerOpen;
    if (ctx.fatalError && ctx.fatalError !== fatalErrorMsg) reportFatalError(ctx.fatalError);
    syncPauseBtnLabel();
    syncStartOverlay();
    const pal = resolveCombatPalette(paletteMode);
    const realmLabel = String(wireOut.realm || ctx.realm || initialRealm).toUpperCase();
    const stageNum = Math.max(1, Math.floor(Number(ctx.stage) || 1));
    if (legacyStartBtn && mountEl.dataset?.running !== 'true') {
      setIfChanged(topStatusEl, `${realmLabel} · ${fatalErrorMsg ? '⚠ Error' : (legacyStartBtn.disabled ? '… Loading' : '▶ Ready')}`);
    } else {
      setIfChanged(topStatusEl, `${realmLabel} · Stage ${stageNum} · ${paused ? '⏸ Paused' : '▶ Active'}`);
    }
    const wardPct = Math.min(100, Math.max(0, Math.round(((Number(ctx.wardRemainingMs) || 0) / 4000) * 100)));
    const poisePct = Math.min(100, Math.max(0, Math.round((Number(ctx.bossPoiseRatio) || 0) * 100)));
    setIfChanged(topCueEl, `⛨ WARD ${wardPct}% · ◎ POISE ${poisePct}%`);
    if (pal.ward !== lastTopCueColor) {
      lastTopCueColor = pal.ward;
      topCueEl.style.color = pal.ward;
    }
    const callout = resolveComicCallout(wireOut, ctx, realmLabel, stageNum);
    if (callout.icon !== lastComicIcon) { lastComicIcon = callout.icon; comicIconEl.textContent = callout.icon; }
    if (callout.text !== lastComicText) { lastComicText = callout.text; comicTextEl.textContent = callout.text; }
    if (menuOpen) refreshSideMenuContent(wireOut, ctx);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (ACTIVE_HUD_BY_DOC.get(doc) === api) ACTIVE_HUD_BY_DOC.delete(doc);
    drawerObserver?.disconnect?.();
    drawerObserver = null;
    toggleBtn.removeEventListener('click', onToggleClick);
    drawerBtn.removeEventListener('click', onDrawerToggleClick);
    closeBtn.removeEventListener('click', onCloseClick);
    offlineDismissBtn.removeEventListener('click', onOfflineDismiss);
    startBtn.removeEventListener('click', onStartBtnClick);
    startSetupBtn.removeEventListener('click', onStartSetupClick);
    openCombatLogBtn.removeEventListener('click', onOpenCombatLogClick);
    openLegacyDrawerBtn.removeEventListener('click', onOpenLegacyDrawerClick);
    openSetupBtn.removeEventListener('click', onOpenSetupClick);
    pauseBtn.removeEventListener('click', onPauseClick);
    paletteSelect.removeEventListener('change', onPaletteSelect);
    reducedBtn.removeEventListener('click', onReducedClick);
    audioBtn.removeEventListener('click', onAudioClick);
    keybindBtn.removeEventListener('click', onKeybindClick);
    doc.removeEventListener('keydown', onDocKeyDownCapture, true);
    doc.removeEventListener('visibilitychange', onVisibilityChange);
    managementClose?.removeEventListener?.('click', onManagementCloseClick);
    setupEl?.removeEventListener?.('toggle', onSetupToggle);
    if (mountEl.dataset) {
      for (const k of ['bbGuiStandard', 'bbGuiTheme', 'bbMenuOpen', 'bbLegacyDrawerOpen', 'bbCombatLogOpen', 'bbSetupOpen', 'bbFatalError', 'bbPalette', 'bbReducedMotion']) {
        delete mountEl.dataset[k];
      }
    }
    focusTrap.dispose();
    tabSync.dispose();
    topStrip.remove();
    sideMenu.remove();
    offlineCard.remove();
    comicBubble.remove();
    startOverlay.remove();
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
    reportFatalError,
    clearFatalError,
    isOpen: () => menuOpen,
    getPaletteMode: () => paletteMode,
    getReducedMotion: () => reducedMotion,
    getOverlayCoverageMetrics,
    dispose,
  };

  ACTIVE_HUD_BY_DOC.set(doc, api);
  return api;
}
