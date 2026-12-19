import { AlgorithmTrace, nowMs, round, TraceStep } from './trace';

export type CspAlgorithmId = 'BACKTRACKING' | 'FORWARD_CHECKING' | 'AC3';
export type CspProblemId = 'map_australia' | 'map_pakistan' | 'sudoku_4x4';

export interface CspVariable {
  id: string;
  label: string;
  /** Position for map graph 2D/3D layout. */
  x: number;
  z: number;
  row?: number;
  col?: number;
}

export interface CspEdge {
  from: string;
  to: string;
}

export interface CspProblemSpec {
  id: CspProblemId;
  name: string;
  variables: CspVariable[];
  edges: CspEdge[];
  domain: number[];
  domainLabels: Record<number, string>;
  domainColors: Record<number, string>;
  initialAssigned?: Record<string, number>;
}

export interface CspStepState {
  assignments: Record<string, number>;
  domains: Record<string, number[]>;
  activeVar: string | null;
  activeArc?: [string, string] | null;
  action: 'init' | 'assign' | 'prune' | 'backtrack' | 'arc_check' | 'solved' | 'failed';
  prunedCount: number;
  backtracks: number;
  checks: number;
  lastPruned?: { varId: string; value: number };
  done: boolean;
}

export interface CspMeta {
  problem: CspProblemSpec;
}

export const CSP_ALGO_LABELS: Record<CspAlgorithmId, string> = {
  BACKTRACKING: 'Backtracking Search',
  FORWARD_CHECKING: 'Forward Checking',
  AC3: 'AC-3 + Backtracking',
};

export const CSP_PSEUDOCODE: Record<CspAlgorithmId, string[]> = {
  BACKTRACKING: [
    'function backtrack(assignment):',
    '  if assignment is complete: return assignment',
    '  var ← selectUnassignedVariable()',
    '  for value in domain[var]:',
    '    if isConsistent(var, value, assignment):',
    '      assignment[var] ← value',
    '      if backtrack(assignment) succeeds: return',
    '      delete assignment[var]  // rewind',
    '  return failure',
  ],
  FORWARD_CHECKING: [
    'function forwardCheck(assignment, domains):',
    '  if complete: return assignment',
    '  var ← selectUnassignedVariable(MRV)',
    '  for value in domains[var]:',
    '    assign(var, value)',
    '    for neighbor in adj[var]:',
    '      remove value from domains[neighbor]',
    '      if domains[neighbor] is empty: backtrack!',
    '    recurse forwardCheck(...)',
  ],
  AC3: [
    'queue ← all directed arcs (Xi, Xj)',
    'while queue not empty:',
    '  (Xi, Xj) ← queue.pop()',
    '  if revise(Xi, Xj):',
    '    if domain[Xi] is empty: return failure',
    '    for Xk in neighbors(Xi) \\ {Xj}:',
    '      queue.push((Xk, Xi))',
    'proceed with MRV backtracking + MAC',
  ],
};

export function getCspProblem(id: CspProblemId): CspProblemSpec {
  if (id === 'map_pakistan') {
    const vars: CspVariable[] = [
      { id: 'GB', label: 'Gilgit-B.', x: 1.5, z: -2.6 },
      { id: 'KP', label: 'KPK', x: -0.5, z: -1.6 },
      { id: 'AJK', label: 'AJK', x: 2.1, z: -1.2 },
      { id: 'ICT', label: 'Islamabad', x: 0.7, z: -0.8 },
      { id: 'PB', label: 'Punjab', x: 0.8, z: 0.9 },
      { id: 'BL', label: 'Balochistan', x: -2.0, z: 1.1 },
      { id: 'SD', label: 'Sindh', x: -0.2, z: 2.5 },
    ];
    const edges: CspEdge[] = [
      { from: 'GB', to: 'KP' },
      { from: 'GB', to: 'AJK' },
      { from: 'KP', to: 'AJK' },
      { from: 'KP', to: 'ICT' },
      { from: 'KP', to: 'PB' },
      { from: 'KP', to: 'BL' },
      { from: 'AJK', to: 'PB' },
      { from: 'AJK', to: 'ICT' },
      { from: 'ICT', to: 'PB' },
      { from: 'PB', to: 'BL' },
      { from: 'PB', to: 'SD' },
      { from: 'BL', to: 'SD' },
    ];
    return {
      id,
      name: 'Pakistan Map Colouring',
      variables: vars,
      edges,
      domain: [1, 2, 3, 4],
      domainLabels: { 1: 'Azure', 2: 'Coral', 3: 'Emerald', 4: 'Amber' },
      domainColors: { 1: '#38BDF8', 2: '#F43F5E', 3: '#10B981', 4: '#F59E0B' },
    };
  }

  if (id === 'sudoku_4x4') {
    const vars: CspVariable[] = [];
    const edges: CspEdge[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        vars.push({
          id: `r${r}c${c}`,
          label: `R${r + 1}C${c + 1}`,
          x: (c - 1.5) * 1.65,
          z: (r - 1.5) * 1.65,
          row: r,
          col: c,
        });
      }
    }
    const edgeSet = new Set<string>();
    const addEdge = (a: string, b: string) => {
      if (a === b) return;
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edges.push({ from: a, to: b });
      }
    };
    for (let i = 0; i < vars.length; i++) {
      for (let j = i + 1; j < vars.length; j++) {
        const a = vars[i];
        const b = vars[j];
        const sameRow = a.row === b.row;
        const sameCol = a.col === b.col;
        const sameBox = Math.floor(a.row! / 2) === Math.floor(b.row! / 2) && Math.floor(a.col! / 2) === Math.floor(b.col! / 2);
        if (sameRow || sameCol || sameBox) addEdge(a.id, b.id);
      }
    }
    return {
      id,
      name: '4×4 Sudoku',
      variables: vars,
      edges,
      domain: [1, 2, 3, 4],
      domainLabels: { 1: '1', 2: '2', 3: '3', 4: '4' },
      domainColors: { 1: '#38BDF8', 2: '#10B981', 3: '#F59E0B', 4: '#A78BFA' },
      initialAssigned: {
        r0c0: 1,
        r0c3: 4,
        r1c1: 4,
        r2c2: 4,
        r3c1: 3,
      },
    };
  }

  // Classic Australia Map Colouring (3 colours!)
  const vars: CspVariable[] = [
    { id: 'WA', label: 'WA', x: -2.8, z: 0.4 },
    { id: 'NT', label: 'NT', x: -0.9, z: -1.4 },
    { id: 'SA', label: 'SA', x: -0.6, z: 0.8 },
    { id: 'Q', label: 'QLD', x: 1.5, z: -1.0 },
    { id: 'NSW', label: 'NSW', x: 1.8, z: 0.8 },
    { id: 'V', label: 'VIC', x: 1.1, z: 2.3 },
    { id: 'T', label: 'TAS', x: 2.1, z: 3.5 },
  ];
  const edges: CspEdge[] = [
    { from: 'WA', to: 'NT' },
    { from: 'WA', to: 'SA' },
    { from: 'NT', to: 'SA' },
    { from: 'NT', to: 'Q' },
    { from: 'SA', to: 'Q' },
    { from: 'SA', to: 'NSW' },
    { from: 'SA', to: 'V' },
    { from: 'Q', to: 'NSW' },
    { from: 'NSW', to: 'V' },
  ];
  return {
    id: 'map_australia',
    name: 'Australia Map Colouring',
    variables: vars,
    edges,
    domain: [1, 2, 3],
    domainLabels: { 1: 'Azure', 2: 'Coral', 3: 'Emerald' },
    domainColors: { 1: '#38BDF8', 2: '#F43F5E', 3: '#10B981' },
  };
}

function buildAdjacency(spec: CspProblemSpec): Record<string, string[]> {
  const adj: Record<string, string[]> = {};
  for (const v of spec.variables) adj[v.id] = [];
  for (const e of spec.edges) {
    adj[e.from].push(e.to);
    adj[e.to].push(e.from);
  }
  return adj;
}

function cloneDomains(d: Record<string, number[]>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const k of Object.keys(d)) out[k] = d[k].slice();
  return out;
}

/**
 * Pure Constraint Satisfaction solver returning step-by-step traces for
 * Backtracking, Forward Checking, and AC-3 (Maintaining Arc Consistency).
 */
export function runCsp(problemId: CspProblemId, algorithm: CspAlgorithmId): AlgorithmTrace<CspStepState, CspMeta> {
  const t0 = nowMs();
  const problem = getCspProblem(problemId);
  const adj = buildAdjacency(problem);
  const varMap = new Map(problem.variables.map((v) => [v.id, v]));

  const initialAssignments: Record<string, number> = { ...(problem.initialAssigned ?? {}) };
  const initialDomains: Record<string, number[]> = {};
  for (const v of problem.variables) {
    initialDomains[v.id] = initialAssignments[v.id] !== undefined
      ? [initialAssignments[v.id]]
      : problem.domain.slice();
  }

  let backtracks = 0;
  let prunedCount = 0;
  let checks = 0;
  const maxSteps = 260;
  const steps: TraceStep<CspStepState>[] = [];

  const pushStep = (
    assignments: Record<string, number>,
    domains: Record<string, number[]>,
    activeVar: string | null,
    action: CspStepState['action'],
    title: string,
    summary: string,
    formulaLatex: string,
    codeLine: number,
    highlightTag: TraceStep<CspStepState>['explanation']['highlightTag'],
    extra?: { activeArc?: [string, string] | null; lastPruned?: { varId: string; value: number }; done?: boolean },
  ) => {
    if (steps.length >= maxSteps && action !== 'solved' && action !== 'failed') return;
    const node = activeVar ? varMap.get(activeVar) : undefined;
    steps.push({
      index: steps.length,
      focusTarget: node ? [node.x, 0.7, node.z] : [0, 0.5, 0],
      state: {
        assignments: { ...assignments },
        domains: cloneDomains(domains),
        activeVar,
        activeArc: extra?.activeArc ?? null,
        action,
        prunedCount,
        backtracks,
        checks,
        lastPruned: extra?.lastPruned,
        done: extra?.done ?? (action === 'solved' || action === 'failed'),
      },
      explanation: {
        title,
        summary,
        formulaLatex,
        codeLine,
        highlightTag,
        variables: [
          { name: 'var', value: activeVar ?? 'all' },
          { name: 'assigned', value: `${Object.keys(assignments).length}/${problem.variables.length}` },
          { name: 'pruned', value: String(prunedCount) },
          { name: 'backtracks', value: String(backtracks) },
          { name: 'checks', value: String(checks) },
        ],
      },
    });
  };

  pushStep(
    initialAssignments,
    initialDomains,
    null,
    'init',
    `Initialize ${problem.name}`,
    `Prepared ${problem.variables.length} variables and ${problem.edges.length} inequality constraints (Xi ≠ Xj).`,
    '\\forall (X_i, X_j) \\in E,\\; X_i \\neq X_j',
    0,
    'explore',
  );

  const isConsistent = (varId: string, val: number, assign: Record<string, number>): boolean => {
    for (const nb of adj[varId]) {
      checks++;
      if (assign[nb] === val) return false;
    }
    return true;
  };

  const selectUnassigned = (assign: Record<string, number>, domains: Record<string, number[]>): string | null => {
    let best: string | null = null;
    let bestSize = Infinity;
    for (const v of problem.variables) {
      if (assign[v.id] !== undefined) continue;
      if (algorithm === 'BACKTRACKING') return v.id;
      const size = domains[v.id].length;
      if (size < bestSize) {
        bestSize = size;
        best = v.id;
      }
    }
    return best;
  };

  const runAc3 = (domains: Record<string, number[]>, assign: Record<string, number>): boolean => {
    const queue: Array<[string, string]> = [];
    for (const e of problem.edges) {
      queue.push([e.from, e.to], [e.to, e.from]);
    }
    while (queue.length > 0) {
      const [xi, xj] = queue.shift()!;
      const domJ = domains[xj];
      if (domJ.length === 1) {
        const forced = domJ[0];
        if (domains[xi].includes(forced)) {
          domains[xi] = domains[xi].filter((v) => v !== forced);
          prunedCount++;
          checks++;
          pushStep(
            assign,
            domains,
            xi,
            'prune',
            `AC-3 pruned ${problem.domainLabels[forced]} from ${xi}`,
            `Because ${xj} is restricted to ${problem.domainLabels[forced]}, arc (${xi} → ${xj}) removes that value from ${xi}.`,
            `D(${xi}) \\leftarrow D(${xi}) \\setminus \\{${forced}\\}`,
            3,
            'prune',
            { activeArc: [xi, xj], lastPruned: { varId: xi, value: forced } },
          );
          if (domains[xi].length === 0) return false;
          for (const xk of adj[xi]) {
            if (xk !== xj) queue.push([xk, xi]);
          }
        }
      }
    }
    return true;
  };

  let solved = false;

  const workAssign = { ...initialAssignments };
  const workDomains = cloneDomains(initialDomains);

  if (algorithm === 'AC3') {
    const ok = runAc3(workDomains, workAssign);
    if (!ok) {
      pushStep(workAssign, workDomains, null, 'failed', 'Inconsistent under AC-3', 'Arc consistency emptied a variable domain before search began.', 'D(X_i) = \\emptyset', 4, 'fail');
    }
  }

  const solve = (assign: Record<string, number>, domains: Record<string, number[]>): boolean => {
    if (Object.keys(assign).length === problem.variables.length) {
      solved = true;
      pushStep(
        assign,
        domains,
        null,
        'solved',
        'All constraints satisfied',
        `Found a valid complete assignment across all ${problem.variables.length} variables with ${backtracks} backtrack${backtracks === 1 ? '' : 's'}.`,
        '\\forall (X_i, X_j) \\in E,\\; A[X_i] \\neq A[X_j]',
        1,
        'complete',
      );
      return true;
    }

    const varId = selectUnassigned(assign, domains);
    if (!varId) return false;

    const candidates = domains[varId].slice();
    for (const val of candidates) {
      if (!isConsistent(varId, val, assign)) {
        continue;
      }

      assign[varId] = val;
      const nextDomains = cloneDomains(domains);
      nextDomains[varId] = [val];

      pushStep(
        assign,
        nextDomains,
        varId,
        'assign',
        `Assign ${varId} = ${problem.domainLabels[val]}`,
        `Placed ${problem.domainLabels[val]} on ${varId} (consistent with all already-assigned neighbors).`,
        `${varId} \\leftarrow \\text{${problem.domainLabels[val]}}`,
        algorithm === 'BACKTRACKING' ? 5 : 4,
        'improve',
      );

      let domainOk = true;
      if (algorithm === 'FORWARD_CHECKING' || algorithm === 'AC3') {
        for (const nb of adj[varId]) {
          if (assign[nb] !== undefined) continue;
          if (nextDomains[nb].includes(val)) {
            nextDomains[nb] = nextDomains[nb].filter((d) => d !== val);
            prunedCount++;
            pushStep(
              assign,
              nextDomains,
              nb,
              'prune',
              `Pruned ${problem.domainLabels[val]} from ${nb}`,
              `Since ${varId} = ${problem.domainLabels[val]}, removed that value from neighbor ${nb}'s remaining domain.`,
              `D(${nb}) \\leftarrow D(${nb}) \\setminus \\{${val}\\}`,
              6,
              'prune',
              { activeArc: [varId, nb], lastPruned: { varId: nb, value: val } },
            );
            if (nextDomains[nb].length === 0) {
              domainOk = false;
              break;
            }
          }
        }
        if (domainOk && algorithm === 'AC3') {
          domainOk = runAc3(nextDomains, assign);
        }
      }

      if (domainOk && solve(assign, nextDomains)) return true;

      delete assign[varId];
      backtracks++;
      pushStep(
        assign,
        domains,
        varId,
        'backtrack',
        `Backtrack from ${varId}`,
        `Domain wipe-out or conflict occurred down this branch; rewinding ${varId} and trying the next value.`,
        `\\text{delete } A[${varId}] \\quad (\\text{backtracks} = ${backtracks})`,
        7,
        'backtrack',
      );
    }

    return false;
  };

  if (steps[steps.length - 1]?.state.action !== 'failed') {
    const ok = solve(workAssign, workDomains);
    if (!ok && !solved) {
      pushStep(workAssign, workDomains, null, 'failed', 'No valid solution', 'Exhausted all branches without satisfying every constraint.', '\\text{CSP} = \\text{UNSAT}', 8, 'fail');
    }
  }

  return {
    algorithmId: algorithm,
    algorithmName: CSP_ALGO_LABELS[algorithm],
    steps,
    pseudocode: CSP_PSEUDOCODE[algorithm],
    metrics: {
      steps: steps.length,
      runtimeMs: round(nowMs() - t0, 2),
      backtracks,
      prunedCount,
      checks,
      solved,
    },
    meta: { problem },
  };
}
