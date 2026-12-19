import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const LAYER_COUNTS = [5, 7, 7, 4];
const LAYER_X = [-4.2, -1.4, 1.4, 4.2];

interface HeroNeural3DProps {
  isDark: boolean;
}

const _dummy = new THREE.Object3D();

export default function HeroNeural3D({ isDark }: HeroNeural3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const pulseRef = useRef<THREE.InstancedMesh | null>(null);

  const { nodes, edges } = useMemo(() => {
    const n: Array<{ pos: [number, number, number]; layer: number }> = [];
    const layerOffsets: number[] = [];
    LAYER_COUNTS.forEach((count, li) => {
      layerOffsets.push(n.length);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + li * 0.4;
        const r = count > 4 ? 1.7 + (i % 2) * 0.65 : 1.25;
        n.push({
          pos: [LAYER_X[li], Math.sin(angle) * r, Math.cos(angle) * r * 0.85],
          layer: li,
        });
      }
    });

    const e: Array<{ a: THREE.Vector3; b: THREE.Vector3; positive: boolean }> = [];
    for (let li = 0; li < LAYER_COUNTS.length - 1; li++) {
      const startA = layerOffsets[li];
      const countA = LAYER_COUNTS[li];
      const startB = layerOffsets[li + 1];
      const countB = LAYER_COUNTS[li + 1];
      for (let i = 0; i < countA; i++) {
        for (let j = 0; j < countB; j++) {
          if ((i + j + li) % 2 === 0 || (i === j)) {
            e.push({
              a: new THREE.Vector3(...n[startA + i].pos),
              b: new THREE.Vector3(...n[startB + j].pos),
              positive: (i * 3 + j + li) % 3 !== 0,
            });
          }
        }
      }
    }
    return { nodes: n, edges: e };
  }, []);

  const lineGeo = useMemo(() => {
    const verts: number[] = [];
    const colors: number[] = [];
    const cPos = new THREE.Color(isDark ? '#38BDF8' : '#0284C7');
    const cNeg = new THREE.Color(isDark ? '#F59E0B' : '#D97706');
    for (const edge of edges) {
      verts.push(edge.a.x, edge.a.y, edge.a.z, edge.b.x, edge.b.y, edge.b.z);
      const col = edge.positive ? cPos : cNeg;
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, [edges, isDark]);

  useEffect(() => {
    return () => {
      lineGeo.dispose();
    };
  }, [lineGeo]);

  const pulseCount = Math.min(28, edges.length);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.14;
      groupRef.current.position.y = Math.sin(t * 0.8) * 0.12;
    }
    if (pulseRef.current) {
      for (let i = 0; i < pulseCount; i++) {
        const edge = edges[(i * 2) % edges.length];
        const phase = (t * 0.55 + i * 0.17) % 1;
        _dummy.position.lerpVectors(edge.a, edge.b, phase);
        const s = 0.075 + Math.sin(phase * Math.PI) * 0.045;
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        pulseRef.current.setMatrixAt(i, _dummy.matrix);
      }
      pulseRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const nodeColors = isDark
    ? ['#38BDF8', '#818CF8', '#34D399', '#FBBF24']
    : ['#0284C7', '#6366F1', '#059669', '#D97706'];

  return (
    <group ref={groupRef}>
      {/* Layer depth planes */}
      {LAYER_X.map((lx, idx) => (
        <mesh key={lx} position={[lx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.4, 5.2]} />
          <meshStandardMaterial
            color={nodeColors[idx]}
            transparent
            opacity={isDark ? 0.05 : 0.06}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Weight edges */}
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial vertexColors transparent opacity={isDark ? 0.35 : 0.38} />
      </lineSegments>

      {/* Neurons */}
      {nodes.map((node, i) => (
        <mesh key={i} position={node.pos}>
          <sphereGeometry args={[0.17, 18, 18]} />
          <meshStandardMaterial
            color={nodeColors[node.layer]}
            emissive={nodeColors[node.layer]}
            emissiveIntensity={isDark ? 0.55 : 0.2}
            roughness={0.25}
            metalness={0.35}
          />
        </mesh>
      ))}

      {/* Instanced signal pulses */}
      <instancedMesh ref={pulseRef} args={[undefined, undefined, pulseCount]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial color={isDark ? '#F8FAFC' : '#0EA5E9'} />
      </instancedMesh>
    </group>
  );
}
