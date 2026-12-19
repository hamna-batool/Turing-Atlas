import emblemUrl from '../assets/images/turing_atlas_emblem_1797679414475.jpg';

interface TuringAtlasLogoProps {
  size?: number;
  className?: string;
}

/**
 * Bespoke Turing Atlas brand emblem:
 * folded Mobius Turing ribbon interlocking an architectural A + T monogram.
 */
export function TuringAtlasLogo({ size = 32, className = '' }: TuringAtlasLogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden rounded-lg border border-sky-500/30 bg-[#090C12] shadow-xs ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={emblemUrl}
        alt="Turing Atlas logo"
        width={size}
        height={size}
        className="w-full h-full object-cover scale-[1.18]"
        decoding="async"
      />
    </span>
  );
}
