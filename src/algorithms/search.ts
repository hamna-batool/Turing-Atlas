import { AlgorithmTrace, nowMs, round, TraceStep } from './trace';

export type SearchAlgorithmId =
  | 'BFS'
  | 'DFS'
  | 'UCS'
  | 'GREEDY'
  | 'ASTAR'
  | 'BIDIRECTIONAL';

export type HeuristicId = 'manhattan' | 'euclidean' | 'chebyshev';

export interface GridCoord {
  r: number;
  c: number;
}

export interface SearchGridConfig {
  rows: number;
  cols: number;
  start: GridCoord;
  goal: GridCoord;
  /** Row-major array of length rows * cols: true = impassable wall. */
  walls: boolean[];
  /** Row-major array of terrain traversal costs (>= 1). */
  weights: number[];
  algorithm: SearchAlgorithmId;
  heuristic: HeuristicId;
  allowDiagonal?: boolean;
}

export interface QueueEntryView {
  key: string;
  r: number;
  c: number;
  g: number;
  h: number;
  f: number;
  parent: string | null;
  side?: 'forward' | 'backward';
}

export interface SearchStepState {
  current: GridCoord | null;
  currentSide?: 'forward' | 'backward';
  meetingPoint?: GridCoord | null;
  /** Cell keys in open/frontier set. */
  frontier: string[];
  /** Cell keys in closed/explored set (forward side for bidirectional). */
  explored: string[];
  /** Cell keys explored from the backward side (bidirectional only). */
  exploredBackward: string[];
  /** Frontier keys from the backward side (bidirectional only). */
  frontierBackward: string[];
  /** Best g-cost known per cell key (number or undefined if unseen). */
  gCosts: Record<string, number>;
  /** Heuristic h-cost per cell key. */
  hCosts: Record<string, number>;
  /** f-cost = g + h per cell key. */
  fCosts: Record<string, number>;
  /** Ordered open table snapshot for inspection UI (capped at top 24 for speed). */
  openTable: QueueEntryView[];
  /** Recently closed entries (last 20). */
  closedTable: QueueEntryView[];
  /** Reconstructed path from start to goal when found. */
  path: GridCoord[];
  nodesExpanded: number;
  maxFrontier: number;
  found: boolean;
  done: boolean;
  pathCost: number;
}

export interface SearchMeta {
  rows: number;
  cols: number;
  start: GridCoord;
  goal: GridCoord;
  heuristic: HeuristicId;
  maxG: number;
  maxF: number;
  optimalGuaranteed: boolean;
  completeGuaranteed: boolean;
}

export const SEARCH_PSEUDOCODE: Record<SearchAlgorithmId, string[]> = {
  BFS: [
    'queue ← [start]; visited ← {start}',
    'while queue is not empty:',
    '  node ← queue.dequeue()',
    '  if node == goal: return reconstructPath(node)',
    '  for each neighbor of node (not wall):',
    '    if neighbor not in visited:',
    '      visited.add(neighbor); parent[neighbor] ← node',
    '      queue.enqueue(neighbor)',
    'return failure',
  ],
  DFS: [
    'stack ← [start]; visited ← ∅',
    'while stack is not empty:',
    '  node ← stack.pop()',
    '  if node in visited: continue',
    '  visited.add(node)',
    '  if node == goal: return reconstructPath(node)',
    '  for each neighbor of node (not wall):',
    '    if neighbor not in visited:',
    '      parent[neighbor] ← node; stack.push(neighbor)',
    'return failure',
  ],
  UCS: [
    'open ← PriorityQueue(key = g); g[start] ← 0',
    'while open is not empty:',
    '  node ← open.popMinG()',
    '  if node in closed: continue; closed.add(node)',
    '  if node == goal: return reconstructPath(node)',
    '  for each neighbor of node:',
    '    tentativeG ← g[node] + cost(node, neighbor)',
    '    if tentativeG < g[neighbor]:',
    '      g[neighbor] ← tentativeG; parent[neighbor] ← node',
    '      open.push(neighbor, priority = tentativeG)',
  ],
  GREEDY: [
    'open ← PriorityQueue(key = h); visited ← ∅',
    'open.push(start, priority = h(start))',
    'while open is not empty:',
    '  node ← open.popMinH()',
    '  if node in visited: continue; visited.add(node)',
    '  if node == goal: return reconstructPath(node)',
    '  for each neighbor of node:',
    '    if neighbor not in visited:',
    '      parent[neighbor] ← node',
    '      open.push(neighbor, priority = h(neighbor))',
  ],
  ASTAR: [
    'open ← PriorityQueue(key = f = g + h)',
    'g[start] ← 0; f[start] ← h(start)',
    'while open is not empty:',
    '  node ← open.popMinF()',
    '  if node in closed: continue; closed.add(node)',
    '  if node == goal: return reconstructPath(node)',
    '  for each neighbor of node:',
    '    tentativeG ← g[node] + cost(node, neighbor)',
    '    if tentativeG < g[neighbor]:',
    '      g[neighbor] ← tentativeG; f[neighbor] ← tentativeG + h(neighbor)',
    '      parent[neighbor] ← node; open.push(neighbor, f[neighbor])',
  ],
  BIDIRECTIONAL: [
    'qF ← [start], qB ← [goal]; visF ← {start}, visB ← {goal}',
    'while qF and qB are not empty:',
    '  expand nodeF ← qF.dequeue()',
    '  if nodeF in visB: return join(parentF, parentB, nodeF)',
    '  expand nodeB ← qB.dequeue()',
    '  if nodeB in visF: return join(parentF, parentB, nodeB)',
    'return failure',
  ],
};

export const SEARCH_ALGO_LABELS: Record<SearchAlgorithmId, string> = {
  BFS: 'Breadth-First Search',
  DFS: 'Depth-First Search',
  UCS: 'Uniform-Cost Search',
  GREEDY: 'Greedy Best-First',
  ASTAR: 'A* Search',
  BIDIRECTIONAL: 'Bidirectional BFS',
};

export function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

export function parseCellKey(key: string): GridCoord {
  const [r, c] = key.split(',').map(Number);
  return { r, c };
}

export function computeHeuristic(a: GridCoord, b: GridCoord, heuristic: HeuristicId): number {
  const dr = Math.abs(a.r - b.r);
  const dc = Math.abs(a.c - b.c);
  switch (heuristic) {
    case 'euclidean':
      return Math.sqrt(dr * dr + dc * dc);
    case 'chebyshev':
      return Math.max(dr, dc);
    case 'manhattan':
    default:
      return dr + dc;
  }
}

function heuristicLatex(heuristic: HeuristicId): string {
  if (heuristic === 'euclidean') return 'h(n) = \\sqrt{(r_n - r_g)^2 + (c_n - c_g)^2}';
  if (heuristic === 'chebyshev') return 'h(n) = \\max(|r_n - r_g|, |c_n - c_g|)';
  return 'h(n) = |r_n - r_g| + |c_n - c_g|';
}

function getNeighbors(
  r: number,
  c: number,
  rows: number,
  cols: number,
  walls: boolean[],
  allowDiagonal: boolean,
): Array<{ r: number; c: number; moveCost: number }> {
  const dirs = allowDiagonal
    ? [
        [-1, 0, 1],
        [0, 1, 1],
        [1, 0, 1],
        [0, -1, 1],
        [-1, 1, Math.SQRT2],
        [1, 1, Math.SQRT2],
        [1, -1, Math.SQRT2],
        [-1, -1, Math.SQRT2],
      ]
    : [
        [-1, 0, 1],
        [0, 1, 1],
        [1, 0, 1],
        [0, -1, 1],
      ];

  const out: Array<{ r: number; c: number; moveCost: number }> = [];
  for (const [dr, dc, moveCost] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
    if (walls[nr * cols + nc]) continue;
    out.push({ r: nr, c: nc, moveCost });
  }
  return out;
}

function reconstructPath(parents: Map<string, string | null>, endKey: string): GridCoord[] {
  const path: GridCoord[] = [];
  let cur: string | null | undefined = endKey;
  const guard = new Set<string>();
  while (cur && !guard.has(cur)) {
    guard.add(cur);
    path.push(parseCellKey(cur));
    cur = parents.get(cur) ?? null;
  }
  path.reverse();
  return path;
}

function gridFocusTarget(coord: GridCoord, rows: number, cols: number): [number, number, number] {
  return [coord.c - (cols - 1) / 2, 0.8, coord.r - (rows - 1) / 2];
}

function calcPathCost(path: GridCoord[], weights: number[], cols: number): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1];
    const curr = path[i];
    const isDiag = prev.r !== curr.r && prev.c !== curr.c;
    const step = isDiag ? Math.SQRT2 : 1;
    total += step * (weights[curr.r * cols + curr.c] ?? 1);
  }
  return round(total, 2);
}

/**
 * Pure, deterministic pathfinding solver returning a step-by-step trace for
 * BFS, DFS, UCS, Greedy Best-First, A*, and Bidirectional BFS.
 */
export function runSearch(config: SearchGridConfig): AlgorithmTrace<SearchStepState, SearchMeta> {
  const t0 = nowMs();
  const { rows, cols, start, goal, walls, weights, algorithm, heuristic, allowDiagonal = false } = config;
  const startKey = cellKey(start.r, start.c);
  const goalKey = cellKey(goal.r, goal.c);

  const steps: TraceStep<SearchStepState>[] = [];
  const gMap = new Map<string, number>();
  const hMap = new Map<string, number>();
  const fMap = new Map<string, number>();
  const parentMap = new Map<string, string | null>();
  const closedList: QueueEntryView[] = [];

  const getH = (k: string): number => {
    if (!hMap.has(k)) {
      const p = parseCellKey(k);
      hMap.set(k, round(computeHeuristic(p, goal, heuristic), 2));
    }
    return hMap.get(k)!;
  };

  let maxG = 1;
  let maxF = 1;
  let maxFrontier = 1;
  let nodesExpanded = 0;
  const maxSteps = Math.max(400, rows * cols * 4);

  const recordStep = (
    current: GridCoord | null,
    frontierKeys: string[],
    exploredKeys: string[],
    openSnapshot: QueueEntryView[],
    path: GridCoord[],
    found: boolean,
    done: boolean,
    title: string,
    summary: string,
    formulaLatex: string,
    codeLine: number,
    highlightTag: TraceStep<SearchStepState>['explanation']['highlightTag'],
    extra?: {
      exploredBackward?: string[];
      frontierBackward?: string[];
      currentSide?: 'forward' | 'backward';
      meetingPoint?: GridCoord | null;
    },
  ) => {
    if (steps.length >= maxSteps && !done) return;
    const gCosts: Record<string, number> = {};
    const hCosts: Record<string, number> = {};
    const fCosts: Record<string, number> = {};
    gMap.forEach((v, k) => { gCosts[k] = round(v, 2); });
    hMap.forEach((v, k) => { hCosts[k] = round(v, 2); });
    fMap.forEach((v, k) => { fCosts[k] = round(v, 2); });

    const curKey = current ? cellKey(current.r, current.c) : null;
    const curG = curKey !== null ? gMap.get(curKey) ?? 0 : 0;
    const curH = curKey !== null ? hMap.get(curKey) ?? getH(curKey) : 0;
    const curF = curKey !== null ? fMap.get(curKey) ?? curG + curH : 0;

    steps.push({
      index: steps.length,
      state: {
        current,
        currentSide: extra?.currentSide,
        meetingPoint: extra?.meetingPoint ?? null,
        frontier: [...frontierKeys],
        explored: [...exploredKeys],
        exploredBackward: extra?.exploredBackward ? [...extra.exploredBackward] : [],
        frontierBackward: extra?.frontierBackward ? [...extra.frontierBackward] : [],
        gCosts,
        hCosts,
        fCosts,
        openTable: openSnapshot.slice(0, 20),
        closedTable: closedList.slice(-16).reverse(),
        path,
        nodesExpanded,
        maxFrontier,
        found,
        done,
        pathCost: found ? calcPathCost(path, weights, cols) : 0,
      },
      focusTarget: current ? gridFocusTarget(current, rows, cols) : [0, 0, 0],
      explanation: {
        title,
        summary,
        formulaLatex,
        codeLine,
        highlightTag,
        variables: [
          { name: 'node', value: current ? `(${current.r}, ${current.c})` : 'none' },
          { name: 'g(n)', value: round(curG, 2).toFixed(2) },
          { name: 'h(n)', value: round(curH, 2).toFixed(2) },
          { name: 'f(n)', value: round(curF, 2).toFixed(2) },
          { name: 'expanded', value: String(nodesExpanded) },
          { name: 'frontier', value: String(frontierKeys.length + (extra?.frontierBackward?.length ?? 0)) },
        ],
      },
    });
  };

  // Edge case: start equals goal
  if (startKey === goalKey) {
    gMap.set(startKey, 0);
    hMap.set(startKey, 0);
    fMap.set(startKey, 0);
    recordStep(
      start,
      [],
      [startKey],
      [],
      [start],
      true,
      true,
      'Goal reached immediately',
      'Start and goal share the same cell, so no expansion is required.',
      'g(s) = 0,\\quad h(s) = 0,\\quad f(s) = 0',
      3,
      'complete',
    );
  } else if (algorithm === 'BIDIRECTIONAL') {
    const qF: GridCoord[] = [start];
    const qB: GridCoord[] = [goal];
    const visF = new Set<string>([startKey]);
    const visB = new Set<string>([goalKey]);
    const expF: string[] = [];
    const expB: string[] = [];
    const pF = new Map<string, string | null>([[startKey, null]]);
    const pB = new Map<string, string | null>([[goalKey, null]]);
    gMap.set(startKey, 0);
    gMap.set(goalKey, 0);

    recordStep(
      start,
      qF.map((x) => cellKey(x.r, x.c)),
      expF,
      qF.map((x) => ({ key: cellKey(x.r, x.c), r: x.r, c: x.c, g: 0, h: 0, f: 0, parent: null, side: 'forward' })),
      [],
      false,
      false,
      'Initialize two search fronts',
      'Bidirectional BFS expands simultaneously from start and goal to meet in the middle, cutting explored area dramatically.',
      'b^{d/2} + b^{d/2} \\ll b^{d}',
      0,
      'frontier',
      { exploredBackward: expB, frontierBackward: qB.map((x) => cellKey(x.r, x.c)), currentSide: 'forward' },
    );

    let found = false;
    let meetingKey: string | null = null;
    let finalPath: GridCoord[] = [];

    const joinBidirectional = (meetKey: string): GridCoord[] => {
      const firstHalf = reconstructPath(pF, meetKey);
      const secondHalf: GridCoord[] = [];
      let cur = pB.get(meetKey) ?? null;
      while (cur) {
        secondHalf.push(parseCellKey(cur));
        cur = pB.get(cur) ?? null;
      }
      return [...firstHalf, ...secondHalf];
    };

    while (qF.length > 0 && qB.length > 0 && !found) {
      maxFrontier = Math.max(maxFrontier, qF.length + qB.length);

      // Forward expansion step
      const curF = qF.shift()!;
      const curFKey = cellKey(curF.r, curF.c);
      expF.push(curFKey);
      nodesExpanded++;
      const curFG = gMap.get(curFKey) ?? 0;
      closedList.push({ key: curFKey, r: curF.r, c: curF.c, g: round(curFG, 2), h: 0, f: round(curFG, 2), parent: pF.get(curFKey) ?? null, side: 'forward' });

      if (visB.has(curFKey)) {
        found = true;
        meetingKey = curFKey;
        finalPath = joinBidirectional(curFKey);
        recordStep(
          curF,
          qF.map((x) => cellKey(x.r, x.c)),
          expF,
          [],
          finalPath,
          true,
          true,
          'Fronts met — path found',
          `Forward front reached (${curF.r}, ${curF.c}), which was already discovered by the backward front.`,
          'n \\in V_F \\cap V_B \\implies \\text{path} = P_F(s, n) \\cup P_B(n, g)',
          3,
          'complete',
          { exploredBackward: expB, frontierBackward: qB.map((x) => cellKey(x.r, x.c)), currentSide: 'forward', meetingPoint: curF },
        );
        break;
      }

      for (const nb of getNeighbors(curF.r, curF.c, rows, cols, walls, allowDiagonal)) {
        const nk = cellKey(nb.r, nb.c);
        if (!visF.has(nk)) {
          visF.add(nk);
          pF.set(nk, curFKey);
          const ng = curFG + nb.moveCost * (weights[nb.r * cols + nb.c] ?? 1);
          gMap.set(nk, ng);
          fMap.set(nk, ng);
          maxG = Math.max(maxG, ng);
          maxF = Math.max(maxF, ng);
          qF.push({ r: nb.r, c: nb.c });
        }
      }

      recordStep(
        curF,
        qF.map((x) => cellKey(x.r, x.c)),
        expF,
        [
          ...qF.map((x) => { const k = cellKey(x.r, x.c); return { key: k, r: x.r, c: x.c, g: round(gMap.get(k) ?? 0, 2), h: 0, f: round(gMap.get(k) ?? 0, 2), parent: pF.get(k) ?? null, side: 'forward' as const }; }),
          ...qB.map((x) => { const k = cellKey(x.r, x.c); return { key: k, r: x.r, c: x.c, g: round(gMap.get(k) ?? 0, 2), h: 0, f: round(gMap.get(k) ?? 0, 2), parent: pB.get(k) ?? null, side: 'backward' as const }; }),
        ],
        [],
        false,
        false,
        `Forward expand (${curF.r}, ${curF.c})`,
        `Popped (${curF.r}, ${curF.c}) from start queue and enqueued unvisited neighbors.`,
        'Q_F \\leftarrow Q_F \\cup \\{v \\in N(u) \\setminus V_F\\}',
        2,
        'explore',
        { exploredBackward: expB, frontierBackward: qB.map((x) => cellKey(x.r, x.c)), currentSide: 'forward' },
      );

      if (qB.length === 0) break;

      // Backward expansion step
      const curB = qB.shift()!;
      const curBKey = cellKey(curB.r, curB.c);
      expB.push(curBKey);
      nodesExpanded++;
      const curBG = gMap.get(curBKey) ?? 0;
      closedList.push({ key: curBKey, r: curB.r, c: curB.c, g: round(curBG, 2), h: 0, f: round(curBG, 2), parent: pB.get(curBKey) ?? null, side: 'backward' });

      if (visF.has(curBKey)) {
        found = true;
        meetingKey = curBKey;
        finalPath = joinBidirectional(curBKey);
        recordStep(
          curB,
          qF.map((x) => cellKey(x.r, x.c)),
          expF,
          [],
          finalPath,
          true,
          true,
          'Fronts met — path found',
          `Backward front reached (${curB.r}, ${curB.c}), connecting directly with the forward tree.`,
          'n \\in V_F \\cap V_B \\implies \\text{path} = P_F(s, n) \\cup P_B(n, g)',
          5,
          'complete',
          { exploredBackward: expB, frontierBackward: qB.map((x) => cellKey(x.r, x.c)), currentSide: 'backward', meetingPoint: curB },
        );
        break;
      }

      for (const nb of getNeighbors(curB.r, curB.c, rows, cols, walls, allowDiagonal)) {
        const nk = cellKey(nb.r, nb.c);
        if (!visB.has(nk)) {
          visB.add(nk);
          pB.set(nk, curBKey);
          const ng = curBG + nb.moveCost * (weights[nb.r * cols + nb.c] ?? 1);
          gMap.set(nk, ng);
          fMap.set(nk, ng);
          maxG = Math.max(maxG, ng);
          maxF = Math.max(maxF, ng);
          qB.push({ r: nb.r, c: nb.c });
        }
      }

      recordStep(
        curB,
        qF.map((x) => cellKey(x.r, x.c)),
        expF,
        [
          ...qF.map((x) => { const k = cellKey(x.r, x.c); return { key: k, r: x.r, c: x.c, g: round(gMap.get(k) ?? 0, 2), h: 0, f: round(gMap.get(k) ?? 0, 2), parent: pF.get(k) ?? null, side: 'forward' as const }; }),
          ...qB.map((x) => { const k = cellKey(x.r, x.c); return { key: k, r: x.r, c: x.c, g: round(gMap.get(k) ?? 0, 2), h: 0, f: round(gMap.get(k) ?? 0, 2), parent: pB.get(k) ?? null, side: 'backward' as const }; }),
        ],
        [],
        false,
        false,
        `Backward expand (${curB.r}, ${curB.c})`,
        `Popped (${curB.r}, ${curB.c}) from goal queue to advance the reverse search wave.`,
        'Q_B \\leftarrow Q_B \\cup \\{v \\in N(u) \\setminus V_B\\}',
        4,
        'frontier',
        { exploredBackward: expB, frontierBackward: qB.map((x) => cellKey(x.r, x.c)), currentSide: 'backward' },
      );
    }

    if (!found) {
      recordStep(
        null,
        [],
        expF,
        [],
        [],
        false,
        true,
        'No path exists',
        'At least one search frontier exhausted all reachable cells without meeting the other.',
        'V_F \\cap V_B = \\emptyset',
        6,
        'fail',
        { exploredBackward: expB, frontierBackward: [], meetingPoint: meetingKey ? parseCellKey(meetingKey) : null },
      );
    }
  } else {
    // Standard single-front algorithms: BFS, DFS, UCS, GREEDY, ASTAR
    interface OpenItem {
      key: string;
      coord: GridCoord;
      g: number;
      h: number;
      f: number;
      tie: number;
    }

    const startH = getH(startKey);
    const startF = algorithm === 'GREEDY' ? startH : algorithm === 'ASTAR' ? startH : 0;
    gMap.set(startKey, 0);
    fMap.set(startKey, startF);
    parentMap.set(startKey, null);

    let seq = 0;
    const open: OpenItem[] = [{ key: startKey, coord: start, g: 0, h: startH, f: startF, tie: seq++ }];
    const seen = new Set<string>([startKey]);
    const closed = new Set<string>();
    const exploredOrder: string[] = [];

    const toView = (list: OpenItem[]): QueueEntryView[] =>
      list.map((it) => ({
        key: it.key,
        r: it.coord.r,
        c: it.coord.c,
        g: round(it.g, 2),
        h: round(it.h, 2),
        f: round(it.f, 2),
        parent: parentMap.get(it.key) ?? null,
      }));

    const pickNext = (): OpenItem => {
      if (algorithm === 'BFS') return open.shift()!;
      if (algorithm === 'DFS') return open.pop()!;
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        const a = open[i];
        const b = open[bestIdx];
        const keyA = algorithm === 'UCS' ? a.g : algorithm === 'GREEDY' ? a.h : a.f;
        const keyB = algorithm === 'UCS' ? b.g : algorithm === 'GREEDY' ? b.h : b.f;
        if (keyA < keyB || (keyA === keyB && a.h < b.h) || (keyA === keyB && a.h === b.h && a.tie < b.tie)) {
          bestIdx = i;
        }
      }
      return open.splice(bestIdx, 1)[0];
    };

    const getOrderedOpen = (): OpenItem[] => {
      if (algorithm === 'BFS') return open;
      if (algorithm === 'DFS') return [...open].reverse();
      return [...open].sort((a, b) => {
        const keyA = algorithm === 'UCS' ? a.g : algorithm === 'GREEDY' ? a.h : a.f;
        const keyB = algorithm === 'UCS' ? b.g : algorithm === 'GREEDY' ? b.h : b.f;
        return keyA - keyB || a.h - b.h;
      });
    };

    recordStep(
      start,
      open.map((o) => o.key),
      [],
      toView(open),
      [],
      false,
      false,
      `Initialize ${SEARCH_ALGO_LABELS[algorithm]}`,
      `Inserted start node (${start.r}, ${start.c}) into the frontier.`,
      algorithm === 'ASTAR'
        ? `f(n) = g(n) + h(n),\\quad ${heuristicLatex(heuristic)}`
        : algorithm === 'GREEDY'
          ? `f(n) = h(n),\\quad ${heuristicLatex(heuristic)}`
          : algorithm === 'UCS'
            ? 'f(n) = g(n) = \\sum c(u, v)'
            : algorithm === 'BFS'
              ? '\\text{FIFO Queue: expand shallowest depth } d(n) \\text{ first}'
              : '\\text{LIFO Stack: expand deepest frontier node first}',
      0,
      'frontier',
    );

    let found = false;

    while (open.length > 0) {
      maxFrontier = Math.max(maxFrontier, open.length);
      const current = pickNext();
      if (closed.has(current.key)) continue;

      closed.add(current.key);
      exploredOrder.push(current.key);
      nodesExpanded++;
      closedList.push({
        key: current.key,
        r: current.coord.r,
        c: current.coord.c,
        g: round(current.g, 2),
        h: round(current.h, 2),
        f: round(current.f, 2),
        parent: parentMap.get(current.key) ?? null,
      });

      if (current.key === goalKey) {
        found = true;
        const finalPath = reconstructPath(parentMap, goalKey);
        const totalCost = calcPathCost(finalPath, weights, cols);
        recordStep(
          current.coord,
          open.map((o) => o.key),
          exploredOrder,
          toView(getOrderedOpen()),
          finalPath,
          true,
          true,
          `Goal reached at (${goal.r}, ${goal.c})`,
          `Expanded ${nodesExpanded} nodes to reconstruct a path of ${finalPath.length} cells with total cost ${totalCost}.`,
          algorithm === 'ASTAR'
            ? `f(g^*) = g(g^*) + 0 = ${totalCost}`
            : `\\text{Path cost} = ${totalCost},\\quad |V_{\\text{expanded}}| = ${nodesExpanded}`,
          algorithm === 'BFS' ? 3 : algorithm === 'DFS' ? 5 : 5,
          'complete',
        );
        break;
      }

      const neighbors = getNeighbors(current.coord.r, current.coord.c, rows, cols, walls, allowDiagonal);
      let addedCount = 0;

      for (const nb of neighbors) {
        const nk = cellKey(nb.r, nb.c);
        if (closed.has(nk)) continue;
        const cellWeight = weights[nb.r * cols + nb.c] ?? 1;
        const tentativeG = current.g + nb.moveCost * cellWeight;
        const hVal = getH(nk);

        if (algorithm === 'BFS') {
          if (!seen.has(nk)) {
            seen.add(nk);
            gMap.set(nk, tentativeG);
            fMap.set(nk, tentativeG);
            parentMap.set(nk, current.key);
            open.push({ key: nk, coord: { r: nb.r, c: nb.c }, g: tentativeG, h: hVal, f: tentativeG, tie: seq++ });
            maxG = Math.max(maxG, tentativeG);
            maxF = Math.max(maxF, tentativeG);
            addedCount++;
          }
        } else if (algorithm === 'DFS') {
          if (!closed.has(nk) && !seen.has(nk)) {
            seen.add(nk);
            gMap.set(nk, tentativeG);
            fMap.set(nk, tentativeG);
            parentMap.set(nk, current.key);
            open.push({ key: nk, coord: { r: nb.r, c: nb.c }, g: tentativeG, h: hVal, f: tentativeG, tie: seq++ });
            maxG = Math.max(maxG, tentativeG);
            maxF = Math.max(maxF, tentativeG);
            addedCount++;
          }
        } else if (algorithm === 'GREEDY') {
          if (!seen.has(nk)) {
            seen.add(nk);
            gMap.set(nk, tentativeG);
            fMap.set(nk, hVal);
            parentMap.set(nk, current.key);
            open.push({ key: nk, coord: { r: nb.r, c: nb.c }, g: tentativeG, h: hVal, f: hVal, tie: seq++ });
            maxG = Math.max(maxG, tentativeG);
            maxF = Math.max(maxF, hVal);
            addedCount++;
          }
        } else {
          // UCS & A* relax edges when a strictly lower g-cost is found
          const prevG = gMap.get(nk) ?? Infinity;
          if (tentativeG < prevG) {
            const fVal = algorithm === 'ASTAR' ? tentativeG + hVal : tentativeG;
            gMap.set(nk, tentativeG);
            fMap.set(nk, fVal);
            parentMap.set(nk, current.key);
            open.push({ key: nk, coord: { r: nb.r, c: nb.c }, g: tentativeG, h: hVal, f: fVal, tie: seq++ });
            maxG = Math.max(maxG, tentativeG);
            maxF = Math.max(maxF, fVal);
            addedCount++;
          }
        }
      }

      const summary =
        addedCount > 0
          ? `Expanded (${current.coord.r}, ${current.coord.c}) and updated ${addedCount} neighbor${addedCount === 1 ? '' : 's'} in the frontier.`
          : `Expanded (${current.coord.r}, ${current.coord.c}); no unvisited or cheaper neighbors remained.`;

      const formula =
        algorithm === 'ASTAR'
          ? `f(n) = g(n) + h(n) = ${round(current.g, 2)} + ${round(current.h, 2)} = ${round(current.f, 2)}`
          : algorithm === 'UCS'
            ? `g(n) = ${round(current.g, 2)} \\text{ (lowest cumulative cost)}`
            : algorithm === 'GREEDY'
              ? `h(n) = ${round(current.h, 2)} \\text{ (nearest estimate to goal)}`
              : algorithm === 'BFS'
                ? `d(n) = ${Math.round(current.g)} \\text{ (FIFO level-order)}`
                : `\\text{stack depth} = ${open.length},\\quad g(n) = ${round(current.g, 2)}`;

      recordStep(
        current.coord,
        Array.from(new Set(open.map((o) => o.key))),
        exploredOrder,
        toView(getOrderedOpen()),
        [],
        false,
        false,
        `Expand (${current.coord.r}, ${current.coord.c})`,
        summary,
        formula,
        algorithm === 'BFS' ? 2 : algorithm === 'DFS' ? 4 : algorithm === 'UCS' ? 2 : algorithm === 'GREEDY' ? 3 : 3,
        'explore',
      );
    }

    if (!found) {
      recordStep(
        null,
        [],
        exploredOrder,
        [],
        [],
        false,
        true,
        'Goal unreachable',
        'The frontier emptied completely without finding a path to the goal cell.',
        '\\text{Open} = \\emptyset \\implies \\text{failure}',
        algorithm === 'BFS' ? 8 : 9,
        'fail',
      );
    }
  }

  const runtimeMs = round(nowMs() - t0, 2);
  const lastState = steps[steps.length - 1]?.state;

  const isUniformWeights = weights.every((w) => w === 1);
  const optimalGuaranteed =
    algorithm === 'UCS' ||
    algorithm === 'ASTAR' ||
    ((algorithm === 'BFS' || algorithm === 'BIDIRECTIONAL') && isUniformWeights);

  return {
    algorithmId: algorithm,
    algorithmName: SEARCH_ALGO_LABELS[algorithm],
    steps,
    pseudocode: SEARCH_PSEUDOCODE[algorithm],
    metrics: {
      steps: steps.length,
      runtimeMs,
      nodesExpanded: lastState?.nodesExpanded ?? 0,
      maxFrontier: lastState?.maxFrontier ?? 0,
      pathCost: lastState?.pathCost ?? 0,
      pathLength: lastState?.path.length ?? 0,
      found: lastState?.found ?? false,
    },
    meta: {
      rows,
      cols,
      start,
      goal,
      heuristic,
      maxG: round(maxG, 2),
      maxF: round(maxF, 2),
      optimalGuaranteed,
      completeGuaranteed: true,
    },
  };
}

export interface GridPreset {
  id: string;
  name: string;
  description: string;
  rows: number;
  cols: number;
  start: GridCoord;
  goal: GridCoord;
  walls: boolean[];
  weights: number[];
}

export function buildGridPreset(id: string, rows = 14, cols = 18): GridPreset {
  const walls = Array(rows * cols).fill(false);
  const weights = Array(rows * cols).fill(1);
  let start: GridCoord = { r: 2, c: 2 };
  let goal: GridCoord = { r: rows - 3, c: cols - 3 };

  const setWall = (r: number, c: number) => {
    if (r >= 0 && r < rows && c >= 0 && c < cols) walls[r * cols + c] = true;
  };
  const setWeight = (r: number, c: number, w: number) => {
    if (r >= 0 && r < rows && c >= 0 && c < cols && !walls[r * cols + c]) {
      weights[r * cols + c] = w;
    }
  };

  if (id === 'barrier') {
    start = { r: Math.floor(rows / 2), c: 2 };
    goal = { r: Math.floor(rows / 2), c: cols - 3 };
    for (let r = 2; r < rows - 2; r++) setWall(r, Math.floor(cols / 2));
    for (let c = 6; c <= Math.floor(cols / 2); c++) {
      setWall(2, c);
      setWall(rows - 3, c);
    }
    return { id, name: 'U-Trap Barrier', description: 'Shows Greedy getting trapped while A* escapes cleanly.', rows, cols, start, goal, walls, weights };
  }

  if (id === 'weighted') {
    start = { r: Math.floor(rows / 2), c: 1 };
    goal = { r: Math.floor(rows / 2), c: cols - 2 };
    for (let r = 2; r < rows - 2; r++) {
      for (let c = 5; c < cols - 5; c++) {
        setWeight(r, c, 5);
      }
    }
    return { id, name: 'Weighted Canyon', description: 'Demonstrates UCS & A* routing around high-cost mud cells (cost 5).', rows, cols, start, goal, walls, weights };
  }

  if (id === 'maze') {
    start = { r: 1, c: 1 };
    goal = { r: rows - 2, c: cols - 2 };
    // Deterministic corridor maze
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) continue;
        if (c % 3 === 0 && r !== (c % 2 === 0 ? rows - 2 : 1) && r !== (c % 2 === 0 ? rows - 3 : 2)) {
          setWall(r, c);
        }
      }
    }
    // Keep start & goal open
    walls[start.r * cols + start.c] = false;
    walls[goal.r * cols + goal.c] = false;
    return { id, name: 'Slalom Maze', description: 'Clear comparison between DFS depth dives and BFS/A* wavefronts.', rows, cols, start, goal, walls, weights };
  }

  if (id === 'spiral') {
    start = { r: 1, c: 1 };
    goal = { r: Math.floor(rows / 2), c: Math.floor(cols / 2) };
    let top = 2;
    let bottom = rows - 3;
    let left = 2;
    let right = cols - 3;
    while (top < bottom - 1 && left < right - 1) {
      for (let c = left; c <= right; c++) setWall(top, c);
      for (let r = top; r <= bottom; r++) setWall(r, right);
      for (let c = right; c >= left + 2; c--) setWall(bottom, c);
      for (let r = bottom; r >= top + 2; r--) setWall(r, left + 2);
      top += 2;
      bottom -= 2;
      left += 2;
      right -= 2;
    }
    walls[start.r * cols + start.c] = false;
    walls[goal.r * cols + goal.c] = false;
    // Open entry
    walls[2 * cols + 2] = false;
    return { id, name: 'Spiral Chambers', description: 'Contrasts Bidirectional meeting point with single-front expansion.', rows, cols, start, goal, walls, weights };
  }

  return { id: 'open', name: 'Open Field', description: 'Clean baseline grid for drawing custom walls and terrain weights.', rows, cols, start, goal, walls, weights };
}
