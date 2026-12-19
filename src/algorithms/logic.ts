import { AlgorithmTrace, nowMs, round, TraceStep } from './trace';

// ============================================================================
// Propositional Logic AST, Parser, Truth Tables, CNF & Resolution Engine
// ============================================================================

export type LogicNode =
  | { type: 'var'; name: string }
  | { type: 'const'; value: boolean }
  | { type: 'not'; child: LogicNode }
  | { type: 'and'; left: LogicNode; right: LogicNode }
  | { type: 'or'; left: LogicNode; right: LogicNode }
  | { type: 'imp'; left: LogicNode; right: LogicNode }
  | { type: 'iff'; left: LogicNode; right: LogicNode };

export interface Literal {
  symbol: string;
  neg: boolean;
}

export type Clause = Literal[];

export type LogicSolverId = 'RESOLUTION' | 'FORWARD_CHAINING' | 'BACKWARD_CHAINING';

export interface ProofClauseNode {
  id: number;
  clause: Clause;
  label: string;
  latex: string;
  source: 'kb' | 'neg_query' | 'derived' | 'empty' | 'goal';
  parents?: [number, number];
  pivot?: string;
  depth: number;
  inProof: boolean;
  /** Optional rule label for chaining modes */
  ruleNote?: string;
}

export interface LogicStepState {
  mode: LogicSolverId;
  nodes: ProofClauseNode[];
  activeIds: number[];
  derivedId: number | null;
  pivotSymbol: string | null;
  entailed: boolean | null;
  done: boolean;
  knownFacts: string[];
  counterexample: Record<string, boolean> | null;
  clauseCount: number;
  resolventsCount: number;
  maxDepth: number;
}

export interface LogicMeta {
  kbSentences: string[];
  query: string;
  cnfSteps: Array<{ stage: string; clauses: string[] }>;
  variables: string[];
  proofNodeIds: number[];
  isHornKB: boolean;
  entailed: boolean;
  counterexample: Record<string, boolean> | null;
}

export const LOGIC_SOLVER_LABELS: Record<LogicSolverId, string> = {
  RESOLUTION: 'Resolution Refutation',
  FORWARD_CHAINING: 'Forward Chaining',
  BACKWARD_CHAINING: 'Backward Chaining',
};

export const LOGIC_PSEUDOCODE: Record<LogicSolverId, string[]> = {
  RESOLUTION: [
    'clauses ← toCNF(KB) ∪ toCNF(¬Query)',
    'remove tautologies & duplicate clauses',
    'while new pair (Ci, Cj) can resolve:',
    '  pick complementary literal L ∈ Ci, ¬L ∈ Cj',
    '  resolvent ← (Ci \\ {L}) ∪ (Cj \\ {¬L})',
    '  if resolvent is empty (□): return ENTAILED',
    '  if resolvent is not tautology and not seen:',
    '    add resolvent with parents (Ci, Cj)',
    'return NOT ENTAILED (counterexample exists)',
  ],
  FORWARD_CHAINING: [
    'facts ← { unit positive literals in KB }',
    'inferred ← ∅; agenda ← list(facts)',
    'while agenda is not empty:',
    '  p ← agenda.pop()',
    '  if p == Query: return ENTAILED',
    '  if p not in inferred:',
    '    inferred.add(p)',
    '    for each rule (premises → head) containing p:',
    '      if all premises ∈ inferred: push head to agenda',
    'return NOT ENTAILED',
  ],
  BACKWARD_CHAINING: [
    'function prove(goal, visited):',
    '  if goal is a known KB fact: return TRUE',
    '  if goal ∈ visited: return FALSE  // cycle guard',
    '  for each rule (p₁ ∧ ... ∧ pₖ → goal):',
    '    if every subgoal pᵢ satisfies prove(pᵢ, visited ∪ {goal}):',
    '      mark rule fired; return TRUE',
    '  return FALSE',
  ],
};

// ---------------- Tokenizer & Recursive-Descent Parser ----------------

type TokType = 'VAR' | 'TRUE' | 'FALSE' | 'NOT' | 'AND' | 'OR' | 'IMP' | 'IFF' | 'LP' | 'RP';

interface Token {
  type: TokType;
  value: string;
}

export function tokenizeLogic(input: string): Token[] {
  const s = input.trim();
  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LP', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RP', value: ')' });
      i++;
      continue;
    }
    if (s.startsWith('<->', i) || s.startsWith('<=>', i)) {
      tokens.push({ type: 'IFF', value: '↔' });
      i += 3;
      continue;
    }
    if (ch === '↔') {
      tokens.push({ type: 'IFF', value: '↔' });
      i++;
      continue;
    }
    if (s.startsWith('->', i) || s.startsWith('=>', i)) {
      tokens.push({ type: 'IMP', value: '→' });
      i += 2;
      continue;
    }
    if (ch === '→') {
      tokens.push({ type: 'IMP', value: '→' });
      i++;
      continue;
    }
    if (ch === '~' || ch === '!' || ch === '¬') {
      tokens.push({ type: 'NOT', value: '¬' });
      i++;
      continue;
    }
    if (ch === '&' || ch === '∧' || ch === '^') {
      if (s.startsWith('&&', i)) i += 2;
      else i++;
      tokens.push({ type: 'AND', value: '∧' });
      continue;
    }
    if (ch === '|' || ch === '∨') {
      if (s.startsWith('||', i)) i += 2;
      else i++;
      tokens.push({ type: 'OR', value: '∨' });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
      const word = s.slice(i, j);
      const upper = word.toUpperCase();
      if (upper === 'AND') tokens.push({ type: 'AND', value: '∧' });
      else if (upper === 'OR') tokens.push({ type: 'OR', value: '∨' });
      else if (upper === 'NOT') tokens.push({ type: 'NOT', value: '¬' });
      else if (upper === 'TRUE') tokens.push({ type: 'TRUE', value: '⊤' });
      else if (upper === 'FALSE') tokens.push({ type: 'FALSE', value: '⊥' });
      else tokens.push({ type: 'VAR', value: word });
      i = j;
      continue;
    }
    throw new Error(`Unexpected character "${ch}" at position ${i + 1}`);
  }

  return tokens;
}

/**
 * Parse propositional logic formula respecting standard operator precedence:
 * NOT > AND > OR > IMPLIES > IFF
 */
export function parseFormula(input: string): LogicNode {
  const tokens = tokenizeLogic(input);
  if (tokens.length === 0) throw new Error('Empty formula');
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseIff = (): LogicNode => {
    let left = parseImp();
    while (peek()?.type === 'IFF') {
      consume();
      const right = parseImp();
      left = { type: 'iff', left, right };
    }
    return left;
  };

  const parseImp = (): LogicNode => {
    const left = parseOr();
    if (peek()?.type === 'IMP') {
      consume();
      // Right-associative: A -> B -> C means A -> (B -> C)
      const right = parseImp();
      return { type: 'imp', left, right };
    }
    return left;
  };

  const parseOr = (): LogicNode => {
    let left = parseAnd();
    while (peek()?.type === 'OR') {
      consume();
      const right = parseAnd();
      left = { type: 'or', left, right };
    }
    return left;
  };

  const parseAnd = (): LogicNode => {
    let left = parseNot();
    while (peek()?.type === 'AND') {
      consume();
      const right = parseNot();
      left = { type: 'and', left, right };
    }
    return left;
  };

  const parseNot = (): LogicNode => {
    if (peek()?.type === 'NOT') {
      consume();
      return { type: 'not', child: parseNot() };
    }
    return parseAtom();
  };

  const parseAtom = (): LogicNode => {
    const tok = peek();
    if (!tok) throw new Error('Incomplete formula: expected symbol or "("');
    if (tok.type === 'LP') {
      consume();
      const inner = parseIff();
      if (peek()?.type !== 'RP') throw new Error('Missing closing parenthesis ")"');
      consume();
      return inner;
    }
    if (tok.type === 'VAR') {
      consume();
      return { type: 'var', name: tok.value };
    }
    if (tok.type === 'TRUE') {
      consume();
      return { type: 'const', value: true };
    }
    if (tok.type === 'FALSE') {
      consume();
      return { type: 'const', value: false };
    }
    throw new Error(`Unexpected token "${tok.value}"`);
  };

  const ast = parseIff();
  if (pos < tokens.length) {
    throw new Error(`Unexpected extra token "${tokens[pos].value}"`);
  }
  return ast;
}

export function collectVars(node: LogicNode, out = new Set<string>()): Set<string> {
  if (node.type === 'var') out.add(node.name);
  else if (node.type === 'not') collectVars(node.child, out);
  else if (node.type !== 'const') {
    collectVars(node.left, out);
    collectVars(node.right, out);
  }
  return out;
}

export function evalFormula(node: LogicNode, env: Record<string, boolean>): boolean {
  switch (node.type) {
    case 'var':
      return Boolean(env[node.name]);
    case 'const':
      return node.value;
    case 'not':
      return !evalFormula(node.child, env);
    case 'and':
      return evalFormula(node.left, env) && evalFormula(node.right, env);
    case 'or':
      return evalFormula(node.left, env) || evalFormula(node.right, env);
    case 'imp':
      return !evalFormula(node.left, env) || evalFormula(node.right, env);
    case 'iff':
      return evalFormula(node.left, env) === evalFormula(node.right, env);
  }
}

export function formatFormula(node: LogicNode, parentPrec = 0): string {
  const precMap: Record<LogicNode['type'], number> = {
    iff: 1,
    imp: 2,
    or: 3,
    and: 4,
    not: 5,
    var: 6,
    const: 6,
  };
  const p = precMap[node.type];
  let out = '';
  switch (node.type) {
    case 'var':
      out = node.name;
      break;
    case 'const':
      out = node.value ? '⊤' : '⊥';
      break;
    case 'not':
      out = `¬${formatFormula(node.child, p)}`;
      break;
    case 'and':
      out = `${formatFormula(node.left, p)} ∧ ${formatFormula(node.right, p + 0.1)}`;
      break;
    case 'or':
      out = `${formatFormula(node.left, p)} ∨ ${formatFormula(node.right, p + 0.1)}`;
      break;
    case 'imp':
      out = `${formatFormula(node.left, p + 0.1)} → ${formatFormula(node.right, p)}`;
      break;
    case 'iff':
      out = `${formatFormula(node.left, p + 0.1)} ↔ ${formatFormula(node.right, p)}`;
      break;
  }
  return p < parentPrec ? `(${out})` : out;
}

export function formulaToLatex(node: LogicNode, parentPrec = 0): string {
  const precMap: Record<LogicNode['type'], number> = {
    iff: 1,
    imp: 2,
    or: 3,
    and: 4,
    not: 5,
    var: 6,
    const: 6,
  };
  const p = precMap[node.type];
  let out = '';
  switch (node.type) {
    case 'var':
      out = `\\text{${node.name.replace(/_/g, '\\_')}}`;
      break;
    case 'const':
      out = node.value ? '\\top' : '\\bot';
      break;
    case 'not':
      out = `\\neg ${formulaToLatex(node.child, p)}`;
      break;
    case 'and':
      out = `${formulaToLatex(node.left, p)} \\land ${formulaToLatex(node.right, p + 0.1)}`;
      break;
    case 'or':
      out = `${formulaToLatex(node.left, p)} \\lor ${formulaToLatex(node.right, p + 0.1)}`;
      break;
    case 'imp':
      out = `${formulaToLatex(node.left, p + 0.1)} \\rightarrow ${formulaToLatex(node.right, p)}`;
      break;
    case 'iff':
      out = `${formulaToLatex(node.left, p + 0.1)} \\leftrightarrow ${formulaToLatex(node.right, p)}`;
      break;
  }
  return p < parentPrec ? `(${out})` : out;
}

// ---------------- Truth Table Generator ----------------

export interface TruthTableResult {
  variables: string[];
  rows: Array<{ assignment: Record<string, boolean>; result: boolean }>;
  classification: 'Tautology' | 'Contradiction' | 'Contingent';
  trueCount: number;
  pretty: string;
  latex: string;
  cnfClauses: string[];
  error?: string;
}

export function buildTruthTable(formulaStr: string, maxVars = 6): TruthTableResult {
  const ast = parseFormula(formulaStr);
  const variables = Array.from(collectVars(ast)).sort();
  if (variables.length > maxVars) {
    throw new Error(`Too many variables (${variables.length}). Truth table supports up to ${maxVars}.`);
  }
  const total = 1 << variables.length;
  const rows: TruthTableResult['rows'] = [];
  let trueCount = 0;

  for (let mask = 0; mask < total; mask++) {
    const assignment: Record<string, boolean> = {};
    for (let b = 0; b < variables.length; b++) {
      // Standard descending order (T, T ... F, F)
      assignment[variables[b]] = ((mask >> (variables.length - 1 - b)) & 1) === 0;
    }
    const result = evalFormula(ast, assignment);
    if (result) trueCount++;
    rows.push({ assignment, result });
  }

  const classification =
    trueCount === total ? 'Tautology' : trueCount === 0 ? 'Contradiction' : 'Contingent';

  const cnf = toCNFClauses(ast).map(formatClause);
  return {
    variables,
    rows,
    classification,
    trueCount,
    pretty: formatFormula(ast),
    latex: formulaToLatex(ast),
    cnfClauses: cnf,
  };
}

// ---------------- CNF Conversion Pipeline ----------------

function elimIff(n: LogicNode): LogicNode {
  if (n.type === 'var' || n.type === 'const') return n;
  if (n.type === 'not') return { type: 'not', child: elimIff(n.child) };
  const l = elimIff(n.left);
  const r = elimIff(n.right);
  if (n.type === 'iff') {
    return {
      type: 'and',
      left: { type: 'imp', left: l, right: r },
      right: { type: 'imp', left: r, right: l },
    };
  }
  return { ...n, left: l, right: r } as LogicNode;
}

function elimImp(n: LogicNode): LogicNode {
  if (n.type === 'var' || n.type === 'const') return n;
  if (n.type === 'not') return { type: 'not', child: elimImp(n.child) };
  const l = elimImp(n.left);
  const r = elimImp(n.right);
  if (n.type === 'imp') {
    return { type: 'or', left: { type: 'not', child: l }, right: r };
  }
  return { ...n, left: l, right: r } as LogicNode;
}

function toNNF(n: LogicNode): LogicNode {
  if (n.type === 'var' || n.type === 'const') return n;
  if (n.type === 'not') {
    const c = n.child;
    if (c.type === 'const') return { type: 'const', value: !c.value };
    if (c.type === 'var') return n;
    if (c.type === 'not') return toNNF(c.child);
    if (c.type === 'and') {
      return { type: 'or', left: toNNF({ type: 'not', child: c.left }), right: toNNF({ type: 'not', child: c.right }) };
    }
    if (c.type === 'or') {
      return { type: 'and', left: toNNF({ type: 'not', child: c.left }), right: toNNF({ type: 'not', child: c.right }) };
    }
  }
  if (n.type === 'and' || n.type === 'or') {
    return { type: n.type, left: toNNF(n.left), right: toNNF(n.right) };
  }
  return n;
}

function distributeOr(a: LogicNode, b: LogicNode): LogicNode {
  if (a.type === 'and') {
    return { type: 'and', left: distributeOr(a.left, b), right: distributeOr(a.right, b) };
  }
  if (b.type === 'and') {
    return { type: 'and', left: distributeOr(a, b.left), right: distributeOr(a, b.right) };
  }
  return { type: 'or', left: a, right: b };
}

function toCNFNode(n: LogicNode): LogicNode {
  if (n.type === 'and') {
    return { type: 'and', left: toCNFNode(n.left), right: toCNFNode(n.right) };
  }
  if (n.type === 'or') {
    return distributeOr(toCNFNode(n.left), toCNFNode(n.right));
  }
  return n;
}

function extractLiterals(n: LogicNode, lits: Literal[], state: { tautology: boolean; skip: boolean }): void {
  if (n.type === 'const') {
    if (n.value) state.tautology = true;
    return;
  }
  if (n.type === 'var') {
    lits.push({ symbol: n.name, neg: false });
    return;
  }
  if (n.type === 'not' && n.child.type === 'var') {
    lits.push({ symbol: n.child.name, neg: true });
    return;
  }
  if (n.type === 'or') {
    extractLiterals(n.left, lits, state);
    extractLiterals(n.right, lits, state);
  }
}

export function normalizeClause(raw: Clause): Clause | null {
  const seen = new Map<string, boolean>();
  for (const lit of raw) {
    const prev = seen.get(lit.symbol);
    if (prev !== undefined && prev !== lit.neg) {
      // Contains P and ¬P -> tautology, always true, discard
      return null;
    }
    seen.set(lit.symbol, lit.neg);
  }
  return Array.from(seen.entries())
    .map(([symbol, neg]) => ({ symbol, neg }))
    .sort((a, b) => a.symbol.localeCompare(b.symbol) || Number(a.neg) - Number(b.neg));
}

export function clauseKey(clause: Clause): string {
  if (clause.length === 0) return '□';
  return clause.map((l) => (l.neg ? `~${l.symbol}` : l.symbol)).join('|');
}

export function formatClause(clause: Clause): string {
  if (clause.length === 0) return '□ (empty)';
  return clause.map((l) => (l.neg ? `¬${l.symbol}` : l.symbol)).join(' ∨ ');
}

export function clauseToLatex(clause: Clause): string {
  if (clause.length === 0) return '\\square';
  return clause
    .map((l) => `${l.neg ? '\\neg ' : ''}\\text{${l.symbol.replace(/_/g, '\\_')}}`)
    .join(' \\lor ');
}

function collectConjuncts(n: LogicNode, out: Clause[]): void {
  if (n.type === 'and') {
    collectConjuncts(n.left, out);
    collectConjuncts(n.right, out);
    return;
  }
  const lits: Literal[] = [];
  const state = { tautology: false, skip: false };
  extractLiterals(n, lits, state);
  if (state.tautology) return;
  const norm = normalizeClause(lits);
  if (norm !== null) out.push(norm);
}

export function toCNFClauses(ast: LogicNode): Clause[] {
  const step1 = elimIff(ast);
  const step2 = elimImp(step1);
  const step3 = toNNF(step2);
  const step4 = toCNFNode(step3);
  const raw: Clause[] = [];
  collectConjuncts(step4, raw);
  const seen = new Set<string>();
  const out: Clause[] = [];
  for (const c of raw) {
    const k = clauseKey(c);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(c);
    }
  }
  return out;
}

/** Check if every clause is a Horn clause (at most one positive literal). */
export function isHornClauseSet(clauses: Clause[]): boolean {
  return clauses.every((c) => c.filter((l) => !l.neg).length <= 1);
}

/** Extract Horn rule representation: premises -> head (null head for goal/negative clause). */
interface HornRule {
  premises: string[];
  head: string;
  label: string;
  clauseId: number;
}

function resolvePair(a: Clause, b: Clause): Array<{ resolvent: Clause; pivot: string }> {
  const results: Array<{ resolvent: Clause; pivot: string }> = [];
  for (const la of a) {
    const match = b.find((lb) => lb.symbol === la.symbol && lb.neg !== la.neg);
    if (!match) continue;
    const combined: Clause = [
      ...a.filter((x) => !(x.symbol === la.symbol && x.neg === la.neg)),
      ...b.filter((x) => !(x.symbol === match.symbol && x.neg === match.neg)),
    ];
    const norm = normalizeClause(combined);
    if (norm !== null) {
      results.push({ resolvent: norm, pivot: la.symbol });
    }
  }
  return results;
}

/** Find a concrete counterexample assignment satisfying KB ∧ ¬Query (when vars <= 12). */
function findCounterexample(kbAsts: LogicNode[], queryAst: LogicNode, vars: string[]): Record<string, boolean> | null {
  if (vars.length > 12) return null;
  const total = 1 << vars.length;
  for (let mask = 0; mask < total; mask++) {
    const env: Record<string, boolean> = {};
    for (let i = 0; i < vars.length; i++) {
      env[vars[i]] = ((mask >> i) & 1) === 1;
    }
    const kbTrue = kbAsts.every((ast) => evalFormula(ast, env));
    if (kbTrue && !evalFormula(queryAst, env)) {
      return env;
    }
  }
  return null;
}

function markProofAncestors(nodes: ProofClauseNode[], targetId: number): number[] {
  const map = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<number>();
  const dfs = (id: number) => {
    if (visited.has(id)) return;
    visited.add(id);
    const node = map.get(id);
    if (!node) return;
    node.inProof = true;
    if (node.parents) {
      dfs(node.parents[0]);
      dfs(node.parents[1]);
    }
  };
  dfs(targetId);
  return Array.from(visited).sort((a, b) => a - b);
}

export interface LogicPreset {
  id: string;
  name: string;
  description: string;
  kb: string[];
  query: string;
  highlightNote: string;
}

export const LOGIC_PRESETS: LogicPreset[] = [
  {
    id: 'weather',
    name: 'Weather & Umbrella',
    description: 'Classic Modus Ponens + Disjunctive Syllogism derivation.',
    kb: ['Rain -> Wet', 'Wet & Cold -> Slippery', 'Rain', 'Cloudy -> Cold', 'Cloudy'],
    query: 'Slippery',
    highlightNote: 'Entailed in all three modes (Resolution, Forward & Backward Chaining).',
  },
  {
    id: 'wumpus',
    name: 'Wumpus World Mini',
    description: 'Non-Horn disjunction reasoning — proves a pit exists at P22.',
    kb: ['B11 <-> (P12 | P21)', 'B21 <-> (P11 | P22)', 'B21', '~P11'],
    query: 'P22',
    highlightNote: 'Contains a biconditional disjunction; showcases full Resolution power.',
  },
  {
    id: 'security',
    name: 'Alert Triage (Modus Tollens)',
    description: 'Contrapositive chain detecting unauthorized intrusion.',
    kb: ['Safe -> (Encrypted & Verified)', '~Verified', '~Safe -> Alert', 'Alert -> Isolate'],
    query: 'Isolate',
    highlightNote: 'Requires backward negation (¬Verified ⇒ ¬Safe) before firing Alert.',
  },
  {
    id: 'medical',
    name: 'Medical Diagnosis KB',
    description: 'Horn rule base inferring treatment protocol from patient symptoms.',
    kb: ['Fever & Cough -> Flu', 'Flu -> Rest', 'Fever & Rash -> Measles', 'Fever', 'Cough', 'Rest -> IsolateHome'],
    query: 'IsolateHome',
    highlightNote: 'Clean multi-layer Horn proof tree growing upward across 4 tiers.',
  },
  {
    id: 'counterexample',
    name: 'Unentailed Query Demo',
    description: 'Satisfiable KB ∧ ¬Query — proves entailment fails with a concrete model.',
    kb: ['Rain -> Wet', 'Sprinkler -> Wet', 'Wet'],
    query: 'Rain',
    highlightNote: 'Fallacy of affirming the consequent: Sprinkler=T, Wet=T, Rain=F.',
  },
];

// ---------------- Main Pure Solver ----------------

export function runLogic(
  kbSentences: string[],
  queryStr: string,
  mode: LogicSolverId = 'RESOLUTION',
): AlgorithmTrace<LogicStepState, LogicMeta> {
  const t0 = nowMs();
  const cleanKb = kbSentences.map((s) => s.trim()).filter(Boolean);
  if (cleanKb.length === 0) throw new Error('Knowledge base must contain at least one formula.');
  if (!queryStr.trim()) throw new Error('Enter a query formula to prove.');

  const kbAsts = cleanKb.map((s) => parseFormula(s));
  const queryAst = parseFormula(queryStr);

  const varSet = new Set<string>();
  kbAsts.forEach((a) => collectVars(a, varSet));
  collectVars(queryAst, varSet);
  const variables = Array.from(varSet).sort();

  const kbClauses: Clause[] = [];
  const kbSeen = new Set<string>();
  const cnfStages: Array<{ stage: string; clauses: string[] }> = [];

  kbAsts.forEach((ast, idx) => {
    const cs = toCNFClauses(ast);
    cnfStages.push({
      stage: `KB[${idx + 1}]: ${formatFormula(ast)}`,
      clauses: cs.length > 0 ? cs.map(formatClause) : ['(tautology — omitted)'],
    });
    for (const c of cs) {
      const k = clauseKey(c);
      if (!kbSeen.has(k)) {
        kbSeen.add(k);
        kbClauses.push(c);
      }
    }
  });

  const negQueryAst: LogicNode = { type: 'not', child: queryAst };
  const negQueryClauses = toCNFClauses(negQueryAst);
  cnfStages.push({
    stage: `¬Query: ${formatFormula(negQueryAst)}`,
    clauses: negQueryClauses.map(formatClause),
  });

  const isHornKB = isHornClauseSet(kbClauses);
  const steps: TraceStep<LogicStepState>[] = [];

  const cloneNodes = (list: ProofClauseNode[]): ProofClauseNode[] =>
    list.map((n) => ({ ...n, clause: n.clause.slice(), parents: n.parents ? [n.parents[0], n.parents[1]] : undefined }));

  const recordStep = (
    nodes: ProofClauseNode[],
    activeIds: number[],
    derivedId: number | null,
    pivotSymbol: string | null,
    entailed: boolean | null,
    done: boolean,
    knownFacts: string[],
    counterexample: Record<string, boolean> | null,
    title: string,
    summary: string,
    formulaLatex: string,
    codeLine: number,
    highlightTag: TraceStep<LogicStepState>['explanation']['highlightTag'],
  ) => {
    const maxDepth = nodes.reduce((m, n) => Math.max(m, n.depth), 0);
    const resolventsCount = nodes.filter((n) => n.source === 'derived' || n.source === 'empty').length;
    const focusNode =
      derivedId !== null ? nodes.find((n) => n.id === derivedId) : nodes.find((n) => activeIds.includes(n.id));
    steps.push({
      index: steps.length,
      focusTarget: [0, focusNode ? focusNode.depth * 1.15 : 0.4, 0],
      state: {
        mode,
        nodes: cloneNodes(nodes),
        activeIds: [...activeIds],
        derivedId,
        pivotSymbol,
        entailed,
        done,
        knownFacts: [...knownFacts],
        counterexample,
        clauseCount: nodes.length,
        resolventsCount,
        maxDepth,
      },
      explanation: {
        title,
        summary,
        formulaLatex,
        codeLine,
        highlightTag,
        variables: [
          { name: 'clauses', value: String(nodes.length) },
          { name: 'derived', value: String(resolventsCount) },
          { name: 'proof depth', value: String(maxDepth) },
          { name: 'pivot', value: pivotSymbol ?? '—' },
          { name: 'status', value: entailed === null ? 'searching' : entailed ? 'ENTAILED' : 'NOT ENTAILED' },
        ],
      },
    });
  };

  let entailed = false;
  let counterexample: Record<string, boolean> | null = null;
  let proofNodeIds: number[] = [];

  if (mode === 'RESOLUTION') {
    const nodes: ProofClauseNode[] = [];
    const seenKeys = new Set<string>();
    let nextId = 1;

    for (const c of kbClauses) {
      const k = clauseKey(c);
      seenKeys.add(k);
      nodes.push({
        id: nextId++,
        clause: c,
        label: formatClause(c),
        latex: clauseToLatex(c),
        source: c.length === 0 ? 'empty' : 'kb',
        depth: 0,
        inProof: false,
      });
    }
    for (const c of negQueryClauses) {
      const k = clauseKey(c);
      if (!seenKeys.has(k)) {
        seenKeys.add(k);
        nodes.push({
          id: nextId++,
          clause: c,
          label: formatClause(c),
          latex: clauseToLatex(c),
          source: c.length === 0 ? 'empty' : 'neg_query',
          depth: 0,
          inProof: false,
        });
      }
    }

    const unitInit = nodes
      .filter((n) => n.source === 'kb' && n.clause.length === 1)
      .map((n) => (n.clause[0].neg ? `¬${n.clause[0].symbol}` : n.clause[0].symbol));

    recordStep(
      nodes,
      nodes.filter((n) => n.source === 'neg_query').map((n) => n.id),
      null,
      null,
      null,
      false,
      unitInit,
      null,
      'Convert KB ∧ ¬Query to CNF clauses',
      `Built ${kbClauses.length} KB clause${kbClauses.length === 1 ? '' : 's'} plus ${negQueryClauses.length} negated query clause${negQueryClauses.length === 1 ? '' : 's'}. We now search for a contradiction (□).`,
      `\\text{KB} \\land \\neg(${formulaToLatex(queryAst)}) \\vdash \\square`,
      0,
      'explore',
    );

    // Check immediate contradiction (empty clause already present)
    const initialEmpty = nodes.find((n) => n.clause.length === 0);
    if (initialEmpty) {
      entailed = true;
      initialEmpty.inProof = true;
      proofNodeIds = [initialEmpty.id];
      recordStep(
        nodes,
        [initialEmpty.id],
        initialEmpty.id,
        null,
        true,
        true,
        unitInit,
        null,
        'Immediate contradiction (□)',
        'The negated query directly produced an empty clause, proving the query is entailed.',
        '\\square \\implies \\text{KB} \\models Q',
        5,
        'complete',
      );
    } else {
      // Unit-preference prioritized pair queue for concise, human-readable proofs
      const triedPairs = new Set<string>();
      const MAX_CLAUSES = 42;
      const MAX_STEPS = 48;

      while (nodes.length < MAX_CLAUSES && steps.length < MAX_STEPS && !entailed) {
        let bestPair: { a: ProofClauseNode; b: ProofClauseNode; resolvent: Clause; pivot: string; score: number } | null = null;

        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            const pk = `${a.id}:${b.id}`;
            if (triedPairs.has(pk)) continue;
            const candidates = resolvePair(a.clause, b.clause);
            for (const cand of candidates) {
              const ck = clauseKey(cand.resolvent);
              if (cand.resolvent.length > 0 && seenKeys.has(ck)) continue;
              // Strongly prefer empty clause, then unit clauses, then touching negated query
              const touchesNegQ = a.source === 'neg_query' || b.source === 'neg_query' ? -1.5 : 0;
              const score = cand.resolvent.length * 4 + (a.clause.length + b.clause.length) * 0.6 + touchesNegQ;
              if (!bestPair || score < bestPair.score) {
                bestPair = { a, b, resolvent: cand.resolvent, pivot: cand.pivot, score };
              }
            }
          }
        }

        if (!bestPair) break;

        triedPairs.add(`${bestPair.a.id}:${bestPair.b.id}`);
        const { a, b, resolvent, pivot } = bestPair;
        const isEmpty = resolvent.length === 0;
        const newNode: ProofClauseNode = {
          id: nextId++,
          clause: resolvent,
          label: formatClause(resolvent),
          latex: clauseToLatex(resolvent),
          source: isEmpty ? 'empty' : 'derived',
          parents: [a.id, b.id],
          pivot,
          depth: Math.max(a.depth, b.depth) + 1,
          inProof: false,
        };
        nodes.push(newNode);
        seenKeys.add(clauseKey(resolvent));

        const facts = nodes
          .filter((n) => n.clause.length === 1 && n.source !== 'neg_query')
          .map((n) => (n.clause[0].neg ? `¬${n.clause[0].symbol}` : n.clause[0].symbol));

        if (isEmpty) {
          entailed = true;
          proofNodeIds = markProofAncestors(nodes, newNode.id);
          recordStep(
            nodes,
            [a.id, b.id],
            newNode.id,
            pivot,
            true,
            true,
            Array.from(new Set(facts)),
            null,
            `Contradiction □ derived — ${formatFormula(queryAst)} is entailed`,
            `Resolving C${a.id} (${a.label}) and C${b.id} (${b.label}) cancels complementary literals on ${pivot}, yielding the empty clause □.`,
            `\\frac{${a.latex},\\quad ${b.latex}}{\\square} \\;\\;(\\text{pivot: } ${pivot})`,
            5,
            'complete',
          );
          break;
        }

        recordStep(
          nodes,
          [a.id, b.id],
          newNode.id,
          pivot,
          null,
          false,
          Array.from(new Set(facts)),
          null,
          `Resolve C${a.id} & C${b.id} on ${pivot}`,
          `Cancelled ${pivot} and ¬${pivot} to derive C${newNode.id}: ${newNode.label}.`,
          `\\frac{${a.latex},\\quad ${b.latex}}{${newNode.latex}}`,
          4,
          'improve',
        );
      }

      if (!entailed) {
        counterexample = findCounterexample(kbAsts, queryAst, variables);
        const ceText = counterexample
          ? Object.entries(counterexample)
              .map(([k, v]) => `${k}=${v ? 'T' : 'F'}`)
              .join(', ')
          : 'No refutation found within clause limit';
        recordStep(
          nodes,
          [],
          null,
          null,
          false,
          true,
          unitInit,
          counterexample,
          `Query NOT entailed`,
          counterexample
            ? `Resolution saturated without reaching □. Counterexample satisfies KB while making ${formatFormula(queryAst)} false: ${ceText}.`
            : 'Clause saturation completed without deriving the empty clause □.',
          `\\text{KB} \\not\\models ${formulaToLatex(queryAst)}`,
          8,
          'fail',
        );
      }
    }
  } else {
    // Extract Horn rules & positive unit facts for Forward / Backward Chaining
    const facts = new Map<string, number>();
    const rules: HornRule[] = [];
    const nodes: ProofClauseNode[] = [];
    let nextId = 1;

    for (const c of kbClauses) {
      const positives = c.filter((l) => !l.neg).map((l) => l.symbol);
      const negatives = c.filter((l) => l.neg).map((l) => l.symbol);
      if (positives.length === 1 && negatives.length === 0) {
        const sym = positives[0];
        if (!facts.has(sym)) {
          const id = nextId++;
          facts.set(sym, id);
          nodes.push({
            id,
            clause: c,
            label: sym,
            latex: `\\text{${sym.replace(/_/g, '\\_')}}`,
            source: 'kb',
            depth: 0,
            inProof: false,
            ruleNote: 'Known fact',
          });
        }
      } else if (positives.length === 1 && negatives.length > 0) {
        const head = positives[0];
        const ruleStr = `${negatives.join(' ∧ ')} → ${head}`;
        rules.push({ premises: negatives, head, label: ruleStr, clauseId: -1 });
      }
    }

    // Target must be a single positive literal for Horn chaining
    const queryIsAtomic = queryAst.type === 'var';
    const targetSym = queryAst.type === 'var' ? queryAst.name : '';

    if (mode === 'FORWARD_CHAINING') {
      recordStep(
        nodes,
        Array.from(facts.values()),
        null,
        null,
        null,
        false,
        Array.from(facts.keys()),
        null,
        'Initialize Horn facts & rules',
        `Loaded ${facts.size} base fact${facts.size === 1 ? '' : 's'} and ${rules.length} Horn rule${rules.length === 1 ? '' : 's'}${isHornKB ? '' : ' (non-Horn clauses ignored in chaining mode — switch to Resolution for complete proofs)'}.`,
        `\\text{Facts}_0 = \\{${Array.from(facts.keys()).map((s) => `\\text{${s}}`).join(', ') || '\\emptyset'}\\}`,
        0,
        'explore',
      );

      if (queryIsAtomic && facts.has(targetSym)) {
        entailed = true;
        const fid = facts.get(targetSym)!;
        proofNodeIds = markProofAncestors(nodes, fid);
        recordStep(
          nodes,
          [fid],
          fid,
          targetSym,
          true,
          true,
          Array.from(facts.keys()),
          null,
          `Goal ${targetSym} is already a known fact`,
          `${targetSym} is explicitly stated in the knowledge base.`,
          `\\text{${targetSym}} \\in \\text{KB}`,
          4,
          'complete',
        );
      } else {
        const firedRules = new Set<number>();
        let changed = true;

        while (changed && !entailed) {
          changed = false;
          for (let rIdx = 0; rIdx < rules.length; rIdx++) {
            if (firedRules.has(rIdx)) continue;
            const rule = rules[rIdx];
            if (rule.premises.every((p) => facts.has(p))) {
              firedRules.add(rIdx);
              if (facts.has(rule.head)) continue;
              const parentIds = rule.premises.map((p) => facts.get(p)!);
              const maxParentDepth = parentIds.reduce(
                (m, pid) => Math.max(m, nodes.find((n) => n.id === pid)?.depth ?? 0),
                0,
              );
              const newId = nextId++;
              facts.set(rule.head, newId);
              const isGoal = queryIsAtomic && rule.head === targetSym;
              const newNode: ProofClauseNode = {
                id: newId,
                clause: [{ symbol: rule.head, neg: false }],
                label: rule.head,
                latex: `\\text{${rule.head.replace(/_/g, '\\_')}}`,
                source: isGoal ? 'goal' : 'derived',
                parents: [parentIds[0], parentIds[1] ?? parentIds[0]],
                pivot: rule.premises.join(', '),
                depth: maxParentDepth + 1,
                inProof: false,
                ruleNote: rule.label,
              };
              nodes.push(newNode);
              changed = true;

              if (isGoal) {
                entailed = true;
                proofNodeIds = markProofAncestors(nodes, newId);
                recordStep(
                  nodes,
                  parentIds,
                  newId,
                  rule.head,
                  true,
                  true,
                  Array.from(facts.keys()),
                  null,
                  `Fired rule → goal ${rule.head} proved`,
                  `All premises of (${rule.label}) are true, establishing the query ${targetSym}.`,
                  `${rule.premises.map((p) => `\\text{${p}}`).join(' \\land ')} \\rightarrow \\text{${rule.head}}`,
                  4,
                  'complete',
                );
                break;
              } else {
                recordStep(
                  nodes,
                  parentIds,
                  newId,
                  rule.head,
                  null,
                  false,
                  Array.from(facts.keys()),
                  null,
                  `Fired: ${rule.label}`,
                  `Derived new fact ${rule.head} because [${rule.premises.join(', ')}] are all known.`,
                  `${rule.premises.map((p) => `\\text{${p}}`).join(' \\land ')} \\rightarrow \\text{${rule.head}}`,
                  8,
                  'improve',
                );
              }
            }
          }
        }

        if (!entailed) {
          counterexample = findCounterexample(kbAsts, queryAst, variables);
          recordStep(
            nodes,
            [],
            null,
            null,
            false,
            true,
            Array.from(facts.keys()),
            counterexample,
            'Forward chaining exhausted',
            queryIsAtomic
              ? isHornKB
                ? `No remaining Horn rule can derive ${targetSym}.`
                : `Forward chaining only handles Horn clauses; switch to Resolution Refutation for complete logic.`
              : 'Forward chaining checks atomic queries. Switch to Resolution Refutation for compound queries.',
            `\\text{KB}_{\\text{Horn}} \\not\\vdash ${formulaToLatex(queryAst)}`,
            9,
            'fail',
          );
        }
      }
    } else {
      // BACKWARD_CHAINING
      recordStep(
        nodes,
        [],
        null,
        queryIsAtomic ? targetSym : null,
        null,
        false,
        Array.from(facts.keys()),
        null,
        `Start backward search from ${formatFormula(queryAst)}`,
        `Working backward from query to check whether a chain of Horn rules grounds it in the ${facts.size} base facts.`,
        `\\text{prove}(${formulaToLatex(queryAst)})`,
        0,
        'explore',
      );

      const provedMap = new Map<string, number>(facts);

      const prove = (goal: string, visited: Set<string>, depth: number): boolean => {
        if (provedMap.has(goal)) {
          const id = provedMap.get(goal)!;
          recordStep(
            nodes,
            [id],
            null,
            goal,
            null,
            false,
            Array.from(provedMap.keys()),
            null,
            `Subgoal ${goal} verified`,
            `${goal} is already established as a fact or previously proved subgoal.`,
            `\\text{${goal}} \\in \\text{Facts}`,
            1,
            'accept',
          );
          return true;
        }
        if (visited.has(goal)) {
          recordStep(
            nodes,
            [],
            null,
            goal,
            null,
            false,
            Array.from(provedMap.keys()),
            null,
            `Cycle guard triggered on ${goal}`,
            `Skipping ${goal} because it is already on the active recursion stack.`,
            `\\text{${goal}} \\in \\text{visited}`,
            2,
            'reject',
          );
          return false;
        }

        const nextVisited = new Set(visited);
        nextVisited.add(goal);
        const matchingRules = rules.filter((r) => r.head === goal);

        for (const rule of matchingRules) {
          recordStep(
            nodes,
            [],
            null,
            goal,
            null,
            false,
            Array.from(provedMap.keys()),
            null,
            `Try rule: ${rule.label}`,
            `To prove ${goal}, recursively verify subgoals [${rule.premises.join(', ')}].`,
            `${rule.premises.map((p) => `\\text{${p}}`).join(' \\land ')} \\rightarrow \\text{${goal}}`,
            3,
            'frontier',
          );

          const allOk = rule.premises.every((p) => prove(p, nextVisited, depth + 1));
          if (allOk) {
            const pIds = rule.premises.map((p) => provedMap.get(p)!);
            const nodeDepth = pIds.reduce(
              (m, pid) => Math.max(m, (nodes.find((n) => n.id === pid)?.depth ?? 0) + 1),
              1,
            );
            const newId = nextId++;
            provedMap.set(goal, newId);
            const newNode: ProofClauseNode = {
              id: newId,
              clause: [{ symbol: goal, neg: false }],
              label: goal,
              latex: `\\text{${goal.replace(/_/g, '\\_')}}`,
              source: goal === targetSym ? 'goal' : 'derived',
              parents: [pIds[0], pIds[1] ?? pIds[0]],
              pivot: rule.premises.join(', '),
              depth: nodeDepth,
              inProof: false,
              ruleNote: rule.label,
            };
            nodes.push(newNode);
            recordStep(
              nodes,
              pIds,
              newId,
              goal,
              goal === targetSym ? true : null,
              false,
              Array.from(provedMap.keys()),
              null,
              `Proved subgoal ${goal}`,
              `All premises for (${rule.label}) succeeded; grounding ${goal}.`,
              `\\frac{${rule.premises.map((p) => `\\text{${p}}`).join(',\\;')}}{\\text{${goal}}}`,
              5,
              'improve',
            );
            return true;
          }
        }
        return false;
      };

      if (queryIsAtomic && prove(targetSym, new Set(), 0)) {
        entailed = true;
        const gId = provedMap.get(targetSym)!;
        proofNodeIds = markProofAncestors(nodes, gId);
        recordStep(
          nodes,
          [gId],
          gId,
          targetSym,
          true,
          true,
          Array.from(provedMap.keys()),
          null,
          `Goal ${targetSym} entailed via backward chaining`,
          `Completed backward proof tree grounding ${targetSym} in base facts.`,
          `\\text{KB} \\models \\text{${targetSym}}`,
          5,
          'complete',
        );
      } else {
        counterexample = findCounterexample(kbAsts, queryAst, variables);
        recordStep(
          nodes,
          [],
          null,
          null,
          false,
          true,
          Array.from(provedMap.keys()),
          counterexample,
          `Could not prove ${formatFormula(queryAst)}`,
          queryIsAtomic
            ? isHornKB
              ? `No rule chain grounded ${targetSym} in the base facts.`
              : `This KB includes non-Horn disjunctions or negations. Switch to Resolution Refutation for a complete test.`
            : 'Backward chaining handles atomic queries. Switch to Resolution Refutation for compound formulas.',
          `\\text{KB}_{\\text{Horn}} \\not\\vdash ${formulaToLatex(queryAst)}`,
          6,
          'fail',
        );
      }
    }
  }

  return {
    algorithmId: mode,
    algorithmName: LOGIC_SOLVER_LABELS[mode],
    steps,
    pseudocode: LOGIC_PSEUDOCODE[mode],
    metrics: {
      steps: steps.length,
      runtimeMs: round(nowMs() - t0, 2),
      entailed,
      clauseCount: steps[steps.length - 1]?.state.clauseCount ?? 0,
      proofDepth: steps[steps.length - 1]?.state.maxDepth ?? 0,
    },
    meta: {
      kbSentences: cleanKb,
      query: queryStr.trim(),
      cnfSteps: cnfStages,
      variables,
      proofNodeIds,
      isHornKB,
      entailed,
      counterexample,
    },
  };
}
