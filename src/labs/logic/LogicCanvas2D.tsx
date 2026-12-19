import { useMemo } from 'react';
import { LogicStepState, ProofClauseNode } from '../../algorithms/logic';

interface LogicCanvas2DProps {
  stepState: LogicStepState;
  isDark: boolean;
}

interface PositionedNode {
  node: ProofClauseNode;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function LogicCanvas2D({ stepState, isDark }: LogicCanvas2DProps) {
  const { positioned, width, height, edges } = useMemo(() => {
    const layers = new Map<number, ProofClauseNode[]>();
    for (const n of stepState.nodes) {
      const list = layers.get(n.depth) ?? [];
      list.push(n);
      layers.set(n.depth, list);
    }

    const sortedDepths = Array.from(layers.keys()).sort((a, b) => a - b);
    const maxCols = Math.max(1, ...Array.from(layers.values()).map((l) => l.length));
    const nodeW = 148;
    const nodeH = 44;
    const gapX = 24;
    const gapY = 66;
    const padX = 36;
    const padY = 40;

    const totalW = Math.max(680, maxCols * (nodeW + gapX) - gapX + padX * 2);
    const totalH = Math.max(420, sortedDepths.length * (nodeH + gapY) - gapY + padY * 2);

    const posMap = new Map<number, PositionedNode>();
    const list: PositionedNode[] = [];

    sortedDepths.forEach((depth) => {
      const layer = layers.get(depth)!;
      const rowW = layer.length * nodeW + (layer.length - 1) * gapX;
      const startX = (totalW - rowW) / 2;
      // Proof grows upward visually: depth 0 at bottom, apex □/Goal at top
      const y = totalH - padY - nodeH - depth * (nodeH + gapY);
      layer.forEach((node, idx) => {
        const pn: PositionedNode = { node, x: startX + idx * (nodeW + gapX), y, w: nodeW, h: nodeH };
        posMap.set(node.id, pn);
        list.push(pn);
      });
    });

    const edgeList: Array<{ from: PositionedNode; to: PositionedNode; active: boolean; proof: boolean }> = [];
    for (const pn of list) {
      if (!pn.node.parents) continue;
      const uniqueParents = Array.from(new Set(pn.node.parents));
      for (const pid of uniqueParents) {
        const parent = posMap.get(pid);
        if (!parent) continue;
        const active =
          stepState.derivedId === pn.node.id && stepState.activeIds.includes(pid);
        const proof = pn.node.inProof && parent.node.inProof;
        edgeList.push({ from: parent, to: pn, active, proof });
      }
    }

    return { positioned: list, width: totalW, height: totalH, edges: edgeList };
  }, [stepState]);

  const bg = isDark ? '#0B0F17' : '#F4F7FB';
  const gridDot = isDark ? '#1E293B' : '#CBD5E1';

  const getNodeColors = (node: ProofClauseNode) => {
    const isDerivedNow = stepState.derivedId === node.id;
    const isActiveParent = stepState.activeIds.includes(node.id) && !isDerivedNow;

    if (node.source === 'empty') {
      return {
        fill: isDark ? '#4C0519' : '#FFE4E6',
        stroke: '#F43F5E',
        text: isDark ? '#FECDD3' : '#881337',
        tag: 'Contradiction □',
      };
    }
    if (node.source === 'goal') {
      return {
        fill: isDark ? '#064E3B' : '#D1FAE5',
        stroke: '#10B981',
        text: isDark ? '#A7F3D0' : '#065F46',
        tag: 'Proved Goal',
      };
    }
    if (isDerivedNow) {
      return {
        fill: isDark ? '#083344' : '#E0F2FE',
        stroke: '#38BDF8',
        text: isDark ? '#E0F2FE' : '#0C4A6E',
        tag: `Derived · on ${node.pivot ?? ''}`,
      };
    }
    if (isActiveParent) {
      return {
        fill: isDark ? '#451A03' : '#FEF3C7',
        stroke: '#F59E0B',
        text: isDark ? '#FDE68A' : '#78350F',
        tag: `C${node.id} · Active`,
      };
    }
    if (node.source === 'neg_query') {
      return {
        fill: isDark ? '#3B0764' : '#F3E8FF',
        stroke: '#A855F7',
        text: isDark ? '#E9D5FF' : '#581C87',
        tag: `C${node.id} · ¬Query`,
      };
    }
    if (node.inProof) {
      return {
        fill: isDark ? '#064E3B' : '#ECFDF5',
        stroke: '#10B981',
        text: isDark ? '#D1FAE5' : '#065F46',
        tag: `C${node.id} · Proof`,
      };
    }
    return {
      fill: isDark ? '#111827' : '#FFFFFF',
      stroke: isDark ? '#334155' : '#CBD5E1',
      text: isDark ? '#E2E8F0' : '#0F172A',
      tag: `C${node.id} · ${node.source === 'kb' ? 'KB Axiom' : 'Derived'}`,
    };
  };

  return (
    <div
      className="relative w-full h-full overflow-auto rounded-lg border border-slate-200 dark:border-slate-800"
      style={{ backgroundColor: bg }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block mx-auto min-w-full min-h-full"
        role="img"
        aria-label="2D proof graph diagram"
      >
        <defs>
          <pattern id="logic-grid-dots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill={gridDot} />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#logic-grid-dots)" />

        {/* Layer edges */}
        {edges.map((e, idx) => {
          const x1 = e.from.x + e.from.w / 2;
          const y1 = e.from.y;
          const x2 = e.to.x + e.to.w / 2;
          const y2 = e.to.y + e.to.h;
          const midY = (y1 + y2) / 2;
          const color = e.active
            ? '#F59E0B'
            : e.proof
              ? '#10B981'
              : isDark
                ? '#334155'
                : '#94A3B8';
          return (
            <path
              key={idx}
              d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
              fill="none"
              stroke={color}
              strokeWidth={e.active || e.proof ? 2.4 : 1.3}
              strokeOpacity={e.active || e.proof ? 0.95 : 0.6}
            />
          );
        })}

        {/* Clause nodes */}
        {positioned.map(({ node, x, y, w, h }) => {
          const c = getNodeColors(node);
          const clipped = node.label.length > 18 ? `${node.label.slice(0, 17)}…` : node.label;
          return (
            <g key={node.id} transform={`translate(${x}, ${y})`}>
              <title>{`C${node.id}: ${node.label}${node.ruleNote ? ` (${node.ruleNote})` : ''}`}</title>
              <rect
                width={w}
                height={h}
                rx={7}
                fill={c.fill}
                stroke={c.stroke}
                strokeWidth={node.inProof || stepState.derivedId === node.id ? 2 : 1.3}
              />
              <text
                x={w / 2}
                y={15}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill={c.stroke}
              >
                {c.tag}
              </text>
              <text
                x={w / 2}
                y={32}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill={c.text}
              >
                {clipped}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Bottom Legend */}
      <div className="sticky bottom-2 left-2 inline-flex flex-wrap items-center gap-3 ml-2 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#090C12]/95 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-500" />
          KB Axiom
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-purple-500" />
          ¬Query
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" />
          Active Pair
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
          Final Proof
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
          Contradiction □
        </span>
      </div>
    </div>
  );
}
