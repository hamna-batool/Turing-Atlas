import { AlgorithmTrace, clamp, createRng, nowMs, round, TraceStep } from './trace';

export type OptProblemId = 'landscape' | 'tsp' | 'nqueens';
export type OptAlgorithmId = 'HILL_CLIMBING' | 'SIMULATED_ANNEALING' | 'GENETIC' | 'PSO';
export type LandscapeId = 'himmelblau' | 'rastrigin' | 'ackley' | 'peaks';

export interface OptPoint {
  x: number;
  y: number;
  z: number; // height / fitness value (we minimize cost / loss)
  vx?: number;
  vy?: number;
}

export interface City {
  id: number;
  label: string;
  x: number;
  z: number;
}

export interface OptConfig {
  problem: OptProblemId;
  algorithm: OptAlgorithmId;
  landscape: LandscapeId;
  seed: number;
  iterations: number;
  /** Initial temperature for Simulated Annealing */
  initialTemp: number;
  /** Cooling factor per step (0.85 - 0.99) */
  coolingRate: number;
  /** Population size for GA / swarm size for PSO */
  populationSize: number;
  /** Mutation rate for GA */
  mutationRate: number;
  /** Step size for Hill Climbing / SA */
  stepSize: number;
  /** TSP city count */
  cityCount: number;
  /** Board size for N-Queens */
  nQueens: number;
}

export interface OptStepState {
  problem: OptProblemId;
  iteration: number;
  /** Primary current solution point (landscape). */
  current?: OptPoint;
  best?: OptPoint;
  /** Population or swarm points with optional velocity vectors. */
  particles: OptPoint[];
  /** Previous particle positions for velocity trails. */
  trails: Array<Array<{ x: number; y: number; z: number }>>;
  /** Historical path of primary candidate. */
  path: OptPoint[];
  temperature: number;
  /** TSP tour indices and distance */
  tour?: number[];
  bestTour?: number[];
  cities?: City[];
  /** N-Queens board: queens[col] = row */
  queens?: number[];
  bestQueens?: number[];
  /** Objective value at this step */
  currentValue: number;
  bestValue: number;
  /** Full convergence curve up to this step */
  history: Array<{ step: number; current: number; best: number; temp?: number }>;
  accepted?: boolean;
  done: boolean;
}

export interface OptMeta {
  problem: OptProblemId;
  landscape: LandscapeId;
  domainMin: number;
  domainMax: number;
  zMin: number;
  zMax: number;
  objectiveLabel: string;
}

export const OPT_ALGO_LABELS: Record<OptAlgorithmId, string> = {
  HILL_CLIMBING: 'Hill Climbing',
  SIMULATED_ANNEALING: 'Simulated Annealing',
  GENETIC: 'Genetic Algorithm',
  PSO: 'Particle Swarm (PSO)',
};

export const LANDSCAPE_INFO: Record<LandscapeId, { name: string; domain: [number, number]; formula: string; globalMinNote: string }> = {
  rastrigin: {
    name: 'Rastrigin',
    domain: [-3.5, 3.5],
    formula: 'f(x,y) = 20 + (x^2 - 10\\cos 2\\pi x) + (y^2 - 10\\cos 2\\pi y)',
    globalMinNote: 'Global min 0 at (0, 0) surrounded by many local minima.',
  },
  himmelblau: {
    name: 'Himmelblau',
    domain: [-4.5, 4.5],
    formula: 'f(x,y) = (x^2 + y - 11)^2 + (x + y^2 - 7)^2',
    globalMinNote: 'Four equal global minima at value 0.',
  },
  ackley: {
    name: 'Ackley',
    domain: [-4, 4],
    formula: 'f(x,y) = -20e^{-0.2\\sqrt{0.5(x^2+y^2)}} - e^{0.5(\\cos 2\\pi x + \\cos 2\\pi y)} + e + 20',
    globalMinNote: 'Deep central funnel at (0, 0) with a flat rippled outer plateau.',
  },
  peaks: {
    name: 'Dual Basin',
    domain: [-3, 3],
    formula: 'f(x,y) = 3(1-x)^2 e^{-x^2-(y+1)^2} - 10(\\frac{x}{5}-x^3-y^5)e^{-x^2-y^2} - \\frac{1}{3}e^{-(x+1)^2-y^2}',
    globalMinNote: 'Smooth ridges with competing valleys for testing local traps.',
  },
};

export const OPT_PSEUDOCODE: Record<OptAlgorithmId, string[]> = {
  HILL_CLIMBING: [
    'current ← randomState()',
    'repeat:',
    '  neighbors ← generateNeighbors(current, stepSize)',
    '  next ← argmin_{n ∈ neighbors} f(n)',
    '  if f(next) >= f(current): return current (local optimum)',
    '  current ← next',
  ],
  SIMULATED_ANNEALING: [
    'current ← randomState(); T ← T₀',
    'for k = 1 to maxIter:',
    '  next ← randomNeighbor(current)',
    '  ΔE ← f(next) - f(current)',
    '  if ΔE < 0 or rand() < exp(-ΔE / T):',
    '    current ← next',
    '  T ← α · T',
  ],
  GENETIC: [
    'pop ← initPopulation(popSize)',
    'for gen = 1 to maxGen:',
    '  evaluate fitness f(ind) for ind ∈ pop',
    '  nextPop ← [best(pop)]  // elitism',
    '  while |nextPop| < popSize:',
    '    p1, p2 ← tournamentSelect(pop)',
    '    child ← mutate(crossover(p1, p2), rate)',
    '    nextPop.push(child)',
    '  pop ← nextPop',
  ],
  PSO: [
    'init positions xᵢ, velocities vᵢ, personal best pᵢ',
    'gBest ← argmin f(pᵢ)',
    'for t = 1 to maxIter:',
    '  vᵢ ← w·vᵢ + c₁·r₁·(pᵢ - xᵢ) + c₂·r₂·(gBest - xᵢ)',
    '  xᵢ ← clamp(xᵢ + vᵢ)',
    '  if f(xᵢ) < f(pᵢ): pᵢ ← xᵢ',
    '  if f(pᵢ) < f(gBest): gBest ← pᵢ',
  ],
};

/** Evaluate a continuous 2D benchmark function (lower is better). */
export function evaluateLandscape(id: LandscapeId, x: number, y: number): number {
  switch (id) {
    case 'himmelblau':
      return Math.pow(x * x + y - 11, 2) + Math.pow(x + y * y - 7, 2);
    case 'ackley': {
      const a = -0.2 * Math.sqrt(0.5 * (x * x + y * y));
      const b = 0.5 * (Math.cos(2 * Math.PI * x) + Math.cos(2 * Math.PI * y));
      return -20 * Math.exp(a) - Math.exp(b) + Math.E + 20;
    }
    case 'peaks': {
      const t1 = 3 * Math.pow(1 - x, 2) * Math.exp(-(x * x) - Math.pow(y + 1, 2));
      const t2 = -10 * (x / 5 - Math.pow(x, 3) - Math.pow(y, 5)) * Math.exp(-(x * x) - y * y);
      const t3 = -(1 / 3) * Math.exp(-Math.pow(x + 1, 2) - y * y);
      return t1 + t2 + t3 + 6.5;
    }
    case 'rastrigin':
    default:
      return 20 + (x * x - 10 * Math.cos(2 * Math.PI * x)) + (y * y - 10 * Math.cos(2 * Math.PI * y));
  }
}

export function sampleLandscapeBounds(id: LandscapeId): { domainMin: number; domainMax: number; zMin: number; zMax: number } {
  const [domainMin, domainMax] = LANDSCAPE_INFO[id].domain;
  let zMin = Infinity;
  let zMax = -Infinity;
  const n = 28;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const x = domainMin + ((domainMax - domainMin) * i) / n;
      const y = domainMin + ((domainMax - domainMin) * j) / n;
      const z = evaluateLandscape(id, x, y);
      if (z < zMin) zMin = z;
      if (z > zMax) zMax = z;
    }
  }
  return { domainMin, domainMax, zMin: round(zMin, 2), zMax: round(zMax, 2) };
}

/** Generate deterministic TSP cities arranged nicely on a circular/perturbed layout. */
export function generateCities(count: number, seed: number): City[] {
  const rng = createRng(seed + 137);
  const cities: City[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const radius = 2.0 + rng() * 2.4;
    cities.push({
      id: i,
      label: String.fromCharCode(65 + (i % 26)),
      x: round(Math.cos(angle) * radius, 2),
      z: round(Math.sin(angle) * radius, 2),
    });
  }
  return cities;
}

export function tourLength(tour: number[], cities: City[]): number {
  let len = 0;
  for (let i = 0; i < tour.length; i++) {
    const a = cities[tour[i]];
    const b = cities[tour[(i + 1) % tour.length]];
    len += Math.hypot(a.x - b.x, a.z - b.z);
  }
  return round(len, 3);
}

/** Count attacking queen pairs on an N-Queens board (0 = valid solution). */
export function queenConflicts(queens: number[]): number {
  let conflicts = 0;
  const n = queens.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (queens[i] === queens[j] || Math.abs(queens[i] - queens[j]) === Math.abs(i - j)) {
        conflicts++;
      }
    }
  }
  return conflicts;
}

function twoOptSwap(tour: number[], i: number, j: number): number[] {
  const next = tour.slice();
  while (i < j) {
    [next[i], next[j]] = [next[j], next[i]];
    i++;
    j--;
  }
  return next;
}

function orderCrossover(p1: number[], p2: number[], rng: () => number): number[] {
  const n = p1.length;
  const a = Math.floor(rng() * n);
  const b = Math.floor(rng() * n);
  const start = Math.min(a, b);
  const end = Math.max(a, b);
  const child = Array(n).fill(-1);
  for (let i = start; i <= end; i++) child[i] = p1[i];
  let idx = (end + 1) % n;
  for (let i = 0; i < n; i++) {
    const gene = p2[(end + 1 + i) % n];
    if (!child.includes(gene)) {
      child[idx] = gene;
      idx = (idx + 1) % n;
    }
  }
  return child;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Run a pure optimization algorithm and return a full step-by-step trace
 * compatible with both 2D Canvas/SVG plots and 3D Three.js visualizations.
 */
export function runOptimization(config: OptConfig): AlgorithmTrace<OptStepState, OptMeta> {
  const t0 = nowMs();
  const rng = createRng(config.seed);
  const steps: TraceStep<OptStepState>[] = [];

  if (config.problem === 'landscape') {
    const bounds = sampleLandscapeBounds(config.landscape);
    const { domainMin, domainMax } = bounds;
    const f = (x: number, y: number) => evaluateLandscape(config.landscape, x, y);
    const span = domainMax - domainMin;
    const history: OptStepState['history'] = [];

    const pushStep = (
      iteration: number,
      current: OptPoint,
      best: OptPoint,
      particles: OptPoint[],
      trails: OptStepState['trails'],
      path: OptPoint[],
      temperature: number,
      title: string,
      summary: string,
      formulaLatex: string,
      codeLine: number,
      highlightTag: TraceStep<OptStepState>['explanation']['highlightTag'],
      accepted?: boolean,
      done = false,
    ) => {
      history.push({ step: iteration, current: round(current.z, 3), best: round(best.z, 3), temp: round(temperature, 3) });
      steps.push({
        index: steps.length,
        focusTarget: [current.x, Math.min(4, (current.z - bounds.zMin) / Math.max(1, bounds.zMax - bounds.zMin) * 3.5), current.y],
        state: {
          problem: 'landscape',
          iteration,
          current,
          best,
          particles,
          trails,
          path: path.slice(),
          temperature,
          currentValue: round(current.z, 3),
          bestValue: round(best.z, 3),
          history: history.slice(),
          accepted,
          done,
        },
        explanation: {
          title,
          summary,
          formulaLatex,
          codeLine,
          highlightTag,
          variables: [
            { name: 'iter', value: String(iteration) },
            { name: 'x, y', value: `(${round(current.x, 2)}, ${round(current.y, 2)})` },
            { name: 'f(x,y)', value: round(current.z, 3).toFixed(3) },
            { name: 'best', value: round(best.z, 3).toFixed(3) },
            ...(config.algorithm === 'SIMULATED_ANNEALING'
              ? [{ name: 'T', value: round(temperature, 3).toFixed(3) }]
              : []),
          ],
        },
      });
    };

    if (config.algorithm === 'HILL_CLIMBING') {
      const startX = domainMin + rng() * span * 0.8 + span * 0.1;
      const startY = domainMin + rng() * span * 0.8 + span * 0.1;
      let cur: OptPoint = { x: startX, y: startY, z: f(startX, startY) };
      let best = { ...cur };
      const path: OptPoint[] = [cur];
      const delta = config.stepSize;

      pushStep(0, cur, best, [cur], [], path, 0, 'Start position', `Dropped candidate ball at (${round(cur.x, 2)}, ${round(cur.y, 2)}) with value ${round(cur.z, 2)}.`, LANDSCAPE_INFO[config.landscape].formula, 0, 'explore');

      let converged = false;
      for (let i = 1; i <= config.iterations; i++) {
        // Sample 8 compass directions
        let candidate = cur;
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI) / 4;
          const nx = clamp(cur.x + Math.cos(ang) * delta, domainMin, domainMax);
          const ny = clamp(cur.y + Math.sin(ang) * delta, domainMin, domainMax);
          const nz = f(nx, ny);
          if (nz < candidate.z) {
            candidate = { x: nx, y: ny, z: nz };
          }
        }

        if (candidate.z >= cur.z - 1e-6) {
          converged = true;
          pushStep(
            i,
            cur,
            best,
            [cur],
            [],
            path,
            0,
            'Local optimum reached',
            `All 8 neighbors within step size ${delta} have f(n) ≥ ${round(cur.z, 3)}, so Hill Climbing halts.`,
            '\\forall n \\in N(x),\\; f(n) \\ge f(x)',
            4,
            'complete',
            false,
            true,
          );
          break;
        }

        cur = candidate;
        if (cur.z < best.z) best = { ...cur };
        path.push(cur);
        pushStep(
          i,
          cur,
          best,
          [cur],
          [],
          path,
          0,
          `Step ${i}: descend steepest neighbor`,
          `Moved to (${round(cur.x, 2)}, ${round(cur.y, 2)}) where f dropped to ${round(cur.z, 3)}.`,
          `f(x_{${i}}) = ${round(cur.z, 3)} < f(x_{${i - 1}})`,
          5,
          'improve',
          true,
          i === config.iterations,
        );
      }
      if (!converged && steps.length > 0) {
        steps[steps.length - 1].state.done = true;
      }
    } else if (config.algorithm === 'SIMULATED_ANNEALING') {
      const startX = domainMin + rng() * span * 0.8 + span * 0.1;
      const startY = domainMin + rng() * span * 0.8 + span * 0.1;
      let cur: OptPoint = { x: startX, y: startY, z: f(startX, startY) };
      let best = { ...cur };
      const path: OptPoint[] = [cur];
      let temp = config.initialTemp;

      pushStep(0, cur, best, [cur], [], path, temp, 'Initialize annealing', `Started at high temperature T₀ = ${round(temp, 2)} to allow uphill exploration jumps.`, 'P(\\text{accept}) = e^{-\\Delta E / T}', 0, 'explore');

      for (let i = 1; i <= config.iterations; i++) {
        // Jump radius gently scales with sqrt(temp)
        const jumpScale = Math.max(0.15, config.stepSize * 2.2 * Math.sqrt(Math.max(0.05, temp / Math.max(0.1, config.initialTemp))));
        const nx = clamp(cur.x + (rng() - 0.5) * 2 * jumpScale, domainMin, domainMax);
        const ny = clamp(cur.y + (rng() - 0.5) * 2 * jumpScale, domainMin, domainMax);
        const nz = f(nx, ny);
        const dE = nz - cur.z;
        const prob = dE < 0 ? 1 : Math.exp(-dE / Math.max(1e-6, temp));
        const accept = dE < 0 || rng() < prob;

        if (accept) {
          cur = { x: nx, y: ny, z: nz };
          path.push(cur);
          if (cur.z < best.z) best = { ...cur };
        }
        temp *= config.coolingRate;

        pushStep(
          i,
          cur,
          best,
          [cur, { x: nx, y: ny, z: nz }],
          [[cur, { x: nx, y: ny, z: nz }]],
          path,
          temp,
          accept ? (dE < 0 ? 'Accepted downhill move' : 'Accepted uphill escape') : 'Rejected uphill move',
          dE < 0
            ? `ΔE = ${round(dE, 2)} improved the objective directly; always accepted.`
            : accept
              ? `ΔE = +${round(dE, 2)} was worse, yet accepted with probability ${round(prob * 100, 1)}% at T = ${round(temp, 2)}.`
              : `ΔE = +${round(dE, 2)} rejected (acceptance chance was ${round(prob * 100, 1)}% at T = ${round(temp, 2)}).`,
          `P = e^{-\\Delta E / T} = e^{-${round(Math.max(0, dE), 2)} / ${round(temp, 2)}} = ${round(prob, 3)}`,
          accept ? 5 : 4,
          dE < 0 ? 'improve' : accept ? 'accept' : 'reject',
          accept,
          i === config.iterations,
        );
      }
    } else if (config.algorithm === 'GENETIC') {
      const popSize = Math.max(8, Math.min(48, config.populationSize));
      let pop: OptPoint[] = Array.from({ length: popSize }, () => {
        const x = domainMin + rng() * span;
        const y = domainMin + rng() * span;
        return { x, y, z: f(x, y) };
      });
      pop.sort((a, b) => a.z - b.z);
      let best = { ...pop[0] };
      const path: OptPoint[] = [best];

      pushStep(0, best, best, pop, [], path, 0, 'Initial population', `Seeded ${popSize} individuals uniformly across the search space. Best initial value: ${round(best.z, 3)}.`, 'P_0 = \\{(x_i, y_i)\\}_{i=1}^{N}', 0, 'explore');

      const tourney = (): OptPoint => {
        let champ = pop[Math.floor(rng() * pop.length)];
        for (let k = 0; k < 2; k++) {
          const challenger = pop[Math.floor(rng() * pop.length)];
          if (challenger.z < champ.z) champ = challenger;
        }
        return champ;
      };

      for (let g = 1; g <= config.iterations; g++) {
        const nextPop: OptPoint[] = [{ ...pop[0] }]; // elitism
        while (nextPop.length < popSize) {
          const p1 = tourney();
          const p2 = tourney();
          const alpha = rng();
          let cx = alpha * p1.x + (1 - alpha) * p2.x;
          let cy = alpha * p1.y + (1 - alpha) * p2.y;
          if (rng() < config.mutationRate) {
            cx += (rng() - 0.5) * config.stepSize * 2.4;
            cy += (rng() - 0.5) * config.stepSize * 2.4;
          }
          cx = clamp(cx, domainMin, domainMax);
          cy = clamp(cy, domainMin, domainMax);
          nextPop.push({ x: cx, y: cy, z: f(cx, cy) });
        }
        pop = nextPop.sort((a, b) => a.z - b.z);
        const improved = pop[0].z < best.z;
        if (improved) best = { ...pop[0] };
        path.push(best);
        pushStep(
          g,
          pop[0],
          best,
          pop,
          [],
          path,
          0,
          `Generation ${g}`,
          improved
            ? `Crossover and mutation produced a new elite best of ${round(best.z, 3)} at (${round(best.x, 2)}, ${round(best.y, 2)}).`
            : `Population converged closer around best solution ${round(best.z, 3)}.`,
          'c = \\alpha p_1 + (1-\\alpha)p_2 + \\mathcal{N}(0, \\sigma)',
          6,
          improved ? 'improve' : 'explore',
          improved,
          g === config.iterations,
        );
      }
    } else {
      // PSO
      const n = Math.max(8, Math.min(40, config.populationSize));
      const w = 0.72;
      const c1 = 1.45;
      const c2 = 1.45;
      const pos: OptPoint[] = Array.from({ length: n }, () => {
        const x = domainMin + rng() * span;
        const y = domainMin + rng() * span;
        return { x, y, z: f(x, y), vx: (rng() - 0.5) * 0.4, vy: (rng() - 0.5) * 0.4 };
      });
      const pBest: OptPoint[] = pos.map((p) => ({ ...p }));
      let gBest = { ...pBest.reduce((a, b) => (a.z <= b.z ? a : b)) };
      const trails: OptStepState['trails'] = pos.map((p) => [{ x: p.x, y: p.y, z: p.z }]);
      const path: OptPoint[] = [gBest];

      pushStep(0, gBest, gBest, pos.map((p) => ({ ...p })), trails.map((t) => [...t]), path, 0, 'Spawn particle swarm', `Initialized ${n} particles with velocity vectors. Global best starts at ${round(gBest.z, 3)}.`, 'v_i \\leftarrow w v_i + c_1 r_1 (p_i - x_i) + c_2 r_2 (g - x_i)', 0, 'explore');

      for (let t = 1; t <= config.iterations; t++) {
        let improved = false;
        for (let i = 0; i < n; i++) {
          const p = pos[i];
          const r1 = rng();
          const r2 = rng();
          p.vx = clamp(w * (p.vx ?? 0) + c1 * r1 * (pBest[i].x - p.x) + c2 * r2 * (gBest.x - p.x), -1.2, 1.2);
          p.vy = clamp(w * (p.vy ?? 0) + c1 * r1 * (pBest[i].y - p.y) + c2 * r2 * (gBest.y - p.y), -1.2, 1.2);
          p.x = clamp(p.x + p.vx, domainMin, domainMax);
          p.y = clamp(p.y + p.vy, domainMin, domainMax);
          p.z = f(p.x, p.y);
          trails[i].push({ x: p.x, y: p.y, z: p.z });
          if (trails[i].length > 8) trails[i].shift();
          if (p.z < pBest[i].z) pBest[i] = { ...p };
          if (p.z < gBest.z) {
            gBest = { ...p };
            improved = true;
          }
        }
        path.push(gBest);
        pushStep(
          t,
          gBest,
          gBest,
          pos.map((p) => ({ ...p })),
          trails.map((tr) => tr.slice()),
          path,
          0,
          `Swarm iteration ${t}`,
          improved
            ? `A particle discovered a lower valley: global best updated to ${round(gBest.z, 3)}.`
            : `Particles accelerated toward personal bests and gBest (${round(gBest.z, 3)}).`,
          `v_i(t+1) = ${w}v_i + ${c1}r_1(p_i - x_i) + ${c2}r_2(g - x_i)`,
          3,
          improved ? 'improve' : 'explore',
          improved,
          t === config.iterations,
        );
      }
    }

    return {
      algorithmId: config.algorithm,
      algorithmName: OPT_ALGO_LABELS[config.algorithm],
      steps,
      pseudocode: OPT_PSEUDOCODE[config.algorithm],
      metrics: {
        steps: steps.length,
        runtimeMs: round(nowMs() - t0, 2),
        bestValue: steps[steps.length - 1]?.state.bestValue ?? 0,
      },
      meta: {
        problem: 'landscape',
        landscape: config.landscape,
        domainMin: bounds.domainMin,
        domainMax: bounds.domainMax,
        zMin: bounds.zMin,
        zMax: bounds.zMax,
        objectiveLabel: `${LANDSCAPE_INFO[config.landscape].name} f(x, y)`,
      },
    };
  }

  if (config.problem === 'tsp') {
    const cities = generateCities(clamp(config.cityCount, 5, 16), config.seed);
    const baseTour = shuffle(cities.map((c) => c.id), rng);
    const history: OptStepState['history'] = [];
    let curTour = baseTour;
    let curLen = tourLength(curTour, cities);
    let bestTour = curTour.slice();
    let bestLen = curLen;
    let temp = config.initialTemp * 1.5;

    const pushTsp = (
      iteration: number,
      title: string,
      summary: string,
      formulaLatex: string,
      codeLine: number,
      tag: TraceStep<OptStepState>['explanation']['highlightTag'],
      accepted = true,
      done = false,
    ) => {
      history.push({ step: iteration, current: curLen, best: bestLen, temp: round(temp, 2) });
      steps.push({
        index: steps.length,
        focusTarget: [0, 0.4, 0],
        state: {
          problem: 'tsp',
          iteration,
          particles: [],
          trails: [],
          path: [],
          temperature: temp,
          cities,
          tour: curTour.slice(),
          bestTour: bestTour.slice(),
          currentValue: curLen,
          bestValue: bestLen,
          history: history.slice(),
          accepted,
          done,
        },
        explanation: {
          title,
          summary,
          formulaLatex,
          codeLine,
          highlightTag: tag,
          variables: [
            { name: 'iter', value: String(iteration) },
            { name: 'cities', value: String(cities.length) },
            { name: 'tour L', value: curLen.toFixed(2) },
            { name: 'best L', value: bestLen.toFixed(2) },
            { name: 'T', value: temp.toFixed(2) },
          ],
        },
      });
    };

    pushTsp(0, 'Initial random tour', `Built initial loop visiting ${cities.length} cities with total length ${curLen.toFixed(2)}.`, 'L(\\pi) = \\sum_{i=1}^{n} d(\\pi_i, \\pi_{i+1})', 0, 'explore');

    if (config.algorithm === 'GENETIC' || config.algorithm === 'PSO') {
      // Genetic Algorithm with Order Crossover (OX) for discrete tours
      const popSize = Math.max(12, Math.min(50, config.populationSize));
      let pop = Array.from({ length: popSize }, () => shuffle(cities.map((c) => c.id), rng));
      for (let g = 1; g <= config.iterations; g++) {
        pop.sort((a, b) => tourLength(a, cities) - tourLength(b, cities));
        const nextPop = [pop[0].slice()];
        while (nextPop.length < popSize) {
          const p1 = pop[Math.floor(rng() * Math.max(3, Math.floor(popSize / 2)))];
          const p2 = pop[Math.floor(rng() * Math.max(3, Math.floor(popSize / 2)))];
          let child = orderCrossover(p1, p2, rng);
          if (rng() < config.mutationRate + 0.15) {
            const a = Math.floor(rng() * cities.length);
            const b = Math.floor(rng() * cities.length);
            if (a !== b) child = twoOptSwap(child, Math.min(a, b), Math.max(a, b));
          }
          nextPop.push(child);
        }
        pop = nextPop;
        curTour = pop[0];
        curLen = tourLength(curTour, cities);
        const improved = curLen < bestLen;
        if (improved) {
          bestLen = curLen;
          bestTour = curTour.slice();
        }
        pushTsp(g, `Generation ${g}`, improved ? `Order crossover shortened the best tour to ${bestLen.toFixed(2)}.` : `Population retained elite tour of length ${bestLen.toFixed(2)}.`, '\\text{OX}(p_1, p_2) + \\text{2-opt mutation}', 6, improved ? 'improve' : 'explore', improved, g === config.iterations);
      }
    } else if (config.algorithm === 'HILL_CLIMBING') {
      for (let i = 1; i <= config.iterations; i++) {
        let bestCandidate = curTour;
        let bestCandLen = curLen;
        for (let a = 0; a < cities.length - 1; a++) {
          for (let b = a + 1; b < cities.length; b++) {
            const cand = twoOptSwap(curTour, a, b);
            const len = tourLength(cand, cities);
            if (len < bestCandLen - 1e-6) {
              bestCandLen = len;
              bestCandidate = cand;
            }
          }
        }
        if (bestCandLen >= curLen - 1e-6) {
          pushTsp(i, '2-opt local minimum', `No single segment reversal improves the tour length ${curLen.toFixed(2)}.`, '\\forall (i,j),\\; L(\\text{2opt}(\\pi, i, j)) \\ge L(\\pi)', 4, 'complete', false, true);
          break;
        }
        curTour = bestCandidate;
        curLen = bestCandLen;
        bestTour = curTour.slice();
        bestLen = curLen;
        pushTsp(i, `2-opt improvement #${i}`, `Reversed a crossing sub-path to reduce tour length to ${curLen.toFixed(2)}.`, `L(\\pi_{${i}}) = ${curLen.toFixed(2)}`, 5, 'improve', true, i === config.iterations);
      }
    } else {
      // Simulated Annealing TSP
      for (let i = 1; i <= config.iterations; i++) {
        const a = Math.floor(rng() * (cities.length - 1));
        const b = a + 1 + Math.floor(rng() * (cities.length - 1 - a));
        const cand = twoOptSwap(curTour, a, b);
        const candLen = tourLength(cand, cities);
        const dE = candLen - curLen;
        const prob = dE < 0 ? 1 : Math.exp(-dE / Math.max(1e-5, temp));
        const accept = dE < 0 || rng() < prob;
        if (accept) {
          curTour = cand;
          curLen = candLen;
          if (curLen < bestLen) {
            bestLen = curLen;
            bestTour = curTour.slice();
          }
        }
        temp *= config.coolingRate;
        pushTsp(i, accept ? (dE < 0 ? 'Accepted shorter tour' : 'Accepted escape swap') : 'Rejected longer tour', `Tried reversing [${a}..${b}]: ΔL = ${dE >= 0 ? '+' : ''}${round(dE, 2)}.`, `P = e^{-\\Delta L / T} = ${round(prob, 3)}`, accept ? 5 : 4, dE < 0 ? 'improve' : accept ? 'accept' : 'reject', accept, i === config.iterations);
      }
    }

    if (steps.length > 0) steps[steps.length - 1].state.done = true;

    return {
      algorithmId: config.algorithm,
      algorithmName: OPT_ALGO_LABELS[config.algorithm],
      steps,
      pseudocode: OPT_PSEUDOCODE[config.algorithm],
      metrics: {
        steps: steps.length,
        runtimeMs: round(nowMs() - t0, 2),
        bestValue: bestLen,
      },
      meta: {
        problem: 'tsp',
        landscape: config.landscape,
        domainMin: -5,
        domainMax: 5,
        zMin: 0,
        zMax: round(tourLength(baseTour, cities), 2),
        objectiveLabel: 'Tour Distance L',
      },
    };
  }

  // N-Queens Problem
  const n = clamp(config.nQueens, 4, 10);
  let queens = Array.from({ length: n }, () => Math.floor(rng() * n));
  let curC = queenConflicts(queens);
  let bestQueens = queens.slice();
  let bestC = curC;
  let temp = config.initialTemp;
  const history: OptStepState['history'] = [];

  const pushNQ = (
    iteration: number,
    title: string,
    summary: string,
    formulaLatex: string,
    codeLine: number,
    tag: TraceStep<OptStepState>['explanation']['highlightTag'],
    accepted = true,
    done = false,
  ) => {
    history.push({ step: iteration, current: curC, best: bestC, temp: round(temp, 2) });
    steps.push({
      index: steps.length,
      focusTarget: [0, 0.5, 0],
      state: {
        problem: 'nqueens',
        iteration,
        particles: [],
        trails: [],
        path: [],
        temperature: temp,
        queens: queens.slice(),
        bestQueens: bestQueens.slice(),
        currentValue: curC,
        bestValue: bestC,
        history: history.slice(),
        accepted,
        done,
      },
      explanation: {
        title,
        summary,
        formulaLatex,
        codeLine,
        highlightTag: tag,
        variables: [
          { name: 'N', value: String(n) },
          { name: 'iter', value: String(iteration) },
          { name: 'conflicts', value: String(curC) },
          { name: 'best', value: String(bestC) },
        ],
      },
    });
  };

  pushNQ(0, `Initial ${n}-Queens state`, `Placed one queen per column with ${curC} attacking pair${curC === 1 ? '' : 's'}.`, 'h(s) = |\\{(i,j) : q_i = q_j \\lor |q_i - q_j| = |i - j|\\}|', 0, 'explore');

  for (let i = 1; i <= config.iterations && bestC > 0; i++) {
    if (config.algorithm === 'HILL_CLIMBING') {
      let bestMove = queens.slice();
      let moveC = curC;
      for (let col = 0; col < n; col++) {
        for (let row = 0; row < n; row++) {
          if (row === queens[col]) continue;
          const cand = queens.slice();
          cand[col] = row;
          const cc = queenConflicts(cand);
          if (cc < moveC) {
            moveC = cc;
            bestMove = cand;
          }
        }
      }
      if (moveC >= curC) {
        pushNQ(i, 'Plateau / local minimum', `No single-column move lowers conflicts below ${curC}.`, 'h_{\\min} = ' + curC, 4, 'fail', false, true);
        break;
      }
      queens = bestMove;
      curC = moveC;
      if (curC < bestC) { bestC = curC; bestQueens = queens.slice(); }
      pushNQ(i, curC === 0 ? 'Solution found' : `Lowered conflicts to ${curC}`, `Moved queen to reduce attacking pairs.`, `h(s_{${i}}) = ${curC}`, curC === 0 ? 4 : 5, curC === 0 ? 'complete' : 'improve', true, curC === 0 || i === config.iterations);
    } else {
      // SA / GA / PSO fallback to SA neighbor perturbation for discrete N-Queens
      const col = Math.floor(rng() * n);
      const row = Math.floor(rng() * n);
      const cand = queens.slice();
      cand[col] = row;
      const candC = queenConflicts(cand);
      const dE = candC - curC;
      const prob = dE < 0 ? 1 : Math.exp(-dE / Math.max(0.05, temp));
      const accept = dE < 0 || rng() < prob;
      if (accept) {
        queens = cand;
        curC = candC;
        if (curC < bestC) { bestC = curC; bestQueens = queens.slice(); }
      }
      temp *= config.coolingRate;
      pushNQ(i, curC === 0 ? 'Solution found' : accept ? `Moved column ${col + 1} → row ${row + 1}` : 'Rejected worse move', `Conflicts changed from ${curC - (accept ? dE : 0)} to ${candC} (Δ = ${dE}).`, `P = e^{-\\Delta E / T} = ${round(prob, 3)}`, accept ? 5 : 4, curC === 0 ? 'complete' : dE < 0 ? 'improve' : accept ? 'accept' : 'reject', accept, curC === 0 || i === config.iterations);
    }
  }

  if (steps.length > 0) steps[steps.length - 1].state.done = true;

  return {
    algorithmId: config.algorithm,
    algorithmName: OPT_ALGO_LABELS[config.algorithm],
    steps,
    pseudocode: OPT_PSEUDOCODE[config.algorithm],
    metrics: {
      steps: steps.length,
      runtimeMs: round(nowMs() - t0, 2),
      bestValue: bestC,
    },
    meta: {
      problem: 'nqueens',
      landscape: config.landscape,
      domainMin: 0,
      domainMax: n - 1,
      zMin: 0,
      zMax: Math.floor((n * (n - 1)) / 2),
      objectiveLabel: 'Attacking Queen Pairs',
    },
  };
}
