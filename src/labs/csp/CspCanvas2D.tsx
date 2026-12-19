import { CspProblemSpec, CspStepState } from '../../algorithms/csp';

interface CspCanvas2DProps {
  problem: CspProblemSpec;
  stepState: CspStepState;
  isDark: boolean;
}

export function CspCanvas2D({ problem, stepState, isDark }: CspCanvas2DProps) {
  if (problem.id === 'sudoku_4x4') {
    return (
      <div className="relative w-full h-full flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] p-6">
        <div className="grid grid-cols-4 gap-1.5 w-full max-w-[380px] aspect-square p-2 rounded-lg bg-slate-200 dark:bg-slate-800">
          {problem.variables.map((v) => {
            const assigned = stepState.assignments[v.id];
            const domain = stepState.domains[v.id] ?? [];
            const active = stepState.activeVar === v.id;
            const backtrack = active && stepState.action === 'backtrack';
            const rightThick = v.col === 1 ? 'mr-1' : '';
            const bottomThick = v.row === 1 ? 'mb-1' : '';

            return (
              <div
                key={v.id}
                className={`relative flex items-center justify-center rounded-md border transition-colors ${rightThick} ${bottomThick} ${
                  backtrack
                    ? 'border-rose-500 bg-rose-500/20'
                    : active
                      ? 'border-amber-500 bg-amber-500/15'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111622]'
                }`}
              >
                {assigned !== undefined ? (
                  <span
                    className="text-2xl font-bold font-mono tabular-nums"
                    style={{ color: problem.domainColors[assigned] }}
                  >
                    {assigned}
                  </span>
                ) : (
                  <div className="grid grid-cols-2 gap-1 text-[10px] font-mono">
                    {problem.domain.map((d) => {
                      const alive = domain.includes(d);
                      return (
                        <span
                          key={d}
                          className={`w-5 h-5 flex items-center justify-center rounded-xs ${
                            alive ? 'opacity-100 font-semibold' : 'opacity-15 line-through'
                          }`}
                          style={{ color: problem.domainColors[d] }}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Map Graph 2D SVG
  const varMap = new Map(problem.variables.map((v) => [v.id, v]));
  const mapX = (x: number) => 260 + x * 62;
  const mapY = (z: number) => 210 + z * 54;

  return (
    <div className="relative w-full h-full flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] p-4">
      <svg viewBox="0 0 520 440" className="w-full max-w-[540px] h-auto">
        {problem.edges.map((e, i) => {
          const a = varMap.get(e.from);
          const b = varMap.get(e.to);
          if (!a || !b) return null;
          const isArcActive =
            stepState.activeArc &&
            ((stepState.activeArc[0] === e.from && stepState.activeArc[1] === e.to) ||
              (stepState.activeArc[0] === e.to && stepState.activeArc[1] === e.from));
          return (
            <line
              key={i}
              x1={mapX(a.x)}
              y1={mapY(a.z)}
              x2={mapX(b.x)}
              y2={mapY(b.z)}
              stroke={isArcActive ? '#F59E0B' : isDark ? '#334155' : '#94A3B8'}
              strokeWidth={isArcActive ? 3.5 : 2}
            />
          );
        })}

        {problem.variables.map((v) => {
          const assigned = stepState.assignments[v.id];
          const domain = stepState.domains[v.id] ?? [];
          const active = stepState.activeVar === v.id;
          const backtrack = active && stepState.action === 'backtrack';
          const cx = mapX(v.x);
          const cy = mapY(v.z);

          return (
            <g key={v.id}>
              <circle
                cx={cx}
                cy={cy}
                r={26}
                fill={assigned !== undefined ? problem.domainColors[assigned] : isDark ? '#1E293B' : '#F1F5F9'}
                stroke={backtrack ? '#F43F5E' : active ? '#F59E0B' : isDark ? '#475569' : '#64748B'}
                strokeWidth={active ? 3.5 : 1.75}
              />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                className={`text-[11px] font-mono font-bold ${
                  assigned !== undefined ? 'fill-slate-950' : isDark ? 'fill-slate-100' : 'fill-slate-900'
                }`}
              >
                {v.label}
              </text>

              {/* Remaining domain squares underneath unassigned nodes */}
              {assigned === undefined &&
                domain.map((val, idx) => (
                  <rect
                    key={val}
                    x={cx - (domain.length * 11) / 2 + idx * 12}
                    y={cy + 32}
                    width={9}
                    height={9}
                    rx={2}
                    fill={problem.domainColors[val]}
                  />
                ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
