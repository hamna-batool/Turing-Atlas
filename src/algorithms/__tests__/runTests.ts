import assert from 'node:assert/strict';
import { buildGridPreset, runSearch, computeHeuristic } from '../search.ts';
import { evaluateLandscape, queenConflicts, runOptimization, tourLength, generateCities } from '../optimization.ts';
import { getCspProblem, runCsp } from '../csp.ts';
import { trainNeuralEval } from '../neuralEval.ts';
import { buildTruthTable, LOGIC_PRESETS, runLogic } from '../logic.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// --- Search Tests ---
test('Heuristics return exact values and satisfy admissibility on unit grids', () => {
  const a = { r: 0, c: 0 };
  const b = { r: 3, c: 4 };
  assert.equal(computeHeuristic(a, b, 'manhattan'), 7);
  assert.equal(computeHeuristic(a, b, 'euclidean'), 5);
  assert.equal(computeHeuristic(a, b, 'chebyshev'), 4);
});

test('BFS and A* agree on optimal cost for unweighted U-trap barrier', () => {
  const preset = buildGridPreset('barrier', 12, 16);
  const bfs = runSearch({ ...preset, algorithm: 'BFS', heuristic: 'manhattan' });
  const astar = runSearch({ ...preset, algorithm: 'ASTAR', heuristic: 'manhattan' });
  const bidir = runSearch({ ...preset, algorithm: 'BIDIRECTIONAL', heuristic: 'manhattan' });

  const bfsLast = bfs.steps[bfs.steps.length - 1].state;
  const astarLast = astar.steps[astar.steps.length - 1].state;
  const bidirLast = bidir.steps[bidir.steps.length - 1].state;

  assert.equal(bfsLast.found, true);
  assert.equal(astarLast.found, true);
  assert.equal(bidirLast.found, true);
  assert.equal(astarLast.pathCost, bfsLast.pathCost);
  assert.equal(bidirLast.pathCost, bfsLast.pathCost);
  assert.ok(astarLast.nodesExpanded <= bfsLast.nodesExpanded, 'A* should not expand more nodes than BFS here');
});

test('A* and UCS match optimal cost on weighted canyon', () => {
  const preset = buildGridPreset('weighted', 12, 16);
  const ucs = runSearch({ ...preset, algorithm: 'UCS', heuristic: 'manhattan' });
  const astar = runSearch({ ...preset, algorithm: 'ASTAR', heuristic: 'manhattan' });
  const ucsLast = ucs.steps[ucs.steps.length - 1].state;
  const astarLast = astar.steps[astar.steps.length - 1].state;
  assert.equal(ucsLast.found, true);
  assert.equal(astarLast.found, true);
  assert.equal(astarLast.pathCost, ucsLast.pathCost);
});

test('Search handles completely walled-off goal cleanly', () => {
  const preset = buildGridPreset('open', 8, 8);
  const walls = preset.walls.slice();
  const gr = preset.goal.r;
  const gc = preset.goal.c;
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const nr = gr + dr;
    const nc = gc + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) walls[nr * 8 + nc] = true;
  }
  const res = runSearch({ ...preset, walls, algorithm: 'ASTAR', heuristic: 'manhattan' });
  const last = res.steps[res.steps.length - 1].state;
  assert.equal(last.found, false);
  assert.equal(last.done, true);
});

// --- Optimization Tests ---
test('Benchmark landscapes equal known global minima', () => {
  assert.ok(Math.abs(evaluateLandscape('rastrigin', 0, 0)) < 1e-9);
  assert.ok(Math.abs(evaluateLandscape('ackley', 0, 0)) < 1e-9);
  assert.ok(Math.abs(evaluateLandscape('himmelblau', 3, 2)) < 1e-9);
});

test('Simulated Annealing trace is deterministic for identical seeds', () => {
  const cfg = {
    problem: 'landscape' as const,
    algorithm: 'SIMULATED_ANNEALING' as const,
    landscape: 'rastrigin' as const,
    seed: 123,
    iterations: 25,
    initialTemp: 10,
    coolingRate: 0.92,
    populationSize: 16,
    mutationRate: 0.2,
    stepSize: 0.35,
    cityCount: 8,
    nQueens: 6,
  };
  const r1 = runOptimization(cfg);
  const r2 = runOptimization(cfg);
  assert.equal(r1.metrics.bestValue, r2.metrics.bestValue);
  assert.equal(r1.steps.length, r2.steps.length);
});

test('TSP Genetic Algorithm maintains valid permutations and never worsens best length', () => {
  const res = runOptimization({
    problem: 'tsp',
    algorithm: 'GENETIC',
    landscape: 'rastrigin',
    seed: 7,
    iterations: 20,
    initialTemp: 10,
    coolingRate: 0.93,
    populationSize: 18,
    mutationRate: 0.25,
    stepSize: 0.35,
    cityCount: 9,
    nQueens: 6,
  });
  const first = res.steps[0].state;
  const last = res.steps[res.steps.length - 1].state;
  assert.ok(last.bestTour && last.cities);
  assert.equal(new Set(last.bestTour).size, 9);
  assert.ok(last.bestValue <= first.bestValue);
  assert.ok(Math.abs(tourLength(last.bestTour, last.cities) - last.bestValue) < 1e-2);
  assert.equal(generateCities(9, 7).length, 9);
});

test('N-Queens conflict detector verifies known valid 4-queens solution', () => {
  assert.equal(queenConflicts([1, 3, 0, 2]), 0);
  assert.ok(queenConflicts([0, 0, 0, 0]) === 6);
});

// --- CSP Tests ---
for (const problemId of ['map_australia', 'map_pakistan', 'sudoku_4x4'] as const) {
  for (const algo of ['BACKTRACKING', 'FORWARD_CHECKING', 'AC3'] as const) {
    test(`CSP ${problemId} solved validly by ${algo}`, () => {
      const trace = runCsp(problemId, algo);
      const last = trace.steps[trace.steps.length - 1].state;
      const spec = getCspProblem(problemId);
      assert.equal(last.action, 'solved');
      assert.equal(Object.keys(last.assignments).length, spec.variables.length);
      for (const e of spec.edges) {
        assert.notEqual(last.assignments[e.from], last.assignments[e.to]);
      }
    });
  }
}

// --- Neural Eval Tests ---
test('Pure MLP reduces training loss deterministically on circle dataset', () => {
  const cfg = {
    dataset: 'circle' as const,
    hiddenUnits: 8,
    learningRate: 0.06,
    l2Lambda: 0.0,
    epochs: 120,
    noise: 0.15,
    seed: 7,
  };
  const r1 = trainNeuralEval(cfg);
  const r2 = trainNeuralEval(cfg);
  assert.equal(r1.history.length, 121);
  assert.equal(r1.finalTrainLoss, r2.finalTrainLoss);
  assert.ok(r1.finalTrainLoss < r1.history[0].trainLoss, 'Training loss should decrease over epochs');
  assert.ok(r1.finalValAcc >= 75, 'Validation accuracy on easy circle should exceed 75%');
});

// --- Propositional Logic & Resolution Tests ---
test('Truth table accurately classifies tautology, contradiction, and contingent formulas', () => {
  assert.equal(buildTruthTable('((P -> Q) & P) -> Q').classification, 'Tautology');
  assert.equal(buildTruthTable('P & ~P').classification, 'Contradiction');
  assert.equal(buildTruthTable('~(P | Q) <-> (~P & ~Q)').classification, 'Tautology');
  assert.equal(buildTruthTable('P -> Q').classification, 'Contingent');
});

test('Resolution refutation proves Horn and non-Horn Wumpus World presets', () => {
  const weather = LOGIC_PRESETS.find((p) => p.id === 'weather')!;
  const wumpus = LOGIC_PRESETS.find((p) => p.id === 'wumpus')!;
  const security = LOGIC_PRESETS.find((p) => p.id === 'security')!;
  assert.equal(runLogic(weather.kb, weather.query, 'RESOLUTION').meta.entailed, true);
  assert.equal(runLogic(wumpus.kb, wumpus.query, 'RESOLUTION').meta.entailed, true);
  assert.equal(runLogic(security.kb, security.query, 'RESOLUTION').meta.entailed, true);
});

test('Resolution detects unentailed query and produces valid counterexample model', () => {
  const ce = LOGIC_PRESETS.find((p) => p.id === 'counterexample')!;
  const res = runLogic(ce.kb, ce.query, 'RESOLUTION');
  assert.equal(res.meta.entailed, false);
  assert.ok(res.meta.counterexample, 'Should produce explicit counterexample assignment');
  assert.equal(res.meta.counterexample.Rain, false);
  assert.equal(res.meta.counterexample.Wet, true);
});

test('Forward and Backward Chaining both prove Medical Diagnosis Horn KB', () => {
  const medical = LOGIC_PRESETS.find((p) => p.id === 'medical')!;
  assert.equal(runLogic(medical.kb, medical.query, 'FORWARD_CHAINING').meta.entailed, true);
  assert.equal(runLogic(medical.kb, medical.query, 'BACKWARD_CHAINING').meta.entailed, true);
});

console.log(`\nAll ${passed} unit tests passed.`);
