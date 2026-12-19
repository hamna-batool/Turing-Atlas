import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RouteId } from '../config';
import { buildGridPreset, runSearch } from '../algorithms/search';
import { SpriteLabel3D } from './SpriteLabel3D';
import { LabelledAxes } from './Scene3DShell';
import HeroNeural3D from './HeroNeural3D';

interface ModuleSceneProps {
  routeId: RouteId;
  isDark: boolean;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * 1. Knowledge Representation & Reasoning:
 * Layered 3D inference graph with light pulses travelling forward along rules
 * toward conclusion nodes (forward-chaining proof growth).
 */
function KRScene3D({ isDark }: { isDark: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);
  const pulseRef = useRef<THREE.InstancedMesh | null>(null);
  const nodeMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);

  const { nodes, edges } = useMemo(() => {
    const n = [
      // Fact Layer (bottom)
      { id: 'F1', label: 'Fever', pos: [-3.2, -1.6, 1.2] as [number, number, number], layer: 0, color: '#38BDF8' },
      { id: 'F2', label: 'Cough', pos: [-1.1, -1.6, -1.0] as [number, number, number], layer: 0, color: '#38BDF8' },
      { id: 'F3', label: 'Fatigue', pos: [1.1, -1.6, 1.4] as [number, number, number], layer: 0, color: '#38BDF8' },
      { id: 'F4', label: 'Rash', pos: [3.1, -1.6, -0.8] as [number, number, number], layer: 0, color: '#38BDF8' },
      // Rule Layer (middle)
      { id: 'R1', label: 'Rule 1', pos: [-2.0, 0.2, 0.1] as [number, number, number], layer: 1, color: '#F59E0B' },
      { id: 'R2', label: 'Rule 2', pos: [0.3, 0.2, 0.5] as [number, number, number], layer: 1, color: '#F59E0B' },
      { id: 'R3', label: 'Rule 3', pos: [2.3, 0.2, 0.2] as [number, number, number], layer: 1, color: '#F59E0B' },
      // Derived / Hypothesis Layer (top)
      { id: 'H1', label: 'Viral (CF 0.84)', pos: [-0.9, 2.0, 0.3] as [number, number, number], layer: 2, color: '#10B981' },
      { id: 'H2', label: 'Allergy (CF 0.62)', pos: [1.6, 2.0, 0.2] as [number, number, number], layer: 2, color: '#A78BFA' },
    ];
    const e: Array<{ a: number; b: number; tier: number }> = [
      { a: 0, b: 4, tier: 0 },
      { a: 1, b: 4, tier: 0 },
      { a: 1, b: 5, tier: 0 },
      { a: 2, b: 5, tier: 0 },
      { a: 3, b: 6, tier: 0 },
      { a: 2, b: 6, tier: 0 },
      { a: 4, b: 7, tier: 1 },
      { a: 5, b: 7, tier: 1 },
      { a: 5, b: 8, tier: 1 },
      { a: 6, b: 8, tier: 1 },
    ];
    return { nodes: n, edges: e };
  }, []);

  const lineGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (const edge of edges) {
      pts.push(new THREE.Vector3(...nodes[edge.a].pos), new THREE.Vector3(...nodes[edge.b].pos));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [nodes, edges]);

  useEffect(() => () => lineGeo.dispose(), [lineGeo]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.16;
    }

    const cycle = (t * 0.35) % 1;
    const pulse = pulseRef.current;
    if (pulse) {
      edges.forEach((edge, i) => {
        const start = edge.tier === 0 ? 0.0 : 0.45;
        const local = Math.max(0, Math.min(1, (cycle - start) / 0.45));
        const a = nodes[edge.a].pos;
        const b = nodes[edge.b].pos;
        _dummy.position.set(
          a[0] + (b[0] - a[0]) * local,
          a[1] + (b[1] - a[1]) * local,
          a[2] + (b[2] - a[2]) * local,
        );
        const s = local > 0 && local < 1 ? 0.11 : 0.001;
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        pulse.setMatrixAt(i, _dummy.matrix);
      });
      pulse.instanceMatrix.needsUpdate = true;
    }

    nodes.forEach((n, idx) => {
      const mat = nodeMatRefs.current[idx];
      if (!mat) return;
      const fireTime = n.layer === 0 ? 0.0 : n.layer === 1 ? 0.4 : 0.78;
      const active = cycle >= fireTime && cycle < fireTime + 0.32;
      mat.emissiveIntensity = active ? 0.85 : 0.25;
    });
  });

  return (
    <group ref={groupRef}>
      {/* Layer reference discs */}
      {[-1.6, 0.2, 2.0].map((y, idx) => (
        <mesh key={y} position={[0, y - 0.32, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[idx === 0 ? 3.5 : idx === 1 ? 2.7 : 2.1, (idx === 0 ? 3.5 : idx === 1 ? 2.7 : 2.1) + 0.06, 48]} />
          <meshBasicMaterial color={isDark ? '#334155' : '#94A3B8'} side={THREE.DoubleSide} transparent opacity={0.45} />
        </mesh>
      ))}

      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial color={isDark ? '#475569' : '#64748B'} transparent opacity={0.65} />
      </lineSegments>

      {nodes.map((n, idx) => (
        <group key={n.id} position={n.pos}>
          <mesh castShadow>
            {n.layer === 1 ? (
              <octahedronGeometry args={[0.32]} />
            ) : (
              <sphereGeometry args={[n.layer === 2 ? 0.34 : 0.26, 18, 18]} />
            )}
            <meshStandardMaterial
              ref={(el) => { nodeMatRefs.current[idx] = el; }}
              color={n.color}
              emissive={n.color}
              emissiveIntensity={0.3}
              roughness={0.28}
              metalness={0.3}
            />
          </mesh>
          <SpriteLabel3D text={n.label} position={[0, 0.56, 0]} isDark={isDark} scale={0.38} />
        </group>
      ))}

      <instancedMesh ref={pulseRef} args={[undefined, undefined, edges.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial color="#FDE68A" />
      </instancedMesh>
    </group>
  );
}

/**
 * 2. Maths & Logic Foundations:
 * 3D convex loss surface with a rolling gradient-descent ball and slope vector arrow.
 */
function MathsScene3D({ isDark }: { isDark: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);
  const ballRef = useRef<THREE.Mesh | null>(null);

  const geo = useMemo(() => {
    const seg = 34;
    const g = new THREE.PlaneGeometry(7.2, 7.2, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = (x * x + z * z * 0.72) * 0.14;
      pos.setY(i, y);
      const t = Math.min(1, y / 2.8);
      c.lerpColors(new THREE.Color('#06B6D4'), new THREE.Color(isDark ? '#F59E0B' : '#DC2626'), t);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, [isDark]);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.18;
    const p = (t * 0.25) % 1;
    const r = 3.1 * Math.pow(1 - p, 1.35);
    const ang = p * Math.PI * 3.5;
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = (x * x + z * z * 0.72) * 0.14 + 0.25;
    if (ballRef.current) ballRef.current.position.set(x, y, z);
  });

  return (
    <group ref={groupRef} position={[0, -0.7, 0]}>
      <mesh geometry={geo}>
        <meshStandardMaterial vertexColors roughness={0.5} metalness={0.12} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={ballRef} castShadow>
        <sphereGeometry args={[0.25, 20, 20]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#10B981" emissiveIntensity={0.65} roughness={0.18} />
      </mesh>
      <LabelledAxes size={2.8} labels={['w₁', 'L(w)', 'w₂']} origin={[-3.6, 0.1, -3.6]} isDark={isDark} />
    </group>
  );
}

/**
 * 3. Machine Learning:
 * 3D k-Means point cloud with 3 moving centroids and a translucent separating plane.
 */
function MLScene3D({ isDark }: { isDark: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);
  const ptsRef = useRef<THREE.InstancedMesh | null>(null);
  const cRefs = useRef<Array<THREE.Mesh | null>>([]);

  const { points, count } = useMemo(() => {
    const centers = [
      [-1.9, 0.6, -1.3],
      [1.8, -0.4, -0.9],
      [0.2, 0.9, 1.9],
    ];
    const colors = ['#38BDF8', '#10B981', '#F59E0B'];
    const list: Array<{ x: number; y: number; z: number; col: string }> = [];
    let seed = 17;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646 - 0.5;
    };
    centers.forEach((ctr, ci) => {
      for (let i = 0; i < 20; i++) {
        list.push({
          x: ctr[0] + rand() * 1.9,
          y: ctr[1] + rand() * 1.6,
          z: ctr[2] + rand() * 1.9,
          col: colors[ci],
        });
      }
    });
    return { points: list, count: list.length };
  }, []);

  useEffect(() => {
    const mesh = ptsRef.current;
    if (!mesh) return;
    points.forEach((p, i) => {
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.setScalar(0.11);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      _color.set(p.col);
      mesh.setColorAt(i, _color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [points]);

  const targets: Array<[number, number, number]> = [
    [-1.9, 0.6, -1.3],
    [1.8, -0.4, -0.9],
    [0.2, 0.9, 1.9],
  ];
  const centroidCols = ['#38BDF8', '#10B981', '#F59E0B'];

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.2;
    const converge = 0.5 - 0.5 * Math.cos(t * 0.85);
    cRefs.current.forEach((m, i) => {
      if (!m) return;
      const tgt = targets[i];
      const wobble = 1 - converge;
      m.position.set(
        tgt[0] + Math.sin(t + i * 2) * wobble * 1.1,
        tgt[1] + Math.cos(t * 1.1 + i) * wobble * 0.8,
        tgt[2] + Math.sin(t * 0.7 + i) * wobble * 1.1,
      );
    });
  });

  return (
    <group ref={groupRef}>
      <instancedMesh ref={ptsRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshStandardMaterial roughness={0.35} metalness={0.2} />
      </instancedMesh>
      {centroidCols.map((col, i) => (
        <mesh key={col} ref={(el) => { cRefs.current[i] = el; }}>
          <octahedronGeometry args={[0.3]} />
          <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.75} roughness={0.18} />
        </mesh>
      ))}
      {/* Decision boundary plane */}
      <mesh rotation={[0.18, 0.6, 0.22]}>
        <planeGeometry args={[5.4, 4.4]} />
        <meshStandardMaterial
          color={isDark ? '#818CF8' : '#6366F1'}
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <LabelledAxes size={2.6} labels={['x₁', 'x₂', 'x₃']} origin={[-2.9, -1.6, -2.9]} isDark={isDark} />
    </group>
  );
}

/**
 * 4. Game Studio:
 * 3D Minimax / Alpha-Beta tree where pruned branches fade out and the optimal path glows.
 */
function GamesScene3D({ isDark }: { isDark: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);

  const tree = useMemo(() => {
    const nodes = [
      { pos: [0, 2.1, 0] as [number, number, number], best: true, pruned: false, color: '#10B981' },
      { pos: [-2.4, 0.4, 0] as [number, number, number], best: true, pruned: false, color: '#38BDF8' },
      { pos: [0, 0.4, 0] as [number, number, number], best: false, pruned: false, color: '#38BDF8' },
      { pos: [2.4, 0.4, 0] as [number, number, number], best: false, pruned: true, color: '#F43F5E' },
      { pos: [-3.2, -1.4, 0.4] as [number, number, number], best: false, pruned: false, color: '#94A3B8' },
      { pos: [-1.6, -1.4, -0.3] as [number, number, number], best: true, pruned: false, color: '#10B981' },
      { pos: [-0.5, -1.4, 0.5] as [number, number, number], best: false, pruned: true, color: '#F43F5E' },
      { pos: [0.6, -1.4, -0.4] as [number, number, number], best: false, pruned: false, color: '#94A3B8' },
      { pos: [1.8, -1.4, 0.3] as [number, number, number], best: false, pruned: true, color: '#F43F5E' },
      { pos: [3.1, -1.4, -0.2] as [number, number, number], best: false, pruned: true, color: '#F43F5E' },
    ];
    const edges = [
      [0, 1], [0, 2], [0, 3],
      [1, 4], [1, 5], [2, 6], [2, 7], [3, 8], [3, 9],
    ];
    return { nodes, edges };
  }, []);

  const normalGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    tree.edges.forEach(([a, b]) => {
      if (!(tree.nodes[a].best && tree.nodes[b].best)) {
        pts.push(new THREE.Vector3(...tree.nodes[a].pos), new THREE.Vector3(...tree.nodes[b].pos));
      }
    });
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [tree]);

  const bestGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    tree.edges.forEach(([a, b]) => {
      if (tree.nodes[a].best && tree.nodes[b].best) {
        pts.push(new THREE.Vector3(...tree.nodes[a].pos), new THREE.Vector3(...tree.nodes[b].pos));
      }
    });
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [tree]);

  useEffect(() => {
    return () => {
      normalGeo.dispose();
      bestGeo.dispose();
    };
  }, [normalGeo, bestGeo]);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 0.4) * 0.3;
    }
  });

  return (
    <group ref={groupRef}>
      <lineSegments geometry={normalGeo}>
        <lineBasicMaterial color={isDark ? '#475569' : '#94A3B8'} transparent opacity={0.5} />
      </lineSegments>
      <lineSegments geometry={bestGeo}>
        <lineBasicMaterial color="#10B981" />
      </lineSegments>
      {tree.nodes.map((n, i) => (
        <mesh key={i} position={n.pos}>
          <sphereGeometry args={[n.best ? 0.3 : 0.22, 16, 16]} />
          <meshStandardMaterial
            color={n.color}
            emissive={n.color}
            emissiveIntensity={n.best ? 0.7 : n.pruned ? 0.1 : 0.25}
            transparent={n.pruned}
            opacity={n.pruned ? 0.45 : 1}
            roughness={0.3}
          />
        </mesh>
      ))}
      <SpriteLabel3D text="MAX" position={[0, 2.75, 0]} isDark={isDark} scale={0.4} />
      <SpriteLabel3D text="Pruned (β≤α)" position={[2.4, 1.05, 0]} variant="alert" scale={0.36} />
    </group>
  );
}

/**
 * 5. RL Grid World:
 * 5x5 Q-value bars with a glowing agent moving toward the reward tile.
 */
function RLScene3D({ isDark }: { isDark: boolean }) {
  const agentRef = useRef<THREE.Mesh | null>(null);
  const path = useMemo(
    () => [
      [-2, -2], [-2, -1], [-1, -1], [0, -1], [0, 0], [1, 0], [2, 0], [2, 1], [2, 2],
    ],
    [],
  );

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const prog = (t * 0.65) % (path.length - 1);
    const idx = Math.floor(prog);
    const frac = prog - idx;
    const a = path[idx];
    const b = path[Math.min(path.length - 1, idx + 1)];
    if (agentRef.current) {
      agentRef.current.position.set(
        a[0] + (b[0] - a[0]) * frac,
        0.55 + Math.abs(Math.sin(frac * Math.PI)) * 0.35,
        a[1] + (b[1] - a[1]) * frac,
      );
    }
  });

  return (
    <group rotation={[0, -0.35, 0]} position={[0, -0.4, 0]}>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[5.5, 0.16, 5.5]} />
        <meshStandardMaterial color={isDark ? '#0F1522' : '#CBD5E1'} roughness={0.85} />
      </mesh>
      {Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 5 }, (_, c) => {
          const x = c - 2;
          const z = r - 2;
          const isGoal = r === 4 && c === 4;
          const isHazard = (r === 1 && c === 2) || (r === 3 && c === 1);
          const q = isGoal ? 1.0 : isHazard ? 0.1 : Math.max(0.18, 1 - (Math.abs(4 - r) + Math.abs(4 - c)) * 0.12);
          const col = isGoal ? '#10B981' : isHazard ? '#F43F5E' : '#38BDF8';
          return (
            <mesh key={`${r}-${c}`} position={[x, (q * 1.15) / 2, z]} castShadow>
              <boxGeometry args={[0.78, q * 1.15, 0.78]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={isGoal ? 0.45 : 0.12} roughness={0.38} />
            </mesh>
          );
        }),
      )}
      <mesh ref={agentRef} castShadow>
        <sphereGeometry args={[0.26, 18, 18]} />
        <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.75} roughness={0.2} />
      </mesh>
      <SpriteLabel3D text="Goal +10" position={[2, 1.85, 2]} isDark={isDark} scale={0.38} />
    </group>
  );
}

/**
 * 6. Benchmark Arena:
 * Real 3D bar chart comparing live nodes expanded from our pure Search engine!
 */
function BenchmarksScene3D({ isDark }: { isDark: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null);

  const data = useMemo(() => {
    const preset = buildGridPreset('barrier', 12, 16);
    const algos = ['BFS', 'UCS', 'GREEDY', 'ASTAR'] as const;
    return algos.map((id, i) => {
      const res = runSearch({
        ...preset,
        algorithm: id,
        heuristic: 'manhattan',
      });
      return {
        label: id,
        expanded: Number(res.metrics.nodesExpanded) || 1,
        x: (i - 1.5) * 1.5,
        color: id === 'ASTAR' ? '#10B981' : id === 'GREEDY' ? '#F59E0B' : id === 'UCS' ? '#818CF8' : '#38BDF8',
      };
    });
  }, []);

  const maxExp = Math.max(...data.map((d) => d.expanded), 1);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 0.35) * 0.25;
    }
  });

  return (
    <group ref={groupRef} position={[0, -1.1, 0]}>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[6.6, 0.16, 3.0]} />
        <meshStandardMaterial color={isDark ? '#0F1522' : '#CBD5E1'} roughness={0.85} />
      </mesh>
      {data.map((d) => {
        const h = Math.max(0.35, (d.expanded / maxExp) * 3.4);
        return (
          <group key={d.label} position={[d.x, 0, 0]}>
            <mesh position={[0, h / 2, 0]} castShadow>
              <boxGeometry args={[0.85, h, 0.85]} />
              <meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={0.28} roughness={0.32} metalness={0.25} />
            </mesh>
            <SpriteLabel3D text={`${d.label}: ${d.expanded}`} position={[0, h + 0.55, 0]} isDark={isDark} scale={0.36} />
          </group>
        );
      })}
    </group>
  );
}

/**
 * 7. Real-World Applications:
 * 3D city block layout with an animated vehicle gliding along a weighted shortest-path tube.
 */
function CityRouteScene3D({ isDark }: { isDark: boolean }) {
  const carRef = useRef<THREE.Mesh | null>(null);
  const { curve, tubeGeo } = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.6, 0.22, -2.2),
      new THREE.Vector3(-0.6, 0.22, -2.2),
      new THREE.Vector3(-0.6, 0.22, 0.0),
      new THREE.Vector3(1.2, 0.22, 0.0),
      new THREE.Vector3(1.2, 0.22, 2.0),
      new THREE.Vector3(2.6, 0.22, 2.0),
    ]);
    return { curve: c, tubeGeo: new THREE.TubeGeometry(c, 50, 0.1, 8, false) };
  }, []);

  useEffect(() => () => tubeGeo.dispose(), [tubeGeo]);

  useFrame((state) => {
    const u = (state.clock.getElapsedTime() * 0.22) % 1;
    if (carRef.current) curve.getPointAt(u, carRef.current.position);
  });

  const blocks = [
    [-1.7, 1.3, -1.1], [-1.7, 2.1, 1.2], [0.4, 1.6, -1.3],
    [0.3, 1.0, 1.4], [2.1, 1.9, -1.2], [2.3, 0.9, 0.6],
  ];

  return (
    <group position={[0, -0.5, 0]} rotation={[0, -0.35, 0]}>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[6.4, 0.16, 6.0]} />
        <meshStandardMaterial color={isDark ? '#0F1522' : '#CBD5E1'} roughness={0.85} />
      </mesh>
      {blocks.map(([x, h, z], i) => (
        <mesh key={i} position={[x, h / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[1.05, h, 1.05]} />
          <meshStandardMaterial color={isDark ? '#1E293B' : '#64748B'} roughness={0.62} metalness={0.22} />
        </mesh>
      ))}
      <mesh geometry={tubeGeo}>
        <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.6} />
      </mesh>
      <mesh ref={carRef} castShadow>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#38BDF8" emissiveIntensity={0.85} />
      </mesh>
    </group>
  );
}

/**
 * 8. Learn Hub:
 * Orbital CS 205 topic rings revolving gently around a central core.
 */
function LearnHubScene3D({ isDark }: { isDark: boolean }) {
  const ring1 = useRef<THREE.Mesh | null>(null);
  const ring2 = useRef<THREE.Mesh | null>(null);
  const core = useRef<THREE.Mesh | null>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (ring1.current) ring1.current.rotation.z += dt * 0.45;
    if (ring2.current) ring2.current.rotation.x += dt * 0.35;
    if (core.current) core.current.rotation.y += dt * 0.5;
  });

  return (
    <group>
      <mesh ref={core}>
        <icosahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial color={isDark ? '#38BDF8' : '#0284C7'} emissive="#0EA5E9" emissiveIntensity={0.35} roughness={0.25} metalness={0.5} />
      </mesh>
      <mesh ref={ring1} rotation={[Math.PI / 3, 0, 0]}>
        <torusGeometry args={[2.1, 0.06, 12, 64]} />
        <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.45} />
      </mesh>
      <mesh ref={ring2} rotation={[0, Math.PI / 4, Math.PI / 3]}>
        <torusGeometry args={[2.6, 0.05, 12, 64]} />
        <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

export default function ModuleScene3D({ routeId, isDark }: ModuleSceneProps) {
  switch (routeId) {
    case 'kr':
      return <KRScene3D isDark={isDark} />;
    case 'maths':
      return <MathsScene3D isDark={isDark} />;
    case 'ml':
      return <MLScene3D isDark={isDark} />;
    case 'neural':
      return <HeroNeural3D isDark={isDark} />;
    case 'games':
      return <GamesScene3D isDark={isDark} />;
    case 'rl':
      return <RLScene3D isDark={isDark} />;
    case 'benchmarks':
      return <BenchmarksScene3D isDark={isDark} />;
    case 'applications':
      return <CityRouteScene3D isDark={isDark} />;
    case 'learn':
    default:
      return <LearnHubScene3D isDark={isDark} />;
  }
}
