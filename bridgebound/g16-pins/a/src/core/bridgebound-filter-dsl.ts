// bridgebound/g16-pins/a/src/core/bridgebound-filter-dsl.ts
// G176: Safe Non-`eval` Salvage Filter Expression Compiler & Evaluator.
// Pure tokenizer + recursive-descent AST evaluator letting players preview custom loot rules
// (e.g., `rarity >= epic && !locked && (rank < 3 || !aligned)`) with zero modification to
// protected `bridgebound-loot.ts`. Enforces strict expression length, token, and AST depth caps.
// Node 22 --experimental-strip-types safe (no enums, namespaces, or parameter properties).

export type LootRarityName = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface FilterableLootItem {
  id?: number | string;
  rarity: number | LootRarityName;
  rank: number;
  stage: number;
  affixValue?: number;
  locked?: boolean;
  equipped?: boolean;
  aligned?: boolean;
  unaffixed?: boolean;
  weakAffix?: boolean;
}

type TokenKind =
  | 'ident'
  | 'number'
  | 'op'
  | 'and'
  | 'or'
  | 'not'
  | 'lparen'
  | 'rparen'
  | 'bool'
  | 'eof';

interface Token {
  kind: TokenKind;
  value: string;
  pos: number;
}

export type FilterFieldName =
  | 'rarity'
  | 'rank'
  | 'stage'
  | 'affixValue'
  | 'locked'
  | 'equipped'
  | 'aligned'
  | 'unaffixed'
  | 'weakAffix';

export type CompOp = '==' | '!=' | '<' | '<=' | '>' | '>=';

export type FilterAstNode =
  | { readonly type: 'bool'; readonly value: boolean }
  | { readonly type: 'field'; readonly name: FilterFieldName }
  | { readonly type: 'not'; readonly operand: FilterAstNode }
  | { readonly type: 'binary'; readonly op: 'and' | 'or'; readonly left: FilterAstNode; readonly right: FilterAstNode }
  | { readonly type: 'compare'; readonly field: FilterFieldName; readonly op: CompOp; readonly value: number | boolean };

export interface FilterCompileResult {
  ok: boolean;
  ast: FilterAstNode | null;
  error: string | null;
  position: number;
}

export interface FilterBatchResult<T extends FilterableLootItem> {
  ok: boolean;
  error: string | null;
  matched: T[];
  rejectedCount: number;
}

export const MAX_FILTER_LENGTH = 240;
export const MAX_FILTER_TOKENS = 64;
export const MAX_FILTER_DEPTH = 6;

export const RARITY_ORDER: Readonly<Record<LootRarityName, number>> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
} as const;

const NUMERIC_FIELDS: ReadonlySet<string> = new Set(['rarity', 'rank', 'stage', 'affixValue']);
const BOOLEAN_FIELDS: ReadonlySet<string> = new Set(['locked', 'equipped', 'aligned', 'unaffixed', 'weakAffix']);
const FIELD_ALIASES: Readonly<Record<string, FilterFieldName>> = {
  rarity: 'rarity',
  rank: 'rank',
  stage: 'stage',
  affixvalue: 'affixValue',
  affix: 'affixValue',
  locked: 'locked',
  equipped: 'equipped',
  aligned: 'aligned',
  unaffixed: 'unaffixed',
  weakaffix: 'weakAffix',
  weak: 'weakAffix',
} as const;

function tokenize(source: string): { ok: true; tokens: Token[] } | { ok: false; error: string; position: number } {
  if (typeof source !== 'string') {
    return { ok: false, error: 'expression_not_string', position: 0 };
  }
  if (source.length > MAX_FILTER_LENGTH) {
    return { ok: false, error: 'expression_too_long', position: MAX_FILTER_LENGTH };
  }

  const tokens: Token[] = [];
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      i += 1;
      continue;
    }

    if (tokens.length >= MAX_FILTER_TOKENS) {
      return { ok: false, error: 'too_many_tokens', position: i };
    }

    const next = i + 1 < source.length ? source[i + 1] : '';

    if (ch === '(') {
      tokens.push({ kind: 'lparen', value: '(', pos: i });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen', value: ')', pos: i });
      i += 1;
      continue;
    }
    if (ch === '&' && next === '&') {
      tokens.push({ kind: 'and', value: '&&', pos: i });
      i += 2;
      continue;
    }
    if (ch === '|' && next === '|') {
      tokens.push({ kind: 'or', value: '||', pos: i });
      i += 2;
      continue;
    }
    if ((ch === '=' && next === '=') || (ch === '!' && next === '=') || (ch === '<' && next === '=') || (ch === '>' && next === '=')) {
      tokens.push({ kind: 'op', value: ch + next, pos: i });
      i += 2;
      continue;
    }
    if (ch === '!') {
      tokens.push({ kind: 'not', value: '!', pos: i });
      i += 1;
      continue;
    }
    if (ch === '<' || ch === '>') {
      tokens.push({ kind: 'op', value: ch, pos: i });
      i += 1;
      continue;
    }
    if (ch === '=') {
      tokens.push({ kind: 'op', value: '==', pos: i });
      i += 1;
      continue;
    }

    // Unsigned integer literal
    if (ch >= '0' && ch <= '9') {
      const start = i;
      while (i < source.length && source[i] >= '0' && source[i] <= '9') i += 1;
      tokens.push({ kind: 'number', value: source.slice(start, i), pos: start });
      continue;
    }

    // Identifier / keyword
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const start = i;
      while (
        i < source.length &&
        ((source[i] >= 'a' && source[i] <= 'z') ||
          (source[i] >= 'A' && source[i] <= 'Z') ||
          (source[i] >= '0' && source[i] <= '9') ||
          source[i] === '_')
      ) {
        i += 1;
      }
      const rawWord = source.slice(start, i);
      const lower = rawWord.toLowerCase();
      if (lower === 'and') tokens.push({ kind: 'and', value: rawWord, pos: start });
      else if (lower === 'or') tokens.push({ kind: 'or', value: rawWord, pos: start });
      else if (lower === 'not') tokens.push({ kind: 'not', value: rawWord, pos: start });
      else if (lower === 'true' || lower === 'false') tokens.push({ kind: 'bool', value: lower, pos: start });
      else tokens.push({ kind: 'ident', value: rawWord, pos: start });
      continue;
    }

    return { ok: false, error: `unexpected_char:${ch}`, position: i };
  }

  tokens.push({ kind: 'eof', value: '', pos: source.length });
  return { ok: true, tokens };
}

/**
 * Compile a loot filter expression into a bounded AST with zero dynamic code execution.
 */
export function compileFilterExpression(source: string): FilterCompileResult {
  const trimmed = typeof source === 'string' ? source.trim() : '';
  if (trimmed.length === 0) {
    return { ok: false, ast: null, error: 'empty_expression', position: 0 };
  }

  const lex = tokenize(trimmed);
  if (!lex.ok) {
    return { ok: false, ast: null, error: lex.error, position: lex.position };
  }

  const tokens = lex.tokens;
  let cursor = 0;
  let parseError: { msg: string; pos: number } | null = null;

  const peek = (): Token => tokens[cursor] ?? tokens[tokens.length - 1];
  const advance = (): Token => {
    const t = peek();
    if (cursor < tokens.length - 1) cursor += 1;
    return t;
  };
  const fail = (msg: string, pos: number): null => {
    if (!parseError) parseError = { msg, pos };
    return null;
  };

  function parseOr(depth: number): FilterAstNode | null {
    if (depth > MAX_FILTER_DEPTH) return fail('max_depth_exceeded', peek().pos);
    let left = parseAnd(depth + 1);
    if (!left) return null;
    while (peek().kind === 'or') {
      advance();
      const right = parseAnd(depth + 1);
      if (!right) return null;
      left = { type: 'binary', op: 'or', left, right };
    }
    return left;
  }

  function parseAnd(depth: number): FilterAstNode | null {
    if (depth > MAX_FILTER_DEPTH) return fail('max_depth_exceeded', peek().pos);
    let left = parseUnary(depth + 1);
    if (!left) return null;
    while (peek().kind === 'and') {
      advance();
      const right = parseUnary(depth + 1);
      if (!right) return null;
      left = { type: 'binary', op: 'and', left, right };
    }
    return left;
  }

  function parseUnary(depth: number): FilterAstNode | null {
    if (depth > MAX_FILTER_DEPTH) return fail('max_depth_exceeded', peek().pos);
    if (peek().kind === 'not') {
      advance();
      const operand = parseUnary(depth + 1);
      if (!operand) return null;
      return { type: 'not', operand };
    }
    return parsePrimary(depth + 1);
  }

  function parsePrimary(depth: number): FilterAstNode | null {
    if (depth > MAX_FILTER_DEPTH) return fail('max_depth_exceeded', peek().pos);
    const tok = peek();

    if (tok.kind === 'lparen') {
      advance();
      const inner = parseOr(depth + 1);
      if (!inner) return null;
      if (peek().kind !== 'rparen') return fail('missing_closing_paren', peek().pos);
      advance();
      return inner;
    }

    if (tok.kind === 'bool') {
      advance();
      return { type: 'bool', value: tok.value === 'true' };
    }

    if (tok.kind === 'ident') {
      const lowerField = tok.value.toLowerCase();
      const fieldName = FIELD_ALIASES[lowerField];
      if (!fieldName) return fail(`unknown_field:${tok.value}`, tok.pos);
      advance();

      if (peek().kind === 'op') {
        const opTok = advance();
        const op = opTok.value as CompOp;
        const rhsTok = peek();

        if (NUMERIC_FIELDS.has(fieldName)) {
          if (op === '==' || op === '!=' || op === '<' || op === '<=' || op === '>' || op === '>=') {
            if (rhsTok.kind === 'number') {
              advance();
              return { type: 'compare', field: fieldName, op, value: Number(rhsTok.value) };
            }
            if (fieldName === 'rarity' && rhsTok.kind === 'ident') {
              const rarVal = RARITY_ORDER[rhsTok.value.toLowerCase() as LootRarityName];
              if (rarVal === undefined) return fail(`unknown_rarity:${rhsTok.value}`, rhsTok.pos);
              advance();
              return { type: 'compare', field: fieldName, op, value: rarVal };
            }
            return fail('expected_numeric_rhs', rhsTok.pos);
          }
        }

        if (BOOLEAN_FIELDS.has(fieldName)) {
          if ((op === '==' || op === '!=') && rhsTok.kind === 'bool') {
            advance();
            return { type: 'compare', field: fieldName, op, value: rhsTok.value === 'true' };
          }
          return fail('expected_boolean_rhs', rhsTok.pos);
        }
      }

      if (!BOOLEAN_FIELDS.has(fieldName)) {
        return fail(`field_requires_comparison:${fieldName}`, tok.pos);
      }
      return { type: 'field', name: fieldName };
    }

    return fail(`unexpected_token:${tok.kind}`, tok.pos);
  }

  const ast = parseOr(0);
  if (!ast || parseError) {
    const err = parseError as { msg: string; pos: number } | null;
    return { ok: false, ast: null, error: err ? err.msg : 'parse_error', position: err ? err.pos : 0 };
  }
  if (peek().kind !== 'eof') {
    return { ok: false, ast: null, error: `trailing_token:${peek().value}`, position: peek().pos };
  }
  return { ok: true, ast, error: null, position: 0 };
}

function readItemNumeric(item: FilterableLootItem, field: FilterFieldName): number {
  if (field === 'rarity') {
    if (typeof item.rarity === 'number' && Number.isFinite(item.rarity)) return item.rarity;
    return RARITY_ORDER[String(item.rarity).toLowerCase() as LootRarityName] ?? 0;
  }
  if (field === 'rank') return Number.isFinite(item.rank) ? item.rank : 0;
  if (field === 'stage') return Number.isFinite(item.stage) ? item.stage : 0;
  if (field === 'affixValue') return Number.isFinite(item.affixValue) ? (item.affixValue as number) : 0;
  return 0;
}

function readItemBoolean(item: FilterableLootItem, field: FilterFieldName): boolean {
  if (field === 'locked') return Boolean(item.locked);
  if (field === 'equipped') return Boolean(item.equipped);
  if (field === 'aligned') return Boolean(item.aligned);
  if (field === 'unaffixed') return Boolean(item.unaffixed);
  if (field === 'weakAffix') return Boolean(item.weakAffix);
  return false;
}

/** Evaluate a compiled AST against a single item without throwing. */
export function evaluateFilterAst(ast: FilterAstNode, item: FilterableLootItem): boolean {
  if (ast.type === 'bool') return ast.value;
  if (ast.type === 'field') return readItemBoolean(item, ast.name);
  if (ast.type === 'not') return !evaluateFilterAst(ast.operand, item);
  if (ast.type === 'binary') {
    if (ast.op === 'and') return evaluateFilterAst(ast.left, item) && evaluateFilterAst(ast.right, item);
    return evaluateFilterAst(ast.left, item) || evaluateFilterAst(ast.right, item);
  }

  // compare node
  if (BOOLEAN_FIELDS.has(ast.field)) {
    const lhs = readItemBoolean(item, ast.field);
    const rhs = Boolean(ast.value);
    return ast.op === '==' ? lhs === rhs : lhs !== rhs;
  }

  const lhs = readItemNumeric(item, ast.field);
  const rhs = Number(ast.value);
  if (ast.op === '==') return lhs === rhs;
  if (ast.op === '!=') return lhs !== rhs;
  if (ast.op === '<') return lhs < rhs;
  if (ast.op === '<=') return lhs <= rhs;
  if (ast.op === '>') return lhs > rhs;
  return lhs >= rhs;
}

/** Convenience preview helper for UI salvage dry-runs (never mutates `items`). */
export function filterLootItems<T extends FilterableLootItem>(
  items: readonly T[],
  source: string
): FilterBatchResult<T> {
  const compiled = compileFilterExpression(source);
  if (!compiled.ok || !compiled.ast) {
    return { ok: false, error: compiled.error, matched: [], rejectedCount: 0 };
  }
  const matched: T[] = [];
  for (let i = 0; i < items.length; i += 1) {
    if (evaluateFilterAst(compiled.ast, items[i])) {
      matched.push(items[i]);
    }
  }
  return {
    ok: true,
    error: null,
    matched,
    rejectedCount: items.length - matched.length,
  };
}
