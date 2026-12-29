// bridgebound/g118-determinism-audit.mjs
// G118: Zero-dependency FSM-lexer static non-determinism auditor for Bridgebound core .ts modules.
// Design reference:
// - sx4im/chronos (`chronos check`) deterministic simulation hygiene.
// - Proper state-machine lexer stripping comments & string literals while preserving newlines
//   so URLs (`https://...`), quoted `//`, and template `${expr}` blocks are handled accurately.

const FORBIDDEN_RULES = Object.freeze([
  { id: 'math_random', pattern: /\bMath\.random\s*\(/g, advice: 'Use SplitMix32 / Mulberry32 / FNV-1a seeded PRNG.' },
  { id: 'date_now', pattern: /\bDate\.now\s*\(/g, advice: 'Pass explicit dtMs or UTC dateKey into core modules.' },
  { id: 'new_date', pattern: /\bnew\s+Date\s*\(/g, advice: 'Accept Date / dateKey as an injected default only at shell boundary.' },
  { id: 'perf_now', pattern: /\bperformance\.now\s*\(/g, advice: 'Measure wall-clock timings outside deterministic core.' },
  { id: 'crypto_rand', pattern: /\bcrypto\.(?:randomUUID|getRandomValues)\s*\(/g, advice: 'Use deterministic seeded IDs inside simulation core.' },
  { id: 'set_timeout', pattern: /\bsetTimeout\s*\(/g, advice: 'Use dtMs timers inside !paused fixed-step updates.' },
  { id: 'set_interval', pattern: /\bsetInterval\s*\(/g, advice: 'Drive recurring ticks from simulation step, never wall timers.' },
  { id: 'raf_core', pattern: /\brequestAnimationFrame\s*\(/g, advice: 'Keep requestAnimationFrame in view/host modules only.' },
]);

/**
 * Strip comments and string literal bodies while preserving exact line breaks & column offsets.
 * Supports nested `${ ... }` expressions inside template literals so nondeterministic calls
 * inside template expressions are still audited.
 */
export function stripCommentsAndStringsPreserveLines(source) {
  const src = String(source ?? '');
  const len = src.length;
  let out = '';
  let i = 0;

  /** @type {'code'|'single'|'double'|'template'|'line_comment'|'block_comment'} */
  let mode = 'code';
  /** @type {number[]} */
  const templateBraceDepthStack = [];

  while (i < len) {
    const ch = src[i];
    const next = i + 1 < len ? src[i + 1] : '';

    if (mode === 'code') {
      if (ch === '/' && next === '/') {
        out += '  ';
        i += 2;
        mode = 'line_comment';
        continue;
      }
      if (ch === '/' && next === '*') {
        out += '  ';
        i += 2;
        mode = 'block_comment';
        continue;
      }
      if (ch === "'") {
        out += ' ';
        i += 1;
        mode = 'single';
        continue;
      }
      if (ch === '"') {
        out += ' ';
        i += 1;
        mode = 'double';
        continue;
      }
      if (ch === '`') {
        out += ' ';
        i += 1;
        mode = 'template';
        continue;
      }
      if (ch === '{' && templateBraceDepthStack.length > 0) {
        templateBraceDepthStack[templateBraceDepthStack.length - 1] += 1;
      } else if (ch === '}' && templateBraceDepthStack.length > 0) {
        templateBraceDepthStack[templateBraceDepthStack.length - 1] -= 1;
        if (templateBraceDepthStack[templateBraceDepthStack.length - 1] === 0) {
          templateBraceDepthStack.pop();
          out += ' ';
          i += 1;
          mode = 'template';
          continue;
        }
      }
      out += ch;
      i += 1;
      continue;
    }

    if (mode === 'line_comment') {
      if (ch === '\n') {
        out += '\n';
        mode = 'code';
      } else {
        out += ' ';
      }
      i += 1;
      continue;
    }

    if (mode === 'block_comment') {
      if (ch === '*' && next === '/') {
        out += '  ';
        i += 2;
        mode = 'code';
      } else {
        out += ch === '\n' ? '\n' : ' ';
        i += 1;
      }
      continue;
    }

    if (mode === 'single' || mode === 'double') {
      const quote = mode === 'single' ? "'" : '"';
      if (ch === '\\' && i + 1 < len) {
        out += next === '\n' ? ' \n' : '  ';
        i += 2;
        continue;
      }
      if (ch === quote) {
        out += ' ';
        i += 1;
        mode = 'code';
        continue;
      }
      out += ch === '\n' ? '\n' : ' ';
      i += 1;
      continue;
    }

    // template literal body
    if (ch === '\\' && i + 1 < len) {
      out += next === '\n' ? ' \n' : '  ';
      i += 2;
      continue;
    }
    if (ch === '`') {
      out += ' ';
      i += 1;
      mode = 'code';
      continue;
    }
    if (ch === '$' && next === '{') {
      templateBraceDepthStack.push(1);
      out += '  ';
      i += 2;
      mode = 'code';
      continue;
    }
    out += ch === '\n' ? '\n' : ' ';
    i += 1;
  }

  return out;
}

/**
 * Audit a source string for forbidden nondeterministic / wall-clock API calls.
 * Lines carrying `// @nondet-ok:` explicitly waive findings on that line with a documented reason.
 */
export function auditSourceDeterminism(source, { filename = '<memory>', allowNewDateInDefaults = true } = {}) {
  const rawLines = String(source ?? '').split('\n');
  const stripped = stripCommentsAndStringsPreserveLines(source);
  const strippedLines = stripped.split('\n');
  const violations = [];

  for (let lineIdx = 0; lineIdx < strippedLines.length; lineIdx += 1) {
    const rawLine = rawLines[lineIdx] || '';
    const line = strippedLines[lineIdx] || '';
    if (rawLine.includes('@nondet-ok:')) continue;

    for (const rule of FORBIDDEN_RULES) {
      if (
        allowNewDateInDefaults &&
        rule.id === 'new_date' &&
        /=\s*new\s+Date\s*\(\s*\)/.test(rawLine)
      ) {
        continue;
      }
      rule.pattern.lastIndex = 0;
      let match;
      while ((match = rule.pattern.exec(line)) !== null) {
        violations.push({
          filename,
          rule: rule.id,
          line: lineIdx + 1,
          column: match.index + 1,
          snippet: rawLine.trim().slice(0, 120),
          advice: rule.advice,
        });
      }
    }
  }

  return {
    ok: violations.length === 0,
    filename,
    violationCount: violations.length,
    violations,
  };
}
