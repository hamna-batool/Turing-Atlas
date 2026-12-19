import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';
import {
  LANDSCAPE_INFO,
  LandscapeId,
  OPT_ALGO_LABELS,
  OptAlgorithmId,
  OptProblemId,
  runOptimization,
} from '../../algorithms/optimization';
import { PlaybackBar } from '../../components/PlaybackBar';
import { ExplainPanel } from '../../components/ExplainPanel';
import { Scene3DShell } from '../../components/Scene3DShell';
import { OptimizationCanvas2D } from './OptimizationCanvas2D';

const OptimizationScene3D = React.lazy(() => import('./OptimizationScene3D'));

interface OptimizationLabProps {
  isDark: boolean;
  onLabCompleted?: (id: string) => void;
}

export function OptimizationLab({ isDark, onLabCompleted }: OptimizationLabProps) {
  const [problem, setProblem] = useState<OptProblemId>('landscape');
  const [algorithm, setAlgorithm] = useState<OptAlgorithmId>('SIMULATED_ANNEALING');
  const [landscape, setLandscape] = useState<LandscapeId>('rastrigin');
  const [seed, setSeed] = useState(42);
  const [initialTemp, setInitialTemp] = useState(14);
  const [coolingRate, setCoolingRate] = useState(0.93);
  const [populationSize, setPopulationSize] = useState(20);
  const [cityCount, setCityCount] = useState(10);
  const [nQueens, setNQueens] = useState(6);

  const [viewMode, setViewMode] = useState<'2d' | '3d'>('3d');
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2.5);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const trace = useMemo(
    () =>
      runOptimization({
        problem,
        algorithm,
        landscape,
        seed,
        iterations: problem === 'tsp' ? 55 : problem === 'nqueens' ? 50 : 45,
        initialTemp,
        coolingRate,
        populationSize,
        mutationRate: 0.25,
        stepSize: 0.35,
        cityCount,
        nQueens,
      }),
    [problem, algorithm, landscape, seed, initialTemp, coolingRate, populationSize, cityCount, nQueens],
  );

  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [trace]);

  const currentStep = trace.steps[Math.min(stepIndex, Math.max(0, trace.steps.length - 1))];

  useEffect(() => {
    if (currentStep?.state.done && onLabCompleted) {
      onLabCompleted('optimization');
    }
  }, [currentStep?.state.done, onLabCompleted]);

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const ms = Math.max(45, 380 / speed);
    const id = window.setTimeout(() => {
      setStepIndex((i) => Math.min(i + 1, trace.steps.length - 1));
    }, ms);
    return () => window.clearTimeout(id);
  }, [isPlaying, stepIndex, speed, trace.steps.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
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

  return (
    <div className="space-y-4">
      {/* Parameter Controls Bar */}
      <div className="flex flex-wrap items-end gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Problem Domain</span>
          <div className="flex items-center p-0.5 h-9 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'landscape', label: '3D Landscape' },
                { id: 'tsp', label: 'TSP Tour' },
                { id: 'nqueens', label: 'N-Queens' },
              ] as Array<{ id: OptProblemId; label: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProblem(p.id)}
                className={`px-2.5 h-full text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  problem === p.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1 min-w-[165px]">
          <label htmlFor="opt-algo" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Algorithm
          </label>
          <select
            id="opt-algo"
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as OptAlgorithmId)}
            className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
          >
            {(Object.keys(OPT_ALGO_LABELS) as OptAlgorithmId[]).map((id) => (
              <option key={id} value={id}>
                {OPT_ALGO_LABELS[id]}
              </option>
            ))}
          </select>
        </div>

        {problem === 'landscape' && (
          <div className="flex flex-col gap-1 min-w-[130px]">
            <label htmlFor="opt-land" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Surface
            </label>
            <select
              id="opt-land"
              value={landscape}
              onChange={(e) => setLandscape(e.target.value as LandscapeId)}
              className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(LANDSCAPE_INFO) as LandscapeId[]).map((id) => (
                <option key={id} value={id}>
                  {LANDSCAPE_INFO[id].name}
                </option>
              ))}
            </select>
          </div>
        )}

        {algorithm === 'SIMULATED_ANNEALING' && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="opt-temp" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                Initial T₀: {initialTemp}
              </label>
              <input
                id="opt-temp"
                type="range"
                min={2}
                max={30}
                value={initialTemp}
                onChange={(e) => setInitialTemp(Number(e.target.value))}
                className="w-24 accent-sky-500"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="opt-cool" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                Cooling α: {coolingRate.toFixed(2)}
              </label>
              <input
                id="opt-cool"
                type="range"
                min={0.82}
                max={0.99}
                step={0.01}
                value={coolingRate}
                onChange={(e) => setCoolingRate(Number(e.target.value))}
                className="w-24 accent-sky-500"
              />
            </div>
          </>
        )}

        {(algorithm === 'GENETIC' || algorithm === 'PSO') && (
          <div className="flex flex-col gap-1">
            <label htmlFor="opt-pop" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {algorithm === 'PSO' ? 'Swarm size' : 'Population'}: {populationSize}
            </label>
            <input
              id="opt-pop"
              type="range"
              min={8}
              max={36}
              value={populationSize}
              onChange={(e) => setPopulationSize(Number(e.target.value))}
              className="w-24 accent-sky-500"
            />
          </div>
        )}

        {problem === 'tsp' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="opt-cities" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Cities: {cityCount}
            </label>
            <input
              id="opt-cities"
              type="range"
              min={6}
              max={15}
              value={cityCount}
              onChange={(e) => setCityCount(Number(e.target.value))}
              className="w-20 accent-sky-500"
            />
          </div>
        )}

        {problem === 'nqueens' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="opt-nq" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              Board N: {nQueens}
            </label>
            <input
              id="opt-nq"
              type="range"
              min={4}
              max={9}
              value={nQueens}
              onChange={(e) => setNQueens(Number(e.target.value))}
              className="w-20 accent-sky-500"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => setSeed((s) => s + 7)}
          className="h-9 px-3 ml-auto text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          New seed ({seed})
        </button>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="h-[460px] w-full">
            {viewMode === '3d' && currentStep ? (
              <Scene3DShell
                isDark={isDark}
                defaultPosition={problem === 'landscape' ? [9.5, 8.5, 9.5] : [0, 9.5, 9.5]}
                defaultTarget={[0, problem === 'landscape' ? 1.2 : 0.2, 0]}
                tooltip={hoverInfo}
                onFallbackTo2D={() => setViewMode('2d')}
              >
                <Suspense fallback={null}>
                  <OptimizationScene3D
                    stepState={currentStep.state}
                    meta={trace.meta}
                    algorithm={algorithm}
                    isDark={isDark}
                    onHover={setHoverInfo}
                  />
                </Suspense>
              </Scene3DShell>
            ) : (
              currentStep && (
                <OptimizationCanvas2D
                  stepState={currentStep.state}
                  meta={trace.meta}
                  algorithm={algorithm}
                  isDark={isDark}
                />
              )
            )}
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

        <div className="lg:col-span-4 space-y-4">
          <ExplainPanel
            explanation={currentStep?.explanation}
            pseudocode={trace.pseudocode}
            algorithmName={trace.algorithmName}
          />

          {/* Live Convergence Chart */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Convergence Curve
              </span>
              <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                best {currentStep?.state.bestValue ?? 0}
              </span>
            </div>
            <div className="h-[175px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={currentStep?.state.history ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1E293B' : '#E2E8F0'} />
                  <XAxis dataKey="step" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} width={36} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0B0F17' : '#FFFFFF',
                      border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                      fontSize: '11px',
                    }}
                  />
                  <Line type="monotone" dataKey="current" stroke="#38BDF8" dot={false} strokeWidth={1.75} name="Current" isAnimationActive={false} />
                  <Line type="monotone" dataKey="best" stroke="#10B981" dot={false} strokeWidth={2.25} name="Best" isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
