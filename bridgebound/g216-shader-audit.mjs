// bridgebound/g216-shader-audit.mjs
// G216: Static Shader Uniform & Motion-Safety Validator.
// Checks G200 Fresnel rim uniforms and G137 lighting snapshots for finite numeric
// bounds, normalized ranges, and reduced-motion attenuation before GPU upload.

/**
 * Audit a uniform map (e.g. from `createFresnelRimMaterial().uniforms`).
 */
export function auditShaderUniforms(uniforms, { maxIntensity = 3.0 } = {}) {
  const issues = [];
  if (!uniforms || typeof uniforms !== 'object') {
    return { ok: false, issues: ['missing_uniforms'] };
  }

  const checkVec = (name, arr) => {
    if (!Array.isArray(arr) || arr.length < 3) {
      issues.push(`invalid_vec3:${name}`);
      return;
    }
    for (let i = 0; i < 3; i += 1) {
      const v = arr[i];
      if (!Number.isFinite(v) || v < -0.05 || v > 2.5) {
        issues.push(`out_of_range_vec3:${name}[${i}]`);
      }
    }
  };

  if (uniforms.uBaseColor) checkVec('uBaseColor', uniforms.uBaseColor.value);
  if (uniforms.uRimColor) checkVec('uRimColor', uniforms.uRimColor.value);

  const power = uniforms.uRimPower?.value;
  if (typeof power === 'number' && (!Number.isFinite(power) || power < 0.2 || power > 12)) {
    issues.push('invalid_rim_power');
  }

  const intensity = uniforms.uRimIntensity?.value;
  if (typeof intensity === 'number' && (!Number.isFinite(intensity) || intensity < 0 || intensity > maxIntensity)) {
    issues.push('invalid_rim_intensity');
  }

  const pulse = uniforms.uPulse?.value;
  if (typeof pulse === 'number' && (!Number.isFinite(pulse) || pulse < 0 || pulse > 3)) {
    issues.push('invalid_pulse');
  }

  return { ok: issues.length === 0, issues };
}
