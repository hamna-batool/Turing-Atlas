import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface HeroCsp3DProps {
  isDark: boolean;
}

const NODES = [
  { x: -1.8, z: -1.0, color: '#38BDF8' },
  { x: 0.0, z: -1.8, color: '#F43F5E' },
  { x: 1.8, z: -0.8, color: '#10B981' },
  { x: 1.2, z: 1.3, color: '#38BDF8' },
  { x: -1.2, z: 1.3, color: '#F43F5E' },
];

const EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 0],
  [0, 3],
  [1, 4],
];

/**
 * Compact live 3D Constraint Satisfaction animation for the CSP Lab card.
 * Shows pedestals sequentially being assigned valid colours while their
 * floating domain cubes shrink away when pruned.
 */
export default function HeroCsp3D({ isDark }: HeroCsp3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const nodeMatRefs = useRef<Array<THREE.MeshStandardMaterial | null>>([]);
  const cubeRefs = useRef<Array<Array<THREE.Mesh | null>>>(NODES.map(() => [null, null, null]));
  const activeArcRef = useRef<THREE.LineSegments | null>(null);

  const edgesGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (const [a, b] of EDGES) {
      pts.push(
        new THREE.Vector3(NODES[a].x, 0.25, NODES[a].z),
        new THREE.Vector3(NODES[b].x, 0.25, NODES[b].z),
      );
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  const arcGeo = useMemo(() => {
    return new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(NODES[0].x, 0.55, NODES[0].z),
      new THREE.Vector3(NODES[1].x, 0.55, NODES[1].z),
    ]);
  }, []);

  useEffect(() => {
    return () => {
      edgesGeo.dispose();
      arcGeo.dispose();
    };
  }, [edgesGeo, arcGeo]);

  const unassignedColor = useMemo(() => new THREE.Color(isDark ? '#1E293B' : '#CBD5E1'), [isDark]);
  const palette = ['#38BDF8', '#F43F5E', '#10B981'];

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.22;
    }
    const phase = (t * 0.65) % (NODES.length + 2);
    const assignedCount = Math.min(NODES.length, Math.floor(phase));

    for (let i = 0; i < NODES.length; i++) {
      const assigned = i < assignedCount;
      const mat = nodeMatRefs.current[i];
      if (mat) {
        if (assigned) {
          mat.color.set(NODES[i].color);
          mat.emissive.set(NODES[i].color);
          mat.emissiveIntensity = 0.28;
        } else {
          mat.color.copy(unassignedColor);
          mat.emissive.set('#000000');
          mat.emissiveIntensity = 0;
        }
      }

      const cubes = cubeRefs.current[i];
      for (let c = 0; c < 3; c++) {
        const mesh = cubes[c];
        if (!mesh) continue;
        // Simulate progressive domain pruning before assignment
        const isPruned = assigned || (i === assignedCount && c === 0 && phase - Math.floor(phase) > 0.45);
        mesh.visible = !isPruned;
        if (!isPruned) {
          mesh.position.y = 0.85 + Math.sin(t * 2.5 + i + c) * 0.08;
          mesh.rotation.y = t + c;
        }
      }
    }

    if (activeArcRef.current) {
      const edgeIdx = Math.floor(t * 1.4) % EDGES.length;
      const [a, b] = EDGES[edgeIdx];
      const posAttr = arcGeo.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, NODES[a].x, 0.52, NODES[a].z);
      posAttr.setXYZ(1, NODES[b].x, 0.52, NODES[b].z);
      posAttr.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.35, 0]}>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <cylinderGeometry args={[3.1, 3.25, 0.16, 40]} />
        <meshStandardMaterial color={isDark ? '#0F1522' : '#DDE5EF'} roughness={0.85} />
      </mesh>

      <lineSegments geometry={edgesGeo}>
        <lineBasicMaterial color={isDark ? '#475569' : '#64748B'} />
      </lineSegments>

      <lineSegments ref={activeArcRef} geometry={arcGeo}>
        <lineBasicMaterial color="#F59E0B" />
      </lineSegments>

      {NODES.map((n, i) => (
        <group key={i} position={[n.x, 0, n.z]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.5, 0.48, 20]} />
            <meshStandardMaterial
              ref={(el) => { nodeMatRefs.current[i] = el; }}
              color={isDark ? '#1E293B' : '#CBD5E1'}
              roughness={0.38}
              metalness={0.22}
            />
          </mesh>
          {palette.map((col, ci) => (
            <mesh
              key={col}
              ref={(el) => { cubeRefs.current[i][ci] = el; }}
              position={[(ci - 1) * 0.28, 0.85, 0]}
            >
              <boxGeometry args={[0.2, 0.2, 0.2]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.3} roughness={0.24} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
