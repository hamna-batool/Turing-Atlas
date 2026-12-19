import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LogicStepState, ProofClauseNode } from '../../algorithms/logic';
import { LabelledAxes } from '../../components/Scene3DShell';
import { SpriteLabel3D } from '../../components/SpriteLabel3D';

interface LogicScene3DProps {
  stepState: LogicStepState;
  isDark: boolean;
  onHover?: (text: string | null) => void;
}

interface NodePos3D {
  node: ProofClauseNode;
  pos: [number, number, number];
}

function ProofEdge({
  from,
  to,
  color,
  radius,
  pulse,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
  radius: number;
  pulse: boolean;
}) {
  const pulseRef = useRef<THREE.Mesh | null>(null);

  const curve = useMemo(() => {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 0.25;
    return new THREE.QuadraticBezierCurve3(start, mid, end);
  }, [from, to]);

  const geo = useMemo(() => new THREE.TubeGeometry(curve, 16, radius, 6, false), [curve, radius]);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  useFrame(({ clock }) => {
    if (!pulse || !pulseRef.current) return;
    const t = (clock.getElapsedTime() * 0.85) % 1;
    const pt = curve.getPoint(t);
    pulseRef.current.position.copy(pt);
  });

  return (
    <group>
      <mesh geometry={geo}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={pulse ? 0.9 : 0.3}
          roughness={0.35}
          metalness={0.2}
          transparent
          opacity={pulse ? 0.95 : 0.6}
        />
      </mesh>
      {pulse && (
        <mesh ref={pulseRef}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial color="#FFFFFF" emissive={color} emissiveIntensity={2.0} />
        </mesh>
      )}
    </group>
  );
}

export default function LogicScene3D({ stepState, isDark, onHover }: LogicScene3DProps) {
  const { items, edges, maxDepth } = useMemo(() => {
    const layers = new Map<number, ProofClauseNode[]>();
    for (const n of stepState.nodes) {
      const list = layers.get(n.depth) ?? [];
      list.push(n);
      layers.set(n.depth, list);
    }

    const posMap = new Map<number, NodePos3D>();
    const outItems: NodePos3D[] = [];
    let topDepth = 0;

    layers.forEach((layer, depth) => {
      topDepth = Math.max(topDepth, depth);
      const count = layer.length;
      const y = depth * 1.45 + 0.55;
      if (depth === 0 && count > 4) {
        // Arrange base axiom layer on a gentle elliptical ring for clean sightlines
        const rx = Math.max(3.1, count * 0.62);
        const rz = Math.max(2.2, count * 0.36);
        layer.forEach((node, i) => {
          const angle = (i / count) * Math.PI * 2 + Math.PI * 0.12;
          const item: NodePos3D = {
            node,
            pos: [Math.cos(angle) * rx, y, Math.sin(angle) * rz],
          };
          posMap.set(node.id, item);
          outItems.push(item);
        });
      } else {
        const spacing = 2.05;
        const startX = -((count - 1) * spacing) / 2;
        layer.forEach((node, i) => {
          const item: NodePos3D = {
            node,
            pos: [startX + i * spacing, y, depth % 2 === 0 ? 0 : 0.25],
          };
          posMap.set(node.id, item);
          outItems.push(item);
        });
      }
    });

    const outEdges: Array<{ from: [number, number, number]; to: [number, number, number]; active: boolean; proof: boolean }> = [];
    for (const item of outItems) {
      if (!item.node.parents) continue;
      for (const pid of Array.from(new Set(item.node.parents))) {
        const parent = posMap.get(pid);
        if (!parent) continue;
        const active = stepState.derivedId === item.node.id && stepState.activeIds.includes(pid);
        const proof = item.node.inProof && parent.node.inProof;
        outEdges.push({ from: parent.pos, to: item.pos, active, proof });
      }
    }

    return { items: outItems, edges: outEdges, maxDepth: topDepth };
  }, [stepState]);

  const floorColor = isDark ? '#0E1420' : '#E2E8F0';
  const gridColor = isDark ? '#1E293B' : '#CBD5E1';

  const getColors = (node: ProofClauseNode) => {
    const isDerivedNow = stepState.derivedId === node.id;
    const isActiveParent = stepState.activeIds.includes(node.id) && !isDerivedNow;
    if (node.source === 'empty') return { color: '#F43F5E', emissive: '#E11D48', intensity: 1.0 };
    if (node.source === 'goal') return { color: '#10B981', emissive: '#059669', intensity: 0.9 };
    if (isDerivedNow) return { color: '#38BDF8', emissive: '#0284C7', intensity: 0.85 };
    if (isActiveParent) return { color: '#F59E0B', emissive: '#D97706', intensity: 0.7 };
    if (node.source === 'neg_query') return { color: '#A855F7', emissive: '#7E22CE', intensity: 0.5 };
    if (node.inProof) return { color: '#10B981', emissive: '#059669', intensity: 0.45 };
    return { color: isDark ? '#475569' : '#64748B', emissive: '#0F172A', intensity: 0.1 };
  };

  return (
    <group>
      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color={floorColor} roughness={0.9} metalness={0.05} />
      </mesh>
      <gridHelper args={[16, 16, gridColor, gridColor]} position={[0, 0, 0]} />

      {/* Translucent depth tier rings */}
      {Array.from({ length: maxDepth + 1 }).map((_, d) => (
        <mesh key={d} rotation={[-Math.PI / 2, 0, 0]} position={[0, d * 1.45 + 0.05, 0]}>
          <ringGeometry args={[3.95, 4.02, 48]} />
          <meshBasicMaterial
            color={d === 0 ? '#38BDF8' : '#10B981'}
            transparent
            opacity={d === 0 ? 0.25 : 0.16}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      <LabelledAxes size={4.2} labels={['Axioms', 'Proof Depth', 'Clauses']} origin={[-4.8, 0.02, -3.5]} isDark={isDark} />

      {/* Edges */}
      {edges.map((e, i) => (
        <ProofEdge
          key={i}
          from={e.from}
          to={e.to}
          color={e.active ? '#F59E0B' : e.proof ? '#10B981' : isDark ? '#334155' : '#64748B'}
          radius={e.active || e.proof ? 0.045 : 0.022}
          pulse={e.active || e.proof}
        />
      ))}

      {/* Clause nodes */}
      {items.map(({ node, pos }) => {
        const c = getColors(node);
        const isApex = node.source === 'empty' || node.source === 'goal';
        const shortLabel =
          node.source === 'empty'
            ? '□'
            : node.label.length > 12
              ? `C${node.id}: ${node.label.slice(0, 10)}…`
              : `C${node.id}: ${node.label}`;
        return (
          <group
            key={node.id}
            position={pos}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover?.(`C${node.id} (${node.source === 'kb' ? 'KB' : node.source === 'neg_query' ? '¬Query' : node.source === 'empty' ? 'Contradiction' : 'Derived'}): ${node.label}`);
            }}
            onPointerOut={() => onHover?.(null)}
          >
            {isApex ? (
              <mesh castShadow>
                <octahedronGeometry args={[0.48, 0]} />
                <meshStandardMaterial
                  color={c.color}
                  emissive={c.emissive}
                  emissiveIntensity={c.intensity}
                  roughness={0.22}
                  metalness={0.45}
                />
              </mesh>
            ) : (
              <mesh castShadow>
                <boxGeometry args={[1.05, 0.42, 0.56]} />
                <meshStandardMaterial
                  color={c.color}
                  emissive={c.emissive}
                  emissiveIntensity={c.intensity}
                  roughness={0.32}
                  metalness={0.28}
                />
              </mesh>
            )}

            <SpriteLabel3D
              text={shortLabel}
              position={[0, isApex ? 0.72 : 0.5, 0]}
              isDark={isDark}
              variant={node.source === 'empty' ? 'alert' : 'default'}
              scale={isApex ? 0.42 : 0.34}
            />
          </group>
        );
      })}
    </group>
  );
}
