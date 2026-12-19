/**
 * Shared Trace Engine types used by every pure algorithm module in /src/algorithms.
 * Both 2D (Canvas/SVG) and 3D (React Three Fiber / Three.js) views replay the exact
 * same immutable TraceStep array produced by a pure TypeScript algorithm run.
 */

export interface TraceVariable {
  name: string;
  value: string;
}

export interface StepExplanation {
  title: string;
  summary: string;
  formulaLatex: string;
  variables: TraceVariable[];
  codeLine?: number;
  highlightTag?: 'explore' | 'frontier' | 'prune' | 'backtrack' | 'improve' | 'accept' | 'reject' | 'complete' | 'fail';
}

export interface TraceStep<TState> {
  index: number;
  state: TState;
  explanation: StepExplanation;
  /** Optional world-space focus point [x, y, z] for smooth 3D camera fly-to. */
  focusTarget?: [number, number, number];
}

export interface TraceMetrics {
  steps: number;
  runtimeMs: number;
  [key: string]: number | string | boolean;
}

export interface AlgorithmTrace<TState, TMeta = Record<string, unknown>> {
  algorithmId: string;
  algorithmName: string;
  steps: TraceStep<TState>[];
  metrics: TraceMetrics;
  meta: TMeta;
  pseudocode: string[];
}

/**
 * Deterministic Mulberry32 PRNG so stochastic algorithms (Simulated Annealing,
 * Genetic Algorithm, PSO) are 100% reproducible for tests and viva demos.
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compute elapsed milliseconds safely in both browser and Node.js environments.
 */
export function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function round(val: number, digits = 2): number {
  const factor = Math.pow(10, digits);
  return Math.round(val * factor) / factor;
}
