import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateLandscape } from '../algorithms/optimization';

interface HeroOpt3DProps {
  isDark: boolean;
}

/**
 * Compact live 3D fitness landscape animation for the Optimization Lab card.
 * Shows a vertex-colored surface, a descending candidate ball, and an orbiting
 * swarm of candidate points.
 */
export default function HeroOpt3D({ isDark }: HeroOpt3DProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const ballRef = useRef<THREE.Mesh | null>(null);
  const swarmRefs = useRef<Array<THREE.Mesh | null>>([]);

  const { geo, zMin, zMax } = useMemo(() => {
    const seg = 32;
    const g = new THREE.PlaneGeometry(6.4, 6.4, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    let minV = Infinity;
    let maxV = -Infinity;
    const vals = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const x = (pos.getX(i) / 3.2) * 3.0;
      const y = (pos.getZ(i) / 3.2) * 3.0;
      const v = evaluateLandscape('rastrigin', x, y);
      vals[i] = v;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }

    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const range = Math.max(1e-5, maxV - minV);

    for (let i = 0; i < pos.count; i++) {
      const t = (vals[i] - minV) / range;
      pos.setY(i, t * 2.4);
      if (t < 0.3) c.lerpColors(new THREE.Color(isDark ? '#0F3D6E' : '#1E40AF'), new THREE.Color('#06B6D4'), t / 0.3);
      else if (t < 0.65) c.lerpColors(new THREE.Color('#06B6D4'), new THREE.Color('#10B981'), (t - 0.3) / 0.35);
      else c.lerpColors(new THREE.Color('#10B981'), new THREE.Color('#F59E0B'), (t - 0.65) / 0.35);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return { geo: g, zMin: minV, zMax: maxV };
  }, [isDark]);

  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.25;
    }
    const range = Math.max(1e-5, zMax - zMin);
    const radius = 2.1 * (0.25 + 0.75 * (1 - ((t * 0.22) % 1)));
    const ang = t * 1.4;
    const bx = Math.cos(ang) * radius;
    const bz = Math.sin(ang) * radius;
    const bv = evaluateLandscape('rastrigin', (bx / 3.2) * 3.0, (bz / 3.2) * 3.0);
    const by = ((bv - zMin) / range) * 2.4 + 0.2;

    if (ballRef.current) {
      ballRef.current.position.set(bx, by, bz);
    }

    for (let i = 0; i < 6; i++) {
      const m = swarmRefs.current[i];
      if (!m) continue;
      const a = t * (0.85 + i * 0.1) + (i * Math.PI) / 3;
      const r = 0.65 + (i % 3) * 0.68 + Math.sin(t + i) * 0.25;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      const pv = evaluateLandscape('rastrigin', (px / 3.2) * 3.0, (pz / 3.2) * 3.0);
      m.position.set(px, ((pv - zMin) / range) * 2.4 + 0.14, pz);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.5, 0]}>
      <mesh geometry={geo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.14} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <boxGeometry args={[6.6, 0.14, 6.6]} />
        <meshStandardMaterial color={isDark ? '#0F1522' : '#CBD5E1'} roughness={0.85} />
      </mesh>
      <mesh ref={ballRef}>
        <sphereGeometry args={[0.2, 16, 16]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#38BDF8" emissiveIntensity={0.65} roughness={0.2} metalness={0.4} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} ref={(el) => { swarmRefs.current[i] = el; }}>
          <sphereGeometry args={[0.11, 12, 12]} />
          <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.6} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}
