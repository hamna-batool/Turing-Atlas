import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExternalLink, Pause, Play, RotateCcw } from 'lucide-react';
import {
  NeuralDatasetId,
  trainNeuralEval,
} from '../algorithms/neuralEval';
import { APP_CONFIG } from '../config';
import { MathTex } from './MathTex';

interface NeuralLossChartProps {
  isDark: boolean;
}

export function NeuralLossChart({ isDark }: NeuralLossChartProps) {
  const [dataset, setDataset] = useState<NeuralDatasetId>('spiral');
  const [hiddenUnits, setHiddenUnits] = useState(12);
  const [learningRate, setLearningRate] = useState(0.06);
  const [l2Lambda, setL2Lambda] = useState(0.0);
  const [noise, setNoise] = useState(0.32);
  const [epochs, setEpochs] = useState(140);
  const [seed, setSeed] = useState(7);
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear');

  const [visibleEpoch, setVisibleEpoch] = useState(140);
  const [isPlaying, setIsPlaying] = useState(false);

  const result = useMemo(
    () =>
      trainNeuralEval({
        dataset,
        hiddenUnits,
        learningRate,
        l2Lambda,
        epochs,
        noise,
        seed,
      }),
    [dataset, hiddenUnits, learningRate, l2Lambda, epochs, noise, seed],
  );

  // Show full trained curve when parameters change so feedback is immediate
  useEffect(() => {
    setVisibleEpoch(epochs);
    setIsPlaying(false);
  }, [result, epochs]);

  // Smooth epoch playback loop
  useEffect(() => {
    if (!isPlaying) return;
    if (visibleEpoch >= epochs) {
      setIsPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setVisibleEpoch((e) => Math.min(epochs, e + 2));
    }, 30);
    return () => window.clearTimeout(id);
  }, [isPlaying, visibleEpoch, epochs]);

  const chartData = useMemo(() => {
    return result.history.slice(0, visibleEpoch + 1).map((d) => ({
      ...d,
      trainPlot: scaleMode === 'log' ? Math.max(0.005, d.trainLoss) : d.trainLoss,
      valPlot: scaleMode === 'log' ? Math.max(0.005, d.valLoss) : d.valLoss,
    }));
  }, [result.history, visibleEpoch, scaleMode]);

  const activePoint = chartData[chartData.length - 1] ?? result.history[0];
  const gap = activePoint ? activePoint.valLoss - activePoint.trainLoss : 0;

  const statusMeta =
    result.status === 'overfitting'
      ? { label: 'Overfitting detected', cls: 'text-rose-600 dark:text-rose-400' }
      : result.status === 'underfitting'
        ? { label: 'Underfitting', cls: 'text-amber-600 dark:text-amber-400' }
        : { label: 'Generalizing well', cls: 'text-emerald-600 dark:text-emerald-400' };

  return (
    <section
      aria-label="Neural Network Lab Evaluation"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>2 → {hiddenUnits} → 1 MLP</span>
            <span aria-hidden="true">·</span>
            <span>{result.trainSize} train / {result.valSize} val</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium ${statusMeta.cls}`}>{statusMeta.label}</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {APP_CONFIG.NEURAL_EVAL_LABEL} — Training &amp; Validation Loss
          </h2>
        </div>

        <a
          href={APP_CONFIG.NEURAL_EVAL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-emerald-500/50 text-emerald-700 dark:text-emerald-300 bg-emerald-500/8 hover:bg-emerald-500/15 transition-colors whitespace-nowrap shrink-0"
        >
          Open Full Observatory
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Interactive Controls Bar */}
      <div className="flex flex-wrap items-end gap-4 px-5 py-3.5 bg-slate-50/70 dark:bg-[#0D121D] border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Dataset</span>
          <div className="flex items-center p-0.5 h-8 rounded-md bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(
              [
                { id: 'spiral', label: 'Spiral' },
                { id: 'xor', label: 'XOR' },
                { id: 'circle', label: 'Circle' },
              ] as Array<{ id: NeuralDatasetId; label: string }>
            ).map((ds) => (
              <button
                key={ds.id}
                type="button"
                onClick={() => setDataset(ds.id)}
                className={`px-2.5 h-full text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  dataset === ds.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {ds.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="nn-lr" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            Learning rate η: {learningRate.toFixed(2)}
          </label>
          <input
            id="nn-lr"
            type="range"
            min={0.01}
            max={0.18}
            step={0.01}
            value={learningRate}
            onChange={(e) => setLearningRate(Number(e.target.value))}
            className="w-28 accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="nn-hidden" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            Hidden units: {hiddenUnits}
          </label>
          <input
            id="nn-hidden"
            type="range"
            min={2}
            max={20}
            step={1}
            value={hiddenUnits}
            onChange={(e) => setHiddenUnits(Number(e.target.value))}
            className="w-24 accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="nn-l2" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            L2 λ: {l2Lambda.toFixed(3)}
          </label>
          <input
            id="nn-l2"
            type="range"
            min={0}
            max={0.04}
            step={0.002}
            value={l2Lambda}
            onChange={(e) => setL2Lambda(Number(e.target.value))}
            className="w-24 accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="nn-noise" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            Noise: {noise.toFixed(2)}
          </label>
          <input
            id="nn-noise"
            type="range"
            min={0.05}
            max={0.65}
            step={0.05}
            value={noise}
            onChange={(e) => setNoise(Number(e.target.value))}
            className="w-24 accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="nn-epochs" className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            Epochs: {epochs}
          </label>
          <input
            id="nn-epochs"
            type="range"
            min={60}
            max={240}
            step={20}
            value={epochs}
            onChange={(e) => setEpochs(Number(e.target.value))}
            className="w-24 accent-sky-500 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center p-0.5 h-8 rounded-md bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setScaleMode('linear')}
              className={`px-2 h-full text-[11px] font-medium rounded cursor-pointer ${
                scaleMode === 'linear'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Linear
            </button>
            <button
              type="button"
              onClick={() => setScaleMode('log')}
              className={`px-2 h-full text-[11px] font-medium rounded cursor-pointer ${
                scaleMode === 'log'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Log
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 5)}
            className="h-8 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111622] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            New seed
          </button>
        </div>
      </div>

      {/* Main Chart + Metrics Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 items-stretch">
        <div className="lg:col-span-9 flex flex-col gap-3">
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 18, left: 4, bottom: 8 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={isDark ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}
                />
                <XAxis
                  dataKey="epoch"
                  type="number"
                  domain={[0, epochs]}
                  tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#64748B' }}
                  label={{
                    value: 'Epoch',
                    position: 'insideBottom',
                    offset: -4,
                    fontSize: 11,
                    fill: isDark ? '#94A3B8' : '#64748B',
                  }}
                />
                <YAxis
                  scale={scaleMode === 'log' ? 'log' : 'auto'}
                  domain={scaleMode === 'log' ? [0.01, 'auto'] : [0, 'auto']}
                  allowDataOverflow={scaleMode === 'log'}
                  tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#64748B' }}
                  tickFormatter={(v: number) => v.toFixed(2)}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#0B0F17' : '#FFFFFF',
                    border: `1px solid ${isDark ? '#334155' : '#CBD5E1'}`,
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'var(--font-mono)',
                  }}
                  formatter={(value, name) => [
                    Number(value).toFixed(4),
                    name === 'trainPlot' ? 'Training loss' : 'Validation loss',
                  ]}
                  labelFormatter={(label) => `Epoch ${label}`}
                />
                <Legend
                  verticalAlign="top"
                  height={28}
                  formatter={(value) => (value === 'trainPlot' ? 'Training loss' : 'Validation loss')}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <ReferenceLine
                  x={result.bestEpoch}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                  label={{
                    value: `Best val (${result.bestEpoch})`,
                    position: 'insideTopRight',
                    fill: '#10B981',
                    fontSize: 10,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="trainPlot"
                  stroke={isDark ? '#38BDF8' : '#0284C7'}
                  strokeWidth={2.25}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="valPlot"
                  stroke={isDark ? '#F59E0B' : '#D97706'}
                  strokeWidth={2.25}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Playback Scrubber */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (visibleEpoch >= epochs) setVisibleEpoch(0);
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-md bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Replay'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setVisibleEpoch(0);
              }}
              aria-label="Reset epoch replay"
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={epochs}
              value={visibleEpoch}
              onChange={(e) => {
                setIsPlaying(false);
                setVisibleEpoch(Number(e.target.value));
              }}
              aria-label="Epoch scrubber"
              className="flex-1 min-w-[140px] accent-sky-500 cursor-pointer"
            />
            <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
              Epoch {visibleEpoch} / {epochs}
            </span>
          </div>
        </div>

        {/* Live Metrics & Formula Deck */}
        <div className="lg:col-span-3 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5">
          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Training loss</div>
                <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400 tabular-nums">
                  {activePoint?.trainLoss.toFixed(4)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Validation loss</div>
                <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                  {activePoint?.valLoss.toFixed(4)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Generalization gap</div>
                <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  {gap >= 0 ? '+' : ''}
                  {gap.toFixed(4)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Validation accuracy</div>
                <div className="text-sm font-semibold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {activePoint?.valAcc.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Early-stop best epoch</div>
                <div className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                  #{result.bestEpoch} ({result.bestValLoss.toFixed(4)})
                </div>
              </div>
            </div>
          </div>

          <div className="px-3 py-2.5 rounded-md bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 space-y-1">
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Regularized BCE objective
            </div>
            <MathTex
              latex="\mathcal{L} = -\frac{1}{N}\sum\bigl[y\log\hat{y}+(1-y)\log(1-\hat{y})\bigr] + \frac{\lambda}{2}\|W\|_2^2"
              block
              className="text-[10px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
