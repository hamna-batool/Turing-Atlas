import { useState } from 'react';
import { BookOpen, Code2 } from 'lucide-react';
import { StepExplanation } from '../algorithms/trace';
import { MathTex } from './MathTex';

interface ExplainPanelProps {
  explanation: StepExplanation | undefined;
  pseudocode: string[];
  algorithmName: string;
}

export function ExplainPanel({ explanation, pseudocode, algorithmName }: ExplainPanelProps) {
  const [tab, setTab] = useState<'explain' | 'code'>('explain');

  const tagLabel: Record<string, { text: string; cls: string }> = {
    explore: { text: 'Exploring', cls: 'text-sky-600 dark:text-sky-400' },
    frontier: { text: 'Frontier Update', cls: 'text-sky-600 dark:text-sky-400' },
    prune: { text: 'Domain Pruned', cls: 'text-amber-600 dark:text-amber-400' },
    backtrack: { text: 'Backtracking', cls: 'text-rose-600 dark:text-rose-400' },
    improve: { text: 'Improved', cls: 'text-emerald-600 dark:text-emerald-400' },
    accept: { text: 'Accepted Move', cls: 'text-emerald-600 dark:text-emerald-400' },
    reject: { text: 'Rejected Move', cls: 'text-rose-600 dark:text-rose-400' },
    complete: { text: 'Solved', cls: 'text-emerald-600 dark:text-emerald-400' },
    fail: { text: 'Terminated', cls: 'text-rose-600 dark:text-rose-400' },
  };

  const badge = explanation?.highlightTag ? tagLabel[explanation.highlightTag] : null;

  return (
    <aside
      className="flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden"
      aria-label="Explain this step"
    >
      {/* Header & Tabs */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
          Explain this step
        </span>
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('explain')}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'explain'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3 h-3" />
            Reasoning
          </button>
          <button
            type="button"
            onClick={() => setTab('code')}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'code'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Code2 className="w-3 h-3" />
            Code View
          </button>
        </div>
      </div>

      {tab === 'explain' ? (
        <div className="p-4 space-y-4">
          {explanation ? (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{algorithmName}</span>
                  {badge && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${badge.cls}`}>{badge.text}</span>
                    </>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {explanation.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {explanation.summary}
                </p>
              </div>

              {/* Formula block */}
              <div className="px-3 py-2.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <MathTex latex={explanation.formulaLatex} block className="text-xs" />
              </div>

              {/* Current Variables Grid */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                {explanation.variables.map((v) => (
                  <div key={v.name} className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                      {v.name}
                    </span>
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                      {v.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a configuration and step forward to inspect algorithm reasoning.
            </p>
          )}
        </div>
      ) : (
        <div className="p-3 overflow-x-auto">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
            Active line highlighted in sync with the current step.
          </p>
          <pre className="text-[11px] leading-relaxed font-mono">
            {pseudocode.map((line, i) => {
              const active = explanation?.codeLine === i;
              return (
                <div
                  key={i}
                  className={`flex gap-3 px-2 py-0.5 rounded transition-colors ${
                    active
                      ? 'bg-sky-500/15 text-sky-900 dark:text-sky-200 font-medium'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span className="w-4 text-right text-slate-400 dark:text-slate-600 select-none tabular-nums">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre">{line}</span>
                </div>
              );
            })}
          </pre>
        </div>
      )}
    </aside>
  );
}
