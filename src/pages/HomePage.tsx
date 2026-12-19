import React, { Suspense } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Compass, ExternalLink, Layers, Sparkles } from 'lucide-react';
import { APP_CONFIG, RouteId, RUBRIC_CRITERIA } from '../config';
import { Scene3DShell } from '../components/Scene3DShell';
import { NeuralLossChart } from '../components/NeuralLossChart';
import { TuringAtlasLogo } from '../components/TuringAtlasLogo';

const HeroSearch3D = React.lazy(() => import('../components/HeroSearch3D'));
const HeroOpt3D = React.lazy(() => import('../components/HeroOpt3D'));
const HeroCsp3D = React.lazy(() => import('../components/HeroCsp3D'));
const ModuleScene3D = React.lazy(() => import('../components/ModuleScenes3D'));

interface HomePageProps {
  isDark: boolean;
  completedLabs: string[];
  onNavigate: (route: RouteId) => void;
}

export function HomePage({ isDark, completedLabs, onNavigate }: HomePageProps) {
  const readyLabs: Array<{
    id: RouteId;
    title: string;
    subtitle: string;
    description: string;
    highlights: string[];
  }> = [
    {
      id: 'search',
      title: '01. Search Lab',
      subtitle: '6 algorithms · 3 heuristics · 2D & 3D',
      description:
        'Draw walls and terrain weights, then replay BFS, DFS, UCS, Greedy, A*, and Bidirectional BFS with live g/h/f tables and rising 3D cost towers.',
      highlights: ['Manhattan / Euclidean / Chebyshev', 'Live Open & Closed sets', 'Glowing 3D path tube'],
    },
    {
      id: 'optimization',
      title: '02. Optimization Lab',
      subtitle: '4 solvers · 3 problem domains',
      description:
        'Watch Hill Climbing, Simulated Annealing, Genetic Algorithm, and PSO navigate 3D fitness landscapes, shorten TSP tours, and resolve N-Queens attacks.',
      highlights: ['Rastrigin, Himmelblau, Ackley', 'Velocity trails & cooling schedule', 'Live convergence curve'],
    },
    {
      id: 'csp',
      title: '03. CSP Lab',
      subtitle: 'Backtracking · Forward Checking · AC-3',
      description:
        'Inspect floating 3D domain cubes disappearing as Forward Checking and AC-3 prune inconsistent values on map colouring and 4×4 Sudoku.',
      highlights: ['Australia & Pakistan maps', '4×4 Sudoku with pencil marks', 'Backtrack rewind focus'],
    },
    {
      id: 'kr',
      title: '04. KR & Logic Lab',
      subtitle: 'Resolution · Chaining · Truth Tables',
      description:
        'Edit propositional knowledge bases, inspect CNF steps and truth tables, and trace resolution refutation proofs rising into a 3D contradiction tower.',
      highlights: ['Wumpus non-Horn resolution', 'Forward & backward chaining', 'Counterexample model finder'],
    },
  ];

  const totalMarks = RUBRIC_CRITERIA.reduce((sum, r) => sum + r.marks, 0);
  const activeCount = completedLabs.length;

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5 py-2">
          <div className="inline-flex items-center gap-3.5 text-xs text-slate-500 dark:text-slate-400">
            <TuringAtlasLogo size={44} />
            <div className="leading-snug">
              <div className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
                {APP_CONFIG.TITLE}
              </div>
              <div>
                {APP_CONFIG.COURSE_CODE} · {APP_CONFIG.COURSE_NAME} · {APP_CONFIG.PROGRAM}
              </div>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.1]">
            Interactive algorithms you can inspect and defend
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            Every technique in {APP_CONFIG.TITLE} runs from scratch in pure TypeScript and emits a deterministic step-by-step trace. Both 2D diagrams and 3D WebGL scenes replay the exact same state alongside live formulas and pseudocode.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-sky-600 hover:bg-sky-500 text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Open Search Lab
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href={APP_CONFIG.NEURAL_EVAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-emerald-500/50 text-emerald-700 dark:text-emerald-300 bg-emerald-500/8 hover:bg-emerald-500/15 transition-colors whitespace-nowrap"
            >
              {APP_CONFIG.NEURAL_EVAL_LABEL}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap cursor-pointer"
            >
              Rubric ({totalMarks} marks)
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 h-[320px] sm:h-[360px] lg:h-[380px]">
          <Scene3DShell
            isDark={isDark}
            defaultPosition={[9.2, 8.2, 9.6]}
            defaultTarget={[0, 0.25, 0]}
            hideControlsOverlay
          >
            <Suspense fallback={null}>
              <HeroSearch3D isDark={isDark} />
            </Suspense>
          </Scene3DShell>
        </div>
      </section>

      {/* Quiet Key Facts Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4 border-y border-slate-200 dark:border-slate-800 py-5">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Active algorithms</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">17</div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Active laboratories</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">4 / 4</div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Completed this session</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
            {activeCount} / 4
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Core logic APIs</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">0 external</div>
        </div>
      </section>

      {/* Implemented Labs Grid */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Interactive Laboratories
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Phases (a), (b) &amp; KR Logic ready
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {readyLabs.map((lab, idx) => {
            const done = completedLabs.includes(lab.id);
            const camPos: [number, number, number] =
              lab.id === 'search'
                ? [9.6, 8.8, 10.2]
                : lab.id === 'optimization'
                  ? [6.4, 5.8, 6.4]
                  : lab.id === 'kr'
                    ? [0, 1.8, 9.0]
                    : [0, 4.8, 6.2];
            return (
              <motion.div
                key={lab.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.05 }}
                className="group flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] hover:border-sky-500/60 transition-colors overflow-hidden"
              >
                {/* Dedicated live 3D animation preview per lab */}
                <div className="h-[175px] w-full border-b border-slate-200 dark:border-slate-800">
                  <Scene3DShell
                    isDark={isDark}
                    defaultPosition={camPos}
                    defaultTarget={[0, lab.id === 'optimization' ? 0.55 : lab.id === 'kr' ? 0 : 0.2, 0]}
                    hideControlsOverlay
                    className="rounded-none border-0"
                  >
                    <Suspense fallback={null}>
                      {lab.id === 'search' && <HeroSearch3D isDark={isDark} />}
                      {lab.id === 'optimization' && <HeroOpt3D isDark={isDark} />}
                      {lab.id === 'csp' && <HeroCsp3D isDark={isDark} />}
                      {lab.id === 'kr' && <ModuleScene3D routeId="kr" isDark={isDark} />}
                    </Suspense>
                  </Scene3DShell>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(lab.id)}
                  className="flex-1 text-left flex flex-col justify-between p-5 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{lab.subtitle}</span>
                      {done && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Explored
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                      {lab.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {lab.description}
                    </p>
                    <ul className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400">
                      {lab.highlights.map((h) => (
                        <li key={h}>· {h}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400">
                    Open {lab.title.replace(/^\d+\.\s*/, '')}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Neural Network Lab Evaluation (Live Training & Validation Loss Curve) */}
      <NeuralLossChart isDark={isDark} />

      {/* Architecture Notes */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2">
        {[
          {
            icon: Layers,
            title: 'Single Source of Truth',
            text: 'Each algorithm outputs an immutable TraceStep array. Both 2D Canvas/SVG and 3D WebGL views stay strictly synchronized step-for-step.',
          },
          {
            icon: Compass,
            title: 'Resilient 3D Viewport',
            text: 'Lazy-loaded React Three Fiber scenes detect software WebGL, provide OrbitControls with camera reset, and automatically fall back to 2D.',
          },
          {
            icon: Sparkles,
            title: 'Viva-Ready Explanations',
            text: 'Every step displays plain-English reasoning, KaTeX mathematical notation, live variable values, and highlighted pseudocode.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="space-y-2 py-2">
              <Icon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.text}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
