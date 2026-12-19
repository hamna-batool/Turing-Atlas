import React, { Suspense } from 'react';
import { APP_CONFIG, NavItem, RouteId, RUBRIC_CRITERIA } from '../config';
import { MathTex } from '../components/MathTex';
import { Scene3DShell } from '../components/Scene3DShell';
import { ArrowRight } from 'lucide-react';

const ModuleScene3D = React.lazy(() => import('../components/ModuleScenes3D'));

export function DocsPage() {
  const sections = [
    {
      title: '1. Uninformed & Informed Search',
      objective: 'Find a valid, and when guaranteed, minimum-cost path from a start state to a goal state across a weighted grid.',
      formula: 'f(n) = g(n) + h(n)',
      complexity: [
        ['BFS', 'O(b^d)', 'O(b^d)', 'Complete; optimal for unit step costs'],
        ['DFS', 'O(b^m)', 'O(bm)', 'Not optimal; low memory footprint'],
        ['UCS', 'O(b^{1+⌊C*/ε⌋})', 'O(b^{1+⌊C*/ε⌋})', 'Complete & optimal for non-negative costs'],
        ['Greedy Best-First', 'O(b^m)', 'O(b^m)', 'Fast guided search; not guaranteed optimal'],
        ['A* Search', 'O(b^d) worst case', 'O(b^d)', 'Optimal with admissible & consistent h(n)'],
        ['Bidirectional BFS', 'O(b^{d/2})', 'O(b^{d/2})', 'Meets midway; dramatic area reduction'],
      ],
      limitation: 'Graph search memory grows exponentially in worst case; A* optimality breaks if h(n) overestimates true remaining cost.',
    },
    {
      title: '2. Local & Population Optimization',
      objective: 'Minimize an objective cost function f(x) over continuous surfaces or discrete combinatorial spaces (TSP, N-Queens).',
      formula: 'P(\\text{accept}) = \\exp\\left(-\\frac{\\Delta E}{T}\\right)',
      complexity: [
        ['Hill Climbing', 'O(k · |N|)', 'O(1)', 'Fast, gets trapped in local minima & plateaus'],
        ['Simulated Annealing', 'O(maxIter)', 'O(1)', 'Escapes local optima via shrinking Metropolis jumps'],
        ['Genetic Algorithm', 'O(G · N · L)', 'O(N · L)', 'Maintains diverse candidate pool via crossover'],
        ['PSO', 'O(T · N · D)', 'O(N · D)', 'Continuous velocity attraction to pBest and gBest'],
      ],
      limitation: 'Metaheuristics provide strong anytime solutions without guaranteeing global optimality in finite iterations.',
    },
    {
      title: '3. Constraint Satisfaction Problems (CSP)',
      objective: 'Assign values from finite domains to all variables such that every binary inequality constraint is satisfied.',
      formula: 'D(X_i) \\leftarrow D(X_i) \\setminus \\{v\\} \\quad \\text{if } \\nexists w \\in D(X_j) : (v, w) \\in C_{ij}',
      complexity: [
        ['Backtracking', 'O(d^n)', 'O(n)', 'Detects conflicts only after assignment'],
        ['Forward Checking', 'O(d^n) pruned', 'O(n · d)', 'Eliminates inconsistent neighbor values early'],
        ['AC-3 + MAC', 'O(e · d^3) per pass', 'O(e + n · d)', 'Propagates arc consistency across the constraint graph'],
      ],
      limitation: 'Worst-case complexity remains exponential for general CSPs, though pruning shrinks real branching dramatically.',
    },
  ];

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Algorithm Documentation</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Reference theory, key equations, complexity bounds, and limitations for the implemented Phase (b) laboratories.
        </p>
      </div>

      {sections.map((sec) => (
        <section
          key={sec.title}
          className="p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-4"
        >
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{sec.title}</h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{sec.objective}</p>
          <div className="px-4 py-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
            <MathTex latex={sec.formula} block className="text-sm" />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Algorithm</th>
                  <th className="py-2 px-3 font-medium">Time</th>
                  <th className="py-2 px-3 font-medium">Space</th>
                  <th className="py-2 pl-3 font-medium">Property</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {sec.complexity.map(([name, time, space, note]) => (
                  <tr key={name}>
                    <td className="py-2 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{name}</td>
                    <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{time}</td>
                    <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">{space}</td>
                    <td className="py-2 pl-3 text-slate-600 dark:text-slate-400">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            <strong className="text-slate-700 dark:text-slate-200">Limitation: </strong>
            {sec.limitation}
          </p>
        </section>
      ))}
    </div>
  );
}

export function VivaPage() {
  const qa = [
    {
      q: 'Why does A* guarantee optimality while Greedy Best-First does not?',
      a: 'Greedy expands solely by h(n) (estimated remaining cost) and ignores path cost g(n), so it can run into U-shaped traps or longer detours. A* minimizes f(n) = g(n) + h(n). When h(n) is admissible (never overestimates) and consistent, the first time A* pops the goal it is guaranteed to have minimum total cost.',
    },
    {
      q: 'When should you switch from Manhattan to Euclidean or Chebyshev heuristics?',
      a: 'On 4-connected grids with unit cost, Manhattan distance is exact when unobstructed and admissible. When diagonal movement costs √2, Euclidean distance stays admissible while Manhattan would overestimate. For 8-connected unit-cost grids, Chebyshev distance (max of |Δr|, |Δc|) is tight and admissible.',
    },
    {
      q: 'How does Simulated Annealing escape a local minimum on the Rastrigin surface?',
      a: 'When a candidate move increases cost (ΔE > 0), Hill Climbing rejects it unconditionally. Simulated Annealing accepts uphill moves with Metropolis probability exp(-ΔE / T). Early high temperature T enables broad jumps across ridges; gradual cooling T ← α·T transitions into fine exploitation.',
    },
    {
      q: 'What is the difference between Forward Checking and AC-3 in the CSP Lab?',
      a: 'Forward Checking only checks arcs immediately connected to the just-assigned variable and removes that value from unassigned neighbors. AC-3 propagates arc consistency transitively across the queue: whenever a domain shrinks (e.g., becomes a singleton), all neighboring arcs are re-queued to catch cascaded wipe-outs earlier.',
    },
    {
      q: 'How do you prove the 2D and 3D views show the exact same algorithm run?',
      a: 'All algorithms live as pure functions in /src/algorithms and return an immutable AlgorithmTrace array of TraceStep snapshots. Neither view computes search logic independently; both simply render steps[stepIndex].',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Viva Preparation Guide</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Direct, defensible answers connecting CS 205 theory to the live traces inside {APP_CONFIG.TITLE}.
        </p>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
        {qa.map((item, i) => (
          <div key={i} className="p-5 space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {i + 1}. {item.q}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RubricAboutPage() {
  const total = RUBRIC_CRITERIA.reduce((s, r) => s + r.marks, 0);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Architecture &amp; Rubric Matrix</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {APP_CONFIG.COMPETITION} · {APP_CONFIG.COURSE_CODE} ({total} total marks). Phases (a) and (b) are implemented and tested; phases (c)–(h) are cleanly scheduled.
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-slate-50 dark:bg-[#0D121D] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-4 font-medium">#</th>
              <th className="py-2.5 px-3 font-medium">Criterion</th>
              <th className="py-2.5 px-3 font-medium text-right">Marks</th>
              <th className="py-2.5 px-3 font-medium">Phase</th>
              <th className="py-2.5 px-3 font-medium">Status</th>
              <th className="py-2.5 px-4 font-medium">Evidence / Plan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {RUBRIC_CRITERIA.map((r) => (
              <tr key={r.id} className="text-slate-700 dark:text-slate-300">
                <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500">{r.id}</td>
                <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">{r.title}</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.marks}</td>
                <td className="py-2.5 px-3 font-mono text-slate-500">({r.phase})</td>
                <td className="py-2.5 px-3 font-medium whitespace-nowrap">
                  <span
                    className={
                      r.status === 'Implemented'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : r.status === 'In Progress'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    {r.status}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{r.evidence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface ModulePreviewMeta {
  formula: string;
  camera: [number, number, number];
  caption: string;
  topics: Array<{ title: string; detail: string }>;
}

const MODULE_PREVIEWS: Partial<Record<RouteId, ModulePreviewMeta>> = {
  kr: {
    formula: 'CF(H, E_1 \\land E_2) = CF(H, E_1) + CF(H, E_2)\\cdot(1 - CF(H, E_1))',
    camera: [0, 1.8, 9.2],
    caption: 'Live 3D forward-chaining graph: pulses propagate from facts through rules to derived hypotheses.',
    topics: [
      { title: 'Rule-Based Engine', detail: 'Editable fact/rule base with forward and backward chaining traces.' },
      { title: 'Certainty Factors', detail: 'MYCIN-style expert system with Why? and How? explanation trees.' },
      { title: 'Resolution & Bayes Nets', detail: 'Refutation prover and probabilistic node size/colour updates.' },
    ],
  },
  maths: {
    formula: 'w_{t+1} = w_t - \\eta \\nabla L(w_t)',
    camera: [6.8, 5.6, 6.8],
    caption: '3D convex loss bowl showing gradient-descent convergence toward the global minimum.',
    topics: [
      { title: 'Loss & Gradient Field', detail: 'Interactive learning-rate slider with live tangent gradient vector.' },
      { title: 'Linear Algebra & Activations', detail: '3D dot-product projection, matrix cube, and sigmoid/ReLU/tanh plots.' },
      { title: 'Propositional Logic', detail: 'Dynamic truth-table generator and live KaTeX formula updates.' },
    ],
  },
  ml: {
    formula: '\\mu_k = \\frac{1}{|C_k|} \\sum_{x_i \\in C_k} x_i',
    camera: [6.5, 4.2, 6.8],
    caption: '3D k-Means clusters converging around moving centroids with a translucent separating plane.',
    topics: [
      { title: 'Supervised Classifiers', detail: 'Linear/logistic regression, k-NN radius sphere, Naive Bayes, perceptron.' },
      { title: 'Unsupervised Clustering', detail: 'k-Means step trace with centroid drift and inertia curve.' },
      { title: 'Decision Trees', detail: 'Entropy & information gain splits rendered as translucent 3D planes.' },
    ],
  },
  neural: {
    formula: 'a^{(l)} = \\sigma\\left(W^{(l)} a^{(l-1)} + b^{(l)}\\right)',
    camera: [0, 1.4, 11.2],
    caption: '3D layered neural network with depth planes, weighted edges, and instanced forward signal pulses.',
    topics: [
      { title: 'Interactive Architecture', detail: 'Configure layers, neurons, activations, learning rate, and regularization.' },
      { title: 'Live Forward & Backprop', detail: 'Inspect real activations, gradients, and weight updates per step.' },
      { title: 'Decision Boundary Surface', detail: 'Spiral, XOR, circle, and custom datasets with morphing loss trail.' },
    ],
  },
  games: {
    formula: 'V(s) = \\max_{a} \\min_{a\'} V(T(s, a, a\'))',
    camera: [0, 1.2, 8.6],
    caption: '3D Minimax tree where α-β pruned branches fade while the optimal winning line glows emerald.',
    topics: [
      { title: 'Minimax & Alpha-Beta', detail: 'Visualizes cutoffs when β ≤ α with difficulty presets.' },
      { title: 'Monte Carlo Tree Search', detail: 'UCB1 selection, expansion, simulation, and backpropagation counts.' },
      { title: '3D Board Play', detail: 'Playable Tic-Tac-Toe / Connect-4 paired with live game-tree viewer.' },
    ],
  },
  rl: {
    formula: 'Q(s,a) \\leftarrow Q(s,a) + \\alpha\\bigl[r + \\gamma \\max_{a\'} Q(s\',a\') - Q(s,a)\\bigr]',
    camera: [6.4, 6.2, 6.8],
    caption: '3D Q-learning grid world: bar heights represent learned state value as the agent tracks the optimal policy.',
    topics: [
      { title: 'Tabular Q-Learning', detail: 'Adjustable ε-greedy exploration, learning rate α, and discount γ.' },
      { title: 'Live Policy Field', detail: 'Directional policy arrows update immediately as rewards propagate.' },
      { title: 'Episode Rewards', detail: 'Track convergence speed, traps avoided, and cumulative return.' },
    ],
  },
  benchmarks: {
    formula: '\\text{F}_1 = \\frac{2 \\cdot \\text{Precision} \\cdot \\text{Recall}}{\\text{Precision} + \\text{Recall}}',
    camera: [0, 3.0, 8.2],
    caption: 'Live 3D bar comparison generated directly from our Search engine running on the U-Trap Barrier preset.',
    topics: [
      { title: 'Parallel Algorithm Races', detail: 'Compare nodes expanded, path cost, memory, and runtime side by side.' },
      { title: 'Model Evaluation', detail: 'Confusion matrix, ROC curve, precision/recall/F1, and learning curves.' },
      { title: 'Export & Sweeps', detail: 'Hyperparameter sweep runner with CSV and PNG chart downloads.' },
    ],
  },
  applications: {
    formula: 'd(s, v) = \\min_{(u,v) \\in E} \\bigl(d(s, u) + w(u, v)\\bigr)',
    camera: [6.4, 5.4, 6.4],
    caption: '3D city route map with weighted roads and an animated vehicle gliding along the shortest path.',
    topics: [
      { title: 'Route Navigation', detail: 'Weighted urban graph solving traffic-aware Dijkstra & A* routes.' },
      { title: 'Spam & Sentiment Classifier', detail: 'Naive Bayes token scoring with explainable word weights.' },
      { title: 'Diagnosis & Recommender', detail: 'Expert system triage plus collaborative-filtering matrix demo.' },
    ],
  },
  learn: {
    formula: '\\text{Agent} = \\langle P,\\; E,\\; A,\\; S \\rangle',
    camera: [0, 1.4, 7.6],
    caption: 'Orbital CS 205 curriculum preview spanning agents, search, logic, reasoning, ML, and games.',
    topics: [
      { title: 'Core Topic Explainers', detail: 'Concise visual summaries for every BS AI Semester III unit.' },
      { title: 'Interactive Glossary', detail: 'Instant definitions linked directly to working algorithms.' },
      { title: 'Self-Check Quizzes', detail: '5-question quizzes per topic with persistent score tracking.' },
    ],
  },
};

export function PlannedPhasePage({
  item,
  isDark,
  onNavigate,
}: {
  item: NavItem;
  isDark: boolean;
  onNavigate: (route: RouteId) => void;
}) {
  const preview = MODULE_PREVIEWS[item.id] ?? MODULE_PREVIEWS.learn!;

  return (
    <div className="space-y-6">
      {/* Balanced Two-Column Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 flex flex-col justify-between p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-5">
          <div className="space-y-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Phase ({item.phase}) · {item.rubricMarks} rubric marks · Interactive 3D preview
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {item.label}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {item.description}
            </p>
            <div className="px-3.5 py-2.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <MathTex latex={preview.formula} block className="text-xs" />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Full step-by-step interactive solver for this module ships in Phase ({item.phase}). Explore the live Phase (b) laboratories while previewing its 3D model:
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('search')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
              >
                Open Search Lab
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('optimization')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Optimization Lab
              </button>
              <button
                type="button"
                onClick={() => onNavigate('csp')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                CSP Lab
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-2">
          <div className="h-[360px] lg:h-[400px] w-full">
            <Scene3DShell
              isDark={isDark}
              defaultPosition={preview.camera}
              defaultTarget={[0, 0, 0]}
            >
              <Suspense fallback={null}>
                <ModuleScene3D routeId={item.id} isDark={isDark} />
              </Suspense>
            </Scene3DShell>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 px-1">
            {preview.caption}
          </p>
        </div>
      </section>

      {/* Structured 3-Column Module Scope */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {preview.topics.map((t, i) => (
          <div
            key={t.title}
            className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-1.5"
          >
            <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
              0{i + 1}
            </div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.title}
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.detail}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
