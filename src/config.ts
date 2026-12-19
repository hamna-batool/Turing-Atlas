export const APP_CONFIG = {
  TITLE: 'Turing Atlas',
  COURSE_CODE: 'CS 205',
  COURSE_NAME: 'Artificial Intelligence',
  PROGRAM: 'BS AI, Semester III',
  COMPETITION: 'CASPAM Competition',
  STORAGE_KEY: 'turing_atlas_state_v1',
  NEURAL_EVAL_URL: 'https://neural-network-observatory-1.vercel.app',
  NEURAL_EVAL_LABEL: 'Neural Network Lab Evaluation',
} as const;

export type RouteId =
  | 'home'
  | 'search'
  | 'optimization'
  | 'csp'
  | 'learn'
  | 'maths'
  | 'kr'
  | 'ml'
  | 'neural'
  | 'games'
  | 'rl'
  | 'benchmarks'
  | 'applications'
  | 'docs'
  | 'viva'
  | 'about';

export interface NavItem {
  id: RouteId;
  label: string;
  group: 'Core Labs' | 'Active Phases' | 'Planned Phases' | 'Reference';
  phase: 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';
  ready: boolean;
  description: string;
  rubricMarks: number;
  shortcut?: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Overview',
    group: 'Core Labs',
    phase: 'a',
    ready: true,
    description: 'Interactive laboratory hub, rubric coverage, and live 3D neural preview.',
    rubricMarks: 0,
    shortcut: 'G H',
  },
  {
    id: 'search',
    label: 'Search Lab',
    group: 'Active Phases',
    phase: 'b',
    ready: true,
    description: 'BFS, DFS, UCS, Greedy, A*, and Bidirectional search in 2D and 3D.',
    rubricMarks: 10,
    shortcut: 'G S',
  },
  {
    id: 'optimization',
    label: 'Optimization Lab',
    group: 'Active Phases',
    phase: 'b',
    ready: true,
    description: 'Hill Climbing, Simulated Annealing, GA, and PSO on 3D landscapes, TSP, and N-Queens.',
    rubricMarks: 10,
    shortcut: 'G O',
  },
  {
    id: 'csp',
    label: 'CSP Lab',
    group: 'Active Phases',
    phase: 'b',
    ready: true,
    description: 'Backtracking, Forward Checking, and AC-3 on map colouring and Sudoku in 2D and 3D.',
    rubricMarks: 10,
    shortcut: 'G C',
  },
  {
    id: 'kr',
    label: 'KR & Logic Lab',
    group: 'Active Phases',
    phase: 'c',
    ready: true,
    description: 'Propositional logic, truth tables, CNF, resolution refutation proofs, and forward/backward chaining.',
    rubricMarks: 10,
    shortcut: 'G L',
  },
  {
    id: 'maths',
    label: 'Maths & Logic',
    group: 'Planned Phases',
    phase: 'c',
    ready: false,
    description: 'Gradient descent, dot product, matrix cube, activations, Bayes tree, and truth tables.',
    rubricMarks: 10,
  },
  {
    id: 'ml',
    label: 'Machine Learning',
    group: 'Planned Phases',
    phase: 'd',
    ready: false,
    description: 'Linear/logistic regression, k-NN, k-Means, decision trees, Naive Bayes, and perceptron.',
    rubricMarks: 10,
  },
  {
    id: 'neural',
    label: 'Neural Playground',
    group: 'Planned Phases',
    phase: 'd',
    ready: false,
    description: 'Layer-by-layer forward/backprop pulses and 3D decision boundary surface.',
    rubricMarks: 10,
  },
  {
    id: 'games',
    label: 'Game Studio',
    group: 'Planned Phases',
    phase: 'e',
    ready: false,
    description: 'Minimax, Alpha-Beta pruning, and MCTS on 3D game trees and boards.',
    rubricMarks: 10,
  },
  {
    id: 'rl',
    label: 'RL Grid World',
    group: 'Planned Phases',
    phase: 'e',
    ready: false,
    description: 'Q-learning with 3D value bars, adjustable epsilon, and policy arrows.',
    rubricMarks: 10,
  },
  {
    id: 'benchmarks',
    label: 'Benchmark Arena',
    group: 'Planned Phases',
    phase: 'f',
    ready: false,
    description: 'Parallel algorithm races, ROC, confusion matrices, sweeps, and CSV/PNG export.',
    rubricMarks: 10,
  },
  {
    id: 'applications',
    label: 'Applications',
    group: 'Planned Phases',
    phase: 'f',
    ready: false,
    description: 'Route navigation, spam classifier, disease expert system, and recommender.',
    rubricMarks: 5,
  },
  {
    id: 'learn',
    label: 'Learn Hub',
    group: 'Planned Phases',
    phase: 'h',
    ready: false,
    description: 'CS 205 topic explainers, glossary, and 5-question quizzes.',
    rubricMarks: 10,
  },
  {
    id: 'docs',
    label: 'Documentation',
    group: 'Reference',
    phase: 'h',
    ready: true,
    description: 'Architecture, equations, synced pseudocode, complexity tables, presets, and limits.',
    rubricMarks: 5,
  },
  {
    id: 'viva',
    label: 'Viva Prep',
    group: 'Reference',
    phase: 'h',
    ready: true,
    description: '20 defense questions with formulas, follow-ups, quiz mode, and live lab links.',
    rubricMarks: 5,
  },
  {
    id: 'about',
    label: 'Rubric Matrix',
    group: 'Reference',
    phase: 'a',
    ready: true,
    description: 'Architecture overview and 100-mark CASPAM rubric coverage tracker.',
    rubricMarks: 5,
  },
];

export interface RubricCriterion {
  id: number;
  title: string;
  marks: number;
  phase: string;
  status: 'Implemented' | 'In Progress' | 'Scheduled';
  evidence: string;
}

export const RUBRIC_CRITERIA: RubricCriterion[] = [
  { id: 1, title: 'Course Content & Concepts', marks: 10, phase: 'h', status: 'Scheduled', evidence: 'Learn hub, glossary, and 5-question quizzes per topic.' },
  { id: 2, title: 'Maths & Logic Foundations', marks: 10, phase: 'c', status: 'Scheduled', evidence: 'Live KaTeX formulas, 3D loss surface, dot product, truth tables.' },
  { id: 3, title: 'KR & Reasoning', marks: 10, phase: 'c', status: 'Implemented', evidence: 'Propositional logic parser, truth tables, CNF pipeline, resolution refutation, forward & backward chaining in 2D/3D.' },
  { id: 4, title: 'Search & Optimization', marks: 10, phase: 'b', status: 'Implemented', evidence: 'Grid search (6 algorithms), landscape/TSP/N-Queens optimization (4 algorithms), CSP (3 solvers).' },
  { id: 5, title: 'AI Algorithm Implementation', marks: 10, phase: 'b–d', status: 'In Progress', evidence: 'Pure TypeScript trace functions in /src/algorithms with synced pseudocode and unit tests.' },
  { id: 6, title: 'Interactive Labs', marks: 10, phase: 'b–e', status: 'In Progress', evidence: 'Editable grids, parameters, Playback controls, 2D/3D toggles across active labs.' },
  { id: 7, title: 'Visualization & Animation', marks: 10, phase: 'a–g', status: 'In Progress', evidence: 'Instanced 3D towers, landscapes, tubes, domain cubes, Framer Motion, WebGL fallback.' },
  { id: 8, title: 'Experimentation & Evaluation', marks: 10, phase: 'f', status: 'In Progress', evidence: 'Live search metrics, convergence curves, interactive Recharts MLP loss curve; Arena scheduled.' },
  { id: 9, title: 'Real-World Applications', marks: 5, phase: 'f', status: 'Scheduled', evidence: 'Route navigation, spam/sentiment, diagnosis, and recommender demos.' },
  { id: 10, title: 'Design & UX', marks: 5, phase: 'a', status: 'Implemented', evidence: 'Sidebar, Ctrl+K palette, breadcrumbs, dual theme, shortcuts, localStorage state.' },
  { id: 11, title: 'Originality', marks: 5, phase: 'g', status: 'In Progress', evidence: 'Persistent Explain-This-Step panel with live formulas and variable snapshots.' },
  { id: 12, title: 'Documentation, Presentation & Viva', marks: 5, phase: 'a, h', status: 'Implemented', evidence: 'Full Search/Opt/CSP/Neural docs with synced pseudocode, 20-item Viva Prep + quiz mode, and rubric matrix.' },
];
