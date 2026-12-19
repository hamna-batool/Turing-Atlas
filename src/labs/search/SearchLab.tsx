import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildGridPreset,
  GridCoord,
  HeuristicId,
  runSearch,
  SEARCH_ALGO_LABELS,
  SearchAlgorithmId,
} from '../../algorithms/search';
import { PlaybackBar } from '../../components/PlaybackBar';
import { ExplainPanel } from '../../components/ExplainPanel';
import { Scene3DShell } from '../../components/Scene3DShell';
import { BrushMode, SearchCanvas2D } from './SearchCanvas2D';

const SearchScene3D = React.lazy(() => import('./SearchScene3D'));

interface SearchLabProps {
  isDark: boolean;
  onLabCompleted?: (id: string) => void;
}

const PRESET_LIST = [
  { id: 'barrier', label: 'U-Trap Barrier' },
  { id: 'weighted', label: 'Weighted Canyon' },
  { id: 'maze', label: 'Slalom Maze' },
  { id: 'spiral', label: 'Spiral Chambers' },
  { id: 'open', label: 'Open Field' },
];

export function SearchLab({ isDark, onLabCompleted }: SearchLabProps) {
  const initial = useMemo(() => buildGridPreset('barrier', 12, 16), []);
  const [rows] = useState(initial.rows);
  const [cols] = useState(initial.cols);
  const [walls, setWalls] = useState<boolean[]>(initial.walls);
  const [weights, setWeights] = useState<number[]>(initial.weights);
  const [start, setStart] = useState<GridCoord>(initial.start);
  const [goal, setGoal] = useState<GridCoord>(initial.goal);

  const [algorithm, setAlgorithm] = useState<SearchAlgorithmId>('ASTAR');
  const [heuristic, setHeuristic] = useState<HeuristicId>('manhattan');
  const [allowDiagonal, setAllowDiagonal] = useState(false);
  const [heightMetric, setHeightMetric] = useState<'g' | 'f'>('f');
  const [brush, setBrush] = useState<BrushMode>('wall');
  const [showCosts, setShowCosts] = useState(true);
  const [activePreset, setActivePreset] = useState('barrier');

  const [viewMode, setViewMode] = useState<'2d' | '3d'>('3d');
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const trace = useMemo(
    () =>
      runSearch({
        rows,
        cols,
        start,
        goal,
        walls,
        weights,
        algorithm,
        heuristic,
        allowDiagonal,
      }),
    [rows, cols, start, goal, walls, weights, algorithm, heuristic, allowDiagonal],
  );

  // Clamp step index whenever grid or algorithm changes
  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [trace]);

  const currentStep = trace.steps[Math.min(stepIndex, Math.max(0, trace.steps.length - 1))];

  useEffect(() => {
    if (currentStep?.state.found && onLabCompleted) {
      onLabCompleted('search');
    }
  }, [currentStep?.state.found, onLabCompleted]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const ms = Math.max(30, 340 / speed);
    const id = window.setTimeout(() => {
      setStepIndex((i) => Math.min(i + 1, trace.steps.length - 1));
    }, ms);
    return () => window.clearTimeout(id);
  }, [isPlaying, stepIndex, speed, trace.steps.length]);

  // Keyboard shortcuts: Space play/pause, Left/Right step, R reset
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        setIsPlaying(false);
        setStepIndex((i) => Math.min(i + 1, trace.steps.length - 1));
      } else if (e.key === 'ArrowLeft') {
        setIsPlaying(false);
        setStepIndex((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === 'r') {
        setIsPlaying(false);
        setStepIndex(0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [trace.steps.length]);

  const loadPreset = (id: string) => {
    const p = buildGridPreset(id, rows, cols);
    setWalls(p.walls);
    setWeights(p.weights);
    setStart(p.start);
    setGoal(p.goal);
    setActivePreset(id);
  };

  const handleCellAction = useCallback(
    (r: number, c: number) => {
      const idx = r * cols + c;
      if (brush === 'start') {
        if (r === goal.r && c === goal.c) return;
        setWalls((prev) => {
          const next = prev.slice();
          next[idx] = false;
          return next;
        });
        setStart({ r, c });
        return;
      }
      if (brush === 'goal') {
        if (r === start.r && c === start.c) return;
        setWalls((prev) => {
          const next = prev.slice();
          next[idx] = false;
          return next;
        });
        setGoal({ r, c });
        return;
      }
      if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) return;
      if (brush === 'wall') {
        setWalls((prev) => {
          const next = prev.slice();
          next[idx] = true;
          return next;
        });
      } else if (brush === 'erase') {
        setWalls((prev) => {
          const next = prev.slice();
          next[idx] = false;
          return next;
        });
        setWeights((prev) => {
          const next = prev.slice();
          next[idx] = 1;
          return next;
        });
      } else if (brush === 'weight') {
        setWalls((prev) => {
          const next = prev.slice();
          next[idx] = false;
          return next;
        });
        setWeights((prev) => {
          const next = prev.slice();
          next[idx] = 5;
          return next;
        });
      }
    },
    [brush, cols, start, goal],
  );

  const needsHeuristic = algorithm === 'ASTAR' || algorithm === 'GREEDY';

  return (
    <div className="space-y-4">
      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-end gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
        <div className="flex flex-col gap-1 min-w-[165px]">
          <label htmlFor="search-algo" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Algorithm
          </label>
          <select
            id="search-algo"
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as SearchAlgorithmId)}
            className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
          >
            {(Object.keys(SEARCH_ALGO_LABELS) as SearchAlgorithmId[]).map((id) => (
              <option key={id} value={id}>
                {SEARCH_ALGO_LABELS[id]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[130px]">
          <label htmlFor="search-heuristic" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Heuristic
          </label>
          <select
            id="search-heuristic"
            value={heuristic}
            disabled={!needsHeuristic}
            onChange={(e) => setHeuristic(e.target.value as HeuristicId)}
            className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 disabled:opacity-45"
          >
            <option value="manhattan">Manhattan</option>
            <option value="euclidean">Euclidean</option>
            <option value="chebyshev">Chebyshev</option>
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[140px]">
          <label htmlFor="search-preset" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Maze Preset
          </label>
          <select
            id="search-preset"
            value={activePreset}
            onChange={(e) => loadPreset(e.target.value)}
            className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
          >
            {PRESET_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {/* Tower height metric (3D) or cost overlay (2D) */}
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {viewMode === '3d' ? 'Tower Height' : 'Labels'}
          </span>
          {viewMode === '3d' ? (
            <div className="flex items-center p-0.5 h-9 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setHeightMetric('g')}
                className={`px-2.5 h-full text-xs font-mono rounded transition-colors cursor-pointer ${
                  heightMetric === 'g' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                g-cost
              </button>
              <button
                type="button"
                onClick={() => setHeightMetric('f')}
                className={`px-2.5 h-full text-xs font-mono rounded transition-colors cursor-pointer ${
                  heightMetric === 'f' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500'
                }`}
              >
                f-cost
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowCosts((v) => !v)}
              className="h-9 px-3 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {showCosts ? 'Hide g-costs' : 'Show g-costs'}
            </button>
          )}
        </div>

        <label className="flex items-center gap-2 h-9 text-xs text-slate-700 dark:text-slate-300 cursor-pointer ml-auto">
          <input
            type="checkbox"
            checked={allowDiagonal}
            onChange={(e) => setAllowDiagonal(e.target.checked)}
            className="accent-sky-500"
          />
          Diagonal moves
        </label>
      </div>

      {/* Summary Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Nodes expanded', value: currentStep?.state.nodesExpanded ?? 0 },
          { label: 'Max frontier', value: currentStep?.state.maxFrontier ?? 0 },
          { label: 'Path cost', value: currentStep?.state.found ? currentStep.state.pathCost : '—' },
          { label: 'Optimality', value: trace.meta.optimalGuaranteed ? 'Guaranteed' : 'Not guaranteed' },
          { label: 'Compute time', value: `${trace.metrics.runtimeMs} ms` },
        ].map((m) => (
          <div
            key={m.label}
            className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]"
          >
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
            <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Main Two-Zone Stage + Explain Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          {/* Edit Brush Bar (especially handy in 2D) */}
          {viewMode === '2d' && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 mr-1">Edit brush:</span>
              {(
                [
                  { id: 'wall', label: 'Wall' },
                  { id: 'weight', label: 'Mud (cost 5)' },
                  { id: 'erase', label: 'Erase' },
                  { id: 'start', label: 'Move Start' },
                  { id: 'goal', label: 'Move Goal' },
                ] as Array<{ id: BrushMode; label: string }>
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBrush(b.id)}
                  className={`px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                    brush === b.id
                      ? 'bg-sky-600 text-white border-sky-500'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          {/* Visual Viewport */}
          <div className="h-[460px] w-full">
            {viewMode === '3d' && currentStep ? (
              <Scene3DShell
                isDark={isDark}
                defaultPosition={[12, 11.5, 13.5]}
                defaultTarget={[0, 0.4, 0]}
                focusTarget={currentStep.focusTarget ?? null}
                showFollowToggle
                tooltip={hoverInfo}
                onFallbackTo2D={() => setViewMode('2d')}
              >
                <Suspense fallback={null}>
                  <SearchScene3D
                    rows={rows}
                    cols={cols}
                    walls={walls}
                    weights={weights}
                    start={start}
                    goal={goal}
                    stepState={currentStep.state}
                    meta={trace.meta}
                    heightMetric={heightMetric}
                    isDark={isDark}
                    onHoverCell={setHoverInfo}
                  />
                </Suspense>
              </Scene3DShell>
            ) : (
              currentStep && (
                <SearchCanvas2D
                  rows={rows}
                  cols={cols}
                  walls={walls}
                  weights={weights}
                  start={start}
                  goal={goal}
                  stepState={currentStep.state}
                  brush={brush}
                  onCellAction={handleCellAction}
                  showCosts={showCosts}
                />
              )
            )}
          </div>

          {/* Unified Legend (dual-coded text + color swatch) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />Start (S)</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />Goal / Path (G)</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />Frontier / Current</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />Explored</span>
            {algorithm === 'BIDIRECTIONAL' && (
              <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-violet-500" />Backward front</span>
            )}
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-slate-600" />Wall</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-amber-700/70" />Weighted (cost 5)</span>
          </div>

          <PlaybackBar
            stepIndex={stepIndex}
            totalSteps={trace.steps.length}
            isPlaying={isPlaying}
            speed={speed}
            viewMode={viewMode}
            onPlayToggle={() => {
              if (stepIndex >= trace.steps.length - 1) setStepIndex(0);
              setIsPlaying((p) => !p);
            }}
            onStepBack={() => {
              setIsPlaying(false);
              setStepIndex((i) => Math.max(0, i - 1));
            }}
            onStepForward={() => {
              setIsPlaying(false);
              setStepIndex((i) => Math.min(trace.steps.length - 1, i + 1));
            }}
            onSeek={(idx) => {
              setIsPlaying(false);
              setStepIndex(idx);
            }}
            onSpeedChange={setSpeed}
            onReset={() => {
              setIsPlaying(false);
              setStepIndex(0);
            }}
            onViewModeChange={setViewMode}
          />
        </div>

        {/* Right Deck: Explain Panel + Live Open/Closed Table */}
        <div className="lg:col-span-4 space-y-4">
          <ExplainPanel
            explanation={currentStep?.explanation}
            pseudocode={trace.pseudocode}
            algorithmName={trace.algorithmName}
          />

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Open &amp; Closed Frontier
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {currentStep?.state.openTable.length ?? 0} open · {currentStep?.state.nodesExpanded ?? 0} closed
              </span>
            </div>
            <div className="max-h-[220px] overflow-y-auto">
              <table className="w-full text-[11px] font-mono tabular-nums">
                <thead className="sticky top-0 bg-slate-50 dark:bg-[#0D121D] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-1.5 px-3 text-left font-medium">Cell</th>
                    <th className="py-1.5 px-2 text-right font-medium">g</th>
                    <th className="py-1.5 px-2 text-right font-medium">h</th>
                    <th className="py-1.5 px-3 text-right font-medium">f</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {(currentStep?.state.openTable ?? []).slice(0, 10).map((row) => (
                    <tr key={`o-${row.key}-${row.side ?? ''}`} className="text-slate-700 dark:text-slate-300">
                      <td className="py-1.5 px-3">
                        ({row.r},{row.c}) {row.side ? (row.side === 'forward' ? 'F' : 'B') : ''}
                      </td>
                      <td className="py-1.5 px-2 text-right">{row.g.toFixed(1)}</td>
                      <td className="py-1.5 px-2 text-right">{row.h.toFixed(1)}</td>
                      <td className="py-1.5 px-3 text-right font-semibold text-amber-600 dark:text-amber-400">
                        {row.f.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                  {currentStep && currentStep.state.openTable.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-3 px-3 text-center text-slate-500 dark:text-slate-400 font-sans">
                        Frontier is empty.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
