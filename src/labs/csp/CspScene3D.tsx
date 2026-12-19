import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CspProblemSpec, CspStepState } from '../../algorithms/csp';
import { LabelledAxes } from '../../components/Scene3DShell';
import { SpriteLabel3D } from '../../components/SpriteLabel3D';

interface CspScene3DProps {
  problem: CspProblemSpec;
  stepState: CspStepState;
  isDark: boolean;
  onHover: (info: string | null) => void;
}

export default function CspScene3D({ problem, stepState, isDark, onHover }: CspScene3DProps) {
  const varMap = useMemo(
    () => new Map(problem.variables.map((v) => [v.id, v])),
    [problem.variables],
  );

  // Constraint edges as lineSegments (hide dense Sudoku all-pairs edges to keep 3D crisp)
  const edgesGeo = useMemo(() => {
    if (problem.id === 'sudoku_4x4') return null;
    const pts: THREE.Vector3[] = [];
    for (const e of problem.edges) {
      const a = varMap.get(e.from);
      const b = varMap.get(e.to);
      if (a && b) {
        pts.push(new THREE.Vector3(a.x, 0.25, a.z), new THREE.Vector3(b.x, 0.25, b.z));
      }
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [problem, varMap]);

  const activeArcGeo = useMemo(() => {
    if (!stepState.activeArc) return null;
    const a = varMap.get(stepState.activeArc[0]);
    const b = varMap.get(stepState.activeArc[1]);
    if (!a || !b) return null;
    return new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(a.x, 0.65, a.z),
      new THREE.Vector3(b.x, 0.65, b.z),
    ]);
  }, [stepState.activeArc, varMap]);

  useEffect(() => {
    return () => {
      edgesGeo?.dispose();
      activeArcGeo?.dispose();
    };
  }, [edgesGeo, activeArcGeo]);

  const isSudoku = problem.id === 'sudoku_4x4';

  return (
    <group>
      {/* Ground slab */}
      <mesh position={[0, -0.1, 0]} receiveShadow>
        <boxGeometry args={[isSudoku ? 7.6 : 8.2, 0.2, isSudoku ? 7.6 : 8.6]} />
        <meshStandardMaterial color={isDark ? '#111622' : '#CBD5E1'} roughness={0.85} metalness={0.08} />
      </mesh>

      {/* Sudoku 2x2 subgrid divider lines */}
      {isSudoku && (
        <>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[6.9, 0.04, 0.08]} />
            <meshStandardMaterial color={isDark ? '#64748B' : '#334155'} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.08, 0.04, 6.9]} />
            <meshStandardMaterial color={isDark ? '#64748B' : '#334155'} />
          </mesh>
        </>
      )}

      {/* Map constraint edges */}
      {edgesGeo && (
        <lineSegments geometry={edgesGeo}>
          <lineBasicMaterial color={isDark ? '#475569' : '#64748B'} />
        </lineSegments>
      )}

      {/* Active constraint arc check / prune beam */}
      {activeArcGeo && (
        <lineSegments geometry={activeArcGeo}>
          <lineBasicMaterial color="#F59E0B" />
        </lineSegments>
      )}

      {/* Variables + floating domain cubes */}
      {problem.variables.map((v) => {
        const assignedVal = stepState.assignments[v.id];
        const domain = stepState.domains[v.id] ?? [];
        const isActive = stepState.activeVar === v.id;
        const isBacktrack = isActive && stepState.action === 'backtrack';
        const baseColor =
          assignedVal !== undefined
            ? problem.domainColors[assignedVal]
            : isDark
              ? '#1E293B'
              : '#E2E8F0';

        const emissiveCol = isBacktrack ? '#F43F5E' : isActive ? '#F59E0B' : assignedVal !== undefined ? baseColor : '#000000';

        return (
          <group
            key={v.id}
            position={[v.x, 0, v.z]}
            onPointerOver={(e) => {
              e.stopPropagation();
              const domText = domain.map((d) => problem.domainLabels[d]).join(', ') || '∅';
              onHover(
                `${v.label} · ${
                  assignedVal !== undefined ? `assigned = ${problem.domainLabels[assignedVal]}` : `domain = {${domText}}`
                }`,
              );
            }}
            onPointerOut={() => onHover(null)}
          >
            {/* Variable node pedestal / cell block */}
            <mesh position={[0, assignedVal !== undefined ? 0.28 : 0.16, 0]} castShadow receiveShadow>
              {isSudoku ? (
                <boxGeometry args={[1.38, assignedVal !== undefined ? 0.56 : 0.3, 1.38]} />
              ) : (
                <cylinderGeometry args={[0.52, 0.62, assignedVal !== undefined ? 0.56 : 0.32, 24]} />
              )}
              <meshStandardMaterial
                color={baseColor}
                emissive={emissiveCol}
                emissiveIntensity={isActive ? 0.55 : assignedVal !== undefined ? 0.22 : 0}
                roughness={0.35}
                metalness={0.2}
              />
            </mesh>

            {/* Floating domain value cubes (disappear when pruned) */}
            {assignedVal === undefined &&
              domain.map((val, idx) => {
                const spread = domain.length === 1 ? 0 : (idx - (domain.length - 1) / 2) * 0.34;
                const rowOff = domain.length > 3 ? (idx < 2 ? -0.18 : 0.18) : 0;
                const colOff = domain.length > 3 ? (idx % 2 === 0 ? -0.18 : 0.18) : spread;
                return (
                  <mesh key={val} position={[colOff, 0.72, rowOff]} castShadow>
                    <boxGeometry args={[0.24, 0.24, 0.24]} />
                    <meshStandardMaterial
                      color={problem.domainColors[val]}
                      emissive={problem.domainColors[val]}
                      emissiveIntensity={0.3}
                      roughness={0.22}
                      metalness={0.3}
                    />
                  </mesh>
                );
              })}

            {/* Label */}
            <SpriteLabel3D
              text={
                isSudoku
                  ? assignedVal !== undefined
                    ? `${assignedVal}`
                    : v.label
                  : v.label
              }
              position={[0, assignedVal !== undefined ? 0.88 : 1.18, 0]}
              isDark={isDark}
              variant={isBacktrack ? 'alert' : 'default'}
              scale={0.42}
            />
          </group>
        );
      })}

      <LabelledAxes size={2.2} labels={['X', 'domain', 'Z']} origin={[-3.8, 0.05, -4.0]} isDark={isDark} />
    </group>
  );
}
