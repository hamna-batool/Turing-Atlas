import { Pause, Play, RotateCcw, SkipBack, SkipForward, Box, Layers } from 'lucide-react';

interface PlaybackBarProps {
  stepIndex: number;
  totalSteps: number;
  isPlaying: boolean;
  speed: number;
  viewMode: '2d' | '3d';
  onPlayToggle: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onSeek: (index: number) => void;
  onSpeedChange: (speed: number) => void;
  onReset: () => void;
  onViewModeChange: (mode: '2d' | '3d') => void;
}

export function PlaybackBar({
  stepIndex,
  totalSteps,
  isPlaying,
  speed,
  viewMode,
  onPlayToggle,
  onStepBack,
  onStepForward,
  onSeek,
  onSpeedChange,
  onReset,
  onViewModeChange,
}: PlaybackBarProps) {
  const maxStep = Math.max(0, totalSteps - 1);

  return (
    <div
      className="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]"
      role="region"
      aria-label="Trace playback controls"
    >
      {/* Transport buttons */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onStepBack}
          disabled={stepIndex <= 0}
          aria-label="Step back"
          title="Step back (Left Arrow)"
          className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onPlayToggle}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {isPlaying ? 'Pause' : 'Play'}
        </button>

        <button
          type="button"
          onClick={onStepForward}
          disabled={stepIndex >= maxStep}
          aria-label="Step forward"
          title="Step forward (Right Arrow)"
          className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <SkipForward className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onReset}
          aria-label="Reset trace"
          title="Reset trace (R)"
          className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Step Scrubber */}
      <div className="flex-1 min-w-[160px] flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={maxStep}
          value={Math.min(stepIndex, maxStep)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Trace step scrubber"
          className="w-full accent-sky-500 cursor-pointer"
        />
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
          {stepIndex + 1} / {Math.max(1, totalSteps)}
        </span>
      </div>

      {/* Speed Slider */}
      <div className="flex items-center gap-2 shrink-0">
        <label htmlFor="speed-slider" className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
          Speed {speed.toFixed(1)}×
        </label>
        <input
          id="speed-slider"
          type="range"
          min={0.5}
          max={8}
          step={0.5}
          value={speed}
          onChange={(e) => onSpeedChange(Number(e.target.value))}
          className="w-20 accent-sky-500 cursor-pointer"
        />
      </div>

      {/* 2D / 3D Segmented Toggle */}
      <div
        className="flex items-center p-1 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0"
        role="group"
        aria-label="View mode"
      >
        <button
          type="button"
          onClick={() => onViewModeChange('2d')}
          aria-pressed={viewMode === '2d'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            viewMode === '2d'
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          2D
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('3d')}
          aria-pressed={viewMode === '3d'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            viewMode === '3d'
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          3D
        </button>
      </div>
    </div>
  );
}
