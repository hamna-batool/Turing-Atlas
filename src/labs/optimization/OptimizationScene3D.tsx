import { useEffect, useMemo } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  evaluateLandscape,
  OptAlgorithmId,
  OptMeta,
  OptStepState,
} from '../../algorithms/optimization';
import { LabelledAxes } from '../../components/Scene3DShell';
import { SpriteLabel3D } from '../../components/SpriteLabel3D';

interface OptimizationScene3DProps {
  stepState: OptStepState;
  meta: OptMeta;
  algorithm: OptAlgorithmId;
  isDark: boolean;
  onHover: (info: string | null) => void;
}

function mapHeight(val: number, zMin: number, zMax: number): number {
  const norm = Math.max(0, Math.min(1, (val - zMin) / Math.max(1e-5, zMax - zMin)));
  return norm * 3.8;
}

function rampColor(t: number, isDark: boolean): THREE.Color {
  // Perceptually crisp blue -> cyan -> emerald -> amber -> coral ramp
  const c = new THREE.Color();
  if (t < 0.25) {
    c.lerpColors(new THREE.Color(isDark ? '#0F3D6E' : '#1E40AF'), new THREE.Color('#06B6D4'), t / 0.25);
  } else if (t < 0.55) {
    c.lerpColors(new THREE.Color('#06B6D4'), new THREE.Color('#10B981'), (t - 0.25) / 0.3);
  } else if (t < 0.8) {
    c.lerpColors(new THREE.Color('#10B981'), new THREE.Color('#F59E0B'), (t - 0.55) / 0.25);
  } else {
    c.lerpColors(new THREE.Color('#F59E0B'), new THREE.Color('#F43F5E'), (t - 0.8) / 0.2);
  }
  return c;
}

export default function OptimizationScene3D({
  stepState,
  meta,
  algorithm,
  isDark,
  onHover,
}: OptimizationScene3DProps) {
  // 1. Landscape Mode
  const landscapeGeo = useMemo(() => {
    if (stepState.problem !== 'landscape') return null;
    const seg = 56;
    const geo = new THREE.PlaneGeometry(8.2, 8.2, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const { domainMin, domainMax, zMin, zMax } = meta;
    const span = domainMax - domainMin;

    for (let i = 0; i < pos.count; i++) {
      const gx = pos.getX(i);
      const gz = pos.getZ(i);
      const x = domainMin + ((gx + 4.1) / 8.2) * span;
      const y = domainMin + ((gz + 4.1) / 8.2) * span;
      const val = evaluateLandscape(meta.landscape, x, y);
      const h = mapHeight(val, zMin, zMax);
      pos.setY(i, h);
      const col = rampColor(Math.min(1, h / 3.8), isDark);
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [stepState.problem, meta, isDark]);

  // 2. Trail / path tube for landscape
  const pathTubeGeo = useMemo(() => {
    if (stepState.problem !== 'landscape' || stepState.path.length < 2) return null;
    const { domainMin, domainMax, zMin, zMax } = meta;
    const span = domainMax - domainMin;
    const toWorld = (x: number, y: number, z: number) =>
      new THREE.Vector3(
        ((x - domainMin) / span) * 8.2 - 4.1,
        mapHeight(z, zMin, zMax) + 0.16,
        ((y - domainMin) / span) * 8.2 - 4.1,
      );
    const pts = stepState.path.map((p) => toWorld(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, Math.max(20, pts.length * 4), 0.055, 8, false);
  }, [stepState.problem, stepState.path, meta]);

  // 3. TSP tour tube geometry
  const tspTubeGeo = useMemo(() => {
    if (stepState.problem !== 'tsp' || !stepState.cities || !stepState.tour || stepState.tour.length < 2) return null;
    const pts = stepState.tour.map((id) => {
      const c = stepState.cities![id];
      return new THREE.Vector3(c.x, 0.42, c.z);
    });
    const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.08);
    return new THREE.TubeGeometry(curve, pts.length * 10, 0.075, 10, true);
  }, [stepState.problem, stepState.cities, stepState.tour]);

  // 4. SA jump line & PSO velocity trails
  const saJumpGeo = useMemo(() => {
    if (
      stepState.problem !== 'landscape' ||
      algorithm !== 'SIMULATED_ANNEALING' ||
      stepState.trails.length === 0 ||
      stepState.trails[0].length !== 2
    ) {
      return null;
    }
    const { domainMin, domainMax, zMin, zMax } = meta;
    const span = domainMax - domainMin;
    const pts = stepState.trails[0].map((p) =>
      new THREE.Vector3(
        ((p.x - domainMin) / span) * 8.2 - 4.1,
        mapHeight(p.z, zMin, zMax) + 0.22,
        ((p.y - domainMin) / span) * 8.2 - 4.1,
      ),
    );
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [stepState.problem, stepState.trails, algorithm, meta]);

  const psoTrailsGeo = useMemo(() => {
    if (stepState.problem !== 'landscape' || algorithm !== 'PSO' || stepState.trails.length === 0) {
      return null;
    }
    const { domainMin, domainMax, zMin, zMax } = meta;
    const span = domainMax - domainMin;
    const pts: THREE.Vector3[] = [];
    for (const trail of stepState.trails) {
      for (let i = 0; i < trail.length - 1; i++) {
        const a = trail[i];
        const b = trail[i + 1];
        pts.push(
          new THREE.Vector3(
            ((a.x - domainMin) / span) * 8.2 - 4.1,
            mapHeight(a.z, zMin, zMax) + 0.22,
            ((a.y - domainMin) / span) * 8.2 - 4.1,
          ),
          new THREE.Vector3(
            ((b.x - domainMin) / span) * 8.2 - 4.1,
            mapHeight(b.z, zMin, zMax) + 0.22,
            ((b.y - domainMin) / span) * 8.2 - 4.1,
          ),
        );
      }
    }
    if (pts.length === 0) return null;
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [stepState.problem, stepState.trails, algorithm, meta]);

  useEffect(() => {
    return () => {
      landscapeGeo?.dispose();
      pathTubeGeo?.dispose();
      tspTubeGeo?.dispose();
      saJumpGeo?.dispose();
      psoTrailsGeo?.dispose();
    };
  }, [landscapeGeo, pathTubeGeo, tspTubeGeo, saJumpGeo, psoTrailsGeo]);

  if (stepState.problem === 'landscape') {
    const { domainMin, domainMax, zMin, zMax } = meta;
    const span = domainMax - domainMin;
    const toWorld = (x: number, y: number, z: number): [number, number, number] => [
      ((x - domainMin) / span) * 8.2 - 4.1,
      mapHeight(z, zMin, zMax) + 0.22,
      ((y - domainMin) / span) * 8.2 - 4.1,
    ];

    const handleSurfaceHover = (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const px = e.point.x;
      const pz = e.point.z;
      const x = domainMin + ((px + 4.1) / 8.2) * span;
      const y = domainMin + ((pz + 4.1) / 8.2) * span;
      const val = evaluateLandscape(meta.landscape, x, y);
      onHover(`x=${x.toFixed(2)} · y=${y.toFixed(2)} · f(x,y)=${val.toFixed(3)}`);
    };

    return (
      <group>
        {landscapeGeo && (
          <mesh
            geometry={landscapeGeo}
            receiveShadow
            onPointerMove={handleSurfaceHover}
            onPointerOut={() => onHover(null)}
          >
            <meshStandardMaterial
              vertexColors
              roughness={0.55}
              metalness={0.12}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Base grounded frame */}
        <mesh position={[0, -0.09, 0]}>
          <boxGeometry args={[8.5, 0.16, 8.5]} />
          <meshStandardMaterial color={isDark ? '#111622' : '#CBD5E1'} roughness={0.85} />
        </mesh>

        {/* Path ribbon */}
        {pathTubeGeo && (
          <mesh geometry={pathTubeGeo}>
            <meshStandardMaterial color="#F8FAFC" emissive="#38BDF8" emissiveIntensity={0.45} roughness={0.25} />
          </mesh>
        )}

        {/* SA proposed jump arc */}
        {saJumpGeo && (
          <lineSegments geometry={saJumpGeo}>
            <lineBasicMaterial color={stepState.accepted ? '#10B981' : '#F43F5E'} />
          </lineSegments>
        )}

        {/* PSO velocity trails */}
        {psoTrailsGeo && (
          <lineSegments geometry={psoTrailsGeo}>
            <lineBasicMaterial color="#FCD34D" transparent opacity={0.7} />
          </lineSegments>
        )}

        {/* Population / PSO particles */}
        {(algorithm === 'GENETIC' || algorithm === 'PSO') &&
          stepState.particles.map((p, idx) => {
            const pos = toWorld(p.x, p.y, p.z);
            return (
              <mesh key={idx} position={pos}>
                <sphereGeometry args={[idx === 0 && algorithm === 'GENETIC' ? 0.2 : 0.13, 14, 14]} />
                <meshStandardMaterial
                  color={idx === 0 && algorithm === 'GENETIC' ? '#10B981' : '#FBBF24'}
                  emissive={idx === 0 && algorithm === 'GENETIC' ? '#10B981' : '#F59E0B'}
                  emissiveIntensity={0.65}
                  roughness={0.2}
                />
              </mesh>
            );
          })}

        {/* Primary rolling ball / current solution */}
        {stepState.current && (
          <mesh position={toWorld(stepState.current.x, stepState.current.y, stepState.current.z)} castShadow>
            <sphereGeometry args={[0.24, 22, 22]} />
            <meshStandardMaterial
              color="#FFFFFF"
              emissive={stepState.accepted === false ? '#F43F5E' : '#38BDF8'}
              emissiveIntensity={0.6}
              roughness={0.18}
              metalness={0.5}
            />
          </mesh>
        )}

        {/* Global best beacon */}
        {stepState.best && (
          <mesh position={toWorld(stepState.best.x, stepState.best.y, stepState.best.z)}>
            <octahedronGeometry args={[0.26]} />
            <meshStandardMaterial color="#10B981" emissive="#10B981" emissiveIntensity={0.8} roughness={0.2} />
          </mesh>
        )}

        <LabelledAxes size={2.8} labels={['x', 'f(x,y)', 'y']} origin={[-4.5, 0.1, -4.5]} isDark={isDark} />
      </group>
    );
  }

  if (stepState.problem === 'tsp') {
    const cities = stepState.cities ?? [];
    return (
      <group>
        {/* Grounded plateau */}
        <mesh position={[0, -0.1, 0]} receiveShadow>
          <cylinderGeometry args={[5.6, 5.8, 0.2, 48]} />
          <meshStandardMaterial color={isDark ? '#111622' : '#DDE5EF'} roughness={0.85} metalness={0.08} />
        </mesh>

        {/* Tour tube */}
        {tspTubeGeo && (
          <mesh geometry={tspTubeGeo}>
            <meshStandardMaterial
              color={stepState.done ? '#10B981' : '#38BDF8'}
              emissive={stepState.done ? '#10B981' : '#0284C7'}
              emissiveIntensity={0.55}
              roughness={0.25}
              metalness={0.35}
            />
          </mesh>
        )}

        {/* City spheres on pedestals */}
        {cities.map((c) => (
          <group
            key={c.id}
            position={[c.x, 0, c.z]}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(`City ${c.label} · (${c.x.toFixed(2)}, ${c.z.toFixed(2)})`);
            }}
            onPointerOut={() => onHover(null)}
          >
            <mesh position={[0, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.22, 0.32, 16]} />
              <meshStandardMaterial color={isDark ? '#334155' : '#64748B'} roughness={0.5} metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.48, 0]} castShadow>
              <sphereGeometry args={[0.24, 18, 18]} />
              <meshStandardMaterial
                color="#F59E0B"
                emissive="#F59E0B"
                emissiveIntensity={0.35}
                roughness={0.25}
                metalness={0.35}
              />
            </mesh>
            <SpriteLabel3D text={c.label} position={[0, 0.96, 0]} isDark={isDark} scale={0.42} />
          </group>
        ))}

        <LabelledAxes size={2.5} labels={['X', 'Y', 'Z']} origin={[-5.4, 0.05, -5.4]} isDark={isDark} />
      </group>
    );
  }

  // 3. N-Queens 3D Chessboard
  const queens = stepState.queens ?? [];
  const n = queens.length || 6;
  const offset = (n - 1) / 2;

  const isAttacked = (col: number): boolean => {
    const row = queens[col];
    for (let j = 0; j < n; j++) {
      if (j === col) continue;
      if (queens[j] === row || Math.abs(queens[j] - row) === Math.abs(j - col)) return true;
    }
    return false;
  };

  const conflictSegments: Array<[THREE.Vector3, THREE.Vector3]> = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (queens[i] === queens[j] || Math.abs(queens[i] - queens[j]) === Math.abs(i - j)) {
        conflictSegments.push([
          new THREE.Vector3(i - offset, 0.95, queens[i] - offset),
          new THREE.Vector3(j - offset, 0.95, queens[j] - offset),
        ]);
      }
    }
  }

  return (
    <group>
      {/* Board frame */}
      <mesh position={[0, -0.14, 0]} receiveShadow>
        <boxGeometry args={[n + 0.5, 0.24, n + 0.5]} />
        <meshStandardMaterial color={isDark ? '#1E293B' : '#475569'} roughness={0.65} metalness={0.2} />
      </mesh>

      {/* Tiles */}
      {Array.from({ length: n }, (_, r) =>
        Array.from({ length: n }, (_, c) => {
          const darkTile = (r + c) % 2 === 1;
          return (
            <mesh key={`${r}-${c}`} position={[c - offset, 0.02, r - offset]} receiveShadow>
              <boxGeometry args={[0.96, 0.08, 0.96]} />
              <meshStandardMaterial
                color={
                  darkTile
                    ? isDark ? '#1E293B' : '#64748B'
                    : isDark ? '#334155' : '#E2E8F0'
                }
                roughness={0.7}
              />
            </mesh>
          );
        }),
      )}

      {/* Multi-part sculpted Queen pieces */}
      {queens.map((row, col) => {
        const attacked = isAttacked(col);
        const colHex = attacked ? '#F43F5E' : '#10B981';
        return (
          <group
            key={col}
            position={[col - offset, 0.06, row - offset]}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(`Queen col ${col + 1}, row ${row + 1} · ${attacked ? 'Attacking' : 'Safe'}`);
            }}
            onPointerOut={() => onHover(null)}
          >
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.34, 0.28, 18]} />
              <meshStandardMaterial color={colHex} roughness={0.3} metalness={0.4} />
            </mesh>
            <mesh position={[0, 0.56, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.22, 0.56, 16]} />
              <meshStandardMaterial color={colHex} roughness={0.28} metalness={0.45} />
            </mesh>
            <mesh position={[0, 0.96, 0]} castShadow>
              <sphereGeometry args={[0.19, 16, 16]} />
              <meshStandardMaterial
                color={colHex}
                emissive={colHex}
                emissiveIntensity={0.45}
                roughness={0.2}
                metalness={0.5}
              />
            </mesh>
          </group>
        );
      })}

      {/* Conflict arcs */}
      {conflictSegments.length > 0 && (
        <ConflictLines segments={conflictSegments} />
      )}

      <LabelledAxes size={2.2} labels={['col', 'Y', 'row']} origin={[-offset - 0.8, 0.08, -offset - 0.8]} isDark={isDark} />
    </group>
  );
}

function ConflictLines({ segments }: { segments: Array<[THREE.Vector3, THREE.Vector3]> }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (const [a, b] of segments) pts.push(a, b);
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [segments]);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#FB7185" />
    </lineSegments>
  );
}
