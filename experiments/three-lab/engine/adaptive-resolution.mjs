// Renderer-only policy. Frame intervals are not GPU timings.
const MIN_DPR = .75, MAX_DPR = 1.5, STEP = .25;
const WINDOW_MS = 1000, COOLDOWN_MS = 2000;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function resolutionConfig(params, devicePixelRatio) {
  const max = Math.min(Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1, MAX_DPR);
  const min = Math.min(MIN_DPR, max);
  const raw = params.get('dpr');
  const manual = raw !== null && raw.trim() !== '' && Number.isFinite(Number(raw)) && Number(raw) > 0;
  const mode = manual ? 'manual' : params.get('adaptive') === '1' ? 'adaptive' : 'fixed';
  return {mode, min, max, initial:manual ? clamp(Number(raw),min,max) : max, targetFps:params.get('targetfps') === '30' ? 30 : 60};
}

export function createAdaptiveResolution(config) {
  const {mode, min, max, initial, targetFps} = config;
  if (!['fixed','manual','adaptive'].includes(mode) || ![min,max,initial,targetFps].every(Number.isFinite) || min <= 0 || min > initial || initial > max || ![30,60].includes(targetFps)) throw new RangeError('Invalid resolution config');
  const targetMs = 1000 / targetFps;
  let ratio=initial, elapsed=0, count=0, slow=0, fast=0, cooldown=0;
  function resetWindow() { elapsed=count=0; }
  function resetEvidence() { resetWindow(); slow=fast=0; cooldown=0; }
  return {
    get ratio() { return ratio; },
    resetEvidence,
    sample(ms, active=true) {
      if (mode !== 'adaptive') return null;
      if (!active || !Number.isFinite(ms) || ms >= 250) { resetEvidence(); return null; }
      if (ms <= 0) return null;
      if (cooldown > 0) { cooldown=Math.max(0,cooldown-ms); return null; }
      elapsed+=ms; count++;
      if (elapsed < WINDOW_MS || count < 12) return null;
      const mean=elapsed/count; resetWindow();
      if (mean > targetMs*1.25) { slow++; fast=0; }
      else if (mean <= targetMs*1.05) { fast++; slow=0; }
      else { slow=fast=0; }
      let next=ratio;
      if (slow>=2) { next=Math.max(min,ratio-STEP); slow=fast=0; }
      else if (fast>=4) { next=Math.min(max,ratio+STEP); slow=fast=0; }
      if (next===ratio) return null;
      ratio=next; cooldown=COOLDOWN_MS;
      return ratio;
    }
  };
}
