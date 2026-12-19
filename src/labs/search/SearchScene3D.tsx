import { useEffect, useMemo, useRef } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { cellKey, GridCoord, SearchMeta, SearchStepState } from '../../algorithms/search';
import { LabelledAxes } from '../../components/Scene3DShell';

interface SearchScene3DProps {
  rows: number;
  cols: number;
  walls: boolean[];
  weights: number[];
  start: GridCoord;
  goal: GridCoord;
  stepState: SearchStepState;
  meta: SearchMeta;
  heightMetric: 'g' | 'f';
  isDark: boolean;
  onHoverCell: (info: string | null) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export default function SearchScene3D({
  rows,
  cols,
  walls,
  weights,
  start,
  goal,
  stepState,
  meta,
  heightMetric,
  isDark,
  onHoverCell,
}: SearchScene3DProps) {
  const total = rows * cols;
  const towerRef = useRef<THREE.InstancedMesh | null>(null);
  const wallRef = useRef<THREE.InstancedMesh | null>(null);
  const frontierRef = useRef<THREE.InstancedMesh | null>(null);
  const currentHeights = useRef<Float32Array>(new Float32Array(total));

  // Ensure height buffer matches grid size
  if (currentHeights.current.length !== total) {
    currentHeights.current = new Float32Array(total);
  }

  const wallIndices = useMemo(() => {
    const idx: number[] = [];
    for (let i = 0; i < total; i++) {
      if (walls[i]) idx.push(i);
    }
    return idx;
  }, [walls, total]);

  const exploredSet = useMemo(() => new Set(stepState.explored), [stepState.explored]);
  const exploredBackSet = useMemo(() => new Set(stepState.exploredBackward), [stepState.exploredBackward]);
  const frontierSet = useMemo(
    () => new Set([...stepState.frontier, ...stepState.frontierBackward]),
    [stepState.frontier, stepState.frontierBackward],
  );
  const frontierBackSet = useMemo(() => new Set(stepState.frontierBackward), [stepState.frontierBackward]);

  const cx = (c: number) => c - (cols - 1) / 2;
  const cz = (r: number) => r - (rows - 1) / 2;

  const maxCost = Math.max(1, heightMetric === 'g' ? meta.maxG : meta.maxF);

  // Place extruded wall blocks whenever walls change
  useEffect(() => {
    const mesh = wallRef.current;
    if (!mesh) return;
    wallIndices.forEach((cellIdx, i) => {
      const r = Math.floor(cellIdx / cols);
      const c = cellIdx % cols;
      _dummy.position.set(cx(c), 0.72, cz(r));
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(0.92, 1.44, 0.92);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [wallIndices, rows, cols]);

  // Precompute target heights and colors for cell towers
  const targetData = useMemo(() => {
    const heights = new Float32Array(total);
    const colors = new Float32Array(total * 3);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const k = cellKey(r, c);
        if (walls[i]) {
          heights[i] = 0.01;
          continue;
        }
        const isCurrent = stepState.current?.r === r && stepState.current?.c === c;
        const isExpF = exploredSet.has(k);
        const isExpB = exploredBackSet.has(k);
        const isWeight = (weights[i] ?? 1) > 1;
        const rawCost = heightMetric === 'g' ? (stepState.gCosts[k] ?? 0) : (stepState.fCosts[k] ?? 0);
        const norm = Math.min(1, rawCost / maxCost);

        if (isCurrent) {
          heights[i] = 0.45 + norm * 2.15 + 0.35;
          _color.set('#F59E0B');
        } else if (isExpF) {
          heights[i] = 0.25 + norm * 2.1;
          _color.set('#0EA5E9').lerp(new THREE.Color('#38BDF8'), 1 - norm * 0.65);
        } else if (isExpB) {
          heights[i] = 0.25 + norm * 2.1;
          _color.set('#8B5CF6').lerp(new THREE.Color('#C4B5FD'), 1 - norm * 0.5);
        } else if (isWeight) {
          heights[i] = 0.14;
          _color.set(isDark ? '#4B3621' : '#D9B99B');
        } else {
          heights[i] = 0.06;
          _color.set(isDark ? '#1B2435' : '#DDE5EF');
        }
        colors[i * 3] = _color.r;
        colors[i * 3 + 1] = _color.g;
        colors[i * 3 + 2] = _color.b;
      }
    }
    return { heights, colors };
  }, [rows, cols, total, walls, weights, stepState, exploredSet, exploredBackSet, heightMetric, maxCost, isDark]);

  // Animate tower rising & frontier pulsing with zero per-frame allocations
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const tower = towerRef.current;
    if (tower) {
      for (let i = 0; i < total; i++) {
        if (walls[i]) {
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.position.set(0, -10, 0);
          _dummy.updateMatrix();
          tower.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const curH = currentHeights.current[i];
        const nextH = THREE.MathUtils.damp(curH, targetData.heights[i], 8.5, dt);
        currentHeights.current[i] = nextH;
        const r = Math.floor(i / cols);
        const c = i % cols;
        _dummy.position.set(cx(c), nextH / 2, cz(r));
        _dummy.scale.set(0.88, nextH, 0.88);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        tower.setMatrixAt(i, _dummy.matrix);
        _color.setRGB(targetData.colors[i * 3], targetData.colors[i * 3 + 1], targetData.colors[i * 3 + 2]);
        tower.setColorAt(i, _color);
      }
      tower.instanceMatrix.needsUpdate = true;
      if (tower.instanceColor) tower.instanceColor.needsUpdate = true;
    }

    const front = frontierRef.current;
    if (front) {
      const pulse = 0.88 + Math.sin(state.clock.getElapsedTime() * 5) * 0.09;
      let idx = 0;
      frontierSet.forEach((k) => {
        if (idx >= total) return;
        const [rs, cs] = k.split(',');
        const r = Number(rs);
        const c = Number(cs);
        const ci = r * cols + c;
        const baseH = currentHeights.current[ci] ?? 0.2;
        _dummy.position.set(cx(c), baseH + 0.14, cz(r));
        _dummy.scale.set(0.76 * pulse, 0.14, 0.76 * pulse);
        _dummy.rotation.set(0, 0, 0);
        _dummy.updateMatrix();
        front.setMatrixAt(idx, _dummy.matrix);
        _color.set(frontierBackSet.has(k) ? '#C084FC' : '#FBBF24');
        front.setColorAt(idx, _color);
        idx++;
      });
      front.count = idx;
      front.instanceMatrix.needsUpdate = true;
      if (front.instanceColor) front.instanceColor.needsUpdate = true;
    }
  });

  // Glowing 3D path tube geometry
  const pathGeo = useMemo(() => {
    if (!stepState.path || stepState.path.length < 2) return null;
    const pts = stepState.path.map((p) => {
      const k = cellKey(p.r, p.c);
      const raw = heightMetric === 'g' ? (stepState.gCosts[k] ?? 0) : (stepState.fCosts[k] ?? 0);
      const norm = Math.min(1, raw / maxCost);
      return new THREE.Vector3(cx(p.c), 0.55 + norm * 2.1, cz(p.r));
    });
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.25);
    return new THREE.TubeGeometry(curve, Math.max(24, pts.length * 6), 0.14, 10, false);
  }, [stepState.path, stepState.gCosts, stepState.fCosts, heightMetric, maxCost, rows, cols]);

  useEffect(() => {
    return () => {
      pathGeo?.dispose();
    };
  }, [pathGeo]);

  const handleTowerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const id = e.instanceId;
    if (id === undefined || id < 0 || id >= total) return;
    const r = Math.floor(id / cols);
    const c = id % cols;
    const k = cellKey(r, c);
    const g = stepState.gCosts[k];
    const h = stepState.hCosts[k];
    const f = stepState.fCosts[k];
    const w = weights[id] ?? 1;
    onHoverCell(
      `(${r}, ${c}) · w=${w}${g !== undefined ? ` · g=${g}` : ''}${h !== undefined ? ` · h=${h}` : ''}${f !== undefined ? ` · f=${f}` : ''}`,
    );
  };

  return (
    <group>
      {/* Base grounded slab */}
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <boxGeometry args={[cols + 0.6, 0.3, rows + 0.6]} />
        <meshStandardMaterial
          color={isDark ? '#0F1522' : '#CBD5E1'}
          roughness={0.85}
          metalness={0.1}
        />
      </mesh>

      {/* Instanced floor & explored cost towers */}
      <instancedMesh
        ref={towerRef}
        args={[undefined, undefined, total]}
        castShadow
        receiveShadow
        frustumCulled={false}
        onPointerMove={handleTowerMove}
        onPointerOut={() => onHoverCell(null)}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.42} metalness={0.18} />
      </instancedMesh>

      {/* Extruded wall blocks */}
      {wallIndices.length > 0 && (
        <instancedMesh
          ref={wallRef}
          args={[undefined, undefined, wallIndices.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color={isDark ? '#334155' : '#475569'}
            roughness={0.65}
            metalness={0.25}
          />
        </instancedMesh>
      )}

      {/* Pulsing frontier caps */}
      <instancedMesh
        ref={frontierRef}
        args={[undefined, undefined, total]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial emissive="#F59E0B" emissiveIntensity={0.45} roughness={0.3} />
      </instancedMesh>

      {/* Final path tube */}
      {pathGeo && (
        <mesh geometry={pathGeo}>
          <meshStandardMaterial
            color="#10B981"
            emissive="#10B981"
            emissiveIntensity={0.65}
            roughness={0.22}
            metalness={0.35}
          />
        </mesh>
      )}

      {/* Start beacon (composite 3-part marker) */}
      <group position={[cx(start.c), 0.12, cz(start.r)]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.36, 0.5, 16]} />
          <meshStandardMaterial color="#F43F5E" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <sphereGeometry args={[0.24, 16, 16]} />
          <meshStandardMaterial color="#FB7185" emissive="#F43F5E" emissiveIntensity={0.6} roughness={0.2} />
        </mesh>
        <mesh position={[0, 1.08, 0]}>
          <octahedronGeometry args={[0.14]} />
          <meshStandardMaterial color="#FFE4E6" emissive="#FDA4AF" emissiveIntensity={0.5} />
        </mesh>
      </group>

      {/* Goal beacon (composite 3-part marker) */}
      <group position={[cx(goal.c), 0.12, cz(goal.r)]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.36, 0.5, 16]} />
          <meshStandardMaterial color="#059669" roughness={0.35} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.85, 0]} castShadow>
          <octahedronGeometry args={[0.32]} />
          <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.75} roughness={0.18} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.04, 8, 24]} />
          <meshStandardMaterial color="#6EE7B7" emissive="#34D399" emissiveIntensity={0.5} />
        </mesh>
      </group>

      <LabelledAxes
        size={3.2}
        labels={['col (X)', `${heightMetric}-cost (Y)`, 'row (Z)']}
        origin={[-(cols / 2) - 0.5, 0.08, -(rows / 2) - 0.5]}
        isDark={isDark}
      />
    </group>
  );
}
