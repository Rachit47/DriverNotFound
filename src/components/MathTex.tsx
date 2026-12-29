import { useMemo } from 'react';
import katex from 'katex';

interface MathTexProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Safe KaTeX renderer for crisp fractions, subscripts, vectors, and Greek symbols.
 * Never exposes raw LaTeX syntax to the learner if parsing encounters an unexpected token.
 */
export function MathTex({ latex, displayMode = false, className = '', ariaLabel }: MathTexProps) {
  const rendered = useMemo(() => {
    try {
      return {
        ok: true,
        html: katex.renderToString(latex, {
          displayMode,
          throwOnError: false,
          strict: false,
          output: 'html',
        }),
      };
    } catch {
      // Graceful plain fallback without exposing raw backslashes/braces
      const clean = latex
        .replace(/\\text\{([^}]*)\}/g, '$1')
        .replace(/\\(?:frac|sqrt|left|right|cdot|times|approx|le|ge|to|Rightarrow|quad)/g, ' ')
        .replace(/[{}]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      return { ok: false, html: clean };
    }
  }, [latex, displayMode]);

  if (!rendered.ok) {
    return (
      <span className={`font-mono-tab ${className}`} aria-label={ariaLabel}>
        {rendered.html}
      </span>
    );
  }

  if (displayMode) {
    return (
      <div
        className={`katex-workshop overflow-x-auto ${className}`}
        aria-label={ariaLabel}
        dangerouslySetInnerHTML={{ __html: rendered.html }}
      />
    );
  }

  return (
    <span
      className={`katex-workshop inline-block align-middle ${className}`}
      aria-label={ariaLabel}
      dangerouslySetInnerHTML={{ __html: rendered.html }}
    />
  );
}
