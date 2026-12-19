import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { buildGridPreset, cellKey, runSearch } from '../algorithms/search';

interface HeroSearch3DProps {
  isDark: boolean;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Live looping 3D Search hero preview powered by the real pure A* trace engine.
 * Shows extruded walls, rising g/f-cost towers, pulsing frontier caps, and a
 * glowing optimal path tube with a gliding traversal beacon.
 */
export default function HeroSearch3D({ isDark }: HeroSearch3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const towerRef = useRef<THREE.InstancedMesh | null>(null);
  const wallRef = useRef<THREE.InstancedMesh | null>(null);
  const frontierRef = useRef<THREE.InstancedMesh | null>(null);
  const travelerRef = useRef<THREE.Mesh | null>(null);

  const rows = 9;
  const cols = 11;
  const total = rows * cols;
  const heightsRef = useRef<Float32Array>(new Float32Array(total));

  const { preset, trace, wallIndices, pathCurve } = useMemo(() => {
    const p = buildGridPreset('barrier', rows, cols);
    const t = runSearch({
      rows: p.rows,
      cols: p.cols,
      start: p.start,
      goal: p.goal,
      walls: p.walls,
      weights: p.weights,
      algorithm: 'ASTAR',
      heuristic: 'manhattan',
    });
    const wIdx: number[] = [];
    for (let i = 0; i < total; i++) {
      if (p.walls[i]) wIdx.push(i);
    }
    const last = t.steps[t.steps.length - 1]?.state;
    const cx = (c: number) => c - (cols - 1) / 2;
    const cz = (r: number) => r - (rows - 1) / 2;
    const maxF = Math.max(1, t.meta.maxF);
    let curve: THREE.CatmullRomCurve3 | null = null;
    if (last?.path && last.path.length >= 2) {
      const pts = last.path.map((pt) => {
        const norm = Math.min(1, (last.fCosts[cellKey(pt.r, pt.c)] ?? 0) / maxF);
        return new THREE.Vector3(cx(pt.c), 0.45 + norm * 1.45, cz(pt.r));
      });
      curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.25);
    }
    return { preset: p, trace: t, wallIndices: wIdx, pathCurve: curve };
  }, []);

  const pathTubeGeo = useMemo(() => {
    if (!pathCurve) return null;
    return new THREE.TubeGeometry(pathCurve, 56, 0.11, 10, false);
  }, [pathCurve]);

  useEffect(() => {
    return () => {
      pathTubeGeo?.dispose();
    };
  }, [pathTubeGeo]);

  // Populate wall blocks once
  useEffect(() => {
    const mesh = wallRef.current;
    if (!mesh) return;
    const cx = (c: number) => c - (cols - 1) / 2;
    const cz = (r: number) => r - (rows - 1) / 2;
    wallIndices.forEach((cellIdx, i) => {
      const r = Math.floor(cellIdx / cols);
      const c = cellIdx % cols;
      _dummy.position.set(cx(c), 0.52, cz(r));
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(0.9, 1.04, 0.9);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [wallIndices]);

  const cx = (c: number) => c - (cols - 1) / 2;
  const cz = (r: number) => r - (rows - 1) / 2;
  const maxF = Math.max(1, trace.meta.maxF);

  // Cache explored/frontier lookup sets per step index to avoid per-frame allocations
  const stepSets = useMemo(() => {
    return trace.steps.map((s) => ({
      explored: new Set(s.state.explored),
      frontier: s.state.frontier,
      fCosts: s.state.fCosts,
      current: s.state.current,
    }));
  }, [trace.steps]);

  const pathMeshRef = useRef<THREE.Mesh | null>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const t = state.clock.getElapsedTime();

    // Gentle orbital sway
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.22) * 0.28 - 0.12;
    }

    // Loop cleanly: 70% expanding A*, 30% holding & gliding along final optimal path
    const stepCount = stepSets.length;
    const cycle = (t * 0.14) % 1;
    const expandEnd = 0.72;
    const stepIdx =
      cycle < expandEnd
        ? Math.min(stepCount - 1, Math.floor((cycle / expandEnd) * stepCount))
        : stepCount - 1;
    const active = stepSets[stepIdx];
    const showPath = cycle >= expandEnd - 0.04;

    // Animate cost towers
    const tower = towerRef.current;
    if (tower) {
      for (let i = 0; i < total; i++) {
        if (preset.walls[i]) {
          _dummy.position.set(0, -10, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          tower.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const r = Math.floor(i / cols);
        const c = i % cols;
        const k = cellKey(r, c);
        const isCurrent = active.current?.r === r && active.current?.c === c;
        const isExp = active.explored.has(k);
        const norm = Math.min(1, (active.fCosts[k] ?? 0) / maxF);

        let targetH = 0.06;
        if (isCurrent) {
          targetH = 0.4 + norm * 1.5;
          _color.set('#F59E0B');
        } else if (isExp) {
          targetH = 0.2 + norm * 1.38;
          _color.set('#0284C7').lerp(new THREE.Color('#38BDF8'), 1 - norm * 0.65);
        } else {
          _color.set(isDark ? '#1B2435' : '#DDE5EF');
        }

        const nextH = THREE.MathUtils.damp(heightsRef.current[i], targetH, 8, dt);
        heightsRef.current[i] = nextH;

        _dummy.position.set(cx(c), nextH / 2, cz(r));
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(0.86, nextH, 0.86);
        _dummy.updateMatrix();
        tower.setMatrixAt(i, _dummy.matrix);
        tower.setColorAt(i, _color);
      }
      tower.instanceMatrix.needsUpdate = true;
      if (tower.instanceColor) tower.instanceColor.needsUpdate = true;
    }

    // Pulsing frontier caps
    const front = frontierRef.current;
    if (front) {
      const pulse = 0.88 + Math.sin(t * 6) * 0.1;
      let count = 0;
      for (let j = 0; j < active.frontier.length && count < total; j++) {
        const k = active.frontier[j];
        const [rs, cs] = k.split(',');
        const r = Number(rs);
        const c = Number(cs);
        const h = heightsRef.current[r * cols + c] ?? 0.2;
        _dummy.position.set(cx(c), h + 0.12, cz(r));
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(0.72 * pulse, 0.12, 0.72 * pulse);
        _dummy.updateMatrix();
        front.setMatrixAt(count, _dummy.matrix);
        count++;
      }
      front.count = count;
      front.instanceMatrix.needsUpdate = true;
    }

    // Reveal path tube & glide beacon
    if (pathMeshRef.current) {
      pathMeshRef.current.visible = showPath;
    }
    if (travelerRef.current && pathCurve) {
      travelerRef.current.visible = showPath;
      if (showPath) {
        const u = Math.min(1, Math.max(0, (cycle - (expandEnd - 0.04)) / (1 - (expandEnd - 0.04))));
        pathCurve.getPointAt(u, travelerRef.current.position);
        travelerRef.current.position.y += 0.16;
      }
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.3, 0]}>
      {/* Base grounded slab */}
      <mesh position={[0, -0.14, 0]} receiveShadow>
        <boxGeometry args={[cols + 0.6, 0.26, rows + 0.6]} />
        <meshStandardMaterial color={isDark ? '#0F1522' : '#CBD5E1'} roughness={0.85} metalness={0.12} />
      </mesh>

      {/* Instanced search towers */}
      <instancedMesh ref={towerRef} args={[undefined, undefined, total]} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.42} metalness={0.18} />
      </instancedMesh>

      {/* Extruded maze wall blocks */}
      {wallIndices.length > 0 && (
        <instancedMesh ref={wallRef} args={[undefined, undefined, wallIndices.length]} castShadow receiveShadow frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={isDark ? '#334155' : '#475569'} roughness={0.62} metalness={0.25} />
        </instancedMesh>
      )}

      {/* Pulsing frontier caps */}
      <instancedMesh ref={frontierRef} args={[undefined, undefined, total]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.5} roughness={0.28} />
      </instancedMesh>

      {/* Optimal A* path tube */}
      {pathTubeGeo && (
        <mesh ref={pathMeshRef} geometry={pathTubeGeo} visible={false}>
          <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.7} roughness={0.2} metalness={0.35} />
        </mesh>
      )}

      {/* Gliding path beacon */}
      <mesh ref={travelerRef} visible={false}>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshStandardMaterial color="#F8FAFC" emissive="#34D399" emissiveIntensity={0.9} roughness={0.15} />
      </mesh>

      {/* Start beacon */}
      <group position={[cx(preset.start.c), 0.12, cz(preset.start.r)]}>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.24, 0.32, 0.48, 16]} />
          <meshStandardMaterial color="#F43F5E" roughness={0.32} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0.68, 0]}>
          <sphereGeometry args={[0.22, 16, 16]} />
          <meshStandardMaterial color="#FB7185" emissive="#F43F5E" emissiveIntensity={0.6} roughness={0.2} />
        </mesh>
      </group>

      {/* Goal beacon */}
      <group position={[cx(preset.goal.c), 0.12, cz(preset.goal.r)]}>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.24, 0.32, 0.48, 16]} />
          <meshStandardMaterial color="#059669" roughness={0.32} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <octahedronGeometry args={[0.28]} />
          <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.75} roughness={0.2} />
        </mesh>
      </group>
    </group>
  );
}
