import React, { Component, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { RotateCcw, Compass, AlertTriangle } from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { SpriteLabel3D } from './SpriteLabel3D';

/** Detect software WebGL renderer strings strictly for performance cost tuning. */
export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    const ok = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface CameraRigProps {
  defaultPosition: [number, number, number];
  defaultTarget: [number, number, number];
  focusTarget?: [number, number, number] | null;
  followFocus?: boolean;
  resetSignal: number;
  isSoftwareGl: boolean;
}

const _desiredTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();

function CameraRig({
  defaultPosition,
  defaultTarget,
  focusTarget,
  followFocus = false,
  resetSignal,
  isSoftwareGl,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const activeGoal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const prevReset = useRef(resetSignal);

  // Trigger smooth camera reset
  useEffect(() => {
    if (resetSignal !== prevReset.current) {
      prevReset.current = resetSignal;
      activeGoal.current = {
        pos: new THREE.Vector3(...defaultPosition),
        target: new THREE.Vector3(...defaultTarget),
      };
    }
  }, [resetSignal, defaultPosition, defaultTarget]);

  // Trigger smooth fly-to when follow mode is active
  useEffect(() => {
    if (!followFocus || !focusTarget) return;
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    _desiredTarget.set(focusTarget[0], focusTarget[1], focusTarget[2]);
    // Keep current viewing offset gently framed
    const offset = camera.position.clone().sub(ctrl.target);
    const len = Math.max(8, Math.min(20, offset.length()));
    offset.normalize().multiplyScalar(len);
    _desiredPos.copy(_desiredTarget).add(offset);
    _desiredPos.y = Math.max(4.5, _desiredPos.y);
    activeGoal.current = { pos: _desiredPos.clone(), target: _desiredTarget.clone() };
  }, [focusTarget, followFocus, camera]);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl || !activeGoal.current) return;
    const dt = Math.min(delta, 0.1);
    const lambda = 4.5;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, activeGoal.current.pos.x, lambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, activeGoal.current.pos.y, lambda, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, activeGoal.current.pos.z, lambda, dt);
    ctrl.target.x = THREE.MathUtils.damp(ctrl.target.x, activeGoal.current.target.x, lambda, dt);
    ctrl.target.y = THREE.MathUtils.damp(ctrl.target.y, activeGoal.current.target.y, lambda, dt);
    ctrl.target.z = THREE.MathUtils.damp(ctrl.target.z, activeGoal.current.target.z, lambda, dt);
    ctrl.update();

    if (
      camera.position.distanceTo(activeGoal.current.pos) < 0.05 &&
      ctrl.target.distanceTo(activeGoal.current.target) < 0.05
    ) {
      activeGoal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      enablePan
      enableZoom
      enableRotate
      minDistance={3}
      maxDistance={42}
      maxPolarAngle={Math.PI * 0.49}
      target={defaultTarget}
      onStart={() => {
        // Cancel scripted fly-to immediately on user orbit so controls never fight the user
        activeGoal.current = null;
      }}
    />
  );
}

interface LabelledAxesProps {
  size?: number;
  labels?: [string, string, string];
  origin?: [number, number, number];
  isDark: boolean;
}

export function LabelledAxes({
  size = 3.5,
  labels = ['X', 'Y', 'Z'],
  origin = [0, 0.02, 0],
  isDark,
}: LabelledAxesProps) {
  const [ox, oy, oz] = origin;
  const lineColorX = '#F43F5E';
  const lineColorY = '#10B981';
  const lineColorZ = '#38BDF8';

  const makeLine = (end: [number, number, number]) => {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(...end),
    ]);
    return geo;
  };

  const geoX = useMemo(() => makeLine([size, 0, 0]), [size]);
  const geoY = useMemo(() => makeLine([0, size * 0.85, 0]), [size]);
  const geoZ = useMemo(() => makeLine([0, 0, size]), [size]);

  useEffect(() => {
    return () => {
      geoX.dispose();
      geoY.dispose();
      geoZ.dispose();
    };
  }, [geoX, geoY, geoZ]);

  return (
    <group position={[ox, oy, oz]}>
      <lineSegments geometry={geoX}>
        <lineBasicMaterial color={lineColorX} />
      </lineSegments>
      <lineSegments geometry={geoY}>
        <lineBasicMaterial color={lineColorY} />
      </lineSegments>
      <lineSegments geometry={geoZ}>
        <lineBasicMaterial color={lineColorZ} />
      </lineSegments>
      <SpriteLabel3D text={labels[0]} position={[size + 0.55, 0, 0]} isDark={isDark} scale={0.44} />
      <SpriteLabel3D text={labels[1]} position={[0, size * 0.85 + 0.45, 0]} isDark={isDark} scale={0.44} />
      <SpriteLabel3D text={labels[2]} position={[0, 0, size + 0.55]} isDark={isDark} scale={0.44} />
    </group>
  );
}

interface Scene3DShellProps {
  children: ReactNode;
  isDark: boolean;
  defaultPosition?: [number, number, number];
  defaultTarget?: [number, number, number];
  focusTarget?: [number, number, number] | null;
  showFollowToggle?: boolean;
  initialFollow?: boolean;
  tooltip?: string | null;
  onFallbackTo2D?: () => void;
  className?: string;
  hideControlsOverlay?: boolean;
}

export function Scene3DShell({
  children,
  isDark,
  defaultPosition = [11, 10, 12],
  defaultTarget = [0, 0.5, 0],
  focusTarget = null,
  showFollowToggle = false,
  initialFollow = false,
  tooltip = null,
  onFallbackTo2D,
  className = '',
  hideControlsOverlay = false,
}: Scene3DShellProps) {
  const [webglOk, setWebglOk] = useState<boolean>(() => isWebGLAvailable());
  const [contextLost, setContextLost] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [followFocus, setFollowFocus] = useState(initialFollow);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const bgColor = isDark ? '#0B0F17' : '#EEF2F7';

  const fallbackUI = (
    <div className="flex flex-col items-center justify-center w-full h-full p-6 text-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0D121D]">
      <AlertTriangle className="w-7 h-7 text-amber-500 mb-3" />
      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
        3D WebGL view is unavailable
      </p>
      <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mb-4">
        Your browser or graphics context could not initialize WebGL. Switch to the interactive 2D Canvas view to continue stepping through the exact same trace.
      </p>
      {onFallbackTo2D && (
        <button
          onClick={onFallbackTo2D}
          className="px-4 py-2 text-xs font-medium rounded-md bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer"
        >
          Switch to 2D View
        </button>
      )}
    </div>
  );

  if (!webglOk || contextLost) {
    return <div className={`relative w-full h-full ${className}`}>{fallbackUI}</div>;
  }

  return (
    <div className={`relative w-full h-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 ${className}`}>
      <SceneErrorBoundary fallback={fallbackUI}>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: defaultPosition, fov: 44, near: 0.1, far: 160 }}
          gl={{
            antialias: !isSoftwareGl,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: isDark ? 1.08 : 1.0,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const onLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
              setWebglOk(false);
            };
            const onRestored = () => {
              setContextLost(false);
              setWebglOk(true);
            };
            canvas.addEventListener('webglcontextlost', onLost);
            canvas.addEventListener('webglcontextrestored', onRestored);
          }}
        >
          <color attach="background" args={[bgColor]} />
          <fog attach="fog" args={[bgColor, 26, 72]} />

          {/* Procedural studio lighting rig (zero external HDR assets) */}
          <hemisphereLight args={[isDark ? '#A5C9FF' : '#E0F2FE', isDark ? '#1A1F2C' : '#CBD5E1', isDark ? 0.65 : 0.9]} />
          <directionalLight
            position={[14, 22, 12]}
            intensity={isDark ? 1.65 : 1.35}
            color="#FFF5E4"
            castShadow={!isSoftwareGl}
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-14}
            shadow-camera-right={14}
            shadow-camera-top={14}
            shadow-camera-bottom={-14}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
          />
          <directionalLight position={[-12, 10, -14]} intensity={0.65} color="#7DD3FC" />

          <Environment resolution={64} frames={1}>
            <Lightformer intensity={1.8} position={[0, 10, 4]} scale={[14, 6, 1]} color="#F8FAFC" />
            <Lightformer intensity={1.2} position={[-8, 6, -6]} scale={[8, 8, 1]} color="#BAE6FD" />
            <Lightformer intensity={0.9} position={[10, 4, -4]} scale={[8, 8, 1]} color="#FDE68A" />
          </Environment>

          <CameraRig
            defaultPosition={defaultPosition}
            defaultTarget={defaultTarget}
            focusTarget={focusTarget}
            followFocus={followFocus}
            resetSignal={resetSignal}
            isSoftwareGl={isSoftwareGl}
          />

          {children}
        </Canvas>
      </SceneErrorBoundary>

      {/* Crisp solid HUD overlay (no backdrop-blur over WebGL) */}
      {!hideControlsOverlay && (
        <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-2 z-10">
          {showFollowToggle && (
            <button
              type="button"
              onClick={() => setFollowFocus((v) => !v)}
              aria-pressed={followFocus}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                followFocus
                  ? 'bg-sky-600 text-white border-sky-500'
                  : isDark
                    ? 'bg-[#111622]/95 text-slate-200 border-slate-700 hover:bg-slate-800'
                    : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
              title="Smoothly track the active search front"
            >
              <Compass className="w-3.5 h-3.5" />
              Follow front
            </button>
          )}
          <button
            type="button"
            onClick={() => setResetSignal((n) => n + 1)}
            className={`pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'bg-[#111622]/95 text-slate-200 border-slate-700 hover:bg-slate-800'
                : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
            title="Reset camera angle (orbit, zoom, pan with mouse)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset camera
          </button>
        </div>
      )}

      {/* Hover Tooltip */}
      {tooltip && (
        <div
          className={`pointer-events-none absolute bottom-3 left-3 z-10 px-3 py-1.5 text-xs font-mono rounded-md border tabular-nums ${
            isDark
              ? 'bg-[#090C12]/95 text-slate-100 border-slate-700'
              : 'bg-white/95 text-slate-900 border-slate-300 shadow-sm'
          }`}
        >
          {tooltip}
        </div>
      )}

      {/* Subtle orbit hint */}
      {!hideControlsOverlay && !tooltip && (
        <div className="pointer-events-none absolute bottom-2.5 right-3 z-10 text-[11px] text-slate-500 dark:text-slate-400">
          Drag to orbit · Scroll to zoom · Right-drag to pan
        </div>
      )}
    </div>
  );
}
