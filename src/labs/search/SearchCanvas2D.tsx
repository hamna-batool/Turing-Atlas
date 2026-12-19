import { useRef, useState } from 'react';
import { cellKey, GridCoord, SearchStepState } from '../../algorithms/search';

export type BrushMode = 'wall' | 'weight' | 'erase' | 'start' | 'goal';

interface SearchCanvas2DProps {
  rows: number;
  cols: number;
  walls: boolean[];
  weights: number[];
  start: GridCoord;
  goal: GridCoord;
  stepState: SearchStepState;
  brush: BrushMode;
  onCellAction: (r: number, c: number) => void;
  showCosts: boolean;
}

export function SearchCanvas2D({
  rows,
  cols,
  walls,
  weights,
  start,
  goal,
  stepState,
  brush,
  onCellAction,
  showCosts,
}: SearchCanvas2DProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const cell = 36;
  const width = cols * cell;
  const height = rows * cell;

  const exploredF = new Set(stepState.explored);
  const exploredB = new Set(stepState.exploredBackward);
  const frontierF = new Set(stepState.frontier);
  const frontierB = new Set(stepState.frontierBackward);
  const pathSet = new Set(stepState.path.map((p) => cellKey(p.r, p.c)));

  const pathPoints = stepState.path
    .map((p) => `${p.c * cell + cell / 2},${p.r * cell + cell / 2}`)
    .join(' ');

  return (
    <div
      className="relative w-full h-full flex flex-col items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] p-3 select-none overflow-auto"
      onPointerUp={() => setIsDrawing(false)}
      onPointerLeave={() => {
        setIsDrawing(false);
        setHovered(null);
      }}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[780px] h-auto cursor-crosshair touch-none"
        role="img"
        aria-label={`Search grid ${rows} by ${cols}. Click or drag to edit using ${brush} tool.`}
      >
        {Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => {
            const idx = r * cols + c;
            const k = cellKey(r, c);
            const isStart = start.r === r && start.c === c;
            const isGoal = goal.r === r && goal.c === c;
            const isWall = walls[idx];
            const isMud = !isWall && (weights[idx] ?? 1) > 1;
            const isCur = stepState.current?.r === r && stepState.current?.c === c;
            const isExpF = exploredF.has(k);
            const isExpB = exploredB.has(k);
            const isFrontF = frontierF.has(k);
            const isFrontB = frontierB.has(k);
            const isOnPath = pathSet.has(k);

            let fill = 'var(--cell-empty, transparent)';
            let cls = 'fill-slate-50 dark:fill-[#111827] stroke-slate-200 dark:stroke-slate-800';

            if (isWall) {
              cls = 'fill-slate-700 dark:fill-slate-600 stroke-slate-800 dark:stroke-slate-500';
            } else if (isStart) {
              cls = 'fill-rose-500 stroke-rose-600';
            } else if (isGoal) {
              cls = 'fill-emerald-500 stroke-emerald-600';
            } else if (isCur) {
              cls = 'fill-amber-400 stroke-amber-600';
            } else if (isOnPath) {
              cls = 'fill-emerald-500/35 stroke-emerald-500';
            } else if (isFrontF) {
              cls = 'fill-amber-400/40 stroke-amber-500';
            } else if (isFrontB) {
              cls = 'fill-violet-400/45 stroke-violet-500';
            } else if (isExpF) {
              cls = 'fill-sky-500/30 dark:fill-sky-500/35 stroke-sky-500/40';
            } else if (isExpB) {
              cls = 'fill-violet-500/30 dark:fill-violet-500/35 stroke-violet-500/40';
            } else if (isMud) {
              cls = 'fill-amber-800/20 dark:fill-amber-700/30 stroke-amber-700/40';
            }

            const gVal = stepState.gCosts[k];
            const hVal = stepState.hCosts[k];
            const fVal = stepState.fCosts[k];

            return (
              <g
                key={k}
                onPointerDown={(e) => {
                  e.preventDefault();
                  setIsDrawing(true);
                  onCellAction(r, c);
                }}
                onPointerEnter={() => {
                  setHovered(
                    `(${r}, ${c}) · w=${weights[idx] ?? 1}${
                      gVal !== undefined ? ` · g=${gVal}` : ''
                    }${hVal !== undefined ? ` · h=${hVal}` : ''}${
                      fVal !== undefined ? ` · f=${fVal}` : ''
                    }`,
                  );
                  if (isDrawing && brush !== 'start' && brush !== 'goal') {
                    onCellAction(r, c);
                  }
                }}
              >
                <rect
                  x={c * cell + 1}
                  y={r * cell + 1}
                  width={cell - 2}
                  height={cell - 2}
                  rx={4}
                  className={cls}
                  fill={fill}
                  strokeWidth={1}
                />
                {isStart && (
                  <text
                    x={c * cell + cell / 2}
                    y={r * cell + cell / 2 + 4.5}
                    textAnchor="middle"
                    className="fill-white text-[13px] font-bold font-mono pointer-events-none"
                  >
                    S
                  </text>
                )}
                {isGoal && (
                  <text
                    x={c * cell + cell / 2}
                    y={r * cell + cell / 2 + 4.5}
                    textAnchor="middle"
                    className="fill-white text-[13px] font-bold font-mono pointer-events-none"
                  >
                    G
                  </text>
                )}
                {!isStart && !isGoal && isMud && (
                  <text
                    x={c * cell + cell / 2}
                    y={r * cell + cell / 2 + 3.5}
                    textAnchor="middle"
                    className="fill-amber-900 dark:fill-amber-200 text-[10px] font-mono pointer-events-none"
                  >
                    w5
                  </text>
                )}
                {!isStart && !isGoal && !isWall && showCosts && gVal !== undefined && !isMud && (
                  <text
                    x={c * cell + cell / 2}
                    y={r * cell + cell / 2 + 3}
                    textAnchor="middle"
                    className="fill-slate-700 dark:fill-slate-200 text-[8.5px] font-mono pointer-events-none tabular-nums"
                  >
                    {Math.round(gVal)}
                  </text>
                )}
              </g>
            );
          }),
        )}

        {/* Solution path polyline */}
        {stepState.path.length >= 2 && (
          <polyline
            points={pathPoints}
            fill="none"
            stroke="#10B981"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none"
          />
        )}
      </svg>

      {hovered && (
        <div className="mt-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
          {hovered}
        </div>
      )}
    </div>
  );
}
