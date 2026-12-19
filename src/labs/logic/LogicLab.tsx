import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, CheckCircle2, XCircle, Table2, GitBranch } from 'lucide-react';
import {
  buildTruthTable,
  LOGIC_PRESETS,
  LOGIC_SOLVER_LABELS,
  LogicSolverId,
  runLogic,
} from '../../algorithms/logic';
import { PlaybackBar } from '../../components/PlaybackBar';
import { ExplainPanel } from '../../components/ExplainPanel';
import { Scene3DShell } from '../../components/Scene3DShell';
import { MathTex } from '../../components/MathTex';
import { LogicCanvas2D } from './LogicCanvas2D';

const LogicScene3D = React.lazy(() => import('./LogicScene3D'));

interface LogicLabProps {
  isDark: boolean;
  onLabCompleted?: (id: string) => void;
}

const TRUTH_PRESETS = [
  { label: 'Modus Ponens', expr: '((P -> Q) & P) -> Q' },
  { label: 'De Morgan', expr: '~(P | Q) <-> (~P & ~Q)' },
  { label: 'Contrapositive', expr: '(P -> Q) <-> (~Q -> ~P)' },
  { label: 'Contradiction', expr: 'P & ~P' },
  { label: 'XOR', expr: '(P | Q) & ~(P & Q)' },
];

const OPERATORS = ['¬', '∧', '∨', '→', '↔', '(', ')'];

export function LogicLab({ isDark, onLabCompleted }: LogicLabProps) {
  const [labTab, setLabTab] = useState<'kb' | 'truth'>('kb');

  // KB Reasoning state
  const [presetId, setPresetId] = useState(LOGIC_PRESETS[1].id); // Default to Wumpus World Mini to showcase Resolution
  const [kbLines, setKbLines] = useState<string[]>(LOGIC_PRESETS[1].kb);
  const [newSentence, setNewSentence] = useState('');
  const [query, setQuery] = useState(LOGIC_PRESETS[1].query);
  const [solver, setSolver] = useState<LogicSolverId>('RESOLUTION');
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('3d');
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1.5);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'proof' | 'cnf'>('proof');

  // Truth Table state
  const [formulaInput, setFormulaInput] = useState(TRUTH_PRESETS[0].expr);

  const traceResult = useMemo(() => {
    try {
      const trace = runLogic(kbLines, query, solver);
      return { trace, error: null as string | null };
    } catch (err) {
      return { trace: null, error: err instanceof Error ? err.message : 'Invalid logic syntax' };
    }
  }, [kbLines, query, solver]);

  const truthResult = useMemo(() => {
    try {
      return { data: buildTruthTable(formulaInput, 6), error: null as string | null };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Invalid formula' };
    }
  }, [formulaInput]);

  const trace = traceResult.trace;

  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [trace]);

  const currentStep = trace?.steps[Math.min(stepIndex, Math.max(0, (trace?.steps.length ?? 1) - 1))];

  useEffect(() => {
    if (currentStep?.state.done && onLabCompleted) {
      onLabCompleted('kr');
    }
  }, [currentStep?.state.done, onLabCompleted]);

  useEffect(() => {
    if (!isPlaying || !trace || labTab !== 'kb') return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const ms = Math.max(180, 900 / speed);
    const id = window.setTimeout(() => {
      setStepIndex((i) => Math.min(i + 1, trace.steps.length - 1));
    }, ms);
    return () => window.clearTimeout(id);
  }, [isPlaying, stepIndex, speed, trace, labTab]);

  useEffect(() => {
    if (labTab !== 'kb' || !trace) return;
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
  }, [labTab, trace]);

  const applyPreset = (id: string) => {
    const p = LOGIC_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPresetId(id);
    setKbLines([...p.kb]);
    setQuery(p.query);
  };

  const handleAddSentence = () => {
    const trimmed = newSentence.trim();
    if (!trimmed) return;
    setKbLines((prev) => [...prev, trimmed]);
    setNewSentence('');
    setPresetId('custom');
  };

  const activePreset = LOGIC_PRESETS.find((p) => p.id === presetId);
  const proofNodes = useMemo(() => {
    if (!trace || !currentStep) return [];
    const showAll = currentStep.state.done && trace.meta.proofNodeIds.length > 0;
    const list = showAll
      ? currentStep.state.nodes.filter((n) => trace.meta.proofNodeIds.includes(n.id))
      : currentStep.state.nodes;
    return list;
  }, [trace, currentStep]);

  return (
    <div className="space-y-4">
      {/* Top Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center p-1 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          role="tablist"
          aria-label="Logic lab mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={labTab === 'kb'}
            onClick={() => setLabTab('kb')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              labTab === 'kb'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            KB &amp; Resolution Proofs
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={labTab === 'truth'}
            onClick={() => setLabTab('truth')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              labTab === 'truth'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Truth Table &amp; CNF
          </button>
        </div>

        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          Syntax: <span className="text-slate-700 dark:text-slate-300">~ / ¬</span> NOT ·{' '}
          <span className="text-slate-700 dark:text-slate-300">&amp; / ∧</span> AND ·{' '}
          <span className="text-slate-700 dark:text-slate-300">| / ∨</span> OR ·{' '}
          <span className="text-slate-700 dark:text-slate-300">-&gt; / →</span> IMPLIES ·{' '}
          <span className="text-slate-700 dark:text-slate-300">&lt;-&gt; / ↔</span> IFF
        </div>
      </div>

      {labTab === 'kb' ? (
        <div className="space-y-4">
          {/* Controls Header */}
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1 min-w-[200px]">
                <label htmlFor="logic-preset" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Knowledge Base Preset
                </label>
                <select
                  id="logic-preset"
                  value={presetId}
                  onChange={(e) => applyPreset(e.target.value)}
                  className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                >
                  {LOGIC_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  {presetId === 'custom' && <option value="custom">Custom KB</option>}
                </select>
              </div>

              <div className="flex flex-col gap-1 min-w-[190px]">
                <label htmlFor="logic-solver" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Inference Method
                </label>
                <select
                  id="logic-solver"
                  value={solver}
                  onChange={(e) => setSolver(e.target.value as LogicSolverId)}
                  className="h-9 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(LOGIC_SOLVER_LABELS) as LogicSolverId[]).map((id) => (
                    <option key={id} value={id}>
                      {LOGIC_SOLVER_LABELS[id]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1 flex-1 min-w-[170px]">
                <label htmlFor="logic-query" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Query (Q) to prove
                </label>
                <input
                  id="logic-query"
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPresetId('custom');
                  }}
                  placeholder="e.g. P22 or Alert"
                  className="h-9 px-3 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
            </div>

            {activePreset && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activePreset.description} <span className="text-slate-700 dark:text-slate-300">{activePreset.highlightNote}</span>
              </p>
            )}

            {/* Editable KB sentences */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Knowledge Base Sentences ({kbLines.length})
                </span>
                <div className="flex items-center gap-1">
                  {OPERATORS.map((op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => setNewSentence((s) => `${s}${op}`)}
                      className="w-6 h-6 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title={`Insert ${op}`}
                    >
                      {op}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {kbLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-xs font-mono text-slate-800 dark:text-slate-200"
                  >
                    <span className="text-[10px] text-slate-400">{idx + 1}.</span>
                    <span>{line}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setKbLines((prev) => prev.filter((_, i) => i !== idx));
                        setPresetId('custom');
                      }}
                      aria-label={`Remove sentence ${idx + 1}`}
                      className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSentence}
                  onChange={(e) => setNewSentence(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddSentence();
                  }}
                  placeholder="Add rule or fact, e.g. Alarm -> Evacuate"
                  aria-label="Add knowledge base sentence"
                  className="flex-1 h-8 px-3 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
                <button
                  type="button"
                  onClick={handleAddSentence}
                  className="inline-flex items-center gap-1 px-3 h-8 text-xs font-medium rounded-md bg-sky-600 hover:bg-sky-500 text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            {traceResult.error && (
              <div className="px-3 py-2 rounded-md border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 font-mono">
                Syntax error: {traceResult.error}
              </div>
            )}
          </div>

          {trace && currentStep && (
            <>
              {/* Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Entailment Result</div>
                  <div
                    className={`text-sm font-semibold font-mono mt-0.5 inline-flex items-center gap-1 ${
                      trace.meta.entailed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {trace.meta.entailed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {trace.meta.entailed ? 'KB ⊨ Q' : 'KB ⊭ Q'}
                  </div>
                </div>
                <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Clauses / Nodes</div>
                  <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {currentStep.state.clauseCount}
                  </div>
                </div>
                <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Derived steps</div>
                  <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {currentStep.state.resolventsCount}
                  </div>
                </div>
                <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">KB Structure</div>
                  <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 mt-0.5">
                    {trace.meta.isHornKB ? 'Horn KB' : 'General CNF'}
                  </div>
                </div>
                <div className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Runtime</div>
                  <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {trace.metrics.runtimeMs} ms
                  </div>
                </div>
              </div>

              {/* Counterexample Model Callout */}
              {currentStep.state.done && !trace.meta.entailed && trace.meta.counterexample && (
                <div className="px-4 py-3 rounded-lg border border-rose-500/40 bg-rose-500/8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                  <span className="font-semibold text-rose-700 dark:text-rose-300">
                    Counterexample model (KB = True, Q = False):
                  </span>
                  <div className="flex flex-wrap gap-2 font-mono">
                    {Object.entries(trace.meta.counterexample).map(([sym, val]) => (
                      <span
                        key={sym}
                        className="px-2 py-0.5 rounded bg-white/80 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                      >
                        {sym} = <strong className={val ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>{val ? 'T' : 'F'}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Stage + Explain Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-8 space-y-3">
                  <div className="h-[460px] w-full">
                    {viewMode === '3d' ? (
                      <Scene3DShell
                        isDark={isDark}
                        defaultPosition={[0, 5.8, 10.6]}
                        defaultTarget={[0, 1.8, 0]}
                        focusTarget={currentStep.focusTarget}
                        showFollowToggle
                        tooltip={hoverInfo}
                        onFallbackTo2D={() => setViewMode('2d')}
                      >
                        <Suspense fallback={null}>
                          <LogicScene3D stepState={currentStep.state} isDark={isDark} onHover={setHoverInfo} />
                        </Suspense>
                      </Scene3DShell>
                    ) : (
                      <LogicCanvas2D stepState={currentStep.state} isDark={isDark} />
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
                    explanation={currentStep.explanation}
                    pseudocode={trace.pseudocode}
                    algorithmName={trace.algorithmName}
                  />
                </div>
              </div>

              {/* Proof Trace & CNF Conversion Drawer */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
                <div className="flex items-center gap-4 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setDetailTab('proof')}
                    className={`text-xs font-semibold pb-0.5 border-b-2 transition-colors cursor-pointer ${
                      detailTab === 'proof'
                        ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {currentStep.state.done && trace.meta.proofNodeIds.length > 0
                      ? `Minimal Proof Steps (${proofNodes.length})`
                      : `Clause Store (${proofNodes.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTab('cnf')}
                    className={`text-xs font-semibold pb-0.5 border-b-2 transition-colors cursor-pointer ${
                      detailTab === 'cnf'
                        ? 'border-sky-500 text-sky-600 dark:text-sky-400'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    CNF Conversion Breakdown
                  </button>
                </div>

                {detailTab === 'proof' ? (
                  <div className="overflow-x-auto max-h-[280px]">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50 dark:bg-[#0D121D] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2 px-4 font-medium w-16">ID</th>
                          <th className="py-2 px-3 font-medium">Clause / Fact</th>
                          <th className="py-2 px-3 font-medium">Origin</th>
                          <th className="py-2 px-4 font-medium">Justification</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {proofNodes.map((n) => (
                          <tr
                            key={n.id}
                            className={
                              n.source === 'empty'
                                ? 'bg-rose-500/8'
                                : n.source === 'goal'
                                  ? 'bg-emerald-500/8'
                                  : ''
                            }
                          >
                            <td className="py-2 px-4 font-mono text-slate-500 tabular-nums">C{n.id}</td>
                            <td className="py-2 px-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                              <MathTex latex={n.latex} />
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400 capitalize whitespace-nowrap">
                              {n.source === 'neg_query' ? '¬Query' : n.source === 'empty' ? 'Contradiction' : n.source}
                            </td>
                            <td className="py-2 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {n.parents
                                ? `Resolve C${n.parents[0]}, C${n.parents[1]}${n.pivot ? ` on ${n.pivot}` : ''}`
                                : n.ruleNote ?? (n.source === 'neg_query' ? 'Negated query premise' : 'KB axiom')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {trace.meta.cnfSteps.map((st, idx) => (
                      <div key={idx} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-xs">
                        <span className="font-mono font-medium text-slate-800 dark:text-slate-200 sm:w-64 shrink-0">
                          {st.stage}
                        </span>
                        <span className="font-mono text-slate-600 dark:text-slate-400">
                          {st.clauses.join('  ∧  ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        /* Truth Table & CNF Evaluator Tab */
        <div className="space-y-4">
          <div className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1 space-y-1">
                <label htmlFor="truth-formula" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Propositional Formula (up to 6 variables)
                </label>
                <input
                  id="truth-formula"
                  type="text"
                  value={formulaInput}
                  onChange={(e) => setFormulaInput(e.target.value)}
                  placeholder="((P -> Q) & P) -> Q"
                  className="w-full h-9 px-3 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>

              <div className="flex items-center gap-1">
                {OPERATORS.map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setFormulaInput((s) => `${s}${op}`)}
                    className="w-8 h-9 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {op}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {TRUTH_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setFormulaInput(p.expr)}
                  className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {truthResult.error && (
              <div className="px-3 py-2 rounded-md border border-rose-500/40 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 font-mono">
                {truthResult.error}
              </div>
            )}
          </div>

          {truthResult.data && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-1.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Rendered Formula</div>
                  <MathTex latex={truthResult.data.latex} block className="text-sm" />
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Semantic Classification</div>
                  <div
                    className={`text-lg font-bold font-mono ${
                      truthResult.data.classification === 'Tautology'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : truthResult.data.classification === 'Contradiction'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {truthResult.data.classification}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    True in {truthResult.data.trueCount} / {truthResult.data.rows.length} interpretations
                  </div>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-1.5">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Equivalent CNF Clauses</div>
                  <div className="text-xs font-mono text-slate-800 dark:text-slate-200 break-words">
                    {truthResult.data.cnfClauses.length > 0
                      ? truthResult.data.cnfClauses.join('  ∧  ')
                      : '⊤ (all clauses are tautologies)'}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] max-h-[440px]">
                <table className="w-full text-xs text-center border-collapse font-mono tabular-nums">
                  <thead className="sticky top-0 bg-slate-50 dark:bg-[#0D121D] border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="py-2.5 px-3 text-slate-400 font-normal">#</th>
                      {truthResult.data.variables.map((v) => (
                        <th key={v} className="py-2.5 px-3 font-semibold">{v}</th>
                      ))}
                      <th className="py-2.5 px-4 text-left font-semibold text-slate-900 dark:text-slate-100">
                        {truthResult.data.pretty}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {truthResult.data.rows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                        {truthResult.data!.variables.map((v) => (
                          <td
                            key={v}
                            className={`py-2 px-3 font-semibold ${
                              row.assignment[v]
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {row.assignment[v] ? 'T' : 'F'}
                          </td>
                        ))}
                        <td
                          className={`py-2 px-4 text-left font-bold ${
                            row.result
                              ? 'bg-emerald-500/8 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-500/8 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {row.result ? 'T' : 'F'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
