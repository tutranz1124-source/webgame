# G177 — Static Deploy Security, CSP & Offline Integrity Manifest (GitHub Pages)

Practical deployment hardening checklist for serving **Bridgebound** (zero external assets, ES modules, inline SVG, Web Audio, WebGL) cleanly on GitHub Pages without breaking local development or preview branches.

---

## 1. Content Security Policy (CSP) Baseline

Add inside `<head>` of the production entry HTML (such as `bridgebound/g18-reforged-review.html` once wired):

```html
<meta
  http-equiv="Content-Security-Policy"
  content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';"
/>
```

### Key Policy Trade-Offs
- **`connect-src 'none'`:** Matches Bridgebound's zero-network architecture (no external APIs, fonts, CDNs, or telemetry beacons). Relax only if you later add optional cloud saves.
- **`style-src 'self' 'unsafe-inline'`:** Required while lightweight view modules inject inline `<style>` tags (`injectDrawerStyles` / `injectIdleStyles`). Tightening to nonces requires build-time HTML rewriting.
- **`img-src 'self' data:`:** Permits exported SVG/canvas previews while blocking external image hotlinking.
- **Note on `frame-ancestors`:** Browsers ignore `frame-ancestors` inside `<meta>` CSP tags; it only applies when delivered as an HTTP response header (not configurable natively on standard GitHub Pages).

---

## 2. Zero-External-Asset Static Audit Patterns

Run manually during code review (no test runner required) against `bridgebound/` before promoting a preview branch to `gh-pages`:

1. **External URLs / CDN imports:** Flag `https://` or `http://` inside `.html`, `.mjs`, `.ts`, and `.css` (ignoring documentation `.md` and `xmlns="http://www.w3.org/2000/svg"`).
2. **Dynamic code execution:** Confirm zero occurrences of `eval(`, `new Function(`, `document.write(`, or string-argument `setTimeout("...")`.
3. **Inline SVG hardening:** Verify generated SVG strings from `g120-build-card-svg.mjs`, `g168-radial-hud.mjs`, and `g171-minimap-svg.mjs` pass `auditSvgSafety()` (zero `<foreignObject>`, `<script>`, `on*`, `href`, `data:`, or remote `url(...)`).
4. **Determinism hygiene:** Audit core simulation files in `bridgebound/g16-pins/a/src/core/*.ts` with `auditSourceDeterminism()` (`g118-determinism-audit.mjs`).

---

## 3. Preview Branch & Cache Hygiene (GitHub Pages)

- **Separate cache namespaces:** If adding an optional Service Worker later, namespace cache keys by release/gate (`bridgebound-v1-g177`) and delete unrecognized older keys on `activate` so preview branches (`release/g*-preview`) do not mix JS modules across incompatible versions.
- **Never cache mutable HTML stale-forever:** Serve `index.html` and review entry pages network-first (`cache: 'no-store'` or short revalidation) while versioning static ES module URLs or purging caches on deploy.
- **Safe offline fallback:** Remember `localStorage` and `BroadcastChannel` (`g127-tab-sync-channel.mjs`) are origin-scoped; never store unencrypted sensitive tokens or cross-branch incompatible schemas under the same key without the versioned envelope (`bridgebound-save-envelope.ts` **G116**).

---

## 4. Storage & Backup Safety Checklist

- Route companion extension writes through `createSafeStorageGuard()` (`g135-storage-guard.mjs`) with CRC32 read-back checks and `:bak` slot rotation.
- Before importing external checkpoints, run `compareSaveSnapshots()` (`bridgebound-save-diff.ts` **G164**) and push the active save onto the 3-slot rollback ring.
- Keep `OPTIONAL_CHECKPOINT_FIELDS` UTF-8 totals checked with `auditCheckpointFieldBudgets()` (`bridgebound-telemetry-schema.ts` **G147**) to avoid hitting browser quota ceilings.
