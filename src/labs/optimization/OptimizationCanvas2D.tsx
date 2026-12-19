import { useEffect, useRef } from 'react';
import {
  evaluateLandscape,
  OptAlgorithmId,
  OptMeta,
  OptStepState,
} from '../../algorithms/optimization';

interface OptimizationCanvas2DProps {
  stepState: OptStepState;
  meta: OptMeta;
  algorithm: OptAlgorithmId;
  isDark: boolean;
}

function heatColor(t: number): [number, number, number] {
  if (t < 0.25) {
    const k = t / 0.25;
    return [Math.round(15 + k * -9), Math.round(61 + k * 121), Math.round(110 + k * 102)];
  }
  if (t < 0.55) {
    const k = (t - 0.25) / 0.3;
    return [Math.round(6 + k * 10), Math.round(182 + k * 3), Math.round(212 - k * 83)];
  }
  if (t < 0.8) {
    const k = (t - 0.55) / 0.25;
    return [Math.round(16 + k * 229), Math.round(185 - k * 27), Math.round(129 - k * 118)];
  }
  const k = (t - 0.8) / 0.2;
  return [Math.round(245 - k * 1), Math.round(158 - k * 95), Math.round(11 + k * 83)];
}

export function OptimizationCanvas2D({ stepState, meta, algorithm, isDark }: OptimizationCanvas2DProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw landscape heatmap background once per landscape change
  useEffect(() => {
    if (stepState.problem !== 'landscape') return;
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const img = ctx.createImageData(w, h);
    const { domainMin, domainMax, zMin, zMax } = meta;
    const span = domainMax - domainMin;

    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const x = domainMin + (px / w) * span;
        const y = domainMin + (py / h) * span;
        const val = evaluateLandscape(meta.landscape, x, y);
        const norm = Math.max(0, Math.min(1, (val - zMin) / Math.max(1e-5, zMax - zMin)));
        // Subtle contour bands
        const contour = Math.abs((norm * 14) % 1 - 0.5) < 0.03 ? 0.82 : 1;
        const [r, g, b] = heatColor(norm);
        const idx = (py * w + px) * 4;
        img.data[idx] = Math.round(r * contour);
        img.data[idx + 1] = Math.round(g * contour);
        img.data[idx + 2] = Math.round(b * contour);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [stepState.problem, meta]);

  // Draw overlay path / particles / current point on every step
  useEffect(() => {
    if (stepState.problem !== 'landscape') return;
    const canvas = fgCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const { domainMin, domainMax } = meta;
    const span = domainMax - domainMin;
    const toPx = (x: number, y: number): [number, number] => [
      ((x - domainMin) / span) * w,
      ((y - domainMin) / span) * h,
    ];

    // Path
    if (stepState.path.length >= 2) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      stepState.path.forEach((p, i) => {
        const [px, py] = toPx(p.x, p.y);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Trails for PSO / SA
    stepState.trails.forEach((tr) => {
      if (tr.length < 2) return;
      ctx.beginPath();
      ctx.strokeStyle = algorithm === 'SIMULATED_ANNEALING'
        ? stepState.accepted ? '#10B981' : '#F43F5E'
        : 'rgba(251,191,36,0.75)';
      ctx.lineWidth = 1.5;
      tr.forEach((p, i) => {
        const [px, py] = toPx(p.x, p.y);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    });

    // Particles / Population
    if (algorithm === 'GENETIC' || algorithm === 'PSO') {
      stepState.particles.forEach((p, idx) => {
        const [px, py] = toPx(p.x, p.y);
        ctx.beginPath();
        ctx.arc(px, py, idx === 0 && algorithm === 'GENETIC' ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fillStyle = idx === 0 && algorithm === 'GENETIC' ? '#10B981' : '#FBBF24';
        ctx.fill();
        ctx.strokeStyle = '#090C12';
        ctx.lineWidth = 1;
        ctx.stroke();
      });
    }

    // Best marker
    if (stepState.best) {
      const [bx, by] = toPx(stepState.best.x, stepState.best.y);
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Current candidate
    if (stepState.current) {
      const [cx, cy] = toPx(stepState.current.x, stepState.current.y);
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#090C12';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }, [stepState, meta, algorithm]);

  if (stepState.problem === 'landscape') {
    return (
      <div className="relative w-full h-full flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] p-4">
        <div className="relative aspect-square h-full max-h-[420px] max-w-full rounded-md overflow-hidden border border-slate-300 dark:border-slate-700">
          <canvas ref={bgCanvasRef} width={320} height={320} className="w-full h-full block" />
          <canvas ref={fgCanvasRef} width={320} height={320} className="absolute inset-0 w-full h-full block" />
        </div>
      </div>
    );
  }

  if (stepState.problem === 'tsp') {
    const cities = stepState.cities ?? [];
    const tour = stepState.tour ?? [];
    const mapX = (x: number) => 220 + x * 42;
    const mapY = (z: number) => 220 + z * 42;
    const pts = tour.map((id) => `${mapX(cities[id].x)},${mapY(cities[id].z)}`).join(' ');

    return (
      <div className="relative w-full h-full flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] p-4">
        <svg viewBox="0 0 440 440" className="h-full max-h-[420px] w-auto">
          <circle cx={220} cy={220} r={200} fill="none" stroke={isDark ? '#1E293B' : '#E2E8F0'} strokeDasharray="4 6" />
          {tour.length >= 2 && (
            <polygon
              points={pts}
              fill="none"
              stroke={stepState.done ? '#10B981' : '#38BDF8'}
              strokeWidth={3}
              strokeLinejoin="round"
            />
          )}
          {cities.map((c) => (
            <g key={c.id}>
              <circle cx={mapX(c.x)} cy={mapY(c.z)} r={12} fill="#F59E0B" stroke={isDark ? '#090C12' : '#FFFFFF'} strokeWidth={2} />
              <text x={mapX(c.x)} y={mapY(c.z) + 4} textAnchor="middle" className="fill-slate-950 font-mono text-[10px] font-bold">
                {c.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  // N-Queens 2D SVG Board
  const queens = stepState.queens ?? [];
  const n = queens.length || 6;
  const cell = 52;
  const size = n * cell;

  const attacked = (col: number) => {
    const r = queens[col];
    for (let j = 0; j < n; j++) {
      if (j === col) continue;
      if (queens[j] === r || Math.abs(queens[j] - r) === Math.abs(j - col)) return true;
    }
    return false;
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F17] p-4">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full max-h-[410px] w-auto rounded-md overflow-hidden border border-slate-300 dark:border-slate-700">
        {Array.from({ length: n }, (_, r) =>
          Array.from({ length: n }, (_, c) => (
            <rect
              key={`${r}-${c}`}
              x={c * cell}
              y={r * cell}
              width={cell}
              height={cell}
              fill={(r + c) % 2 === 1 ? (isDark ? '#1E293B' : '#94A3B8') : isDark ? '#334155' : '#F1F5F9'}
            />
          )),
        )}
        {/* Attack lines */}
        {queens.map((r1, c1) =>
          queens.map((r2, c2) => {
            if (c2 <= c1) return null;
            if (r1 !== r2 && Math.abs(r1 - r2) !== Math.abs(c1 - c2)) return null;
            return (
              <line
                key={`${c1}-${c2}`}
                x1={c1 * cell + cell / 2}
                y1={r1 * cell + cell / 2}
                x2={c2 * cell + cell / 2}
                y2={r2 * cell + cell / 2}
                stroke="#F43F5E"
                strokeWidth={2.5}
                strokeDasharray="5 4"
              />
            );
          }),
        )}
        {queens.map((r, c) => (
          <g key={c}>
            <circle
              cx={c * cell + cell / 2}
              cy={r * cell + cell / 2}
              r={cell * 0.34}
              fill={attacked(c) ? '#F43F5E' : '#10B981'}
              stroke="#FFFFFF"
              strokeWidth={2}
            />
            <text
              x={c * cell + cell / 2}
              y={r * cell + cell / 2 + 6}
              textAnchor="middle"
              className="fill-white text-[18px] font-bold"
            >
              Q
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
