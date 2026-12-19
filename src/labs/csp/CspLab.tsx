import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  CSP_ALGO_LABELS,
  CspAlgorithmId,
  CspProblemId,
  runCsp,
} from '../../algorithms/csp';
import { PlaybackBar } from '../../components/PlaybackBar';
import { ExplainPanel } from '../../components/ExplainPanel';
import { Scene3DShell } from '../../components/Scene3DShell';
import { CspCanvas2D } from './CspCanvas2D';

const CspScene3D = React.lazy(() => import('./CspScene3D'));

interface CspLabProps {
  isDark: boolean;
  onLabCompleted?: (id: string) => void;
}

export function CspLab({ isDark, onLabCompleted }: CspLabProps) {
  const [problemId, setProblemId] = useState<CspProblemId>('map_australia');
  const [algorithm, setAlgorithm] = useState<CspAlgorithmId>('FORWARD_CHECKING');
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('3d');
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const trace = useMemo(() => runCsp(problemId, algorithm), [problemId, algorithm]);

  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [trace]);

  const currentStep = trace.steps[Math.min(stepIndex, Math.max(0, trace.steps.length - 1))];

  useEffect(() => {
    if (currentStep?.state.action === 'solved' && onLabCompleted) {
      onLabCompleted('csp');
    }
  }, [currentStep?.state.action, onLabCompleted]);

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const ms = Math.max(80, 560 / speed);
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

  const problem = trace.meta.problem;
  const totalVars = problem.variables.length;
  const assignedCount = Object.keys(currentStep?.state.assignments ?? {}).length;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">CSP Instance</span>
          <div className="flex items-center p-0.5 h-9 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'map_australia', label: 'Australia Map' },
                { id: 'map_pakistan', label: 'Pakistan Map' },
                { id: 'sudoku_4x4', label: '4×4 Sudoku' },
              ] as Array<{ id: CspProblemId; label: string }>
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProblemId(p.id)}
                className={`px-2.5 h-full text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  problemId === p.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1 min-w-[180px]">
          <label htmlFor="csp-algo" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Inference Solver
          </label>
          <select
            id="csp-algo"
            value={algorithm}
            onChange={(e) => setAlgorithm(e.target.value as CspAlgorithmId)}
            className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
          >
            {(Object.keys(CSP_ALGO_LABELS) as CspAlgorithmId[]).map((id) => (
              <option key={id} value={id}>
                {CSP_ALGO_LABELS[id]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 ml-auto text-[11px] text-slate-600 dark:text-slate-400">
          {problem.domain.map((val) => (
            <span key={val} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: problem.domainColors[val] }} />
              {problem.domainLabels[val]}
            </span>
          ))}
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Assigned', value: `${assignedCount} / ${totalVars}` },
          { label: 'Domain values pruned', value: currentStep?.state.prunedCount ?? 0 },
          { label: 'Backtracks', value: currentStep?.state.backtracks ?? 0 },
          { label: 'Constraint checks', value: currentStep?.state.checks ?? 0 },
          { label: 'Runtime', value: `${trace.metrics.runtimeMs} ms` },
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

      {/* Stage + Explain Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-3">
          <div className="h-[460px] w-full">
            {viewMode === '3d' && currentStep ? (
              <Scene3DShell
                isDark={isDark}
                defaultPosition={[0, 8.2, 8.8]}
                defaultTarget={[0, 0.3, 0.4]}
                focusTarget={currentStep.state.action === 'backtrack' ? currentStep.focusTarget : null}
                showFollowToggle
                tooltip={hoverInfo}
                onFallbackTo2D={() => setViewMode('2d')}
              >
                <Suspense fallback={null}>
                  <CspScene3D
                    problem={problem}
                    stepState={currentStep.state}
                    isDark={isDark}
                    onHover={setHoverInfo}
                  />
                </Suspense>
              </Scene3DShell>
            ) : (
              currentStep && (
                <CspCanvas2D problem={problem} stepState={currentStep.state} isDark={isDark} />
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
        </div>
      </div>
    </div>
  );
}
