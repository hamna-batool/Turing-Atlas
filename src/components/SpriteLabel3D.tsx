import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface SpriteLabel3DProps {
  text: string;
  position: [number, number, number];
  isDark?: boolean;
  variant?: 'default' | 'alert';
  scale?: number;
}

/**
 * Pure WebGL canvas-texture Sprite label.
 * Avoids @react-three/drei <Html> nested ReactDOM roots (which cause
 * synchronous unmount / removeChild errors in React 19 transitions).
 */
export function SpriteLabel3D({
  text,
  position,
  isDark = true,
  variant = 'default',
  scale = 0.55,
}: SpriteLabel3DProps) {
  const { texture, aspect } = useMemo(() => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const fontSize = 36;
    const padX = 24;
    const padY = 14;
    const font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    if (!ctx) {
      canvas.width = 128;
      canvas.height = 64;
      const fallbackTex = new THREE.CanvasTexture(canvas);
      return { texture: fallbackTex, aspect: 2 };
    }

    ctx.font = font;
    const metrics = ctx.measureText(text);
    const width = Math.max(72, Math.ceil(metrics.width + padX * 2));
    const height = Math.ceil(fontSize + padY * 2);

    canvas.width = width;
    canvas.height = height;

    // Rounded background rect
    const radius = 12;
    ctx.beginPath();
    ctx.moveTo(radius, 2);
    ctx.lineTo(width - radius, 2);
    ctx.quadraticCurveTo(width - 2, 2, width - 2, radius);
    ctx.lineTo(width - 2, height - radius);
    ctx.quadraticCurveTo(width - 2, height - 2, width - radius, height - 2);
    ctx.lineTo(radius, height - 2);
    ctx.quadraticCurveTo(2, height - 2, 2, height - radius);
    ctx.lineTo(2, radius);
    ctx.quadraticCurveTo(2, 2, radius, 2);
    ctx.closePath();

    if (variant === 'alert') {
      ctx.fillStyle = 'rgba(225, 29, 72, 0.94)';
      ctx.strokeStyle = 'rgba(253, 164, 175, 0.95)';
    } else if (isDark) {
      ctx.fillStyle = 'rgba(9, 12, 18, 0.9)';
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.9)';
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.95)';
    }
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = variant === 'alert' ? '#FFFFFF' : isDark ? '#F1F5F9' : '#0F172A';
    ctx.fillText(text, width / 2, height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    return { texture: tex, aspect: width / height };
  }, [text, isDark, variant]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <sprite position={position} scale={[scale * aspect, scale, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}
