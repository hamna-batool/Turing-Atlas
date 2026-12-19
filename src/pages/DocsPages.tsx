import React, { Suspense, useMemo, useState } from 'react';
import { APP_CONFIG, NavItem, RouteId, RUBRIC_CRITERIA } from '../config';
import { MathTex } from '../components/MathTex';
import { Scene3DShell } from '../components/Scene3DShell';
import { ArrowRight, ChevronDown, ChevronUp, Code2, Eye, EyeOff, Search } from 'lucide-react';
import {
  ARCHITECTURE_PILLARS,
  DOC_SECTIONS,
  DocPseudocodeBlock,
  DocSectionId,
  KEYBOARD_SHORTCUTS,
  TEST_SUITE_SUMMARY,
  VIVA_ITEMS,
  VivaCategory,
} from './docsData';

const ModuleScene3D = React.lazy(() => import('../components/ModuleScenes3D'));

function PseudocodeViewer({ blocks }: { blocks: DocPseudocodeBlock[] }) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const current = blocks[activeTab] ?? blocks[0];

  return (
    <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer py-1"
        aria-expanded={open}
      >
        <span className="inline-flex items-center gap-1.5">
          <Code2 className="w-3.5 h-3.5" />
          Synced Pseudocode ({blocks.length} {blocks.length === 1 ? 'routine' : 'routines'})
        </span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {open && (
        <div className="mt-3 space-y-2.5">
          {blocks.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {blocks.map((b, i) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => setActiveTab(i)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                    i === activeTab
                      ? 'border-sky-500/60 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          <pre className="p-4 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 overflow-x-auto text-[11px] leading-relaxed font-mono text-slate-800 dark:text-slate-200">
            {current.lines.map((line, idx) => (
              <div key={idx} className="flex gap-3">
                <span className="select-none w-5 text-right text-slate-400 dark:text-slate-600 shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="whitespace-pre">{line}</span>
              </div>
            ))}
          </pre>
        </div>
      )}
    </div>
  );
}

const DOC_TABS: Array<{ id: DocSectionId; label: string }> = [
  { id: 'all', label: 'All Sections' },
  { id: 'architecture', label: 'Architecture & Tests' },
  { id: 'search', label: 'Search' },
  { id: 'optimization', label: 'Optimization' },
  { id: 'csp', label: 'CSP' },
  { id: 'neural', label: 'Neural Eval' },
];

export function DocsPage({ onNavigate }: { onNavigate?: (route: RouteId) => void }) {
  const [filter, setFilter] = useState<DocSectionId>('all');

  const showArch = filter === 'all' || filter === 'architecture';
  const visibleSections = DOC_SECTIONS.filter((s) => filter === 'all' || s.id === filter);

  return (
    <div className="space-y-7 max-w-5xl">
      <div className="space-y-2">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {APP_CONFIG.COURSE_CODE} · {APP_CONFIG.PROGRAM} · Technical Reference
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Algorithm Documentation
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-3xl">
          Theory, exact equations, complexity bounds, preset walkthroughs, implementation edge cases, and live pseudocode synced directly from <code className="font-mono text-xs text-slate-800 dark:text-slate-200">/src/algorithms</code> inside {APP_CONFIG.TITLE}.
        </p>
      </div>

      {/* Section Filter Tabs */}
      <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-200 dark:border-slate-800" role="tablist" aria-label="Documentation sections">
        {DOC_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-sky-500/60 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Architecture, Verification & Shortcuts */}
      {showArch && (
        <section className="p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-5">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
              SYSTEM OVERVIEW
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Trace-Driven Architecture &amp; Verification
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Every visual step in both 2D and 3D views replays precomputed snapshots emitted by pure TypeScript functions — guaranteeing reproducible viva demos with zero hidden AI API calls.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ARCHITECTURE_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="p-4 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-1"
              >
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {pillar.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="lg:col-span-2 space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Automated Unit Test Coverage (18 passing assertions)
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-[#0B0F17]">
                {TEST_SUITE_SUMMARY.map((row) => (
                  <div key={row.group} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-xs">
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 shrink-0 w-40">
                      {row.group}
                    </span>
                    <span className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      {row.checks}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Playback &amp; App Shortcuts
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-[#0B0F17]">
                {KEYBOARD_SHORTCUTS.map((sc) => (
                  <div key={sc.keys} className="px-3.5 py-2.5 space-y-1 text-xs">
                    <kbd className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      {sc.keys}
                    </kbd>
                    <p className="text-slate-600 dark:text-slate-400 leading-snug">
                      {sc.action}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Detailed Algorithm Domain Sections */}
      {visibleSections.map((sec) => (
        <section
          key={sec.id}
          className="p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                SECTION {sec.number}
              </div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {sec.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{sec.subtitle}</p>
            </div>
            {sec.labRoute && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate(sec.labRoute!)}
                className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                {sec.labLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {sec.objective}
          </p>

          {/* Key Equations Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sec.formulas.map((f) => (
              <div
                key={f.label}
                className="px-4 py-3 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-1.5 overflow-x-auto"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{f.label}</div>
                <MathTex latex={f.latex} block className="text-xs" />
              </div>
            ))}
          </div>

          {/* Complexity Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Algorithm / Stage</th>
                  <th className="py-2 px-3 font-medium">Time</th>
                  <th className="py-2 px-3 font-medium">Space</th>
                  <th className="py-2 pl-3 font-medium">Key Property</th>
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

          {/* Presets & Implementation Details */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Presets &amp; Worked Scenarios
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {sec.presets.map((p) => (
                  <li key={p.name} className="leading-relaxed">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{p.name}: </span>
                    {p.purpose}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Implementation Details &amp; Edge Cases
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                {sec.implementationNotes.map((note) => (
                  <li key={note} className="leading-relaxed">{note}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Limitation */}
          <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
            <strong className="text-slate-700 dark:text-slate-200">Known Limitation: </strong>
            {sec.limitation}
          </p>

          {/* Synced Pseudocode */}
          <PseudocodeViewer blocks={sec.pseudocode} />
        </section>
      ))}
    </div>
  );
}

const VIVA_CATEGORIES: VivaCategory[] = [
  'All',
  'Architecture',
  'Search',
  'Optimization',
  'CSP',
  'Neural Eval',
];

export function VivaPage({ onNavigate }: { onNavigate?: (route: RouteId) => void }) {
  const [category, setCategory] = useState<VivaCategory>('All');
  const [query, setQuery] = useState('');
  const [quizMode, setQuizMode] = useState(false);
  const [openIds, setOpenIds] = useState<number[]>(() => VIVA_ITEMS.slice(0, 5).map((v) => v.id));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VIVA_ITEMS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.followUp.toLowerCase().includes(q) ||
        item.rubricRef.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const toggleItem = (id: number) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleQuizMode = () => {
    setQuizMode((prev) => {
      const next = !prev;
      setOpenIds(next ? [] : filtered.map((i) => i.id));
      return next;
    });
  };

  const expandAll = () => setOpenIds(filtered.map((i) => i.id));
  const collapseAll = () => setOpenIds([]);

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="space-y-2">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {APP_CONFIG.COMPETITION} · {APP_CONFIG.COURSE_CODE} Defense Bank
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Viva Preparation Guide
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-3xl">
          {VIVA_ITEMS.length} structured defense questions with direct spoken answers, equations, likely examiner follow-ups, and one-click jumps to demonstrate each concept live inside {APP_CONFIG.TITLE}.
        </p>
      </div>

      {/* Controls Bar */}
      <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter questions, formulas, or topics..."
              aria-label="Search viva questions"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleQuizMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                quizMode
                  ? 'border-amber-500/60 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {quizMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {quizMode ? 'Quiz Mode Active' : 'Quiz Mode'}
            </button>
            <button
              type="button"
              onClick={expandAll}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Expand all
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Collapse all
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/70">
          {VIVA_CATEGORIES.map((cat) => {
            const active = category === cat;
            const count = cat === 'All' ? VIVA_ITEMS.length : VIVA_ITEMS.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-sky-500/60 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat} <span className="font-mono text-[10px] opacity-70 ml-1">{count}</span>
              </button>
            );
          })}
          <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Showing {filtered.length} of {VIVA_ITEMS.length}
          </span>
        </div>
      </div>

      {/* Viva Q&A List */}
      {filtered.length === 0 ? (
        <div className="p-8 text-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] text-xs text-slate-500 dark:text-slate-400">
          No viva questions match &ldquo;{query}&rdquo;. Clear the search box or pick another category.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
          {filtered.map((item) => {
            const isOpen = openIds.includes(item.id);
            return (
              <div key={item.id} className="p-5">
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-expanded={isOpen}
                  className="w-full text-left flex items-start justify-between gap-4 cursor-pointer group"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Q{String(item.id).padStart(2, '0')} · {item.category} · {item.rubricRef}
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                      {item.question}
                    </h2>
                  </div>
                  <span className="text-slate-400 dark:text-slate-500 mt-1 shrink-0">
                    {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>

                {isOpen && (
                  <div className="mt-3.5 space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800/70">
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                      {item.answer}
                    </p>

                    {item.formula && (
                      <div className="px-4 py-2.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 overflow-x-auto">
                        <MathTex latex={item.formula} block className="text-xs" />
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                      <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-2xl">
                        <strong className="text-slate-700 dark:text-slate-200">Likely follow-up: </strong>
                        {item.followUp}
                      </p>

                      {item.demoRoute && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate(item.demoRoute!)}
                          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 text-[11px] font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer shrink-0"
                        >
                          {item.demoLabel ?? 'Open live lab'}
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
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
