import { CSP_PSEUDOCODE } from '../algorithms/csp';
import { OPT_PSEUDOCODE } from '../algorithms/optimization';
import { SEARCH_PSEUDOCODE } from '../algorithms/search';
import { RouteId } from '../config';

export type DocSectionId = 'all' | 'architecture' | 'search' | 'optimization' | 'csp' | 'neural';

export interface DocPseudocodeBlock {
  label: string;
  lines: string[];
}

export interface DocPresetGuide {
  name: string;
  purpose: string;
}

export interface DocSection {
  id: Exclude<DocSectionId, 'all'>;
  number: string;
  title: string;
  subtitle: string;
  labRoute?: RouteId;
  labLabel?: string;
  objective: string;
  formulas: Array<{ label: string; latex: string }>;
  complexity: Array<[string, string, string, string]>;
  presets: DocPresetGuide[];
  implementationNotes: string[];
  pseudocode: DocPseudocodeBlock[];
  limitation: string;
}

export const MLP_ADAM_PSEUDOCODE = [
  'split dataset deterministically into 70% train / 30% val (Fisher-Yates)',
  'init W1 (H×2), W2 (H) with Xavier scaling; b1 ← 0, b2 ← 0',
  'init Adam moments m, v ← 0; β1 ← 0.9, β2 ← 0.999, ε ← 1e-8',
  'for epoch = 0 to epochs:',
  '  record trainLoss, valLoss, trainAcc, valAcc via BCE',
  '  track bestEpoch where valLoss is strictly minimized',
  '  accumulate exact gradients dW1, db1, dW2, db2 over train split:',
  '    a1 ← tanh(W1·x + b1);  p ← sigmoid(W2·a1 + b2)',
  '    dz2 ← p - y;  dz1 ← (dz2·W2) ⊙ (1 - a1²)',
  '  apply L2 decay (λ·W) to weights only (not biases)',
  '  bias-correct m̂ ← m/(1-β1^t), v̂ ← v/(1-β2^t); update θ ← θ - η·m̂/(√v̂+ε)',
  'classify fit: underfitting / overfitting / healthy from loss gap',
];

export const DOC_SECTIONS: DocSection[] = [
  {
    id: 'search',
    number: '01',
    title: 'Uninformed & Informed Search',
    subtitle: 'Graph pathfinding over weighted 2D/3D grids',
    labRoute: 'search',
    labLabel: 'Open Search Lab',
    objective:
      'Find a valid path — and when the algorithm guarantees optimality, a minimum-cost path — from a start cell to a goal cell across grids with impassable walls and non-uniform terrain weights.',
    formulas: [
      { label: 'A* evaluation function', latex: 'f(n) = g(n) + h(n)' },
      { label: 'Manhattan (4-connected unit grids)', latex: 'h_{\\text{man}}(n) = |r_n - r_g| + |c_n - c_g|' },
      { label: 'Euclidean (diagonal √2 cost)', latex: 'h_{\\text{euc}}(n) = \\sqrt{(r_n - r_g)^2 + (c_n - c_g)^2}' },
      { label: 'Chebyshev (8-connected unit cost)', latex: 'h_{\\text{cheb}}(n) = \\max(|r_n - r_g|,\\, |c_n - c_g|)' },
    ],
    complexity: [
      ['BFS', 'O(b^d)', 'O(b^d)', 'Complete; optimal only when all step costs equal 1'],
      ['DFS', 'O(b^m)', 'O(bm)', 'Not optimal; explores deepest frontier branch via LIFO stack'],
      ['UCS', 'O(b^{1+⌊C*/ε⌋})', 'O(b^{1+⌊C*/ε⌋})', 'Complete & optimal for non-negative edge costs'],
      ['Greedy Best-First', 'O(b^m)', 'O(b^m)', 'Expands lowest h(n); fast in open space, fooled by traps'],
      ['A* Search', 'O(b^d) worst case', 'O(b^d)', 'Optimal when h(n) is admissible and consistent'],
      ['Bidirectional BFS', 'O(b^{d/2})', 'O(b^{d/2})', 'Two waves meet midway; optimal on unweighted graphs'],
    ],
    presets: [
      { name: 'U-Trap Barrier', purpose: 'Exposes Greedy rushing into the pocket while A* and BFS cleanly route around the barrier.' },
      { name: 'Weighted Canyon', purpose: 'Contains cost-5 mud cells so UCS and A* detour for lower total cost while BFS picks fewest hops.' },
      { name: 'Slalom Maze', purpose: 'Contrasts DFS deep corridor dives against structured BFS and A* wavefront expansion.' },
      { name: 'Spiral Chambers', purpose: 'Highlights Bidirectional BFS meeting in the center compared to single-front search.' },
    ],
    implementationNotes: [
      'Priority queue tie-breaking uses lowest f(n), then lowest h(n), then insertion sequence order for deterministic expansion.',
      'UCS and A* relax edges whenever tentativeG < gMap.get(neighbor), skipping already-closed nodes to prevent redundant work.',
      'Diagonal moves (when enabled) charge √2 × cellWeight; cardinal moves charge 1 × cellWeight.',
      'Unreachable goals terminate cleanly once the open set empties, emitting a terminal fail step rather than looping.',
      'In 3D view, explored tower height encodes g(n) or f(n), while the reconstructed optimal path renders as a smooth glowing tube.',
    ],
    pseudocode: [
      { label: 'BFS', lines: SEARCH_PSEUDOCODE.BFS },
      { label: 'DFS', lines: SEARCH_PSEUDOCODE.DFS },
      { label: 'UCS', lines: SEARCH_PSEUDOCODE.UCS },
      { label: 'Greedy', lines: SEARCH_PSEUDOCODE.GREEDY },
      { label: 'A*', lines: SEARCH_PSEUDOCODE.ASTAR },
      { label: 'Bidirectional', lines: SEARCH_PSEUDOCODE.BIDIRECTIONAL },
    ],
    limitation:
      'Worst-case frontier memory grows exponentially with depth. A* loses optimality immediately if h(n) ever overestimates the true remaining cost, and Bidirectional BFS does not guarantee optimality when edge weights vary.',
  },
  {
    id: 'optimization',
    number: '02',
    title: 'Local & Population Optimization',
    subtitle: 'Continuous landscapes, Traveling Salesman (TSP), and N-Queens',
    labRoute: 'optimization',
    labLabel: 'Open Optimization Lab',
    objective:
      'Minimize an objective cost function f(x) over rugged continuous 2D surfaces or discrete combinatorial spaces where exhaustive enumeration is intractable.',
    formulas: [
      { label: 'Metropolis acceptance (Simulated Annealing)', latex: 'P(\\text{accept}) = \\begin{cases} 1 & \\Delta E < 0 \\\\ \\exp(-\\Delta E / T) & \\Delta E \\ge 0 \\end{cases}' },
      { label: 'PSO velocity update', latex: 'v_i \\leftarrow w v_i + c_1 r_1 (p_i - x_i) + c_2 r_2 (g_{\\text{best}} - x_i)' },
      { label: 'Rastrigin landscape', latex: 'f(x,y) = 20 + (x^2 - 10\\cos 2\\pi x) + (y^2 - 10\\cos 2\\pi y)' },
      { label: 'Himmelblau landscape', latex: 'f(x,y) = (x^2 + y - 11)^2 + (x + y^2 - 7)^2' },
    ],
    complexity: [
      ['Hill Climbing', 'O(k · |N|)', 'O(1)', 'Steepest-descent baseline; halts at local minima or plateaus'],
      ['Simulated Annealing', 'O(maxIter)', 'O(1)', 'Escapes ridges early via temperature-scaled uphill jumps'],
      ['Genetic Algorithm', 'O(G · N · L)', 'O(N · L)', 'Tournament selection, elitism, crossover, and mutation'],
      ['PSO', 'O(T · N · D)', 'O(N · D)', 'Continuous swarm with inertia w=0.72, c₁=c₂=1.45'],
    ],
    presets: [
      { name: 'Rastrigin', purpose: 'Global minimum 0 at (0,0) surrounded by dozens of regular local traps — ideal for SA and PSO.' },
      { name: 'Himmelblau', purpose: 'Four equal global minima at value 0; different random seeds converge to different basins.' },
      { name: 'Ackley', purpose: 'Deep central funnel with a rippled outer plateau that challenges fixed-step Hill Climbing.' },
      { name: 'TSP (5–16 cities)', purpose: 'Minimizes closed Euclidean tour length using 2-opt segment reversals and Order Crossover (OX).' },
      { name: 'N-Queens (4–10)', purpose: 'Represents queens[col] = row (eliminating column conflicts by design) and minimizes attacking pairs.' },
    ],
    implementationNotes: [
      'Every run is seeded via Mulberry32 (createRng) so identical seeds produce bit-for-bit identical traces across runs.',
      'Simulated Annealing cools geometrically (T ← α·T) and scales jump radius with √(T / T₀) to transition smoothly from exploration to exploitation.',
      'Continuous GA uses linear blending crossover c = α·p₁ + (1−α)·p₂ with single-elite preservation so bestValue never worsens.',
      'TSP GA uses Order Crossover (OX) plus 2-opt mutation, guaranteeing every child stays a valid permutation of all cities.',
      'N-Queens checks row equality and diagonal equality (|rᵢ − rⱼ| = |i − j|); a known valid 4-queens layout yields 0 conflicts.',
    ],
    pseudocode: [
      { label: 'Hill Climbing', lines: OPT_PSEUDOCODE.HILL_CLIMBING },
      { label: 'Simulated Annealing', lines: OPT_PSEUDOCODE.SIMULATED_ANNEALING },
      { label: 'Genetic Algorithm', lines: OPT_PSEUDOCODE.GENETIC },
      { label: 'PSO', lines: OPT_PSEUDOCODE.PSO },
    ],
    limitation:
      'Local search and metaheuristics are anytime methods: they deliver strong approximate solutions quickly, but cannot mathematically prove global optimality in finite iterations.',
  },
  {
    id: 'csp',
    number: '03',
    title: 'Constraint Satisfaction Problems (CSP)',
    subtitle: 'Map colouring and 4×4 Sudoku with live domain pruning',
    labRoute: 'csp',
    labLabel: 'Open CSP Lab',
    objective:
      'Assign a value from each variable’s finite domain such that every binary inequality constraint (Xᵢ ≠ Xⱼ) is satisfied simultaneously with minimal backtracking.',
    formulas: [
      { label: 'Binary inequality constraint', latex: '\\forall (X_i, X_j) \\in E,\\; A[X_i] \\neq A[X_j]' },
      { label: 'Arc consistency (AC-3 revision)', latex: 'D(X_i) \\leftarrow D(X_i) \\setminus \\{v\\} \\quad \\text{if } \\nexists w \\in D(X_j) : (v, w) \\in C_{ij}' },
      { label: 'Minimum Remaining Values (MRV)', latex: 'X^* = \\arg\\min_{X \\notin A} |D(X)|' },
    ],
    complexity: [
      ['Backtracking', 'O(d^n)', 'O(n)', 'Assigns in fixed order; detects conflicts only after trying a value'],
      ['Forward Checking', 'O(d^n) pruned', 'O(n · d)', 'Deletes inconsistent values from immediate unassigned neighbors'],
      ['AC-3 + MAC', 'O(e · d^3) per pass', 'O(e + n · d)', 'Propagates singleton constraints transitively across a queue'],
    ],
    presets: [
      { name: 'Australia Map (3 colours)', purpose: '7 states, 9 borders. Shows how SA acts as a central constraint hub triggering pruning.' },
      { name: 'Pakistan Map (4 colours)', purpose: '7 regions (GB, KP, AJK, ICT, PB, BL, SD), 12 borders. Richer clique connectivity.' },
      { name: '4×4 Sudoku', purpose: '16 variables linked by row, column, and 2×2 box edges, seeded with 5 verified solvable clues.' },
    ],
    implementationNotes: [
      'Forward Checking and AC-3 both pair pruning with MRV variable selection to fail fast on tight variables.',
      'Plain Backtracking intentionally omits MRV and look-ahead so students can directly observe the extra backtracks prevented by pruning.',
      'When a domain shrinks to empty (domain wipe-out), the solver immediately triggers a backtrack step and rewinds domains cleanly via deep clones.',
      'AC-3 runs both as an initial preprocessing pass and after each assignment (Maintaining Arc Consistency, MAC).',
      'In 3D view, floating cubes above each node visualize live remaining domain values and vanish at the exact step they are pruned.',
    ],
    pseudocode: [
      { label: 'Backtracking', lines: CSP_PSEUDOCODE.BACKTRACKING },
      { label: 'Forward Checking', lines: CSP_PSEUDOCODE.FORWARD_CHECKING },
      { label: 'AC-3 + MAC', lines: CSP_PSEUDOCODE.AC3 },
    ],
    limitation:
      'In the worst case CSP solving remains NP-complete and exponential in variable count n, although constraint propagation slashes real search trees on structured puzzles.',
  },
  {
    id: 'neural',
    number: '04',
    title: 'Neural Network Lab Evaluation',
    subtitle: 'Pure TypeScript 2-layer MLP trained with Adam & BCE loss curves',
    labRoute: 'home',
    labLabel: 'Inspect Loss Curve on Overview',
    objective:
      'Evaluate how dataset difficulty, model capacity (hidden units), learning rate, L2 regularization, and noise shape training vs. validation loss curves — diagnosing healthy fit, overfitting, and underfitting without any black-box ML library.',
    formulas: [
      { label: 'Forward pass (2 → H tanh → 1 sigmoid)', latex: 'a^{(1)} = \\tanh(W^{(1)}x + b^{(1)}),\\quad \\hat{y} = \\sigma(W^{(2)}a^{(1)} + b^{(2)})' },
      { label: 'Binary Cross-Entropy (BCE) with L2', latex: 'L = -\\frac{1}{m}\\sum_{i=1}^{m}\\bigl[y_i\\log \\hat{y}_i + (1-y_i)\\log(1-\\hat{y}_i)\\bigr] + \\frac{\\lambda}{2}\\|W\\|_2^2' },
      { label: 'Adam bias-corrected update', latex: '\\hat{m}_t = \\frac{m_t}{1-\\beta_1^t},\\quad \\hat{v}_t = \\frac{v_t}{1-\\beta_2^t},\\quad \\theta_{t+1} = \\theta_t - \\eta\\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t}+\\varepsilon}' },
      { label: 'Tanh backprop gradient', latex: '\\delta^{(1)} = (\\delta^{(2)} W^{(2)}) \\odot \\bigl(1 - (a^{(1)})^2\\bigr)' },
    ],
    complexity: [
      ['Forward + Loss / epoch', 'O(N · H)', 'O(H)', 'Evaluated separately on 70% train and 30% validation splits'],
      ['Exact Backprop / epoch', 'O(N · H)', 'O(H)', 'Full-batch gradients over training split only (no val leakage)'],
      ['Adam Update / epoch', 'O(H)', 'O(H)', 'Maintains first/second moments (m, v) per weight and bias'],
      ['Dataset Generation', 'O(N)', 'O(N)', 'Deterministic Fisher-Yates shuffle before 70/30 split'],
    ],
    presets: [
      { name: 'Circle', purpose: 'Radially separable rings. Quickly drops below 0.25 loss; great for verifying convergence.' },
      { name: 'XOR', purpose: 'Classic non-linearly separable quadrants — requires hidden units H ≥ 2 with tanh activation.' },
      { name: 'Spiral', purpose: 'Intertwined classes where high H and low L2 visibly trigger overfitting (rising validation loss).' },
    ],
    implementationNotes: [
      'Weights use Xavier-scaled Gaussian initialization (√(2/(fanIn+fanOut))) via Box-Muller transform; biases start at 0.',
      'sigmoid(z) branches on the sign of z to prevent exp overflow, and predicted probabilities are clamped to [1e-7, 1−1e-7] before log().',
      'L2 weight decay (λ·W) penalizes weights only — biases remain unregularized to avoid forcing class-prior shift.',
      'Adam uses β₁ = 0.9, β₂ = 0.999, ε = 1e-8 so small epoch budgets (60–240) converge crisply in real time.',
      'Fit diagnostic rule: Underfitting if trainLoss > 0.45 and valLoss > 0.48; Overfitting if gap > 0.09 or final valLoss exceeds bestValLoss by > 0.05.',
    ],
    pseudocode: [{ label: 'MLP + Adam Trainer (neuralEval.ts)', lines: MLP_ADAM_PSEUDOCODE }],
    limitation:
      'Small synthetic 2D datasets (120 points) keep browser interactivity instantaneous but amplify variance in validation loss on noisy runs; changing the random seed demonstrates sensitivity to initialization and split sampling.',
  },
];

export const ARCHITECTURE_PILLARS = [
  {
    title: 'Pure Trace Engine (/src/algorithms)',
    detail:
      'All solvers are pure, deterministic TypeScript functions returning an immutable AlgorithmTrace (steps[], pseudocode[], metrics, meta). Zero black-box AI API calls power core logic.',
  },
  {
    title: 'Single-Source 2D & 3D Parity',
    detail:
      'Canvas/SVG 2D views and React Three Fiber 3D scenes never recompute search logic. Both subscribe to the exact same steps[stepIndex] snapshot alongside the Explain This Step panel.',
  },
  {
    title: 'React 19 WebGL Reliability',
    detail:
      '3D axis and node labels use native THREE.Sprite canvas textures (SpriteLabel3D) instead of DOM portals, preventing synchronous unmount errors, with graceful WebGL fallback to 2D.',
  },
  {
    title: 'Automated Verification (18 Tests)',
    detail:
      'Run npx tsx src/algorithms/__tests__/runTests.ts to verify heuristic admissibility, BFS/A* & UCS/A* optimal cost parity, SA determinism, valid TSP permutations, N-Queens, all 9 CSP combos, and MLP convergence.',
  },
];

export const KEYBOARD_SHORTCUTS = [
  { keys: 'Space', action: 'Play / pause step-by-step trace playback' },
  { keys: '← / →', action: 'Step backward / step forward one frame' },
  { keys: 'R', action: 'Reset active trace playback to step 0' },
  { keys: 'Ctrl + K / ⌘ + K', action: 'Open quick command palette to jump between labs or toggle theme' },
];

export const TEST_SUITE_SUMMARY = [
  { group: 'Search (4 tests)', checks: 'Heuristic admissibility, BFS = A* optimal cost on U-Trap, UCS = A* on Weighted Canyon, walled-off goal failure handling.' },
  { group: 'Optimization (4 tests)', checks: 'Benchmark global minima values, SA seed determinism, valid TSP permutations with monotonic best length, 4-Queens conflict validator.' },
  { group: 'CSP (9 tests)', checks: 'Valid constraint-free assignments across Australia Map, Pakistan Map, and 4×4 Sudoku for Backtracking, Forward Checking, and AC-3.' },
  { group: 'Neural Eval (1 test)', checks: 'Deterministic loss decrease and >75% validation accuracy for pure 2-layer MLP trained with Adam on Circle dataset.' },
];

export type VivaCategory = 'All' | 'Architecture' | 'Search' | 'Optimization' | 'CSP' | 'Neural Eval';

export interface VivaItem {
  id: number;
  category: Exclude<VivaCategory, 'All'>;
  rubricRef: string;
  question: string;
  answer: string;
  formula?: string;
  followUp: string;
  demoRoute?: RouteId;
  demoLabel?: string;
}

export const VIVA_ITEMS: VivaItem[] = [
  // Architecture & Testing
  {
    id: 1,
    category: 'Architecture',
    rubricRef: 'Criterion 5 · Pure Implementation',
    question: 'How do you prove the 2D and 3D views show the exact same algorithm run?',
    answer:
      'Every algorithm lives as a pure function inside /src/algorithms and returns an immutable AlgorithmTrace array of TraceStep snapshots. Neither the 2D Canvas/SVG view nor the 3D Three.js scene runs solver logic — both simply render steps[stepIndex]. That guarantees exact parity and instant scrubbing backward and forward.',
    followUp: 'What prevents random algorithms like Simulated Annealing from changing when you scrub? Every run is precomputed once using a seeded Mulberry32 PRNG (createRng).',
    demoRoute: 'search',
    demoLabel: 'Show in Search Lab',
  },
  {
    id: 2,
    category: 'Architecture',
    rubricRef: 'Criterion 7 · Visualization & UX',
    question: 'Why did you avoid DOM HTML portals inside the 3D scenes, and what happens if WebGL fails?',
    answer:
      'In React 19, HTML overlay portals inside Three.js unmount synchronously during route transitions and trigger removeChild race conditions. Rendering labels with native THREE.Sprite canvas textures (SpriteLabel3D) keeps everything inside the WebGL scene graph safely. Scene3DShell also catches WebGL errors and falls back cleanly to the 2D view.',
    followUp: 'How do you keep large 3D scenes smooth on software GPUs? We detect software renderers strictly to lower DPR/shadows while keeping full interactive geometry.',
    demoRoute: 'csp',
    demoLabel: 'Inspect 3D Scene',
  },
  {
    id: 3,
    category: 'Architecture',
    rubricRef: 'Criterion 5 & 8 · Correctness',
    question: 'How did you verify your algorithms are mathematically correct without relying on visual inspection alone?',
    answer:
      'We wrote an 18-test automated verification suite in /src/algorithms/__tests__/runTests.ts. It checks heuristic admissibility, BFS vs. A* and UCS vs. A* cost agreement, unreachable goals, benchmark global minima, SA seed determinism, valid TSP permutations, N-Queens conflict detection, all 9 CSP solver-problem combinations, and pure MLP training convergence.',
    followUp: 'What bug did your unit tests catch during development? An initial 4×4 Sudoku preset had an unsolvable column conflict, which the AC-3/Backtracking test caught immediately.',
  },

  // Search
  {
    id: 4,
    category: 'Search',
    rubricRef: 'Criterion 4 · Search',
    question: 'Why does A* guarantee optimality while Greedy Best-First does not?',
    answer:
      'Greedy expands solely by h(n) — the estimated remaining cost — and ignores the cost already spent g(n), so it dives into U-shaped traps or takes suboptimal detours. A* minimizes f(n) = g(n) + h(n). When h(n) is admissible (never overestimates) and consistent, the first time A* pops the goal it is guaranteed to have minimum total cost.',
    formula: 'f(n) = g(n) + h(n),\\quad 0 \\le h(n) \\le h^*(n)',
    followUp: 'What happens if you multiply h(n) by 2 (Weighted A*)? It expands fewer nodes and runs faster, but loses the strict optimality guarantee.',
    demoRoute: 'search',
    demoLabel: 'Test on U-Trap Barrier',
  },
  {
    id: 5,
    category: 'Search',
    rubricRef: 'Criterion 4 · Heuristics',
    question: 'When should you switch between Manhattan, Euclidean, and Chebyshev heuristics?',
    answer:
      'On 4-connected unit-cost grids, Manhattan distance is exact when unobstructed and admissible. If diagonal moves cost √2, Manhattan can overestimate (up to 2 vs. √2), so Euclidean distance is required for admissibility. For 8-connected unit-cost grids, Chebyshev distance (max of |Δr|, |Δc|) is tight and admissible.',
    formula: 'h_{\\text{cheb}} \\le h_{\\text{euc}} \\le h_{\\text{man}}',
    followUp: 'Which heuristic dominates the others on a 4-connected grid? Manhattan, because it is never smaller than Euclidean yet still never overestimates true cost.',
    demoRoute: 'search',
    demoLabel: 'Compare Heuristics',
  },
  {
    id: 6,
    category: 'Search',
    rubricRef: 'Criterion 4 · Search',
    question: 'Why does BFS return the wrong optimal cost on the Weighted Canyon preset while UCS and A* get it right?',
    answer:
      'BFS uses a FIFO queue ordered purely by hop depth d(n), so it blindly walks straight through high-cost mud cells (weight 5) because that route has fewer steps. UCS orders by cumulative path cost g(n), and A* orders by g(n)+h(n), so both detour cleanly around the canyon for lower total cost.',
    formula: 'g(v) = g(u) + c(u, v),\\quad c(u,v) \\ge 0',
    followUp: 'Does UCS stay optimal if negative edge weights exist? No — once a node is popped into closed, a later negative edge could reveal a cheaper path.',
    demoRoute: 'search',
    demoLabel: 'Open Weighted Canyon',
  },
  {
    id: 7,
    category: 'Search',
    rubricRef: 'Criterion 4 · Search',
    question: 'How does Bidirectional BFS cut down the explored search space mathematically?',
    answer:
      'A single breadth-first wave grows like b^d. Launching two simultaneous waves from start and goal stops when they meet around depth d/2, cutting work to roughly 2 · b^(d/2). On a grid with branching factor 4 and depth 10, that turns ~1 million expansions into roughly 2,000.',
    formula: '2 \\cdot b^{d/2} \\ll b^d',
    followUp: 'How do you reconstruct the final path once fronts meet at node n? Reverse-trace parentF from n back to start, then follow parentB from n forward to goal.',
    demoRoute: 'search',
    demoLabel: 'Try Spiral Chambers',
  },
  {
    id: 8,
    category: 'Search',
    rubricRef: 'Criterion 4 · Search',
    question: 'What is the practical trade-off between DFS and BFS?',
    answer:
      'DFS stores only the current path and its siblings — O(bm) linear memory — instead of BFS’s O(b^d) exponential queue. However, DFS does not guarantee the shortest path and can waste time descending long wrong corridors before finding a nearby goal.',
    followUp: 'How do you get DFS memory efficiency with BFS optimality? Iterative Deepening Depth-First Search (IDDFS).',
  },

  // Optimization
  {
    id: 9,
    category: 'Optimization',
    rubricRef: 'Criterion 4 · Optimization',
    question: 'How does Simulated Annealing escape a local minimum on the Rastrigin surface?',
    answer:
      'Hill Climbing rejects every move with ΔE ≥ 0, trapping it inside the first valley it enters. Simulated Annealing accepts uphill moves with Metropolis probability exp(−ΔE / T). Early high temperature T enables wide exploration jumps over ridges; geometric cooling T ← α·T shrinks both jump radius and uphill acceptance until it settles locally.',
    formula: 'P(\\text{accept}) = \\exp\\left(-\\frac{\\Delta E}{T}\\right)',
    followUp: 'What happens if α is too small (rapid cooling)? It quenches into a greedy Hill Climber and gets trapped. If too close to 1, convergence takes many more iterations.',
    demoRoute: 'optimization',
    demoLabel: 'Watch SA on Rastrigin',
  },
  {
    id: 10,
    category: 'Optimization',
    rubricRef: 'Criterion 4 · Optimization',
    question: 'Why does the Genetic Algorithm use elitism and Order Crossover (OX) on TSP?',
    answer:
      'Standard single-point crossover would duplicate some cities and drop others, producing invalid tours. Order Crossover copies a contiguous slice from parent 1 and fills remaining slots in parent 2’s order to guarantee a valid permutation. Elitism copies the best tour unchanged so bestValue can never degrade across generations.',
    formula: 'L(\\pi) = \\sum_{i=1}^{n} d(\\pi_i, \\pi_{i+1})',
    followUp: 'What mutation operator works best for TSP permutations? A 2-opt segment reversal, which uncrosses intersecting edges directly.',
    demoRoute: 'optimization',
    demoLabel: 'Run TSP Genetic Algo',
  },
  {
    id: 11,
    category: 'Optimization',
    rubricRef: 'Criterion 4 · Optimization',
    question: 'What roles do inertia w, cognitive c₁, and social c₂ play in Particle Swarm Optimization?',
    answer:
      'Inertia (w = 0.72) preserves momentum so particles glide past small bumps. The cognitive term c₁·r₁·(pᵢ − xᵢ) pulls each particle back toward its own personal best, promoting diverse exploration. The social term c₂·r₂·(g − xᵢ) draws the entire swarm toward the global best found so far.',
    formula: 'v_i(t+1) = 0.72 v_i + 1.45 r_1(p_i - x_i) + 1.45 r_2(g - x_i)',
    followUp: 'What happens if c₂ is much larger than c₁? Premature convergence: the swarm collapses rapidly onto the first good valley and ignores better basins.',
    demoRoute: 'optimization',
    demoLabel: 'View PSO Swarm Trails',
  },
  {
    id: 12,
    category: 'Optimization',
    rubricRef: 'Criterion 4 · Optimization',
    question: 'Why does our N-Queens representation store queens[col] = row instead of an N×N boolean matrix?',
    answer:
      'Because exactly one queen must occupy each column, indexing by column automatically enforces all column constraints and cuts the state space dramatically (from C(N², N) down to N^N). The heuristic only needs to count shared rows and diagonals: qᵢ = qⱼ or |qᵢ − qⱼ| = |i − j|.',
    formula: 'h(s) = |\\{(i,j) : q_i = q_j \\lor |q_i - q_j| = |i - j|\\}|',
    followUp: 'What stops Hill Climbing from solving every N-Queens board? Plateaus and local minima where no single-column move reduces conflicts; random restarts or SA fix that.',
    demoRoute: 'optimization',
    demoLabel: 'Try N-Queens',
  },

  // CSP
  {
    id: 13,
    category: 'CSP',
    rubricRef: 'Criterion 4 · CSP',
    question: 'What is the exact difference between Forward Checking and AC-3?',
    answer:
      'Forward Checking checks only edges immediately adjacent to the newly assigned variable and removes that value from unassigned neighbors. AC-3 propagates constraints transitively through a queue of directed arcs (Xᵢ, Xⱼ): whenever a domain shrinks to a singleton, all neighboring arcs are re-queued to catch cascading wipe-outs earlier.',
    formula: 'D(X_i) \\leftarrow D(X_i) \\setminus \\{v\\} \\quad \\text{if } \\nexists w \\in D(X_j) : v \\neq w',
    followUp: 'What is the worst-case runtime of AC-3 on a binary CSP? O(e · d³), where e is the number of edges and d is the maximum domain size.',
    demoRoute: 'csp',
    demoLabel: 'Compare FC vs AC-3',
  },
  {
    id: 14,
    category: 'CSP',
    rubricRef: 'Criterion 4 · CSP',
    question: 'Why does the Minimum Remaining Values (MRV) heuristic reduce backtracking?',
    answer:
      'MRV — the fail-first heuristic — always chooses the unassigned variable with the fewest legal values left in its domain. Picking the tightest variable surfaces dead ends near the top of the search tree, pruning massive invalid subtrees instead of discovering the contradiction deep down.',
    formula: 'X^* = \\arg\\min_{X \\notin A} |D(X)|',
    followUp: 'Which heuristic pairs nicely with MRV as a tie-breaker? Degree heuristic (pick the variable participating in the most constraints with unassigned neighbors).',
    demoRoute: 'csp',
    demoLabel: 'Watch Domain Cubes Shrink',
  },
  {
    id: 15,
    category: 'CSP',
    rubricRef: 'Criterion 4 · CSP',
    question: 'How is 4×4 Sudoku converted into the exact same binary graph as Australia Map Colouring?',
    answer:
      'Each of the 16 cells becomes a variable with domain {1, 2, 3, 4}, pre-seeded with the 5 given clues as singleton domains. We add an inequality edge (Xᵢ ≠ Xⱼ) between every pair of cells sharing the same row, column, or 2×2 box. The exact same Backtracking, Forward Checking, and AC-3 solvers then run unmodified.',
    followUp: 'Why is that separation useful? It proves CSP algorithms are problem-independent once modeled as variables, domains, and constraints.',
    demoRoute: 'csp',
    demoLabel: 'Solve 4×4 Sudoku',
  },

  // Neural Network Lab Evaluation
  {
    id: 16,
    category: 'Neural Eval',
    rubricRef: 'Criterion 8 · Model Evaluation',
    question: 'How do you read a training vs. validation loss curve to diagnose overfitting versus underfitting?',
    answer:
      'If both training and validation loss stay high (above ~0.45 / 0.48 here), the model is underfitting — it lacks capacity, epochs, or a suitable learning rate. If training loss drops low while validation loss rises or stays significantly higher (gap > 0.09, or rebounding > 0.05 above its minimum), the model is overfitting noise in the training split.',
    formula: '\\text{gap} = L_{\\text{val}} - L_{\\text{train}}',
    followUp: 'Where would you stop training on an overfitting run? At bestEpoch — the epoch where validation loss hit its lowest point (early stopping).',
    demoRoute: 'home',
    demoLabel: 'Open Loss Curve',
  },
  {
    id: 17,
    category: 'Neural Eval',
    rubricRef: 'Criterion 8 · Optimization in DL',
    question: 'Why did you use the Adam optimizer instead of vanilla full-batch SGD in the neural loss curve demo?',
    answer:
      'Plain full-batch gradient descent moves slowly across curved non-linear losses like Spiral and XOR unless carefully tuned. Adam keeps exponentially decaying averages of both the gradient (momentum mₜ) and squared gradient (adaptive scale vₜ) with bias correction, delivering crisp, stable convergence inside interactive epoch budgets (60–240 epochs).',
    formula: '\\theta_{t+1} = \\theta_t - \\eta\\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\varepsilon}',
    followUp: 'Why is bias correction (1 − β₁ᵗ) needed at early epochs? Because m and v start at 0, so without dividing out the decay factor early updates would be biased toward zero.',
    demoRoute: 'home',
    demoLabel: 'Adjust Learning Rate η',
  },
  {
    id: 18,
    category: 'Neural Eval',
    rubricRef: 'Criterion 8 · Regularization',
    question: 'How does L2 regularization reduce overfitting, and why do you skip decaying bias terms?',
    answer:
      'L2 weight decay adds (λ/2)‖W‖₂² to the loss, which adds λ·W to each weight gradient. That discourages extreme weights that carve overly wiggly decision boundaries around noisy points. Biases are not decayed because they only shift activation thresholds and class priors without increasing boundary curvature.',
    formula: '\\frac{\\partial L_{\\text{reg}}}{\\partial W} = \\frac{\\partial L_{\\text{BCE}}}{\\partial W} + \\lambda W',
    followUp: 'What happens if λ is pushed too high? Both training and validation losses flatten high — the model shifts from overfitting into underfitting.',
    demoRoute: 'home',
    demoLabel: 'Test L2 λ Slider',
  },
  {
    id: 19,
    category: 'Neural Eval',
    rubricRef: 'Criterion 5 · Numerical Stability',
    question: 'How do you keep Binary Cross-Entropy and sigmoid numerically stable in pure JavaScript?',
    answer:
      'For sigmoid(z), computing exp(−z) overflows when z is strongly negative, so we branch: use 1/(1+e⁻ᶻ) for z ≥ 0 and eᶻ/(1+eᶻ) for z < 0. Before taking log(p) or log(1−p) inside BCE, we clamp predicted probabilities to [1e−7, 1−1e−7] so the loss never produces NaN or Infinity.',
    formula: 'L_{\\text{BCE}} = -\\bigl[y\\log p + (1-y)\\log(1-p)\\bigr]',
    followUp: 'Why is the output layer gradient simply p − y? The derivative of sigmoid cancels the denominator of the BCE derivative cleanly.',
  },
  {
    id: 20,
    category: 'Neural Eval',
    rubricRef: 'Criterion 8 · Validation Integrity',
    question: 'Why must the validation split never touch the gradient accumulator during training?',
    answer:
      'If validation points enter backpropagation, the weights memorize them and validation loss becomes an overly optimistic copy of training loss — hiding overfitting completely. We perform a deterministic Fisher-Yates shuffle, split 70% train / 30% validation once, and only compute evaluation metrics (no gradients) on the validation slice.',
    followUp: 'Why shuffle before slicing? Because datasets like Spiral and Circle generate class labels in alternating or ordered patterns; unshuffled splits would distort class balance.',
    demoRoute: 'home',
    demoLabel: 'Try New Seed',
  },
];
