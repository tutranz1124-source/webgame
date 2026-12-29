// bridgebound/g105-hud-extensions.mjs
// Zero-dependency UI & pooled 3D beacon helpers for G105C (Catalysts), G105D (Encounters),
// and G105E (Daily Seeded Contracts & Chronicle). Preserves the 4-tab drawer, WCAG 2.3.1
// motion limits, MAX_HERO_HALO_LAYERS = 3, and full Three.js dispose() ownership.

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** G105C: Compact ARIA 2-slot Reaction Catalyst selector for Camp or Content drawer tab. */
export function renderCatalystSelector(containerEl, snapshot, { interactive = true, onToggle = null } = {}) {
  if (!containerEl || !snapshot) return;
  const equippedIds = new Set(snapshot.equipped || []);
  const cards = (snapshot.catalog || []).map((item) => {
    const isEquipped = equippedIds.has(item.id);
    const isUnlocked = Boolean(item.unlocked);
    const unreadBadge = item.unread ? '<span class="g105-dot" aria-label="New">NEW</span>' : '';
    const statusText = !isUnlocked
      ? `Locked — ${escapeHtml(item.unlock?.hint || '')}`
      : isEquipped
        ? 'EQUIPPED'
        : 'Socket';
    return (
      `<button type="button" class="g105c-cat-btn" data-catalyst-id="${escapeHtml(item.id)}" ` +
      `aria-pressed="${String(isEquipped)}" data-unlocked="${String(isUnlocked)}" ` +
      `${!interactive || !isUnlocked ? 'disabled' : ''}>` +
      `<span class="g105c-cat-head"><strong>${escapeHtml(item.name)}</strong> ${unreadBadge}</span>` +
      `<span class="g105c-cat-meta">${escapeHtml(item.shortEffect)}</span>` +
      `<span class="g105c-cat-state">${statusText}</span>` +
      `</button>`
    );
  });

  const unreadNote = snapshot.unreadCount > 0 ? ` · ${snapshot.unreadCount} new` : '';
  const nextHtml =
    `<div class="g105c-cat-wrap" role="group" aria-label="Reaction Catalysts">` +
    `<div class="g105c-cat-title">Reaction Catalysts (${equippedIds.size}/${snapshot.maxEquipped ?? 2})${unreadNote}</div>` +
    `<div class="g105c-cat-grid">${cards.join('')}</div>` +
    `</div>`;

  if (containerEl.dataset.lastHtml !== nextHtml) {
    containerEl.dataset.lastHtml = nextHtml;
    containerEl.innerHTML = nextHtml;
    if (typeof onToggle === 'function') {
      const buttons = containerEl.querySelectorAll('.g105c-cat-btn');
      for (const btn of buttons) {
        btn.addEventListener('click', () => onToggle(btn.dataset.catalystId));
      }
    }
  }
}

/** G105D: Non-modal compact encounter offer / countdown banner for #g104-top-stack. */
export function renderEncounterBanner(containerEl, snapshot, { onAccept = null, onSkip = null } = {}) {
  if (!containerEl) return;
  if (!snapshot || (snapshot.phase !== 'offered' && snapshot.phase !== 'active')) {
    if (!containerEl.hidden) {
      containerEl.hidden = true;
      containerEl.dataset.lastKey = '';
      containerEl.innerHTML = '';
    }
    return;
  }

  containerEl.hidden = false;
  const sec = (Math.max(0, snapshot.remainingMs) / 1000).toFixed(1);
  const pct = Math.round(Math.min(1, Math.max(0, snapshot.progressRatio || 0)) * 100);
  const key = `${snapshot.phase}:${snapshot.type}:${sec}:${pct}:${snapshot.curseVariant || ''}`;
  if (containerEl.dataset.lastKey === key) return;
  containerEl.dataset.lastKey = key;

  if (snapshot.phase === 'offered') {
    containerEl.innerHTML =
      `<div class="g105d-banner" role="region" aria-label="Bridge Encounter Offer" data-type="${escapeHtml(snapshot.type)}">` +
      `<strong>${escapeHtml(snapshot.title)}</strong> · ${escapeHtml(snapshot.rewardLabel)} ` +
      `<span class="g105d-risk">(${escapeHtml(snapshot.riskLabel)})</span> · ${sec}s ` +
      `<button type="button" class="g105d-accept">Accept</button>` +
      `<button type="button" class="g105d-skip">Skip</button>` +
      `</div>`;
    const acceptBtn = containerEl.querySelector('.g105d-accept');
    const skipBtn = containerEl.querySelector('.g105d-skip');
    if (acceptBtn && typeof onAccept === 'function') acceptBtn.addEventListener('click', onAccept);
    if (skipBtn && typeof onSkip === 'function') skipBtn.addEventListener('click', onSkip);
    return;
  }

  const curseTag = snapshot.curseVariant ? ` [${escapeHtml(snapshot.curseVariant)}]` : '';
  containerEl.innerHTML =
    `<div class="g105d-banner" role="status" data-phase="active" data-type="${escapeHtml(snapshot.type)}">` +
    `<strong>${escapeHtml(snapshot.title)}${curseTag}</strong> · ${pct}% · ${sec}s` +
    `<div class="g105d-bar"><div class="g105d-fill" style="width:${pct}%"></div></div>` +
    `</div>`;
}

/** G105E: Collapsible Daily Seeded Challenge Contracts & Chronicle inside g22-expedition-view.mjs. */
export function renderDailyChroniclePanel(containerEl, snapshot, { onCopySummary = null } = {}) {
  if (!containerEl || !snapshot) return;
  const rows = (snapshot.contracts || []).map((c) => {
    const doneMark = c.completed ? '✓' : '○';
    return (
      `<li class="g105e-row" data-completed="${String(Boolean(c.completed))}">` +
      `<span>${doneMark} <strong>${escapeHtml(c.title)}</strong> — ${escapeHtml(c.description)}</span>` +
      `<span class="g105e-meta">${c.progress}/${c.goal} · +${c.bonusSeals} Seal${c.bonusSeals === 1 ? '' : 's'}</span>` +
      `</li>`
    );
  });

  const chron = snapshot.chronicle || {};
  const bestRush = chron.bestRushClearMs != null ? `${(chron.bestRushClearMs / 1000).toFixed(1)}s` : '—';
  const stateKey = `${snapshot.dateKey}:${rows.join('')}:${bestRush}:${chron.highestReactionSpike}:${chron.maxRushTier}:${chron.streakDays}`;
  if (containerEl.dataset.lastKey === stateKey) return;
  containerEl.dataset.lastKey = stateKey;

  containerEl.innerHTML =
    `<details class="g105e-details">` +
    `<summary>Daily Challenges (${escapeHtml(snapshot.dateKey)}) · Streak ${Number(chron.streakDays) || 0}d</summary>` +
    `<ul class="g105e-list">${rows.join('')}</ul>` +
    `<div class="g105e-chronicle">` +
    `Best 7-Boss Rush: <strong>${bestRush}</strong> · Peak Reaction: <strong>${Number(chron.highestReactionSpike) || 0}</strong> · Max Rush Tier: <strong>${Number(chron.maxRushTier) || 0}</strong>` +
    `</div>` +
    `<button type="button" class="g105e-copy">Copy Run Summary</button>` +
    `</details>`;

  const copyBtn = containerEl.querySelector('.g105e-copy');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const text = snapshot.summaryText || '';
      if (typeof onCopySummary === 'function') {
        onCopySummary(text);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
    });
  }
}

/**
 * G105D: Pooled 3D shrine beacon / caravan ring marker (separate from Hero Halo layers,
 * so MAX_HERO_HALO_LAYERS = 3 remains strictly untouched).
 */
export function createShrineBeaconPulse(THREE, scene) {
  const ringGeo = new THREE.RingGeometry(1.1, 1.38, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf2c66e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.visible = false;
  scene.add(ring);

  const pillarGeo = new THREE.CylinderGeometry(0.14, 0.28, 3.6, 12, 1, true);
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0xf2c66e,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pillar = new THREE.Mesh(pillarGeo, pillarMat);
  pillar.visible = false;
  scene.add(pillar);

  const colors = {
    cursed_shrine: 0xff6f61,
    caravan_ambush: 0xf2c66e,
    rift_surge: 0x8d7bff,
  };
  let phaseClock = 0;

  return {
    update(dtMs, encounterSnapshot, { x = 0, y = 0, z = 0, reducedMotion = false } = {}) {
      const show = Boolean(
        encounterSnapshot && (encounterSnapshot.phase === 'offered' || encounterSnapshot.phase === 'active')
      );
      ring.visible = show;
      pillar.visible = show;
      if (!show) return;

      const tint = colors[encounterSnapshot.type] ?? 0xf2c66e;
      ringMat.color.setHex(tint);
      pillarMat.color.setHex(tint);
      ring.position.set(x, y + 0.06, z);
      pillar.position.set(x, y + 1.8, z);

      // Slow breathing curve (<< 3 Hz, WCAG 2.3.1 safe) or static opacity under reduced-motion.
      if (reducedMotion) {
        ringMat.opacity = 0.48;
        pillarMat.opacity = 0.22;
        ring.scale.setScalar(1.0);
        return;
      }
      phaseClock += (dtMs / 1000) * 1.6;
      const pulse = 0.5 + 0.5 * Math.sin(phaseClock);
      ringMat.opacity = 0.35 + pulse * 0.25;
      pillarMat.opacity = 0.14 + pulse * 0.14;
      ring.scale.setScalar(0.96 + pulse * 0.12);
    },
    dispose() {
      scene.remove(ring);
      scene.remove(pillar);
      ringGeo.dispose();
      ringMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
    },
  };
}
