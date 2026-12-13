/**
 * Parses a boolean search query (supporting AND, OR, NOT, parentheses, and quoted terms)
 * into a parameterized SQL WHERE clause across the given entity fields.
 */
export function buildBooleanSearchCondition(
  rawQuery: string,
  fields: string[],
  paramPrefix = 'q_term',
): { clause: string; params: Record<string, string> } | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const isBoolean = /\b(AND|OR|NOT)\b/i.test(trimmed);
  const params: Record<string, string> = {};
  let paramIdx = 0;

  const makeTermClause = (term: string): string => {
    const clean = term.replace(/^['"]+|['"]+$/g, '').trim().toLowerCase();
    if (!clean) return '1=1';
    const pName = `${paramPrefix}_${paramIdx++}`;
    params[pName] = `%${clean}%`;
    return `(${fields.map((f) => `LOWER(${f}) LIKE :${pName}`).join(' OR ')})`;
  };

  if (!isBoolean) {
    const terms = trimmed
      .split(',')
      .map((t) => t.replace(/^['"]+|['"]+$/g, '').trim())
      .filter(Boolean);
    if (terms.length === 0) return null;
    const clauses = terms.map((t) => makeTermClause(t));
    return { clause: `(${clauses.join(' OR ')})`, params };
  }

  // Tokenize: parentheses, quoted strings, operators (AND/OR/NOT), or words
  const tokens: string[] = [];
  const tokenRegex = /\(|\)|"[^"]*"|'[^']*'|\S+/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(trimmed)) !== null) {
    tokens.push(match[0]);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseOr = (): string => {
    let left = parseAnd();
    while (peek() && peek().toUpperCase() === 'OR') {
      consume();
      const right = parseAnd();
      left = `(${left} OR ${right})`;
    }
    return left;
  };

  const parseAnd = (): string => {
    let left = parseNot();
    while (
      peek() &&
      peek() !== ')' &&
      peek().toUpperCase() !== 'OR'
    ) {
      if (peek().toUpperCase() === 'AND') {
        consume();
      }
      const right = parseNot();
      left = `(${left} AND ${right})`;
    }
    return left;
  };

  const parseNot = (): string => {
    if (peek() && peek().toUpperCase() === 'NOT') {
      consume();
      const inner = parsePrimary();
      return `(NOT ${inner})`;
    }
    return parsePrimary();
  };

  const parsePrimary = (): string => {
    const tok = peek();
    if (!tok) return '1=1';
    if (tok === '(') {
      consume();
      const expr = parseOr();
      if (peek() === ')') consume();
      return expr;
    }
    consume();
    return makeTermClause(tok);
  };

  const clause = parseOr();
  return { clause, params };
}
