import { useMemo } from 'react';
import katex from 'katex';

interface MathTexProps {
  latex: string;
  block?: boolean;
  className?: string;
}

export function MathTex({ latex, block = false, className = '' }: MathTexProps) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: block,
        throwOnError: false,
        strict: 'ignore',
      });
    } catch {
      return '';
    }
  }, [latex, block]);

  if (!html) {
    return <code className={`font-mono text-xs ${className}`}>{latex}</code>;
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
