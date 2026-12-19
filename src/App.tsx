import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  ChevronRight,
  Command,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { APP_CONFIG, NAV_ITEMS, RouteId } from './config';
import { CommandPalette } from './components/CommandPalette';
import { TuringAtlasLogo } from './components/TuringAtlasLogo';
import { HomePage } from './pages/HomePage';
import { SearchLab } from './labs/search/SearchLab';
import { OptimizationLab } from './labs/optimization/OptimizationLab';
import { CspLab } from './labs/csp/CspLab';
import { LogicLab } from './labs/logic/LogicLab';
import { DocsPage, PlannedPhasePage, RubricAboutPage, VivaPage } from './pages/DocsPages';

interface PersistedState {
  theme: 'dark' | 'light';
  completedLabs: string[];
  lastRoute: RouteId;
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        completedLabs: Array.isArray(parsed.completedLabs) ? parsed.completedLabs : [],
        lastRoute: parsed.lastRoute && NAV_ITEMS.some((i) => i.id === parsed.lastRoute) ? parsed.lastRoute : 'home',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { theme: 'dark', completedLabs: [], lastRoute: 'home' };
}

export default function App() {
  const initial = useMemo(() => loadState(), []);
  const [route, setRoute] = useState<RouteId>(initial.lastRoute);
  const [theme, setTheme] = useState<'dark' | 'light'>(initial.theme);
  const [completedLabs, setCompletedLabs] = useState<string[]>(initial.completedLabs);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDark = theme === 'dark';

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Persist user preferences and session progress to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = { theme, completedLabs, lastRoute: route };
      localStorage.setItem(APP_CONFIG.STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [theme, completedLabs, route]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleMarkCompleted = (labId: string) => {
    setCompletedLabs((prev) => (prev.includes(labId) ? prev : [...prev, labId]));
  };

  const navigate = (next: RouteId) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const activeNav = NAV_ITEMS.find((i) => i.id === route) ?? NAV_ITEMS[0];
  const groups = ['Core Labs', 'Active Phases', 'Reference', 'Planned Phases'] as const;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 h-14 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap cursor-pointer"
        >
          <TuringAtlasLogo size={32} />
          <span>{APP_CONFIG.TITLE}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Laboratory modules">
        {groups.map((group) => {
          const items = NAV_ITEMS.filter((i) => i.group === group);
          return (
            <div key={group} className="space-y-1">
              <div className="px-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
                {group}
              </div>
              {items.map((item) => {
                const active = route === item.id;
                const done = completedLabs.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 font-semibold'
                        : item.ready
                          ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                          : 'text-slate-500 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {!item.ready ? (
                      <span className="text-[10px] font-mono text-slate-400 dark:text-slate-600 shrink-0">
                        ({item.phase})
                      </span>
                    ) : done ? (
                      <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                        Done
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
        {APP_CONFIG.COURSE_CODE} · {completedLabs.length}/4 active labs explored
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#090C12] text-[#0F172A] dark:text-[#F1F5F9]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121D] sticky top-0 h-screen">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 lg:hidden bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            >
              <motion.aside
                initial={{ x: -260 }}
                animate={{ x: 0 }}
                exit={{ x: -260 }}
                transition={{ duration: 0.18 }}
                onClick={(e) => e.stopPropagation()}
                className="w-64 h-full bg-white dark:bg-[#0D121D] border-r border-slate-200 dark:border-slate-800"
              >
                {renderSidebarContent()}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Clean Top Bar (Breadcrumbs + Command Palette + Theme Toggle) */}
          <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#090C12]/95">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu className="w-4 h-4" />
              </button>

              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap cursor-pointer"
                >
                  {APP_CONFIG.TITLE}
                </button>
                {route !== 'home' && (
                  <>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {activeNav.label}
                    </span>
                  </>
                )}
              </nav>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                aria-label="Open command palette"
              >
                <Command className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Search labs</span>
                <kbd className="hidden sm:inline font-mono text-[10px] text-slate-400">Ctrl+K</kbd>
              </button>

              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
                className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-600" />}
              </button>
            </div>
          </header>

          {/* Active Page Stage */}
          <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
            >
              {route === 'home' && (
                <HomePage
                  isDark={isDark}
                  completedLabs={completedLabs}
                  onNavigate={navigate}
                />
              )}
              {route === 'search' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Search Lab</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Compare uninformed and heuristic search strategies step by step. Use Space to play/pause, arrow keys to step, and R to reset.
                    </p>
                  </div>
                  <SearchLab isDark={isDark} onLabCompleted={handleMarkCompleted} />
                </div>
              )}
              {route === 'optimization' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Optimization Lab</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Explore continuous 3D fitness landscapes, Traveling Salesman tours, and N-Queens with reproducible random seeds.
                    </p>
                  </div>
                  <OptimizationLab isDark={isDark} onLabCompleted={handleMarkCompleted} />
                </div>
              )}
              {route === 'csp' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">CSP Lab</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Watch floating domain cubes shrink as Forward Checking and AC-3 prune inconsistent values before backtracking.
                    </p>
                  </div>
                  <CspLab isDark={isDark} onLabCompleted={handleMarkCompleted} />
                </div>
              )}
              {route === 'kr' && (
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">KR &amp; Logic Lab</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Build propositional knowledge bases, generate truth tables &amp; CNF clauses, and step through resolution refutation and Horn chaining proofs in 2D and 3D.
                    </p>
                  </div>
                  <LogicLab isDark={isDark} onLabCompleted={handleMarkCompleted} />
                </div>
              )}
              {route === 'docs' && <DocsPage onNavigate={navigate} />}
              {route === 'viva' && <VivaPage onNavigate={navigate} />}
              {route === 'about' && <RubricAboutPage />}
              {!activeNav.ready && (
                <PlannedPhasePage item={activeNav} isDark={isDark} onNavigate={navigate} />
              )}
            </motion.div>
          </main>
        </div>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNavigate={navigate}
          isDark={isDark}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
      </div>
    </MotionConfig>
  );
}
