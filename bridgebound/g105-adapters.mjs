// bridgebound/g105-adapters.mjs
// Drop-in zero-dependency HUD, input-guard, 3D fracture-ring, camera-feel, flask-refill,
// and synthesized Web Audio helpers for G105A (Elite Affixes & Cleanse) + G105B (Boss Stagger).
// Designed to be imported from g37-combat-identity-view.mjs, g18-reforged-review.mjs,
// g17-feel-camera.mjs, and g103-audio-juice.mjs / combat-audio.mjs without overwriting existing files.

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** G104.5 audit guard: prevents WASD / arrow movement keys from firing inside editable controls. */
export function isEditableEventTarget(target) {
  if (!target || typeof Element === 'undefined' || !(target instanceof Element)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(
    target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
  );
}

/** G105A: Compact hero debuff / cleanse-immunity / active affix pill strip (no new drawer tab). */
export function renderAffixDebuffStrip(containerEl, affixState, activeAffixes) {
  if (!containerEl) return;
  const pills = [];

  if (activeAffixes && Array.isArray(activeAffixes.affixes)) {
    for (const id of activeAffixes.affixes) {
      const safeId = escapeHtml(id);
      pills.push(
        `<span class="g105-pill g105-affix" data-affix="${safeId}">${safeId.toUpperCase()}</span>`
      );
    }
  }

  if (affixState) {
    if (affixState.immunityMs > 0) {
      const sec = (affixState.immunityMs / 1000).toFixed(1);
      pills.push(`<span class="g105-pill g105-immune" role="status">WARD ${sec}s</span>`);
    }
    for (const d of affixState.debuffs || []) {
      const safeId = escapeHtml(d.id);
      const sec = (d.remainingMs / 1000).toFixed(1);
      pills.push(
        `<span class="g105-pill g105-debuff" data-debuff="${safeId}">${safeId} x${Number(d.stacks) || 0} (${sec}s)</span>`
      );
    }
  }

  const nextHtml = pills.join('');
  if (containerEl.dataset.lastHtml !== nextHtml) {
    containerEl.dataset.lastHtml = nextHtml;
    containerEl.innerHTML = nextHtml;
  }
}

/** G105B: Compact boss poise bar integrated into existing boss HUD container. */
export function renderBossPoiseBar(containerEl, staggerMods) {
  if (!containerEl) return;
  if (
    !staggerMods ||
    (staggerMods.poiseRatio === 0 && !staggerMods.bossStunned && !staggerMods.recovering)
  ) {
    if (containerEl.hidden !== true) {
      containerEl.hidden = true;
      containerEl.dataset.lastState = '';
    }
    return;
  }

  containerEl.hidden = false;
  const pct = staggerMods.bossStunned
    ? Math.round(staggerMods.staggerRatio * 100)
    : Math.round(staggerMods.poiseRatio * 100);
  const mode = staggerMods.bossStunned
    ? 'staggered'
    : staggerMods.recovering
      ? 'recovering'
      : 'guard';
  const label = staggerMods.bossStunned
    ? `STAGGERED +35% DMG (${(staggerMods.staggeredRemainingMs / 1000).toFixed(1)}s)`
    : staggerMods.recovering
      ? 'GUARD RECOVERING'
      : `POISE ${pct}%`;

  const stateKey = `${mode}:${pct}:${label}`;
  if (containerEl.dataset.lastState === stateKey) return;
  containerEl.dataset.lastState = stateKey;

  containerEl.innerHTML =
    `<div class="g105b-poise-wrap" data-mode="${mode}" role="progressbar" ` +
    `aria-label="Boss Poise" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">` +
    `<div class="g105b-poise-fill" style="width:${pct}%"></div>` +
    `<span class="g105b-poise-label">${escapeHtml(label)}</span>` +
    `</div>`;
}

/** G105B: Single pooled floor RingGeometry mesh with full dispose() cleanup. */
export function createStaggerFractureRing(THREE, scene) {
  const geo = new THREE.RingGeometry(0.65, 1.0, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 4;
  scene.add(mesh);

  let elapsedMs = 0;
  const durationMs = 420;
  let active = false;

  return {
    trigger(x, y, z, { reducedMotion = false } = {}) {
      mesh.position.set(x, y + 0.08, z);
      elapsedMs = 0;
      active = true;
      mesh.visible = true;
      mesh.scale.setScalar(reducedMotion ? 1.8 : 0.7);
      mat.opacity = reducedMotion ? 0.55 : 0.9;
    },
    update(dtMs, { reducedMotion = false } = {}) {
      if (!active) return;
      elapsedMs += dtMs;
      const t = Math.min(1, elapsedMs / durationMs);
      if (!reducedMotion) {
        mesh.scale.setScalar(0.7 + t * 2.4);
      }
      mat.opacity = (1 - t) * (reducedMotion ? 0.55 : 0.9);
      if (t >= 1) {
        active = false;
        mesh.visible = false;
      }
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}

/** G105B: Camera / hit-stop bridge obeying #setup toggles and prefers-reduced-motion. */
export function triggerStaggerBreakFeel(cameraRig, settings) {
  if (!cameraRig) return;
  const reducedMotion = Boolean(settings?.reducedMotion);
  if (settings?.hitStopEnabled && !reducedMotion && typeof cameraRig.triggerHitStop === 'function') {
    cameraRig.triggerHitStop(55);
  }
  const shakeMode = reducedMotion ? 'off' : (settings?.shakeMode ?? 'full');
  if (shakeMode !== 'off' && typeof cameraRig.addShake === 'function') {
    cameraRig.addShake(shakeMode === 'subtle' ? 0.28 : 0.65);
  }
}

/** G105A: Synthesized cleanse chime respecting MAX_VOICES = 6, paused, and muted. */
export function playCleanseChime(ctx, masterGain, { paused, muted, activeVoices, maxVoices = 6 }) {
  if (!ctx || !masterGain || paused || muted || activeVoices >= maxVoices) return false;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(523.25, now);
  osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.14);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.23);
  return true;
}

/** G105B: Synthesized 2-voice stagger-break cue respecting MAX_VOICES = 6, paused, and muted. */
export function playStaggerBreakCue(
  ctx,
  masterGain,
  { paused, muted, activeVoices, maxVoices = 6 }
) {
  if (!ctx || !masterGain || paused || muted || activeVoices + 2 > maxVoices) return 0;
  const now = ctx.currentTime;

  const subOsc = ctx.createOscillator();
  const subGain = ctx.createGain();
  subOsc.type = 'sine';
  subOsc.frequency.setValueAtTime(145, now);
  subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
  subGain.gain.setValueAtTime(0.001, now);
  subGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
  subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
  subOsc.connect(subGain);
  subGain.connect(masterGain);
  subOsc.start(now);
  subOsc.stop(now + 0.25);

  const chimeOsc = ctx.createOscillator();
  const chimeGain = ctx.createGain();
  chimeOsc.type = 'triangle';
  chimeOsc.frequency.setValueAtTime(880, now + 0.02);
  chimeOsc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.19);
  chimeGain.gain.setValueAtTime(0.001, now + 0.02);
  chimeGain.gain.linearRampToValueAtTime(0.14, now + 0.04);
  chimeGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
  chimeOsc.connect(chimeGain);
  chimeGain.connect(masterGain);
  chimeOsc.start(now + 0.02);
  chimeOsc.stop(now + 0.29);

  return 2;
}

/** G105B: Refill all flask slots by a fraction of each slot's maxCharge. */
export function refillAllFlasksByRatio(flaskState, ratio) {
  if (!flaskState || !Array.isArray(flaskState.slots) || ratio <= 0) return 0;
  let totalAdded = 0;
  for (const slot of flaskState.slots) {
    if (!slot || slot.maxCharge <= 0) continue;
    const gain = Math.max(1, Math.round(slot.maxCharge * ratio));
    const prev = slot.charge;
    slot.charge = Math.min(slot.maxCharge, slot.charge + gain);
    totalAdded += slot.charge - prev;
  }
  return totalAdded;
}
